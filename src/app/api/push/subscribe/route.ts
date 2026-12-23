import { fail, ok, publicRoute, readJson } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getOrderByToken } from "@/lib/orders";

// Browsers hand out push addresses on these services only. Anything else is refused, so nobody can make
// our server send requests to an address of their choosing.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];

function isPushService(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch {
    return false;
  }
}

/** Saves this browser's push subscription so it gets notified about an order (and the customer's later orders). */
export const POST = publicRoute(async (req) => {
  const body = await readJson(req);
  const order = getOrderByToken(String(body.token ?? ""));
  if (!order) return fail("Order not found", 404);
  const sub = (body.subscription ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = String(sub.endpoint ?? "");
  const p256dh = String(sub.keys?.p256dh ?? "");
  const auth = String(sub.keys?.auth ?? "");
  if (!/^https:\/\/[^\s]{10,800}$/.test(endpoint) || !isPushService(endpoint) || !p256dh || p256dh.length > 200 || !auth || auth.length > 100)
    return fail("Invalid subscription");
  const count = (db().prepare("SELECT COUNT(*) AS n FROM push_subscriptions WHERE order_id = ?").get(order.id) as { n: number }).n;
  if (count >= 10) return fail("Too many devices for this order", 429);
  const user = await getCurrentUser();
  const userId = user && order.user_id === user.id ? user.id : null;
  db()
    .prepare(
      `INSERT INTO push_subscriptions (endpoint, p256dh, auth, order_id, user_id) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(endpoint, order_id) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, user_id = COALESCE(excluded.user_id, user_id)`
    )
    .run(endpoint, p256dh, auth, order.id, userId);
  return ok({ ok: true });
});
