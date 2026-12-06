// laterbox-web/src/app/api/billing/prices/route.ts
import { NextResponse } from 'next/server';
import { getCachedWhopPrices } from '@/lib/billing/prices-cache';

export const dynamic = 'force-dynamic';

// Public prices must come from the same configured plan IDs the purchase endpoint uses.
// No API keys or checkout identities are returned to browsers.
export async function GET() {
  try {
    const prices = await getCachedWhopPrices();
    return NextResponse.json(
      { prices },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
    );
  } catch (error) {
    console.error('[whop] Failed to load live plan pricing', error);
    return NextResponse.json(
      { error: 'Live pricing is temporarily unavailable. Whop will confirm the final amount at checkout.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
