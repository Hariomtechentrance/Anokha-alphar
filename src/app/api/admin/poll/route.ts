import { adminRoute, ok } from "@/lib/api";
import { db } from "@/lib/db";

/** Lightweight endpoint the admin panel polls to notice new orders. */
export const GET = adminRoute(async () => {
  const row = db()
    .prepare(
      `SELECT (SELECT COUNT(*) FROM orders WHERE status = 'pending') AS pending,
              (SELECT MAX(id) FROM orders WHERE source = 'website') AS latest,
              (SELECT COUNT(*) FROM refund_requests WHERE status = 'requested') AS refunds`
    )
    .get() as { pending: number; latest: number | null; refunds: number };
  return ok({ pending: row.pending, latestId: row.latest ?? 0, refunds: row.refunds });
});
