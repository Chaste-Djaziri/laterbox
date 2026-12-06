import { enforceEnrichmentLimits } from '@/lib/security/enrichment-rate-limit';
import { readBoundedJson, RequestBodyError } from '@/lib/security/bounded-json';
import { NextRequest, NextResponse } from 'next/server';
import { fetchPublicText, parsePublicUrl, UnsafeUrlError } from '@/lib/security/public-fetch';
import { extractArticleContent } from '@/lib/reader/articleExtractor';

const MAX_HTML_BYTES = 1_500_000;
const FETCH_TIMEOUT_MS = 10_000;

// Rotate user agents to improve success rate across different sites
const USER_AGENTS = [
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  'Twitterbot/1.0',
];

function safeCodePoint(value: number): string {
  return Number.isInteger(value) && value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff)
    ? String.fromCodePoint(value) : '\uFFFD';
}

function matchesDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith('.' + domain);
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#0*39;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_, digits: string) => safeCodePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => safeCodePoint(parseInt(hex, 16)));
}

function extractMeta(html: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  
  // 1. <meta property="key" content="..."> or <meta name="key" content="...">
  const pattern = new RegExp(`<meta[^>]+(?:name|property|itemprop)=["']${escaped}["'][^>]*>`, 'gi');
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const content = match[0].match(/content=["']([\s\S]*?)["']/i);
    if (content?.[1]) {
      const value = decodeHtmlEntities(content[1]).replace(/\s+/g, ' ').trim();
      if (value.length > 0) return value;
    }
  }

  // 2. Reversed <meta content="..." property="key">
  const revPattern = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property|itemprop)=["']${escaped}["'][^>]*>`,
    'i'
  );
  const revMatch = html.match(revPattern);
  if (revMatch?.[1]) {
    const value = decodeHtmlEntities(revMatch[1]).replace(/\s+/g, ' ').trim();
    if (value.length > 0) return value;
  }

  return null;
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return null;
  const title = decodeHtmlEntities(match[1]).replace(/\s+/g, ' ').trim();
  return title.length === 0 ? null : title;
}

