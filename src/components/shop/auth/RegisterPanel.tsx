"use client";

import { ArrowRight, Gift, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/components/ui/api-client";
import { useToast } from "@/components/ui/Toast";
import { GoogleButton, GoogleG } from "./GoogleButton";
import { GOOGLE_SIGNUP_KEY } from "./LoginPanel";
import { formatPhone, OtpStep, PhoneInput } from "./OtpStep";
import { safeNextPath } from "@/lib/format";

type GoogleSignup = { ticket: string; name?: string; email?: string };
type Invite = { code: string; from: string; reward: string; minOrder: string } | null;

export function RegisterPanel({
  next,
  googleClientId,
  otpReady,
  invite,
  initialPhone,
  fromGoogle,
}: {
  next?: string;
  googleClientId: string | null;
  otpReady: boolean;
  invite: Invite;
  initialPhone?: string;
  fromGoogle?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [google, setGoogle] = useState<GoogleSignup | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: initialPhone ?? "", ref: invite?.code ?? "" });
  const [step, setStep] = useState<{ phone: string; testCode?: string; resendIn: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const safeNext = safeNextPath(next);

  // Coming back from "Continue with Google" on the login page
  useEffect(() => {
    if (!fromGoogle) return;
    try {
      const g = JSON.parse(sessionStorage.getItem(GOOGLE_SIGNUP_KEY) || "null") as GoogleSignup | null;
      if (g?.ticket) {
        setGoogle(g);
        setForm((f) => ({ ...f, name: f.name || g.name || "", email: g.email || f.email }));
      }
    } catch {
      /* ignore */
    }
  }, [fromGoogle]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) return setError("Please enter your name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError("Please enter a valid email");
    const digits = form.phone.replace(/\D/g, "").slice(-10);
    setBusy(true);
    try {
      const r = await api<{ resendIn: number; testCode?: string }>("/api/auth/otp/send", { body: { phone: digits, purpose: "register" } });
      setStep({ phone: digits, testCode: r.testCode, resendIn: r.resendIn });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const create = useCallback(
    async (code: string) => {
      if (!step) return;
      setBusy(true);
      setError(null);
      try {
        const r = await api<{ welcome: { code: string; value: number; from: string } | null }>("/api/auth/register", {
          body: { name: form.name, email: form.email, phone: step.phone, code, ref: form.ref, ticket: google?.ticket },
        });
        sessionStorage.removeItem(GOOGLE_SIGNUP_KEY);
        toast(
          r.welcome
            ? `Welcome! ${r.welcome.from}'s gift: ₹${r.welcome.value} off your first order with ${r.welcome.code}. It's in My coupons.`
            : `Welcome to the family, ${form.name.split(" ")[0]}!`,
          { duration: 8000 }
        );
        router.push(safeNext ?? "/account");
        router.refresh();
      } catch (err) {
        setError((err as Error).message);
        setBusy(false);
      }
    },
    [step, form, google, router, safeNext, toast]
  );

  const onGoogle = useCallback(
    async (credential: string) => {
      setBusy(true);
      setError(null);
      try {
        const r = await api<{ user?: { role: string }; needsSignup?: boolean; needsLink?: boolean; ticket?: string; name?: string; email?: string }>(
          "/api/auth/google",
          { body: { credential } }
        );
        if (r.user) {
          router.push(safeNext ?? "/account");
          router.refresh();
          return;
        }
        if (r.needsLink) {
          setError("You already have an account with this email. Please log in, and we'll connect Google there.");
        } else if (r.needsSignup && r.ticket) {
          const g = { ticket: r.ticket, name: r.name, email: r.email };
          setGoogle(g);
          setForm((f) => ({ ...f, name: f.name || r.name || "", email: r.email || f.email }));
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [router, safeNext]
  );

  if (step)
    return (
      <div className="mt-7">
        <OtpStep
          phoneLabel={formatPhone(step.phone)}
          testCode={step.testCode}
          resendIn={step.resendIn}
          busy={busy}
          error={error}
          submitLabel="Verify & create account"
          onSubmit={create}
          onResend={() => sendCode()}
          onChangeNumber={() => (setStep(null), setError(null))}
        />
      </div>
    );

  return (
    <div className="mt-7 space-y-5">
      {invite && (
        <div className="flex items-start gap-3 rounded-2xl border border-gold/40 bg-gradient-to-br from-[#fff7e6] to-[#fbefd5] p-4 text-sm">
          <Gift className="mt-0.5 size-5 shrink-0 text-gold-dark" />
          <p className="text-maroon-deep">
            <b>{invite.from} invited you!</b> Sign up and get <b>{invite.reward} off</b> your first order{invite.minOrder}.
          </p>
        </div>
      )}

      {google ? (
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-sm">
          <GoogleG className="size-5" />
          <span className="min-w-0 flex-1">
            Signing up as <b className="break-all">{google.email}</b>
          </span>
          <button
            type="button"
            className="text-ink-soft hover:text-ink"
            aria-label="Don't use Google"
            onClick={() => {
              setGoogle(null);
              sessionStorage.removeItem(GOOGLE_SIGNUP_KEY);
            }}
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <>
          <GoogleButton clientId={googleClientId} onCredential={onGoogle} text="signup_with" />
          <div className="flex items-center gap-3 text-xs font-semibold tracking-widest text-ink-soft uppercase">
            <span className="h-px flex-1 bg-line" /> or fill in <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      <form onSubmit={sendCode} className="space-y-4">
        <label className="block">
          <span className="label">Full name</span>
          <input className="input" required value={form.name} onChange={set("name")} autoComplete="name" placeholder="Priya Sharma" />
        </label>
        {!google && (
          <label className="block">
            <span className="label">Email</span>
            <input className="input" type="email" required value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@gmail.com" />
            <span className="mt-1 block text-xs text-ink-soft">Use your Gmail and you can log in with Google later.</span>
          </label>
        )}
        <div>
          <span className="label">Mobile number</span>
          <PhoneInput value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} disabled={busy} />
          <span className="mt-1 block text-xs text-ink-soft">We&apos;ll text a code to confirm it. You&apos;ll use it to log in.</span>
        </div>
        {!invite && (
          <label className="block">
            <span className="label">Referral code (optional)</span>
            <input className="input font-mono uppercase" value={form.ref} onChange={set("ref")} placeholder="From a friend" />
          </label>
        )}
        {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-chili-600">{error}</p>}
        {!otpReady && <p className="text-xs text-chili-600">Sign-up by SMS isn&apos;t available right now. Please try again later.</p>}
        <button className="btn btn-primary btn-lg w-full" disabled={busy || !otpReady}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowRight className="size-5" />} Send OTP
        </button>
        <p className="text-center text-xs leading-relaxed text-ink-soft">
          By continuing you agree to our{" "}
          <Link href="/terms" className="underline hover:text-ink">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline hover:text-ink">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
      <p className="text-center text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href={`/login${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ""}`} className="font-semibold text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
