import type { Metadata } from "next";
import { ManualOrderForm } from "@/components/admin/ManualOrderForm";
import { PageHeader } from "@/components/admin/ui";
import { listProducts } from "@/lib/catalog";
import { isInStock } from "@/lib/format";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: "New order" };

export default async function NewOrderPage() {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  await requireAdminPage();
  const products = listProducts().map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    unit: p.unit,
    image: p.image,
    stock: p.stock,
    category: p.category_name ?? "Other",
    available: isInStock(p),
  }));
  return (
    <>
      <PageHeader title="New order" subtitle="Take an order over the phone, on WhatsApp or at the counter." />
      <ManualOrderForm products={products} />
    </>
  );
}
