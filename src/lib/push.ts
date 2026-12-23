import "server-only";
import webpush from "web-push";
import { db } from "./db";
import { siteUrl } from "./site";

// Browser push notifications (Chrome, Edge, Firefox, Android, and iPhone when the site is added to the home screen).
// Keys come from VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY, or are generated once and kept in the database.

let configuredFor: string | null = null;

function vapidKeys() {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (pub && priv) return { publicKey: pub, privateKey: priv };
  const get = (k: string) => (db().prepare("SELECT value FROM settings WHERE key = ?").get(k) as { value: string } | undefined)?.value;
  let publicKey = get("vapid_public");
  let privateKey = get("vapid_private");
  if (!publicKey || !privateKey) {
    const keys = webpush.generateVAPIDKeys();
    const ins = db().prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
    db().transaction(() => {
      ins.run("vapid_public", keys.publicKey);
      ins.run("vapid_private", keys.privateKey);
    })();
    publicKey = get("vapid_public")!;
    privateKey = get("vapid_private")!;
  }
  return { publicKey, privateKey };
}

export function vapidPublicKey() {
  return vapidKeys().publicKey;
}

function configure() {
  const { publicKey, privateKey } = vapidKeys();
  if (configuredFor === publicKey) return;
  const email = (db().prepare("SELECT value FROM settings WHERE key = 'email'").get() as { value: string } | undefined)?.value;
  const site = siteUrl();
  const subject = site.startsWith("https://") ? site : `mailto:${email && email.includes("@") ? email : "orders@example.com"}`;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  configuredFor = publicKey;
}

export type PushPayload = { title: string; body: string; url: string; tag: string };

/** Sends to every device following this order, plus the customer's other devices. Never throws. */
export async function sendOrderPush(orderId: number, userId: number | null, payload: PushPayload) {
  try {
    const subs = db()
      .prepare(
        `SELECT endpoint, MAX(p256dh) AS p256dh, MAX(auth) AS auth FROM push_subscriptions
         WHERE order_id = ? OR (? IS NOT NULL AND user_id = ?) GROUP BY endpoint`
      )
      .all(orderId, userId, userId) as { endpoint: string; p256dh: string; auth: string }[];
    if (!subs.length) return 0;
    configure();
    const body = JSON.stringify(payload);
    let sent = 0;
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
            TTL: 60 * 60 * 6,
            urgency: "high",
            timeout: 10_000,
          });
          sent++;
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          // The browser unsubscribed or the subscription expired: forget it
          if (code === 404 || code === 410) db().prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").run(s.endpoint);
          else console.error("[push] send failed", code ?? (err as Error).message);
        }
      })
    );
    return sent;
  } catch (err) {
    console.error("[push]", (err as Error).message);
    return 0;
  }
}
