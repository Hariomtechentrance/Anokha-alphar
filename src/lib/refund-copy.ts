// Customer-facing wording for refunds (no server imports, used by notifications and pages).
import { inr } from "./format";
import type { RefundStatus } from "./types";

/** "Tue, 16 Dec" in India time (formatted by hand so server and browser agree) */
export function shortDate(iso: string) {
  const ist = new Date(new Date(iso).getTime() + 330 * 60_000);
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][ist.getUTCDay()];
  const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][ist.getUTCMonth()];
  return `${day}, ${ist.getUTCDate()} ${mon}`;
}

type RefundLike = {
  status: RefundStatus;
  amount: number;
  approved_amount: number | null;
  refund_to: string | null;
  due_at: string;
  admin_note: string | null;
  refund_ref: string | null;
};

export type RefundKind = "refund_requested" | "refund_approved" | "refund_rejected" | "refund_refunded";

export function refundCopy(r: RefundLike, orderNumber: string) {
  const amount = inr(r.approved_amount ?? r.amount);
  const to = r.refund_to ? ` to ${r.refund_to}` : "";
  switch (r.status) {
    case "requested":
      return {
        title: "Refund request received",
        body: `We've got your request for ${inr(r.amount)} on order ${orderNumber}. We'll check it within 24 hours, and if approved the money reaches you by ${shortDate(r.due_at)}.`,
      };
    case "approved":
      return {
        title: "Refund approved",
        body: `${amount} will reach you${to} by ${shortDate(r.due_at)}.`,
      };
    case "rejected":
      return {
        title: "Refund request declined",
        body: `${r.admin_note ? r.admin_note.replace(/\.?$/, ". ") : ""}Questions? Call or WhatsApp us and we'll sort it out.`,
      };
    case "refunded":
      return {
        title: "Refund sent",
        body: `We've sent ${amount}${to}${r.refund_ref ? ` (ref ${r.refund_ref})` : ""}. It can take a few hours to show in your account.`,
      };
  }
}

export const REFUND_STATUS_META: Record<RefundStatus, { label: string; tone: string }> = {
  requested: { label: "Refund requested", tone: "bg-amber-50 text-amber-800 ring-amber-200" },
  approved: { label: "Refund approved", tone: "bg-sky-50 text-sky-800 ring-sky-200" },
  rejected: { label: "Refund declined", tone: "bg-stone-100 text-stone-700 ring-stone-200" },
  refunded: { label: "Refunded", tone: "bg-leaf-50 text-leaf-700 ring-leaf-200" },
};
