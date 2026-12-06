import { authenticateAccount } from '../_shared/auth.ts';
import { handleInternalHealthCheck } from "../_shared/health.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (data: unknown, status: number): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const MAX_CAPTURE_BODY_BYTES = 262_144;

class BodyError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function readBoundedJson(request: Request, maxBytes: number): Promise<unknown> {
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader !== null && Number(lengthHeader) > maxBytes) {
    throw new BodyError("Request too large", 413);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new BodyError("Invalid JSON body", 400);
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        throw new BodyError("Request too large", 413);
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
      throw new BodyError("Invalid JSON body", 400);
    }
    return parsed;
  } catch (error) {
    if (error instanceof BodyError) throw error;
    throw new BodyError("Invalid JSON body", 400);
  }
}

type CaptureBody = {
  captureId?: unknown;
  returnAt?: unknown;
  collectionId?: unknown;
  newCollection?: unknown;
  kind?: unknown;
  markdown?: unknown;
  canonicalUrl?: unknown;
  author?: unknown;
  publishedAt?: unknown;
  truncated?: unknown;
  url?: unknown;
  text?: unknown;
  title?: unknown;
  description?: unknown;
  previewImageUrl?: unknown;
  preview_image_url?: unknown;
  faviconUrl?: unknown;
  favicon_url?: unknown;
  siteName?: unknown;
  site_name?: unknown;
  os?: unknown;
  platform?: unknown;
  selector?: unknown;
  source?: unknown;
  origin_installation_id?: unknown;
};

type CaptureDependencies = {
  fetch: typeof fetch;
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  createId: () => string;
  now: () => Date;
  hasProAccess: (userId: string) => Promise<boolean>;
};

const defaultDependencies = (): CaptureDependencies => ({
  fetch,
  supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
  anonKey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  createId: () => crypto.randomUUID(),
  now: () => new Date(),
  hasProAccess: async (userId: string) => {
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    if (!serviceRoleKey || !supabaseUrl) return false;
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/has_pro_entitlement`, {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        authorization: `Bearer ${serviceRoleKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ target_user_id: userId }),
    });
    return response.ok && await response.json() === true;
  },
});

