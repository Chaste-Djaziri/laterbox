import { renderUnseenDigestHtml } from '@/lib/email/unseen-digest-template';
import type { UnseenDigestItem } from '@/lib/email/types';

export const dynamic = 'force-dynamic';

const SAMPLE_ITEMS: UnseenDigestItem[] = [
  {
    id: 'demo-1',
    title: 'Designing Fluid Interfaces and Modern Web Interactions',
    url: 'https://developer.apple.com/design/fluid-interfaces',
    type: 'article',
    status: 'inbox',
    seen: false,
    created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    metadata: {
      domain: 'developer.apple.com',
      site_name: 'Apple Developer',
      description: 'An in-depth exploration of gesture-driven animations, tactile feedback, and natural user interfaces.',
      content_type: 'article',
      preview_image_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80',
    },
  },
  {
    id: 'demo-2',
    title: 'Building Liquid Glass & Micro-Interactions in SwiftUI',
    url: 'https://youtube.com/watch?v=sample123',
    type: 'video',
    status: 'inbox',
    seen: false,
    created_at: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
    metadata: {
      domain: 'youtube.com',
      site_name: 'YouTube',
      description: 'Step-by-step walkthrough of creating dynamic blur effects, responsive gesture sheets, and spring physics.',
      content_type: 'video',
    },
  },
  {
    id: 'demo-3',
    title: 'Quarterly Planning and Reading List Notes',
    text_content: 'Review product roadmap priorities, evaluate cloud sync performance improvements, and read offline architecture papers.',
    type: 'note',
    status: 'inbox',
    seen: false,
    created_at: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
  },
];


// This legacy route is a public demonstration only. Production reminder delivery
// is owned by the server-side Supabase notification dispatcher, which selects
// verified recipients, observes preferences and deduplicates batches.
export async function GET() {
  const html = renderUnseenDigestHtml({
    to: 'demo@laterbox.dev',
    recipientName: 'there',
    items: SAMPLE_ITEMS,
    totalUnseenCount: SAMPLE_ITEMS.length,
    appBaseUrl: 'https://app.laterbox.dev',
    customScheme: 'laterbox://',
  });
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'Content-Security-Policy': "default-src 'none'; img-src https:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

// Never accept client-provided recipients, templates, URLs or provider keys.
// Keep an explicit response for previously installed clients.
export async function POST(_request: Request) {
  return Response.json({ error: 'Email delivery is managed by the scheduled notification service.' }, {
    status: 405,
    headers: { Allow: 'GET', 'Cache-Control': 'no-store' },
  });
}
