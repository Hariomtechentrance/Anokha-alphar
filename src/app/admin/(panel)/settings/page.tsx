import type { Metadata } from "next";
import { AccountForm, SettingsForm } from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  const user = await requireAdminPage();
  return (
    <>
      <PageHeader title="Settings" subtitle="Store details, delivery charges, payments and your admin login." />
      <SettingsForm initial={getSettings()} />
      <div id="account" className="mt-6 scroll-mt-20">
        <AccountForm email={user.email} />
      </div>
    </>
  );
}
