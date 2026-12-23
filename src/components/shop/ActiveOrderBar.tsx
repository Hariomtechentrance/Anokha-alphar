"use client";

import { Bike, ChefHat, ChevronRight, ClipboardCheck, Receipt, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { clockTime } from "@/lib/order-copy";

type Active = { token: string; status: string; title: string; eta_at: string | null; fulfillment: "delivery" | "pickup" };

const HIDE_ON = ["/order/", "/checkout", "/cart"];

/** Floating "your order is on the way" bar, shown on every shop page while an order is in progress. */
export function ActiveOrderBar({ initial }: { initial: Active }) {
  const pathname = usePathname();
  const [o, setO] = useState(initial);

  useEffect(() => {
    if (o.status === "delivered" || o.status === "cancelled") return;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/orders/${o.token}/live`, { cache: "no-store" });
        if (res.ok) {
          const d = await res.json();
          setO((prev) => ({ ...prev, status: d.status, title: d.title, eta_at: d.eta_at }));
        }
      } catch {
        /* offline */
      }
    };
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, [o.token, o.status]);

  // The account overview already shows the order in its "On its way" card.
  const hidden = HIDE_ON.some((p) => pathname.startsWith(p)) || pathname === "/account";
  if (o.status === "delivered" || o.status === "cancelled" || hidden) return null;
  const Icon =
    o.status === "out_for_delivery" ? (o.fulfillment === "pickup" ? ShoppingBag : Bike) : o.status === "preparing" ? ChefHat : o.status === "confirmed" ? ClipboardCheck : Receipt;

  return (
    <Link
      href={`/order/${o.token}`}
      className="no-print fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md animate-fade-up items-center gap-3 rounded-2xl bg-maroon-deep p-2.5 pr-4 text-cream shadow-lift ring-1 ring-gold/30 transition hover:bg-maroon sm:bottom-5"
    >
      <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-gold text-maroon-deep">
        <Icon className={`size-5 ${o.status === "out_for_delivery" ? "animate-ride" : ""}`} />
        <span className="absolute -top-1 -right-1 flex size-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex size-3 rounded-full bg-emerald-400 ring-2 ring-maroon-deep" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{o.title}</span>
        <span className="block text-xs text-cream/70" suppressHydrationWarning>
          {o.eta_at ? `${o.fulfillment === "pickup" ? "Ready by" : "Arriving by"} ${clockTime(o.eta_at)}` : "Tap to track your order"}
        </span>
      </span>
      <span className="flex items-center gap-0.5 text-sm font-bold text-gold">
        Track <ChevronRight className="size-4" />
      </span>
    </Link>
  );
}
