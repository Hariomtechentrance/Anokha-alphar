"use client";

import { Gift, LayoutGrid, ReceiptText, TicketPercent, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const TABS = [
  { href: "/account", label: "Overview", icon: LayoutGrid, exact: true },
  { href: "/account/orders", label: "Orders", icon: ReceiptText },
  { href: "/account/coupons", label: "Coupons", icon: TicketPercent, count: "coupons" as const },
  { href: "/account/refer", label: "Refer & earn", icon: Gift },
  { href: "/account/profile", label: "Profile", icon: UserRound },
];

export function AccountTabs({ coupons, showRefer }: { coupons: number; showRefer: boolean }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);

  // On phones the tabs scroll sideways: bring the current one into view without moving the page.
  useEffect(() => {
    const el = nav.current;
    const tab = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !tab) return;
    const left = tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [pathname]);

  return (
    <nav ref={nav} aria-label="My account" className="relative -mx-4 mt-8 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 rounded-2xl border border-line/80 bg-white p-1.5 shadow-soft sm:min-w-0">
        {TABS.filter((t) => showRefer || t.href !== "/account/refer").map((t) => {
          const active = t.exact ? pathname === t.href : pathname.startsWith(t.href);
          const Icon = t.icon;
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition ${
                  active ? "bg-maroon text-cream shadow-sm" : "text-ink-soft hover:bg-brand-50 hover:text-ink"
                }`}
              >
                <Icon className="size-4" />
                {t.label}
                {t.count && coupons > 0 && (
                  <span className={`rounded-full px-1.5 text-[11px] leading-5 font-bold ${active ? "bg-gold text-maroon-deep" : "bg-brand-100 text-brand-800"}`}>
                    {coupons}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
