import { ArrowRight, Bike, ChevronRight, Gift, ReceiptText, ShoppingBag, TicketPercent } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/ui/AutoRefresh";
import { EmptyState, StatusBadge } from "@/components/ui/bits";
import { requireCustomerPage } from "@/lib/auth";
import { walletFor } from "@/lib/coupons";
import { formatDateTime, inr } from "@/lib/format";
import { clockTime, orderUpdateCopy } from "@/lib/order-copy";
import { listOrdersForUser } from "@/lib/orders";
import { referralSummary } from "@/lib/referrals";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requireCustomerPage("/account");
  const orders = listOrdersForUser(user.id);
  const settings = getSettings();
  const active = orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled");
  const wallet = walletFor(user.id, user.phone);
  const referral = settings.referral_enabled && user.role === "customer" ? referralSummary(user.id) : null;
  const spent = orders.filter((o) => o.status !== "cancelled").reduce((n, o) => n + o.total, 0);

  const tiles = [
    { href: "/account/orders", icon: ReceiptText, label: "Orders", value: String(orders.length), foot: spent ? `${inr(spent)} in total` : "Your history lives here" },
    {
      href: "/account/coupons",
      icon: TicketPercent,
      label: "Coupons ready",
      value: String(wallet.available.length),
      foot: wallet.available[0] ? `${wallet.available[0].code}: ${wallet.available[0].headline}` : "Add a code you received",
    },
    ...(referral
      ? [
          {
            href: "/account/refer",
            icon: Gift,
            label: "Earned by referring",
            value: inr(referral.earned),
            foot: `Give ${inr(settings.referral_friend_reward)}, get ${inr(settings.referral_reward)}`,
          },
        ]
      : []),
  ];

  return (
    <>
      {active.length > 0 && (
        <section className="mb-10">
          <AutoRefresh seconds={20} />
          <h2 className="font-display text-2xl font-semibold">On its way</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {active.map((o) => {
              const copy = orderUpdateCopy(o.status, o, settings);
              return (
                <Link
                  key={o.id}
                  href={`/order/${o.access_token}`}
                  className="group relative overflow-hidden rounded-3xl bg-maroon-deep p-5 text-cream shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <div className="bg-motif absolute inset-0 opacity-[0.06]" aria-hidden />
                  <div className="relative flex items-start gap-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gold text-maroon-deep">
                      <Bike className="size-6" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold tracking-widest text-gold uppercase">{o.order_number}</div>
                      <div className="mt-0.5 font-display text-xl font-semibold">{copy.title}</div>
                      <p className="mt-1 line-clamp-2 text-sm text-cream/70">{copy.body}</p>
                      <div className="mt-3 flex items-center justify-between text-sm">
                        <span className="text-cream/80">
                          {o.eta_at ? `${o.fulfillment === "pickup" ? "Ready by" : "Arriving by"} ${clockTime(o.eta_at)}` : "Waiting for the kitchen"}
                        </span>
                        <span className="flex items-center gap-0.5 font-bold text-gold">
                          Track live <ChevronRight className="size-4 transition group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <div className={`grid gap-4 ${tiles.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <Link key={t.href} href={t.href} className="card group p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink-soft">{t.label}</span>
                <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-800">
                  <Icon className="size-[18px]" />
                </span>
              </div>
              <div className="mt-2 font-display text-3xl font-semibold">{t.value}</div>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-soft">
                <span className="truncate">{t.foot}</span>
                <ArrowRight className="size-4 shrink-0 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-10 flex items-end justify-between">
        <h2 className="font-display text-2xl font-semibold">Recent orders</h2>
        {orders.length > 4 && (
          <Link href="/account/orders" className="text-sm font-semibold text-brand-700 hover:underline">
            See all {orders.length}
          </Link>
        )}
      </div>
      <div className="card mt-4 overflow-hidden">
        {orders.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="size-7" />}
            title="No orders yet"
            text="Your first plate of ghee litti is waiting."
            action={
              <Link href="/menu" className="btn btn-primary">
                Order now
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-line/70">
            {orders.slice(0, 4).map((o) => (
              <li key={o.id}>
                <Link href={`/order/${o.access_token}`} className="flex items-center gap-4 p-5 transition hover:bg-brand-50/50">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold">{o.order_number}</span>
                      <StatusBadge status={o.status} fulfillment={o.fulfillment} />
                    </div>
                    <div className="mt-1 text-sm text-ink-soft">
                      {formatDateTime(o.created_at)} · {o.item_count} item{o.item_count === 1 ? "" : "s"}
                    </div>
                  </div>
                  <div className="font-bold">{inr(o.total)}</div>
                  <ChevronRight className="size-5 text-ink-soft" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
