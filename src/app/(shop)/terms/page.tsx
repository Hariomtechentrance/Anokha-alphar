import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, PolicySection } from "@/components/shop/PolicyPage";
import { inr } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The rules for ordering, accounts, delivery, coupons and referrals.",
  alternates: { canonical: "/terms" },
};

const SECTIONS = [
  { id: "accounts", title: "Your account" },
  { id: "orders", title: "Orders and prices" },
  { id: "delivery", title: "Delivery and pickup" },
  { id: "payment", title: "Payment" },
  { id: "referrals", title: "Coupons and Refer & earn" },
  { id: "refunds", title: "Cancellations and refunds" },
  { id: "food", title: "Food safety and allergies" },
  { id: "liability", title: "Our responsibility" },
  { id: "law", title: "Law and disputes" },
  { id: "contact", title: "Contact us" },
];

export default function TermsPage() {
  const s = getSettings();
  return (
    <PolicyPage
      eyebrow="The fine print"
      title="Terms of Service"
      settings={s}
      sections={SECTIONS}
      intro={<p>These terms apply when you use this website or order from {s.store_name}. By ordering or creating an account, you agree to them.</p>}
    >
      <PolicySection id="accounts" title="Your account">
        <ul>
          <li>You sign up once with your name, email and mobile number, and confirm the number with a one-time code. One account per person.</li>
          <li>After that you log in with Google or a code sent to your mobile. Never share these codes: we will never ask you for one.</li>
          <li>Keep your details correct, so we can reach you about your order. You&apos;re responsible for orders placed from your account.</li>
          <li>We may suspend accounts used for fraud or misuse.</li>
        </ul>
      </PolicySection>

      <PolicySection id="orders" title="Orders and prices">
        <ul>
          <li>Prices are in Indian rupees. The total you see at checkout, including any delivery fee and discount, is what you pay.</li>
          <li>Pictures show a serving suggestion; the real dish can look a little different.</li>
          <li>Your order is confirmed when the kitchen accepts it. If an item runs out, we&apos;ll call you to change it or cancel with a full refund.</li>
          {s.min_order > 0 && <li>The minimum order value is {inr(s.min_order)}.</li>}
        </ul>
      </PolicySection>

      <PolicySection id="delivery" title="Delivery and pickup">
        <ul>
          <li>
            Delivery times shown ({s.delivery_eta}) and the &ldquo;arriving by&rdquo; time on your order page are estimates; traffic and weather can delay
            orders.
          </li>
          <li>
            {s.free_delivery_above > 0
              ? `Delivery is free on orders above ${inr(s.free_delivery_above)}; otherwise a fee of ${inr(s.delivery_fee)} applies.`
              : `A delivery fee of ${inr(s.delivery_fee)} applies.`}
          </li>
          <li>Please make sure someone is available at the address and phone number you give us.</li>
          {s.enable_pickup && <li>For pickup orders, collect from {s.address} once your order page says it&apos;s ready.</li>}
        </ul>
      </PolicySection>

      <PolicySection id="payment" title="Payment">
        <ul>
          {s.enable_cod && <li>Cash on delivery: pay the delivery partner (or at the counter for pickup).</li>}
          {s.enable_upi && <li>UPI: you pay directly to our UPI ID from your UPI app. Please keep the payment reference until your order is delivered.</li>}
        </ul>
      </PolicySection>

      <PolicySection id="referrals" title="Coupons and Refer & earn">
        <ul>
          <li>One coupon per order. Coupons have their own conditions (minimum order, expiry, first order only) shown with the coupon.</li>
          <li>Coupons and rewards can&apos;t be exchanged for cash or transferred.</li>
          {s.referral_enabled && (
            <>
              <li>
                Refer &amp; earn: a friend who signs up with your code gets {inr(s.referral_friend_reward)} off their first order
                {s.referral_min_order ? ` above ${inr(s.referral_min_order)}` : ""}. When that first order is delivered, you get a{" "}
                {inr(s.referral_reward)} coupon.
              </li>
              <li>Rewards are only for genuine new customers whose mobile number has never ordered from us before.</li>
              <li>Referring yourself, or using fake accounts or numbers, cancels the rewards.</li>
            </>
          )}
          <li>We may change or end any offer, but coupons already in your account stay valid until they expire.</li>
        </ul>
      </PolicySection>

      <PolicySection id="refunds" title="Cancellations and refunds">
        <p>
          You can cancel free of charge before the kitchen accepts your order. For everything else, see our <Link href="/refund-policy">Return &amp; Refund Policy</Link>:
          approved refunds reach you within {s.refund_days || 3} days of your request.
        </p>
      </PolicySection>

      <PolicySection id="food" title="Food safety and allergies">
        <p>
          Our food is vegetarian. It contains wheat (gluten), milk and ghee (dairy), jaggery and sugar, and some items contain nuts and coconut. We cook everything in
          one kitchen, so we can&apos;t promise any item is free of traces of these. Please tell us about any allergy in the order notes before you order.
        </p>
        <p>Eat cooked food within a few hours of delivery. Thekua keeps for about 15 days in an airtight container.</p>
      </PolicySection>

      <PolicySection id="liability" title="Our responsibility">
        <p>
          We cook with care and follow food-safety rules. As far as the law allows, our responsibility for any order is limited to the amount you paid for it.
          Nothing in these terms takes away your rights under the Consumer Protection Act, 2019.
        </p>
      </PolicySection>

      <PolicySection id="law" title="Law and disputes">
        <p>
          These terms follow the laws of India. If there&apos;s a problem, please talk to us first; most things are sorted out with a phone call. Any dispute
          will be handled by the courts where our kitchen is located.
        </p>
        <p>
          Your personal data is handled as described in our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </PolicySection>
    </PolicyPage>
  );
}
