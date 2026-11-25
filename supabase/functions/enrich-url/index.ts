// enrich-url: fetches a URL and returns deterministic HTML, Open Graph and
// Twitter Card metadata. Open Graph wins, then Twitter Card, then plain HTML.
//
// Security model: this function is effectively public (guest mode), so it
// enforces strict SSRF protections: http/https only, private/loopback/link-
// local/cloud-metadata IPs are rejected (both by hostname blocklist and by
// DNS resolution), redirects are re-validated at every hop, and responses are
// bounded by size and timeout.
//
// It never writes to the `items` table and never exposes a service key.

import { handleInternalHealthCheck } from "../_shared/health.ts";

const MAX_HTML_BYTES = 2_000_000;
const MAX_REDIRECTS = 5;
const FETCH_TIMEOUT_MS = 10_000;
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

class UnsupportedError extends Error {}
class FetchError extends Error {
  readonly status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}
class TimeoutError extends Error {}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (data: unknown, status: number, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Cache-Control": "no-store", "Content-Type": "application/json", ...extraHeaders },
  });

const RATE_WINDOW_MS = 60_000;
const RATE_IP_LIMIT = 15;
const RATE_GLOBAL_LIMIT = 200;
const rateBuckets = new Map<string, number[]>();
let globalTimestamps: number[] = [];

export function resetEnrichRateLimitForTests(): void {
  rateBuckets.clear();
  globalTimestamps = [];
}

function checkEnrichRateLimit(req: Request): Response | null {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  globalTimestamps = globalTimestamps.filter((ts) => ts > cutoff);
  if (globalTimestamps.length >= RATE_GLOBAL_LIMIT) {
    return json({ error: "Too many URL enrichment requests. Try again shortly." }, 429, { "Retry-After": "60" });
  }
  const candidate = (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? "").trim().toLowerCase();
  const key = candidate && isIp(candidate) ? candidate : "unknown";
  const existing = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);
  if (existing.length >= RATE_IP_LIMIT) {
    rateBuckets.set(key, existing);
    return json({ error: "Too many URL enrichment requests. Try again shortly." }, 429, { "Retry-After": "60" });
  }
  if (!rateBuckets.has(key) && rateBuckets.size >= 2048) {
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey !== undefined) rateBuckets.delete(oldestKey);
  }
  existing.push(now);
  rateBuckets.set(key, existing);
  globalTimestamps.push(now);
  return null;
}

export const handler = async (req: Request): Promise<Response> => {
  const healthResponse = handleInternalHealthCheck(req, "enrich-url");
  if (healthResponse) {
    return healthResponse;
  }

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const limited = checkEnrichRateLimit(req);
  if (limited) return limited;

  let url: string;
  try {
    const raw = await readBodyLimited(req, 8192);
    const body = JSON.parse(raw);
    if (typeof body?.url !== "string" || body.url.trim().length === 0 || body.url.trim().length > 4096) {
      throw new Error("missing url");
    }
    url = body.url.trim();
  } catch (error) {
    if (error instanceof UnsupportedError) {
      return json({ error: "Request body too large" }, 413);
    }
    return json({ error: "Invalid body: expected {\"url\": string}" }, 400);
  }

  try {
    const result = await enrich(url);
    return json(result, 200);
  } catch (error) {
    if (error instanceof UnsupportedError) {
      return json({ error: error.message }, 422);
    }
    if (error instanceof TimeoutError) {
      return json({ error: "Timed out fetching URL" }, 504);
    }
    if (error instanceof FetchError) {
      return json({ error: error.message }, error.status);
    }
    console.error("enrich-url internal error", error);
    return json({ error: "Internal error" }, 500);
  }
};

// Only start the server when run directly (not when imported by tests).
if (import.meta.main) {
  Deno.serve(handler);
}

export function extractYouTubeVideoId(url: URL): string | null {
  const host = stripWww(url.hostname).toLowerCase();
  if (host === "youtube.com" || host === "m.youtube.com") {
    // 1. /watch?v=ID
    const v = url.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

    // 2. /shorts/ID, /embed/ID, /live/ID, /v/ID
    const match = url.pathname.match(/\/(?:shorts|embed|live|v)\/([a-zA-Z0-9_-]{11})/i);
    if (match?.[1]) return match[1];
  } else if (host === "youtu.be") {
    // youtu.be/ID
    const id = url.pathname.slice(1).split("/")[0]?.split("?")[0];
    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
  }
  return null;
}

