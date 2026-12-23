import "server-only";
import { db, nowISO } from "./db";
import { getSettings } from "./settings";
import type { Order, RefundReason, RefundRequest } from "./types";
import { REFUND_REASONS } from "./types";

// Refund rules: customers can ask for a refund on a delivered order within the refund window (default 48 hours).
// The money reaches them within `refund_days` (default 3) days of asking. Paid orders that get cancelled are
// refunded automatically.

const OPEN = ["requested", "approved"];

const dueFrom = (fromIso: string) => new Date(Date.parse(fromIso) + (getSettings().refund_days || 3) * 86400_000).toISOString();

export function refundForOrder(orderId: number) {
  return db().prepare("SELECT * FROM refund_requests WHERE order_id = ? ORDER BY id DESC LIMIT 1").get(orderId) as
    | RefundRequest
    | undefined;
}

function deliveredAt(orderId: number) {
  const row = db()
    .prepare("SELECT created_at FROM order_events WHERE order_id = ? AND status = 'delivered' ORDER BY id DESC LIMIT 1")
    .get(orderId) as { created_at: string } | undefined;
  return row?.created_at ?? null;
}

export type RefundEligibility =
  | { ok: true; maxAmount: number; closesAt: string }
  | { ok: false; reason: string | null };

/** Can the customer ask for a refund on this order right now? (reason = null means: just don't show the button) */
export function refundEligibility(order: Order, existing = refundForOrder(order.id)): RefundEligibility {
  if (existing) return { ok: false, reason: null };
  if (order.payment_status === "refunded") return { ok: false, reason: null };
  if (order.status !== "delivered") return { ok: false, reason: null };
  const at = deliveredAt(order.id) ?? order.updated_at;
  const windowH = getSettings().refund_window_hours || 48;
  const closesAt = new Date(Date.parse(at) + windowH * 3600_000).toISOString();
  if (Date.now() > Date.parse(closesAt))
    return { ok: false, reason: `Refund requests close ${windowH} hours after delivery. Please call or WhatsApp us if something went wrong.` };
  return { ok: true, maxAmount: order.total, closesAt };
}

export function validateRefundInput(body: Record<string, unknown>, maxAmount: number) {
  const reason = String(body.reason ?? "") as RefundReason;
  if (!(reason in REFUND_REASONS) || reason === "cancelled") return { error: "Please choose what went wrong" };
  const details = String(body.details ?? "").trim().slice(0, 600);
  if (details.length < 5) return { error: "Please tell us a little about the problem" };
  const amount = Math.round(Number(body.amount));
  if (!Number.isFinite(amount) || amount < 1) return { error: "Enter the amount you'd like refunded" };
  if (amount > maxAmount) return { error: `You can ask for up to ₹${maxAmount}` };
  const refundTo = String(body.refund_to ?? "").trim().slice(0, 80);
  if (!/^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/.test(refundTo)) return { error: "Enter the UPI ID where we should send the money (e.g. name@okaxis)" };
  return { data: { reason, details, amount, refundTo } };
}

