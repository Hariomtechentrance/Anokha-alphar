import { after } from "next/server";
import { clientIp, fail, ok, publicRoute, readJson } from "@/lib/api";
import { getCurrentUser, rateLimit } from "@/lib/auth";
import { notifyOrder } from "@/lib/notify";
import { createOrder, validateCustomer } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import type { CartLineInput } from "@/lib/types";

export const POST = publicRoute(async (req) => {
  const settings = getSettings();
  if (!settings.store_open) return fail("Sorry, we are not taking orders right now. Please check back soon!");
  const body = await readJson(req);
  const { data: customer, error } = validateCustomer((body.customer as Record<string, unknown>) ?? {}, { requireAddress: true });
  if (!customer) return fail(error!);
  // Stops scripts from flooding the kitchen with fake orders; generous enough for a family ordering twice
  if (!rateLimit("order-ip:" + clientIp(req), 10, 10 * 60_000) || !rateLimit("order-phone:" + customer.phone, 5, 10 * 60_000))
    return fail("You've placed several orders in a few minutes. Please wait a little, or call us to add to your order.", 429);
  if (customer.fulfillment === "pickup" && !settings.enable_pickup) return fail("Pickup is not available right now");
  if (customer.payment_method === "cod" && !settings.enable_cod) return fail("Cash on delivery is not available right now");
  if (customer.payment_method === "upi" && !settings.enable_upi) return fail("UPI payment is not available right now");
  const user = await getCurrentUser();
  const order = createOrder(customer, (body.items as CartLineInput[]) ?? [], {
    couponCode: body.couponCode ? String(body.couponCode) : null,
    userId: user?.id ?? null,
    source: "website",
  });
  after(notifyOrder(order.id, "placed"));
  return ok({ orderNumber: order.orderNumber, token: order.token });
});
