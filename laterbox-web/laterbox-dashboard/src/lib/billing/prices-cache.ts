import { WHOP_PLAN_KEYS, normalizeWhopPlan, type WhopPriceCatalog } from './whop-prices';
import { whopPlanId, whopServer } from './whop';

const CACHE_TTL_MS = 5 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 8000;

let cached: { key: string; prices: WhopPriceCatalog; expiresAt: number } | null = null;
let inflight: Promise<WhopPriceCatalog> | null = null;

export function resetPricesCacheForTests() {
  cached = null;
  inflight = null;
}

export async function getCachedWhopPrices(): Promise<WhopPriceCatalog> {
  const planIds = WHOP_PLAN_KEYS.map(key => [key, whopPlanId(key)] as const);
  const cacheKey = planIds.map(([, id]) => id).join('|');
  if (cached && cached.key === cacheKey && cached.expiresAt > Date.now()) {
    return cached.prices;
  }

  if (!inflight) {
    inflight = (async () => {
      const client = whopServer();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const batch = Promise.all(planIds.map(async ([key, configuredId]) => {
          const plan = await client.plans.retrieve({ id: configuredId });
          if (plan.id !== configuredId) throw new Error('Whop plan ID mismatch.');
          return [key, normalizeWhopPlan(key, plan)] as const;
        }));
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Whop pricing request timed out.')), UPSTREAM_TIMEOUT_MS);
        });
        const entries = await Promise.race([batch, timeout]);
        const prices = Object.fromEntries(entries) as WhopPriceCatalog;
        cached = { key: cacheKey, prices, expiresAt: Date.now() + CACHE_TTL_MS };
        return prices;
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        inflight = null;
      }
    })();
  }

  return await inflight;
}