function extractKeywords(html: string): string[] {
  const raw: string[] = [];

  // <meta name="keywords" content="...">
  const kwMeta = extractMeta(html, 'keywords');
  if (kwMeta) {
    raw.push(...kwMeta.split(/[,;|]/).map((k) => k.trim()).filter(Boolean));
  }

  // article:tag
  const tagPattern = /<meta[^>]+(?:property|name)=["']article:tag["'][^>]*>/gi;
  let tm: RegExpExecArray | null;
  while ((tm = tagPattern.exec(html)) !== null) {
    const c = tm[0].match(/content=["']([^"']+)["']/i)?.[1];
    if (c) raw.push(decodeHtmlEntities(c).trim());
  }

  // og:tag (some CMSes)
  const ogTag = extractMeta(html, 'og:tag');
  if (ogTag) raw.push(...ogTag.split(/[,;|]/).map((k) => k.trim()).filter(Boolean));

  // Deduplicate, lowercase, trim, max 8 tags
  const seen = new Set<string>();
  return raw
    .map((k) => k.toLowerCase().replace(/[#_]/g, ' ').trim())
    .filter((k) => k.length > 1 && k.length < 40)
    .filter((k) => {
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 8);
}

function extractFavicon(html: string, baseUrl: string): string | null {
  const pattern = /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const href = match[0].match(/href=["']([^"']*)["']/i)?.[1];
    if (href) {
      const clean = decodeHtmlEntities(href).trim();
      if (clean) {
        try {
          const resolved = resolveAbsoluteUrl(clean, baseUrl);
          if (resolved) return resolved;
        } catch {
          // Ignore invalid URL
        }
      }
    }
  }
  try {
    return resolveAbsoluteUrl('/favicon.ico', baseUrl);
  } catch {
    return null;
  }
}

function resolveAbsoluteUrl(value: string | null, base: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  try {
    return parsePublicUrl(new URL(trimmed, base).href).href;
  } catch {
    // Ignore invalid URL
  }
  return null;
}

function classifyUrl(url: URL, ogType: string | null): string {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname.toLowerCase();

  if (matchesDomain(host, 'youtube.com') || host === 'youtu.be' || matchesDomain(host, 'vimeo.com') || (ogType && ogType.startsWith('video'))) {
    return 'video';
  }
  if (matchesDomain(host, 'spotify.com') || matchesDomain(host, 'soundcloud.com') || matchesDomain(host, 'lyricarw.com') || (ogType && ogType.startsWith('music'))) {
    return 'music';
  }
  if (host === 'github.com' || host === 'gitlab.com') {
    return 'repository';
  }
  if (ogType === 'article' || path.includes('/blog/') || path.includes('/post/') || path.includes('/article/')) {
    return 'article';
  }
  return 'link';
}

interface EmbedInfo {
  embedProvider: string;
  embedUrl: string;
  embedHeight: number;
}

function detectEmbed(rawUrl: string): EmbedInfo | null {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const path = url.pathname;

    // YouTube
    const ytMatch = rawUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/);
    if (ytMatch?.[1] && (matchesDomain(host, 'youtube.com') || host === 'youtu.be')) {
      return {
        embedProvider: 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=0&rel=0`,
        embedHeight: 315,
      };
    }

    // Vimeo
    const vimeoMatch = rawUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeoMatch?.[1] && matchesDomain(host, 'vimeo.com')) {
      return {
        embedProvider: 'Vimeo',
        embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
        embedHeight: 315,
      };
    }

    // Spotify
    const spotifyMatch = rawUrl.match(/open\.spotify\.com\/(track|album|playlist|episode|show)\/([a-zA-Z0-9]+)/);
    if (spotifyMatch && host === 'open.spotify.com') {
      const type = spotifyMatch[1];
      const id = spotifyMatch[2];
      return {
        embedProvider: 'Spotify',
        embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator`,
        embedHeight: type === 'track' ? 152 : 352,
      };
    }

    // SoundCloud
    if (matchesDomain(host, 'soundcloud.com') && path.length > 3 && path.includes('/')) {
      const encoded = encodeURIComponent(rawUrl);
      return {
        embedProvider: 'SoundCloud',
        embedUrl: `https://w.soundcloud.com/player/?url=${encoded}&color=%23ff5500&auto_play=false&hide_related=false&show_comments=true&show_user=true&show_reposts=false&show_teaser=true`,
        embedHeight: 166,
      };
    }

    // Lyrica
    const lyricaMatch = rawUrl.match(/lyricarw\.com\/(?:embed\/song|songs)\/([a-zA-Z0-9_-]+)/);
    if (lyricaMatch?.[1] && matchesDomain(host, 'lyricarw.com')) {
      return {
        embedProvider: 'Lyrica',
        embedUrl: `https://lyricarw.com/embed/song/${lyricaMatch[1]}`,
        embedHeight: 152,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

interface OEmbedData {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
  provider_name?: string;
  description?: string;
}

async function fetchOEmbed(rawUrl: string, host: string, deadline: AbortSignal): Promise<OEmbedData | null> {
  try {
    let oembedEndpoint = '';
    if (matchesDomain(host, 'youtube.com') || host === 'youtu.be') {
      oembedEndpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`;
    } else if (matchesDomain(host, 'vimeo.com')) {
      oembedEndpoint = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(rawUrl)}`;
    } else if (matchesDomain(host, 'spotify.com')) {
      oembedEndpoint = `https://open.spotify.com/oembed?url=${encodeURIComponent(rawUrl)}`;
    } else if (matchesDomain(host, 'soundcloud.com')) {
      oembedEndpoint = `https://soundcloud.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`;
    }
    if (!oembedEndpoint) return null;
    const res = await fetchPublicText(oembedEndpoint, { signal: AbortSignal.any([deadline, AbortSignal.timeout(6000)]), maxBytes: 100000, contentType: /json/i });
    const data: unknown = JSON.parse(res.text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const fields = data as Record<string, unknown>;
    const result: OEmbedData = {};
    for (const field of ['title', 'author_name', 'thumbnail_url', 'provider_name', 'description'] as const) {
      if (typeof fields[field] === 'string') result[field] = fields[field].slice(0, 4096);
    }
    return result;
  } catch {
    return null;
  }
}

function isGenericTitle(t: string | null | undefined): boolean {
  if (!t) return true;
  const l = t.trim().toLowerCase();
  return (
    l.length === 0 ||
    l === 'youtube' ||
    l.includes('video playlist') ||
    l === 'untitled' ||
    l.startsWith('http://') ||
    l.startsWith('https://') ||
    l === 'watch' ||
    l === 'before you continue to youtube'
  );
}

export async function POST(req: NextRequest) {
  try {
    const denied = await enforceEnrichmentLimits(req);
    if (denied) return denied;
    const body = (await readBoundedJson(req, 16_384)) as Record<string, unknown>;
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';

    if (!rawUrl || rawUrl.length > 4096 || !/^https?:\/\//i.test(rawUrl)) {
      return NextResponse.json({ error: 'Valid http/https URL required' }, { status: 400 });
    }

    const target = parsePublicUrl(rawUrl);
    const deadline = AbortSignal.timeout(FETCH_TIMEOUT_MS);
    const domain = target.hostname.replace(/^www\./i, '');
    const host = target.hostname.toLowerCase().replace(/^www\./i, '');

    // Fast-path oEmbed query for media sites (YouTube, Vimeo, Spotify, SoundCloud)
    const oembedPromise = fetchOEmbed(rawUrl, host, deadline);

    let html = '';
    let finalUrl = target.toString();

    // Try each UA in turn — stop as soon as we get a valid HTML response
    for (const ua of USER_AGENTS) {
      if (deadline.aborted) break;
      try {
        const isBot = ua.startsWith('facebook') || ua.startsWith('Twitter');
        const headers: Record<string, string> = {
          'user-agent': ua,
          accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'accept-language': 'en-US,en;q=0.9',
        };
        if (!isBot) {
          headers['sec-ch-ua'] = '"Chromium";v="128", "Not;A=Brand";v="24", "Google Chrome";v="128"';
          headers['sec-ch-ua-mobile'] = '?0';
          headers['sec-fetch-dest'] = 'document';
          headers['sec-fetch-mode'] = 'navigate';
          headers['sec-fetch-site'] = 'none';
        }
        const response = await fetchPublicText(target.href, { signal: deadline, headers, maxBytes: MAX_HTML_BYTES, contentType: /text\/html|application\/xhtml\+xml/i });
        finalUrl = response.finalUrl;
        html = response.text;
        if (html.length > 200) break;
      } catch (error) {
        if (error instanceof UnsafeUrlError) throw error;
      }
    }

    const oembed = await oembedPromise;
    const finalUri = new URL(finalUrl);
    const article = html ? extractArticleContent(html, finalUrl) : null;

    let title =
      (oembed?.title && !isGenericTitle(oembed.title) ? oembed.title : null) ||
      article?.title ||
      extractMeta(html, 'og:title') ||
      extractMeta(html, 'twitter:title') ||
      extractTitle(html);

    if (isGenericTitle(title) && oembed?.title) {
      title = oembed.title;
    }
    if (!title || isGenericTitle(title)) {
      title = domain;
    }

    const description =
      extractMeta(html, 'og:description') ||
      extractMeta(html, 'twitter:description') ||
      extractMeta(html, 'description') ||
      article?.description ||
      oembed?.description ||
      (oembed?.author_name ? `${oembed.provider_name || 'Media'} by ${oembed.author_name}` : null) ||
      (article?.textContent ? article.textContent.slice(0, 240).trim() : null);

    const rawImage =
      extractMeta(html, 'og:image') ||
      extractMeta(html, 'og:image:url') ||
      extractMeta(html, 'og:image:secure_url') ||
      extractMeta(html, 'twitter:image') ||
      extractMeta(html, 'twitter:image:src') ||
      extractMeta(html, 'thumbnail') ||
      extractMeta(html, 'image');

    let previewImageUrl =
      resolveAbsoluteUrl(rawImage, finalUrl) ||
      resolveAbsoluteUrl(oembed?.thumbnail_url || null, finalUrl) ||
      resolveAbsoluteUrl(article?.previewImageUrl || null, finalUrl) ||
      null;

    // Fallback: check link[rel="image_src"] or apple-touch-icon if no image found yet
    if (!previewImageUrl && html) {
      const linkImg = html.match(/<link[^>]+rel=["'](?:image_src|apple-touch-icon)["'][^>]+href=["']([^"']+)["']/i);
      if (linkImg?.[1]) {
        previewImageUrl = resolveAbsoluteUrl(decodeHtmlEntities(linkImg[1]), finalUrl);
      }
    }

    // For YouTube, ensure high-quality thumbnail if present
    const ytMatch = rawUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/);
    if (ytMatch?.[1] && (matchesDomain(host, 'youtube.com') || host === 'youtu.be') && (!previewImageUrl || previewImageUrl.includes('hqdefault'))) {
      previewImageUrl = `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg`;
    }

    const siteName =
      oembed?.provider_name ||
      extractMeta(html, 'og:site_name') ||
      extractMeta(html, 'application-name') ||
      (matchesDomain(host, 'youtube.com') ? 'YouTube' : domain);

    const faviconUrl = extractFavicon(html, finalUrl) || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
    const ogType = extractMeta(html, 'og:type');
    const contentType = classifyUrl(finalUri, ogType);
    const embed = detectEmbed(rawUrl);

    // Build author, publish time, and reading stats
    const author =
      article?.author ||
      extractMeta(html, 'author') ||
      extractMeta(html, 'article:author') ||
      oembed?.author_name ||
      null;

    const publishedTime =
      article?.publishedTime ||
      extractMeta(html, 'article:published_time') ||
      null;

    const readingTimeMinutes = article?.readingTimeMinutes || 1;
    const markdown = article?.markdown || '';
    const htmlContent = article?.htmlContent || '';
    const textContent = article?.textContent || '';

    // Build intelligent, contextual keywords from page and oEmbed metadata
    const extractedKeywords = extractKeywords(html);
    if (oembed?.title) {
      const titleTokens = oembed.title
        .split(/[/|\\:–—•[\](){}"]+/)
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 2 && t.length < 35);
      extractedKeywords.push(...titleTokens);
    }
    if (oembed?.author_name) {
      extractedKeywords.push(oembed.author_name.toLowerCase());
    }
    if (matchesDomain(host, 'youtube.com') || host === 'youtu.be') {
      extractedKeywords.push('video', 'youtube');
    }

    // Deduplicate and filter out standalone generic 'playlist'
    const seen = new Set<string>();
    const keywords = extractedKeywords
      .map((k) => k.replace(/[#_]/g, ' ').trim().toLowerCase())
      .filter((k) => k.length > 1 && k !== 'playlist' && k !== 'video playlist')
      .filter((k) => {
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 10);

    const result = {
      domain,
      siteName,
      site_name: siteName,
      title,
      description,
      faviconUrl,
      favicon_url: faviconUrl,
      previewImageUrl,
      preview_image_url: previewImageUrl,
      keywords,
      author,
      publishedTime,
      readingTimeMinutes,
      markdown,
      htmlContent,
      textContent,
      embedProvider: embed?.embedProvider ?? oembed?.provider_name ?? null,
      embedUrl: embed?.embedUrl ?? null,
      embedHeight: embed?.embedHeight ?? null,
      classification: {
        contentType,
        type: contentType,
        content_type: contentType,
        confidence: 0.95,
        source: oembed ? 'oEmbed' : 'htmlMeta',
      },
    };

    return NextResponse.json(result, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { 'Cache-Control': 'no-store' } });
    if (error instanceof UnsafeUrlError) return NextResponse.json({ error: 'URL destination is not allowed.' }, { status: 422, headers: { 'Cache-Control': 'no-store' } });
    console.error('[API/Enrich] error:', error);
    return NextResponse.json({ error: 'Internal enrich error' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
