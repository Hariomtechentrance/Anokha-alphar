import { customerRoute, fail, ok, readJson } from "@/lib/api";
import { saveToWallet } from "@/lib/coupons";

/** "Add a coupon" in My coupons. */
export const POST = customerRoute(async (req, _ctx, user) => {
  const code = String((await readJson(req)).code ?? "").trim();
  if (!code) return fail("Enter a coupon code");
  const res = saveToWallet(user.id, user.phone, code);
  if (!res.coupon) return fail(res.error!);
  return ok({ coupon: res.coupon });
});
