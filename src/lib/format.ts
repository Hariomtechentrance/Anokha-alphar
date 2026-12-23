import type { OrderStatus, PaymentStatus } from "./types";

export const TIMEZONE = "Asia/Kolkata";

export function inr(amount: number) {
  return "₹" + Math.round(amount).toLocaleString("en-IN");
}

export function compactInr(amount: number) {
  if (amount >= 100000) return "₹" + (amount / 100000).toFixed(amount >= 1000000 ? 0 : 1).replace(/\.0$/, "") + "L";
  if (amount >= 1000) return "₹" + (amount / 1000).toFixed(amount >= 10000 ? 0 : 1).replace(/\.0$/, "") + "K";
  return "₹" + Math.round(amount);
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} d ago`;
  return formatDate(iso);
}

/** YYYY-MM-DD for the given instant, in Indian time. */
export function istDayKey(d: Date | string) {
  return new Date(d).toLocaleDateString("en-CA", { timeZone: TIMEZONE });
}

export const STATUS_META: Record<OrderStatus, { label: string; tone: string; dot: string }> = {
  pending: { label: "New", tone: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  confirmed: { label: "Confirmed", tone: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  preparing: { label: "Preparing", tone: "bg-violet-50 text-violet-800 ring-violet-200", dot: "bg-violet-500" },
  out_for_delivery: { label: "Out for delivery", tone: "bg-indigo-50 text-indigo-800 ring-indigo-200", dot: "bg-indigo-500" },
  delivered: { label: "Delivered", tone: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
  cancelled: { label: "Cancelled", tone: "bg-rose-50 text-rose-800 ring-rose-200", dot: "bg-rose-500" },
};

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; tone: string }> = {
  unpaid: { label: "Unpaid", tone: "bg-stone-100 text-stone-700 ring-stone-200" },
  paid: { label: "Paid", tone: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  refunded: { label: "Refunded", tone: "bg-rose-50 text-rose-800 ring-rose-200" },
};

export function statusLabel(status: string, fulfillment: "delivery" | "pickup" = "delivery") {
  if (status === "out_for_delivery" && fulfillment === "pickup") return "Ready for pickup";
  return STATUS_META[status as OrderStatus]?.label ?? status;
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function discountPercent(price: number, mrp: number | null) {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

/** Digits only, Indian numbers normalised to 10 digits where possible. */
export function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export function whatsappLink(number: string, text: string) {
  const digits = number.replace(/\D/g, "");
  const full = digits.length === 10 ? "91" + digits : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

export function upiLink(upiId: string, name: string, amount: number, note: string) {
  const params = new URLSearchParams({ pa: upiId, pn: name, am: amount.toFixed(2), cu: "INR", tn: note });
  return `upi://pay?${params.toString()}`;
}

export function isInStock(p: { is_available: number; stock: number | null }) {
  return !!p.is_available && (p.stock === null || p.stock > 0);
}

/**
 * A page on this site to open after logging in, or null. Refuses anything that could lead off-site,
 * such as //evil.com or /\evil.com (browsers read a backslash as a slash).
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(next)) return null;
  try {
    return new URL(next, "https://same.site").host === "same.site" ? next : null;
  } catch {
    return null;
  }
}
