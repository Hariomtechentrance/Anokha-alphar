import "server-only";
import crypto from "crypto";
import { db, nowISO } from "./db";
import { evaluateCoupon, releaseCoupon } from "./coupons";
import { inr, istDayKey, normalizePhone } from "./format";
import { etaMinutesFromSetting } from "./order-copy";
import { rewardReferrer } from "./referrals";
import { autoRefundForCancelled, withdrawAutoRefund } from "./refunds";
import { getSettings } from "./settings";
import type {
  CartLineInput,
  Fulfillment,
  Order,
  OrderEvent,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  Quote,
  QuoteLine,
} from "./types";
import { ORDER_STATUSES } from "./types";

const MAX_QTY = 50;

export class OrderError extends Error {
  name = "OrderError";
}

// --- Pricing --------------------------------------------------------------------------

export function quoteOrder(
  input: CartLineInput[],
  opts: { couponCode?: string | null; fulfillment?: Fulfillment; userId?: number | null; phone?: string | null } = {}
): Quote {
  const settings = getSettings();
  // Merge duplicates & sanitise quantities
  const merged = new Map<number, number>();
  for (const l of Array.isArray(input) ? input : []) {
    const id = Number(l?.productId);
    const qty = Math.floor(Number(l?.quantity));
    if (!Number.isInteger(id) || id <= 0 || !Number.isFinite(qty) || qty <= 0) continue;
    merged.set(id, Math.min(MAX_QTY, (merged.get(id) ?? 0) + qty));
  }

  const ids = [...merged.keys()];
  const products = ids.length
    ? (db()
        .prepare(`SELECT * FROM products WHERE id IN (${ids.map(() => "?").join(",")})`)
        .all(...ids) as Product[])
    : [];
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines: QuoteLine[] = [];
  const problems: string[] = [];
  for (const [id, qty] of merged) {
    const p = byId.get(id);
    if (!p) {
      problems.push("An item in your cart is no longer on the menu");
      continue;
    }
    const line: QuoteLine = {
      productId: p.id,
      name: p.name,
      unit: p.unit,
      image: p.image,
      price: p.price,
      mrp: p.mrp,
      quantity: qty,
      lineTotal: p.price * qty,
      available: true,
      maxQuantity: p.stock,
    };
    if (!p.is_available || (p.stock !== null && p.stock <= 0)) {
      line.available = false;
      line.problem = "Currently unavailable";
      problems.push(`${p.name} is currently unavailable`);
    } else if (p.stock !== null && qty > p.stock) {
      line.available = false;
      line.problem = `Only ${p.stock} left`;
      problems.push(`Only ${p.stock} × ${p.name} left in stock`);
    }
    lines.push(line);
  }

  const subtotal = lines.filter((l) => l.available).reduce((s, l) => s + l.lineTotal, 0);

  let discount = 0;
  let coupon: Quote["coupon"] = null;
  let couponError: string | null = null;
  if (opts.couponCode && opts.couponCode.trim()) {
    const res = evaluateCoupon(opts.couponCode, subtotal, { userId: opts.userId, phone: opts.phone });
    if (res.error) couponError = res.error;
    else if (res.coupon) {
      discount = res.discount;
      coupon = { code: res.coupon.code, description: res.coupon.description };
    }
  }

  const fulfillment = opts.fulfillment ?? "delivery";
  let deliveryFee = 0;
  if (fulfillment === "delivery" && subtotal > 0) {
    const free = settings.free_delivery_above > 0 && subtotal >= settings.free_delivery_above;
    deliveryFee = free ? 0 : settings.delivery_fee;
  }

  if (lines.length === 0) problems.push("Your cart is empty");
  else if (settings.min_order > 0 && subtotal < settings.min_order)
    problems.push(`Minimum order is ${inr(settings.min_order)}. Add ${inr(settings.min_order - subtotal)} more.`);

  return {
    lines,
    subtotal,
    discount,
    deliveryFee,
    total: Math.max(0, subtotal - discount + deliveryFee),
    coupon,
    couponError,
    problems,
    freeDeliveryAbove: settings.free_delivery_above,
    minOrder: settings.min_order,
  };
}

// --- Placing orders -----------------------------------------------------------------------

