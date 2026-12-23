"use client";

import { FlaskConical, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Phone input with a fixed +91 prefix. */
export function PhoneInput({
  value,
  onChange,
  autoFocus,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex overflow-hidden rounded-2xl border border-line bg-white transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100">
      <span className="grid place-items-center border-r border-line bg-sand/60 px-3.5 text-sm font-semibold text-ink-soft">+91</span>
      <input
        className="min-w-0 flex-1 bg-transparent px-3.5 py-3 text-base tracking-wide outline-none"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="98765 43210"
        maxLength={14}
        required
        autoFocus={autoFocus}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d ]/g, ""))}
        aria-label="Mobile number"
      />
    </div>
  );
}

/** The 6-digit code box with a resend timer. Calls onComplete when 6 digits are in. */
export function OtpStep({
  phoneLabel,
  testCode,
  resendIn,
  busy,
  error,
  onSubmit,
  onResend,
  onChangeNumber,
  submitLabel,
}: {
  phoneLabel: string;
  testCode?: string | null;
  resendIn: number;
  busy: boolean;
  error: string | null;
  onSubmit: (code: string) => void;
  onResend: () => void;
  onChangeNumber?: () => void;
  submitLabel: string;
}) {
  const [code, setCode] = useState("");
  const [left, setLeft] = useState(resendIn);
  const input = useRef<HTMLInputElement>(null);
  const submitted = useRef("");

  useEffect(() => {
    setLeft(resendIn);
    setCode("");
    submitted.current = "";
    input.current?.focus();
  }, [resendIn, testCode]);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  // Submit automatically once all 6 digits are typed (or pasted / auto-filled from the SMS)
  useEffect(() => {
    if (code.length === 6 && !busy && submitted.current !== code) {
      submitted.current = code;
      onSubmit(code);
    }
  }, [code, busy, onSubmit]);

  return (
    <div className="space-y-4">
      <p className="text-center text-sm text-ink-soft">
        Enter the 6-digit code sent to <span className="font-semibold text-ink">{phoneLabel}</span>
        {onChangeNumber && (
          <>
            {" "}
            <button type="button" onClick={onChangeNumber} className="font-semibold text-brand-700 hover:underline">
              Change
            </button>
          </>
        )}
      </p>
      {testCode && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <FlaskConical className="size-5 shrink-0" />
          <span className="flex-1">
            Test mode (SMS isn&apos;t set up yet). Your code is <b className="font-mono tracking-widest">{testCode}</b>
          </span>
          <button type="button" className="font-semibold underline" onClick={() => setCode(testCode)}>
            Fill in
          </button>
        </div>
      )}
      <input
        ref={input}
        className="input py-3.5 text-center font-mono text-2xl font-semibold tracking-[0.6em]"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        placeholder="••••••"
        aria-label="6-digit code"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
      />
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-chili-600">{error}</p>}
      <button type="button" className="btn btn-primary btn-lg w-full" disabled={busy || code.length !== 6} onClick={() => onSubmit(code)}>
        {busy && <Loader2 className="size-5 animate-spin" />} {submitLabel}
      </button>
      <p className="text-center text-sm text-ink-soft">
        Didn&apos;t get it?{" "}
        {left > 0 ? (
          <span>Resend in {left}s</span>
        ) : (
          <button type="button" onClick={onResend} className="font-semibold text-brand-700 hover:underline">
            Resend code
          </button>
        )}
      </p>
    </div>
  );
}

export const formatPhone = (p: string) => {
  const d = p.replace(/\D/g, "").slice(-10);
  return `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
};
