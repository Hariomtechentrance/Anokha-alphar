import { MessageCircle, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/bits";
import { formatDate, inr, whatsappLink } from "@/lib/format";
import { listCustomers } from "@/lib/orders";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  await requireAdminPage();
  const { q } = await searchParams;
  const customers = listCustomers(q?.trim() || undefined);
  const repeat = customers.filter((c) => c.orders > 1).length;

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle={`${customers.length} customer${customers.length === 1 ? "" : "s"} · ${repeat} ordered more than once`}
      />
      <form className="relative mb-5 max-w-md" action="/admin/customers">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
        <input name="q" defaultValue={q} className="input pl-9" placeholder="Search name, phone or email" aria-label="Search customers" />
      </form>
      <div className="overflow-x-auto rounded-2xl border border-line/80 bg-white shadow-soft">
        {customers.length === 0 ? (
          <EmptyState icon={<Users className="size-7" />} title="No customers yet" text="Everyone who orders or signs up will be listed here." />
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line/70 bg-sand/40 text-left text-xs font-semibold tracking-wide text-ink-soft uppercase">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-3 py-3">Contact</th>
                <th className="px-3 py-3 text-right">Orders</th>
                <th className="px-3 py-3 text-right">Total spent</th>
                <th className="px-3 py-3">Last order</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {customers.map((c) => (
                <tr key={c.key} className="hover:bg-sand/30">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="grid size-9 place-items-center rounded-full bg-brand-100 font-bold text-brand-800">{c.name.charAt(0).toUpperCase()}</div>
                      <div>
                        <div className="font-semibold">{c.name}</div>
                        {c.registered ? (
                          <span className="text-xs font-semibold text-leaf-600">Registered</span>
                        ) : (
                          <span className="text-xs text-ink-soft">Guest</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div>{c.phone ?? "—"}</div>
                    <div className="text-xs text-ink-soft">{c.email ?? ""}</div>
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">
                    {c.phone && c.orders > 0 ? (
                      <Link href={`/admin/orders?q=${c.phone}`} className="hover:text-brand-700">
                        {c.orders}
                      </Link>
                    ) : (
                      c.orders
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">{inr(c.spent)}</td>
                  <td className="px-3 py-3 text-ink-soft">{c.lastOrder ? formatDate(c.lastOrder) : "—"}</td>
                  <td className="px-5 py-3 text-right">
                    {c.phone && (
                      <a href={whatsappLink(c.phone, `Hi ${c.name.split(" ")[0]}!`)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm px-2" title="WhatsApp">
                        <MessageCircle className="size-4 text-leaf-600" />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
