import { authenticateAccount } from '../_shared/auth.ts';
import { handleInternalHealthCheck } from "../_shared/health.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const REQUEST_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;

type Dependencies = {
  fetch: typeof fetch;
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  createId: () => string;
  createToken: () => string;
  now: () => Date;
  hasProAccess: (userId: string) => Promise<boolean>;
};

type ConnectionBody = {
  action?: unknown;
  origin_installation_id?: unknown;
  request_id?: unknown;
  request_secret?: unknown;
};

const defaultDependencies = (): Dependencies => ({
  fetch,
  supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
  anonKey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  createId: () => crypto.randomUUID(),
  createToken: () => `lb_ext_${crypto.randomUUID().replaceAll("-", "")}`,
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
    return response.ok && (await response.json()) === true;
  },
});

export const createConnectionHandler = (
  overrides: Partial<Dependencies> = {},
): ((request: Request) => Promise<Response>) => {
  const dependencies = { ...defaultDependencies(), ...overrides };

  return async (request: Request): Promise<Response> => {
    const healthResponse = handleInternalHealthCheck(request, "extension-connect");
    if (healthResponse) {
      return healthResponse;
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    let body: ConnectionBody;
    try {
      body = await readBoundedJson(request, 8192) as ConnectionBody;
    } catch (error) {
      if (error instanceof RequestError) {
        return json({ error: error.message }, error.status);
      }
      return json({ error: "Invalid JSON body" }, 400);
    }

    const action = typeof body.action === "string" ? body.action : "";
    const requestId = typeof body.request_id === "string" ? body.request_id : "";
    const requestSecret =
      typeof body.request_secret === "string" ? body.request_secret : "";

    try {
      if (action === "request") {
        return await createRequest(requestId, requestSecret, dependencies);
      }
      if (action === "approve") {
        return await approveRequest(
          request,
          requestId,
          requestSecret,
          dependencies,
          typeof body.origin_installation_id === "string" ? body.origin_installation_id : null,
        );
      }
      if (action === "exchange") {
        return await exchangeRequest(requestId, requestSecret, dependencies);
      }
      if (action === "status") {
        return await statusRequest(requestId, requestSecret, dependencies);
      }
      if (action === "entitlement") {
        return await checkEntitlement(request, dependencies);
      }
      if (action === "revoke") {
        return await revokeSession(request, dependencies);
      }
      return json({ error: "Unknown action" }, 400);
    } catch (error) {
      console.error("extension-connect internal error", error);
      return json({ error: "Internal error" }, 500);
    }
  };
};

async function createRequest(
  requestId: string,
  requestSecret: string,
  dependencies: Dependencies,
): Promise<Response> {
  if (!validRequestValues(requestId, requestSecret)) {
    return json({ error: "Invalid connection request" }, 400);
  }

  const now = dependencies.now();
  const response = await adminFetch(
    "/rest/v1/extension_connection_requests",
    dependencies,
    {
      method: "POST",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({
        request_id: requestId,
        secret_hash: await hash(requestSecret),
        created_at: now.toISOString(),
        expires_at: new Date(now.getTime() + REQUEST_TTL_MS).toISOString(),
      }),
    },
  );
  if (response.status === 409) {
    return json({ error: "Connection request already exists" }, 409);
  }
  if (!response.ok) return json({ error: "Could not create request" }, 502);
  return json({ status: "pending" }, 201);
}

async function approveRequest(
  request: Request,
  requestId: string,
  requestSecret: string,
  dependencies: Dependencies,
  originInstallationId: string | null,
): Promise<Response> {
  const token = bearerToken(request.headers.get("authorization"));
  if (token === null) return json({ error: "Authentication required" }, 401);
  if (!validRequestValues(requestId, requestSecret)) {
    return json({ error: "Invalid connection request" }, 400);
  }

  const userId = await authenticateUser(token, dependencies);
  if (userId === null) return json({ error: "Invalid access token" }, 401);

  const connection = await findRequest(requestId, requestSecret, dependencies);
  if (connection === null || connection.used_at !== null) {
    return json({ error: "Connection request expired or unavailable" }, 410);
  }
  if (new Date(connection.expires_at).getTime() <= dependencies.now().getTime()) {
    return json({ error: "Connection request expired" }, 410);
  }

  const nowIso = dependencies.now().toISOString();
  const response = await adminFetch(
    `/rest/v1/extension_connection_requests?request_id=eq.${encodeURIComponent(requestId)}&user_id=is.null&used_at=is.null&expires_at=gt.${encodeURIComponent(nowIso)}`,
    dependencies,
    {
      method: "PATCH",
      headers: { prefer: "return=representation" },
      body: JSON.stringify({ user_id: userId, origin_installation_id: originInstallationId && /^[0-9a-f-]{36}$/i.test(originInstallationId) ? originInstallationId : null, approved_at: nowIso }),
    },
  );
  if (!response.ok) return json({ error: "Could not approve request" }, 502);
  const updated = await response.json().catch(() => []);
  if (!Array.isArray(updated) || updated.length !== 1) {
    return json({ error: "Connection request expired or unavailable" }, 410);
  }
  return json({ status: "approved" }, 200);
}

async function exchangeRequest(
  requestId: string,
  requestSecret: string,
  dependencies: Dependencies,
): Promise<Response> {
  if (!validRequestValues(requestId, requestSecret)) {
    return json({ error: "Invalid connection request" }, 400);
  }

  const connection = await findRequest(requestId, requestSecret, dependencies);
  if (connection === null || connection.user_id === null) {
    return json({ error: "Connection request is not approved" }, 409);
  }
  if (new Date(connection.expires_at).getTime() <= dependencies.now().getTime()) {
    return json({ error: "Connection request expired" }, 410);
  }

  // Derive a retryable credential from the high-entropy approval secret, not a user token.
  const token = `lb_ext_${await hash(`connection:${requestId}:${requestSecret}`)}`;
  const tokenHash = await hash(token);
  if (connection.used_at !== null) {
    const existing = await adminFetch(`/rest/v1/extension_sessions?select=user_id&token_hash=eq.${tokenHash}&revoked_at=is.null&expires_at=gt.${encodeURIComponent(dependencies.now().toISOString())}`,dependencies);
    const rows = existing.ok ? await existing.json() : [];
    if (rows[0]?.user_id !== connection.user_id) return json({error:'Connection unavailable; approve again'},409);
    return json({extensionToken:token,userId:connection.user_id,captureAllowed:true,isPro:await dependencies.hasProAccess(connection.user_id)},200);
  }
  const now = dependencies.now();
  const inserted = await adminFetch(
    "/rest/v1/extension_sessions?on_conflict=token_hash",
    dependencies,
    {
      method: "POST",
      headers: { prefer: "return=minimal,resolution=ignore-duplicates" },
      body: JSON.stringify({
        id: dependencies.createId(),
        user_id: connection.user_id,
        origin_installation_id: connection.origin_installation_id ?? null,
        token_hash: tokenHash,
        created_at: now.toISOString(),
        expires_at: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
      }),
    },
  );
  if (!inserted.ok) return json({ error: "Could not create extension session" }, 502);

  const markedUsed = await adminFetch(
    `/rest/v1/extension_connection_requests?request_id=eq.${encodeURIComponent(requestId)}`,
    dependencies,
    {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ used_at: now.toISOString() }),
    },
  );
  if (!markedUsed.ok) return json({error:"Could not finalize connection"},502);
  const isPro = await dependencies.hasProAccess(connection.user_id);
  return json({ extensionToken: token, userId: connection.user_id, captureAllowed: true, isPro }, 200);
}

