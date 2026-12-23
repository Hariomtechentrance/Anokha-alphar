"use client";

import { KeyRound, Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/ui/api-client";
import { useToast } from "@/components/ui/Toast";
import type { Settings } from "@/lib/types";
import { Toggle } from "./ProductRowControls";
import { Panel } from "./ui";

type Field = { key: keyof Settings; label: string; hint?: string; type?: "text" | "number" | "textarea"; wide?: boolean; placeholder?: string };

const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "Store details",
    fields: [
      { key: "store_name", label: "Store name" },
      { key: "tagline", label: "Tagline" },
      { key: "announcement", label: "Announcement bar", hint: "Shown at the top of every store page. Leave empty to hide.", wide: true },
      { key: "phone", label: "Phone number" },
      { key: "whatsapp", label: "WhatsApp number", hint: "With country code, digits only, e.g. 919876543210" },
      { key: "email", label: "Email" },
      { key: "hours", label: "Opening hours" },
      { key: "fssai_number", label: "FSSAI licence number", hint: "Shown in the footer and policies. Food sellers in India must display it.", placeholder: "14-digit number" },
      { key: "address", label: "Kitchen / pickup address", type: "textarea", wide: true },
    ],
  },
  {
    title: "Delivery & ordering",
    fields: [
      { key: "delivery_fee", label: "Delivery fee (₹)", type: "number" },
      { key: "free_delivery_above", label: "Free delivery above (₹)", type: "number", hint: "0 = never free" },
      { key: "min_order", label: "Minimum order (₹)", type: "number", hint: "0 = no minimum" },
      { key: "delivery_eta", label: "Delivery time shown", placeholder: "45–60 min" },
    ],
  },
  {
    title: "Refer & earn",
    fields: [
      { key: "referral_friend_reward", label: "Friend gets (₹ off first order)", type: "number" },
      { key: "referral_reward", label: "Referrer gets (₹ coupon)", type: "number", hint: "After the friend's first order is delivered" },
      { key: "referral_min_order", label: "Minimum order for these coupons (₹)", type: "number" },
    ],
  },
  {
    title: "Refunds & cancellations",
    fields: [
      { key: "refund_window_hours", label: "Refund requests allowed for (hours after delivery)", type: "number" },
      { key: "refund_days", label: "Money reaches customer within (days)", type: "number", hint: "Shown in the Refund Policy and on every refund" },
    ],
  },
  {
    title: "UPI payments",
    fields: [
      { key: "upi_id", label: "UPI ID (VPA)", placeholder: "yourname@okhdfcbank", hint: "Customers pay to this ID via the UPI button / QR code" },
      { key: "upi_name", label: "Payee name" },
    ],
  },
];

const SWITCHES: { key: keyof Settings; label: string; hint: string }[] = [
  { key: "store_open", label: "Accepting orders", hint: "Turn off to pause online ordering (e.g. holidays, sold out)" },
  { key: "enable_cod", label: "Cash on delivery", hint: "Let customers pay cash at the door / at pickup" },
  { key: "enable_upi", label: "UPI payment", hint: "Show the UPI pay button & QR after ordering" },
  { key: "enable_pickup", label: "Self pickup", hint: "Let customers collect from your kitchen" },
  { key: "referral_enabled", label: "Refer & earn", hint: "Customers share a code; both get a coupon" },
  { key: "customer_cancel", label: "Customers can cancel", hint: "Free cancel from the order page until you accept it" },
];

export function SettingsForm({ initial }: { initial: Settings }) {
  const router = useRouter();
  const toast = useToast();
  const [s, setS] = useState<Settings>(initial);
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!s.enable_cod && !s.enable_upi) return toast("Keep at least one payment method on", { kind: "error" });
        setBusy(true);
        try {
          await api("/api/admin/settings", { method: "PUT", body: s });
          toast("Settings saved");
          router.refresh();
        } catch (err) {
          toast((err as Error).message, { kind: "error" });
        } finally {
          setBusy(false);
        }
      }}
      className="grid gap-6 xl:grid-cols-[1fr_360px]"
    >
      <div className="space-y-6">
        {SECTIONS.map((sec) => (
          <Panel key={sec.title} title={sec.title}>
            <div className="grid gap-4 sm:grid-cols-2">
              {sec.fields.map((f) => (
                <label key={f.key} className={`block ${f.wide ? "sm:col-span-2" : ""}`}>
                  <span className="label">{f.label}</span>
                  {f.type === "textarea" ? (
                    <textarea
                      className="input min-h-20"
                      value={String(s[f.key] ?? "")}
                      onChange={(e) => setS((x) => ({ ...x, [f.key]: e.target.value }))}
                    />
                  ) : (
                    <input
                      className="input"
                      type={f.type ?? "text"}
                      min={f.type === "number" ? 0 : undefined}
                      placeholder={f.placeholder}
                      value={String(s[f.key] ?? "")}
                      onChange={(e) => setS((x) => ({ ...x, [f.key]: f.type === "number" ? Number(e.target.value) : e.target.value }))}
                    />
                  )}
                  {f.hint && <span className="mt-1 block text-xs text-ink-soft">{f.hint}</span>}
                </label>
              ))}
            </div>
          </Panel>
        ))}
      </div>

      <aside className="space-y-6 xl:sticky xl:top-8 xl:self-start">
        <Panel title="Ordering switches">
          <div className="space-y-5">
            {SWITCHES.map((sw) => (
              <div key={sw.key} className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium">{sw.label}</div>
                  <div className="text-xs text-ink-soft">{sw.hint}</div>
                </div>
                <Toggle checked={!!s[sw.key]} label={sw.label} onChange={(v) => setS((x) => ({ ...x, [sw.key]: v }))} />
              </div>
            ))}
          </div>
        </Panel>
        <button className="btn btn-primary btn-lg w-full" disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Save className="size-5" />} Save settings
        </button>
      </aside>
    </form>
  );
}

export function AccountForm({ email }: { email: string }) {
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState({ email, current: "", next: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  return (
    <Panel title={<span className="flex items-center gap-2"><KeyRound className="size-4" /> Admin login</span>}>
      <form
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          if (f.next && f.next !== f.confirm) return toast("New passwords don't match", { kind: "error" });
          setBusy(true);
          try {
            await api("/api/admin/password", { body: { email: f.email, current: f.current, next: f.next } });
            toast("Login details updated");
            setF((x) => ({ ...x, current: "", next: "", confirm: "" }));
            router.refresh();
          } catch (err) {
            toast((err as Error).message, { kind: "error" });
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block">
          <span className="label">Admin email</span>
          <input className="input" type="email" required value={f.email} onChange={(e) => setF((x) => ({ ...x, email: e.target.value }))} />
        </label>
        <label className="block">
          <span className="label">New password</span>
          <input className="input" type="password" minLength={10} autoComplete="new-password" value={f.next} onChange={(e) => setF((x) => ({ ...x, next: e.target.value }))} placeholder="At least 10 characters, or leave blank" />
        </label>
        <label className="block">
          <span className="label">Confirm new password</span>
          <input className="input" type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF((x) => ({ ...x, confirm: e.target.value }))} />
        </label>
        <label className="block">
          <span className="label">Current password *</span>
          <input className="input" type="password" required autoComplete="current-password" value={f.current} onChange={(e) => setF((x) => ({ ...x, current: e.target.value }))} />
        </label>
        <div className="sm:col-span-2 lg:col-span-4">
          <button className="btn btn-dark" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />} Update login
          </button>
        </div>
      </form>
    </Panel>
  );
}
