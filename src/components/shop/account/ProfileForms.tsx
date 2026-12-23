"use client";

import { BadgeCheck, Loader2, Pencil, Save, Trash2, Unlink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { GoogleButton, GoogleG } from "@/components/shop/auth/GoogleButton";
import { formatPhone, OtpStep, PhoneInput } from "@/components/shop/auth/OtpStep";
import { api } from "@/components/ui/api-client";
import { useToast } from "@/components/ui/Toast";

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({ name, email });
  const [busy, setBusy] = useState(false);
  const changed = form.name !== name || form.email !== email;
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api("/api/account/profile", { method: "PATCH", body: form });
          toast("Profile saved");
          router.refresh();
        } catch (err) {
          toast((err as Error).message, { kind: "error" });
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="block">
        <span className="label">Full name</span>
        <input className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoComplete="name" />
      </label>
      <label className="block">
        <span className="label">Email</span>
        <input className="input" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} autoComplete="email" />
      </label>
      <div className="sm:col-span-2">
        <button className="btn btn-primary" disabled={busy || !changed}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save changes
        </button>
      </div>
    </form>
  );
}

export function PhoneSection({ phone, verified }: { phone: string | null; verified: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [step, setStep] = useState<{ phone: string; testCode?: string; resendIn: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setError(null);
    const digits = value.replace(/\D/g, "").slice(-10);
    try {
      const r = await api<{ resendIn: number; testCode?: string }>("/api/auth/otp/send", { body: { phone: digits, purpose: "change_phone" } });
      setStep({ phone: digits, testCode: r.testCode, resendIn: r.resendIn });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = useCallback(
    async (code: string) => {
      if (!step) return;
      setBusy(true);
      setError(null);
      try {
        await api("/api/account/phone", { body: { phone: step.phone, code } });
        toast("Mobile number updated");
        setEditing(false);
        setStep(null);
        router.refresh();
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [step, router, toast]
  );

  if (!editing)
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-semibold">{phone ? formatPhone(phone) : "No number yet"}</span>
        {phone && verified && (
          <span className="chip bg-leaf-50 text-leaf-700 ring-leaf-200">
            <BadgeCheck className="size-3.5" /> Verified
          </span>
        )}
        <button type="button" className="btn btn-sm btn-ghost ml-auto" onClick={() => setEditing(true)}>
          <Pencil className="size-4" /> {phone ? "Change" : "Add number"}
        </button>
      </div>
    );

  if (step)
    return (
      <div className="max-w-sm">
        <OtpStep
          phoneLabel={formatPhone(step.phone)}
          testCode={step.testCode}
          resendIn={step.resendIn}
          busy={busy}
          error={error}
          submitLabel="Confirm new number"
          onSubmit={confirm}
          onResend={send}
          onChangeNumber={() => setStep(null)}
        />
      </div>
    );

  return (
    <div className="max-w-sm space-y-3">
      <PhoneInput value={value} onChange={setValue} autoFocus />
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-chili-600">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary" disabled={busy || value.replace(/\D/g, "").length < 10} onClick={send}>
          {busy && <Loader2 className="size-4 animate-spin" />} Send OTP
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => (setEditing(false), setError(null))}>
          Cancel
        </button>
      </div>
      <p className="text-xs text-ink-soft">We&apos;ll text a code to the new number to confirm it.</p>
    </div>
  );
}

export function GoogleSection({ linked, clientId, canUnlink }: { linked: boolean; clientId: string | null; canUnlink: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const onCredential = useCallback(
    async (credential: string) => {
      try {
        const r = await api<{ email: string }>("/api/account/google", { body: { credential } });
        toast(`Google connected (${r.email}). Next time, log in with one tap.`);
        router.refresh();
      } catch (err) {
        toast((err as Error).message, { kind: "error" });
      }
    },
    [router, toast]
  );
  if (linked)
    return (
      <div className="flex flex-wrap items-center gap-3">
        <GoogleG className="size-5" />
        <span className="font-semibold">Google connected</span>
        <span className="text-sm text-ink-soft">You can log in with Google.</span>
        {canUnlink && (
          <button
            type="button"
            className="btn btn-sm btn-ghost ml-auto"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api("/api/account/google", { method: "DELETE" });
                toast("Google disconnected");
                router.refresh();
              } catch (err) {
                toast((err as Error).message, { kind: "error" });
              } finally {
                setBusy(false);
              }
            }}
          >
            <Unlink className="size-4" /> Disconnect
          </button>
        )}
      </div>
    );
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">Connect your Google account to log in with one tap, no OTP needed.</p>
      <div className="max-w-xs">
        <GoogleButton clientId={clientId} onCredential={onCredential} text="continue_with" />
      </div>
    </div>
  );
}

export function DeleteAccount() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open)
    return (
      <button type="button" className="btn btn-sm btn-danger" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" /> Delete my account
      </button>
    );
  return (
    <div className="max-w-md space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-4">
      <p className="text-sm text-rose-900">
        This removes your account, saved coupons and referral rewards. Past orders stay in our records (needed for accounts and tax) but are no longer linked to you.
        Type <b>DELETE</b> to confirm.
      </p>
      <input className="input bg-white" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="DELETE" />
      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-danger"
          disabled={busy || confirm.trim().toUpperCase() !== "DELETE"}
          onClick={async () => {
            setBusy(true);
            try {
              await api("/api/account/profile", { method: "DELETE", body: { confirm } });
              toast("Your account has been deleted");
              router.push("/");
              router.refresh();
            } catch (err) {
              toast((err as Error).message, { kind: "error" });
              setBusy(false);
            }
          }}
        >
          {busy && <Loader2 className="size-4 animate-spin" />} Delete forever
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
          Keep my account
        </button>
      </div>
    </div>
  );
}