async function checkEntitlement(
  request: Request,
  dependencies: Dependencies,
): Promise<Response> {
  const token = bearerToken(request.headers.get("authorization"));
  if (token === null || !token.startsWith("lb_ext_")) {
    return json({ error: "Extension authentication required" }, 401);
  }

  const response = await adminFetch(
    `/rest/v1/extension_sessions?token_hash=eq.${encodeURIComponent(await hash(token))}&revoked_at=is.null&select=user_id,expires_at`,
    dependencies,
  );
  if (!response.ok) return json({ error: "Could not verify session" }, 502);
  const rows = await response.json();
  const session = Array.isArray(rows) ? rows[0] : null;
  if (!session || typeof session.user_id !== "string") {
    return json({ error: "Session invalid or expired" }, 401);
  }
  if (new Date(session.expires_at).getTime() <= dependencies.now().getTime()) {
    return json({ error: "Session expired" }, 401);
  }

  const isPro = await dependencies.hasProAccess(session.user_id);
  return json({ captureAllowed: true, isPro, userId: session.user_id }, 200);
}

async function revokeSession(
  request: Request,
  dependencies: Dependencies,
): Promise<Response> {
  const token = bearerToken(request.headers.get("authorization"));
  if (token === null || !token.startsWith("lb_ext_")) {
    return json({ error: "Extension authentication required" }, 401);
  }

  const response = await adminFetch(
    `/rest/v1/extension_sessions?token_hash=eq.${encodeURIComponent(await hash(token))}`,
    dependencies,
    {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ revoked_at: dependencies.now().toISOString() }),
    },
  );
  if (!response.ok) return json({ error: "Could not revoke session" }, 502);
  return json({ status: "revoked" }, 200);
}

