import { Search, UtensilsCrossed } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/shop/ProductCard";
import { EmptyState } from "@/components/ui/bits";
import { listCategories, listProducts } from "@/lib/catalog";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const { category, q } = await searchParams;
  const categories = listCategories();
  const query = q?.trim().slice(0, 60) || undefined;
  const products = listProducts({ category, q: query });
  const active = categories.find((c) => c.slug === category);
  const grouped = !category && !query;

  const pill = (href: string, label: string, isActive: boolean, count?: number) => (
    <Link
      key={href}
      href={href}
      scroll={false}
      className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
        isActive ? "bg-ink text-cream shadow-md" : "border border-line bg-white text-ink-soft hover:border-brand-300 hover:text-ink"
      }`}
    >
      {label}
      {count !== undefined && (
        <span className={`rounded-full px-1.5 text-xs ${isActive ? "bg-white/15" : "bg-sand"}`}>{count}</span>
      )}
    </Link>
  );

  return (
    <div className="container-x py-10">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">Our menu</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            {active ? active.name : query ? `Results for “${query}”` : "Everything we make"}
          </h1>
          {active?.description && <p className="mt-2 text-ink-soft">{active.description}</p>}
        </div>
        <form action="/menu" className="relative w-full md:w-80" role="search">
          {category && <input type="hidden" name="category" value={category} />}
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
          <input
            name="q"
            defaultValue={query}
            placeholder="Search litti, malpua, thekua…"
            className="input rounded-full py-3 pl-10"
            aria-label="Search the menu"
          />
        </form>
      </div>

      <div className="no-scrollbar sticky top-16 z-30 -mx-4 mt-8 flex gap-2 overflow-x-auto bg-cream/90 px-4 py-3 backdrop-blur sm:top-[72px] sm:mx-0 sm:px-0">
        {pill("/menu", "All", !category)}
        {categories.map((c) => pill(`/menu?category=${c.slug}`, c.name, c.slug === category, c.product_count))}
      </div>

      {products.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="size-7" />}
          title="Nothing found"
          text="Try a different search or browse all categories."
          action={
            <Link href="/menu" className="btn btn-primary">
              Show full menu
            </Link>
          }
        />
      ) : grouped ? (
        <div className="mt-6 space-y-14">
          {categories.map((c) => {
            const items = products.filter((p) => p.category_id === c.id);
            if (!items.length) return null;
            return (
              <section key={c.id} id={c.slug} className="scroll-mt-36">
                <div className="mb-5 flex items-baseline gap-3">
                  <h2 className="font-display text-2xl font-semibold">{c.name}</h2>
                  <span className="text-sm text-ink-soft">{items.length} items</span>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {items.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </section>
            );
          })}
          {(() => {
            const loose = products.filter((p) => !p.category_id);
            return loose.length ? (
              <section>
                <h2 className="mb-5 font-display text-2xl font-semibold">More</h2>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {loose.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </section>
            ) : null;
          })()}
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
