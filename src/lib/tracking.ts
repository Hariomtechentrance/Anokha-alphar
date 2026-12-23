import "server-only";
import { orderNotifications } from "./notify";
import { orderUpdateCopy, trackingSteps } from "./order-copy";
import { getOrderEvents } from "./orders";
import { refundForOrder } from "./refunds";
import { getSettings } from "./settings";
import type { Order } from "./types";

/** Everything the live tracking card needs, safe to send to the customer (no internal notes). */
export function liveOrder(order: Order) {
  const s = getSettings();
  const events = getOrderEvents(order.id);
  const at = (key: string) => events.find((e) => e.status === (key === "pending" ? "placed" : key))?.created_at ?? null;
  const refund = refundForOrder(order.id) ?? null;
  const copy = orderUpdateCopy(order.status, order, { store_name: s.store_name, address: s.address }, refund);
  return {
    order_number: order.order_number,
    status: order.status,
    fulfillment: order.fulfillment,
    title: copy.title,
    body: copy.body,
    eta_at: order.eta_at,
    rider_name: order.fulfillment === "delivery" ? order.rider_name : null,
    rider_phone: order.fulfillment === "delivery" ? order.rider_phone : null,
    payment_status: order.payment_status,
    created_at: order.created_at,
    cancelled_at: at("cancelled"),
    steps: trackingSteps(order.fulfillment).map((st) => ({ ...st, at: at(st.key) })),
    updates: orderNotifications(order.id).map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, created_at: n.created_at })),
    refund: refund ? { status: refund.status, amount: refund.approved_amount ?? refund.amount, due_at: refund.due_at } : null,
    can_cancel: s.customer_cancel && order.status === "pending",
    store: { name: s.store_name, phone: s.phone, address: s.address },
    server_time: new Date().toISOString(),
  };
}

export type LiveOrder = ReturnType<typeof liveOrder>;
