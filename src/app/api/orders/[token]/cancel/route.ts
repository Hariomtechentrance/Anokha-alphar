import { after } from "next/server";
import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { notifyOrder } from "@/lib/notify";
import { cancelOrderByCustomer, getOrderByToken } from "@/lib/orders";

type Ctx = { params: Promise<{ token: string }> };

/** The customer cancels from the tracking page (only before the kitchen accepts). The token is their private order link. */
export const POST = publicRoute<Ctx>(async (req, { params }) => {
  if (!rateLimit("cancel:" + clientIp(req), 10)) return fail("Too many attempts. Please wait a minute.", 429);
  const order = getOrderByToken((await params).token);
  if (!order) return fail("Order not found", 404);
  const reason = String((await readJson(req)).reason ?? "").trim();
  if (cancelOrderByCustomer(order, reason)) after(notifyOrder(order.id, "cancelled"));
  return ok({ ok: true });
});
