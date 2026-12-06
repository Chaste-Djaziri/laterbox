import { NextResponse } from "next/server";
import { getCachedSystemStatus } from "@/lib/platform/system-status";

export const dynamic = "force-dynamic";

export async function GET() {
  const token =
    process.env.BETTERSTACK_UPTIME_TOKEN ||
    process.env.BETTER_STACK_API_TOKEN ||
    process.env.BETTERSTACK_API_TOKEN;

  if (token) {
    try {
      const payload = await getCachedSystemStatus(token);
      return NextResponse.json(payload, {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      });
    } catch {
      // Fail honestly below instead of claiming operational health.
    }
  }

  return NextResponse.json(
    {
      status: "unknown",
      label: "Status Unavailable",
      indicator: "slate",
      statusPageUrl: "https://status.laterbox.dev",
      timestamp: new Date().toISOString(),
    },
    {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
