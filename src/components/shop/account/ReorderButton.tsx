"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/shop/CartProvider";
import { useToast } from "@/components/ui/Toast";

export type ReorderItem = { productId: number; name: string; price: number; image: string | null; unit: string | null; quantity: number };

/** "Order again": puts the items that are still on the menu back in the cart, at today's prices. */
export function ReorderButton({ items, skipped, className = "btn btn-sm btn-outline" }: { items: ReorderItem[]; skipped: number; className?: string }) {
  const cart = useCart();
  const router = useRouter();
  const toast = useToast();
  if (!items.length) return null;
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        for (const { quantity, ...item } of items) cart.add(item, quantity);
        toast(
          skipped
            ? `Added ${items.length} item${items.length === 1 ? "" : "s"} to your cart. ${skipped} ${skipped === 1 ? "isn't" : "aren't"} available right now.`
            : "Added to your cart",
          { action: { label: "View cart", href: "/cart" } }
        );
        router.push("/cart");
      }}
    >
      <RotateCcw className="size-4" /> Order again
    </button>
  );
}
