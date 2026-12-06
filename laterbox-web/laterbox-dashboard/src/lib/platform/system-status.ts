export type PublicStatusPayload = {
  status: "operational" | "degraded" | "outage" | "unknown";
  label: string;
  indicator: "emerald" | "amber" | "rose" | "slate";
  totalMonitors?: number;
  downCount?: number;
  degradedCount?: number;
  statusPageUrl: string;
  timestamp: string;
};

const CACHE_TTL_MS = 60_000;
let cached: { payload: PublicStatusPayload; expiresAt: number } | null = null;
let inflight: Promise<PublicStatusPayload> | null = null;

export function resetSystemStatusCacheForTests() {
  cached = null;
  inflight = null;
}

async function fetchStatus(token: string): Promise<PublicStatusPayload> {
  const response = await fetch("https://uptime.betterstack.com/api/v2/monitors", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Better Stack responded with ${response.status}`);
  }

  const json = (await response.json()) as {
    data?: Array<{
      id: string;
      attributes?: {
        pronounceable_name?: string;
        status?: string;
        paused?: boolean;
      };
    }>;
  };
  const monitors = json?.data || [];
  const activeMonitors = monitors.filter((m) => !m.attributes?.paused);
  const downMonitors = activeMonitors.filter((m) => m.attributes?.status === "down");
  const degradedMonitors = activeMonitors.filter((m) => m.attributes?.status === "degraded");

  if (downMonitors.length > 0) {
    return {
      status: "outage",
      label: `${downMonitors.length} Service Disruption${downMonitors.length > 1 ? "s" : ""}`,
      indicator: "rose",
      totalMonitors: activeMonitors.length,
      downCount: downMonitors.length,
      statusPageUrl: "https://status.laterbox.dev",
      timestamp: new Date().toISOString(),
    };
  }

  if (degradedMonitors.length > 0) {
    return {
      status: "degraded",
      label: "Degraded Performance",
      indicator: "amber",
      totalMonitors: activeMonitors.length,
      degradedCount: degradedMonitors.length,
      statusPageUrl: "https://status.laterbox.dev",
      timestamp: new Date().toISOString(),
    };
  }

  return {
    status: "operational",
    label: "All Systems Operational",
    indicator: "emerald",
    totalMonitors: activeMonitors.length,
    statusPageUrl: "https://status.laterbox.dev",
    timestamp: new Date().toISOString(),
  };
}

export async function getCachedSystemStatus(token: string): Promise<PublicStatusPayload> {
  if (cached && cached.expiresAt > Date.now()) {
    return cached.payload;
  }
  if (!inflight) {
    inflight = fetchStatus(token)
      .then((payload) => {
        cached = { payload, expiresAt: Date.now() + CACHE_TTL_MS };
        return payload;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return await inflight;
}
