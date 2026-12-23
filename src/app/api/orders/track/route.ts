import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { findOrderForTracking } from "@/lib/orders";

export const POST = publicRoute(async (req) => {
  if (!rateLimit("track:" + clientIp(req), 15)) return fail("Too many attempts. Please wait a minute.", 429);
  const body = await readJson(req);
  // Per phone too, so nobody can try order numbers against someone's number from many addresses
  if (!rateLimit("track-phone:" + normalizePhone(String(body.phone ?? "")), 10, 15 * 60_000))
    return fail("Too many attempts for this number. Please wait 15 minutes.", 429);
  const order = findOrderForTracking(String(body.orderNumber ?? ""), String(body.phone ?? ""));
  if (!order) return fail("We couldn't find an order with that number and phone", 404);
  return ok({ token: order.access_token });
});
