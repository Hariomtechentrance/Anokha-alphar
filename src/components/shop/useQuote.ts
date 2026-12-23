"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/ui/api-client";
import type { Quote } from "@/lib/types";
import type { CartItem } from "./CartProvider";

/** Asks the server to price the cart (current prices, stock, coupon, delivery fee). */
export function useQuote(items: CartItem[], coupon: string | null, fulfillment: "delivery" | "pickup", enabled = true) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const key = JSON.stringify([items.map((i) => [i.productId, i.quantity]), coupon, fulfillment]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const q = await api<Quote>("/api/cart/quote", {
          body: { items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })), couponCode: coupon, fulfillment },
        });
        if (!cancelled) setQuote(q);
      } catch {
        /* keep the last good quote */
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  return { quote, loading };
}
