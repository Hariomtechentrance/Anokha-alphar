"use client";

import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useState } from "react";

type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; message: string; kind: ToastKind; action?: { label: string; href: string }; group?: string };
type ToastFn = (
  message: string,
  /** `group`: a new toast replaces any toast already showing from the same group (e.g. order updates). */
  opts?: { kind?: ToastKind; action?: { label: string; href: string }; duration?: number; group?: string }
) => void;

const ToastContext = createContext<ToastFn>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

let nextId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback<ToastFn>(
    (message, opts) => {
      const id = nextId++;
      const group = opts?.group;
      setToasts((t) => [
        ...t.filter((x) => !group || x.group !== group).slice(-2),
        { id, message, kind: opts?.kind ?? "success", action: opts?.action, group },
      ]);
      setTimeout(() => dismiss(id), opts?.duration ?? (opts?.kind === "error" ? 5000 : 3000));
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="no-print pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6"
      >
        {toasts.map((t) => {
          const Icon = t.kind === "error" ? XCircle : t.kind === "info" ? Info : CheckCircle2;
          return (
            <div
              key={t.id}
              className="pointer-events-auto flex w-full max-w-sm animate-fade-up items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-cream shadow-lift"
              role="status"
            >
              <Icon
                className={`size-5 shrink-0 ${t.kind === "error" ? "text-rose-300" : t.kind === "info" ? "text-sky-300" : "text-emerald-300"}`}
              />
              <span className="flex-1">{t.message}</span>
              {t.action && (
                <Link href={t.action.href} className="font-semibold text-brand-300 hover:text-brand-200" onClick={() => dismiss(t.id)}>
                  {t.action.label}
                </Link>
              )}
              <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-cream/60 hover:text-cream">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
