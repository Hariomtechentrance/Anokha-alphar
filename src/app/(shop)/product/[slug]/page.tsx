import { ChevronRight, Clock, Leaf, ShieldCheck, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/shop/AddToCart";
import { ProductCard } from "@/components/shop/ProductCard";
import { ProductImage, VegMark } from "@/components/ui/bits";
import { getProductBySlug, relatedProducts } from "@/lib/catalog";
import { discountPercent, inr, isInStock } from "@/lib/format";
import { getSettings } from "@/lib/settings";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getProductBySlug((await params).slug);
  return p ? { title: p.name, description: p.short_description ?? undefined } : { title: "Not found" };
}

export default async function ProductPage({ params }: Props) {
  const product = getProductBySlug((await params).slug);
  if (!product) notFound();
  const settings = getSettings();
  const related = relatedProducts(product);
  const inStock = isInStock(product);
  const off = discountPercent(product.price, product.mrp);
  const tags = product.tags?.split(",").map((t) => t.trim()).filter(Boolean) ?? [];

  return (
    <div className="container-x py-8">
      <nav className="flex items-center gap-1 text-sm text-ink-soft" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        <ChevronRight className="size-4" />
        <Link href="/menu" className="hover:text-ink">
          Menu
        </Link>
        {product.category_slug && (
          <>
            <ChevronRight className="size-4" />
            <Link href={`/menu?category=${product.category_slug}`} className="hover:text-ink">
              {product.category_name}
            </Link>
          </>
        )}
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="relative aspect-square overflow-hidden rounded-[2.5rem] bg-sand shadow-lift">
          <ProductImage src={product.image} alt={product.name} className={inStock ? "" : "grayscale-[60%]"} />
          {off > 0 && (
            <span className="absolute top-5 left-5 rounded-full bg-leaf-600 px-3 py-1.5 text-sm font-bold text-white shadow-md">
              {off}% OFF
            </span>
          )}
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <VegMark veg={!!product.is_veg} />
            {tags.map((t) => (
              <span key={t} className="chip bg-brand-50 text-brand-800 ring-brand-200">
                {t}
              </span>
            ))}
          </div>
          <h1 className="mt-4 font-display text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">{product.name}</h1>
          {product.short_description && <p className="mt-3 text-lg text-ink-soft">{product.short_description}</p>}

          <div className="mt-6 flex items-end gap-3">
            <span className="text-4xl font-bold tracking-tight">{inr(product.price)}</span>
            {product.mrp && product.mrp > product.price && (
              <span className="pb-1 text-lg text-ink-soft line-through">{inr(product.mrp)}</span>
            )}
            {product.unit && <span className="pb-1.5 text-sm text-ink-soft">· {product.unit}</span>}
          </div>
          <p className="mt-1 text-xs text-ink-soft">Inclusive of all taxes</p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <AddToCart
              product={{ id: product.id, name: product.name, price: product.price, image: product.image, unit: product.unit }}
              disabled={!inStock}
              maxQuantity={product.stock}
              size="lg"
            />
            <Link href="/cart" className="btn btn-outline btn-lg">
              Go to cart
            </Link>
          </div>
          {product.stock !== null && product.stock > 0 && product.stock <= 10 && (
            <p className="mt-3 text-sm font-semibold text-chili-600">Hurry, only {product.stock} left today</p>
          )}

          {product.description && (
            <div className="mt-10 border-t border-line pt-8">
              <h2 className="font-display text-xl font-semibold">About this dish</h2>
              <p className="mt-3 leading-relaxed whitespace-pre-line text-ink-soft">{product.description}</p>
            </div>
          )}

          <ul className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              { icon: Truck, t: settings.free_delivery_above ? `Free delivery over ${inr(settings.free_delivery_above)}` : "Fast delivery" },
              { icon: Clock, t: `Arrives in ${settings.delivery_eta}` },
              { icon: settings.enable_cod ? ShieldCheck : Leaf, t: settings.enable_cod ? "Cash on delivery" : "Freshly made" },
            ].map(({ icon: Icon, t }) => (
              <li key={t} className="flex items-center gap-2.5 rounded-2xl bg-white p-3 text-sm font-medium shadow-soft">
                <Icon className="size-5 shrink-0 text-brand-600" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="font-display text-3xl font-semibold tracking-tight">You may also like</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
