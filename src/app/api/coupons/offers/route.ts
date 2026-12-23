import { ok, publicRoute } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { publicOffers, walletFor } from "@/lib/coupons";

export const dynamic = "force-dynamic";

/** Coupons to suggest in the cart: the customer's own coupons when logged in, else the store's offers. */
export const GET = publicRoute(async () => {
  const user = await getCurrentUser();
  const coupons = user && user.role === "customer" ? walletFor(user.id, user.phone).available : publicOffers();
  return ok({ coupons: coupons.slice(0, 8) }, { headers: { "Cache-Control": "no-store" } });
});
