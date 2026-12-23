"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export type CartItem = {
  productId: number;
  name: string;
  price: number;
  image: string | null;
  unit: string | null;
  quantity: number;
};

type CartState = { items: CartItem[]; coupon: string | null };

type CartContextValue = CartState & {
  ready: boolean;
  count: number;
  subtotal: number;
  add: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  setQuantity: (productId: number, qty: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
  setCoupon: (code: string | null) => void;
  quantityOf: (productId: number) => number;
};

const KEY = "aa_cart_v1";
const MAX_QTY = 50;
const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}

function load(): CartState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && Array.isArray(raw.items)) return { items: raw.items, coupon: raw.coupon ?? null };
  } catch {
    /* ignore corrupt storage */
  }
  return { items: [], coupon: null };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CartState>({ items: [], coupon: null });
  const [ready, setReady] = useState(false);
  const skipSave = useRef(true);

  useEffect(() => {
    setState(load());
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) {
        skipSave.current = true;
        setState(load());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const add = useCallback<CartContextValue["add"]>((item, qty = 1) => {
    setState((s) => {
      const existing = s.items.find((i) => i.productId === item.productId);
      const items = existing
        ? s.items.map((i) =>
            i.productId === item.productId ? { ...i, ...item, quantity: Math.min(MAX_QTY, i.quantity + qty) } : i
          )
        : [...s.items, { ...item, quantity: Math.min(MAX_QTY, qty) }];
      return { ...s, items };
    });
  }, []);

  const setQuantity = useCallback((productId: number, qty: number) => {
    setState((s) => ({
      ...s,
      items:
        qty <= 0
          ? s.items.filter((i) => i.productId !== productId)
          : s.items.map((i) => (i.productId === productId ? { ...i, quantity: Math.min(MAX_QTY, qty) } : i)),
    }));
  }, []);

  const remove = useCallback((productId: number) => {
    setState((s) => ({ ...s, items: s.items.filter((i) => i.productId !== productId) }));
  }, []);

  const clear = useCallback(() => setState({ items: [], coupon: null }), []);
  const setCoupon = useCallback((coupon: string | null) => setState((s) => ({ ...s, coupon })), []);

  const value = useMemo<CartContextValue>(() => {
    const count = state.items.reduce((n, i) => n + i.quantity, 0);
    const subtotal = state.items.reduce((n, i) => n + i.quantity * i.price, 0);
    return {
      ...state,
      ready,
      count,
      subtotal,
      add,
      setQuantity,
      remove,
      clear,
      setCoupon,
      quantityOf: (id) => state.items.find((i) => i.productId === id)?.quantity ?? 0,
    };
  }, [state, ready, add, setQuantity, remove, clear, setCoupon]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
