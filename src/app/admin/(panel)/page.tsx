import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, ChefHat, IndianRupee, Plus, ReceiptText, ShoppingBag, Users } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { SalesChart } from "@/components/admin/SalesChart";
import { PageHeader, Panel } from "@/components/admin/ui";
import { AutoRefresh } from "@/components/ui/AutoRefresh";
import { PaymentBadge, StatusBadge } from "@/components/ui/bits";
import { clientIpFrom, isInternalIp } from "@/lib/api";
import { checkPassword, requireAdminPage } from "@/lib/auth";
import { DEFAULT_SETTINGS, DEV_ADMIN_PASSWORD } from "@/lib/db";
import { compactInr, inr, STATUS_META, timeAgo } from "@/lib/format";
import { dashboardStats } from "@/lib/orders";
import { googleClientId } from "@/lib/google";
import { openRefundCount } from "@/lib/refunds";
import { getSettings } from "@/lib/settings";
import { smsProvider } from "@/lib/sms";
import { ORDER_STATUSES } from "@/lib/types";

function greeting() {
  const h = Number(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  const user = await requireAdminPage();
  const s = dashboardStats();
  const settings = getSettings();
  const revDelta = s.yesterday.revenue ? Math.round(((s.today.revenue - s.yesterday.revenue) / s.yesterday.revenue) * 100) : null;
  const maxTop = Math.max(1, ...s.topProducts.map((p) => p.qty));
  const refundsOpen = openRefundCount();
  // How the store reads visitors' addresses: if even the admin shows up as a proxy/private address, all customers share limits
  const seenAs = clientIpFrom(await headers());

  // Things still set to the sample values that ship with the store
  const launchTodo = [
    (await checkPassword(user.id, DEV_ADMIN_PASSWORD)) && { t: "Change the admin password (it's still the default)", href: "/admin/settings#account" },
    process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES === "1" && {
      t: "INSECURE_COOKIES is on: logins can be stolen over plain http. Remove it and serve the site over https",
      href: null,
    },
    (settings.phone === DEFAULT_SETTINGS.phone || settings.whatsapp === DEFAULT_SETTINGS.whatsapp) && {
      t: "Add your real phone and WhatsApp number",
      href: "/admin/settings",
    },
    settings.upi_id === DEFAULT_SETTINGS.upi_id && settings.enable_upi && { t: "Add your real UPI ID so payments reach you", href: "/admin/settings" },
    settings.address === DEFAULT_SETTINGS.address && { t: "Add your kitchen / shop address", href: "/admin/settings" },
    settings.email === DEFAULT_SETTINGS.email && { t: "Add your contact email", href: "/admin/settings" },
    process.env.NODE_ENV === "production" && isInternalIp(seenAs) && {
      t: `Every visitor looks like ${seenAs}, so all customers share one set of order and login limits. On Render set CLIENT_IP_HEADER=true-client-ip (behind Cloudflare: cf-connecting-ip) and redeploy`,
      href: null,
    },
    process.env.NODE_ENV === "production" && !process.env.SITE_URL && { t: "Set SITE_URL on your server (your web address, for Google & share links)", href: null },
    !smsProvider() && {
      t:
        process.env.NODE_ENV === "production" && process.env.OTP_TEST_MODE === "1"
          ? "OTP test mode is ON: anyone can log in as anyone. Set up SMS and remove OTP_TEST_MODE"
          : "Set up an SMS provider (MSG91, Fast2SMS or Twilio) so customers get their OTP by text",
      href: null,
    },
    !googleClientId() && { t: "Optional: add GOOGLE_CLIENT_ID to turn on “Continue with Google”", href: null },
    !settings.fssai_number && { t: "Add your FSSAI licence number (required for food sellers)", href: "/admin/settings" },
  ].filter(Boolean) as { t: string; href: string | null }[];

  const tiles = [
    {
      label: "Revenue today",
      value: inr(s.today.revenue),
      icon: IndianRupee,
      delta: revDelta,
      foot: revDelta === null ? `${inr(s.yesterday.revenue)} yesterday` : "vs yesterday",
    },
    { label: "Orders today", value: s.today.orders.toString(), icon: ShoppingBag, foot: `${s.yesterday.orders} yesterday` },
    {
      label: "Awaiting confirmation",
      value: s.pending.toString(),
      icon: ReceiptText,
      foot: s.pending ? "Needs your attention" : "All caught up",
      href: "/admin/orders?status=pending",
      highlight: s.pending > 0,
    },
    { label: "In the kitchen / on the way", value: s.active.toString(), icon: ChefHat, foot: "Confirmed → out for delivery", href: "/admin/orders?status=active" },
  ];

  return (
    <>
      <AutoRefresh seconds={60} />
      <PageHeader
        title={(() => {
          const first = user?.name.split(" ")[0];
          return first && first.toLowerCase() !== "admin" ? `${greeting()}, ${first}` : greeting();
        })()}
        subtitle={
          <>
            Here&apos;s how {settings.store_name} is doing.{" "}
            {settings.store_open ? (
              <span className="font-semibold text-leaf-600">● Store is open for orders</span>
            ) : (
              <span className="font-semibold text-chili-600">● Store is closed for orders</span>
            )}
          </>
        }
        actions={
          <>
            <Link href="/admin/products/new" className="btn btn-outline">
              <Plus className="size-4" /> Add product
            </Link>
            <Link href="/admin/orders/new" className="btn btn-primary">
              <Plus className="size-4" /> New order
            </Link>
          </>
        }
      />

      {launchTodo.length > 0 && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-center gap-2 font-semibold text-amber-900">
            <AlertTriangle className="size-5" /> Before you go live ({launchTodo.length} left)
          </div>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            {launchTodo.map((item) => (
              <li key={item.t} className="flex items-start gap-2 text-amber-900">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-500" />
                {item.href ? (
                  <Link href={item.href} className="underline-offset-2 hover:underline">
                    {item.t}
                  </Link>
                ) : (
                  <span>{item.t}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {refundsOpen > 0 && (
        <Link
          href="/admin/refunds"
          className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900 transition hover:bg-amber-100"
        >
          <AlertTriangle className="size-5 shrink-0" />
          <span className="flex-1">
            <b>
              {refundsOpen} refund{refundsOpen === 1 ? "" : "s"} to handle.
            </b>{" "}
            Customers are promised their money within {settings.refund_days} days of asking.
          </span>
          <ArrowRight className="size-4" />
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => {
          const Icon = t.icon;
          const body = (
            <div
              className={`h-full rounded-2xl border p-5 shadow-soft transition ${
                t.highlight ? "border-brand-300 bg-brand-50" : "border-line/80 bg-white"
              } ${t.href ? "hover:-translate-y-0.5 hover:shadow-lift" : ""}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink-soft">{t.label}</span>
                <span className={`grid size-9 place-items-center rounded-xl ${t.highlight ? "bg-brand-700 text-white" : "bg-sand text-brand-800"}`}>
                  <Icon className="size-[18px]" />
                </span>
              </div>
              <div className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{t.value}</div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-soft">
                {t.delta !== undefined && t.delta !== null && (
                  <span className={`inline-flex items-center font-semibold ${t.delta >= 0 ? "text-leaf-600" : "text-chili-600"}`}>
                    {t.delta >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                    {Math.abs(t.delta)}%
                  </span>
                )}
                {t.foot}
              </div>
            </div>
          );
          return t.href ? (
            <Link key={t.label} href={t.href}>
              {body}
            </Link>
          ) : (
            <div key={t.label}>{body}</div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <Panel
          title="Revenue, last 14 days"
          action={<span className="text-xs text-ink-soft">excludes cancelled orders</span>}
        >
          <SalesChart data={s.series} />
          <div className="mt-5 grid grid-cols-3 gap-4 border-t border-line/70 pt-4 text-sm">
            <div>
              <div className="text-ink-soft">All-time revenue</div>
              <div className="text-lg font-semibold">{compactInr(s.all.revenue)}</div>
            </div>
            <div>
              <div className="text-ink-soft">Total orders</div>
              <div className="text-lg font-semibold">{s.all.orders}</div>
            </div>
            <div>
              <div className="text-ink-soft">Avg. order value</div>
              <div className="text-lg font-semibold">{inr(s.all.aov)}</div>
            </div>
          </div>
        </Panel>

        <div className="space-y-6">
          <Panel title="Orders by status" bodyClassName="p-2">
            <ul>
              {ORDER_STATUSES.map((st) => (
                <li key={st}>
                  <Link href={`/admin/orders?status=${st}`} className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm hover:bg-sand/60">
                    <span className="flex items-center gap-2.5">
                      <span className={`size-2 rounded-full ${STATUS_META[st].dot}`} />
                      {STATUS_META[st].label}
                    </span>
                    <span className="font-semibold tabular-nums">{s.statusCounts[st] ?? 0}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title={<span className="flex items-center gap-2"><Users className="size-4" /> {s.customers} customers</span>} bodyClassName="px-5 py-4 text-sm text-ink-soft">
            {s.products} products on the menu
            {s.unavailable > 0 && <span className="font-semibold text-chili-600"> · {s.unavailable} unavailable</span>}
          </Panel>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <Panel
          title="Recent orders"
          bodyClassName=""
          action={
            <Link href="/admin/orders" className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
              View all <ArrowRight className="size-4" />
            </Link>
          }
        >
          {s.recentOrders.length === 0 ? (
            <p className="p-6 text-sm text-ink-soft">No orders yet. They&apos;ll show up here as soon as customers start ordering.</p>
          ) : (
            <ul className="divide-y divide-line/70">
              {s.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-sand/40">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold">{o.order_number}</span>
                        <StatusBadge status={o.status} fulfillment={o.fulfillment} />
                      </div>
                      <div className="mt-0.5 truncate text-sm text-ink-soft">
                        {o.customer_name} · {o.item_count} item{o.item_count === 1 ? "" : "s"} · {timeAgo(o.created_at)}
                      </div>
                    </div>
                    <PaymentBadge status={o.payment_status} />
                    <div className="w-20 text-right font-semibold tabular-nums">{inr(o.total)}</div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Top sellers">
            {s.topProducts.length === 0 ? (
              <p className="text-sm text-ink-soft">Sales data will appear after your first orders.</p>
            ) : (
              <ul className="space-y-3.5">
                {s.topProducts.map((p) => (
                  <li key={p.name}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{p.name}</span>
                      <span className="shrink-0 text-ink-soft tabular-nums">
                        <span className="font-semibold text-ink">{p.qty}</span> sold
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-sand">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${(p.qty / maxTop) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {s.lowStock.length > 0 && (
            <Panel title={<span className="flex items-center gap-2"><AlertTriangle className="size-4 text-amber-600" /> Low stock</span>} bodyClassName="p-2">
              <ul>
                {s.lowStock.map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/products/${p.id}`} className="flex justify-between rounded-xl px-3 py-2 text-sm hover:bg-sand/60">
                      <span className="truncate">{p.name}</span>
                      <span className={`font-semibold ${p.stock <= 0 ? "text-chili-600" : "text-amber-700"}`}>
                        {p.stock <= 0 ? "Out of stock" : `${p.stock} left`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
