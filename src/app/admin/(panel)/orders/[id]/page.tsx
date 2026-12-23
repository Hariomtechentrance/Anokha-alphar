import { ArrowLeft, Bell, BellOff, Bike, ExternalLink, Mail, MapPin, MessageCircle, Phone, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteOrderButton, DeliveryPartnerInfo, NoteForm, PaymentControl, PrintButton, StatusControl } from "@/components/admin/OrderControls";
import { RefundControls } from "@/components/admin/RefundControls";
import { Panel } from "@/components/admin/ui";
import { AutoRefresh } from "@/components/ui/AutoRefresh";
import { PaymentBadge, ProductImage, StatusBadge } from "@/components/ui/bits";
import { formatDateTime, inr, statusLabel, whatsappLink } from "@/lib/format";
import { db } from "@/lib/db";
import { clockTime, orderUpdateCopy } from "@/lib/order-copy";
import { getOrderById, getOrderEvents, getOrderItems } from "@/lib/orders";
import { REFUND_STATUS_META, shortDate } from "@/lib/refund-copy";
import { getRefund, refundForOrder } from "@/lib/refunds";
import { REFUND_REASONS } from "@/lib/types";
import { siteUrl } from "@/lib/site";
import { getSettings } from "@/lib/settings";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: "Order details" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  // Checked here as well as in the layout: layouts don't re-run on every navigation (Next.js partial rendering)
  await requireAdminPage();
  const order = getOrderById(Number((await params).id));
  if (!order) notFound();
  const items = getOrderItems(order.id);
  const events = getOrderEvents(order.id);
  const settings = getSettings();
  const fullAddress = [order.address_line, order.landmark, order.city, order.pincode].filter(Boolean).join(", ");
  const firstName = order.customer_name.split(" ")[0];
  const copy = orderUpdateCopy(order.status, order, settings);
  const trackLink = `${siteUrl()}/order/${order.access_token}`;
  // WhatsApp message matching the current step, with the customer's live tracking link
  const waText = `Hi ${firstName}, ${copy.title.toLowerCase()}! ${copy.body}\n\nTrack your order live: ${trackLink}\n\n- ${settings.store_name}`;
  const pushDevices = (
    db()
      .prepare(
        "SELECT COUNT(DISTINCT endpoint) AS n FROM push_subscriptions WHERE order_id = ? OR (? IS NOT NULL AND user_id = ?)"
      )
      .get(order.id, order.user_id, order.user_id) as { n: number }
  ).n;
  const active = order.status !== "delivered" && order.status !== "cancelled";
  const refundRow = refundForOrder(order.id);
  const refund = refundRow ? getRefund(refundRow.id) : undefined;

  return (
    <>
      {order.status !== "delivered" && order.status !== "cancelled" && <AutoRefresh seconds={30} />}

      <div className="no-print">
        <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
          <ArrowLeft className="size-4" /> All orders
        </Link>
        <div className="mt-3 mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-mono text-3xl font-bold tracking-tight">{order.order_number}</h1>
              <StatusBadge status={order.status} fulfillment={order.fulfillment} />
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              Placed {formatDateTime(order.created_at)} via <span className="font-medium capitalize text-ink">{order.source}</span> ·{" "}
              {order.fulfillment === "pickup" ? "Self pickup" : "Home delivery"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={whatsappLink(order.customer_phone, waText)} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
              <MessageCircle className="size-4 text-leaf-600" /> WhatsApp
            </a>
            <a href={`tel:+91${order.customer_phone}`} className="btn btn-outline">
              <Phone className="size-4" /> Call
            </a>
            <PrintButton />
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <Panel title={`Items (${items.reduce((n, i) => n + i.quantity, 0)})`} bodyClassName="">
              <ul className="divide-y divide-line/60">
                {items.map((it) => (
                  <li key={it.id} className="flex items-center gap-4 px-5 py-3">
                    <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-sand">
                      <ProductImage src={it.image} alt="" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{it.name}</div>
                      <div className="text-xs text-ink-soft">
                        {inr(it.price)} each {it.unit ? `· ${it.unit}` : ""}
                      </div>
                    </div>
                    <div className="rounded-lg bg-sand px-2.5 py-1 text-sm font-bold">× {it.quantity}</div>
                    <div className="w-20 text-right font-semibold tabular-nums">{inr(it.line_total)}</div>
                  </li>
                ))}
              </ul>
              <dl className="space-y-1.5 border-t border-line/70 px-5 py-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-soft">Subtotal</dt>
                  <dd>{inr(order.subtotal)}</dd>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-leaf-600">
                    <dt>Coupon {order.coupon_code}</dt>
                    <dd>− {inr(order.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-ink-soft">Delivery</dt>
                  <dd>{order.delivery_fee ? inr(order.delivery_fee) : "Free"}</dd>
                </div>
                <div className="flex justify-between pt-1 text-base font-bold">
                  <dt>Total</dt>
                  <dd>{inr(order.total)}</dd>
                </div>
              </dl>
            </Panel>

            {order.notes && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
                <div className="font-semibold text-amber-900">Customer note</div>
                <p className="mt-1 text-amber-900/85">{order.notes}</p>
              </div>
            )}

            <Panel title="Activity">
              <ol className="space-y-4">
                {events.map((e) => (
                  <li key={e.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />
                    <div className="flex-1">
                      <div className="font-medium">
                        {e.status === "placed"
                          ? "Order placed"
                          : e.status === "note"
                            ? "Note"
                            : e.status === "payment"
                              ? "Payment"
                              : e.status === "refund"
                                ? "Refund"
                                : `Status → ${statusLabel(e.status, order.fulfillment)}`}
                      </div>
                      {e.note && e.note !== "Order placed" && <div className="text-ink-soft">{e.note}</div>}
                    </div>
                    <time className="shrink-0 text-xs text-ink-soft">{formatDateTime(e.created_at)}</time>
                  </li>
                ))}
              </ol>
              <div className="mt-5">
                <NoteForm id={order.id} />
              </div>
            </Panel>
          </div>

          <div className="space-y-6">
            <Panel title="Order status">
              <StatusControl id={order.id} status={order.status} fulfillment={order.fulfillment} />
              {order.fulfillment === "delivery" && (order.status === "out_for_delivery" || order.status === "delivered") && (
                <div className="mt-4">
                  <DeliveryPartnerInfo
                    id={order.id}
                    riderName={order.rider_name}
                    riderPhone={order.rider_phone}
                    etaText={order.eta_at ? `${order.status === "delivered" ? "Was expected" : "Customer sees: arriving by"} ${clockTime(order.eta_at)}` : null}
                    canEdit={order.status === "out_for_delivery"}
                  />
                </div>
              )}
              {active && (
                <div className="mt-4 rounded-2xl border border-line p-4 text-sm">
                  {pushDevices > 0 ? (
                    <p className="flex items-start gap-2 text-leaf-700">
                      <Bell className="mt-0.5 size-4 shrink-0" />
                      Customer gets live notifications on {pushDevices} device{pushDevices === 1 ? "" : "s"}. Every status change is sent automatically.
                    </p>
                  ) : (
                    <p className="flex items-start gap-2 text-ink-soft">
                      <BellOff className="mt-0.5 size-4 shrink-0" />
                      Customer hasn&apos;t turned on notifications. Their tracking page still updates live, or send this step on WhatsApp:
                    </p>
                  )}
                  <a
                    href={whatsappLink(order.customer_phone, waText)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Send "${copy.title}" with the tracking link on WhatsApp`}
                    className="btn btn-sm mt-3 h-auto w-full bg-[#25D366] py-2 text-center leading-snug whitespace-normal text-[#073b1c] hover:bg-[#3be07c]"
                  >
                    <MessageCircle className="size-4 shrink-0" /> Send this update on WhatsApp
                  </a>
                  <p className="mt-1.5 text-center text-xs text-ink-soft">&ldquo;{copy.title}&rdquo; + tracking link</p>
                </div>
              )}
            </Panel>

            <Panel title="Payment" action={<PaymentBadge status={order.payment_status} />}>
              <div className="mb-3 text-sm">
                <span className="text-ink-soft">Method: </span>
                <span className="font-semibold">{order.payment_method === "upi" ? "UPI (online)" : "Cash on delivery / at pickup"}</span>
                {order.upi_ref && <div className="mt-1 text-ink-soft">UPI ref: {order.upi_ref}</div>}
              </div>
              <PaymentControl id={order.id} paymentStatus={order.payment_status} />
              {order.status === "cancelled" && order.payment_method === "upi" && order.payment_status === "unpaid" && (
                <p className="mt-3 text-xs text-ink-soft">
                  If this customer&apos;s UPI payment arrives, mark it Paid. A full refund is then added to Refunds and the customer is told.
                </p>
              )}
            </Panel>

            {refund && (
              <Panel title="Refund" action={<span className={`chip ${REFUND_STATUS_META[refund.status].tone}`}>{REFUND_STATUS_META[refund.status].label}</span>}>
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-ink-soft">{REFUND_REASONS[refund.reason] ?? refund.reason}</span>
                    <span className="font-semibold">{inr(refund.approved_amount ?? refund.amount)}</span>
                  </div>
                  {refund.details && <p className="text-ink/80">{refund.details}</p>}
                  {refund.refund_to && <p className="text-ink-soft">To: <span className={`text-ink ${refund.refund_to.includes("@") ? "font-mono" : ""}`}>{refund.refund_to}</span></p>}
                  {(refund.status === "requested" || refund.status === "approved") && (
                    <p className="text-ink-soft">Promised by {shortDate(refund.due_at)}</p>
                  )}
                </div>
                <div className="mt-3">
                  <RefundControls
                    r={{
                      id: refund.id,
                      status: refund.status,
                      amount: refund.amount,
                      approved_amount: refund.approved_amount,
                      refund_to: refund.refund_to,
                      order_total: order.total,
                      order_number: order.order_number,
                      store_name: settings.store_name,
                    }}
                  />
                </div>
                <Link href="/admin/refunds" className="mt-3 block text-xs font-semibold text-brand-700 hover:underline">
                  All refunds →
                </Link>
              </Panel>
            )}

            <Panel title="Customer">
              <div className="space-y-2.5 text-sm">
                <div className="text-base font-semibold">{order.customer_name}</div>
                <a href={`tel:+91${order.customer_phone}`} className="flex items-center gap-2 hover:text-brand-700">
                  <Phone className="size-4 text-ink-soft" /> +91 {order.customer_phone}
                </a>
                {order.customer_email && (
                  <a href={`mailto:${order.customer_email}`} className="flex items-center gap-2 hover:text-brand-700">
                    <Mail className="size-4 text-ink-soft" /> {order.customer_email}
                  </a>
                )}
                {order.fulfillment === "delivery" ? (
                  <div className="flex gap-2">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-ink-soft" />
                    <div>
                      {fullAddress}
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                      >
                        Open in Maps <ExternalLink className="size-3" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-ink-soft">
                    <Store className="size-4" /> Customer will pick up
                  </div>
                )}
                {order.fulfillment === "delivery" && (
                  <div className="flex items-center gap-2 text-ink-soft">
                    <Bike className="size-4" /> Home delivery
                  </div>
                )}
              </div>
            </Panel>

            <div className="text-center">
              <DeleteOrderButton id={order.id} orderNumber={order.order_number} />
            </div>
          </div>
        </div>
      </div>

      {/* Printable invoice */}
      <div className="hidden text-sm text-black print:block">
        <div className="flex items-start justify-between border-b-2 border-black pb-4">
          <div>
            <div className="text-2xl font-bold">{settings.store_name}</div>
            <div>{settings.address}</div>
            <div>
              {settings.phone} · {settings.email}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold">INVOICE</div>
            <div className="font-mono">{order.order_number}</div>
            <div>{formatDateTime(order.created_at)}</div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-6">
          <div>
            <div className="font-bold">Bill to</div>
            <div>{order.customer_name}</div>
            <div>+91 {order.customer_phone}</div>
            {order.fulfillment === "delivery" ? <div>{fullAddress}</div> : <div>Self pickup</div>}
          </div>
          <div className="text-right">
            <div className="font-bold">Payment</div>
            <div>
              {order.payment_method === "upi" ? "UPI" : "Cash"} · {order.payment_status.toUpperCase()}
            </div>
          </div>
        </div>
        <table className="mt-6 w-full border-collapse">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-1.5">Item</th>
              <th className="py-1.5 text-right">Qty</th>
              <th className="py-1.5 text-right">Rate</th>
              <th className="py-1.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id} className="border-b border-gray-300">
                <td className="py-1.5">
                  {it.name} {it.unit ? `(${it.unit})` : ""}
                </td>
                <td className="py-1.5 text-right">{it.quantity}</td>
                <td className="py-1.5 text-right">{inr(it.price)}</td>
                <td className="py-1.5 text-right">{inr(it.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 ml-auto w-64 space-y-1">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{inr(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between">
              <span>Discount ({order.coupon_code})</span>
              <span>− {inr(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Delivery</span>
            <span>{inr(order.delivery_fee)}</span>
          </div>
          <div className="flex justify-between border-t border-black pt-1 text-base font-bold">
            <span>Total</span>
            <span>{inr(order.total)}</span>
          </div>
        </div>
        {order.notes && <p className="mt-6">Note: {order.notes}</p>}
        <p className="mt-10 text-center">Thank you for ordering from {settings.store_name}!</p>
      </div>
    </>
  );
}
