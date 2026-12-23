"use client";

import { Gift, Loader2, Plus, TicketPercent } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/ui/api-client";
import { EmptyState } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { formatDate, inr } from "@/lib/format";
import type { Coupon } from "@/lib/types";
import { DeleteButton, Toggle } from "./ProductRowControls";
import { Panel } from "./ui";

const EMPTY = {
  code: "",
  description: "",
  type: "percent",
  value: "",
  min_order: "",
  max_discount: "",
  usage_limit: "",
  expires_at: "",
  is_public: true,
  once_per_customer: true,
  first_order_only: false,
};
type Form = typeof EMPTY;
type TextKey = { [K in keyof Form]: Form[K] extends string ? K : never }[keyof Form];

export function CouponManager({ coupons }: { coupons: Coupon[] }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const set = (k: TextKey) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const store = coupons.filter((c) => !c.user_id);
  const personal = coupons.filter((c) => c.user_id);

  const describe = (c: Coupon) =>
    `${c.type === "percent" ? `${c.value}% off` : `${inr(c.value)} off`}${c.max_discount && c.type === "percent" ? ` (max ${inr(c.max_discount)})` : ""}${
      c.min_order ? ` on ${inr(c.min_order)}+` : ""
    }`;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
      <Panel bodyClassName="">
        {store.length === 0 ? (
          <EmptyState icon={<TicketPercent className="size-7" />} title="No coupons yet" text="Create a code like WELCOME10 to reward new customers." />
        ) : (
          <ul className="divide-y divide-line/60">
            {store.map((c) => {
              const expired = !!c.expires_at && new Date(c.expires_at).getTime() < Date.now();
              const usedUp = c.usage_limit !== null && c.used_count >= c.usage_limit;
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="rounded-xl border-2 border-dashed border-brand-300 bg-brand-50 px-3 py-1.5 font-mono font-bold text-brand-800">{c.code}</div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{describe(c)}</div>
                    <div className="text-xs text-ink-soft">
                      Used {c.used_count}
                      {c.usage_limit !== null ? ` / ${c.usage_limit}` : ""} {(c.usage_limit ?? c.used_count) === 1 ? "time" : "times"}
                      {c.expires_at && ` · ${expired ? "expired" : "expires"} ${formatDate(c.expires_at)}`}
                      {c.description && ` · ${c.description}`}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {c.is_public ? (
                        <span className="chip bg-leaf-50 text-leaf-700 ring-leaf-200">Shown in offers</span>
                      ) : (
                        <span className="chip bg-stone-100 text-stone-700 ring-stone-200">Secret code</span>
                      )}
                      {c.per_user_limit === 1 && <span className="chip bg-white text-ink-soft ring-line">Once per customer</span>}
                      {!!c.first_order_only && <span className="chip bg-white text-ink-soft ring-line">First order only</span>}
                    </div>
                  </div>
                  {(expired || usedUp) && <span className="chip bg-stone-100 text-stone-700 ring-stone-200">{expired ? "Expired" : "Used up"}</span>}
                  <Toggle
                    checked={!!c.is_active}
                    label={`${c.code} active`}
                    onChange={async (v) => {
                      try {
                        await api(`/api/admin/coupons/${c.id}`, { method: "PATCH", body: { is_active: v } });
                        router.refresh();
                      } catch (err) {
                        toast((err as Error).message, { kind: "error" });
                      }
                    }}
                  />
                  <DeleteButton url={`/api/admin/coupons/${c.id}`} name={c.code} what="coupon" />
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {personal.length > 0 && (
        <Panel title={<span className="flex items-center gap-2"><Gift className="size-4 text-gold-dark" /> Refer &amp; earn coupons ({personal.length})</span>} bodyClassName="">
          <p className="border-b border-line/60 px-5 py-3 text-xs text-ink-soft">
            Created automatically for one customer each: a welcome gift for referred friends (HELLO…) and a thank-you for the person who referred them (THANKS…).
          </p>
          <ul className="max-h-96 divide-y divide-line/60 overflow-y-auto">
            {personal.map((c) => {
              const expired = !!c.expires_at && new Date(c.expires_at).getTime() < Date.now();
              const used = c.usage_limit !== null && c.used_count >= c.usage_limit;
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                  <span className="font-mono font-bold text-brand-800">{c.code}</span>
                  <span className="text-ink-soft">{inr(c.value)} off</span>
                  <span className="flex-1 truncate text-ink-soft">for {c.owner_name ?? "a customer"}</span>
                  <span className={`chip ${used ? "bg-leaf-50 text-leaf-700 ring-leaf-200" : expired ? "bg-stone-100 text-stone-700 ring-stone-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>
                    {used ? "Used" : expired ? "Expired" : `Valid till ${formatDate(c.expires_at!)}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      </div>

      <Panel title="Create coupon">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await api("/api/admin/coupons", { body: form });
              toast(`Coupon ${form.code.toUpperCase()} created`);
              setForm(EMPTY);
              router.refresh();
            } catch (err) {
              toast((err as Error).message, { kind: "error" });
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block">
            <span className="label">Code *</span>
            <input className="input font-mono uppercase" required value={form.code} onChange={set("code")} placeholder="CHHATH20" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Type</span>
              <select className="input" value={form.type} onChange={set("type")}>
                <option value="percent">Percent %</option>
                <option value="flat">Flat ₹</option>
              </select>
            </label>
            <label className="block">
              <span className="label">Value *</span>
              <input className="input" required type="number" min={1} value={form.value} onChange={set("value")} placeholder={form.type === "percent" ? "10" : "50"} />
            </label>
            <label className="block">
              <span className="label">Min. order ₹</span>
              <input className="input" type="number" min={0} value={form.min_order} onChange={set("min_order")} placeholder="0" />
            </label>
            {form.type === "percent" && (
              <label className="block">
                <span className="label">Max discount ₹</span>
                <input className="input" type="number" min={0} value={form.max_discount} onChange={set("max_discount")} placeholder="No cap" />
              </label>
            )}
            <label className="block">
              <span className="label">Usage limit</span>
              <input className="input" type="number" min={1} value={form.usage_limit} onChange={set("usage_limit")} placeholder="Unlimited" />
            </label>
            <label className="block">
              <span className="label">Expires on</span>
              <input className="input" type="date" value={form.expires_at} onChange={set("expires_at")} />
            </label>
          </div>
          <label className="block">
            <span className="label">Description</span>
            <input className="input" value={form.description} onChange={set("description")} placeholder="Festive offer" />
          </label>
          <div className="space-y-2.5 rounded-2xl bg-sand/50 p-4 text-sm">
            {(
              [
                ["is_public", "Show in offers", "Customers see it at checkout and in My coupons. Off = secret code you share yourself."],
                ["once_per_customer", "Once per customer", "Each mobile number / account can use it one time."],
                ["first_order_only", "First order only", "Only for customers who have never ordered before."],
              ] as const
            ).map(([key, label, hint]) => (
              <label key={key} className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-[#5a1a1d]"
                  checked={form[key]}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))}
                />
                <span>
                  <span className="font-medium">{label}</span>
                  <span className="block text-xs text-ink-soft">{hint}</span>
                </span>
              </label>
            ))}
          </div>
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Create coupon
          </button>
        </form>
      </Panel>
    </div>
  );
}
