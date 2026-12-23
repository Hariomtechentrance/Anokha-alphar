"use client";

import { ArrowRight, Loader2, ShieldCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { api } from "@/components/ui/api-client";
import { GoogleButton } from "./GoogleButton";
import { formatPhone, OtpStep, PhoneInput } from "./OtpStep";
import { safeNextPath } from "@/lib/format";

type Step =
  | { kind: "phone" }
  | { kind: "code"; phone: string; testCode?: string; resendIn: number }
  | { kind: "link"; ticket: string; phoneHint: string; testCode?: string; resendIn: number };

export const GOOGLE_SIGNUP_KEY = "aa_google_signup";

export function LoginPanel({ next, googleClientId, otpReady }: { next?: string; googleClientId: string | null; otpReady: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "phone" });
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noAccount, setNoAccount] = useState(false);
  const safeNext = safeNextPath(next);
  const nextQs = safeNext ? `next=${encodeURIComponent(safeNext)}` : "";

  const done = useCallback(
    (role: string) => {
      router.push(safeNext ?? (role === "admin" ? "/admin" : "/account"));
      router.refresh();
    },
    [router, safeNext]
  );

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    setNoAccount(false);
    const digits = phone.replace(/\D/g, "").slice(-10);
    try {
      const r = await api<{ resendIn: number; testCode?: string }>("/api/auth/otp/send", { body: { phone: digits, purpose: "login" } });
      setStep({ kind: "code", phone: digits, testCode: r.testCode, resendIn: r.resendIn });
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      if (/No account/i.test(msg)) setNoAccount(true);
    } finally {
      setBusy(false);
    }
  }

  const verify = useCallback(
    async (code: string) => {
      if (step.kind === "phone") return;
      setBusy(true);
      setError(null);
      try {
        const r =
          step.kind === "code"
            ? await api<{ user: { role: string } }>("/api/auth/otp/login", { body: { phone: step.phone, code } })
            : await api<{ user: { role: string } }>("/api/auth/google/link", { body: { ticket: step.ticket, code } });
        done(r.user.role);
      } catch (err) {
        setError((err as Error).message);
        setBusy(false);
      }
    },
    [step, done]
  );

  const onGoogle = useCallback(
    async (credential: string) => {
      setBusy(true);
      setError(null);
      try {
        const r = await api<{
          user?: { role: string };
          needsSignup?: boolean;
          needsLink?: boolean;
          ticket?: string;
          name?: string;
          email?: string;
          phoneHint?: string;
          testCode?: string;
          resendIn?: number;
        }>("/api/auth/google", { body: { credential } });
        if (r.user) return done(r.user.role);
        if (r.needsLink && r.ticket)
          return (setStep({ kind: "link", ticket: r.ticket, phoneHint: r.phoneHint ?? "your number", testCode: r.testCode, resendIn: r.resendIn ?? 30 }), setBusy(false));
        if (r.needsSignup && r.ticket) {
          sessionStorage.setItem(GOOGLE_SIGNUP_KEY, JSON.stringify({ ticket: r.ticket, name: r.name, email: r.email }));
          router.push(`/register?google=1${nextQs ? `&${nextQs}` : ""}`);
        }
      } catch (err) {
        setError((err as Error).message);
        setBusy(false);
      }
    },
    [done, router, nextQs]
  );

  if (step.kind === "code" || step.kind === "link")
    return (
      <div className="mt-7">
        {step.kind === "link" && (
          <div className="mb-5 flex gap-3 rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
            <ShieldCheck className="size-5 shrink-0 text-brand-700" />
            <p>
              We found your account. To connect Google safely, confirm it&apos;s you once with a code. After this, Google logs you in with one tap.
            </p>
          </div>
        )}
        <OtpStep
          phoneLabel={step.kind === "code" ? formatPhone(step.phone) : step.phoneHint}
          testCode={step.testCode}
          resendIn={step.resendIn}
          busy={busy}
          error={error}
          submitLabel={step.kind === "code" ? "Verify & log in" : "Confirm & connect Google"}
          onSubmit={verify}
          onResend={() => (step.kind === "code" ? sendCode() : setStep({ kind: "phone" }))}
          onChangeNumber={step.kind === "code" ? () => (setStep({ kind: "phone" }), setError(null)) : undefined}
        />
      </div>
    );

  return (
    <div className="mt-7 space-y-5">
      <GoogleButton clientId={googleClientId} onCredential={onGoogle} />
      <div className="flex items-center gap-3 text-xs font-semibold tracking-widest text-ink-soft uppercase">
        <span className="h-px flex-1 bg-line" /> or use your mobile <span className="h-px flex-1 bg-line" />
      </div>
      <form onSubmit={sendCode} className="space-y-3">
        <PhoneInput value={phone} onChange={setPhone} disabled={busy || !otpReady} />
        {error && (
          <div className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-chili-600">
            {error}
            {noAccount && (
              <Link
                href={`/register?phone=${phone.replace(/\D/g, "").slice(-10)}${nextQs ? `&${nextQs}` : ""}`}
                className="mt-2 flex items-center gap-1.5 font-semibold text-brand-800 hover:underline"
              >
                <UserPlus className="size-4" /> Create an account with this number
              </Link>
            )}
          </div>
        )}
        {!otpReady && <p className="text-xs text-ink-soft">Login by SMS isn&apos;t available right now. Please use Google, or order as a guest.</p>}
        <button className="btn btn-primary btn-lg w-full" disabled={busy || !otpReady || phone.replace(/\D/g, "").length < 10}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowRight className="size-5" />} Send OTP
        </button>
      </form>
      <p className="text-center text-sm text-ink-soft">
        New here?{" "}
        <Link href={`/register${nextQs ? `?${nextQs}` : ""}`} className="font-semibold text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
