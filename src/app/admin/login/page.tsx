import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { LogoMark } from "@/components/ui/bits";
import { getCurrentUser } from "@/lib/auth";
import { hasAdmin } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };

export default async function AdminLoginPage() {
  const user = await getCurrentUser();
  if (user?.role === "admin") redirect("/admin");
  const s = getSettings();
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-maroon-deep lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/photos/ghee-litti-1800.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-maroon-deep via-maroon-deep/50 to-transparent" />
        <div className="absolute right-12 bottom-12 left-12 text-cream">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-horizontal-light.svg" alt={s.store_name} className="h-20 w-auto" />
          <p className="mt-4 text-cream/75">Manage your menu, orders and customers, all in one place.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <LogoMark className="size-14" />
          <h1 className="mt-6 font-display text-3xl font-semibold">Admin sign in</h1>
          <p className="mt-1 text-sm text-ink-soft">Use your administrator email and password.</p>
          {!hasAdmin() && (
            <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
              No admin account exists yet. On your server, set <code>ADMIN_EMAIL</code> and a strong <code>ADMIN_PASSWORD</code> (at least
              10 characters, not the example one), then restart the site.
            </p>
          )}
          <AdminLoginForm />
          {user && (
            <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
              You&apos;re logged in as a customer ({user.email}). Sign in with an admin account to continue.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
