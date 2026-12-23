import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdminPage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  const s = getSettings();
  const row = db()
    .prepare(
      `SELECT (SELECT COUNT(*) FROM orders WHERE status = 'pending') AS pending,
              (SELECT COALESCE(MAX(id),0) FROM orders WHERE source = 'website') AS latest,
              (SELECT COUNT(*) FROM refund_requests WHERE status = 'requested') AS refunds`
    )
    .get() as { pending: number; latest: number; refunds: number };
  return (
    <AdminShell storeName={s.store_name} adminName={admin.name} initialPending={row.pending} initialLatestId={row.latest} initialRefunds={row.refunds}>
      {children}
    </AdminShell>
  );
}
