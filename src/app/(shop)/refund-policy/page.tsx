import { BadgeIndianRupee, CircleSlash, Clock3 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, PolicySection } from "@/components/shop/PolicyPage";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Return & Refund Policy",
  description: "Cancellations, returns and refunds: how to ask, what's covered, and when the money reaches you.",
  alternates: { canonical: "/refund-policy" },
};

const SECTIONS = [
  { id: "cancel", title: "Cancelling an order" },
  { id: "returns", title: "Returns" },
  { id: "covered", title: "When you get a refund" },
  { id: "not-covered", title: "When we can't refund" },
  { id: "how", title: "How to ask" },
  { id: "timeline", title: "When the money arrives" },
  { id: "contact", title: "Contact us" },
];

export default function RefundPolicyPage() {
  const s = getSettings();
  const days = s.refund_days || 3;
  const hours = s.refund_window_hours || 48;
  const facts = [
    { icon: BadgeIndianRupee, big: `${days} days`, text: `Approved refunds reach you within ${days} days of your request` },
    { icon: Clock3, big: `${hours} hours`, text: `Report a problem within ${hours} hours of delivery` },
    { icon: CircleSlash, big: "Free", text: "Cancel any time before the kitchen accepts your order" },
  ];
  return (
    <PolicyPage
      eyebrow="Our promise"
      title="Return & Refund Policy"
      settings={s}
      sections={SECTIONS}
      intro={
        <p>
          Everything we make is cooked fresh for your order. If something isn&apos;t right, tell us and we&apos;ll make it right with a refund or a fresh
          replacement.
        </p>
      }
    >
      <div className="mb-10 grid gap-3 sm:grid-cols-3">
        {facts.map((f) => {
          const Icon = f.icon;
          return (
            <div key={f.big} className="rounded-3xl border border-line/80 bg-white p-5 shadow-soft">
              <Icon className="size-6 text-gold-dark" />
              <div className="mt-2 font-display text-2xl font-semibold">{f.big}</div>
              <p className="mt-1 text-sm text-ink-soft">{f.text}</p>
            </div>
          );
        })}
      </div>

      <PolicySection id="cancel" title="Cancelling an order">
        <ul>
          <li>
            <strong>Before the kitchen accepts it:</strong> cancel free of charge from your order page (&ldquo;Cancel order&rdquo;). If you already paid by UPI,
            you get the full amount back.
          </li>
          <li>
            <strong>After the kitchen accepts it:</strong> we start cooking straight away, so we usually can&apos;t cancel. Call or WhatsApp us as soon as
            possible and we&apos;ll do our best.
          </li>
          <li>
            <strong>If we have to cancel</strong> (for example an item ran out, or we can&apos;t deliver to your address): you get a full refund automatically,
            with no need to ask.
          </li>
        </ul>
      </PolicySection>

      <PolicySection id="returns" title="Returns">
        <p>
          Because food is perishable, we can&apos;t take it back once it has been delivered. Instead, if there&apos;s a problem we refund you, or send a fresh
          replacement if you prefer. For sealed, long-life items such as thekua packs, tell us if a pack arrives opened or damaged and we&apos;ll replace or refund
          it.
        </p>
      </PolicySection>

      <PolicySection id="covered" title="When you get a refund">
        <ul>
          <li>An item is missing from your order.</li>
          <li>You received the wrong item.</li>
          <li>The food spilled or the packing was damaged.</li>
          <li>There&apos;s a quality problem: food that is spoiled, undercooked, or has something in it that shouldn&apos;t be there.</li>
          <li>Your order arrived very late, or never arrived.</li>
          <li>You paid for an order that was then cancelled, or you were charged twice.</li>
        </ul>
        <p>
          We refund the affected items. If the whole order was affected, we also refund the delivery fee. A discount from a coupon is taken off the refund,
          because you didn&apos;t pay that part.
        </p>
      </PolicySection>

      <PolicySection id="not-covered" title="When we can't refund">
        <ul>
          <li>You simply didn&apos;t like the taste. (Tell us anyway, we love feedback!)</li>
          <li>The address or phone number given was wrong, or nobody was available to receive the order.</li>
          <li>The problem is reported more than {hours} hours after delivery.</li>
          <li>Coupons, discounts and referral rewards can&apos;t be exchanged for cash.</li>
        </ul>
      </PolicySection>

      <PolicySection id="how" title="How to ask">
        <ul>
          <li>
            <strong>Online:</strong> open your order (from the link we sent, or <Link href="/account/orders">My account → Orders</Link>) and tap{" "}
            <strong>Request a refund</strong>. Choose what went wrong, the amount, and the UPI ID where we should send the money.
          </li>
          <li>
            <strong>On WhatsApp or by phone:</strong> send us your order number and a photo of the problem.
          </li>
        </ul>
        <p>A photo helps a lot with missing, wrong, damaged or quality problems, and lets us approve faster.</p>
      </PolicySection>

      <PolicySection id="timeline" title="When the money arrives">
        <ul>
          <li>We check every request within 24 hours, and you get a notification when it&apos;s approved or if we need more details.</li>
          <li>
            <strong>Once approved, the money reaches you within {days} days of your request</strong>. You can follow every step on your order page.
          </li>
          <li>UPI payments are refunded to the UPI account you paid from, or the UPI ID you give us.</li>
          <li>Cash on delivery orders are refunded to the UPI ID you give us.</li>
          <li>After we send it, banks can take a few hours to show the money in your account.</li>
        </ul>
      </PolicySection>
    </PolicyPage>
  );
}
