import { AlertTriangle, Phone, Undo2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { RefundControls } from "@/components/admin/RefundControls";
import { PageHeader, Panel } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/bits";
import { formatDateTime, inr, timeAgo } from "@/lib/format";
import { REFUND_STATUS_META, shortDate } from "@/lib/refund-copy";
import { listRefunds } from "@/lib/refunds";
import { getSettings } from "@/lib/settings";
import { REFUND_REASONS } from "@/lib/types";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: "Refunds" };

function dueLabel(due: string) {
  const ms = Date.parse(due) - Date.now();
  const days = Math.ceil(ms / 86400_000);
  if (ms < 0) return { text: `Overdue since ${shortDate(due)}`, late: true };
  if (days <= 1) return { text: `Due today (${shortDate(due)})`, late: true };
  return { text: `Due by ${shortDate(due)} · ${days} days left`, late: false };
}

export default async function RefundsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  await requireAdminPage();
  const { show } = await searchParams;
  const filter = show === "all" ? "all" : "open";
  const refunds = listRefunds(filter);
  const s = getSettings();

  return (
    <>
      <PageHeader
        title="Refunds"
        subtitle={`Customers are promised their money within ${s.refund_days} days of asking. Approve or decline, then send it and mark it sent.`}
        actions={
          <div className="flex rounded-xl border border-line bg-white p-1 text-sm font-medium">
            {[
              ["open", "To do"],
              ["all", "All"],
            ].map(([key, label]) => (
              <Link
                key={key}
                href={key === "open" ? "/admin/refunds" : "/admin/refunds?show=all"}
                className={`rounded-lg px-3 py-1.5 ${filter === key ? "bg-ink text-cream" : "text-ink-soft hover:text-ink"}`}
              >
                {label}
              </Link>
            ))}
          </div>
        }
      />
      {refunds.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<Undo2 className="size-7" />}
            title={filter === "open" ? "No refunds waiting" : "No refund requests yet"}
            text="When a customer asks for a refund from their order page, it shows up here and you get a pop-up."
          />
        </Panel>
      ) : (
        <div className="space-y-4">
          {refunds.map((r) => {
            const meta = REFUND_STATUS_META[r.status];
            const due = r.status === "requested" || r.status === "approved" ? dueLabel(r.due_at) : null;
            return (
              <Panel key={r.id} bodyClassName="p-5">
                <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/orders/${r.order_id}`} className="font-mono font-bold hover:underline">
                        {r.order_number}
                      </Link>
                      <span className={`chip ${meta.tone}`}>{meta.label}</span>
                      {due && (
                        <span className={`chip ${due.late ? "bg-rose-50 text-chili-600 ring-rose-200" : "bg-white text-ink-soft ring-line"}`}>
                          {due.late && <AlertTriangle className="size-3.5" />} {due.text}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-ink-soft">
                      <span className="font-medium text-ink">{r.customer_name}</span>
                      <a href={`tel:${r.customer_phone}`} className="flex items-center gap-1 hover:text-ink">
                        <Phone className="size-3.5" /> {r.customer_phone}
                      </a>
                      <span title={formatDateTime(r.created_at)}>asked {timeAgo(r.created_at)}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-semibold tabular-nums">{inr(r.approved_amount ?? r.amount)}</div>
                    <div className="text-xs text-ink-soft">
                      of {inr(r.order_total ?? 0)} · {r.payment_method === "upi" ? "paid by UPI" : "cash on delivery"}
                    </div>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 rounded-2xl bg-sand/50 p-4 text-sm sm:grid-cols-[180px_1fr]">
                  <div className="font-semibold">{REFUND_REASONS[r.reason] ?? r.reason}</div>
                  <div className="text-ink/85">
                    {r.details}
                    {r.refund_to && (
                      <div className="mt-1 text-ink-soft">
                        Refund to: <span className={`font-semibold text-ink ${r.refund_to.includes("@") ? "font-mono" : ""}`}>{r.refund_to}</span>
                      </div>
                    )}
                    {r.admin_note && <div className="mt-1 text-ink-soft">Your note: {r.admin_note}</div>}
                    {r.refund_ref && <div className="mt-1 text-ink-soft">Reference: {r.refund_ref}</div>}
                  </div>
                </div>
                <div className="mt-4">
                  <RefundControls
                    r={{
                      id: r.id,
                      status: r.status,
                      amount: r.amount,
                      approved_amount: r.approved_amount,
                      refund_to: r.refund_to,
                      order_total: r.order_total ?? r.amount,
                      order_number: r.order_number ?? "",
                      store_name: s.store_name,
                    }}
                  />
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </>
  );
}
