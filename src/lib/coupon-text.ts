// Coupon wording shared by the store, account pages and admin (no server imports).
import { inr } from "./format";

type CouponLike = { type: "percent" | "flat"; value: number; min_order: number; max_discount: number | null };

/** "10% off (up to ₹100)" / "₹50 off" */
export function couponHeadline(c: CouponLike) {
  return c.type === "percent"
    ? `${c.value}% off${c.max_discount ? ` (up to ${inr(c.max_discount)})` : ""}`
    : `${inr(c.value)} off`;
}

/** "10% off (up to ₹100) on orders above ₹199" */
export function couponSummary(c: CouponLike) {
  return `${couponHeadline(c)}${c.min_order ? ` on orders above ${inr(c.min_order)}` : ""}`;
}
