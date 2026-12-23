import Link from "next/link";
import { discountPercent, inr, isInStock } from "@/lib/format";
import type { Product } from "@/lib/types";
import { ProductImage, VegMark } from "@/components/ui/bits";
import { AddToCart } from "./AddToCart";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const inStock = isInStock(product);
  const off = discountPercent(product.price, product.mrp);
  const tag = product.tags?.split(",")[0]?.trim();
  const lowStock = product.stock !== null && product.stock > 0 && product.stock <= 5;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-line/70 bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <Link href={`/product/${product.slug}`} className="relative block aspect-[4/3.4] overflow-hidden bg-sand">
        <ProductImage
          src={product.image}
          alt={product.name}
          priority={priority}
          className={`transition duration-700 group-hover:scale-105 ${inStock ? "" : "grayscale-[60%]"}`}
        />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {tag ? (
            <span className="rounded-full bg-maroon/90 px-2.5 py-1 text-[11px] font-bold text-gold-light shadow-sm backdrop-blur">
              {tag}
            </span>
          ) : (
            <span />
          )}
          {off > 0 && (
            <span className="rounded-full bg-leaf-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">{off}% OFF</span>
          )}
        </div>
        {!inStock && (
          <div className="absolute inset-0 grid place-items-center bg-ink/30 backdrop-blur-[1px]">
            <span className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-ink">Sold out today</span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          <VegMark veg={!!product.is_veg} />
          <span>{product.unit}</span>
          {lowStock && <span className="ml-auto font-semibold text-chili-600">Only {product.stock} left</span>}
        </div>
        <h3 className="mt-2 font-display text-lg leading-snug font-semibold">
          <Link href={`/product/${product.slug}`} className="hover:text-brand-700">
            {product.name}
          </Link>
        </h3>
        {product.short_description && (
          <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{product.short_description}</p>
        )}
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div>
            <div className="text-xl font-bold tracking-tight">{inr(product.price)}</div>
            {product.mrp && product.mrp > product.price && (
              <div className="text-xs text-ink-soft line-through">{inr(product.mrp)}</div>
            )}
          </div>
          <AddToCart
            product={{ id: product.id, name: product.name, price: product.price, image: product.image, unit: product.unit }}
            disabled={!inStock}
            maxQuantity={product.stock}
            size="sm"
          />
        </div>
      </div>
    </article>
  );
}
