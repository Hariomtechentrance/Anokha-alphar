"use client";

import { Check, Loader2, Send, Smartphone, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/ui/api-client";
import { useToast } from "@/components/ui/Toast";
import { inr, upiLink } from "@/lib/format";
import type { RefundStatus } from "@/lib/types";

type R = {
  id: number;
  status: RefundStatus;
  amount: number;
  approved_amount: number | null;
  refund_to: string | null;
  order_total: number;
  order_number: string;
  store_name: string;
};

const isUpi = (v: string | null) => !!v && /^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/.test(v);

/** Approve / decline a refund request, then mark it sent (with a UPI link to pay it from your phone). */
export function RefundControls({ r }: { r: R }) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<"idle" | "approve" | "reject" | "sent">("idle");
  const [amount, setAmount] = useState(String(r.amount));
  const [note, setNote] = useState("");
  const [ref, setRef] = useState("");
  const [to, setTo] = useState(r.refund_to ?? "");
  const [busy, setBusy] = useState(false);

  async function send(action: "approve" | "reject" | "refunded", body: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      await api(`/api/admin/refunds/${r.id}`, { method: "PATCH", body: { action, ...body } });
      toast(`${done} · customer notified`);
      setMode("idle");
      router.refresh();
    } catch (err) {
      toast((err as Error).message, { kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  if (r.status === "requested" && mode === "idle")
    return (
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-sm btn-primary" onClick={() => setMode("approve")}>
          <Check className="size-4" /> Approve
        </button>
        <button className="btn btn-sm btn-outline" onClick={() => setMode("reject")}>
          <X className="size-4" /> Decline
        </button>
      </div>
    );

  if (mode === "approve")
    return (
      <div className="w-full space-y-3 rounded-2xl bg-brand-50/60 p-4">
        <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
          <label className="block">
            <span className="label">Refund amount</span>
            <input className="input bg-white" type="number" min={1} max={r.order_total} value={amount} onChange={(e) => setAmount(e.target.value)} />
            <span className="mt-1 block text-xs text-ink-soft">Order total {inr(r.order_total)}</span>
          </label>
          <label className="block">
            <span className="label">Note to customer (optional)</span>
            <input className="input bg-white" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Sorry about the missing malpua!" />
          </label>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => send("approve", { amount: Number(amount), note }, "Refund approved")}>
            {busy && <Loader2 className="size-4 animate-spin" />} Approve {inr(Number(amount) || 0)}
          </button>
          <button className="btn btn-sm btn-ghost" onClick={() => setMode("idle")}>
            Back
          </button>
        </div>
      </div>
    );

  if (mode === "reject")
    return (
      <div className="w-full space-y-3 rounded-2xl bg-stone-100 p-4">
        <label className="block">
          <span className="label">Why? (sent to the customer)</span>
          <input
            className="input bg-white"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="We checked with the delivery partner and all items were delivered"
            autoFocus
          />
        </label>
        <div className="flex gap-2">
          <button className="btn btn-sm btn-danger" disabled={busy || note.trim().length < 5} onClick={() => send("reject", { note }, "Request declined")}>
            {busy && <Loader2 className="size-4 animate-spin" />} Decline request
          </button>
          <button className="btn btn-sm btn-ghost" onClick={() => setMode("idle")}>
            Back
          </button>
        </div>
      </div>
    );

  if (r.status === "approved") {
    const pay = r.approved_amount ?? r.amount;
    return mode === "sent" ? (
      <div className="w-full space-y-3 rounded-2xl bg-leaf-50 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">Sent to</span>
            <input className="input bg-white" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@okaxis" />
          </label>
          <label className="block">
            <span className="label">UPI / bank reference (UTR)</span>
            <input className="input bg-white" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. 434512345678" />
          </label>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => send("refunded", { ref, refund_to: to }, "Marked as refunded")}>
            {busy && <Loader2 className="size-4 animate-spin" />} Confirm {inr(pay)} sent
          </button>
          <button className="btn btn-sm btn-ghost" onClick={() => setMode("idle")}>
            Back
          </button>
        </div>
      </div>
    ) : (
      <div className="flex flex-wrap gap-2">
        {isUpi(r.refund_to) && (
          <a href={upiLink(r.refund_to!, "Refund", pay, `Refund ${r.order_number} ${r.store_name}`)} className="btn btn-sm btn-outline">
            <Smartphone className="size-4" /> Pay {inr(pay)} with UPI app
          </a>
        )}
        <button className="btn btn-sm btn-primary" onClick={() => setMode("sent")}>
          <Send className="size-4" /> Mark as sent
        </button>
      </div>
    );
  }
  return null;
}
