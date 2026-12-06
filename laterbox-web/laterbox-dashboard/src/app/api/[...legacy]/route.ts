// laterbox-web/laterbox-dashboard/src/app/api/[...legacy]/route.ts
import { getCloudflareContext } from '@opennextjs/cloudflare';

export const dynamic = 'force-dynamic';

// Preserve existing native-client and webhook URLs when app.laterbox.dev moves.
// Admin APIs are deliberately not exposed on the dashboard hostname.
const legacyPosts = new Set([
  '/api/ai/ios', '/api/ai/android',
  '/api/billing/apple/link', '/api/billing/apple/verify',
  '/api/billing/apple/webhook', '/api/billing/google/verify',
  '/api/billing/webhook', '/api/billing/whop/webhook',
  '/api/emails/unseen-digest',
]);

async function forward(request: Request) {
  const url = new URL(request.url);
  if ((request.method === 'GET' && url.pathname !== '/api/emails/unseen-digest') || !legacyPosts.has(url.pathname)) {
    return new Response('Not found', { status: 404 });
  }
  try {
    const { env } = getCloudflareContext();
    const web = (env as unknown as { LEGACY_WEB_API?: { fetch(request: Request): Promise<Response> } }).LEGACY_WEB_API;
    if (!web) throw new Error('Legacy API binding unavailable');
    // Keep method, raw request body, authorization and webhook signature headers intact.
    // The target is a fixed Worker service, never a caller-controlled external origin.
    const target = new URL(url.pathname + url.search, 'https://laterbox.dev');
    return await web.fetch(new Request(target, request));
  } catch {
    return Response.json({ error: 'API temporarily unavailable' }, { status: 503 });
  }
}

export const POST = forward;
export const GET = forward;
