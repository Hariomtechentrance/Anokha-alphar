import { Check, MapPin, MessageCircle, Phone, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { LiveHero, LiveOrderProvider, LiveTimeline } from "@/components/shop/LiveTracker";
import { CancelOrderCard, RefundSection } from "@/components/shop/OrderSelfService";
import { PaymentBadge, ProductImage } from "@/components/ui/bits";
import { getCurrentUser } from "@/lib/auth";
import { inr, upiLink, whatsappLink } from "@/lib/format";
import { markOrderNotificationsRead } from "@/lib/notify";
import { getOrderByToken, getOrderItems } from "@/lib/orders";
import { vapidPublicKey } from "@/lib/push";
import { getSettings } from "@/lib/settings";
import { refundEligibility, refundForOrder } from "@/lib/refunds";
import { liveOrder } from "@/lib/tracking";
import { REFUND_REASONS } from "@/lib/types";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ placed?: string }>;
}) {
  const { token } = await params;
  const { placed } = await searchParams;
  const order = getOrderByToken(token);
  if (!order) notFound();
  const items = getOrderItems(order.id);
  const settings = getSettings();
  markOrderNotificationsRead(order.id);
  const refund = refundForOrder(order.id) ?? null;
  const eligibility = refundEligibility(order, refund ?? undefined);
  // Who may ask for a refund: the account that ordered, or (guest orders) whoever knows the order's mobile number
  const viewer = order.user_id ? await getCurrentUser() : null;
  const refundVerify = order.user_id ? (viewer?.id === order.user_id ? null : "login") : "phone";

  const cancelled = order.status === "cancelled";
  const needsUpi = order.payment_method === "upi" && order.payment_status === "unpaid" && !cancelled && !!settings.upi_id;
  const upi = needsUpi ? upiLink(settings.upi_id, settings.upi_name || settings.store_name, order.total, `Order ${order.order_number}`) : null;
  const qr = upi ? await QRCode.toDataURL(upi, { margin: 1, width: 260, color: { dark: "#2a1a10", light: "#ffffff" } }) : null;

  const shareText = [
    `Hi ${settings.store_name}! I just placed order *${order.order_number}*`,
    ...items.map((i) => `• ${i.quantity} × ${i.name}`),
    `Total: ${inr(order.total)} (${order.payment_method === "upi" ? "UPI" : "Cash on delivery"})`,
    order.fulfillment === "delivery" ? `Deliver to: ${order.address_line}, ${order.city} ${order.pincode}` : "I'll pick it up.",
  ].join("\n");

  return (
    <LiveOrderProvider token={token} initial={liveOrder(order)} vapidKey={vapidPublicKey()}>
    <div className="container-x max-w-5xl py-8 sm:py-10">
      {placed && !cancelled && (
        <div className="mb-6 flex items-center gap-4 rounded-[1.5rem] bg-gradient-to-br from-leaf-600 to-leaf-700 p-5 text-white shadow-soft sm:p-6">
          <div className="grid size-12 shrink-0 animate-pop place-items-center rounded-full bg-white text-leaf-600 shadow-lg">
            <Check className="size-7" strokeWidth={3} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold">Thank you, {order.customer_name.split(" ")[0]}!</h1>
            <p className="text-sm text-white/85">
              Order <span className="font-bold text-white">{order.order_number}</span> is placed.
              {needsUpi ? " Please complete the UPI payment below." : " Follow it live right here."}
            </p>
          </div>
        </div>
      )}
      {!placed && <h1 className="sr-only">Order {order.order_number}</h1>}

      <LiveHero />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* UPI payment */}
          {needsUpi && upi && qr && (
            <section className="card overflow-hidden">
              <div className="grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:p-8">
                <div>
                  <span className="chip bg-amber-50 text-amber-800 ring-amber-200">Payment pending</span>
                  <h2 className="mt-3 font-display text-2xl font-semibold">Pay {inr(order.total)} via UPI</h2>
                  <p className="mt-2 text-sm text-ink-soft">
                    On your phone, tap the button to open any UPI app. On a computer, scan the QR code. Pay to{" "}
                    <span className="font-semibold text-ink">{settings.upi_id}</span>.
                  </p>
                  <a href={upi} className="btn btn-primary btn-lg mt-5">
                    <Smartphone className="size-5" /> Pay with UPI app
                  </a>
                  <p className="mt-3 text-xs text-ink-soft">
                    After paying, share the screenshot on WhatsApp so we can confirm your order faster.
                  </p>
                </div>
                <div className="mx-auto rounded-3xl border border-line bg-white p-3 shadow-soft">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr} alt="UPI payment QR code" className="size-48" />
                </div>
              </div>
            </section>
          )}

          <CancelOrderCard token={token} />

          <LiveTimeline />

          <RefundSection
            token={token}
            refund={
              refund && {
                status: refund.status,
                reason: REFUND_REASONS[refund.reason] ?? refund.reason,
                amount: refund.amount,
                approved_amount: refund.approved_amount,
                refund_to: refund.refund_to,
                admin_note: refund.admin_note,
                refund_ref: refund.refund_ref,
                due_at: refund.due_at,
                created_at: refund.created_at,
                decided_at: refund.decided_at,
                refunded_at: refund.refunded_at,
              }
            }
            eligible={eligibility.ok ? { maxAmount: eligibility.maxAmount, closesAt: eligibility.closesAt } : null}
            closedReason={eligibility.ok ? null : eligibility.reason}
            total={order.total}
            refundDays={settings.refund_days}
            whatsappHref={settings.whatsapp ? whatsappLink(settings.whatsapp, `Hi! About order ${order.order_number}: here's a photo of the problem.`) : null}
            verify={refundVerify}
          />

          {/* Items */}
          <section className="card p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold">Items</h2>
            <ul className="mt-4 divide-y divide-line/70">
              {items.map((it) => (
                <li key={it.id} className="flex items-center gap-4 py-3">
                  <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-sand">
                    <ProductImage src={it.image} alt={it.name} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{it.name}</div>
                    <div className="text-sm text-ink-soft">
                      {it.quantity} × {inr(it.price)} {it.unit ? `· ${it.unit}` : ""}
                    </div>
                  </div>
                  <div className="font-semibold">{inr(it.line_total)}</div>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-dashed border-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-soft">Item total</dt>
                <dd className="font-semibold">{inr(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-leaf-600">
                  <dt>Coupon {order.coupon_code}</dt>
                  <dd className="font-semibold">− {inr(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-soft">{order.fulfillment === "pickup" ? "Pickup" : "Delivery fee"}</dt>
                <dd className="font-semibold">{order.delivery_fee ? inr(order.delivery_fee) : "FREE"}</dd>
              </div>
              <div className="flex justify-between pt-2 text-base">
                <dt className="font-bold">Total</dt>
                <dd className="text-xl font-bold">{inr(order.total)}</dd>
              </div>
            </dl>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card space-y-4 p-6">
            <div>
              <div className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Order number</div>
              <div className="mt-0.5 font-mono text-lg font-bold">{order.order_number}</div>
            </div>
            <div>
              <div className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Payment</div>
              <div className="mt-1 flex items-center gap-2 text-sm font-medium">
                {order.payment_method === "upi" ? "UPI" : order.fulfillment === "pickup" ? "Pay at pickup" : "Cash on delivery"}
                <PaymentBadge status={order.payment_status} />
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
                {order.fulfillment === "pickup" ? "Pickup from" : "Delivering to"}
              </div>
              <div className="mt-1 flex gap-2 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" />
                <span>
                  {order.fulfillment === "pickup" ? (
                    settings.address
                  ) : (
                    <>
                      <span className="font-semibold">{order.customer_name}</span>, {order.address_line}
                      {order.landmark ? `, ${order.landmark}` : ""}, {order.city} {order.pincode}
                    </>
                  )}
                </span>
              </div>
            </div>
            {order.notes && (
              <div>
                <div className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Note</div>
                <p className="mt-1 text-sm">{order.notes}</p>
              </div>
            )}
          </section>

          <section className="card space-y-3 p-6">
            <h2 className="font-semibold">Need help with this order?</h2>
            {settings.whatsapp && (
              <a
                href={whatsappLink(settings.whatsapp, shareText)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn w-full bg-[#25D366] text-[#073b1c] hover:bg-[#3be07c]"
              >
                <MessageCircle className="size-4" /> Send order on WhatsApp
              </a>
            )}
            {settings.phone && (
              <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="btn btn-outline w-full">
                <Phone className="size-4" /> Call {settings.phone}
              </a>
            )}
          </section>
          <Link href="/menu" className="btn btn-dark w-full">
            Order something else
          </Link>
        </aside>
      </div>
    </div>
    </LiveOrderProvider>
  );
}