export type CustomerInput = {
  name: string;
  phone: string;
  email?: string | null;
  fulfillment: Fulfillment;
  address_line?: string | null;
  landmark?: string | null;
  city?: string | null;
  pincode?: string | null;
  notes?: string | null;
  payment_method: PaymentMethod;
  upi_ref?: string | null;
};

export function validateCustomer(body: Record<string, unknown>, opts: { requireAddress: boolean }) {
  const s = (v: unknown, max = 300) => (v == null ? "" : String(v).trim().slice(0, max));
  const name = s(body.name, 80);
  const phone = normalizePhone(s(body.phone, 20));
  const email = s(body.email, 120);
  const fulfillment: Fulfillment = body.fulfillment === "pickup" ? "pickup" : "delivery";
  const payment_method: PaymentMethod = body.payment_method === "upi" ? "upi" : "cod";
  if (name.length < 2) return { error: "Please enter your name" };
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: "Please enter a valid 10-digit mobile number" };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email" };
  const address_line = s(body.address_line, 300);
  const city = s(body.city, 60);
  const pincode = s(body.pincode, 10);
  if (fulfillment === "delivery" && opts.requireAddress) {
    if (address_line.length < 5) return { error: "Please enter your full delivery address" };
    if (!city) return { error: "Please enter your city" };
    if (!/^\d{6}$/.test(pincode)) return { error: "Please enter a valid 6-digit pincode" };
  }
  const data: CustomerInput = {
    name,
    phone,
    email: email || null,
    fulfillment,
    address_line: address_line || null,
    landmark: s(body.landmark, 120) || null,
    city: city || null,
    pincode: pincode || null,
    notes: s(body.notes, 500) || null,
    payment_method,
    upi_ref: s(body.upi_ref, 40) || null,
  };
  return { data };
}

function newOrderNumber() {
  const day = istDayKey(new Date()).slice(2).replace(/-/g, ""); // YYMMDD
  for (let i = 0; i < 20; i++) {
    const n = `AA${day}-${crypto.randomInt(1000, 9999)}`;
    if (!db().prepare("SELECT 1 FROM orders WHERE order_number = ?").get(n)) return n;
  }
  return `AA${day}-${Date.now().toString().slice(-6)}`;
}

