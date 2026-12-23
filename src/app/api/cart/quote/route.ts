import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { getCurrentUser, rateLimit } from "@/lib/auth";
import { quoteOrder } from "@/lib/orders";
import type { CartLineInput } from "@/lib/types";

export const POST = publicRoute(async (req) => {
  // The cart asks for a fresh quote on every change; this only stops scripts trying coupon codes in bulk
  if (!rateLimit("quote:" + clientIp(req), 90)) return fail("Too many requests. Please wait a minute.", 429);
  const body = await readJson(req);
  const user = await getCurrentUser();
  const quote = quoteOrder((body.items as CartLineInput[]) ?? [], {
    couponCode: body.couponCode ? String(body.couponCode) : null,
    fulfillment: body.fulfillment === "pickup" ? "pickup" : "delivery",
    userId: user?.id ?? null,
    phone: user?.phone ?? null,
  });
  return ok(quote);
});
