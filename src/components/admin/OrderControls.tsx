"use client";

import { Ban, Bike, Check, Loader2, Pencil, Phone, Printer, Send, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/components/ui/api-client";
import { useToast } from "@/components/ui/Toast";
import { STATUS_META, statusLabel } from "@/lib/format";
import type { Fulfillment, OrderStatus, PaymentStatus } from "@/lib/types";

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: "confirmed",
  confirmed: "preparing",
  preparing: "out_for_delivery",
  out_for_delivery: "delivered",
};

function nextLabel(next: OrderStatus, fulfillment: Fulfillment) {
  switch (next) {
    case "confirmed":
      return "Accept order";
    case "preparing":
      return "Start preparing";
    case "out_for_delivery":
      return fulfillment === "pickup" ? "Mark ready for pickup" : "Hand over to delivery partner";
    case "delivered":
      return fulfillment === "pickup" ? "Mark picked up" : "Mark delivered";
    default:
      return statusLabel(next, fulfillment);
  }
}

async function patchOrder(id: number, body: Record<string, unknown>) {
  return api(`/api/admin/orders/${id}`, { method: "PATCH", body });
}

const needsHandover = (next: OrderStatus, fulfillment: Fulfillment) => next === "out_for_delivery" && fulfillment === "delivery";

type Rider = { name: string; phone: string };
const RIDERS_KEY = "aa_riders_v1";
const loadRiders = (): Rider[] => {
  try {
    return JSON.parse(localStorage.getItem(RIDERS_KEY) || "[]");
  } catch {
    return [];
  }
};
const saveRider = (r: Rider) => {
  if (!r.name.trim()) return;
  const list = [r, ...loadRiders().filter((x) => x.name.toLowerCase() !== r.name.trim().toLowerCase())].slice(0, 6);
  localStorage.setItem(RIDERS_KEY, JSON.stringify(list));
};

