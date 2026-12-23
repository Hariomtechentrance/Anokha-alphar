"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/ui/api-client";

export function TrackForm() {
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="mt-7 space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          const { token } = await api<{ token: string }>("/api/orders/track", { body: { orderNumber, phone } });
          router.push(`/order/${token}`);
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <label className="block">
        <span className="label">Order number</span>
        <input className="input font-mono uppercase" required value={orderNumber} onChange={(e) => setOrderNumber(e.target.value.toUpperCase())} placeholder="AA241213-1234" />
      </label>
      <label className="block">
        <span className="label">Mobile number</span>
        <input className="input" required inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" />
      </label>
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-chili-600">{error}</p>}
      <button className="btn btn-primary btn-lg w-full" disabled={busy}>
        {busy && <Loader2 className="size-5 animate-spin" />} Track order
      </button>
    </form>
  );
}
