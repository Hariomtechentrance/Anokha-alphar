import { Gift, PartyPopper, Send, ShoppingBag, Users } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReferShare } from "@/components/shop/account/ReferShare";
import { requireCustomerPage } from "@/lib/auth";
import { formatDate, inr } from "@/lib/format";
import { referralSummary } from "@/lib/referrals";
import { getSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = { title: "Refer & earn" };

export default async function ReferPage() {
  const user = await requireCustomerPage("/account/refer");
  const s = getSettings();
  if (!s.referral_enabled || user.role !== "customer") notFound();
  const r = referralSummary(user.id);
  if (!r.code) notFound();
  const link = `${siteUrl()}/r/${r.code}`;
  const min = s.referral_min_order ? ` on orders above ${inr(s.referral_min_order)}` : "";
  const message = `I order Bihari litti chokha, malpua & thekua from ${s.store_name}. Sign up with my code ${r.code} and get ${inr(s.referral_friend_reward)} off your first order!`;

  const steps = [
    { icon: Send, title: "Share your code", text: "Send your link on WhatsApp or tell friends your code." },
    { icon: Users, title: `They get ${inr(s.referral_friend_reward)} off`, text: `When they sign up with it, ${inr(s.referral_friend_reward)} off their first order${min} is waiting in their account.` },
    { icon: Gift, title: `You get ${inr(s.referral_reward)} off`, text: "As soon as their first order is delivered, your thank-you coupon appears in My coupons." },
  ];

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-maroon to-maroon-deep p-6 text-cream shadow-soft sm:p-10">
        <div className="bg-motif absolute inset-0 opacity-[0.08]" aria-hidden />
        <div className="relative grid gap-8 lg:grid-cols-[1fr_380px] lg:items-center">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-gold uppercase">Refer &amp; earn</p>
            <h2 className="mt-2 font-display text-3xl leading-tight font-semibold sm:text-4xl">
              Give {inr(s.referral_friend_reward)}, get <span className="text-gold-gradient">{inr(s.referral_reward)}</span>
            </h2>
            <p className="mt-3 max-w-md text-cream/75">
              Share the taste of Bihar. Your friend saves on their first order, and you get a coupon for every friend whose first order is delivered.
            </p>
          </div>
          <ReferShare code={r.code} link={link} message={message} />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {steps.map((st, i) => {
          const Icon = st.icon;
          return (
            <div key={st.title} className="card p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-800">
                  <Icon className="size-5" />
                </span>
                <span className="text-xs font-bold text-ink-soft">STEP {i + 1}</span>
              </div>
              <h3 className="mt-3 font-semibold">{st.title}</h3>
              <p className="mt-1 text-sm text-ink-soft">{st.text}</p>
            </div>
          );
        })}
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold">Your friends</h2>
          <p className="text-sm text-ink-soft">
            {r.joined} joined · {r.rewarded} ordered · <b className="text-ink">{inr(r.earned)}</b> earned
          </p>
        </div>
        <div className="card mt-4 overflow-hidden">
          {r.friends.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <PartyPopper className="size-8 text-gold-dark" />
              <p className="mt-3 font-semibold">No friends have joined yet</p>
              <p className="mt-1 max-w-sm text-sm text-ink-soft">Share your link above. Friends who sign up with it show up here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line/70">
              {r.friends.map((f, i) => (
                <li key={i} className="flex items-center gap-4 px-5 py-4">
                  <div className="grid size-10 place-items-center rounded-full bg-brand-50 font-semibold text-brand-800">{f.name.charAt(0).toUpperCase()}</div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{f.name}</div>
                    <div className="text-xs text-ink-soft">Joined {formatDate(f.created_at)}</div>
                  </div>
                  {f.status === "rewarded" ? (
                    <span className="chip bg-leaf-50 text-leaf-700 ring-leaf-200">
                      <Gift className="size-3.5" /> {f.reward_value ? `${inr(f.reward_value)} earned` : "Ordered"}
                    </span>
                  ) : (
                    <span className="chip bg-amber-50 text-amber-800 ring-amber-200">
                      <ShoppingBag className="size-3.5" /> Waiting for first order
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="mt-3 text-xs text-ink-soft">
          Rewards are for new customers only (numbers that have never ordered before). See our <a href="/terms#referrals" className="underline">terms</a>.
        </p>
      </section>
    </div>
  );
}