export const createCaptureHandler = (
  overrides: Partial<CaptureDependencies> = {},
): ((request: Request) => Promise<Response>) => {
  const dependencies = { ...defaultDependencies(), ...overrides };

  return async (request: Request): Promise<Response> => {
    const healthResponse = handleInternalHealthCheck(request, "capture");
    if (healthResponse) {
      return healthResponse;
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const token = bearerToken(request.headers.get("authorization"));
    if (token === null) return json({ error: "Authentication required" }, 401);

    let body: CaptureBody;
    try {
      const raw = await readBoundedJson(request, MAX_CAPTURE_BODY_BYTES) as Record<string, unknown>;
      if (raw.action === 'options') {
        if (!token.startsWith('lb_ext_')) return json({error:'Extension session required'},401);
        const owner = await authenticateExtension(token, dependencies);
        if (!owner) return json({error:'Invalid access token'},401);
        const collections = await listCollections(owner, dependencies);
        if (!collections) return json({error:'Collections unavailable'},502);
        return json({ collections, detailsVersion: 1 },200);
      }
      if (raw.action === 'save-details') {
        if (!token.startsWith('lb_ext_')) return json({error:'Extension session required'},401);
        if (!raw.capture || typeof raw.capture !== 'object' || Array.isArray(raw.capture)) return json({error:'Invalid capture'},400);
        body = raw.capture as CaptureBody;
        if (!body.captureId || !Object.hasOwn(body,'returnAt')) return json({error:'Missing capture details'},400);
      } else body = raw as CaptureBody;
    } catch (error) {
      if (error instanceof BodyError) {
        return json({ error: error.message }, error.status);
      }
      return json({ error: "Invalid JSON body" }, 400);
    }

    const capture = validateCaptureBody(body);
    if (capture === null) {
      return json(
        { error: "Expected a URL or text, with an optional title and source" },
        400,
      );
    }

    const userId = await authenticate(token, dependencies);
    if (userId === null) return json({ error: "Invalid access token" }, 401);
    // Authenticated connected capture is free. Storage quotas apply to file uploads, not links.

    if ((capture.collectionId || capture.newCollection) && (!capture.captureId || !token.startsWith('lb_ext_'))) return json({error:'Detailed extension capture required'},400);
    // Verify the selected collection against the authenticated owner, never a caller-supplied user ID.
    let collectionId = capture.collectionId;
    if (collectionId || capture.newCollection) {
      const collections = await listCollections(userId, dependencies);
      if (!collections) return json({error:'Collections unavailable'},502);
      if (collectionId && !collections.some(c => c.id === collectionId)) return json({error:'Collection not available'},400);
      if (capture.newCollection) {
        const match = collections.find(c => normalizedCollection(c.name) === normalizedCollection(capture.newCollection!));
        collectionId = match?.id ?? null;
        if (!collectionId) {
          collectionId = await createCollection(userId, capture.newCollection, dependencies);
          if (!collectionId) return json({error:'Could not create collection'},502);
        }
      }
    }
    if (token.startsWith("lb_ext_")) capture.source = "browserExtension";
    const itemId = dependencies.createId();
    let originInstallationId: string | null = null;
    if (token.startsWith("lb_ext_")) {
      const identity = await dependencies.fetch(`${dependencies.supabaseUrl}/rest/v1/extension_sessions?select=origin_installation_id&token_hash=eq.${await hash(token)}&revoked_at=is.null`, {
        headers: { apikey: dependencies.serviceRoleKey, authorization: `Bearer ${dependencies.serviceRoleKey}` },
      });
      if (identity.ok) {
        const sessions = await identity.json();
        originInstallationId = sessions[0]?.origin_installation_id ?? null;
      }
    } else if (typeof body.origin_installation_id === "string" && /^[0-9a-f-]{36}$/i.test(body.origin_installation_id)) {
      originInstallationId = body.origin_installation_id;
    }
    const timestamp = dependencies.now().toISOString();
    const row = {
      id: itemId,
      user_id: userId,
      ...(originInstallationId ? { origin_installation_id: originInstallationId } : {}),
      url: capture.url,
      title: capture.title,
      text_content: capture.text,
      text_selector: capture.selector === null
        ? null
        : JSON.stringify(capture.selector),
      type: capture.kind === "highlight" ? "link" : capture.kind === "social" ? "link" : capture.text !== null ? "note" : "link",
      favorite: false,
      status: "deferred",
      return_at: capture.returnAt,
      created_at: timestamp,
      updated_at: timestamp,
    };
    const databaseToken = token.startsWith("lb_ext_")
      ? dependencies.serviceRoleKey
      : token;
    const databaseKey = token.startsWith("lb_ext_")
      ? dependencies.serviceRoleKey
      : dependencies.anonKey;

    const domain = capture.url ? new URL(capture.url).hostname.replace(/^www\./i, "") : null;
    const metaRow = domain ? {
      item_id: itemId, user_id: userId, domain,
      site_name: capture.siteName ?? domain, title: capture.title ?? domain,
      description: capture.description, favicon_url: capture.faviconUrl,
      preview_image_url: capture.previewImageUrl,
      status: capture.markdown || capture.previewImageUrl ? "enriched" : "pending",
      content_type: capture.kind === "social" ? "link" : capture.markdown ? "article" : "link",
      classification_source: capture.source,
      structured_data: JSON.stringify({ source: capture.source, os: capture.os ?? "Desktop" }),
      created_at: timestamp, updated_at: timestamp,
    } : null;
    let savedId = itemId;
    if (capture.captureId) {
      // Do not downgrade to non-atomic writes if migration is missing or RPC fails.
      const response = await dependencies.fetch(`${dependencies.supabaseUrl}/rest/v1/rpc/save_extension_capture`, {
        method: "POST",
        headers: { apikey: dependencies.serviceRoleKey, authorization: `Bearer ${dependencies.serviceRoleKey}`, "content-type": "application/json" },
        body: JSON.stringify({ p_user_id: userId, p_capture_id: capture.captureId, p_item: row,
          p_metadata: metaRow, p_content: { verifiedExtension: token.startsWith("lb_ext_"), kind: capture.kind, sourceUrl: capture.url,
            canonicalUrl: capture.canonicalUrl, markdown: capture.markdown, author: capture.author,
            publishedAt: capture.publishedAt, truncated: capture.truncated } }),
      });
      if (!response.ok) return json({ error: "Could not save capture snapshot" }, 502);
      const id = await response.json();
      if (typeof id !== "string") return json({ error: "Invalid capture acknowledgement" }, 502);
      savedId = id;
    } else {
      // Compatibility for native clients and old extensions without a capture ID.
      const headers = { apikey: databaseKey, authorization: `Bearer ${databaseToken}`, "content-type": "application/json" };
      const response = await dependencies.fetch(`${dependencies.supabaseUrl}/rest/v1/items`, {
        method: "POST", headers, body: JSON.stringify(row),
      });
      if (!response.ok) return json({ error: "Could not save capture" }, 502);
      if (metaRow) {
        try {
          await dependencies.fetch(`${dependencies.supabaseUrl}/rest/v1/item_metadata`, {
            method: "POST", headers: { ...headers, prefer: "resolution=merge-duplicates" }, body: JSON.stringify(metaRow),
          });
        } catch { console.warn("Could not insert initial item metadata"); }
      }
    }

    // Membership is an idempotent upsert. If it fails, do not acknowledge the
    // capture; the same capture ID can retry without duplicating the item.
    if (collectionId) {
      const membership = await dependencies.fetch(`${dependencies.supabaseUrl}/rest/v1/collection_items?on_conflict=collection_id,item_id`, {
        method:'POST', headers:{...serviceHeaders(dependencies),prefer:'resolution=merge-duplicates,return=minimal'},
        body: JSON.stringify({collection_id:collectionId,item_id:savedId,user_id:userId,created_at:timestamp,updated_at:timestamp,deleted_at:null}),
      });
      if (!membership.ok) return json({error:'Could not assign collection'},502);
    }
    return json(
      {
        id: savedId,
        status: "saved",
        source: capture.source,
      },
      201,
    );
  };
};

type CollectionOption = { id: string; name: string };
function normalizedCollection(name: string): string { return name.trim().toLowerCase(); }
function serviceHeaders(deps: CaptureDependencies): Record<string,string> {
  return {apikey:deps.serviceRoleKey,authorization:`Bearer ${deps.serviceRoleKey}`,'content-type':'application/json'};
}
async function listCollections(owner: string, deps: CaptureDependencies): Promise<CollectionOption[] | null> {
  const result: CollectionOption[] = [];
  for (let offset=0; offset<10000; offset+=500) {
    const query = new URLSearchParams({select:'id,name',user_id:`eq.${owner}`,deleted_at:'is.null',order:'name.asc,id.asc',limit:'500',offset:String(offset)});
    const response = await deps.fetch(`${deps.supabaseUrl}/rest/v1/collections?${query}`,{headers:serviceHeaders(deps)});
    if (!response.ok) return null;
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows.every(row=>typeof row.id==='string' && typeof row.name==='string')) return null;
    result.push(...rows);
    if (rows.length<500) return result;
  }
  return null;
}
async function createCollection(owner:string,name:string,deps:CaptureDependencies):Promise<string|null>{
  const id=deps.createId(), timestamp=deps.now().toISOString();
  const response=await deps.fetch(`${deps.supabaseUrl}/rest/v1/collections`,{method:'POST',headers:{...serviceHeaders(deps),prefer:'return=minimal'},body:JSON.stringify({id,user_id:owner,name,created_at:timestamp,updated_at:timestamp})});
  if(response.ok)return id;
  // A concurrent save may have created the same normalized name. Reuse it.
  if(response.status===409)return (await listCollections(owner,deps))?.find(c=>normalizedCollection(c.name)===normalizedCollection(name))?.id ?? null;
  return null;
}

