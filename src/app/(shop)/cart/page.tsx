"use client";

import { AlertTriangle, ArrowRight, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { QtyStepper } from "@/components/shop/AddToCart";
import { useCart } from "@/components/shop/CartProvider";
import { CouponBox, Totals } from "@/components/shop/OrderSummary";
import { useQuote } from "@/components/shop/useQuote";
import { EmptyState, ProductImage } from "@/components/ui/bits";
import { inr } from "@/lib/format";

export default function CartPage() {
  const cart = useCart();
  const { quote, loading } = useQuote(cart.items, cart.coupon, "delivery", cart.ready && cart.items.length > 0);

  if (!cart.ready) return <div className="container-x min-h-[50vh] py-10" />;

  if (cart.items.length === 0)
    return (
      <div className="container-x py-10">
        <EmptyState
          icon={<ShoppingBag className="size-7" />}
          title="Your cart is empty"
          text="Hot litti, soft malpua and crunchy thekua are just a tap away."
          action={
            <Link href="/menu" className="btn btn-primary btn-lg">
              Browse the menu <ArrowRight className="size-5" />
            </Link>
          }
        />
      </div>
    );

  const lineInfo = new Map(quote?.lines.map((l) => [l.productId, l]));
  const blocking = quote?.problems ?? [];

  return (
    <div className="container-x py-10">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Your cart</h1>
      <p className="mt-1 text-ink-soft">
        {cart.count} item{cart.count === 1 ? "" : "s"}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <ul className="card divide-y divide-line/70 self-start">
          {cart.items.map((item) => {
            const info = lineInfo.get(item.productId);
            const price = info?.price ?? item.price;
            return (
              <li key={item.productId} className="flex gap-4 p-4 sm:p-5">
                <div className="size-20 shrink-0 overflow-hidden rounded-2xl bg-sand sm:size-24">
                  <ProductImage src={item.image} alt={item.name} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">{item.name}</h3>
                      <p className="text-sm text-ink-soft">
                        {item.unit} · {inr(price)}
                      </p>
                    </div>
                    <div className="text-right font-bold">{inr(price * item.quantity)}</div>
                  </div>
                  {info?.problem && (
                    <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-chili-600">
                      <AlertTriangle className="size-3.5" /> {info.problem}
                    </p>
                  )}
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <QtyStepper
                      value={item.quantity}
                      size="sm"
                      max={info?.maxQuantity}
                      onChange={(n) => cart.setQuantity(item.productId, n)}
                    />
                    <button
                      onClick={() => cart.remove(item.productId)}
                      className="btn btn-ghost btn-sm text-chili-600 hover:bg-rose-50 hover:text-chili-600"
                    >
                      <Trash2 className="size-4" /> Remove
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card space-y-5 p-5">
            <h2 className="font-display text-xl font-semibold">Bill details</h2>
            <CouponBox quote={quote} />
            <Totals quote={quote} loading={loading} fulfillment="delivery" />
            {blocking.length > 0 && (
              <div className="rounded-2xl bg-rose-50 p-3 text-sm text-chili-600">
                {blocking.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            )}
            <Link
              href="/checkout"
              aria-disabled={blocking.length > 0 || !quote}
              className={`btn btn-primary btn-lg w-full ${blocking.length > 0 || !quote ? "pointer-events-none opacity-50" : ""}`}
            >
              Proceed to checkout <ArrowRight className="size-5" />
            </Link>
          </div>
          <Link href="/menu" className="block text-center text-sm font-semibold text-brand-700 hover:text-brand-800">
            + Add more items
          </Link>
        </aside>
      </div>
    </div>
  );
}