async function fetchYouTubeOEmbed(urlStr: string, deadline: AbortSignal): Promise<{
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
} | null> {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(urlStr)}&format=json`;
    const res = await fetch(oembedUrl, {
      signal: AbortSignal.any([deadline, AbortSignal.timeout(4000)]),
      redirect: "error",
      headers: { "user-agent": USER_AGENT },
    });
    if (!res.ok) { await res.body?.cancel(); return null; }
    const data = JSON.parse(await readBodyLimited(res, 100_000));
    const rawThumb = typeof data?.thumbnail_url === "string" ? data.thumbnail_url.trim().slice(0, 2048) : undefined;
    let safeThumb: string | undefined;
    if (rawThumb) {
      try { safeThumb = parseAndValidateUrl(rawThumb).toString(); } catch { safeThumb = undefined; }
    }
    return {
      title: typeof data?.title === "string" ? data.title.slice(0, 500) : undefined,
      authorName: typeof data?.author_name === "string" ? data.author_name.slice(0, 300) : undefined,
      thumbnailUrl: safeThumb,
    };
  } catch {
    return null;
  }
}

async function enrich(raw: string) {
  const target = parseAndValidateUrl(raw);
  const deadline = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  const ytVideoId = extractYouTubeVideoId(target);

  // If it's a YouTube video, attempt fast oEmbed + guaranteed fallback
  let ytOEmbed: { title?: string; authorName?: string; thumbnailUrl?: string } | null = null;
  if (ytVideoId) {
    ytOEmbed = await fetchYouTubeOEmbed(target.toString(), deadline);
  }

  let html = "";
  let finalUrl = target.toString();
  try {
    const fetched = await fetchHtml(target, deadline);
    html = fetched.html;
    finalUrl = fetched.finalUrl;
  } catch (error) {
    // If HTML fetch failed (e.g. YouTube bot wall) but we have YouTube video ID, construct response
    if (ytVideoId && !(error instanceof UnsupportedError)) {
      return {
        domain: "youtube.com",
        siteName: ytOEmbed?.authorName ? `${ytOEmbed.authorName} • YouTube` : "YouTube",
        title: ytOEmbed?.title ?? "YouTube Video",
        description: null,
        faviconUrl: "https://www.youtube.com/s/desktop/f1725893/img/favicon_144x144.png",
        previewImageUrl: ytOEmbed?.thumbnailUrl ?? `https://i.ytimg.com/vi/${ytVideoId}/hqdefault.jpg`,
        classification: {
          contentType: "video",
          confidence: 0.98,
          source: "domainRule",
          structuredData: { videoId: ytVideoId, author: ytOEmbed?.authorName ?? null },
        },
      };
    }
    throw error;
  }

  const parsed = parseHtml(html, finalUrl);
  const finalUri = new URL(finalUrl);

  const jsonLd = extractJsonLd(html);
  const classification = classify(finalUri, parsed.ogType, jsonLd);

  // Final resolution for previewImageUrl
  let previewImage = parsed.previewImage;
  if (ytVideoId) {
    previewImage = ytOEmbed?.thumbnailUrl ?? previewImage ?? `https://i.ytimg.com/vi/${ytVideoId}/hqdefault.jpg`;
  }

  // Final resolution for title and siteName
  const title = (ytOEmbed?.title && ytOEmbed.title.trim().length > 0) ? ytOEmbed.title : parsed.title;
  const siteName = ytOEmbed?.authorName ? `${ytOEmbed.authorName} • YouTube` : parsed.siteName;
  const domain = stripWww(finalUri.hostname);
  const favicon = parsed.favicon ?? (ytVideoId ? "https://www.youtube.com/s/desktop/f1725893/img/favicon_144x144.png" : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`);

  return {
    domain,
    siteName,
    site_name: siteName,
    title,
    description: parsed.description,
    faviconUrl: favicon,
    favicon_url: favicon,
    previewImageUrl: previewImage,
    preview_image_url: previewImage,
    classification: {
      contentType: classification.type,
      type: classification.type,
      content_type: classification.type,
      confidence: classification.confidence,
      source: classification.source,
      structuredData: classification.structuredData ?? (ytVideoId ? { videoId: ytVideoId, author: ytOEmbed?.authorName ?? null } : null),
      structured_data: classification.structuredData ?? (ytVideoId ? { videoId: ytVideoId, author: ytOEmbed?.authorName ?? null } : null),
    },
  };
}

/**
 * Parse every `<script type="application/ld+json">` block in the document.
 * Each block may contain a single object, an array of objects, or a `@graph`
 * array of objects. Malformed blocks are skipped so one bad JSON-LD element
 * never breaks enrichment. Returns all parsed objects (flattened from graphs).
 */
export function extractJsonLd(html: string): Record<string, unknown>[] {
  const scriptPattern = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const blocks: Record<string, unknown>[] = [];
  let match: RegExpExecArray | null;
  while ((match = scriptPattern.exec(html)) !== null) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      continue; // one malformed block should not poison the rest
    }
    collectJsonLdObjects(parsed, blocks);
  }
  return blocks;
}

function collectJsonLdObjects(
  value: unknown,
  out: Record<string, unknown>[],
): void {
  if (Array.isArray(value)) {
    for (const item of value) collectJsonLdObjects(item, out);
    return;
  }
  if (value !== null && typeof value === "object") {
    out.push(value as Record<string, unknown>);
    const graph = (value as Record<string, unknown>)["@graph"];
    if (Array.isArray(graph)) {
      for (const item of graph) collectJsonLdObjects(item, out);
    }
  }
}

/**
 * Resolve the `@type` values present on an object, supporting both a single
 * string and an array of strings.
 */
function typesOf(obj: Record<string, unknown>): string[] {
  const t = obj["@type"];
  if (!t) return [];
  if (typeof t === "string") return [t];
  if (Array.isArray(t)) return t.filter((x) => typeof x === "string");
  return [];
}

/**
 * Classification priority:
 *   1. Strong domain/path rules
 *   2. JSON-LD @type
 *   3. Open Graph og:type
 *   4. URL-path heuristics
 *   5. link fallback
 */
export function classify(
  uri: URL,
  ogType: string | null,
  jsonLd: Record<string, unknown>[],
): Classification {
  const domain = stripWww(uri.hostname).toLowerCase();
  const path = uri.pathname.toLowerCase();

  const fromDomain = classifyByDomain(domain, path);
  if (fromDomain !== null) return fromDomain;

  const types = unique(
    jsonLd.flatMap((obj) => typesOf(obj)),
  );
  const fromJsonLd = classifyByJsonLdTypes(types, jsonLd);
  if (fromJsonLd !== null) return fromJsonLd;

  if (ogType) {
    const fromOg = classifyByOgType(ogType);
    if (fromOg !== null) return fromOg;
  }

  const fromPath = classifyByPath(path);
  if (fromPath !== null) return fromPath;

  return { type: "link", confidence: 0.5, source: "heuristic", structuredData: null };
}

export interface Classification {
  type: string;
  confidence: number;
  source: string;
  structuredData: Record<string, unknown> | null;
}

function matchesDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith("." + domain);
}

/** 1. Strong domain/path rules. */
export function classifyByDomain(
  domain: string,
  path: string,
): Classification | null {
  if (matchesDomain(domain, "youtube.com") || domain === "youtu.be") {
    return { type: "video", confidence: 0.98, source: "domainRule", structuredData: null };
  }
  if (
    domain === "github.com" &&
    path.split("/").filter(Boolean).length >= 2
  ) {
    const parts = path.split("/").filter(Boolean);
    const owner = parts[0]!;
    const repository = parts[1]!;
    return {
      type: "repository",
      confidence: 0.95,
      source: "domainRule",
      structuredData: { owner, repository },
    };
  }
  if (domain === "gitlab.com" || matchesDomain(domain, "gitlab.io")) {
    const parts = path.split("/").filter(Boolean);
    const owner = parts[0] ?? null;
    const repository = parts[1] ?? null;
    return {
      type: "repository",
      confidence: 0.9,
      source: "domainRule",
      structuredData:
        owner && repository ? { owner, repository } : null,
    };
  }
  if (
    /^(?:[a-z0-9-]+\.)*amazon\.(?:com|co\.uk|de|fr|ca|co\.jp|es|it|com\.au|in|nl|se|pl|com\.br|com\.mx)$/.test(domain)
  ) {
    return { type: "product", confidence: 0.9, source: "domainRule", structuredData: null };
  }
  if (
    domain === "open.spotify.com" ||
    (domain === "spotify.com" && path.startsWith("/track"))
  ) {
    return { type: "music", confidence: 0.92, source: "domainRule", structuredData: null };
  }
  if (
    domain === "eventbrite.com" ||
    matchesDomain(domain, "ticketmaster.com")
  ) {
    return { type: "event", confidence: 0.8, source: "domainRule", structuredData: null };
  }
  if (domain === "maps.google.com") {
    return { type: "place", confidence: 0.85, source: "domainRule", structuredData: null };
  }
  if (domain === "books.google.com" || domain === "goodreads.com") {
    return { type: "book", confidence: 0.85, source: "domainRule", structuredData: null };
  }
  return null;
}

/** 2. JSON-LD @type mappings. */
export function classifyByJsonLdTypes(
  types: string[],
  jsonLd: Record<string, unknown>[],
): Classification | null {
  if (types.length === 0) return null;

  // Try each type in order; pick the first that maps to our taxonomy.
  for (const rawType of types) {
    const mapped = typeByJsonLdType(rawType);
    if (mapped === null) continue;

    const match = jsonLd.find((obj) =>
      typesOf(obj).some(
        (t) => t.toLowerCase() === rawType.toLowerCase(),
      ),
    );
    const structuredData = extractStructuredData(mapped, match ?? null);
    const confidence = types.length > 1 ? 0.9 : 0.85;
    return { type: mapped, confidence, source: "jsonLd", structuredData };
  }
  return null;
}

export function typeByJsonLdType(type: string): string | null {
  const t = type.toLowerCase();
  switch (t) {
    case "article":
    case "newsarticle":
    case "blogposting":
    case "techarticle":
    case "scholarlyarticle":
    case "researchpublication":
      return "article";
    case "videoobject":
    case "clip":
    case "movie":
      return "video";
    case "product":
    case "productgroup":
      return "product";
    case "event":
    case "sportsevent":
    case "festival":
    case "musicevent":
    case "theaterevent":
      return "event";
    case "place":
    case "localbusiness":
    case "restaurant":
    case "store":
    case "hotel":
      return "place";
    case "book":
    case "audiobook":
      return "book";
    case "musicrecording":
    case "musicrelease":
    case "musicalbum":
    case "song":
      return "music";
    case "softwaresourcecode":
    case "softwareapplication":
    case "codeproject":
      return "repository";
    default:
      return null; // unknown Schema.org type degrades to link
  }
}

/** 3. Open Graph og:type mappings. */
export function classifyByOgType(ogType: string): Classification | null {
  const t = ogType.toLowerCase();
  if (
    t === "video.movie" ||
    t === "video.episode" ||
    t === "video.tv_show" ||
    t === "video.other" ||
    t === "video"
  ) {
    return { type: "video", confidence: 0.7, source: "ogType", structuredData: null };
  }
  if (t === "article" || t === "article:book" || t === "article:tag") {
    return { type: "article", confidence: 0.7, source: "ogType", structuredData: null };
  }
  if (
    t === "music.song" ||
    t === "music.album" ||
    t === "music.playlist" ||
    t === "music.radio_station"
  ) {
    return { type: "music", confidence: 0.7, source: "ogType", structuredData: null };
  }
  if (t === "product" || t === "product.group") {
    return { type: "product", confidence: 0.7, source: "ogType", structuredData: null };
  }
  if (t === "event" || t === "event.sports_event") {
    return { type: "event", confidence: 0.7, source: "ogType", structuredData: null };
  }
  if (t === "place") {
    return { type: "place", confidence: 0.65, source: "ogType", structuredData: null };
  }
  // og:type "website"/"profile"/"article:tag" and friends → link.
  return null;
}

/** 4. Weak URL-path heuristics. */
function classifyByPath(path: string): Classification | null {
  if (path.includes("/watch") || path.includes("/embed/")) {
    return { type: "video", confidence: 0.4, source: "heuristic", structuredData: null };
  }
  return null;
}

/**
 * Extract only the allowlisted, type-specific properties from the JSON-LD
 * object that matched the classification. Keeps the persisted payload small.
 */
function extractStructuredData(
  type: string,
  obj: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (!obj) return null;
  const allowlist = STRUCTURED_DATA_FIELDS[type];
  if (!allowlist) return null;

  const result: Record<string, unknown> = {};
  for (const field of allowlist) {
    if (Object.prototype.hasOwnProperty.call(obj, field)) {
      result[field] = obj[field];
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

const STRUCTURED_DATA_FIELDS: Record<string, string[]> = {
  article: ["headline", "author", "datePublished", "dateModified"],
  video: ["name", "duration", "uploadDate", "thumbnailUrl"],
  repository: ["owner", "repository"],
  product: ["name", "brand", "sku", "image"],
  event: ["name", "startDate", "endDate", "location"],
  place: ["name", "address", "geo"],
  book: ["name", "author", "isbn", "datePublished"],
  music: ["name", "duration", "uploadDate", "byArtist"],
};

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

export function extractOgType(html: string): string | null {
  const value = extractMeta(html, "og:type");
  return value && value.length > 0 ? value : null;
}

export function parseAndValidateUrl(raw: string): URL {
  let parsed: URL;
  try { parsed = new URL(raw); } catch { throw new UnsupportedError("Invalid URL"); }
  if (raw.length > 4096 || (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    parsed.username || parsed.password ||
    (parsed.port && parsed.port !== (parsed.protocol === "https:" ? "443" : "80"))) {
    throw new UnsupportedError("Unsupported URL");
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
  if (isBlockedHostname(host) || (isIp(host) && isPrivateIp(host))) throw new UnsupportedError("Blocked host");
  return parsed;
}

function isBlockedHostname(host: string): boolean {
  return !host || host === "localhost" ||
    /\.(localhost|local|internal|lan|home|test|invalid|onion)$/.test(host) ||
    (!isIp(host) && !host.includes("."));
}

function isIp(value: string): boolean {
  return value.includes(":") || /^\d+\.\d+\.\d+\.\d+$/.test(value);
}

// Conservative global-unicast policy: reject special-use and IPv4-mapped IPv6.
function isPrivateIp(ip: string): boolean {
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (lower.includes(":")) {
    return !/^[23][0-9a-f]{3}:/.test(lower) || /^2001:|^2002:|^3fff:/.test(lower);
  }
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(lower)) return true;
  const [a, b, c, d] = lower.split(".").map(Number);
  if ([a,b,c,d].some(value => !Number.isInteger(value) || value < 0 || value > 255)) return true;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113);
}

// Only address records are used for SSRF checks; do not require test
// resolvers to implement Deno's unrelated DNS record overloads.
type AddressResolver = (host: string, family: "A" | "AAAA") => Promise<string[]>;

export async function resolveAndValidateHost(rawHost: string, resolver: AddressResolver = Deno.resolveDns): Promise<void> {
  const host = rawHost.toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
  if (isBlockedHostname(host)) throw new UnsupportedError("Blocked host");
  if (isIp(host)) {
    if (isPrivateIp(host)) throw new UnsupportedError("Private host");
    return;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const addresses = await Promise.race([
      Promise.all((["A", "AAAA"] as const).map(async type => {
        try { return await resolver(host, type); }
        catch (error) {
          // A missing family is normal; any other resolver failure is not.
          if (error instanceof Error && error.name === "NotFound") return [];
          throw error;
        }
      })).then(results => results.flat()),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new TimeoutError()), 3000); }),
    ]);
    if (!addresses.length || addresses.some(isPrivateIp)) throw new UnsupportedError("Blocked host");
  } catch (error) {
    if (error instanceof UnsupportedError || error instanceof TimeoutError) throw error;
    throw new UnsupportedError("Unable to validate destination");
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function fetchHtml(url: URL, signal: AbortSignal): Promise<{ html: string; finalUrl: string }> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    current = parseAndValidateUrl(current.href);
    await resolveAndValidateHost(current.hostname);
    if (signal.aborted) throw new TimeoutError();

    let response: Response;
    try {
      response = await fetch(current, {
        redirect: "manual",
        signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
          "accept-language": "en-US,en;q=0.9",
          "cache-control": "no-cache",
          pragma: "no-cache",
          "sec-ch-ua": '"Chromium";v="128", "Not;A=Brand";v="24", "Google Chrome";v="128"',
          "sec-ch-ua-mobile": "?0",
          "sec-ch-ua-platform": '"macOS"',
          "sec-fetch-dest": "document",
          "sec-fetch-mode": "navigate",
          "sec-fetch-site": "none",
          "sec-fetch-user": "?1",
          "upgrade-insecure-requests": "1",
        },
      });
    } catch (error) {
      if (signal.aborted || (error as Error)?.name === "AbortError") {
        throw new TimeoutError();
      }
      throw new FetchError("Request failed");
    }

    if (response.status === 301 || response.status === 302 ||
        response.status === 303 || response.status === 307 ||
        response.status === 308) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) throw new FetchError("Redirect without location");
      current = new URL(location, current);
      continue;
    }
    if (!response.ok) { await response.body?.cancel(); if (response.status === 429) throw new FetchError("Rate limited", 429); throw new FetchError("Upstream request failed"); }

    const contentType = response.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      await response.body?.cancel();
      throw new UnsupportedError("Not HTML content");
    }

    try {
      const html = await readBodyLimited(response, MAX_HTML_BYTES);
      return { html, finalUrl: current.toString() };
    } catch (error) { if (signal.aborted) throw new TimeoutError(); throw error; }
  }
  throw new FetchError("Too many redirects");
}

async function readBodyLimited(
  message: Request | Response,
  maxBytes: number,
): Promise<string> {
  const reader = message.body?.getReader();
  if (!reader) throw new FetchError("Empty response body");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      await reader.cancel();
      throw new UnsupportedError("Response too large");
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(combined);
}

function parseHtml(html: string, finalUrl: string): {
  title: string | null;
  description: string | null;
  favicon: string | null;
  siteName: string | null;
  previewImage: string | null;
  ogType: string | null;
} {
  const base = extractBaseUrl(html, finalUrl);
  return {
    title:
      firstMeta(html, ["og:title", "twitter:title"]) ?? extractTitle(html),
    description:
      firstMeta(html, ["og:description", "twitter:description"]) ??
      extractMeta(html, "description"),
    favicon: resolveAbsoluteUrl(extractFavicon(html), base),
    siteName:
      extractMeta(html, "og:site_name") ??
      extractMeta(html, "application-name"),
    previewImage: resolveAbsoluteUrl(
      firstMeta(html, [
        "og:image",
        "og:image:url",
        "og:image:secure_url",
        "twitter:image",
        "twitter:image:src",
        "itemprop:image",
      ]) ?? extractLinkRel(html, "image_src"),
      base,
    ),
    ogType: extractOgType(html),
  };
}

function firstMeta(html: string, keys: string[]): string | null {
  for (const key of keys) {
    const value = extractMeta(html, key);
    if (value) return value;
  }
  return null;
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return null;
  const title = decodeEntities(match[1]).replace(/\s+/g, " ").trim();
  return title.length === 0 ? null : title;
}

function extractMeta(html: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  
  // 1. Match <meta property="key" content="..."> or <meta name="key" content="...">
  const pattern = new RegExp(
    `<meta[^>]+(?:name|property|itemprop)=["']${escaped}["'][^>]*>`,
    "gi",
  );
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const content = match[0].match(/content=["']([\s\S]*?)["']/i);
    if (content?.[1]) {
      const value = decodeEntities(content[1]).replace(/\s+/g, " ").trim();
      if (value.length > 0) return value;
    }
  }

  // 2. Match reversed attribute order: <meta content="..." property="key">
  const revPattern = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property|itemprop)=["']${escaped}["'][^>]*>`,
    "i",
  );
  const revMatch = html.match(revPattern);
  if (revMatch?.[1]) {
    const value = decodeEntities(revMatch[1]).replace(/\s+/g, " ").trim();
    if (value.length > 0) return value;
  }

  return null;
}