export function createOrder(
  customer: CustomerInput,
  lines: CartLineInput[],
  opts: {
    couponCode?: string | null;
    userId?: number | null;
    source?: string;
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    ignoreMinOrder?: boolean;
    eventNote?: string;
  } = {}
) {
  const conn = db();
  const run = conn.transaction(() => {
    const quote = quoteOrder(lines, {
      couponCode: opts.couponCode,
      fulfillment: customer.fulfillment,
      userId: opts.userId,
      phone: customer.phone,
    });
    const blocking = quote.problems.filter((p) => !(opts.ignoreMinOrder && p.startsWith("Minimum order")));
    if (blocking.length) throw new OrderError(blocking[0]);
    if (quote.couponError) throw new OrderError(quote.couponError);

    // Reserve stock atomically
    const dec = conn.prepare("UPDATE products SET stock = stock - ? WHERE id = ? AND stock IS NOT NULL AND stock >= ?");
    for (const l of quote.lines) {
      if (l.maxQuantity !== null && dec.run(l.quantity, l.productId, l.quantity).changes === 0)
        throw new OrderError(`Sorry, ${l.name} just went out of stock`);
    }
    if (quote.coupon) conn.prepare("UPDATE coupons SET used_count = used_count + 1 WHERE code = ?").run(quote.coupon.code);

    const now = nowISO();
    const status = opts.status ?? "pending";
    const orderNumber = newOrderNumber();
    const token = crypto.randomBytes(18).toString("base64url");
    const info = conn
      .prepare(
        `INSERT INTO orders (order_number, access_token, user_id, customer_name, customer_phone, customer_email, fulfillment,
          address_line, landmark, city, pincode, notes, subtotal, discount, delivery_fee, total, coupon_code,
          payment_method, payment_status, upi_ref, status, source, created_at, updated_at)
         VALUES (@order_number, @access_token, @user_id, @customer_name, @customer_phone, @customer_email, @fulfillment,
          @address_line, @landmark, @city, @pincode, @notes, @subtotal, @discount, @delivery_fee, @total, @coupon_code,
          @payment_method, @payment_status, @upi_ref, @status, @source, @now, @now)`
      )
      .run({
        order_number: orderNumber,
        access_token: token,
        user_id: opts.userId ?? null,
        customer_name: customer.name,
        customer_phone: customer.phone,
        customer_email: customer.email ?? null,
        fulfillment: customer.fulfillment,
        address_line: customer.fulfillment === "delivery" ? customer.address_line ?? null : null,
        landmark: customer.fulfillment === "delivery" ? customer.landmark ?? null : null,
        city: customer.fulfillment === "delivery" ? customer.city ?? null : null,
        pincode: customer.fulfillment === "delivery" ? customer.pincode ?? null : null,
        notes: customer.notes ?? null,
        subtotal: quote.subtotal,
        discount: quote.discount,
        delivery_fee: quote.deliveryFee,
        total: quote.total,
        coupon_code: quote.coupon?.code ?? null,
        payment_method: customer.payment_method,
        payment_status: opts.paymentStatus ?? "unpaid",
        upi_ref: customer.upi_ref ?? null,
        status,
        source: opts.source ?? "website",
        now,
      });
    const orderId = Number(info.lastInsertRowid);
    const insItem = conn.prepare(
      `INSERT INTO order_items (order_id, product_id, name, unit, image, price, quantity, line_total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const l of quote.lines) insItem.run(orderId, l.productId, l.name, l.unit, l.image, l.price, l.quantity, l.lineTotal);
    conn
      .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)")
      .run(orderId, "placed", opts.eventNote ?? "Order placed", now);
    if (status !== "pending")
      conn
        .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)")
        .run(orderId, status, null, now);
    return { id: orderId, orderNumber, token, total: quote.total };
  });
  return run();
}

// --- Reading orders -----------------------------------------------------------------------

export function getOrderByToken(token: string) {
  return db().prepare("SELECT * FROM orders WHERE access_token = ?").get(token) as Order | undefined;
}

export function getOrderById(id: number) {
  return db().prepare("SELECT * FROM orders WHERE id = ?").get(id) as Order | undefined;
}

export function findOrderForTracking(orderNumber: string, phone: string) {
  return db()
    .prepare("SELECT * FROM orders WHERE order_number = ? COLLATE NOCASE AND customer_phone = ?")
    .get(orderNumber.trim(), normalizePhone(phone)) as Order | undefined;
}

export function getOrderItems(orderId: number) {
  return db().prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id").all(orderId) as OrderItem[];
}

export function getOrderEvents(orderId: number) {
  return db().prepare("SELECT * FROM order_events WHERE order_id = ? ORDER BY id").all(orderId) as OrderEvent[];
}

export function listOrdersForUser(userId: number, limit = 50) {
  return db()
    .prepare(
      `SELECT o.*, (SELECT SUM(quantity) FROM order_items i WHERE i.order_id = o.id) AS item_count
       FROM orders o WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`
    )
    .all(userId, limit) as Order[];
}

/** Order history with items and the current menu data needed for "Order again". */
export function orderHistoryForUser(userId: number) {
  const orders = listOrdersForUser(userId, 100);
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const items = db()
    .prepare(
      `SELECT i.*, p.price AS current_price, p.image AS current_image, p.unit AS current_unit, p.name AS current_name,
              (p.is_available = 1 AND (p.stock IS NULL OR p.stock > 0)) AS in_stock
       FROM order_items i LEFT JOIN products p ON p.id = i.product_id
       WHERE i.order_id IN (${ids.map(() => "?").join(",")}) ORDER BY i.id`
    )
    .all(...ids) as (OrderItem & {
    current_price: number | null;
    current_image: string | null;
    current_unit: string | null;
    current_name: string | null;
    in_stock: number | null;
  })[];
  const refunds = db()
    .prepare(`SELECT order_id, status FROM refund_requests WHERE order_id IN (${ids.map(() => "?").join(",")}) ORDER BY id`)
    .all(...ids) as { order_id: number; status: string }[];
  const refundBy = new Map(refunds.map((r) => [r.order_id, r.status]));
  return orders.map((o) => ({
    ...o,
    refund_status: refundBy.get(o.id) ?? null,
    items: items.filter((i) => i.order_id === o.id),
  }));
}

/** The customer cancels before the kitchen has accepted the order. */
export function cancelOrderByCustomer(order: Order, reason: string) {
  if (!getSettings().customer_cancel) throw new OrderError("Please call us to cancel this order");
  if (order.status !== "pending")
    throw new OrderError("The kitchen has already started on this order. Please call us if you need to cancel.");
  const note = `Cancelled by customer${reason ? `: ${reason.slice(0, 200)}` : ""}`;
  return updateOrderStatus(order.id, "cancelled", note);
}

/** The customer's most recent order that is still on its way (for the "track order" bar). */
export function activeOrderForUser(userId: number) {
  return db()
    .prepare(
      `SELECT * FROM orders WHERE user_id = ? AND status NOT IN ('delivered', 'cancelled')
       AND created_at > ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(userId, new Date(Date.now() - 2 * 86400000).toISOString()) as Order | undefined;
}

export function listOrders(opts: { status?: string; q?: string; limit?: number; offset?: number } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.status === "active") where.push("o.status IN ('confirmed','preparing','out_for_delivery')");
  else if (opts.status && (ORDER_STATUSES as readonly string[]).includes(opts.status)) {
    where.push("o.status = ?");
    params.push(opts.status);
  }
  if (opts.q) {
    where.push("(o.order_number LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)");
    const like = `%${opts.q.trim()}%`;
    params.push(like, like, like);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const rows = db()
    .prepare(
      `SELECT o.*, (SELECT SUM(quantity) FROM order_items i WHERE i.order_id = o.id) AS item_count
       FROM orders o ${w} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`
    )
    .all(...params, opts.limit ?? 50, opts.offset ?? 0) as Order[];
  const total = (db().prepare(`SELECT COUNT(*) AS n FROM orders o ${w}`).get(...params) as { n: number }).n;
  return { rows, total };
}

export function orderStatusCounts() {
  const rows = db().prepare("SELECT status, COUNT(*) AS n FROM orders GROUP BY status").all() as {
    status: string;
    n: number;
  }[];
  const counts: Record<string, number> = { all: 0, active: 0 };
  for (const r of rows) {
    counts[r.status] = r.n;
    counts.all += r.n;
    if (["confirmed", "preparing", "out_for_delivery"].includes(r.status)) counts.active += r.n;
  }
  return counts;
}

// --- Admin updates ------------------------------------------------------------------------

export type DeliveryDetails = { riderName?: string | null; riderPhone?: string | null; etaMinutes?: number | null };

const clean = (v: string | null | undefined, max: number) => {
  const t = (v ?? "").trim().slice(0, max);
  return t || null;
};

/** Changes an order's status. Returns true if it actually changed (so the customer should be notified). */
export function updateOrderStatus(id: number, status: OrderStatus, note?: string | null, delivery: DeliveryDetails = {}) {
  const conn = db();
  const tx = conn.transaction(() => {
    const order = getOrderById(id);
    if (!order) throw new OrderError("Order not found");
    if (order.status === status) return false;
    if (order.status === "cancelled") throw new OrderError("Cancelled orders can't be changed");
    const now = nowISO();
    const minutesFromNow = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
    if (status === "cancelled") {
      // Put reserved stock back
      const items = getOrderItems(id);
      const inc = conn.prepare("UPDATE products SET stock = stock + ? WHERE id = ? AND stock IS NOT NULL");
      for (const it of items) if (it.product_id) inc.run(it.quantity, it.product_id);
      releaseCoupon(order.coupon_code);
    }
    conn.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(status, now, id);

    // Estimated arrival: set when the kitchen accepts, then reset from the rider's estimate at hand-over
    if ((status === "confirmed" || status === "preparing") && !order.eta_at) {
      conn.prepare("UPDATE orders SET eta_at = ? WHERE id = ?").run(minutesFromNow(etaMinutesFromSetting(getSettings().delivery_eta)), id);
    }
    if (status === "out_for_delivery" && order.fulfillment === "delivery") {
      const mins = Math.min(240, Math.max(1, Math.round(Number(delivery.etaMinutes) || 25)));
      conn
        .prepare("UPDATE orders SET rider_name = COALESCE(?, rider_name), rider_phone = COALESCE(?, rider_phone), eta_at = ? WHERE id = ?")
        .run(clean(delivery.riderName, 60), clean(delivery.riderPhone, 20), minutesFromNow(mins), id);
    }

    const autoNote =
      status === "out_for_delivery" && order.fulfillment === "delivery" && clean(delivery.riderName, 60)
        ? `Handed to ${clean(delivery.riderName, 60)}${clean(delivery.riderPhone, 20) ? ` (${clean(delivery.riderPhone, 20)})` : ""}`
        : null;
    conn
      .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)")
      .run(id, status, note ?? autoNote, now);
    if (status === "delivered" && order.payment_method === "cod" && order.payment_status === "unpaid") {
      conn.prepare("UPDATE orders SET payment_status = 'paid' WHERE id = ?").run(id);
      conn
        .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, 'payment', ?, ?)")
        .run(id, "Cash collected on delivery", now);
    }
    if (status === "delivered") rewardReferrer(id, order.user_id);
    if (status === "cancelled") autoRefundForCancelled(id);
    return true;
  });
  return tx();
}

/** Edit the delivery partner or arrival estimate after hand-over. */
export function updateDeliveryDetails(id: number, delivery: DeliveryDetails) {
  const sets: string[] = [];
  const vals: unknown[] = [];
  if (delivery.riderName !== undefined) (sets.push("rider_name = ?"), vals.push(clean(delivery.riderName, 60)));
  if (delivery.riderPhone !== undefined) (sets.push("rider_phone = ?"), vals.push(clean(delivery.riderPhone, 20)));
  if (delivery.etaMinutes) {
    sets.push("eta_at = ?");
    vals.push(new Date(Date.now() + Math.min(240, Math.max(1, Math.round(delivery.etaMinutes))) * 60_000).toISOString());
  }
  if (!sets.length) return;
  db().prepare(`UPDATE orders SET ${sets.join(", ")}, updated_at = ? WHERE id = ?`).run(...vals, nowISO(), id);
}

/**
 * Marks an order paid, unpaid or refunded. Returns the id of a refund it created, so the caller can tell the customer:
 * money that arrives for an order that is already cancelled (e.g. paid by UPI, then cancelled before the kitchen
 * accepted) is owed back in full.
 */
export function updatePaymentStatus(id: number, paymentStatus: PaymentStatus): number | null {
  const conn = db();
  return conn.transaction(() => {
    const now = nowISO();
    const changed = conn
      .prepare("UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ? AND payment_status != ?")
      .run(paymentStatus, now, id, paymentStatus).changes;
    if (!changed) return null;
    conn
      .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, 'payment', ?, ?)")
      .run(id, `Payment marked ${paymentStatus}`, now);
    if (getOrderById(id)?.status !== "cancelled") return null;
    if (paymentStatus === "paid") return autoRefundForCancelled(id);
    // Marked paid by mistake: take back the automatic refund, as long as no money has been sent yet
    if (paymentStatus === "unpaid") withdrawAutoRefund(id);
    return null;
  })();
}

