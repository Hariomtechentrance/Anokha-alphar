"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/ui/api-client";
import { useToast } from "@/components/ui/Toast";

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${
        checked ? "bg-leaf-600" : "bg-stone-300"
      }`}
    >
      <span className={`inline-block size-5 rounded-full bg-white shadow transition ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
    </button>
  );
}

export function ProductFlagToggle({
  id,
  field,
  value,
  label,
}: {
  id: number;
  field: "is_available" | "is_featured";
  value: boolean;
  label: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  return (
    <Toggle
      checked={v}
      label={label}
      disabled={busy}
      onChange={async (next) => {
        setV(next);
        setBusy(true);
        try {
          await api(`/api/admin/products/${id}`, { method: "PATCH", body: { [field]: next } });
          router.refresh();
        } catch (err) {
          setV(!next);
          toast((err as Error).message, { kind: "error" });
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

export function DeleteButton({
  url,
  name,
  what = "product",
  redirectTo,
  compact = true,
}: {
  url: string;
  name: string;
  what?: string;
  redirectTo?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={`btn btn-ghost ${compact ? "btn-sm px-2" : ""} text-chili-600 hover:bg-rose-50 hover:text-chili-600`}
      disabled={busy}
      title={`Delete ${what}`}
      onClick={async () => {
        if (!confirm(`Delete ${what} “${name}”? This can't be undone.`)) return;
        setBusy(true);
        try {
          await api(url, { method: "DELETE" });
          toast(`${what[0].toUpperCase() + what.slice(1)} deleted`);
          if (redirectTo) router.push(redirectTo);
          router.refresh();
        } catch (err) {
          toast((err as Error).message, { kind: "error" });
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
      {!compact && `Delete ${what}`}
    </button>
  );
}
