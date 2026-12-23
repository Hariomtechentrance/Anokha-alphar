import "server-only";
import { db, nowISO } from "./db";
import { applyReferral } from "./referrals";
import type { User } from "./types";

const USER_COLS = "id, name, email, phone, role, created_at, phone_verified_at, google_sub, avatar_url, referral_code";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_RE = /^[6-9]\d{9}$/;

export function findUserByEmail(email: string) {
  return db().prepare(`SELECT ${USER_COLS} FROM users WHERE email = ?`).get(email.trim()) as User | undefined;
}

/** The customer account for a mobile number (the most recently created one, if old data has duplicates). */
export function findCustomerByPhone(phone: string) {
  return db()
    .prepare(`SELECT ${USER_COLS} FROM users WHERE phone = ? AND role = 'customer' ORDER BY id DESC LIMIT 1`)
    .get(phone) as User | undefined;
}

export function findUserByGoogle(sub: string) {
  return db().prepare(`SELECT ${USER_COLS} FROM users WHERE google_sub = ?`).get(sub) as User | undefined;
}

export function getUser(id: number) {
  return db().prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`).get(id) as User | undefined;
}

export function phoneTaken(phone: string, exceptUserId?: number) {
  return !!db()
    .prepare("SELECT 1 FROM users WHERE phone = ? AND role = 'customer' AND id != ?")
    .get(phone, exceptUserId ?? -1);
}

export function touchLogin(userId: number) {
  db().prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(nowISO(), userId);
}

/**
 * Creates a customer whose mobile number has just been verified by OTP.
 * Links their earlier guest orders (same number) and applies a referral code if they came from a friend.
 */
export function createCustomer(input: {
  name: string;
  email: string;
  phone: string;
  googleSub?: string | null;
  avatarUrl?: string | null;
  referralCode?: string | null;
}) {
  const conn = db();
  return conn.transaction(() => {
    const now = nowISO();
    const id = Number(
      conn
        .prepare(
          `INSERT INTO users (name, email, phone, password_hash, role, phone_verified_at, google_sub, avatar_url, last_login_at, created_at)
           VALUES (?, ?, ?, '', 'customer', ?, ?, ?, ?, ?)`
        )
        .run(input.name, input.email, input.phone, now, input.googleSub ?? null, input.avatarUrl ?? null, now, now).lastInsertRowid
    );
    // Referral first: it only counts for numbers that have never ordered
    const welcome = applyReferral(id, input.phone, input.referralCode);
    conn.prepare("UPDATE orders SET user_id = ? WHERE user_id IS NULL AND customer_phone = ?").run(id, input.phone);
    return { id, welcome };
  })();
}

export function updateProfile(userId: number, data: { name: string; email: string }) {
  db().prepare("UPDATE users SET name = ?, email = ? WHERE id = ?").run(data.name, data.email, userId);
}

export function setPhone(userId: number, phone: string) {
  const conn = db();
  conn.transaction(() => {
    conn.prepare("UPDATE users SET phone = ?, phone_verified_at = ? WHERE id = ?").run(phone, nowISO(), userId);
    conn.prepare("UPDATE orders SET user_id = ? WHERE user_id IS NULL AND customer_phone = ?").run(userId, phone);
  })();
}

export function linkGoogle(userId: number, sub: string | null, avatarUrl?: string | null) {
  db()
    .prepare("UPDATE users SET google_sub = ?, avatar_url = COALESCE(?, avatar_url) WHERE id = ?")
    .run(sub, avatarUrl ?? null, userId);
}

/**
 * Deletes a customer account. Their orders stay (the kitchen needs them for accounts and tax) but are no longer
 * linked to the account; personal coupons, saved coupons, referrals and notification devices go with it.
 */
export function deleteCustomer(userId: number) {
  const conn = db();
  conn.transaction(() => {
    conn.prepare("DELETE FROM push_subscriptions WHERE user_id = ?").run(userId);
    conn.prepare("UPDATE notifications SET user_id = NULL WHERE user_id = ?").run(userId);
    conn.prepare("DELETE FROM users WHERE id = ? AND role = 'customer'").run(userId);
  })();
}
