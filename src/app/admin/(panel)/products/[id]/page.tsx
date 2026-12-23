import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { DeleteButton } from "@/components/admin/ProductRowControls";
import { PageHeader } from "@/components/admin/ui";
import { getProductById, listCategories } from "@/lib/catalog";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  await requireAdminPage();
  const product = getProductById(Number((await params).id));
  if (!product) notFound();
  return (
    <>
      <Link href="/admin/products" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> Products
      </Link>
      <PageHeader
        title={`Edit: ${product.name}`}
        actions={
          <>
            <Link href={`/product/${product.slug}`} target="_blank" className="btn btn-outline">
              <ExternalLink className="size-4" /> View in store
            </Link>
            <DeleteButton url={`/api/admin/products/${product.id}`} name={product.name} redirectTo="/admin/products" compact={false} />
          </>
        }
      />
      <ProductForm product={product} categories={listCategories()} />
    </>
  );
}
