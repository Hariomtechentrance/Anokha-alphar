import "server-only";
import crypto from "crypto";
import { createPersonalCoupon, hasPreviousOrders } from "./coupons";
import { db, nowISO } from "./db";
import { inr } from "./format";
import { getSettings } from "./settings";

// Refer & earn: a friend who signs up with your code gets a discount on their first order,
// and you get a thank-you coupon once that first order is delivered.

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** The customer's own referral code, created the first time it's needed (e.g. PRIYA7K2Q). */
export function referralCodeFor(userId: number) {
  const row = db().prepare("SELECT name, referral_code FROM users WHERE id = ?").get(userId) as
    | { name: string; referral_code: string | null }
    | undefined;
  if (!row) return null;
  if (row.referral_code) return row.referral_code;
  // First name, letters only (e.g. "Priya Sharma" -> PRIYA), plus 4 random characters
  const letters = (t: string) => t.normalize("NFKD").replace(/[^A-Za-z]/g, "").toUpperCase();
  const first = letters(row.name.split(" ")[0] ?? "");
  const base = (first.length >= 3 ? first : letters(row.name) || "FRIEND").slice(0, 6);
  for (let i = 0; i < 30; i++) {
    const code = base + Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");
    try {
      db().prepare("UPDATE users SET referral_code = ? WHERE id = ? AND referral_code IS NULL").run(code, userId);
      return (db().prepare("SELECT referral_code FROM users WHERE id = ?").get(userId) as { referral_code: string }).referral_code;
    } catch {
      /* code taken, try another */
    }
  }
  return null;
}

export function findReferrer(code: string) {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.length < 4) return null;
  return db().prepare("SELECT id, name FROM users WHERE referral_code = ? AND role = 'customer'").get(clean) as
    | { id: number; name: string }
    | undefined;
}

/**
 * Called when a new customer signs up with a referral code. Only brand-new customers count
 * (no earlier orders on their number). Returns the friend's welcome coupon, if one was given.
 */
export function applyReferral(newUserId: number, phone: string, code: string | null | undefined) {
  const s = getSettings();
  if (!s.referral_enabled || !code) return null;
  const referrer = findReferrer(code);
  if (!referrer || referrer.id === newUserId) return null;
  if (hasPreviousOrders({ phone })) return null;
  const first = referrer.name.split(" ")[0];
  const coupon =
    s.referral_friend_reward > 0
      ? createPersonalCoupon({
          userId: newUserId,
          prefix: "HELLO",
          value: s.referral_friend_reward,
          minOrder: s.referral_min_order,
          days: 30,
          firstOrderOnly: true,
          description: `Welcome gift from ${first}: ${inr(s.referral_friend_reward)} off your first order`,
        })
      : null;
  db()
    .prepare("INSERT OR IGNORE INTO referrals (referrer_id, referee_id, friend_coupon_id) VALUES (?, ?, ?)")
    .run(referrer.id, newUserId, coupon?.id ?? null);
  return coupon ? { code: coupon.code, value: s.referral_friend_reward, from: first } : null;
}

/** Called when an order is delivered: the first delivered order of a referred friend rewards the referrer. */
export function rewardReferrer(orderId: number, userId: number | null) {
  if (!userId) return;
  const s = getSettings();
  const ref = db()
    .prepare(
      `SELECT r.id, r.referrer_id, u.name AS friend FROM referrals r JOIN users u ON u.id = r.referee_id
       WHERE r.referee_id = ? AND r.status = 'joined'`
    )
    .get(userId) as { id: number; referrer_id: number; friend: string } | undefined;
  if (!ref) return;
  const coupon =
    s.referral_enabled && s.referral_reward > 0
      ? createPersonalCoupon({
          userId: ref.referrer_id,
          prefix: "THANKS",
          value: s.referral_reward,
          minOrder: s.referral_min_order,
          days: 60,
          description: `Thank you for referring ${ref.friend.split(" ")[0]}: ${inr(s.referral_reward)} off`,
        })
      : null;
  db()
    .prepare("UPDATE referrals SET status = 'rewarded', reward_coupon_id = ?, order_id = ?, rewarded_at = ? WHERE id = ?")
    .run(coupon?.id ?? null, orderId, nowISO(), ref.id);
}

/** Everything the "Refer & earn" page shows. */
export function referralSummary(userId: number) {
  const code = referralCodeFor(userId);
  const friends = db()
    .prepare(
      `SELECT u.name, r.status, r.created_at, r.rewarded_at, c.code AS reward_code, c.value AS reward_value,
              c.used_count AS reward_used
       FROM referrals r JOIN users u ON u.id = r.referee_id LEFT JOIN coupons c ON c.id = r.reward_coupon_id
       WHERE r.referrer_id = ? ORDER BY r.created_at DESC`
    )
    .all(userId) as {
    name: string;
    status: "joined" | "rewarded";
    created_at: string;
    rewarded_at: string | null;
    reward_code: string | null;
    reward_value: number | null;
    reward_used: number | null;
  }[];
  const earned = friends.reduce((n, f) => n + (f.reward_value ?? 0), 0);
  return {
    code,
    friends: friends.map((f) => ({ ...f, name: f.name.split(" ")[0] })),
    joined: friends.length,
    rewarded: friends.filter((f) => f.status === "rewarded").length,
    earned,
  };
}
