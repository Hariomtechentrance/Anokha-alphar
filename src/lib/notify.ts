import "server-only";
import { db, nowISO } from "./db";
import { orderUpdateCopy, type UpdateKind } from "./order-copy";
import { getOrderById } from "./orders";
import { sendOrderPush } from "./push";
import { refundCopy } from "./refund-copy";
import { getRefund, refundForOrder } from "./refunds";
import { getSettings } from "./settings";
import type { Notification, Order } from "./types";

/**
 * Records a customer update for an order (shown in the bell and on the order page) and returns a job that sends
 * the push notification. Run the job with `after()` so the admin's request isn't kept waiting.
 */
export function notifyOrder(orderId: number, kind: UpdateKind): () => Promise<unknown> {
  const order = getOrderById(orderId);
  if (!order) return async () => {};
  const s = getSettings();
  const refund = kind === "cancelled" ? refundForOrder(order.id) : null;
  const copy = orderUpdateCopy(kind, order, { store_name: s.store_name, address: s.address }, refund);
  return record(order, kind, copy);
}

/** Tells the customer about a refund request: received, approved, declined or sent. */
export function notifyRefund(refundId: number): () => Promise<unknown> {
  const r = getRefund(refundId);
  const order = r ? getOrderById(r.order_id) : undefined;
  if (!r || !order) return async () => {};
  return record(order, `refund_${r.status}`, refundCopy(r, order.order_number));
}

function record(order: Order, kind: string, copy: { title: string; body: string }) {
  db()
    .prepare("INSERT INTO notifications (order_id, user_id, kind, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(order.id, order.user_id, kind, copy.title, copy.body, nowISO());
  return () =>
    sendOrderPush(order.id, order.user_id, {
      title: copy.title,
      body: copy.body,
      url: `/order/${order.access_token}`,
      tag: `order-${order.order_number}${kind.startsWith("refund") ? "-refund" : ""}`,
    });
}

export function orderNotifications(orderId: number) {
  return db().prepare("SELECT * FROM notifications WHERE order_id = ? ORDER BY id DESC LIMIT 30").all(orderId) as Notification[];
}

export function userNotifications(userId: number) {
  const items = db()
    .prepare(
      `SELECT n.*, o.order_number, o.access_token FROM notifications n JOIN orders o ON o.id = n.order_id
       WHERE n.user_id = ? ORDER BY n.id DESC LIMIT 25`
    )
    .all(userId) as Notification[];
  const unread = (
    db().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL").get(userId) as { n: number }
  ).n;
  return { items, unread };
}

export function markUserNotificationsRead(userId: number) {
  db().prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").run(nowISO(), userId);
}

export function markOrderNotificationsRead(orderId: number) {
  db().prepare("UPDATE notifications SET read_at = ? WHERE order_id = ? AND read_at IS NULL").run(nowISO(), orderId);
}
