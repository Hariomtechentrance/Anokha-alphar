import { Gift, TicketPercent } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AddCouponForm, CouponTicket } from "@/components/shop/account/CouponWallet";
import { EmptyState } from "@/components/ui/bits";
import { requireCustomerPage } from "@/lib/auth";
import { walletFor } from "@/lib/coupons";
import { inr } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "My coupons" };

export default async function CouponsPage() {
  const user = await requireCustomerPage("/account/coupons");
  const s = getSettings();
  const { available, used } = walletFor(user.id, user.phone);

  return (
    <div className="space-y-8">
      <AddCouponForm />

      <section>
        <h2 className="font-display text-2xl font-semibold">Ready to use</h2>
        {available.length === 0 ? (
          <div className="card mt-4">
            <EmptyState
              icon={<TicketPercent className="size-7" />}
              title="No coupons right now"
              text={
                s.referral_enabled
                  ? `Invite a friend and get ${inr(s.referral_reward)} off once their first order is delivered.`
                  : "Keep an eye on our offers. New codes show up here."
              }
              action={
                s.referral_enabled ? (
                  <Link href="/account/refer" className="btn btn-primary">
                    <Gift className="size-4" /> Refer a friend
                  </Link>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {available.map((c) => (
              <CouponTicket key={c.code} c={c} />
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-ink-soft">One coupon per order. Coupons can&apos;t be exchanged for cash.</p>
      </section>

      {used.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-semibold text-ink-soft">Used or expired</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {used.map((c) => (
              <CouponTicket key={c.code} c={c} muted />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
