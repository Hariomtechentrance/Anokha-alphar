import { after } from "next/server";
import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { getCurrentUser, rateLimit } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { notifyRefund } from "@/lib/notify";
import { getOrderByToken } from "@/lib/orders";
import { createRefundRequest, refundEligibility, validateRefundInput } from "@/lib/refunds";

type Ctx = { params: Promise<{ token: string }> };

/** "Request a refund" on the order page. The token in the URL is the customer's private order link. */
export const POST = publicRoute<Ctx>(async (req, { params }) => {
  if (!rateLimit("refund:" + clientIp(req), 6)) return fail("Too many attempts. Please wait a minute.", 429);
  const order = getOrderByToken((await params).token);
  if (!order) return fail("Order not found", 404);
  const body = await readJson(req);

  // The money goes to the UPI ID typed here, so having the order link isn't enough (it may have been shared):
  // account orders need that account logged in, guest orders need the mobile number used for the order.
  if (order.user_id) {
    const me = await getCurrentUser();
    if (me?.id !== order.user_id) return fail("Please log in to the account that placed this order to ask for a refund.", 403);
  } else {
    if (!rateLimit("refund-phone:" + order.id, 5, 15 * 60_000)) return fail("Too many attempts. Please wait 15 minutes.", 429);
    if (normalizePhone(String(body.phone ?? "")) !== order.customer_phone)
      return fail("That mobile number doesn't match this order. Use the number you gave when ordering.", 403);
  }

  const can = refundEligibility(order);
  if (!can.ok) return fail(can.reason ?? "A refund can't be requested for this order", 400);
  const { data, error } = validateRefundInput(body, can.maxAmount);
  if (!data) return fail(error!);
  const id = createRefundRequest(order, data);
  after(notifyRefund(id));
  return ok({ id });
});
