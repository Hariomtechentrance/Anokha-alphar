import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { createCoupon, validateCouponInput } from "@/lib/coupons";

export const POST = adminRoute(async (req) => {
  const { data, error } = validateCouponInput(await readJson(req));
  if (!data) return fail(error!);
  return ok({ id: Number(createCoupon(data)) });
});
