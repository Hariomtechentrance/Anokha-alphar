"use client";

import { Check, Copy, Loader2, Plus, Sparkles, TicketPercent } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/components/shop/CartProvider";
import { api } from "@/components/ui/api-client";
import { useToast } from "@/components/ui/Toast";
import type { WalletCoupon } from "@/lib/coupons";
import { formatDate } from "@/lib/format";

export function AddCouponForm() {
  const router = useRouter();
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-start"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!code.trim()) return;
        setBusy(true);
        setError(null);
        try {
          const r = await api<{ coupon: WalletCoupon }>("/api/account/coupons", { body: { code } });
          toast(`${r.coupon.code} added: ${r.coupon.headline}`);
          setCode("");
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="flex-1">
        <label className="label" htmlFor="add-coupon">
          Got a code from us or a friend?
        </label>
        <div className="relative">
          <TicketPercent className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
          <input
            id="add-coupon"
            className="input pl-9 font-mono uppercase"
            placeholder="e.g. CHHATH20"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ""))}
          />
        </div>
        {error && <p className="mt-2 text-sm text-chili-600">{error}</p>}
      </div>
      <button className="btn btn-primary sm:mt-[1.6rem]" disabled={busy || !code.trim()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Add coupon
      </button>
    </form>
  );
}

/** A coupon drawn as a ticket, with Copy and "Use now" (applies it to the cart). */
export function CouponTicket({ c, muted = false }: { c: WalletCoupon; muted?: boolean }) {
  const cart = useCart();
  const router = useRouter();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <div className={`relative flex overflow-hidden rounded-3xl border border-line/80 bg-white shadow-soft ${muted ? "opacity-60" : ""}`}>
      <div className={`relative flex w-28 shrink-0 flex-col items-center justify-center gap-1 p-4 text-center sm:w-32 ${muted ? "bg-stone-200 text-stone-600" : "bg-maroon text-cream"}`}>
        <div className="bg-motif absolute inset-0 opacity-10" aria-hidden />
        {c.personal && <Sparkles className="relative size-4 text-gold" />}
        <div className="relative font-display text-xl leading-tight font-semibold">{c.headline.replace(/ \(.*\)/, "")}</div>
        {/* ticket notches */}
        <span className="absolute -top-3 -right-3 size-6 rounded-full bg-cream" />
        <span className="absolute -right-3 -bottom-3 size-6 rounded-full bg-cream" />
      </div>
      <div className="min-w-0 flex-1 border-l-2 border-dashed border-line p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-brand-50 px-2 py-0.5 font-mono text-sm font-bold text-brand-800">{c.code}</span>
          {c.personal && <span className="chip bg-[#fff4dc] text-gold-dark ring-gold/30">Just for you</span>}
        </div>
        <p className="mt-1.5 text-sm font-medium">{c.description || c.summary}</p>
        <p className="mt-0.5 text-xs text-ink-soft">
          {c.description ? `${c.summary}. ` : ""}
          {c.expires_at ? `Valid till ${formatDate(c.expires_at)}` : "No expiry"}
        </p>
        {muted && c.note && <p className="mt-1 text-xs font-semibold text-ink-soft">{c.note}</p>}
        {!muted && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                cart.setCoupon(c.code);
                if (cart.items.length) {
                  toast(`${c.code} applied to your cart`);
                  router.push("/cart");
                } else {
                  toast(`${c.code} will be applied when you check out`, { action: { label: "Menu", href: "/menu" } });
                  router.push("/menu");
                }
              }}
            >
              Use now
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={async () => {
                await navigator.clipboard?.writeText(c.code).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check className="size-4 text-leaf-600" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