function extractLinkRel(html: string, relValue: string): string | null {
  const escaped = relValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `<link[^>]+rel=["'][^"']*${escaped}[^"']*["'][^>]*>`,
    "i",
  );
  const match = html.match(pattern);
  if (!match) return null;
  const href = match[0].match(/href=["']([\s\S]*?)["']/i);
  if (!href) return null;
  const value = decodeEntities(href[1]).trim();
  return value.length === 0 ? null : value;
}

function extractBaseUrl(html: string, finalUrl: string): string {
  const match = html.match(/<base[^>]+href=["']([^"']*)["'][^>]*>/i);
  if (!match) return finalUrl;
  try {
    return new URL(decodeEntities(match[1]).trim(), finalUrl).toString();
  } catch {
    return finalUrl;
  }
}

function resolveAbsoluteUrl(value: string | null, base: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  try {
    const resolved = new URL(trimmed, base).toString();
    return parseAndValidateUrl(resolved).toString();
  } catch {
    // Unresolvable or non-public URL; treat as absent.
  }
  return null;
}

function extractFavicon(html: string): string | null {
  const pattern = /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const rel = (match[0].match(/rel=["']([^"']*)["']/i)?.[1] ?? "")
      .toLowerCase();
    if (!rel.includes("icon")) continue;
    const href = match[0].match(/href=["']([^"']*)["']/i)?.[1];
    if (!href) continue;
    if (/^data:/i.test(href.trim())) continue;
    return decodeEntities(href).trim();
  }
  return null;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#0*39;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#(\d+);/g, (_, digits: string) =>
      String.fromCodePoint(Number(digits)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    );
}

function stripWww(host: string): string {
  return host.startsWith("www.") ? host.slice(4) : host;
}
