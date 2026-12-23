import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Used by hosting platforms to check the app is up and the database is reachable. */
export function GET() {
  try {
    db().prepare("SELECT 1").get();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
