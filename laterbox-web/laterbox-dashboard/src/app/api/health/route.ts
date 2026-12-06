// laterbox-web/laterbox-dashboard/src/app/api/health/route.ts
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "laterbox-dashboard",
      marker: "laterbox-health-ok",
      revision: process.env.NEXT_PUBLIC_DEPLOY_COMMIT || null,
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers,
    },
  );
}

export async function HEAD() {
  return new Response(null, {
    status: 200,
    headers,
  });
}
