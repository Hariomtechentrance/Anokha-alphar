// Customer-facing wording for every step of an order. Used for push notifications, the bell and the tracking page.
import { inr } from "./format";
import { shortDate } from "./refund-copy";
import type { Fulfillment, OrderStatus } from "./types";

export type UpdateKind = OrderStatus | "placed";

type OrderLike = {
  order_number: string;
  fulfillment: Fulfillment;
  rider_name?: string | null;
  eta_at?: string | null;
};

/** "7:42 PM" in India time (formatted by hand so server and browser always agree) */
export function clockTime(iso: string) {
  const ist = new Date(new Date(iso).getTime() + 330 * 60_000);
  const h = ist.getUTCHours();
  const m = ist.getUTCMinutes();
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export function orderUpdateCopy(
  kind: UpdateKind,
  o: OrderLike,
  store: { store_name: string; address?: string },
  refund?: { amount: number; approved_amount: number | null; due_at: string; status: string } | null
) {
  const pickup = o.fulfillment === "pickup";
  const eta = o.eta_at ? clockTime(o.eta_at) : null;
  switch (kind) {
    case "placed":
    case "pending":
      return {
        title: "Order placed",
        body: `We've sent order ${o.order_number} to the ${store.store_name} kitchen. You'll get an update as soon as it's accepted.`,
      };
    case "confirmed":
      return {
        title: "Order accepted",
        body: pickup
          ? `${store.store_name} has accepted your order and will start preparing it now.`
          : `${store.store_name} has accepted your order. It will be prepared fresh and handed over to our delivery partner soon.`,
      };
    case "preparing":
      return {
        title: "Your food is being prepared",
        body: pickup
          ? `Our kitchen is preparing order ${o.order_number}. We'll tell you the moment it's ready to pick up.`
          : `Our kitchen is preparing order ${o.order_number}. We'll hand it over to our delivery partner soon.${eta ? ` Expected by ${eta}.` : ""}`,
      };
    case "out_for_delivery":
      return pickup
        ? {
            title: "Ready for pickup",
            body: `Order ${o.order_number} is packed and waiting for you${store.address ? ` at ${store.address}` : ""}.`,
          }
        : {
            title: "Handed over to delivery partner",
            body: `${o.rider_name ? o.rider_name : "Our delivery partner"} has picked up your order and is on the way.${eta ? ` Arriving by ${eta}.` : ""}`,
          };
    case "delivered":
      return {
        title: pickup ? "Order picked up" : "Order delivered",
        body: `Enjoy your meal! Thank you for ordering from ${store.store_name}.`,
      };
    case "cancelled":
      return {
        title: "Order cancelled",
        body:
          refund && refund.status !== "rejected"
            ? `Order ${o.order_number} was cancelled. Your ${inr(refund.approved_amount ?? refund.amount)} refund ${refund.status === "refunded" ? "has been sent" : `will reach you by ${shortDate(refund.due_at)}`}.`
            : `Order ${o.order_number} was cancelled. If you paid online, we'll refund you. Please call us if you have any questions.`,
      };
  }
}

/** Steps shown on the tracking page, in order. */
export function trackingSteps(fulfillment: Fulfillment) {
  const pickup = fulfillment === "pickup";
  return [
    { key: "pending", label: "Order placed", hint: "Waiting for the kitchen to accept" },
    { key: "confirmed", label: "Order accepted", hint: "The kitchen has your order" },
    { key: "preparing", label: "Being prepared", hint: pickup ? "Cooking fresh for you" : "Cooking fresh, then handed to a delivery partner" },
    {
      key: "out_for_delivery",
      label: pickup ? "Ready for pickup" : "Handed over to delivery partner",
      hint: pickup ? "Packed and waiting at the counter" : "On the way to you",
    },
    { key: "delivered", label: pickup ? "Picked up" : "Delivered", hint: "Enjoy your meal!" },
  ] as const;
}

/** Upper bound in minutes from a setting like "45–60 min" (falls back to 45). */
export function etaMinutesFromSetting(text: string) {
  const nums = (text.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0 && n < 600);
  return nums.length ? Math.max(...nums) : 45;
}
