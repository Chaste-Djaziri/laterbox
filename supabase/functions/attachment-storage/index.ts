import { authenticateAccount } from '../_shared/auth.ts';
import { permanentlyDeleteCloudItem, type PermanentAttachment } from './permanent-delete.ts';
import {
  DeleteObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "npm:@aws-sdk/client-s3@3.888.0";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3.888.0";
import { handleInternalHealthCheck } from "../_shared/health.ts";

const allowedOrigins = new Set([
  "https://laterbox.dev",
  "https://app.laterbox.dev",
  "https://www.laterbox.dev",
  "https://laterbox.micorp.pro",
  "https://laterbox.pages.dev",
  "https://app.laterbox.com",
  "http://localhost:8080",
  "http://localhost:3000",
  "http://localhost:5173",
]);

const maxBytes = 100 * 1024 * 1024; // Match the 100 MiB attachments schema limit

type AttachmentBody = {
  action?: unknown;
  accountId?: unknown;
  attachmentId?: unknown;
  itemId?: unknown;
  originalFileName?: unknown;
  extension?: unknown;
  mimeType?: unknown;
  byteSize?: unknown;
  sha256?: unknown;
};

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true; // Native clients (Dart/macOS/iOS/Android)
  if (allowedOrigins.has(origin)) return true;
  if (/^https:\/\/([a-z0-9-]+\.)?laterbox\.pages\.dev$/.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

const corsHeaders = (request: Request): HeadersInit => {
  const origin = request.headers.get("origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-amz-meta-sha256, x-amz-meta-attachment-id, x-amz-meta-user-id",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
};

const json = (request: Request, data: unknown, status: number): Response =>
  Response.json(data, {
    status,
    headers: { ...corsHeaders(request), "Cache-Control": "no-store" },
  });

const handler = async (request: Request): Promise<Response> => {
  const healthResponse = handleInternalHealthCheck(request, "attachment-storage");
  if (healthResponse) {
    return healthResponse;
  }

  if (request.method === "OPTIONS") {
    const origin = request.headers.get("origin");
    if (origin && !isAllowedOrigin(origin)) {
      return new Response(null, { status: 403, headers: corsHeaders(request) });
    }
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }
  if (request.method !== "POST") {
    return json(request, { error: "Method not allowed" }, 405);
  }

  const token = bearerToken(request.headers.get("authorization"));
  if (!token) return json(request, { error: "Authentication required" }, 401);
  let body: AttachmentBody;
  try {
    body = await readBoundedJson(request, 16_384) as AttachmentBody;
  } catch (error) {
    if (error instanceof RequestError) {
      return json(request, { error: error.message }, error.status);
    }
    return json(request, { error: "Invalid JSON body" }, 400);
  }

  try {
    const action = requireString(body.action, "action");
    if (action === 'delete-account-files') {
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      if (!serviceKey || serviceKey.length < 24 || !constantTimeEqual(token, serviceKey)) {
        return json(request, { error: 'Unauthorized' }, 401);
      }
      const accountId = requireUuid(body.accountId, 'accountId');
      const client = r2Client();
      // Re-list from the start after each batch: deletion does not skip continuation keys.
      for (;;) {
        const objects = await client.send(new ListObjectsV2Command({ Bucket: requiredEnv('R2_BUCKET'), Prefix: `users/${accountId}/` }));
        if (!objects.Contents?.length) break;
        const result = await client.send(new DeleteObjectsCommand({ Bucket: requiredEnv('R2_BUCKET'), Delete: { Objects: objects.Contents.map(object => ({ Key: object.Key! })), Quiet: true } }));
        if (result.Errors?.length) throw new Error('Attachment cleanup could not finish.');
      }
      return json(request, { deleted: true }, 200);
    }
    const userId = await authenticateUser(token);
    if (!userId) return json(request, { error: "Invalid access token" }, 401);
    switch (action) {
      case "prepare-upload":
        return await prepareUpload(request, userId, body);
      case "complete-upload":
        return await completeUpload(request, userId, body);
      case "prepare-download":
        return await prepareDownload(request, userId, body);
      case "delete-item":
        return await deleteItem(request, userId, body);
      case "delete":
        return await deleteAttachment(request, userId, body);
      default:
        return json(request, { error: "Unsupported action" }, 400);
    }
  } catch (error) {
    if (error instanceof RequestError) {
      return json(request, { error: error.message }, error.status);
    }
    console.error("attachment-storage failed", error);
    return json(request, { error: "Attachment storage failed" }, 502);
  }
};

async function prepareUpload(
  request: Request,
  userId: string,
  body: AttachmentBody,
): Promise<Response> {
  const attachment = validateAttachment(body);
  await verifyItemOwnership(attachment.itemId, userId);
  await reserveUploadQuota(attachment, userId);
  const objectKey = objectKeyFor(userId, attachment.id, attachment.extension);
  const uploadUrl = await getSignedUrl(
    r2Client(),
    new PutObjectCommand({
      Bucket: requiredEnv("R2_BUCKET"),
      Key: objectKey,
      ContentType: attachment.mimeType,
      Metadata: {
        sha256: attachment.sha256,
        "attachment-id": attachment.id,
        "user-id": userId,
      },
    }),
    {
      expiresIn: signedUrlTtl(),
      unhoistableHeaders: new Set([
        "x-amz-meta-sha256",
        "x-amz-meta-attachment-id",
        "x-amz-meta-user-id",
      ]),
    },
  );
  return json(
    request,
    { objectKey, uploadUrl, expiresIn: signedUrlTtl() },
    200,
  );
}

async function completeUpload(
  request: Request,
  userId: string,
  body: AttachmentBody,
): Promise<Response> {
  const attachment = validateAttachment(body);
  await verifyItemOwnership(attachment.itemId, userId);
  await reserveUploadQuota(attachment, userId);
  const objectKey = objectKeyFor(userId, attachment.id, attachment.extension);
  const head = await r2Client().send(
    new HeadObjectCommand({ Bucket: requiredEnv("R2_BUCKET"), Key: objectKey }),
  );
  if (
    head.ContentLength !== attachment.byteSize ||
    head.ContentType !== attachment.mimeType ||
    head.Metadata?.sha256 !== attachment.sha256 ||
    head.Metadata?.["attachment-id"] !== attachment.id ||
    head.Metadata?.["user-id"] !== userId
  ) {
    throw new RequestError("Uploaded object verification failed", 409);
  }
  return json(request, { objectKey, verified: true }, 200);
}

async function prepareDownload(
  request: Request,
  userId: string,
  body: AttachmentBody,
): Promise<Response> {
  const attachmentId = requireUuid(body.attachmentId, "attachmentId");
  const row = await ownedAttachment(attachmentId, userId);
  if (!row?.r2_object_key) {
    throw new RequestError("Attachment is not available remotely", 404);
  }
  if (!row.r2_object_key.startsWith(`users/${userId}/`) || row.r2_object_key.includes("..")) {
    throw new RequestError("Unauthorized attachment ownership", 403);
  }
  const downloadUrl = await getSignedUrl(
    r2Client(),
    new GetObjectCommand({
      Bucket: requiredEnv("R2_BUCKET"),
      Key: row.r2_object_key,
      ResponseContentDisposition: "attachment",
    }),
    { expiresIn: signedUrlTtl() },
  );
  return json(
    request,
    { objectKey: row.r2_object_key, downloadUrl, expiresIn: signedUrlTtl() },
    200,
  );
}

async function deleteAttachment(
  request: Request,
  userId: string,
  body: AttachmentBody,
): Promise<Response> {
  const attachmentId = requireUuid(body.attachmentId, "attachmentId");
  const row = await ownedAttachment(attachmentId, userId);
  let objectKey = row?.r2_object_key;
  if (objectKey && (!objectKey.startsWith(`users/${userId}/`) || objectKey.includes(".."))) {
    throw new RequestError("Unauthorized attachment ownership", 403);
  }
  if (!objectKey && typeof body.extension === "string" && body.extension.trim().length > 0) {
    const ext = body.extension.trim().toLowerCase();
    if (!/^[a-z0-9]{1,16}$/.test(ext)) {
      throw new RequestError("Invalid file extension", 400);
    }
    objectKey = objectKeyFor(userId, attachmentId, ext);
  }
  if (objectKey) {
    try {
      await r2Client().send(
        new DeleteObjectCommand({
          Bucket: requiredEnv("R2_BUCKET"),
          Key: objectKey,
        }),
      );
    } catch (error) {
      console.warn("R2 deleteObject warning:", error);
    }
  }
  return json(request, { deleted: true }, 200);
}

async function deleteItem(request: Request, userId: string, body: AttachmentBody): Promise<Response> {
  const itemId = requireUuid(body.itemId, 'itemId');
  const client = r2Client();
  const bucket = requiredEnv('R2_BUCKET');
  await permanentlyDeleteCloudItem(itemId, userId, {
    readItem: async () => {
      const rows = await adminGet(`items?select=user_id&id=eq.${itemId}`) as { user_id: string }[];
      if (rows[0] && rows[0].user_id.toLowerCase() !== userId.toLowerCase()) throw new RequestError('Unauthorized item ownership', 403);
      return rows[0] ?? null;
    },
    readAttachments: async () => {
      const attachments: PermanentAttachment[] = [];
      for (let offset = 0; ; offset += 1000) {
        const rows = await adminGet(`attachments?select=*&item_id=eq.${itemId}&user_id=eq.${userId}&order=id&limit=1000&offset=${offset}`) as PermanentAttachment[];
        attachments.push(...rows);
        if (rows.length < 1000) return attachments;
      }
    },
    deleteFiles: async attachment => {
      const keys = [attachment.r2_object_key, attachment.preview_object_key, attachment.thumbnail_object_key].filter((key): key is string => Boolean(key));
      if (keys.some(key => !key.startsWith(`users/${userId}/`))) throw new Error('Attachment storage owner does not match');
      if (keys.length) {
        const result = await client.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: [...new Set(keys)].map(Key => ({ Key })), Quiet: true } }));
        if (result.Errors?.length) throw new Error('Attachment cleanup could not finish');
      }
      // Remove derived files too, including previews not explicitly recorded in the row.
      for (;;) {
        const objects = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: `users/${userId}/attachments/${attachment.id.toLowerCase()}/` }));
        if (!objects.Contents?.length) break;
        const result = await client.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: objects.Contents.map(object => ({ Key: object.Key! })), Quiet: true } }));
        if (result.Errors?.length) throw new Error('Attachment preview cleanup could not finish');
      }
    },
    deleteRecords: async () => {
      const serviceKey = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');
      const response = await fetch(`${requiredEnv('SUPABASE_URL')}/rest/v1/rpc/finish_permanent_item_deletion`, {
        method: 'POST',
        signal: AbortSignal.timeout(15_000),
        headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_item_id: itemId, owner_id: userId }),
      });
      if (!response.ok) throw new Error(`Item deletion failed with ${response.status}`);
    },
  });
  return json(request, { deleted: true }, 200);
}

