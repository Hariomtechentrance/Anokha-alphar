import { after } from "next/server";
import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { notifyOrder, notifyRefund } from "@/lib/notify";
import { addOrderNote, deleteOrder, getOrderById, updateDeliveryDetails, updateOrderStatus, updatePaymentStatus } from "@/lib/orders";
import { ORDER_STATUSES, type OrderStatus, type PaymentStatus } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = adminRoute<Ctx>(async (req, { params }) => {
  const id = Number((await params).id);
  if (!getOrderById(id)) return fail("Order not found", 404);
  const body = await readJson(req);
  const note = body.note ? String(body.note).trim() : null;
  const delivery = {
    riderName: body.rider_name === undefined ? undefined : String(body.rider_name ?? ""),
    riderPhone: body.rider_phone === undefined ? undefined : String(body.rider_phone ?? ""),
    etaMinutes: body.eta_minutes === undefined ? undefined : Number(body.eta_minutes) || null,
  };
  if (body.status) {
    if (!(ORDER_STATUSES as readonly string[]).includes(String(body.status))) return fail("Unknown status");
    const changed = updateOrderStatus(id, body.status as OrderStatus, note, delivery);
    // Tell the customer (bell + order page now, push notification right after the response)
    if (changed) after(notifyOrder(id, body.status as OrderStatus));
  } else {
    if (note) addOrderNote(id, note);
    updateDeliveryDetails(id, delivery);
  }
  if (body.payment_status) {
    if (!["unpaid", "paid", "refunded"].includes(String(body.payment_status))) return fail("Unknown payment status");
    const refundId = updatePaymentStatus(id, body.payment_status as PaymentStatus);
    // Paid for an order that's already cancelled: a full refund is now due, so tell the customer
    if (refundId) after(notifyRefund(refundId));
  }
  return ok({ order: getOrderById(id) });
});

export const DELETE = adminRoute<Ctx>(async (_req, { params }) => {
  if (!deleteOrder(Number((await params).id))) return fail("Order not found", 404);
  return ok({ ok: true });
});
