"use client";

// Browser side of push notifications.

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** iPhone/iPad Safari only allows notifications once the site is added to the Home Screen. */
export function needsHomeScreenOnIos() {
  if (typeof window === "undefined") return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
  return ios && !standalone;
}

export async function getRegistration() {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  return reg;
}

function keyToBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function saveSubscription(sub: PushSubscription, token: string) {
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, subscription: sub.toJSON() }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Could not turn on notifications");
}

/** Asks for permission (must be called from a tap/click) and links this device to the order. */
export async function enablePush(vapidKey: string, token: string) {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission;
  const reg = await getRegistration();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(vapidKey) }));
  await saveSubscription(sub, token);
  return "granted" as const;
}

/** If this device already allowed notifications (e.g. on an earlier order), quietly follow this order too. */
export async function resumePush(token: string) {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const reg = await getRegistration();
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return false;
  await saveSubscription(sub, token);
  return true;
}

/** A short two-note chime for in-page updates. Silently does nothing if the browser blocks audio. */
export function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.16;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
    setTimeout(() => ctx.close(), 800);
  } catch {
    /* audio not available */
  }
}
