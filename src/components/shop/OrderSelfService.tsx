"use client";

import { BadgeIndianRupee, Check, CircleSlash, Clock3, Loader2, MessageCircle, ReceiptText, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/ui/api-client";
import { useToast } from "@/components/ui/Toast";
import { inr } from "@/lib/format";
import { REFUND_STATUS_META, shortDate } from "@/lib/refund-copy";
import type { RefundStatus } from "@/lib/types";
import { useLive } from "./LiveTracker";

// --- Cancel (before the kitchen accepts) ----------------------------------------------------

const CANCEL_REASONS = ["Ordered by mistake", "Want to change items", "Delivery address is wrong", "Taking too long", "Other"];

export function CancelOrderCard({ token }: { token: string }) {
  const { d } = useLive();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [busy, setBusy] = useState(false);
  if (!d.can_cancel) return null;
  return (
    <section className="card p-5">
      {!open ? (
        <div className="flex flex-wrap items-center gap-3">
          <Clock3 className="size-5 text-ink-soft" />
          <p className="min-w-[12rem] flex-1 text-sm text-ink-soft">You can cancel for free until the kitchen accepts your order.</p>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => setOpen(true)}>
            <CircleSlash className="size-4" /> Cancel order
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <h3 className="font-semibold">Why are you cancelling?</h3>
          <div className="flex flex-wrap gap-2">
            {CANCEL_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition ${
                  reason === r ? "bg-maroon text-cream ring-maroon" : "bg-white text-ink ring-line hover:ring-brand-300"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api(`/api/orders/${token}/cancel`, { body: { reason } });
                  toast("Your order has been cancelled");
                  router.refresh();
                } catch (err) {
                  toast((err as Error).message, { kind: "error" });
                  setBusy(false);
                }
              }}
            >
              {busy && <Loader2 className="size-4 animate-spin" />} Yes, cancel order
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Keep my order
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

// --- Refunds ---------------------------------------------------------------------------------

type RefundView = {
  status: RefundStatus;
  reason: string;
  amount: number;
  approved_amount: number | null;
  refund_to: string | null;
  admin_note: string | null;
  refund_ref: string | null;
  due_at: string;
  created_at: string;
  decided_at: string | null;
  refunded_at: string | null;
};

const REASONS: [string, string][] = [
  ["missing", "Item missing"],
  ["wrong", "Wrong item delivered"],
  ["damaged", "Spilled or damaged packing"],
  ["quality", "Food quality problem"],
  ["late", "Very late"],
  ["other", "Something else"],
];

export function RefundSection({
  token,
  refund,
  eligible,
  closedReason,
  total,
  refundDays,
  whatsappHref,
  verify,
}: {
  token: string;
  refund: RefundView | null;
  eligible: { maxAmount: number; closesAt: string } | null;
  closedReason: string | null;
  total: number;
  refundDays: number;
  whatsappHref: string | null;
  /** "login": an account order viewed while logged out (or as someone else). "phone": a guest order. */
  verify: "login" | "phone" | null;
}) {
  const [open, setOpen] = useState(false);
  if (refund) return <RefundStatusCard r={refund} />;
  if (!eligible)
    return closedReason ? (
      <section className="card flex items-start gap-3 p-5 text-sm text-ink-soft">
        <ReceiptText className="mt-0.5 size-5 shrink-0" />
        <p>
          {closedReason}{" "}
          <Link href="/refund-policy" className="font-semibold text-brand-700 underline">
            Refund policy
          </Link>
        </p>
      </section>
    ) : null;
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-800">
          <Undo2 className="size-5" />
        </span>
        <div className="min-w-[12rem] flex-1">
          <h2 className="font-semibold">Something not right with your order?</h2>
          <p className="text-sm text-ink-soft">
            Ask for a refund until {shortDate(eligible.closesAt)}. Once approved, the money reaches you within {refundDays} days of your request.
          </p>
        </div>
        {verify === "login" ? (
          <Link href={`/login?next=${encodeURIComponent(`/order/${token}`)}`} className="btn btn-outline">
            Log in to request a refund
          </Link>
        ) : (
          <button type="button" className="btn btn-outline" onClick={() => setOpen(true)}>
            Request a refund
          </button>
        )}
      </div>
      {open && (
        <RefundDialog
          token={token}
          max={eligible.maxAmount || total}
          refundDays={refundDays}
          whatsappHref={whatsappHref}
          askPhone={verify === "phone"}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}

function RefundDialog({
  token,
  max,
  refundDays,
  whatsappHref,
  askPhone,
  onClose,
}: {
  token: string;
  max: number;
  refundDays: number;
  whatsappHref: string | null;
  askPhone: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({ reason: "", details: "", amount: String(max), refund_to: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-end p-0 sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="refund-title">
      <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={onClose} />
      <form
        className="relative max-h-[92dvh] w-full max-w-lg animate-pop overflow-y-auto rounded-t-3xl bg-white p-6 shadow-lift sm:rounded-3xl"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await api(`/api/orders/${token}/refund`, { body: { ...form, amount: Number(form.amount) } });
            toast("Refund request sent. We'll update you here and by notification.", { duration: 7000 });
            onClose();
            router.refresh();
          } catch (err) {
            setError((err as Error).message);
            setBusy(false);
          }
        }}
      >
        <button type="button" onClick={onClose} className="absolute top-4 right-4 text-ink-soft hover:text-ink" aria-label="Close">
          <X className="size-5" />
        </button>
        <h2 id="refund-title" className="font-display text-2xl font-semibold">
          Request a refund
        </h2>
        <p className="mt-1 text-sm text-ink-soft">We check every request within 24 hours. If approved, you&apos;ll have the money within {refundDays} days.</p>

        <fieldset className="mt-5">
          <legend className="label">What went wrong?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {REASONS.map(([key, label]) => (
              <label
                key={key}
                className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-sm ring-1 transition ${
                  form.reason === key ? "bg-brand-50 font-semibold ring-brand-400" : "ring-line hover:ring-brand-300"
                }`}
              >
                <input type="radio" name="reason" value={key} className="accent-[#5a1a1d]" checked={form.reason === key} onChange={() => setForm((f) => ({ ...f, reason: key }))} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="mt-4 block">
          <span className="label">Tell us more</span>
          <textarea
            className="input min-h-24"
            required
            maxLength={600}
            value={form.details}
            onChange={(e) => setForm((f) => ({ ...f, details: e.target.value }))}
            placeholder="e.g. The rabri malpua was missing from the bag"
          />
        </label>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">Amount (up to {inr(max)})</span>
            <input
              className="input"
              type="number"
              min={1}
              max={max}
              required
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="label">Send the money to (UPI ID)</span>
            <input
              className="input"
              required
              value={form.refund_to}
              onChange={(e) => setForm((f) => ({ ...f, refund_to: e.target.value.trim() }))}
              placeholder="name@okaxis"
              autoComplete="off"
            />
          </label>
        </div>
        {askPhone && (
          <label className="mt-4 block">
            <span className="label">Mobile number used for this order</span>
            <input
              className="input"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              required
              maxLength={14}
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="10-digit number"
            />
            <span className="mt-1 block text-xs text-ink-soft">So only you can ask for this order&apos;s money back.</span>
          </label>
        )}
        {whatsappHref && (
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-ink-soft">
            <MessageCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Have a photo?{" "}
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">
                Send it on WhatsApp
              </a>{" "}
              and it helps us approve faster.
            </span>
          </p>
        )}
        {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-chili-600">{error}</p>}
        <div className="mt-5 flex gap-2">
          <button className="btn btn-primary flex-1" disabled={busy || !form.reason}>
            {busy && <Loader2 className="size-4 animate-spin" />} Send request
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function RefundStatusCard({ r }: { r: RefundView }) {
  const meta = REFUND_STATUS_META[r.status];
  const amount = r.approved_amount ?? r.amount;
  const steps = [
    { label: "Requested", at: r.created_at, done: true, text: `${inr(r.amount)} · ${r.reason}` },
    r.status === "rejected"
      ? { label: "Declined", at: r.decided_at, done: true, text: r.admin_note ?? "" }
      : { label: "Approved", at: r.decided_at, done: r.status === "approved" || r.status === "refunded", text: r.decided_at ? `${inr(amount)} approved` : "We check within 24 hours" },
    ...(r.status === "rejected"
      ? []
      : [
          {
            label: "Money sent",
            at: r.refunded_at,
            done: r.status === "refunded",
            text: r.refunded_at ? `${r.refund_to ? `To ${r.refund_to}` : "Sent"}${r.refund_ref ? ` · ref ${r.refund_ref}` : ""}` : `By ${shortDate(r.due_at)}`,
          },
        ]),
  ];
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-800">
          <BadgeIndianRupee className="size-5" />
        </span>
        <h2 className="flex-1 font-semibold">Refund</h2>
        <span className={`chip ${meta.tone}`}>{meta.label}</span>
      </div>
      <ol className="mt-5 grid gap-4 sm:grid-cols-3">
        {steps.map((s) => (
          <li key={s.label} className="flex gap-3">
            <span
              className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${
                s.done ? (r.status === "rejected" && s.label === "Declined" ? "bg-stone-500 text-white" : "bg-leaf-600 text-white") : "bg-line text-ink-soft"
              }`}
            >
              {s.done ? <Check className="size-3.5" strokeWidth={3} /> : <Clock3 className="size-3.5" />}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold">{s.label}</div>
              <div className="text-xs text-ink-soft">{s.at ? shortDate(s.at) : ""}</div>
              <div className="mt-0.5 text-sm break-words text-ink-soft">{s.text}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
