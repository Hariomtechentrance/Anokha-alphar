import "server-only";
import crypto from "crypto";
import { db, nowISO } from "./db";
import { getAuthSecret, getSettings } from "./settings";
import { sendOtpSms, smsProvider } from "./sms";

export type OtpPurpose = "login" | "register" | "change_phone";

const TTL_MIN = 10;
const RESEND_SECONDS = 30;
const MAX_PER_HOUR = 5;
const MAX_PER_IP_HOUR = 20;
const MAX_TRIES = 5;

/**
 * Test mode: no SMS provider, so the code is shown on screen instead of being texted.
 * Always on for local development; on a live server only if OTP_TEST_MODE=1 (never leave that on: anyone could log in).
 */
export function otpTestMode() {
  if (smsProvider()) return false;
  return process.env.NODE_ENV !== "production" || process.env.OTP_TEST_MODE === "1";
}

/** Whether customers can log in with a mobile number right now. */
export function otpAvailable() {
  return !!smsProvider() || otpTestMode();
}

function hash(phone: string, purpose: OtpPurpose, code: string) {
  return crypto.createHmac("sha256", getAuthSecret()).update(`${phone}:${purpose}:${code}`).digest("hex");
}

type SendResult = { ok: true; resendIn: number; testCode?: string } | { ok: false; error: string; status: number; resendIn?: number };

export async function sendOtp(phone: string, purpose: OtpPurpose, ip: string): Promise<SendResult> {
  if (!otpAvailable()) return { ok: false, status: 503, error: "Login by SMS isn't set up yet. Please try again later." };
  const conn = db();
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const last = conn
    .prepare("SELECT created_at FROM otp_codes WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1")
    .get(phone, purpose) as { created_at: string } | undefined;
  if (last) {
    const wait = RESEND_SECONDS - Math.floor((Date.now() - Date.parse(last.created_at)) / 1000);
    if (wait > 0) return { ok: false, status: 429, error: `Please wait ${wait}s before asking for a new code.`, resendIn: wait };
  }
  const perPhone = (conn.prepare("SELECT COUNT(*) AS n FROM otp_codes WHERE phone = ? AND created_at > ?").get(phone, hourAgo) as { n: number }).n;
  if (perPhone >= MAX_PER_HOUR) return { ok: false, status: 429, error: "Too many codes for this number. Please try again in an hour." };
  const perIp = (conn.prepare("SELECT COUNT(*) AS n FROM otp_codes WHERE ip = ? AND created_at > ?").get(ip, hourAgo) as { n: number }).n;
  if (perIp >= MAX_PER_IP_HOUR) return { ok: false, status: 429, error: "Too many attempts. Please try again later." };
  // A ceiling for the whole store, so a flood of requests for random numbers can't run up the SMS bill
  const maxAll = Math.max(1, Math.floor(Number(process.env.OTP_MAX_PER_HOUR)) || 300);
  const all = (conn.prepare("SELECT COUNT(*) AS n FROM otp_codes WHERE created_at > ?").get(hourAgo) as { n: number }).n;
  if (all >= maxAll) {
    console.warn(`[otp] hourly limit of ${maxAll} codes reached; new requests are refused for now (raise OTP_MAX_PER_HOUR if this is real traffic)`);
    return { ok: false, status: 429, error: "We're getting a lot of sign-ins right now. Please try again in a few minutes." };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const now = nowISO();
  const expires = new Date(Date.now() + TTL_MIN * 60_000).toISOString();
  // Only the newest code for a number works
  conn.prepare("UPDATE otp_codes SET consumed_at = ? WHERE phone = ? AND purpose = ? AND consumed_at IS NULL").run(now, phone, purpose);
  conn
    .prepare("INSERT INTO otp_codes (phone, purpose, code_hash, expires_at, ip, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(phone, purpose, hash(phone, purpose, code), expires, ip, now);
  // Old codes are only needed for rate limits
  conn.prepare("DELETE FROM otp_codes WHERE created_at < ?").run(new Date(Date.now() - 86400_000).toISOString());

  if (otpTestMode()) {
    console.log(`[otp] test mode: code for ${phone} (${purpose}) is ${code}`);
    return { ok: true, resendIn: RESEND_SECONDS, testCode: code };
  }
  const store = getSettings().store_name;
  try {
    await sendOtpSms(phone, code, `${code} is your ${store} verification code. It is valid for ${TTL_MIN} minutes. Do not share it with anyone.`);
  } catch (e) {
    console.error("[otp] SMS failed:", (e as Error).message);
    conn.prepare("DELETE FROM otp_codes WHERE phone = ? AND purpose = ? AND created_at = ?").run(phone, purpose, now);
    return { ok: false, status: 502, error: "We couldn't send the SMS just now. Please try again in a minute." };
  }
  return { ok: true, resendIn: RESEND_SECONDS };
}

/** Checks a code. A code works once, for 10 minutes, with up to 5 tries. */
export function verifyOtp(phone: string, purpose: OtpPurpose, code: string): { ok: true } | { ok: false; error: string } {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6) return { ok: false, error: "Enter the 6-digit code" };
  const conn = db();
  const row = conn
    .prepare("SELECT * FROM otp_codes WHERE phone = ? AND purpose = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1")
    .get(phone, purpose) as { id: number; code_hash: string; attempts: number; expires_at: string } | undefined;
  if (!row) return { ok: false, error: "Please request a new code." };
  if (Date.parse(row.expires_at) < Date.now()) return { ok: false, error: "This code has expired. Please request a new one." };
  if (row.attempts >= MAX_TRIES) return { ok: false, error: "Too many wrong tries. Please request a new code." };
  conn.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(row.id);
  const a = Buffer.from(row.code_hash, "hex");
  const b = Buffer.from(hash(phone, purpose, clean), "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    const left = MAX_TRIES - row.attempts - 1;
    return { ok: false, error: left > 0 ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many wrong tries. Please request a new code." };
  }
  conn.prepare("UPDATE otp_codes SET consumed_at = ? WHERE id = ?").run(nowISO(), row.id);
  return { ok: true };
}
