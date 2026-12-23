import { adminRoute, ok } from "@/lib/api";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/format";

/** Finds a returning customer's last-used details by phone, to speed up phone orders. */
export const GET = adminRoute(async (req) => {
  const phone = normalizePhone(new URL(req.url).searchParams.get("phone") ?? "");
  if (phone.length !== 10) return ok({ customer: null });
  const last = db()
    .prepare(
      `SELECT customer_name AS name, customer_email AS email, address_line, landmark, city, pincode,
              (SELECT COUNT(*) FROM orders WHERE customer_phone = ?) AS orders
       FROM orders WHERE customer_phone = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(phone, phone);
  if (last) return ok({ customer: last });
  const user = db().prepare("SELECT name, email FROM users WHERE phone = ? LIMIT 1").get(phone);
  return ok({ customer: user ? { ...(user as object), orders: 0 } : null });
});
