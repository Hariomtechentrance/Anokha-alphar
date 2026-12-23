import type { Metadata } from "next";
import { CategoryManager } from "@/components/admin/CategoryManager";
import { PageHeader } from "@/components/admin/ui";
import { listCategories } from "@/lib/catalog";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  await requireAdminPage();
  return (
    <>
      <PageHeader title="Categories" subtitle="Group your menu. Lower sort order shows first in the store." />
      <CategoryManager categories={listCategories()} />
    </>
  );
}