type ValidAttachment = {
  id: string;
  itemId: string;
  originalFileName: string;
  extension: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
};

function validateAttachment(body: AttachmentBody): ValidAttachment {
  const id = requireUuid(body.attachmentId, "attachmentId");
  const itemId = requireUuid(body.itemId, "itemId");
  const originalFileName = requireString(
    body.originalFileName,
    "originalFileName",
  );
  const extension = requireString(body.extension, "extension").toLowerCase();
  const mimeType = requireString(body.mimeType, "mimeType").toLowerCase();
  const byteSize = body.byteSize;
  const sha256 = requireString(body.sha256, "sha256").toLowerCase();
  if (!/^[a-z0-9]{1,16}$/.test(extension)) {
    throw new RequestError("Invalid file extension", 400);
  }
  if (mimeType.length === 0 || mimeType.length > 128) {
    throw new RequestError("Invalid mime type", 400);
  }
  if (
    !Number.isInteger(byteSize) || Number(byteSize) < 1 ||
    Number(byteSize) > maxBytes
  ) {
    throw new RequestError("Invalid attachment size", 400);
  }
  if (!/^[0-9a-f]{64}$/.test(sha256)) {
    throw new RequestError("Invalid SHA-256", 400);
  }
  if (originalFileName.length > 255) {
    throw new RequestError("Original filename is too long", 400);
  }
  return {
    id,
    itemId,
    originalFileName,
    extension,
    mimeType,
    byteSize: Number(byteSize),
    sha256,
  };
}