function bearerToken(value: string | null): string | null {
  if (value === null) return null;
  const match = value.match(/^Bearer\s+(.+)$/i);
  return match?.[1] ?? null;
}

async function authenticate(
  token: string,
  dependencies: CaptureDependencies,
): Promise<string | null> {
  if (token.startsWith("lb_ext_")) {
    return authenticateExtension(token, dependencies);
  }

  return authenticateAccount(token, dependencies);
}

async function authenticateExtension(
  token: string,
  dependencies: CaptureDependencies,
): Promise<string | null> {
  if (dependencies.serviceRoleKey.length === 0) return null;
  const tokenHash = await hash(token);
  const now = encodeURIComponent(dependencies.now().toISOString());
  const response = await dependencies.fetch(
    `${dependencies.supabaseUrl}/rest/v1/extension_sessions?select=user_id&token_hash=eq.${tokenHash}&revoked_at=is.null&expires_at=gt.${now}`,
    {
      headers: {
        apikey: dependencies.serviceRoleKey,
        authorization: `Bearer ${dependencies.serviceRoleKey}`,
      },
    },
  );
  if (!response.ok) return null;
  const rows = await response.json();
  const userId = Array.isArray(rows) && typeof rows[0]?.user_id === "string"
    ? rows[0].user_id
    : null;
  if (userId === null) return null;

  await dependencies.fetch(
    `${dependencies.supabaseUrl}/rest/v1/extension_sessions?token_hash=eq.${tokenHash}`,
    {
      method: "PATCH",
      headers: {
        apikey: dependencies.serviceRoleKey,
        authorization: `Bearer ${dependencies.serviceRoleKey}`,
        "content-type": "application/json",
        prefer: "return=minimal",
      },
      body: JSON.stringify({ last_used_at: dependencies.now().toISOString() }),
    },
  );
  return userId;
}

