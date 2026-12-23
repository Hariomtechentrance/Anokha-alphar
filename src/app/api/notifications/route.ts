import { fail, ok, publicRoute } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { markUserNotificationsRead, userNotifications } from "@/lib/notify";

export const dynamic = "force-dynamic";

/** The logged-in customer's order updates (for the bell in the header). */
export const GET = publicRoute(async () => {
  const user = await getCurrentUser();
  if (!user) return fail("Please log in", 401);
  const { items, unread } = userNotifications(user.id);
  return ok(
    {
      unread,
      items: items.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        created_at: n.created_at,
        read: !!n.read_at,
        order_number: n.order_number,
        url: `/order/${n.access_token}`,
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
});

/** Marks everything as read (when the bell is opened). */
export const POST = publicRoute(async () => {
  const user = await getCurrentUser();
  if (!user) return fail("Please log in", 401);
  markUserNotificationsRead(user.id);
  return ok({ ok: true });
});