/** Create a server-only quota reservation BEFORE producing a signed upload URL. */
async function reserveUploadQuota(attachment: ValidAttachment, userId: string): Promise<void> {
  const serviceKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  const response = await fetch(`${requiredEnv("SUPABASE_URL")}/rest/v1/rpc/reserve_storage_upload`, {
    method: "POST",
    signal: AbortSignal.timeout(15_000),
    headers: {
      apikey: serviceKey,
      authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      target_user_id: userId,
      target_attachment_id: attachment.id,
      requested_bytes: attachment.byteSize,
    }),
  });
  if (!response.ok) {
    throw new Error(`Storage quota verification failed (HTTP ${response.status})`);
  }
  if (await response.json() !== true) {
    throw new RequestError("Cloud storage quota exceeded. Free up space or upgrade your plan.", 413);
  }
}

async function authenticateUser(token: string): Promise<string | null> {
  return authenticateAccount(token, { supabaseUrl: requiredEnv("SUPABASE_URL"), anonKey: requiredEnv("SUPABASE_ANON_KEY") });
}

async function verifyItemOwnership(itemId: string, userId: string): Promise<void> {
  const receipts = await adminGet(`item_deletion_receipts?select=item_id&item_id=eq.${encodeURIComponent(itemId)}&user_id=eq.${encodeURIComponent(userId)}`);
  if (Array.isArray(receipts) && receipts.length) throw new RequestError('This item was permanently deleted', 410);
  const rows = await adminGet(
    `items?select=id,user_id&id=eq.${encodeURIComponent(itemId)}`,
  );
  if (Array.isArray(rows) && rows.length > 0) {
    if (rows[0]?.user_id !== userId) {
      throw new RequestError("Unauthorized item ownership", 403);
    }
  }
  // When an attachment is being uploaded for a new item, the item may not
  // be inserted into the remote database yet (as attachments upload first).
}

