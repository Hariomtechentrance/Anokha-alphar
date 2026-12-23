"use client";

import { Loader2, Minus, Plus, Search, ShoppingBag, Trash2, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { CartItem } from "@/components/shop/CartProvider";
import { useQuote } from "@/components/shop/useQuote";
import { api } from "@/components/ui/api-client";
import { ProductImage } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { inr, normalizePhone } from "@/lib/format";
import { Panel } from "./ui";

type P = { id: number; name: string; price: number; unit: string | null; image: string | null; stock: number | null; category: string; available: boolean };

export function ManualOrderForm({ products }: { products: P[] }) {
  const router = useRouter();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<CartItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [returning, setReturning] = useState<number | null>(null);
  const [form, setForm] = useState({
    phone: "",
    name: "",
    email: "",
    fulfillment: "delivery" as "delivery" | "pickup",
    address_line: "",
    landmark: "",
    city: "",
    pincode: "",
    notes: "",
    payment_method: "cod" as "cod" | "upi",
    source: "phone",
    paid: false,
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const { quote, loading } = useQuote(items, appliedCoupon, form.fulfillment, items.length > 0);

  // Look up returning customers by phone
  useEffect(() => {
    const phone = normalizePhone(form.phone);
    if (phone.length !== 10) {
      setReturning(null);
      return;
    }
    let cancelled = false;
    api<{ customer: null | { name: string; email: string | null; address_line?: string; landmark?: string; city?: string; pincode?: string; orders: number } }>(
      `/api/admin/customers/lookup?phone=${phone}`
    )
      .then(({ customer }) => {
        if (cancelled || !customer) return;
        setReturning(customer.orders);
        setForm((f) => ({
          ...f,
          name: f.name || customer.name || "",
          email: f.email || customer.email || "",
          address_line: f.address_line || customer.address_line || "",
          landmark: f.landmark || customer.landmark || "",
          city: f.city || customer.city || "",
          pincode: f.pincode || customer.pincode || "",
        }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [form.phone]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return products.filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  }, [products, search]);

  const qtyOf = (id: number) => items.find((i) => i.productId === id)?.quantity ?? 0;
  function setQty(p: P, qty: number) {
    setItems((list) => {
      if (qty <= 0) return list.filter((i) => i.productId !== p.id);
      if (list.some((i) => i.productId === p.id)) return list.map((i) => (i.productId === p.id ? { ...i, quantity: qty } : i));
      return [...list, { productId: p.id, name: p.name, price: p.price, image: p.image, unit: p.unit, quantity: qty }];
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!items.length) return toast("Add at least one item", { kind: "error" });
    setBusy(true);
    try {
      const res = await api<{ id: number; orderNumber: string }>("/api/admin/orders", {
        body: {
          customer: form,
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          couponCode: appliedCoupon,
          source: form.source,
          paid: form.paid,
        },
      });
      toast(`Order ${res.orderNumber} created`);
      router.push(`/admin/orders/${res.id}`);
      router.refresh();
    } catch (err) {
      toast((err as Error).message, { kind: "error" });
      setBusy(false);
    }
  }

  const blocking = (quote?.problems ?? []).filter((p) => !p.startsWith("Minimum order") && p !== "Your cart is empty");

  return (
    <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[1fr_420px]">
      <div className="space-y-6">
        <Panel title="1. Add items" bodyClassName="p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
            <input className="input pl-9" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {filtered.map((p) => {
              const q = qtyOf(p.id);
              return (
                <li
                  key={p.id}
                  className={`flex items-center gap-3 rounded-xl border p-2 transition ${q ? "border-brand-300 bg-brand-50" : "border-line/70 bg-white"} ${
                    p.available ? "" : "opacity-50"
                  }`}
                >
                  <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-sand">
                    <ProductImage src={p.image} alt="" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{p.name}</div>
                    <div className="text-xs text-ink-soft">
                      {inr(p.price)} · {p.unit}
                      {!p.available && " · unavailable"}
                      {p.available && p.stock !== null && ` · ${p.stock} left`}
                    </div>
                  </div>
                  {q === 0 ? (
                    <button type="button" disabled={!p.available} className="btn btn-outline btn-sm px-2.5" onClick={() => setQty(p, 1)} aria-label={`Add ${p.name}`}>
                      <Plus className="size-4" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button type="button" className="grid size-7 place-items-center rounded-full bg-white shadow-sm" onClick={() => setQty(p, q - 1)} aria-label="Decrease">
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold tabular-nums">{q}</span>
                      <button
                        type="button"
                        className="grid size-7 place-items-center rounded-full bg-brand-700 text-white shadow-sm disabled:opacity-40"
                        disabled={p.stock !== null && q >= p.stock}
                        onClick={() => setQty(p, q + 1)}
                        aria-label="Increase"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="2. Customer details" bodyClassName="p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Mobile number *</span>
              <input className="input" required inputMode="numeric" value={form.phone} onChange={set("phone")} placeholder="98765 43210" />
              {returning !== null && (
                <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-leaf-600">
                  <UserCheck className="size-3.5" /> Returning customer · {returning} past order{returning === 1 ? "" : "s"}, details filled in
                </span>
              )}
            </label>
            <label className="block">
              <span className="label">Name *</span>
              <input className="input" required value={form.name} onChange={set("name")} />
            </label>
            <label className="block sm:col-span-2">
              <span className="label">Email</span>
              <input className="input" type="email" value={form.email} onChange={set("email")} />
            </label>
            <div className="sm:col-span-2">
              <span className="label">Fulfilment</span>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-sand p-1">
                {(["delivery", "pickup"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, fulfillment: v }))}
                    className={`rounded-lg py-2 text-sm font-semibold ${form.fulfillment === v ? "bg-white shadow-sm" : "text-ink-soft"}`}
                  >
                    {v === "delivery" ? "Home delivery" : "Pickup / walk-in"}
                  </button>
                ))}
              </div>
            </div>
            {form.fulfillment === "delivery" && (
              <>
                <label className="block sm:col-span-2">
                  <span className="label">Address</span>
                  <textarea className="input min-h-16" value={form.address_line} onChange={set("address_line")} />
                </label>
                <label className="block">
                  <span className="label">Landmark</span>
                  <input className="input" value={form.landmark} onChange={set("landmark")} />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="label">City</span>
                    <input className="input" value={form.city} onChange={set("city")} />
                  </label>
                  <label className="block">
                    <span className="label">Pincode</span>
                    <input className="input" inputMode="numeric" maxLength={6} value={form.pincode} onChange={set("pincode")} />
                  </label>
                </div>
              </>
            )}
            <label className="block sm:col-span-2">
              <span className="label">Notes</span>
              <input className="input" value={form.notes} onChange={set("notes")} placeholder="Less spicy, extra chutney…" />
            </label>
          </div>
        </Panel>
      </div>

      <aside className="xl:sticky xl:top-8 xl:self-start">
        <Panel title="3. Review & create" bodyClassName="p-5 space-y-5">
          {items.length === 0 ? (
            <div className="flex flex-col items-center py-6 text-center text-sm text-ink-soft">
              <ShoppingBag className="mb-2 size-8 text-brand-300" />
              No items yet. Add products from the list.
            </div>
          ) : (
            <ul className="space-y-2">
              {items.map((i) => (
                <li key={i.productId} className="flex items-center gap-2 text-sm">
                  <span className="w-8 font-bold tabular-nums">{i.quantity}×</span>
                  <span className="min-w-0 flex-1 truncate">{i.name}</span>
                  <span className="font-semibold tabular-nums">{inr(i.price * i.quantity)}</span>
                  <button
                    type="button"
                    className="text-ink-soft hover:text-chili-600"
                    onClick={() => setItems((l) => l.filter((x) => x.productId !== i.productId))}
                    aria-label={`Remove ${i.name}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Order source</span>
              <select className="input" value={form.source} onChange={set("source")}>
                <option value="phone">Phone call</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="walk-in">Walk-in</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="block">
              <span className="label">Payment</span>
              <select className="input" value={form.payment_method} onChange={set("payment_method")}>
                <option value="cod">Cash</option>
                <option value="upi">UPI</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              className="size-4 accent-brand-700"
              checked={form.paid}
              onChange={(e) => setForm((f) => ({ ...f, paid: e.target.checked }))}
            />
            Payment already received
          </label>

          <div>
            <div className="flex gap-2">
              <input className="input uppercase" placeholder="Coupon (optional)" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} />
              <button type="button" className="btn btn-outline" onClick={() => setAppliedCoupon(coupon.trim() || null)}>
                Apply
              </button>
            </div>
            {appliedCoupon && quote?.couponError && <p className="mt-1.5 text-xs font-medium text-chili-600">{quote.couponError}</p>}
            {appliedCoupon && quote?.coupon && <p className="mt-1.5 text-xs font-semibold text-leaf-600">{quote.coupon.code} applied</p>}
          </div>

          {quote && items.length > 0 && (
            <dl className={`space-y-1.5 border-t border-dashed border-line pt-4 text-sm ${loading ? "opacity-60" : ""}`}>
              <div className="flex justify-between">
                <dt className="text-ink-soft">Subtotal</dt>
                <dd>{inr(quote.subtotal)}</dd>
              </div>
              {quote.discount > 0 && (
                <div className="flex justify-between text-leaf-600">
                  <dt>Discount</dt>
                  <dd>− {inr(quote.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-soft">Delivery</dt>
                <dd>{quote.deliveryFee ? inr(quote.deliveryFee) : "Free"}</dd>
              </div>
              <div className="flex justify-between pt-1 text-lg font-bold">
                <dt>Total</dt>
                <dd>{inr(quote.total)}</dd>
              </div>
            </dl>
          )}
          {blocking.length > 0 && (
            <div className="rounded-xl bg-rose-50 p-3 text-sm text-chili-600">
              {blocking.map((b) => (
                <p key={b}>{b}</p>
              ))}
            </div>
          )}

          <button className="btn btn-primary btn-lg w-full" disabled={busy || items.length === 0 || blocking.length > 0}>
            {busy && <Loader2 className="size-5 animate-spin" />} Create order
          </button>
          <p className="text-center text-xs text-ink-soft">The order is created as “Confirmed”. Minimum order value doesn&apos;t apply here.</p>
        </Panel>
      </aside>
    </form>
  );
}
