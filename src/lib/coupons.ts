import "server-only";
import crypto from "crypto";
import { couponHeadline, couponSummary } from "./coupon-text";
import { db, nowISO } from "./db";
import { inr } from "./format";
import type { Coupon } from "./types";

/** Who is using a coupon: the logged-in customer and/or the phone number on the order. */
export type CouponContext = { userId?: number | null; phone?: string | null };

export function listCoupons() {
  return db()
    .prepare(
      `SELECT c.*, u.name AS owner_name FROM coupons c LEFT JOIN users u ON u.id = c.user_id
       ORDER BY (c.user_id IS NOT NULL), c.created_at DESC`
    )
    .all() as Coupon[];
}

export function findCoupon(code: string) {
  return db().prepare("SELECT * FROM coupons WHERE code = ?").get(code.trim()) as Coupon | undefined;
}

/** Orders (not cancelled) where this customer used the coupon. */
function usesBy(code: string, ctx: CouponContext) {
  if (!ctx.userId && !ctx.phone) return 0;
  return (
    db()
      .prepare(
        `SELECT COUNT(*) AS n FROM orders WHERE coupon_code = ? COLLATE NOCASE AND status != 'cancelled'
         AND (user_id = ? OR customer_phone = ?)`
      )
      .get(code, ctx.userId ?? -1, ctx.phone ?? "") as { n: number }
  ).n;
}

/** Has this customer ordered before (orders that weren't cancelled)? */
export function hasPreviousOrders(ctx: CouponContext) {
  if (!ctx.userId && !ctx.phone) return false;
  return !!db()
    .prepare("SELECT 1 FROM orders WHERE status != 'cancelled' AND (user_id = ? OR customer_phone = ?) LIMIT 1")
    .get(ctx.userId ?? -1, ctx.phone ?? "");
}

/** Why a coupon can't be used right now (ignoring the cart amount), or null if it can. */
function blocker(coupon: Coupon, ctx: CouponContext): string | null {
  if (!coupon.is_active) return "This coupon code is not valid";
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) return "This coupon has expired";
  if (coupon.user_id) {
    if (!ctx.userId) return "Log in to use this coupon";
    if (coupon.user_id !== ctx.userId) return "This coupon belongs to another account";
  }
  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit)
    return coupon.user_id ? "You've already used this coupon" : "This coupon has reached its usage limit";
  if (coupon.per_user_limit !== null && usesBy(coupon.code, ctx) >= coupon.per_user_limit) return "You've already used this coupon";
  if (coupon.first_order_only && hasPreviousOrders(ctx)) return "This coupon is for your first order only";
  return null;
}

/** Works out the discount for a coupon against a subtotal. Returns an error message when it can't be used. */
export function evaluateCoupon(
  code: string,
  subtotal: number,
  ctx: CouponContext = {}
): { coupon?: Coupon; discount: number; error?: string } {
  const coupon = findCoupon(code);
  if (!coupon) return { discount: 0, error: "This coupon code is not valid" };
  const why = blocker(coupon, ctx);
  if (why) return { discount: 0, error: why };
  if (subtotal < coupon.min_order)
    return { discount: 0, error: `Add items worth ${inr(coupon.min_order - subtotal)} more to use ${coupon.code}` };
  let discount = coupon.type === "percent" ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.max_discount) discount = Math.min(discount, coupon.max_discount);
  discount = Math.min(discount, subtotal);
  return { coupon, discount };
}

/** When an order is cancelled its coupon can be used again. */
export function releaseCoupon(code: string | null) {
  if (code) db().prepare("UPDATE coupons SET used_count = MAX(0, used_count - 1) WHERE code = ?").run(code);
}

// --- Offers & the customer's wallet ----------------------------------------------------------

export type WalletCoupon = {
  code: string;
  headline: string;
  summary: string;
  description: string | null;
  min_order: number;
  expires_at: string | null;
  personal: boolean;
  usable: boolean;
  note: string | null;
};

function toWallet(c: Coupon, ctx: CouponContext): WalletCoupon {
  const why = blocker(c, ctx);
  return {
    code: c.code,
    headline: couponHeadline(c),
    summary: couponSummary(c),
    description: c.description,
    min_order: c.min_order,
    expires_at: c.expires_at,
    personal: !!c.user_id,
    usable: !why,
    note: why,
  };
}

const LIVE = "is_active = 1 AND (expires_at IS NULL OR expires_at > ?)";

/** Offers anyone can use (shown at checkout and in "My coupons"). */
export function publicOffers(ctx: CouponContext = {}) {
  const rows = db()
    .prepare(`SELECT * FROM coupons WHERE user_id IS NULL AND is_public = 1 AND ${LIVE} ORDER BY created_at DESC LIMIT 20`)
    .all(nowISO()) as Coupon[];
  return rows.map((c) => toWallet(c, ctx)).filter((c) => c.usable || ctx.userId);
}

