"use client";

import {
  ExternalLink,
  LayoutDashboard,
  Menu,
  Package,
  PlusCircle,
  ReceiptText,
  Settings,
  Shapes,
  TicketPercent,
  Undo2,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/components/ui/api-client";
import { LogoMark } from "@/components/ui/bits";
import { LogoutButton } from "@/components/ui/LogoutButton";
import { useToast } from "@/components/ui/Toast";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: ReceiptText, badge: "orders" as const },
  { href: "/admin/refunds", label: "Refunds", icon: Undo2, badge: "refunds" as const },
  { href: "/admin/orders/new", label: "New order", icon: PlusCircle },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: Shapes },
  { href: "/admin/coupons", label: "Coupons", icon: TicketPercent },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.18].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = i ? 1046 : 784;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.17);
    });
  } catch {
    /* audio not available */
  }
}

export function AdminShell({
  children,
  storeName,
  adminName,
  initialPending,
  initialLatestId,
  initialRefunds = 0,
}: {
  children: React.ReactNode;
  storeName: string;
  adminName: string;
  initialPending: number;
  initialLatestId: number;
  initialRefunds?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(initialPending);
  const [refunds, setRefunds] = useState(initialRefunds);
  const lastRefunds = useRef(initialRefunds);
  const latest = useRef(initialLatestId);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => setPending(initialPending), [initialPending]);
  useEffect(() => {
    setRefunds(initialRefunds);
    lastRefunds.current = initialRefunds;
  }, [initialRefunds]);

  // Poll for new orders so the kitchen notices them without refreshing
  useEffect(() => {
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await api<{ pending: number; latestId: number; refunds: number }>("/api/admin/poll");
        setPending(r.pending);
        setRefunds(r.refunds);
        if (r.refunds > lastRefunds.current) {
          toast("New refund request", { kind: "info", action: { label: "View", href: "/admin/refunds" } });
        }
        lastRefunds.current = r.refunds;
        if (r.latestId > latest.current) {
          latest.current = r.latestId;
          beep();
          toast("New order received!", { kind: "info", action: { label: "View", href: "/admin/orders?status=pending" } });
          router.refresh();
        }
      } catch {
        /* offline or logged out */
      }
    }, 20000);
    return () => clearInterval(id);
  }, [router, toast]);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || (pathname.startsWith(href + "/") && !(href === "/admin/orders" && pathname === "/admin/orders/new"));

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Admin">
      {NAV.map((n) => {
        const active = isActive(n.href, n.exact);
        const Icon = n.icon;
        return (
          <Link
            key={n.href}
            href={n.href}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active ? "bg-ink text-cream shadow-md" : "text-ink-soft hover:bg-brand-50 hover:text-ink"
            }`}
          >
            <Icon className="size-[18px]" />
            <span className="flex-1">{n.label}</span>
            {n.badge && (n.badge === "orders" ? pending : refunds) > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  n.badge === "refunds" ? "bg-amber-500 text-white" : active ? "bg-brand-500 text-white" : "bg-brand-700 text-white"
                }`}
              >
                {n.badge === "orders" ? pending : refunds}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="space-y-2 border-t border-line p-4">
      <Link href="/" target="_blank" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink-soft hover:bg-brand-50 hover:text-ink">
        <ExternalLink className="size-4" /> View store
      </Link>
      <div className="flex items-center gap-3 px-3 pt-1">
        <div className="grid size-9 place-items-center rounded-full bg-brand-700 text-sm font-bold text-white">{adminName.charAt(0)}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{adminName}</div>
          <div className="text-xs text-ink-soft">Administrator</div>
        </div>
      </div>
      <LogoutButton className="btn btn-outline btn-sm w-full" redirectTo="/admin/login" />
    </div>
  );

  const brand = (
    <Link href="/admin" className="flex items-center gap-2.5 px-6 py-5">
      <LogoMark className="size-10" />
      <div className="min-w-0 leading-tight">
        <div className="truncate font-display text-lg font-semibold text-maroon">{storeName}</div>
        <div className="text-[11px] font-semibold tracking-widest text-gold-dark uppercase">Admin panel</div>
      </div>
    </Link>
  );

  return (
    <div className="min-h-dvh bg-[#faf5ec]">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white lg:flex">
        {brand}
        {nav}
        {footer}
      </aside>

      {/* Mobile top bar + drawer */}
      <div className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur lg:hidden">
        <Link href="/admin" className="flex items-center gap-2 font-display font-semibold">
          <LogoMark className="size-8" /> Admin
        </Link>
        <button className="btn btn-ghost relative px-2" onClick={() => setOpen(true)} aria-label="Open navigation">
          <Menu className="size-6" />
          {pending > 0 && <span className="absolute top-1 right-1 size-2.5 rounded-full bg-brand-600 ring-2 ring-white" />}
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 animate-fade-up flex-col bg-white shadow-lift">
            <button className="absolute top-5 right-4 text-ink-soft" onClick={() => setOpen(false)} aria-label="Close navigation">
              <X className="size-5" />
            </button>
            {brand}
            {nav}
            {footer}
          </aside>
        </div>
      )}

      <main className="lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
