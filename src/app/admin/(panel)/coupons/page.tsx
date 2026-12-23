import type { Metadata } from "next";
import { CouponManager } from "@/components/admin/CouponManager";
import { PageHeader } from "@/components/admin/ui";
import { listCoupons } from "@/lib/coupons";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: "Coupons" };

export default async function CouponsPage() {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  await requireAdminPage();
  return (
    <>
      <PageHeader title="Coupons" subtitle="Discount codes customers can apply in their cart." />
      <CouponManager coupons={listCoupons()} />
    </>
  );
}