async function hash(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function validateCaptureBody(body: CaptureBody): {
  captureId: string | null;
  returnAt: string | null;
  collectionId: string | null;
  newCollection: string | null;
  kind: string;
  markdown: string;
  canonicalUrl: string | null;
  author: string | null;
  publishedAt: string | null;
  truncated: boolean;
  url: string | null;
  text: string | null;
  title: string | null;
  description: string | null;
  previewImageUrl: string | null;
  faviconUrl: string | null;
  siteName: string | null;
  os: string | null;
  selector: { before: string; after: string; exact?: string } | null;
  source: string;
} | null {
  if (!body || typeof body !== "object") return null;
  const captureId = typeof body.captureId === "string" ? body.captureId : null;
  if (body.captureId !== undefined && (!captureId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(captureId))) return null;
  const returnAt = body.returnAt == null ? null : typeof body.returnAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(body.returnAt) && Number.isFinite(Date.parse(body.returnAt)) ? new Date(body.returnAt).toISOString() : undefined;
  if (returnAt === undefined) return null;
  const collectionId = body.collectionId == null ? null : typeof body.collectionId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.collectionId) ? body.collectionId : undefined;
  const newCollection = body.newCollection == null ? null : typeof body.newCollection === 'string' && body.newCollection.trim().length > 0 && body.newCollection.trim().length <= 80 && !/[\x00-\x1f\x7f]/.test(body.newCollection) ? body.newCollection.trim() : undefined;
  if (collectionId === undefined || newCollection === undefined || (collectionId && newCollection)) return null;
  const kind = typeof body.kind === "string" ? body.kind : "page";
  if (!["page","link","highlight","social"].includes(kind)) return null;
  const markdown = typeof body.markdown === "string" ? body.markdown : "";
  if (new TextEncoder().encode(markdown).length > 204800) return null;
  const canonicalUrl = typeof body.canonicalUrl === "string" ? body.canonicalUrl : null;
  if (canonicalUrl && (!isHttpUrl(canonicalUrl) || new TextEncoder().encode(canonicalUrl).length > 8192)) return null;
  const author = typeof body.author === "string" ? body.author.slice(0,500) : null;
  const publishedAt = typeof body.publishedAt === "string" ? body.publishedAt.slice(0,100) : null;
  let url = typeof body.url === "string" ? body.url.trim() : "";
  let text = typeof body.text === "string" ? body.text.trim() : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const previewImageUrl = typeof (body.previewImageUrl ?? body.preview_image_url) === "string"
    ? String(body.previewImageUrl ?? body.preview_image_url).trim()
    : "";
  const faviconUrl = typeof (body.faviconUrl ?? body.favicon_url) === "string"
    ? String(body.faviconUrl ?? body.favicon_url).trim()
    : "";
  const siteName = typeof (body.siteName ?? body.site_name) === "string"
    ? String(body.siteName ?? body.site_name).trim()
    : "";
  const os = typeof (body.os ?? body.platform) === "string"
    ? String(body.os ?? body.platform).trim()
    : "";
  const source = typeof body.source === "string" ? body.source : "api";
  const selector = parseSelector(body.selector);
  if (selector?.exact && new TextEncoder().encode(selector.exact).length > 10000) return null;

  if (url.length === 0 && text.length === 0) return null;

  // Extract embedded URL if url is not explicitly provided
  if (url.length === 0 && text.length > 0) {
    const urlMatch = text.match(/(https?:\/\/[^\s]+)/);
    if (urlMatch) {
      const matchedUrl = urlMatch[0];
      const remainingText = text
        .replace(matchedUrl, "")
        .trim()
        .replace(/^["“”\s]+|["“”\s]+$/g, "");
      url = matchedUrl;
      text = remainingText;
    }
  }

  // Construct W3C scroll-to-text fragment if both url and text are present
  if ((body.kind === undefined || kind === "highlight") && url.length > 0 && text.length > 0 && isHttpUrl(url) && !url.includes(":~:text=")) {
    const snippet = text.slice(0, 120);
    const encoded = encodeURIComponent(snippet);
    const separator = url.includes("#") ? ":~:text=" : "#:~:text=";
    url = `${url}${separator}${encoded}`;
  }

  if (url.length > 0 && !isHttpUrl(url)) return null;
  if (previewImageUrl.length > 0 && (!isHttpUrl(previewImageUrl) || previewImageUrl.length > 2048)) return null;
  if (faviconUrl.length > 0 && (!isHttpUrl(faviconUrl) || faviconUrl.length > 2048)) return null;
  if (new TextEncoder().encode(url).length > 8192 || new TextEncoder().encode(text).length > 10000 || title.length > 500) return null;
  if (!CAPTURE_SOURCES.has(source)) return null;

  return {
    captureId, returnAt, collectionId, newCollection, kind, markdown, canonicalUrl, author, publishedAt, truncated: body.truncated === true,
    url: url.length > 0 ? url : null,
    text: text.length > 0 ? text : null,
    title: title.length > 0 ? title : null,
    description: description.length > 0 ? description.slice(0, 2000) : null,
    previewImageUrl: previewImageUrl.length > 0 ? previewImageUrl : null,
    faviconUrl: faviconUrl.length > 0 ? faviconUrl : null,
    siteName: siteName.length > 0 ? siteName.slice(0, 200) : null,
    os: os.length > 0 ? os.slice(0, 100) : null,
    selector,
    source,
  };
}

function parseSelector(
  value: unknown,
): { before: string; after: string; exact?: string } | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const before = typeof raw.before === "string" ? raw.before.trim().slice(0, 300) : "";
  const after = typeof raw.after === "string" ? raw.after.trim().slice(0, 300) : "";
  const exact = typeof raw.exact === "string" ? raw.exact.trim().slice(0,10000) : undefined;
  if (!before && !after && !exact) return null;
  return { before, after, ...(exact ? { exact } : {}) };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const CAPTURE_SOURCES = new Set([
  "manual",
  "androidShare",
  "iosShare",
  "browserExtension",
  "desktopQuickCapture",
  "api",
]);

if (import.meta.main) {
  Deno.serve(createCaptureHandler());
}
