"use client";

import { Loader2, Sparkles, Tag, Truck, X } from "lucide-react";
import { useEffect, useState } from "react";
import { inr } from "@/lib/format";
import type { Quote } from "@/lib/types";
import { useCart } from "./CartProvider";

type Offer = { code: string; headline: string; summary: string; personal: boolean; min_order: number };

export function CouponBox({ quote }: { quote: Quote | null }) {
  const { coupon, setCoupon } = useCart();
  const [code, setCode] = useState("");
  const [offers, setOffers] = useState<Offer[]>([]);

  // Coupons this customer can use (their own when logged in, the store's offers otherwise)
  useEffect(() => {
    let alive = true;
    fetch("/api/coupons/offers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { coupons: [] }))
      .then((d: { coupons: Offer[] }) => alive && setOffers(d.coupons ?? []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (coupon && quote?.coupon)
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-dashed border-leaf-500 bg-leaf-50 px-4 py-3">
        <Tag className="size-5 text-leaf-600" />
        <div className="flex-1 text-sm">
          <div className="font-bold text-leaf-700">{quote.coupon.code} applied</div>
          <div className="text-leaf-700/80">You save {inr(quote.discount)}</div>
        </div>
        <button type="button" onClick={() => setCoupon(null)} className="text-leaf-700 hover:text-leaf-600" aria-label="Remove coupon">
          <X className="size-4" />
        </button>
      </div>
    );

  // Not a <form>: this box sits inside the checkout form, and forms can't be nested
  const apply = () => code.trim() && setCoupon(code.trim().toUpperCase());
  return (
    <div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Tag className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apply();
              }
            }}
            placeholder="Coupon code"
            className="input pl-9 uppercase"
            aria-label="Coupon code"
          />
        </div>
        <button className="btn btn-outline" type="button" onClick={apply}>
          Apply
        </button>
      </div>
      {offers.length > 0 && !(coupon && quote?.couponError) && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {offers.map((o) => {
            const short = quote ? Math.max(0, o.min_order - quote.subtotal) : 0;
            return (
              <button
                key={o.code}
                type="button"
                onClick={() => setCoupon(o.code)}
                title={o.summary}
                className="group flex shrink-0 items-center gap-2 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 px-3 py-2 text-left transition hover:border-brand-500 hover:bg-brand-50"
              >
                {o.personal && <Sparkles className="size-3.5 text-gold-dark" />}
                <span>
                  <span className="block font-mono text-xs font-bold text-brand-800">{o.code}</span>
                  <span className="block text-[11px] text-ink-soft">{short > 0 ? `Add ${inr(short)} more` : o.headline}</span>
                </span>
                <span className="text-xs font-bold text-brand-700 group-hover:underline">Apply</span>
              </button>
            );
          })}
        </div>
      )}
      {coupon && quote?.couponError && (
        <p className="mt-2 flex items-center justify-between gap-2 text-xs font-medium text-chili-600">
          {quote.couponError}
          <button type="button" className="underline" onClick={() => setCoupon(null)}>
            Remove
          </button>
        </p>
      )}
    </div>
  );
}

export function Totals({ quote, loading, fulfillment }: { quote: Quote | null; loading: boolean; fulfillment: "delivery" | "pickup" }) {
  if (!quote)
    return (
      <div className="flex justify-center py-6">
        <Loader2 className="size-5 animate-spin text-ink-soft" />
      </div>
    );
  const remaining = quote.freeDeliveryAbove - quote.subtotal;
  return (
    <div className={`space-y-3 text-sm transition-opacity ${loading ? "opacity-60" : ""}`}>
      {fulfillment === "delivery" && quote.freeDeliveryAbove > 0 && quote.subtotal > 0 && (
        <div className="rounded-2xl bg-brand-50 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-900">
            <Truck className="size-4" />
            {remaining > 0 ? <>Add {inr(remaining)} more for FREE delivery</> : <>Yay! You get FREE delivery</>}
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all duration-500"
              style={{ width: `${Math.min(100, (quote.subtotal / quote.freeDeliveryAbove) * 100)}%` }}
            />
          </div>
        </div>
      )}
      <Row label="Item total" value={inr(quote.subtotal)} />
      {quote.discount > 0 && (
        <Row label={`Coupon (${quote.coupon?.code})`} value={`− ${inr(quote.discount)}`} className="text-leaf-600" />
      )}
      <Row
        label={fulfillment === "pickup" ? "Pickup" : "Delivery fee"}
        value={quote.deliveryFee === 0 ? "FREE" : inr(quote.deliveryFee)}
        className={quote.deliveryFee === 0 ? "text-leaf-600" : ""}
      />
      <div className="flex items-center justify-between border-t border-dashed border-line pt-3 text-base">
        <span className="font-bold">To pay</span>
        <span className="text-xl font-bold tracking-tight">{inr(quote.total)}</span>
      </div>
    </div>
  );
}

function Row({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-ink-soft">{label}</span>
      <span className={`font-semibold ${className}`}>{value}</span>
    </div>
  );
}
