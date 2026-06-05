import { NextResponse } from "next/server";

// A health check must reflect live status, so opt out of static caching.
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ ok: true });
}