/** A customer's coupons: personal rewards, codes they saved, and the store's public offers. */
export function walletFor(userId: number, phone: string | null) {
  const ctx = { userId, phone };
  const conn = db();
  const personal = conn
    .prepare("SELECT * FROM coupons WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as Coupon[];
  const saved = conn
    .prepare(
      `SELECT c.* FROM user_coupons uc JOIN coupons c ON c.id = uc.coupon_id
       WHERE uc.user_id = ? AND c.user_id IS NULL ORDER BY uc.created_at DESC`
    )
    .all(userId) as Coupon[];
  const offers = conn
    .prepare(`SELECT * FROM coupons WHERE user_id IS NULL AND is_public = 1 AND ${LIVE} ORDER BY created_at DESC LIMIT 20`)
    .all(nowISO()) as Coupon[];
  const seen = new Set<string>();
  const all: WalletCoupon[] = [];
  for (const c of [...personal, ...saved, ...offers]) {
    if (seen.has(c.code)) continue;
    seen.add(c.code);
    all.push(toWallet(c, ctx));
  }
  return {
    available: all.filter((c) => c.usable),
    used: all.filter((c) => !c.usable && (c.personal || saved.some((s) => s.code === c.code))),
  };
}

/** "Add a coupon" in My coupons: checks the code and keeps it in the customer's account. */
export function saveToWallet(userId: number, phone: string | null, code: string): { coupon?: WalletCoupon; error?: string } {
  const coupon = findCoupon(code.trim().toUpperCase());
  if (!coupon) return { error: "This coupon code is not valid" };
  const why = blocker(coupon, { userId, phone });
  if (why) return { error: why };
  if (!coupon.user_id) db().prepare("INSERT OR IGNORE INTO user_coupons (user_id, coupon_id) VALUES (?, ?)").run(userId, coupon.id);
  return { coupon: toWallet(coupon, { userId, phone }) };
}

/** A one-off coupon for one customer (referral rewards). */
export function createPersonalCoupon(opts: { userId: number; prefix: string; value: number; minOrder: number; days: number; description: string; firstOrderOnly?: boolean }) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let i = 0; i < 20; i++) {
    const code = opts.prefix + Array.from({ length: 5 }, () => alphabet[crypto.randomInt(alphabet.length)]).join("");
    if (findCoupon(code)) continue;
    const id = db()
      .prepare(
        `INSERT INTO coupons (code, description, type, value, min_order, usage_limit, per_user_limit, first_order_only, is_public, user_id, expires_at)
         VALUES (?, ?, 'flat', ?, ?, 1, 1, ?, 0, ?, ?)`
      )
      .run(
        code,
        opts.description,
        Math.max(1, opts.value),
        Math.max(0, opts.minOrder),
        opts.firstOrderOnly ? 1 : 0,
        opts.userId,
        new Date(Date.now() + opts.days * 86400_000).toISOString()
      ).lastInsertRowid;
    return { id: Number(id), code };
  }
  throw new Error("Could not create a coupon code");
}

// --- Admin -----------------------------------------------------------------------------------

export type CouponInput = {
  code: string;
  description: string | null;
  type: "percent" | "flat";
  value: number;
  min_order: number;
  max_discount: number | null;
  usage_limit: number | null;
  expires_at: string | null;
  is_active: boolean;
  is_public: boolean;
  per_user_limit: number | null;
  first_order_only: boolean;
};

export function validateCouponInput(body: Record<string, unknown>): { data?: CouponInput; error?: string } {
  const code = String(body.code ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return { error: "Code must be 3–20 letters/numbers" };
  const type = body.type === "flat" ? "flat" : "percent";
  const value = Math.round(Number(body.value));
  if (!Number.isFinite(value) || value <= 0) return { error: "Enter a discount value" };
  if (type === "percent" && value > 100) return { error: "Percent can't exceed 100" };
  const optNum = (v: unknown) => (v === "" || v == null ? null : Math.max(0, Math.round(Number(v)) || 0));
  const expires = body.expires_at ? new Date(String(body.expires_at) + "T23:59:59+05:30") : null;
  const yes = (v: unknown, dflt: boolean) => (v === undefined ? dflt : v === true || v === "1" || v === "true" || v === "on");
  return {
    data: {
      code,
      description: body.description ? String(body.description).trim().slice(0, 200) : null,
      type,
      value,
      min_order: optNum(body.min_order) ?? 0,
      max_discount: optNum(body.max_discount),
      usage_limit: optNum(body.usage_limit),
      expires_at: expires && !isNaN(expires.getTime()) ? expires.toISOString() : null,
      is_active: body.is_active !== false,
      is_public: yes(body.is_public, true),
      per_user_limit: yes(body.once_per_customer, false) ? 1 : null,
      first_order_only: yes(body.first_order_only, false),
    },
  };
}

export function createCoupon(c: CouponInput) {
  return db()
    .prepare(
      `INSERT INTO coupons (code, description, type, value, min_order, max_discount, usage_limit, expires_at, is_active, is_public, per_user_limit, first_order_only)
       VALUES (@code, @description, @type, @value, @min_order, @max_discount, @usage_limit, @expires_at, @is_active, @is_public, @per_user_limit, @first_order_only)`
    )
    .run({
      ...c,
      is_active: c.is_active ? 1 : 0,
      is_public: c.is_public ? 1 : 0,
      first_order_only: c.first_order_only ? 1 : 0,
    }).lastInsertRowid;
}

export function setCouponActive(id: number, active: boolean) {
  db().prepare("UPDATE coupons SET is_active = ? WHERE id = ?").run(active ? 1 : 0, id);
}

export function deleteCoupon(id: number) {
  return db().prepare("DELETE FROM coupons WHERE id = ?").run(id).changes > 0;
}
