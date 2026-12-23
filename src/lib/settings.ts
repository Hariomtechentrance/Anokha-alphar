import "server-only";
import { db, DEFAULT_SETTINGS } from "./db";
import type { Settings } from "./types";

const NUMBER_KEYS = [
  "delivery_fee",
  "free_delivery_above",
  "min_order",
  "referral_friend_reward",
  "referral_reward",
  "referral_min_order",
  "refund_window_hours",
  "refund_days",
] as const;
const BOOL_KEYS = ["store_open", "enable_cod", "enable_upi", "enable_pickup", "referral_enabled", "customer_cancel"] as const;
export const EDITABLE_SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);

export function getSettings(): Settings {
  const rows = db().prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const raw: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const r of rows) raw[r.key] = r.value;
  const out: Record<string, unknown> = {};
  for (const key of EDITABLE_SETTING_KEYS) {
    const v = raw[key];
    if ((NUMBER_KEYS as readonly string[]).includes(key)) out[key] = Math.max(0, Number(v) || 0);
    else if ((BOOL_KEYS as readonly string[]).includes(key)) out[key] = v === "1" || v === "true";
    else out[key] = v ?? "";
  }
  return out as Settings;
}

export function updateSettings(values: Record<string, unknown>) {
  const stmt = db().prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  const tx = db().transaction(() => {
    for (const key of EDITABLE_SETTING_KEYS) {
      if (!(key in values)) continue;
      const v = values[key];
      let stored: string;
      if ((BOOL_KEYS as readonly string[]).includes(key)) stored = v === true || v === "1" || v === "true" ? "1" : "0";
      else if ((NUMBER_KEYS as readonly string[]).includes(key)) stored = String(Math.max(0, Math.round(Number(v) || 0)));
      else stored = String(v ?? "").trim().slice(0, 500);
      stmt.run(key, stored);
    }
  });
  tx();
}

export function getAuthSecret(): Uint8Array {
  const fromEnv = process.env.AUTH_SECRET;
  if (fromEnv && fromEnv.length >= 16) return new TextEncoder().encode(fromEnv);
  const row = db().prepare("SELECT value FROM settings WHERE key = 'auth_secret'").get() as { value: string };
  return new TextEncoder().encode(row.value);
}
