// laterbox-web/src/lib/security/public-fetch.ts
import { isIP } from 'node:net';
import { lookup } from 'node:dns/promises';

export class UnsafeUrlError extends Error {}

export function isPublicAddress(address: string): boolean {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, '');
  if (isIP(ip) === 4) {
    const [a,b,c] = ip.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113));
  }
  // Conservatively permit only global unicast IPv6; exclude special-use ranges.
  if (isIP(ip) === 6) return /^[23]/.test(ip) && !/^2001:|^2002:|^3fff:/.test(ip);
  return false;
}

export function parsePublicUrl(raw: string): URL {
  let url: URL;
  try { url = new URL(raw); } catch { throw new UnsafeUrlError('Invalid URL'); }
  const host = url.hostname.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
    (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80')) ||
    !host || host === 'localhost' || /\.(localhost|local|internal|lan|home|test|invalid|onion)$/.test(host) ||
    (isIP(host) ? !isPublicAddress(host) : !host.includes('.'))) {
    throw new UnsafeUrlError('URL destination is not allowed');
  }
  return url;
}

export async function validatePublicUrl(raw: string, signal?: AbortSignal): Promise<URL> {
  signal?.throwIfAborted();
  const url = parsePublicUrl(raw);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!isIP(host)) {
    let addresses;
    // Cloudflare Workers supports DNS-over-HTTPS via its public fetch runtime.
    // Resolve both families; fail closed on resolver errors or empty answers.
    const runtime = (globalThis as { WebSocketPair?: unknown }).WebSocketPair;
    try {
      if (typeof runtime !== 'undefined') {
        const results = await Promise.all(['A','AAAA'].map(async type => {
          const dns = new URL('https://cloudflare-dns.com/dns-query');
          dns.searchParams.set('name', host);
          dns.searchParams.set('type', type);
          const response = await fetch(dns, {headers: {accept: 'application/dns-json'}, redirect: 'error', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(3000)]) : AbortSignal.timeout(3000)});
          if (!response.ok) throw new Error('DNS failure');
          const payload = await response.json() as {Status: number; Answer?: {type: number; data: string}[]};
          if (payload.Status !== 0) throw new Error('DNS failure');
          return (payload.Answer || []).filter(a => a.type === 1 || a.type === 28).map(a => ({address: a.data}));
        }));
        addresses = results.flat();
      } else {
        addresses = await lookup(host, {all: true, verbatim: true});
      }
    } catch { throw new UnsafeUrlError('Unable to validate destination'); }
    if (!addresses.length || addresses.some(a => !isPublicAddress(a.address))) throw new UnsafeUrlError('URL destination is not allowed');
  }
  return url;
}

export async function fetchPublicText(raw: string, options: {headers?: Record<string,string>; signal: AbortSignal; maxBytes: number; contentType: RegExp}): Promise<{text: string; finalUrl: string}> {
  let current = raw;
  for (let hop = 0; hop <= 5; hop++) {
    options.signal.throwIfAborted();
    const url = await validatePublicUrl(current, options.signal);
    options.signal.throwIfAborted();
    // Cloudflare global_fetch_strictly_public is the production connection-level guard.
    // Outside that runtime, do not use unpinned global fetch for untrusted destinations.
    if (typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair === 'undefined') {
      throw new Error('Public-only egress runtime required');
    }
    const response = await fetch(url, {headers: options.headers, signal: options.signal, redirect: 'manual', cache: 'no-store'});
    if ([301,302,303,307,308].includes(response.status)) {
      await response.body?.cancel();
      const location = response.headers.get('location');
      if (!location || hop === 5) throw new UnsafeUrlError('Invalid redirect');
      current = new URL(location, url).href;
      continue;
    }
    if (!response.ok || !options.contentType.test(response.headers.get('content-type') || '')) {
      await response.body?.cancel();
      throw new Error('Unsupported response');
    }
    if (Number(response.headers.get('content-length') || 0) > options.maxBytes) {
      await response.body?.cancel();
      throw new Error('Response too large');
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Empty response');
    const decoder = new TextDecoder();
    let bytes = 0, text = '';
    try {
      while (true) {
        options.signal.throwIfAborted();
        const {done, value} = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > options.maxBytes) throw new Error('Response too large');
        text += decoder.decode(value, {stream: true});
      }
      return {text: text + decoder.decode(), finalUrl: url.href};
    } finally { await reader.cancel().catch(() => {}); }
  }
  throw new UnsafeUrlError('Too many redirects');
}
