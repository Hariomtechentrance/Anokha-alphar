import { Package, Pencil, Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DeleteButton, ProductFlagToggle } from "@/components/admin/ProductRowControls";
import { PageHeader } from "@/components/admin/ui";
import { EmptyState, ProductImage } from "@/components/ui/bits";
import { listCategories, listProducts } from "@/lib/catalog";
import { inr } from "@/lib/format";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  await requireAdminPage();
  const { q, category } = await searchParams;
  const products = listProducts({ q: q?.trim() || undefined, category: category || undefined });
  const categories = listCategories();

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${products.length} product${products.length === 1 ? "" : "s"} · switch items on/off instantly when they sell out`}
        actions={
          <Link href="/admin/products/new" className="btn btn-primary">
            <Plus className="size-4" /> Add product
          </Link>
        }
      />

      <form className="mb-5 flex flex-col gap-3 sm:flex-row" action="/admin/products">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
          <input name="q" defaultValue={q} className="input pl-9" placeholder="Search products…" aria-label="Search products" />
        </div>
        <select name="category" defaultValue={category ?? ""} className="input sm:w-56" aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <button className="btn btn-dark">Filter</button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-line/80 bg-white shadow-soft">
        {products.length === 0 ? (
          <EmptyState
            icon={<Package className="size-7" />}
            title="No products found"
            action={
              <Link href="/admin/products/new" className="btn btn-primary">
                <Plus className="size-4" /> Add your first product
              </Link>
            }
          />
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line/70 bg-sand/40 text-left text-xs font-semibold tracking-wide text-ink-soft uppercase">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3 text-right">Price</th>
                <th className="px-3 py-3 text-right">Stock</th>
                <th className="px-3 py-3 text-center">Available</th>
                <th className="px-3 py-3 text-center">Featured</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-sand/30">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-sand">
                        <ProductImage src={p.image} alt="" />
                      </div>
                      <div className="min-w-0">
                        <Link href={`/admin/products/${p.id}`} className="font-semibold hover:text-brand-700">
                          {p.name}
                        </Link>
                        <div className="text-xs text-ink-soft">{p.unit}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-ink-soft">{p.category_name ?? "—"}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <div className="font-semibold">{inr(p.price)}</div>
                    {p.mrp && p.mrp > p.price && <div className="text-xs text-ink-soft line-through">{inr(p.mrp)}</div>}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {p.stock === null ? (
                      <span className="text-ink-soft">∞</span>
                    ) : (
                      <span className={`font-semibold ${p.stock <= 0 ? "text-chili-600" : p.stock <= 10 ? "text-amber-700" : ""}`}>{p.stock}</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <ProductFlagToggle id={p.id} field="is_available" value={!!p.is_available} label={`${p.name} available`} />
                  </td>
                  <td className="px-3 py-3 text-center">
                    <ProductFlagToggle id={p.id} field="is_featured" value={!!p.is_featured} label={`${p.name} featured`} />
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <Link href={`/admin/products/${p.id}`} className="btn btn-ghost btn-sm px-2" title="Edit">
                        <Pencil className="size-4" />
                      </Link>
                      <DeleteButton url={`/api/admin/products/${p.id}`} name={p.name} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