/** Pop-up for handing an order to a delivery partner (or editing the partner later). The customer is notified. */
export function HandoverDialog({
  id,
  mode = "handover",
  initial,
  onClose,
}: {
  id: number;
  mode?: "handover" | "edit";
  initial?: { name?: string | null; phone?: string | null };
  onClose: (done: boolean) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [riders, setRiders] = useState<Rider[]>([]);
  const [f, setF] = useState({ name: initial?.name ?? "", phone: initial?.phone ?? "", minutes: "25" });
  const [busy, setBusy] = useState(false);
  useEffect(() => setRiders(loadRiders()), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await patchOrder(id, {
        ...(mode === "handover" ? { status: "out_for_delivery" } : {}),
        rider_name: f.name,
        rider_phone: f.phone,
        eta_minutes: Number(f.minutes) || 25,
      });
      saveRider({ name: f.name.trim(), phone: f.phone.trim() });
      toast(mode === "handover" ? "Handed over. The customer has been notified." : "Delivery details updated");
      router.refresh();
      onClose(true);
    } catch (err) {
      toast((err as Error).message, { kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="handover-title">
      <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => onClose(false)} />
      <form onSubmit={submit} className="relative w-full max-w-md animate-pop rounded-3xl bg-white p-6 shadow-lift">
        <button type="button" onClick={() => onClose(false)} className="absolute top-4 right-4 text-ink-soft hover:text-ink" aria-label="Close">
          <X className="size-5" />
        </button>
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-maroon text-gold">
            <Bike className="size-6" />
          </span>
          <div>
            <h2 id="handover-title" className="font-display text-xl font-semibold">
              {mode === "handover" ? "Hand over to delivery partner" : "Delivery partner"}
            </h2>
            <p className="text-sm text-ink-soft">
              {mode === "handover" ? "The customer gets a notification with these details." : "Changes show on the customer's tracking page."}
            </p>
          </div>
        </div>

        {riders.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {riders.map((r) => (
              <button
                type="button"
                key={r.name}
                onClick={() => setF((x) => ({ ...x, name: r.name, phone: r.phone }))}
                className={`chip py-1 ring-line ${f.name === r.name ? "bg-maroon text-cream ring-maroon" : "bg-sand text-ink hover:bg-brand-100"}`}
              >
                {r.name}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="label">Delivery partner name</span>
            <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Raju Kumar" autoFocus />
          </label>
          <label className="block">
            <span className="label">Phone</span>
            <input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="98765 43210" />
          </label>
          <label className="block">
            <span className="label">Arrives in (minutes)</span>
            <input className="input" type="number" min={1} max={240} required value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} />
          </label>
        </div>
        <div className="mt-2 flex gap-1.5">
          {[10, 15, 20, 30, 45].map((m) => (
            <button
              type="button"
              key={m}
              onClick={() => setF({ ...f, minutes: String(m) })}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${f.minutes === String(m) ? "bg-maroon text-cream" : "bg-sand text-ink-soft hover:bg-brand-100"}`}
            >
              {m} min
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-soft">Name and phone are optional, but customers like being able to call their rider.</p>

        <div className="mt-6 flex gap-2">
          <button type="button" className="btn btn-outline flex-1" onClick={() => onClose(false)}>
            Cancel
          </button>
          <button className="btn btn-primary flex-[2]" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            {mode === "handover" ? "Hand over & notify" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

/** Rider details + arrival estimate on the admin order page. */
export function DeliveryPartnerInfo({
  id,
  riderName,
  riderPhone,
  etaText,
  canEdit,
}: {
  id: number;
  riderName: string | null;
  riderPhone: string | null;
  etaText: string | null;
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="rounded-2xl bg-sand/70 p-4 text-sm">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-maroon text-gold">
          <Bike className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{riderName || "Delivery partner not named"}</div>
          {riderPhone && (
            <a href={`tel:${riderPhone.replace(/\s/g, "")}`} className="flex items-center gap-1 text-ink-soft hover:text-brand-700">
              <Phone className="size-3.5" /> {riderPhone}
            </a>
          )}
          {etaText && <div className="mt-1 text-xs text-ink-soft">{etaText}</div>}
        </div>
        {canEdit && (
          <button className="btn btn-ghost btn-sm px-2" onClick={() => setEditing(true)} aria-label="Edit delivery partner">
            <Pencil className="size-4" />
          </button>
        )}
      </div>
      {editing && <HandoverDialog id={id} mode="edit" initial={{ name: riderName, phone: riderPhone }} onClose={() => setEditing(false)} />}
    </div>
  );
}

/** One-click "next step" button used in the orders table. */
export function QuickAdvance({ id, status, fulfillment }: { id: number; status: OrderStatus; fulfillment: Fulfillment }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [handover, setHandover] = useState(false);
  const next = NEXT[status];
  if (!next) return null;
  return (
    <>
      <button
        className="btn btn-outline btn-sm"
        disabled={busy}
        onClick={async (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (needsHandover(next, fulfillment)) return setHandover(true);
          setBusy(true);
          try {
            await patchOrder(id, { status: next });
            toast(`Order ${statusLabel(next, fulfillment).toLowerCase()} · customer notified`);
            router.refresh();
          } catch (err) {
            toast((err as Error).message, { kind: "error" });
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : needsHandover(next, fulfillment) ? <Bike className="size-3.5" /> : <Check className="size-3.5" />}
        {needsHandover(next, fulfillment) ? "Hand over" : nextLabel(next, fulfillment)}
      </button>
      {handover && <HandoverDialog id={id} onClose={() => setHandover(false)} />}
    </>
  );
}

export function StatusControl({ id, status, fulfillment }: { id: number; status: OrderStatus; fulfillment: Fulfillment }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [handover, setHandover] = useState(false);
  const next = NEXT[status];
  const finished = status === "cancelled" || status === "delivered";

  async function set(newStatus: OrderStatus, confirmText?: string) {
    if (needsHandover(newStatus, fulfillment)) return setHandover(true);
    if (confirmText && !confirm(confirmText)) return;
    setBusy(newStatus);
    try {
      await patchOrder(id, { status: newStatus });
      toast(`Status updated: ${statusLabel(newStatus, fulfillment)} · customer notified`);
      router.refresh();
    } catch (err) {
      toast((err as Error).message, { kind: "error" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {next && (
        <button className="btn btn-primary w-full" disabled={!!busy} onClick={() => set(next)}>
          {busy === next ? <Loader2 className="size-4 animate-spin" /> : needsHandover(next, fulfillment) ? <Bike className="size-4" /> : <Check className="size-4" />}
          {nextLabel(next, fulfillment)}
        </button>
      )}
      {status !== "cancelled" && (
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-ink-soft">Or set status directly</span>
          <select
            className="input"
            value={status}
            disabled={!!busy}
            onChange={(e) => set(e.target.value as OrderStatus, e.target.value === "cancelled" ? "Cancel this order? Stock will be returned." : undefined)}
          >
            {(Object.keys(STATUS_META) as OrderStatus[]).map((s) => (
              <option key={s} value={s}>
                {statusLabel(s, fulfillment)}
              </option>
            ))}
          </select>
        </label>
      )}
      {!finished && (
        <button
          className="btn btn-ghost btn-sm w-full text-chili-600 hover:bg-rose-50 hover:text-chili-600"
          disabled={!!busy}
          onClick={() => set("cancelled", "Cancel this order? Stock will be returned. This can't be undone.")}
        >
          <Ban className="size-4" /> Cancel order
        </button>
      )}
      {status === "cancelled" && <p className="text-sm text-ink-soft">This order was cancelled and can no longer be changed.</p>}
      {handover && <HandoverDialog id={id} onClose={() => setHandover(false)} />}
    </div>
  );
}

export function PaymentControl({ id, paymentStatus }: { id: number; paymentStatus: PaymentStatus }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const options: { v: PaymentStatus; label: string }[] = [
    { v: "unpaid", label: "Unpaid" },
    { v: "paid", label: "Paid" },
    { v: "refunded", label: "Refunded" },
  ];
  return (
    <div className="grid grid-cols-3 gap-1 rounded-xl bg-sand p-1">
      {options.map((o) => (
        <button
          key={o.v}
          disabled={busy}
          onClick={async () => {
            if (o.v === paymentStatus) return;
            setBusy(true);
            try {
              await patchOrder(id, { payment_status: o.v });
              toast(`Payment marked ${o.label.toLowerCase()}`);
              router.refresh();
            } catch (err) {
              toast((err as Error).message, { kind: "error" });
            } finally {
              setBusy(false);
            }
          }}
          className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
            o.v === paymentStatus ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function NoteForm({ id }: { id: number }) {
  const router = useRouter();
  const toast = useToast();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!note.trim()) return;
        setBusy(true);
        try {
          await patchOrder(id, { note });
          setNote("");
          router.refresh();
        } catch (err) {
          toast((err as Error).message, { kind: "error" });
        } finally {
          setBusy(false);
        }
      }}
    >
      <input className="input" placeholder="Add an internal note…" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn btn-dark px-3" disabled={busy || !note.trim()} aria-label="Add note">
        <Send className="size-4" />
      </button>
    </form>
  );
}

export function PrintButton() {
  return (
    <button className="btn btn-outline" onClick={() => window.print()}>
      <Printer className="size-4" /> Print invoice
    </button>
  );
}

export function DeleteOrderButton({ id, orderNumber }: { id: number; orderNumber: string }) {
  const router = useRouter();
  const toast = useToast();
  return (
    <button
      className="btn btn-ghost btn-sm text-chili-600 hover:bg-rose-50 hover:text-chili-600"
      onClick={async () => {
        if (!confirm(`Permanently delete order ${orderNumber}? This removes it from reports too.`)) return;
        try {
          await api(`/api/admin/orders/${id}`, { method: "DELETE" });
          toast("Order deleted");
          router.push("/admin/orders");
          router.refresh();
        } catch (err) {
          toast((err as Error).message, { kind: "error" });
        }
      }}
    >
      <Trash2 className="size-4" /> Delete order
    </button>
  );
}