export function addOrderNote(id: number, note: string) {
  db()
    .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, 'note', ?, ?)")
    .run(id, note.slice(0, 500), nowISO());
}

export function deleteOrder(id: number) {
  return db().prepare("DELETE FROM orders WHERE id = ?").run(id).changes > 0;
}

// --- Dashboard & customers ------------------------------------------------------------------

function istStartOfDay(daysAgo = 0) {
  const key = istDayKey(new Date(Date.now() - daysAgo * 86400000));
  return new Date(`${key}T00:00:00+05:30`).toISOString();
}

export function dashboardStats() {
  const conn = db();
  const today = istStartOfDay(0);
  const yesterday = istStartOfDay(1);
  const one = (sql: string, ...p: unknown[]) => conn.prepare(sql).get(...p) as Record<string, number>;

  const todayAgg = one(
    "SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS revenue FROM orders WHERE created_at >= ? AND status != 'cancelled'",
    today
  );
  const yAgg = one(
    "SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS revenue FROM orders WHERE created_at >= ? AND created_at < ? AND status != 'cancelled'",
    yesterday,
    today
  );
  const allAgg = one("SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS revenue FROM orders WHERE status != 'cancelled'");
  const pending = one("SELECT COUNT(*) AS n FROM orders WHERE status = 'pending'").n;
  const active = one("SELECT COUNT(*) AS n FROM orders WHERE status IN ('confirmed','preparing','out_for_delivery')").n;
  const customers = one("SELECT COUNT(DISTINCT customer_phone) AS n FROM orders").n;
  const products = one("SELECT COUNT(*) AS n FROM products").n;
  const unavailable = one("SELECT COUNT(*) AS n FROM products WHERE is_available = 0 OR (stock IS NOT NULL AND stock <= 0)").n;
  const lowStock = conn
    .prepare("SELECT id, name, stock FROM products WHERE stock IS NOT NULL AND stock <= 10 ORDER BY stock LIMIT 5")
    .all() as { id: number; name: string; stock: number }[];

  // Revenue per IST day, last 14 days
  const since = istStartOfDay(13);
  const recent = conn
    .prepare("SELECT created_at, total FROM orders WHERE created_at >= ? AND status != 'cancelled'")
    .all(since) as { created_at: string; total: number }[];
  const series: { day: string; revenue: number; orders: number }[] = [];
  for (let i = 13; i >= 0; i--) series.push({ day: istDayKey(new Date(Date.now() - i * 86400000)), revenue: 0, orders: 0 });
  const idx = new Map(series.map((s, i) => [s.day, i]));
  for (const r of recent) {
    const i = idx.get(istDayKey(r.created_at));
    if (i !== undefined) {
      series[i].revenue += r.total;
      series[i].orders += 1;
    }
  }

  const topProducts = conn
    .prepare(
      `SELECT i.name, SUM(i.quantity) AS qty, SUM(i.line_total) AS revenue
       FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE o.status != 'cancelled' GROUP BY i.name ORDER BY qty DESC LIMIT 5`
    )
    .all() as { name: string; qty: number; revenue: number }[];

  const recentOrders = listOrders({ limit: 6 }).rows;

  return {
    today: { orders: todayAgg.n, revenue: todayAgg.revenue },
    yesterday: { orders: yAgg.n, revenue: yAgg.revenue },
    all: { orders: allAgg.n, revenue: allAgg.revenue, aov: allAgg.n ? Math.round(allAgg.revenue / allAgg.n) : 0 },
    pending,
    active,
    customers,
    products,
    unavailable,
    lowStock,
    series,
    topProducts,
    recentOrders,
    statusCounts: orderStatusCounts(),
  };
}

