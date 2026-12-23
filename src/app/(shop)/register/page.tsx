import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RegisterPanel } from "@/components/shop/auth/RegisterPanel";
import { LogoMark } from "@/components/ui/bits";
import { getCurrentUser } from "@/lib/auth";
import { inr } from "@/lib/format";
import { googleClientId } from "@/lib/google";
import { otpAvailable } from "@/lib/otp";
import { findReferrer } from "@/lib/referrals";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; ref?: string; phone?: string; google?: string }>;
}) {
  const { next, ref, phone, google } = await searchParams;
  if (await getCurrentUser()) redirect("/account");
  const s = getSettings();
  const code = ref || (await cookies()).get("aa_ref")?.value || null;
  const referrer = s.referral_enabled && code ? findReferrer(code) : null;
  const invite =
    referrer && s.referral_friend_reward > 0
      ? {
          code: code!.toUpperCase(),
          from: referrer.name.split(" ")[0],
          reward: inr(s.referral_friend_reward),
          minOrder: s.referral_min_order ? ` above ${inr(s.referral_min_order)}` : "",
        }
      : null;
  return (
    <div className="container-x flex min-h-[65vh] items-center justify-center py-14">
      <div className="card w-full max-w-md p-7 sm:p-9">
        <LogoMark className="mx-auto size-14" />
        <h1 className="mt-5 text-center font-display text-3xl font-semibold">Create your account</h1>
        <p className="mt-2 text-center text-sm text-ink-soft">One quick sign-up with your email and mobile. After that, log in with Google or an OTP.</p>
        <RegisterPanel
          next={next}
          googleClientId={googleClientId()}
          otpReady={otpAvailable()}
          invite={invite}
          initialPhone={phone?.replace(/\D/g, "").slice(-10)}
          fromGoogle={google === "1"}
        />
      </div>
    </div>
  );
}
