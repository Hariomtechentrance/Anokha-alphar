import { after } from "next/server";
import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { notifyOrder } from "@/lib/notify";
import { createOrder, validateCustomer } from "@/lib/orders";
import type { CartLineInput, PaymentStatus } from "@/lib/types";

const SOURCES = ["phone", "whatsapp", "walk-in", "other"];

/** Admin places an order on behalf of a customer (phone / WhatsApp / walk-in). */
export const POST = adminRoute(async (req, _ctx, admin) => {
  const body = await readJson(req);
  const { data: customer, error } = validateCustomer((body.customer as Record<string, unknown>) ?? {}, {
    requireAddress: false,
  });
  if (!customer) return fail(error!);
  const source = SOURCES.includes(String(body.source)) ? String(body.source) : "phone";
  const paymentStatus: PaymentStatus = body.paid ? "paid" : "unpaid";
  const order = createOrder(customer, (body.items as CartLineInput[]) ?? [], {
    couponCode: body.couponCode ? String(body.couponCode) : null,
    source,
    status: "confirmed",
    paymentStatus,
    ignoreMinOrder: true,
    eventNote: `Order placed by ${admin.name} (${source})`,
  });
  after(notifyOrder(order.id, "confirmed"));
  return ok({ id: order.id, orderNumber: order.orderNumber });
});