export type CustomerRow = {
  key: string;
  name: string;
  phone: string | null;
  email: string | null;
  registered: boolean;
  orders: number;
  spent: number;
  lastOrder: string | null;
  joined: string | null;
};

export function listCustomers(q?: string): CustomerRow[] {
  const conn = db();
  const byPhone = conn
    .prepare(
      `SELECT customer_phone AS phone, COUNT(*) AS orders,
         SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END) AS spent,
         MAX(created_at) AS last_order, MIN(created_at) AS first_order,
         (SELECT customer_name FROM orders o2 WHERE o2.customer_phone = o.customer_phone ORDER BY created_at DESC LIMIT 1) AS name,
         (SELECT customer_email FROM orders o3 WHERE o3.customer_phone = o.customer_phone AND customer_email IS NOT NULL ORDER BY created_at DESC LIMIT 1) AS email
       FROM orders o GROUP BY customer_phone`
    )
    .all() as { phone: string; orders: number; spent: number; last_order: string; first_order: string; name: string; email: string | null }[];
  const users = conn
    .prepare("SELECT id, name, email, phone, created_at FROM users WHERE role = 'customer'")
    .all() as { id: number; name: string; email: string; phone: string | null; created_at: string }[];

  const rows = new Map<string, CustomerRow>();
  for (const r of byPhone)
    rows.set(r.phone, {
      key: r.phone,
      name: r.name,
      phone: r.phone,
      email: r.email,
      registered: false,
      orders: r.orders,
      spent: r.spent,
      lastOrder: r.last_order,
      joined: r.first_order,
    });
  for (const u of users) {
    const existing = u.phone ? rows.get(u.phone) : undefined;
    if (existing) {
      existing.registered = true;
      existing.email = existing.email ?? u.email;
      existing.joined = u.created_at < (existing.joined ?? u.created_at) ? u.created_at : existing.joined;
    } else
      rows.set(`u${u.id}`, {
        key: `u${u.id}`,
        name: u.name,
        phone: u.phone,
        email: u.email,
        registered: true,
        orders: 0,
        spent: 0,
        lastOrder: null,
        joined: u.created_at,
      });
  }
  let list = [...rows.values()];
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter(
      (c) => c.name.toLowerCase().includes(needle) || (c.phone ?? "").includes(needle) || (c.email ?? "").toLowerCase().includes(needle)
    );
  }
  return list.sort((a, b) => (b.lastOrder ?? b.joined ?? "").localeCompare(a.lastOrder ?? a.joined ?? ""));
}