async function statusRequest(
  requestId: string,
  requestSecret: string,
  dependencies: Dependencies,
): Promise<Response> {
  if (!validRequestValues(requestId, requestSecret)) {
    return json({ error: "Invalid connection request" }, 400);
  }

  const connection = await findRequest(requestId, requestSecret, dependencies);
  if (connection === null) {
    return json({ error: "Connection request not found" }, 404);
  }
  if (connection.used_at !== null) return json({ status: "used" }, 200);
  if (connection.user_id !== null) return json({ status: "approved" }, 200);
  return json({ status: "pending" }, 200);
}

async function findRequest(
  requestId: string,
  requestSecret: string,
  dependencies: Dependencies,
): Promise<{
  user_id: string | null;
  expires_at: string;
  used_at: string | null;
  origin_installation_id?: string | null;
} | null> {
  const response = await adminFetch(
    `/rest/v1/extension_connection_requests?select=user_id,expires_at,used_at,secret_hash,origin_installation_id&request_id=eq.${encodeURIComponent(requestId)}`,
    dependencies,
  );
  if (!response.ok) return null;
  const rows = await response.json();
  const row = Array.isArray(rows) ? rows[0] : null;
  if (
    row == null ||
    typeof row.secret_hash !== "string" ||
    !constantTimeEqual(row.secret_hash, await hash(requestSecret))
  ) {
    return null;
  }
  return row;
}

async function authenticateUser(
  token: string,
  dependencies: Dependencies,
): Promise<string | null> {
  return authenticateAccount(token, dependencies);
}

async function adminFetch(
  path: string,
  dependencies: Dependencies,
  init: RequestInit = {},
): Promise<Response> {
  return dependencies.fetch(`${dependencies.supabaseUrl}${path}`, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(10_000),
    headers: {
      apikey: dependencies.serviceRoleKey,
      authorization: `Bearer ${dependencies.serviceRoleKey}`,
      "content-type": "application/json",
      ...init.headers,
    },
  });
}

function validRequestValues(requestId: string, requestSecret: string): boolean {
  return (
    /^[a-zA-Z0-9_-]{16,128}$/.test(requestId) &&
    requestSecret.length >= 32 &&
    requestSecret.length <= 256
  );
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

class RequestError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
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

function bearerToken(value: string | null): string | null {
  const match = value?.match(/^Bearer\s+(.+)$/i);
  return match?.[1] ?? null;
}

async function hash(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function json(data: unknown, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

if (import.meta.main) {
  Deno.serve(createConnectionHandler());
}
