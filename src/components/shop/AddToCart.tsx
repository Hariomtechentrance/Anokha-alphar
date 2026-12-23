"use client";

import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "./CartProvider";
import { useToast } from "@/components/ui/Toast";

type P = { id: number; name: string; price: number; image: string | null; unit: string | null };

export function QtyStepper({
  value,
  onChange,
  max,
  size = "md",
}: {
  value: number;
  onChange: (n: number) => void;
  max?: number | null;
  size?: "sm" | "md" | "lg";
}) {
  const s = size === "sm" ? "h-8 text-sm" : size === "lg" ? "h-12 text-base" : "h-10 text-sm";
  const b = size === "sm" ? "w-8" : size === "lg" ? "w-12" : "w-10";
  return (
    <div className={`inline-flex items-center rounded-full bg-brand-700 text-white shadow-md shadow-brand-700/20 ${s}`}>
      <button
        type="button"
        className={`grid h-full ${b} place-items-center rounded-full transition hover:bg-brand-800`}
        onClick={() => onChange(value - 1)}
        aria-label="Decrease quantity"
      >
        <Minus className="size-4" />
      </button>
      <span className="min-w-6 text-center font-bold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className={`grid h-full ${b} place-items-center rounded-full transition hover:bg-brand-800 disabled:opacity-40`}
        onClick={() => onChange(value + 1)}
        disabled={max != null && value >= max}
        aria-label="Increase quantity"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function AddToCart({
  product,
  disabled,
  maxQuantity,
  size = "md",
  full = false,
}: {
  product: P;
  disabled?: boolean;
  maxQuantity?: number | null;
  size?: "sm" | "md" | "lg";
  full?: boolean;
}) {
  const cart = useCart();
  const toast = useToast();
  const qty = cart.quantityOf(product.id);

  if (disabled)
    return (
      <span className={`btn btn-outline cursor-not-allowed opacity-70 ${size === "sm" ? "btn-sm" : ""} ${full ? "w-full" : ""}`}>
        Sold out
      </span>
    );

  if (qty > 0)
    return (
      <QtyStepper
        value={qty}
        max={maxQuantity}
        size={size}
        onChange={(n) => cart.setQuantity(product.id, n)}
      />
    );

  return (
    <button
      type="button"
      className={`btn btn-primary ${size === "sm" ? "btn-sm h-8" : size === "lg" ? "btn-lg" : "h-10"} ${full ? "w-full" : ""}`}
      onClick={() => {
        cart.add({ productId: product.id, name: product.name, price: product.price, image: product.image, unit: product.unit });
        toast(`${product.name} added to cart`, { action: { label: "View cart", href: "/cart" } });
      }}
    >
      <ShoppingBag className="size-4" />
      Add
    </button>
  );
}
