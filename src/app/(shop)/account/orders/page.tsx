import { ChevronRight, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ReorderButton, type ReorderItem } from "@/components/shop/account/ReorderButton";
import { EmptyState, ProductImage, StatusBadge } from "@/components/ui/bits";
import { requireCustomerPage } from "@/lib/auth";
import { formatDateTime, inr } from "@/lib/format";
import { orderHistoryForUser } from "@/lib/orders";
import { REFUND_STATUS_META } from "@/lib/refund-copy";
import type { RefundStatus } from "@/lib/types";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  const user = await requireCustomerPage("/account/orders");
  const orders = orderHistoryForUser(user.id);

  if (!orders.length)
    return (
      <div className="card">
        <EmptyState
          icon={<ShoppingBag className="size-7" />}
          title="No orders yet"
          text="When you order, every bill and status lives here, with a one-tap Order again."
          action={
            <Link href="/menu" className="btn btn-primary">
              Browse the menu
            </Link>
          }
        />
      </div>
    );

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-soft">
        {orders.length} order{orders.length === 1 ? "" : "s"}. Tap one to see the bill, track it, or ask for a refund.
      </p>
      {orders.map((o) => {
        const again: ReorderItem[] = o.items
          .filter((i) => i.product_id && i.current_price !== null && i.in_stock)
          .map((i) => ({
            productId: i.product_id!,
            name: i.current_name ?? i.name,
            price: i.current_price!,
            image: i.current_image ?? i.image,
            unit: i.current_unit ?? i.unit,
            quantity: i.quantity,
          }));
        const skipped = o.items.length - again.length;
        const refund = o.refund_status ? REFUND_STATUS_META[o.refund_status as RefundStatus] : null;
        return (
          <article key={o.id} className="card overflow-hidden">
            <Link href={`/order/${o.access_token}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line/70 px-5 py-4 transition hover:bg-brand-50/50">
              <span className="font-mono font-bold">{o.order_number}</span>
              <StatusBadge status={o.status} fulfillment={o.fulfillment} />
              {refund && <span className={`chip ${refund.tone}`}>{refund.label}</span>}
              <span className="ml-auto flex items-center gap-1 text-sm text-ink-soft">
                {formatDateTime(o.created_at)} <ChevronRight className="size-4" />
              </span>
            </Link>
            <div className="flex flex-wrap items-center gap-4 px-5 py-4">
              <div className="flex -space-x-3">
                {o.items.slice(0, 3).map((i) => (
                  <div key={i.id} className="size-12 overflow-hidden rounded-xl bg-sand ring-2 ring-white">
                    <ProductImage src={i.image} alt={i.name} />
                  </div>
                ))}
              </div>
              <p className="min-w-[12rem] flex-1 text-sm">
                {o.items
                  .slice(0, 3)
                  .map((i) => `${i.name} × ${i.quantity}`)
                  .join(", ")}
                {o.items.length > 3 && <span className="text-ink-soft"> +{o.items.length - 3} more</span>}
              </p>
              <div className="text-right">
                <div className="text-lg font-bold">{inr(o.total)}</div>
                {o.discount > 0 && <div className="text-xs text-leaf-700">saved {inr(o.discount)}</div>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-dashed border-line px-5 py-3">
              <Link href={`/order/${o.access_token}`} className="btn btn-sm btn-ghost">
                {o.status === "delivered" || o.status === "cancelled" ? "View details" : "Track order"}
              </Link>
              <ReorderButton items={again} skipped={skipped} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
