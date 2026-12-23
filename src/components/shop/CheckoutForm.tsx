"use client";

import { ArrowLeft, Banknote, Bike, Loader2, Lock, MapPin, ShoppingBag, Smartphone, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/components/ui/api-client";
import { EmptyState, ProductImage } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { inr } from "@/lib/format";
import { useCart } from "./CartProvider";
import { CouponBox, Totals } from "./OrderSummary";
import { useQuote } from "./useQuote";

type Props = {
  settings: {
    storeOpen: boolean;
    enableCod: boolean;
    enableUpi: boolean;
    enablePickup: boolean;
    address: string;
    deliveryEta: string;
    upiId: string;
  };
  user: { name: string; email: string; phone: string | null } | null;
};

const SAVED_KEY = "aa_checkout_details";

export function CheckoutForm({ settings, user }: Props) {
  const cart = useCart();
  const router = useRouter();
  const toast = useToast();
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    email: user?.email ?? "",
    fulfillment: "delivery" as "delivery" | "pickup",
    address_line: "",
    landmark: "",
    city: "",
    pincode: "",
    notes: "",
    payment_method: (settings.enableCod ? "cod" : "upi") as "cod" | "upi",
  });

  // Prefill details saved from the last order on this device
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_KEY) || "null");
      if (saved) setForm((f) => ({ ...f, ...saved, name: f.name || saved.name, email: f.email || saved.email, phone: f.phone || saved.phone }));
    } catch {
      /* ignore */
    }
  }, []);

  const { quote, loading } = useQuote(cart.items, cart.coupon, form.fulfillment, cart.ready && cart.items.length > 0);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  if (!cart.ready) return <div className="container-x min-h-[50vh] py-10" />;
  if (cart.items.length === 0 && !placed)
    return (
      <div className="container-x py-10">
        <EmptyState
          icon={<ShoppingBag className="size-7" />}
          title="Nothing to check out"
          text="Add a few goodies to your cart first."
          action={
            <Link href="/menu" className="btn btn-primary">
              Browse menu
            </Link>
          }
        />
      </div>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPlacing(true);
    try {
      const res = await api<{ token: string; orderNumber: string }>("/api/orders", {
        body: {
          customer: form,
          items: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          couponCode: cart.coupon,
        },
      });
      const { name, phone, email, address_line, landmark, city, pincode } = form;
      localStorage.setItem(SAVED_KEY, JSON.stringify({ name, phone, email, address_line, landmark, city, pincode }));
      setPlaced(true);
      cart.clear();
      router.push(`/order/${res.token}?placed=1`);
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      toast(msg, { kind: "error" });
      setPlacing(false);
    }
  }

  const problems = quote?.problems ?? [];
  const canPlace = settings.storeOpen && !!quote && problems.length === 0 && !quote.couponError && !placing;

  return (
    <form onSubmit={submit} className="container-x py-10">
      <Link href="/cart" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> Back to cart
      </Link>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">Checkout</h1>

      {!settings.storeOpen && (
        <div className="mt-6 rounded-2xl bg-rose-50 p-4 text-sm font-medium text-chili-600">
          We&apos;re not accepting orders at the moment. Please check back soon!
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {/* Contact */}
          <section className="card p-5 sm:p-7">
            <Step n={1} title="Your details" />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Full name">
                <input className="input" required value={form.name} onChange={set("name")} autoComplete="name" placeholder="Ravi Kumar" />
              </Field>
              <Field label="Mobile number">
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-ink-soft">+91</span>
                  <input
                    className="input pl-12"
                    required
                    inputMode="numeric"
                    value={form.phone}
                    onChange={set("phone")}
                    autoComplete="tel-national"
                    placeholder="98765 43210"
                  />
                </div>
              </Field>
              <Field label="Email (optional)" className="sm:col-span-2">
                <input className="input" type="email" value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@example.com" />
              </Field>
            </div>
          </section>

          {/* Delivery */}
          <section className="card p-5 sm:p-7">
            <Step n={2} title="Delivery or pickup" />
            {settings.enablePickup && (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <Choice
                  active={form.fulfillment === "delivery"}
                  onClick={() => setForm((f) => ({ ...f, fulfillment: "delivery" }))}
                  icon={<Bike className="size-5" />}
                  title="Home delivery"
                  sub={settings.deliveryEta}
                />
                <Choice
                  active={form.fulfillment === "pickup"}
                  onClick={() => setForm((f) => ({ ...f, fulfillment: "pickup" }))}
                  icon={<Store className="size-5" />}
                  title="Self pickup"
                  sub="No delivery fee"
                />
              </div>
            )}
            {form.fulfillment === "delivery" ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="House / flat, street, area" className="sm:col-span-2">
                  <textarea
                    className="input min-h-20"
                    required
                    value={form.address_line}
                    onChange={set("address_line")}
                    autoComplete="street-address"
                    placeholder="Flat 2B, Krishna Apartments, Boring Road"
                  />
                </Field>
                <Field label="Landmark (optional)" className="sm:col-span-2">
                  <input className="input" value={form.landmark} onChange={set("landmark")} placeholder="Near Hanuman Mandir" />
                </Field>
                <Field label="City">
                  <input className="input" required value={form.city} onChange={set("city")} autoComplete="address-level2" placeholder="Patna" />
                </Field>
                <Field label="Pincode">
                  <input
                    className="input"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    value={form.pincode}
                    onChange={set("pincode")}
                    autoComplete="postal-code"
                    placeholder="800001"
                  />
                </Field>
              </div>
            ) : (
              <div className="mt-5 flex gap-3 rounded-2xl bg-brand-50 p-4 text-sm">
                <MapPin className="size-5 shrink-0 text-brand-700" />
                <div>
                  <div className="font-semibold">Pick up from our kitchen</div>
                  <div className="text-ink-soft">{settings.address}</div>
                </div>
              </div>
            )}
            <Field label="Cooking / delivery instructions (optional)" className="mt-4">
              <input className="input" value={form.notes} onChange={set("notes")} placeholder="e.g. Less spicy chokha, ring the bell twice" />
            </Field>
          </section>

          {/* Payment */}
          <section className="card p-5 sm:p-7">
            <Step n={3} title="Payment" />
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {settings.enableCod && (
                <Choice
                  active={form.payment_method === "cod"}
                  onClick={() => setForm((f) => ({ ...f, payment_method: "cod" }))}
                  icon={<Banknote className="size-5" />}
                  title={form.fulfillment === "pickup" ? "Pay at pickup" : "Cash on delivery"}
                  sub="Cash or UPI at your door"
                />
              )}
              {settings.enableUpi && (
                <Choice
                  active={form.payment_method === "upi"}
                  onClick={() => setForm((f) => ({ ...f, payment_method: "upi" }))}
                  icon={<Smartphone className="size-5" />}
                  title="Pay now via UPI"
                  sub="GPay, PhonePe, Paytm & more"
                />
              )}
            </div>
            {form.payment_method === "upi" && (
              <p className="mt-4 rounded-2xl bg-sand p-4 text-sm text-ink-soft">
                After placing the order you&apos;ll get a UPI button and QR code to pay{" "}
                <span className="font-semibold text-ink">{quote ? inr(quote.total) : ""}</span> to{" "}
                <span className="font-semibold text-ink">{settings.upiId}</span>. We confirm your order once payment is received.
              </p>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card space-y-5 p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold">Order summary</h2>
            <ul className="max-h-64 space-y-3 overflow-y-auto pr-1">
              {cart.items.map((i) => (
                <li key={i.productId} className="flex items-center gap-3">
                  <div className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-sand">
                    <ProductImage src={i.image} alt={i.name} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{i.name}</div>
                    <div className="text-xs text-ink-soft">
                      {i.quantity} × {inr(i.price)}
                    </div>
                  </div>
                  <div className="text-sm font-semibold">{inr(i.price * i.quantity)}</div>
                </li>
              ))}
            </ul>
            <CouponBox quote={quote} />
            <Totals quote={quote} loading={loading} fulfillment={form.fulfillment} />
            {(problems.length > 0 || error) && (
              <div className="rounded-2xl bg-rose-50 p-3 text-sm text-chili-600">
                {problems.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                {error && !problems.includes(error) && <p>{error}</p>}
              </div>
            )}
            <button type="submit" disabled={!canPlace} className="btn btn-primary btn-lg w-full">
              {placing ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-4" />}
              {placing ? "Placing order…" : `Place order${quote ? ` · ${inr(quote.total)}` : ""}`}
            </button>
            <p className="text-center text-xs text-ink-soft">By placing the order you agree to be contacted about it on call/WhatsApp.</p>
          </div>
        </aside>
      </div>
    </form>
  );
}

function Step({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-8 place-items-center rounded-full bg-ink text-sm font-bold text-cream">{n}</span>
      <h2 className="font-display text-xl font-semibold">{title}</h2>
    </div>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function Choice({
  active,
  onClick,
  icon,
  title,
  sub,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${
        active ? "border-brand-600 bg-brand-50 shadow-sm" : "border-line bg-white hover:border-brand-300"
      }`}
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${active ? "bg-brand-700 text-white" : "bg-sand text-ink-soft"}`}>
        {icon}
      </span>
      <span>
        <span className="block text-sm font-bold">{title}</span>
        <span className="block text-xs text-ink-soft">{sub}</span>
      </span>
    </button>
  );
}
