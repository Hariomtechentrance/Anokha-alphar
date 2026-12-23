import { Bike, ChevronLeft, ChevronRight, Plus, ReceiptText, Search, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { QuickAdvance } from "@/components/admin/OrderControls";
import { PageHeader } from "@/components/admin/ui";
import { AutoRefresh } from "@/components/ui/AutoRefresh";
import { EmptyState, PaymentBadge, StatusBadge } from "@/components/ui/bits";
import { formatDateTime, inr, timeAgo } from "@/lib/format";
import { listOrders, orderStatusCounts } from "@/lib/orders";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: "Orders" };

const TABS = [
  { key: "", label: "All" },
  { key: "pending", label: "New" },
  { key: "active", label: "In progress" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
];
const PER_PAGE = 25;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  await requireAdminPage();
  const sp = await searchParams;
  const status = sp.status ?? "";
  const q = sp.q?.trim() || "";
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total } = listOrders({ status: status || undefined, q: q || undefined, limit: PER_PAGE, offset: (page - 1) * PER_PAGE });
  const counts = orderStatusCounts();
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const qs = (p: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    const merged = { status, q, ...p };
    Object.entries(merged).forEach(([k, v]) => {
      if (v === undefined || v === "" || (k === "page" && Number(v) <= 1)) return;
      u.set(k, String(v));
    });
    const s = u.toString();
    return `/admin/orders${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <AutoRefresh seconds={30} />
      <PageHeader
        title="Orders"
        subtitle="Accept new orders, move them through the kitchen and keep payments up to date."
        actions={
          <Link href="/admin/orders/new" className="btn btn-primary">
            <Plus className="size-4" /> New order
          </Link>
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 shadow-soft">
          {TABS.map((t) => {
            const active = status === t.key;
            const n = t.key === "" ? counts.all : counts[t.key] ?? 0;
            return (
              <Link
                key={t.key}
                href={qs({ status: t.key, page: undefined })}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  active ? "bg-ink text-cream" : "text-ink-soft hover:bg-sand/70 hover:text-ink"
                }`}
              >
                {t.label}
                <span
                  className={`rounded-full px-1.5 text-xs ${
                    active ? "bg-white/15" : t.key === "pending" && n > 0 ? "bg-brand-700 text-white" : "bg-sand"
                  }`}
                >
                  {n}
                </span>
              </Link>
            );
          })}
        </div>
        <form className="relative lg:w-80" action="/admin/orders">
          {status && <input type="hidden" name="status" value={status} />}
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
          <input name="q" defaultValue={q} className="input pl-9" placeholder="Order no., name or phone" aria-label="Search orders" />
        </form>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-soft">
        {rows.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="size-7" />}
            title={q ? "No matching orders" : "No orders here yet"}
            text={q ? "Try another name, phone number or order number." : "New orders will appear here automatically."}
          />
        ) : (
          <>
            {/* Desktop table */}
            <table className="hidden w-full text-sm md:table">
              <thead className="border-b border-line/70 bg-sand/40 text-left text-xs font-semibold tracking-wide text-ink-soft uppercase">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Payment</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {rows.map((o) => (
                  <tr key={o.id} className={`group relative transition hover:bg-sand/30 ${o.status === "pending" ? "bg-brand-50/50" : ""}`}>
                    <td className="px-5 py-3.5">
                      <Link href={`/admin/orders/${o.id}`} className="font-mono font-bold after:absolute after:inset-0 hover:text-brand-700">
                        {o.order_number}
                      </Link>
                      <div className="text-xs text-ink-soft" title={formatDateTime(o.created_at)}>
                        {timeAgo(o.created_at)} · {o.item_count} item{o.item_count === 1 ? "" : "s"}
                        {o.source !== "website" && <span className="ml-1 rounded bg-sand px-1.5 py-px font-medium capitalize">{o.source}</span>}
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="font-medium">{o.customer_name}</div>
                      <div className="flex items-center gap-1 text-xs text-ink-soft">
                        {o.fulfillment === "pickup" ? <Store className="size-3" /> : <Bike className="size-3" />}
                        {o.customer_phone}
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge status={o.status} fulfillment={o.fulfillment} />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-ink-soft uppercase">{o.payment_method}</span>
                        <PaymentBadge status={o.payment_status} />
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right font-semibold tabular-nums">{inr(o.total)}</td>
                    <td className="relative z-10 px-5 py-3.5 text-right">
                      <QuickAdvance id={o.id} status={o.status} fulfillment={o.fulfillment} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobile cards */}
            <ul className="divide-y divide-line/60 md:hidden">
              {rows.map((o) => (
                <li key={o.id} className={`p-4 ${o.status === "pending" ? "bg-brand-50/50" : ""}`}>
                  <Link href={`/admin/orders/${o.id}`} className="block">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold">{o.order_number}</span>
                      <span className="font-semibold">{inr(o.total)}</span>
                    </div>
                    <div className="mt-1 text-sm text-ink-soft">
                      {o.customer_name} · {o.customer_phone} · {timeAgo(o.created_at)}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <StatusBadge status={o.status} fulfillment={o.fulfillment} />
                      <PaymentBadge status={o.payment_status} />
                    </div>
                  </Link>
                  <div className="mt-3">
                    <QuickAdvance id={o.id} status={o.status} fulfillment={o.fulfillment} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {pages > 1 && (
        <div className="mt-5 flex items-center justify-between text-sm">
          <span className="text-ink-soft">
            Page {page} of {pages} · {total} orders
          </span>
          <div className="flex gap-2">
            <Link href={qs({ page: page - 1 })} className={`btn btn-outline btn-sm ${page <= 1 ? "pointer-events-none opacity-40" : ""}`}>
              <ChevronLeft className="size-4" /> Prev
            </Link>
            <Link href={qs({ page: page + 1 })} className={`btn btn-outline btn-sm ${page >= pages ? "pointer-events-none opacity-40" : ""}`}>
              Next <ChevronRight className="size-4" />
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
