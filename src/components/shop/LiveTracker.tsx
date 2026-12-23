"use client";

import {
  Bell,
  BellRing,
  Bike,
  ChefHat,
  CircleCheckBig,
  ClipboardCheck,
  Home,
  Loader2,
  Phone,
  Receipt,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime, timeAgo } from "@/lib/format";
import { clockTime } from "@/lib/order-copy";
import type { LiveOrder } from "@/lib/tracking";
import { chime, enablePush, needsHomeScreenOnIos, pushSupported, resumePush } from "./push-client";

type PushState = "checking" | "off" | "busy" | "on" | "denied" | "unsupported" | "ios";
type Ctx = { d: LiveOrder; now: number; push: PushState; turnOnPush: () => void };

const LiveCtx = createContext<Ctx | null>(null);
export const useLive = () => useContext(LiveCtx)!;

const POLL_MS = 8000;
const FINAL = new Set(["delivered", "cancelled"]);
const STEP_ICON = { pending: Receipt, confirmed: ClipboardCheck, preparing: ChefHat, out_for_delivery: Bike, delivered: CircleCheckBig };

/** Keeps the order up to date (polls every few seconds, and instantly when a push arrives) and shares it with the cards below. */
export function LiveOrderProvider({
  token,
  initial,
  vapidKey,
  children,
}: {
  token: string;
  initial: LiveOrder;
  vapidKey: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState(initial);
  // Start from the server's clock so the first render matches the HTML, then switch to the device clock
  const [now, setNow] = useState(() => Date.parse(initial.server_time));
  const [push, setPush] = useState<PushState>("checking");
  const lastStatus = useRef(initial.status);
  const lastUpdate = useRef(initial.updates[0]?.id ?? 0);
  const pushOn = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${token}/live`, { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as LiveOrder;
      setD(next);
      setNow(Date.now());
      const top = next.updates[0];
      const newRefundNews = !!top && top.id > lastUpdate.current && top.kind.startsWith("refund");
      if (top) lastUpdate.current = Math.max(lastUpdate.current, top.id);
      if (newRefundNews && next.status === lastStatus.current) {
        toast(`${top.title}. ${top.body}`, { kind: top.kind === "refund_rejected" ? "info" : "success", duration: 9000, group: "order-update" });
        chime();
        router.refresh();
      }
      if (next.status !== lastStatus.current) {
        lastStatus.current = next.status;
        toast(`${next.title}. ${next.body}`, { kind: next.status === "cancelled" ? "error" : "success", duration: 9000, group: "order-update" });
        chime();
        navigator.vibrate?.([120, 60, 120]);
        // Tab in the background and no push subscription: show a system notification ourselves
        if (document.hidden && !pushOn.current && "Notification" in window && Notification.permission === "granted") {
          navigator.serviceWorker
            ?.getRegistration()
            .then((reg) => reg?.showNotification(next.title, { body: next.body, icon: "/brand/icon-192.png", tag: `order-${next.order_number}` }))
            .catch(() => {});
        }
        router.refresh(); // payment status, items etc. on the rest of the page
      }
    } catch {
      /* offline: try again next tick */
    }
  }, [token, toast, router]);

  // Poll while the order is in progress and the tab is visible
  useEffect(() => {
    // Finished orders only keep checking while a refund is in progress (and less often)
    const refundOpen = d.refund?.status === "requested" || d.refund?.status === "approved";
    if (FINAL.has(d.status) && !refundOpen) return;
    const every = FINAL.has(d.status) ? POLL_MS * 3 : POLL_MS;
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), every);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [d.status, d.refund?.status, refresh]);

  // The service worker tells us the moment a push arrives
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMsg = (e: MessageEvent) => e.data?.type === "order-update" && refresh();
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, [refresh]);

  // Countdown clock
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  // Notification permission state (and quietly follow this order if already allowed)
  useEffect(() => {
    if (!pushSupported()) {
      setPush(needsHomeScreenOnIos() ? "ios" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") return setPush("denied");
    if (Notification.permission === "granted") {
      resumePush(token)
        .then((ok) => {
          pushOn.current = ok;
          setPush(ok ? "on" : "off");
        })
        .catch(() => setPush("off"));
      return;
    }
    setPush("off");
  }, [token]);

  const turnOnPush = useCallback(async () => {
    setPush("busy");
    try {
      const result = await enablePush(vapidKey, token);
      if (result === "granted") {
        pushOn.current = true;
        setPush("on");
        toast("Notifications are on. We'll tell you when your food is being prepared and when it's handed over.", { duration: 6000, group: "push" });
      } else setPush(result === "denied" ? "denied" : "off");
    } catch (e) {
      setPush("off");
      console.warn("Push subscribe failed", e);
      toast("Couldn't turn on notifications in this browser. Don't worry, this page keeps updating by itself.", { kind: "error", duration: 7000, group: "push" });
    }
  }, [vapidKey, token, toast]);

  return <LiveCtx.Provider value={{ d, now, push, turnOnPush }}>{children}</LiveCtx.Provider>;
}

function progress(d: LiveOrder, now: number) {
  switch (d.status) {
    case "pending":
      return 0.04;
    case "confirmed":
      return 0.12;
    case "preparing":
      return 0.24;
    case "out_for_delivery": {
      if (d.fulfillment === "pickup") return 1;
      const start = d.steps.find((s) => s.key === "out_for_delivery")?.at;
      if (!start || !d.eta_at) return 0.6;
      const f = (now - Date.parse(start)) / Math.max(60_000, Date.parse(d.eta_at) - Date.parse(start));
      return 0.34 + 0.6 * Math.min(1, Math.max(0, f));
    }
    case "delivered":
      return 1;
    default:
      return 0;
  }
}

/** The big status card at the top: headline, arrival time, kitchen → home route, delivery partner, notifications. */
export function LiveHero() {
  const { d, now, push, turnOnPush } = useLive();
  const final = FINAL.has(d.status);
  const cancelled = d.status === "cancelled";
  const pickup = d.fulfillment === "pickup";
  const pct = progress(d, now) * 100;
  const etaMs = d.eta_at ? Date.parse(d.eta_at) : null;
  const minsLeft = etaMs ? Math.round((etaMs - now) / 60_000) : null;
  const riding = d.status === "out_for_delivery" && !pickup;
  const cooking = d.status === "confirmed" || d.status === "preparing";
  const initials = (d.rider_name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <section className={`relative overflow-hidden rounded-[2rem] text-cream shadow-lift ${cancelled ? "bg-[#4a1518]" : "bg-maroon-deep"}`}>
      <div className="bg-motif absolute inset-0 opacity-[0.06]" aria-hidden />
      <div className="relative p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold tracking-[0.14em] text-gold uppercase">
              {!final && (
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-emerald-400" />
                </span>
              )}
              <span className="whitespace-nowrap">Order {d.order_number}</span>
              {!final && <span className="font-semibold tracking-normal text-cream/60 normal-case">· live</span>}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl" aria-live="polite">
              {d.title}
            </h2>
            <p className="mt-2 max-w-xl text-cream/75">{d.body}</p>
          </div>
          {etaMs && !final && minsLeft !== null && (
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-gold/30 backdrop-blur sm:block sm:shrink-0 sm:text-center">
              <div className="text-[11px] font-bold tracking-widest text-gold-light uppercase">{pickup ? "Ready by" : "Arriving by"}</div>
              <div className="font-display text-3xl font-semibold whitespace-nowrap" suppressHydrationWarning>
                {clockTime(d.eta_at!)}
              </div>
              <div className="text-right text-xs text-cream/70 sm:text-center" suppressHydrationWarning>
                {minsLeft > 1 ? `in about ${minsLeft} min` : minsLeft >= -5 ? "any minute now" : "running a little late, sorry!"}
              </div>
            </div>
          )}
        </div>

        {cancelled ? (
          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-white/10 p-4">
            <XCircle className="size-6 shrink-0 text-rose-300" />
            <p className="text-sm text-cream/85">
              {d.store.phone ? `Questions about this? Call us on ${d.store.phone}.` : "Questions about this? Please get in touch."}
            </p>
          </div>
        ) : (
          <div className="mt-8" aria-hidden>
            <div className="relative h-14">
              <div className="absolute top-1/2 right-6 left-6 h-1.5 -translate-y-1/2 rounded-full bg-white/10" />
              {/* filled part ends exactly under the moving marker */}
              <div
                className="absolute top-1/2 left-6 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-r from-gold-dark via-gold to-gold-light transition-[width] duration-1000 ease-out"
                style={{ width: d.status === "delivered" || (pickup && d.status === "out_for_delivery") ? "calc(100% - 3rem)" : `calc(2.75rem + (100% - 8.5rem) * ${pct / 100})` }}
              />
              {/* kitchen */}
              <div className="absolute top-1/2 left-0 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-cream ring-4 ring-gold/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/icon.svg" alt="" className="size-9" />
                {cooking && (
                  <span className="absolute -top-4 left-1/2 flex -translate-x-1/2 gap-1">
                    {[0, 0.4, 0.8].map((delay) => (
                      <span key={delay} className="h-3 w-1 animate-steam rounded-full bg-cream/70" style={{ animationDelay: `${delay}s` }} />
                    ))}
                  </span>
                )}
              </div>
              {/* you */}
              <div
                className={`absolute top-1/2 right-0 grid size-12 -translate-y-1/2 place-items-center rounded-full ring-4 ring-gold/40 ${
                  d.status === "delivered" ? "bg-emerald-500 text-white" : "bg-cream text-maroon"
                }`}
              >
                {d.status === "delivered" ? <CircleCheckBig className="size-6" /> : pickup ? <ShoppingBag className="size-6" /> : <Home className="size-6" />}
              </div>
              {/* moving marker */}
              {d.status !== "delivered" && !(pickup && d.status === "out_for_delivery") && (
                <div
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-1000 ease-out"
                  style={{ left: `calc(4.25rem + (100% - 8.5rem) * ${pct / 100})` }}
                >
                  <div
                    className={`grid size-11 place-items-center rounded-full bg-gold text-maroon-deep shadow-lg shadow-black/30 ring-4 ring-maroon-deep ${riding ? "animate-ride" : ""}`}
                  >
                    {riding ? <Bike className="size-6" /> : <ChefHat className="size-5" />}
                  </div>
                </div>
              )}
            </div>
            <div className="mt-2 flex justify-between text-xs text-cream/60">
              <span>Our kitchen</span>
              <span>{pickup ? "Pickup counter" : "Your door"}</span>
            </div>
          </div>
        )}
      </div>

      {riding && (
        <div className="relative flex items-center gap-4 border-t border-white/10 bg-white/5 px-6 py-4 sm:px-8">
          <div className="grid size-12 shrink-0 place-items-center rounded-full bg-gold font-bold text-maroon-deep">
            {initials || <Bike className="size-6" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{d.rider_name || "Our delivery partner"}</div>
            <div className="text-sm text-cream/70">Your delivery partner · on the way</div>
          </div>
          {d.rider_phone && (
            <a href={`tel:${d.rider_phone.replace(/\s/g, "")}`} className="btn bg-cream font-bold text-maroon-deep hover:bg-white">
              <Phone className="size-4" /> Call
            </a>
          )}
        </div>
      )}

      {!final && push !== "checking" && (
        <div className="relative flex flex-wrap items-center gap-3 border-t border-white/10 bg-black/20 px-6 py-4 text-sm sm:px-8">
          {push === "on" ? (
            <>
              <BellRing className="size-5 shrink-0 text-gold" />
              <p className="flex-1 text-cream/80">Notifications are on. We&apos;ll let you know at every step, even if you close this page.</p>
            </>
          ) : (
            <>
              <Bell className="size-5 shrink-0 text-gold" />
              <p className="min-w-[14rem] flex-1 text-cream/80">
                {push === "off" || push === "busy"
                  ? "Get a notification when your food is being prepared and when it's handed over to the delivery partner."
                  : push === "denied"
                    ? "Notifications are blocked for this site in your browser settings. This page still updates by itself."
                    : push === "ios"
                      ? "On iPhone, tap Share → Add to Home Screen and open the site from there to get notifications. This page updates by itself."
                      : "This browser can't show notifications, but this page updates by itself. Keep it open."}
              </p>
              {(push === "off" || push === "busy") && (
                <button onClick={turnOnPush} disabled={push === "busy"} className="btn btn-sm bg-gold font-bold text-maroon-deep hover:bg-gold-light">
                  {push === "busy" ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Turning on…
                    </>
                  ) : (
                    <>
                      <Bell className="size-4" /> Turn on notifications
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** Step-by-step timeline plus the list of updates we've sent. */
export function LiveTimeline() {
  const { d } = useLive();
  const cancelled = d.status === "cancelled";
  const current = d.steps.findIndex((s) => s.key === d.status);
  return (
    <section className="card p-6 sm:p-8">
      <h2 className="font-display text-xl font-semibold">Order timeline</h2>
      <ol className="mt-6">
        {d.steps.map((s, i) => {
          const done = cancelled ? !!s.at : i <= current;
          const isCurrent = !cancelled && i === current && d.status !== "delivered";
          const Icon = STEP_ICON[s.key];
          return (
            <li key={s.key} className="relative flex gap-4 pb-7 last:pb-0">
              {i < d.steps.length - 1 && (
                <span
                  className={`absolute top-10 left-5 h-[calc(100%-2.5rem)] w-0.5 -translate-x-1/2 transition-colors duration-700 ${
                    !cancelled && i < current ? "bg-leaf-500" : "bg-line"
                  }`}
                  aria-hidden
                />
              )}
              <span
                className={`relative grid size-10 shrink-0 place-items-center rounded-full transition-colors duration-700 ${
                  done ? "bg-leaf-600 text-white" : "bg-sand text-ink-soft"
                } ${isCurrent ? "ring-4 ring-leaf-100" : ""}`}
              >
                <Icon className="size-5" />
                {isCurrent && <span className="absolute inset-0 animate-ping rounded-full bg-leaf-500/30" />}
              </span>
              <div className="pt-1.5">
                <div className={`font-semibold ${done ? "" : "text-ink-soft"}`}>{s.label}</div>
                <div className="text-xs text-ink-soft">
                  {s.at && done ? formatDateTime(s.at) : isCurrent || (!done && i === current + 1) ? s.hint : ""}
                </div>
              </div>
            </li>
          );
        })}
        {cancelled && (
          <li className="relative mt-2 flex gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-chili-600 text-white">
              <XCircle className="size-5" />
            </span>
            <div className="pt-1.5">
              <div className="font-semibold text-chili-600">Cancelled</div>
              {d.cancelled_at && <div className="text-xs text-ink-soft">{formatDateTime(d.cancelled_at)}</div>}
            </div>
          </li>
        )}
      </ol>

      {d.updates.length > 0 && (
        <div className="mt-8 border-t border-line pt-6">
          <h3 className="flex items-center gap-2 font-semibold">
            <Bell className="size-4 text-brand-700" /> Updates
          </h3>
          <ul className="mt-4 space-y-4">
            {d.updates.map((u) => (
              <li key={u.id} className="flex gap-3">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-semibold">{u.title}</span>
                    <span className="text-xs text-ink-soft" suppressHydrationWarning>
                      {timeAgo(u.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-ink-soft">{u.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