async function ownedAttachment(
  attachmentId: string,
  userId: string,
): Promise<{ r2_object_key: string | null } | null> {
  const rows = await adminGet(
    `attachments?select=r2_object_key&id=eq.${
      encodeURIComponent(attachmentId)
    }&user_id=eq.${encodeURIComponent(userId)}`,
  );
  return Array.isArray(rows) && rows.length === 1 ? rows[0] : null;
}

async function adminGet(path: string): Promise<unknown> {
  const serviceKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  const response = await fetch(
    `${requiredEnv("SUPABASE_URL")}/rest/v1/${path}`,
    {
      signal: AbortSignal.timeout(15_000),
      headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}` },
    },
  );
  if (!response.ok) {
    throw new Error(`Supabase query failed with ${response.status}`);
  }
  return await response.json();
}

function r2Client(): S3Client {
  return new S3Client({
    region: Deno.env.get("R2_REGION") ?? "auto",
    endpoint: requiredEnv("R2_ENDPOINT"),
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: requiredEnv("R2_ACCESS_KEY_ID"),
      secretAccessKey: requiredEnv("R2_SECRET_ACCESS_KEY"),
    },
  });
}

function objectKeyFor(
  userId: string,
  attachmentId: string,
  extension: string,
): string {
  if (
    !/^[0-9a-f-]{36}$/i.test(userId) ||
    !/^[0-9a-f-]{36}$/i.test(attachmentId) ||
    !/^[a-z0-9]{1,16}$/.test(extension)
  ) {
    throw new RequestError("Invalid attachment object key", 400);
  }
  return `users/${userId}/attachments/${attachmentId}/original.${extension}`;
}

function signedUrlTtl(): number {
  const parsed = Number(Deno.env.get("R2_SIGNED_URL_TTL_SECONDS") ?? "900");
  return Number.isInteger(parsed) && parsed >= 60 && parsed <= 3600
    ? parsed
    : 900;
}

function requiredEnv(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`Missing required secret ${name}`);
  return value;
}

function bearerToken(value: string | null): string | null {
  return value?.match(/^Bearer\s+(.+)$/i)?.[1] ?? null;
}

function requireString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new RequestError(`Invalid ${name}`, 400);
  }
  return value.trim();
}

function requireUuid(value: unknown, name: string): string {
  const parsed = requireString(value, name).toLowerCase();
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      .test(parsed)
  ) {
    throw new RequestError(`Invalid ${name}`, 400);
  }
  return parsed;
}

class RequestError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

async function readBoundedJson(request: Request, maxBytes: number): Promise<unknown> {
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader !== null && Number(lengthHeader) > maxBytes) {
    throw new RequestError("Request too large", 413);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError("Invalid JSON body", 400);
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        throw new RequestError("Request too large", 413);
      }
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(combined));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new RequestError("Invalid JSON body", 400);
    }
    return parsed;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError("Invalid JSON body", 400);
  }
}

export { corsHeaders, handler, isAllowedOrigin, objectKeyFor, validateAttachment };

if (import.meta.main) Deno.serve(handler);
