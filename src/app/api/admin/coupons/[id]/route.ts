import { adminRoute, fail, ok, readJson } from "@/lib/api";
import { deleteCoupon, setCouponActive } from "@/lib/coupons";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = adminRoute<Ctx>(async (req, { params }) => {
  const body = await readJson(req);
  setCouponActive(Number((await params).id), !!body.is_active);
  return ok({ ok: true });
});

export const DELETE = adminRoute<Ctx>(async (_req, { params }) => {
  if (!deleteCoupon(Number((await params).id))) return fail("Coupon not found", 404);
  return ok({ ok: true });
});
