import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginPanel } from "@/components/shop/auth/LoginPanel";
import { LogoMark } from "@/components/ui/bits";
import { getCurrentUser } from "@/lib/auth";
import { googleClientId } from "@/lib/google";
import { otpAvailable } from "@/lib/otp";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/account");
  return (
    <div className="container-x flex min-h-[65vh] items-center justify-center py-14">
      <div className="card w-full max-w-md p-7 sm:p-9">
        <LogoMark className="mx-auto size-14" />
        <h1 className="mt-5 text-center font-display text-3xl font-semibold">Welcome back</h1>
        <p className="mt-2 text-center text-sm text-ink-soft">Log in with Google or a one-time code on your mobile.</p>
        <LoginPanel next={next} googleClientId={googleClientId()} otpReady={otpAvailable()} />
      </div>
    </div>
  );
}
