"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { timeAgo } from "@/lib/format";
import { chime } from "./push-client";

type Item = { id: number; title: string; body: string; created_at: string; read: boolean; order_number: string; url: string };

/** Header bell for logged-in customers: their order updates, checked every 20 seconds. */
export function NotificationBell() {
  const toast = useToast();
  const pathname = usePathname();
  const [items, setItems] = useState<Item[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  // On phones the panel is pinned to the screen edges just below the bell, so it never runs off-screen
  const [top, setTop] = useState(72);
  const newest = useRef<number | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { unread: number; items: Item[] };
      const top = data.items[0];
      // Something new since the last check (and we're not already looking at that order): pop a toast
      if (newest.current !== null && top && top.id > newest.current && !top.read && !pathname.startsWith(top.url)) {
        toast(`${top.title}. ${top.body}`, { action: { label: "Track", href: top.url }, duration: 9000, group: "order-update" });
        chime();
      }
      if (top) newest.current = Math.max(newest.current ?? 0, top.id);
      else if (newest.current === null) newest.current = 0;
      setItems(data.items);
      setUnread(data.unread);
    } catch {
      /* offline */
    }
  }, [pathname, toast]);

  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 20_000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function toggle() {
    const next = !open;
    if (next && box.current) setTop(Math.round(box.current.getBoundingClientRect().bottom) + 8);
    setOpen(next);
    if (next && unread > 0) {
      setUnread(0);
      fetch("/api/notifications", { method: "POST" }).catch(() => {});
    }
  }

  return (
    <div ref={box} className="relative">
      <button
        onClick={toggle}
        className="btn btn-ghost relative px-3"
        aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
        aria-expanded={open}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1.5 grid min-w-4.5 animate-pop place-items-center rounded-full bg-chili-600 px-1 text-[10px] leading-4.5 font-bold text-white ring-2 ring-cream">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          style={{ "--bell-top": `${top}px` } as React.CSSProperties}
          className="fixed inset-x-3 top-(--bell-top) z-50 animate-fade-up overflow-hidden rounded-2xl border border-line bg-white shadow-lift sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[22rem]"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="font-semibold">Order updates</span>
            <Link href="/account" className="text-xs font-semibold text-brand-700 hover:underline">
              My orders
            </Link>
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-ink-soft">No updates yet. Place an order and we&apos;ll keep you posted here.</p>
          ) : (
            <ul className="max-h-[min(24rem,calc(100dvh-10rem))] divide-y divide-line/70 overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <Link href={n.url} className={`flex gap-3 px-4 py-3 transition hover:bg-brand-50 ${n.read ? "" : "bg-brand-50/60"}`}>
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? "bg-line" : "bg-chili-600"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{n.title}</span>
                        <span className="shrink-0 text-[11px] text-ink-soft">{timeAgo(n.created_at)}</span>
                      </span>
                      <span className="line-clamp-2 text-xs text-ink-soft">{n.body}</span>
                      <span className="mt-0.5 block text-[11px] font-semibold text-brand-700">{n.order_number}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