export function createRefundRequest(order: Order, input: { reason: RefundReason; details: string; amount: number; refundTo: string }) {
  const now = nowISO();
  const id = Number(
    db()
      .prepare(
        `INSERT INTO refund_requests (order_id, user_id, reason, details, amount, refund_to, due_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(order.id, order.user_id, input.reason, input.details, input.amount, input.refundTo, dueFrom(now), now).lastInsertRowid
  );
  db()
    .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, 'refund', ?, ?)")
    .run(order.id, `Customer asked for a ₹${input.amount} refund: ${REFUND_REASONS[input.reason]}`, now);
  return id;
}

/** A paid order was cancelled: refund the full amount automatically (already approved). */
export function autoRefundForCancelled(orderId: number) {
  const order = db().prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as Order | undefined;
  if (!order || order.payment_status !== "paid") return null;
  const existing = refundForOrder(orderId);
  if (existing && existing.status !== "rejected") return null;
  const now = nowISO();
  const id = Number(
    db()
      .prepare(
        `INSERT INTO refund_requests (order_id, user_id, reason, details, amount, approved_amount, refund_to, status, due_at, created_at, decided_at)
         VALUES (?, ?, 'cancelled', 'Order cancelled after payment', ?, ?, ?, 'approved', ?, ?, ?)`
      )
      .run(orderId, order.user_id, order.total, order.total, order.payment_method === "upi" ? "the UPI account you paid from" : null, dueFrom(now), now, now)
      .lastInsertRowid
  );
  db()
    .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, 'refund', ?, ?)")
    .run(orderId, `Full refund of ₹${order.total} due (order cancelled after payment)`, now);
  return id;
}

/**
 * The admin marked a cancelled order unpaid again (its payment never arrived): remove the automatic refund,
 * but only while it is untouched (approved, nothing sent). Customer requests and sent refunds always stay.
 */
export function withdrawAutoRefund(orderId: number) {
  const removed = db()
    .prepare("DELETE FROM refund_requests WHERE order_id = ? AND reason = 'cancelled' AND status = 'approved' AND refunded_at IS NULL")
    .run(orderId).changes;
  if (removed)
    db()
      .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, 'refund', ?, ?)")
      .run(orderId, "Automatic refund withdrawn (payment marked unpaid)", nowISO());
  return removed > 0;
}

// --- Admin -----------------------------------------------------------------------------------

const JOIN = `SELECT r.*, o.order_number, o.access_token, o.customer_name, o.customer_phone, o.total AS order_total,
  o.payment_method, o.payment_status FROM refund_requests r JOIN orders o ON o.id = r.order_id`;

export function listRefunds(filter: "open" | "all" = "open") {
  const where = filter === "open" ? `WHERE r.status IN ('requested','approved')` : "";
  return db()
    .prepare(`${JOIN} ${where} ORDER BY CASE r.status WHEN 'requested' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, r.due_at ASC LIMIT 200`)
    .all() as RefundRequest[];
}

export function getRefund(id: number) {
  return db().prepare(`${JOIN} WHERE r.id = ?`).get(id) as RefundRequest | undefined;
}

export function openRefundCount() {
  return (db().prepare("SELECT COUNT(*) AS n FROM refund_requests WHERE status IN ('requested','approved')").get() as { n: number }).n;
}

export class RefundError extends Error {
  name = "OrderError"; // shown to the admin as a normal 400 message
}

export function decideRefund(
  id: number,
  action: "approve" | "reject" | "refunded",
  data: { amount?: number; note?: string | null; ref?: string | null; refundTo?: string | null }
) {
  const conn = db();
  return conn.transaction(() => {
    const r = getRefund(id);
    if (!r) throw new RefundError("Refund request not found");
    const now = nowISO();
    const note = data.note?.trim().slice(0, 300) || null;
    const event = (text: string) =>
      conn.prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, 'refund', ?, ?)").run(r.order_id, text, now);
    if (action === "approve") {
      if (r.status !== "requested") throw new RefundError("This request has already been decided");
      const amount = Math.round(Number(data.amount ?? r.amount));
      if (!Number.isFinite(amount) || amount < 1 || amount > (r.order_total ?? r.amount))
        throw new RefundError(`Amount must be between ₹1 and ₹${r.order_total ?? r.amount}`);
      conn
        .prepare("UPDATE refund_requests SET status = 'approved', approved_amount = ?, admin_note = ?, decided_at = ? WHERE id = ?")
        .run(amount, note, now, id);
      event(`Refund of ₹${amount} approved${note ? `: ${note}` : ""}`);
    } else if (action === "reject") {
      if (r.status !== "requested") throw new RefundError("This request has already been decided");
      if (!note) throw new RefundError("Tell the customer why (it's sent to them)");
      conn.prepare("UPDATE refund_requests SET status = 'rejected', admin_note = ?, decided_at = ? WHERE id = ?").run(note, now, id);
      event(`Refund request declined: ${note}`);
    } else {
      if (r.status === "refunded") throw new RefundError("Already marked as refunded");
      if (r.status === "rejected") throw new RefundError("This request was declined");
      const amount = r.approved_amount ?? r.amount;
      const refundTo = data.refundTo?.trim().slice(0, 80) || r.refund_to;
      conn
        .prepare(
          `UPDATE refund_requests SET status = 'refunded', approved_amount = ?, refund_ref = ?, refund_to = ?, refunded_at = ?,
           decided_at = COALESCE(decided_at, ?) WHERE id = ?`
        )
        .run(amount, data.ref?.trim().slice(0, 60) || null, refundTo, now, now, id);
      if (amount >= (r.order_total ?? amount)) conn.prepare("UPDATE orders SET payment_status = 'refunded', updated_at = ? WHERE id = ?").run(now, r.order_id);
      event(`Refund of ₹${amount} sent${data.ref ? ` (ref ${data.ref.trim()})` : ""}`);
    }
    return getRefund(id)!;
  })();
}
