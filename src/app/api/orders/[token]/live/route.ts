import { fail, ok, publicRoute } from "@/lib/api";
import { markOrderNotificationsRead } from "@/lib/notify";
import { getOrderByToken } from "@/lib/orders";
import { liveOrder } from "@/lib/tracking";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

/** Polled by the tracking page every few seconds. The token in the URL is the customer's private order link. */
export const GET = publicRoute<Ctx>(async (_req, { params }) => {
  const order = getOrderByToken((await params).token);
  if (!order) return fail("Order not found", 404);
  markOrderNotificationsRead(order.id);
  return ok(liveOrder(order), { headers: { "Cache-Control": "no-store" } });
});
