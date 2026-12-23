import { BadgeCheck, Mail, Phone } from "lucide-react";
import Link from "next/link";
import { AccountTabs } from "@/components/shop/account/AccountTabs";
import { GoogleG } from "@/components/shop/auth/GoogleButton";
import { LogoutButton } from "@/components/ui/LogoutButton";
import { requireCustomerPage } from "@/lib/auth";
import { walletFor } from "@/lib/coupons";
import { getSettings } from "@/lib/settings";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCustomerPage("/account");
  const s = getSettings();
  const coupons = walletFor(user.id, user.phone).available.length;
  const phone = user.phone ? `+91 ${user.phone.slice(0, 5)} ${user.phone.slice(5)}` : null;

  return (
    <div className="container-x max-w-5xl py-8 sm:py-10">
      <div className="relative overflow-hidden rounded-[1.75rem] bg-maroon-deep p-6 text-cream shadow-soft sm:p-8">
        <div className="bg-motif absolute inset-0 opacity-[0.07]" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            {user.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" className="size-16 rounded-full object-cover ring-2 ring-gold" />
            ) : (
              <div className="grid size-16 shrink-0 place-items-center rounded-full bg-gold font-display text-2xl font-semibold text-maroon-deep ring-2 ring-gold-light">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-hindi text-sm text-gold-light">नमस्ते</p>
              <h1 className="font-display text-3xl font-semibold">{user.name.split(" ")[0]}</h1>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-cream/75">
                <span className="flex min-w-0 items-center gap-1.5 break-all">
                  <Mail className="size-4 shrink-0" /> {user.email}
                  {user.google_sub && <GoogleG className="size-3.5 shrink-0" />}
                </span>
                {phone && (
                  <span className="flex items-center gap-1.5">
                    <Phone className="size-4" /> {phone}
                    {user.phone_verified_at && <BadgeCheck className="size-4 text-gold" aria-label="Verified" />}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {user.role === "admin" && (
              <Link href="/admin" className="btn bg-cream font-semibold text-maroon-deep hover:bg-white">
                Admin panel
              </Link>
            )}
            <LogoutButton className="btn border border-cream/30 text-cream hover:bg-white/10" />
          </div>
        </div>
      </div>
      <AccountTabs coupons={coupons} showRefer={s.referral_enabled && user.role === "customer"} />
      <div className="mt-8">{children}</div>
    </div>
  );
}
