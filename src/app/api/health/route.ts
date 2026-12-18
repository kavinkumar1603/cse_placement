import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Liveness / readiness probe for uptime monitors.
 *   GET /api/health          -> app is up (no external calls)
 *   GET /api/health?deep=1   -> also checks Supabase Auth is reachable
 * Exposes no configuration or data. Exempted from auth in `src/proxy.ts`.
 */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const deep = new URL(request.url).searchParams.get("deep") === "1";
  if (!deep) {
    return NextResponse.json({ status: "ok" }, { headers });
  }

  const url = process.env.NEXT_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ status: "error", database: "unconfigured" }, { status: 503, headers });
  }

  try {
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: anonKey },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return NextResponse.json({ status: "degraded", database: "unreachable" }, { status: 503, headers });
    }
    return NextResponse.json({ status: "ok", database: "ok" }, { headers });
  } catch {
    return NextResponse.json({ status: "degraded", database: "unreachable" }, { status: 503, headers });
  }
}
