import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, PolicySection } from "@/components/shop/PolicyPage";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What personal data we collect when you order, why, who we share it with, and your rights.",
  alternates: { canonical: "/privacy" },
};

const SECTIONS = [
  { id: "collect", title: "What we collect" },
  { id: "use", title: "Why we use it" },
  { id: "share", title: "Who we share it with" },
  { id: "cookies", title: "Cookies and your device" },
  { id: "keep", title: "How long we keep it" },
  { id: "rights", title: "Your rights" },
  { id: "security", title: "Keeping it safe" },
  { id: "children", title: "Children" },
  { id: "changes", title: "Changes to this policy" },
  { id: "contact", title: "Contact & grievances" },
];

export default function PrivacyPage() {
  const s = getSettings();
  return (
    <PolicyPage
      eyebrow="Your data"
      title="Privacy Policy"
      settings={s}
      sections={SECTIONS}
      intro={
        <p>
          {s.store_name} (&ldquo;we&rdquo;) runs this website to take food orders. This policy explains what personal data we collect, why, and the choices you
          have. We follow India&apos;s Digital Personal Data Protection Act, 2023. In short: we only collect what we need to cook and deliver your order, we
          never sell your data, and you can delete your account at any time.
        </p>
      }
    >
      <PolicySection id="collect" title="What we collect">
        <ul>
          <li>
            <strong>Account details:</strong> your name, email address and mobile number when you sign up. We confirm the number with a one-time code (OTP).
          </li>
          <li>
            <strong>Google sign-in:</strong> if you choose &ldquo;Continue with Google&rdquo;, Google shares your name, email address and profile photo with us. We
            never see your Google password, contacts or emails.
          </li>
          <li>
            <strong>Order details:</strong> what you order, your delivery address, landmark and notes, how you paid, and any UPI reference you share with us.
          </li>
          <li>
            <strong>Refund requests:</strong> what went wrong and the UPI ID where you&apos;d like the money sent.
          </li>
          <li>
            <strong>Refer &amp; earn:</strong> which friend invited you (or whom you invited), so we can give out the right rewards.
          </li>
          <li>
            <strong>Notifications:</strong> if you turn on order notifications, your browser gives us a subscription address for this device. It doesn&apos;t
            identify you by itself.
          </li>
          <li>
            <strong>Messages and calls:</strong> what you tell us on WhatsApp, phone or email about an order.
          </li>
        </ul>
        <p>We don&apos;t collect your card details or UPI PIN. UPI payments happen inside your UPI app, directly to our UPI ID.</p>
      </PolicySection>

      <PolicySection id="use" title="Why we use it">
        <ul>
          <li>To prepare, deliver and support your orders, and to call you if the delivery partner can&apos;t find you.</li>
          <li>To log you in securely (OTP and Google sign-in) and keep you logged in.</li>
          <li>To send you order updates: accepted, being prepared, handed over to the delivery partner, delivered, and refund updates.</li>
          <li>To handle cancellations and refunds, and to give coupons and referral rewards.</li>
          <li>To prevent fraud and misuse (for example, fake accounts claiming referral rewards).</li>
          <li>To keep the accounting and tax records the law requires.</li>
        </ul>
        <p>
          We don&apos;t send marketing messages unless you ask for them, and we don&apos;t use advertising trackers. By creating an account or placing an order,
          you agree to us using your data for these purposes. You can withdraw that consent by deleting your account (see Your rights).
        </p>
      </PolicySection>

      <PolicySection id="share" title="Who we share it with">
        <p>We share only what each party needs:</p>
        <ul>
          <li>
            <strong>Delivery partners:</strong> your name, mobile number and delivery address, to bring your order.
          </li>
          <li>
            <strong>Our SMS provider:</strong> your mobile number and the one-time code, to text it to you.
          </li>
          <li>
            <strong>Google:</strong> only when you use Google sign-in.
          </li>
          <li>
            <strong>Your browser&apos;s notification service</strong> (for example Google or Mozilla): the update text, to show it on your device.
          </li>
          <li>
            <strong>Our hosting provider,</strong> which stores the website and its database for us.
          </li>
          <li>
            <strong>Authorities,</strong> when the law requires it.
          </li>
        </ul>
        <p>We never sell or rent your personal data.</p>
      </PolicySection>

      <PolicySection id="cookies" title="Cookies and your device">
        <ul>
          <li>
            <strong>Login cookie</strong> (<code>aa_session</code>): keeps you logged in for up to 30 days.
          </li>
          <li>
            <strong>Referral cookie</strong> (<code>aa_ref</code>): remembers a friend&apos;s referral code for 30 days after you open their link.
          </li>
          <li>
            <strong>Your browser&apos;s storage:</strong> your cart and the delivery details from your last order stay on your device, to make the next
            checkout faster. Clearing your browser data removes them.
          </li>
        </ul>
        <p>We don&apos;t use advertising or tracking cookies.</p>
      </PolicySection>

      <PolicySection id="keep" title="How long we keep it">
        <ul>
          <li>Account details: until you delete your account.</li>
          <li>Order and payment records: as long as Indian tax and accounting laws require, even if you delete your account.</li>
          <li>One-time login codes: deleted within 24 hours.</li>
          <li>Notification subscriptions: removed when they stop working, or when you delete your account.</li>
        </ul>
      </PolicySection>

      <PolicySection id="rights" title="Your rights">
        <p>Under the Digital Personal Data Protection Act, 2023 you can:</p>
        <ul>
          <li>
            <strong>See and correct</strong> your details: in <Link href="/account/profile">My account → Profile</Link>, or by asking us.
          </li>
          <li>
            <strong>Delete your account:</strong> in <Link href="/account/profile">My account → Profile → Delete my account</Link>. Order records we must keep
            by law stay, but are no longer linked to you.
          </li>
          <li>
            <strong>Withdraw consent</strong> at any time, by deleting your account or turning off notifications in your browser.
          </li>
          <li>
            <strong>Nominate someone</strong> to exercise these rights for you if you can&apos;t.
          </li>
          <li>
            <strong>Raise a grievance</strong> with us (details below). If you&apos;re not happy with our answer, you can complain to the Data Protection Board
            of India.
          </li>
        </ul>
      </PolicySection>

      <PolicySection id="security" title="Keeping it safe">
        <p>
          The website uses encrypted connections (https). Login codes and passwords are stored only in scrambled (hashed) form, and only the people who run the
          kitchen can see order details. No system is perfectly secure, but if we ever have a data breach that affects you, we&apos;ll tell you and the Data
          Protection Board as the law requires.
        </p>
      </PolicySection>

      <PolicySection id="children" title="Children">
        <p>Accounts are for people aged 18 and over. Younger customers should ask a parent or guardian to order for them.</p>
      </PolicySection>

      <PolicySection id="changes" title="Changes to this policy">
        <p>If we change this policy we&apos;ll update the date at the top, and tell account holders about important changes.</p>
        <p>
          <strong>Grievance officer:</strong> the owner of {s.store_name}. Write to <a href={`mailto:${s.email}`}>{s.email}</a> or call {s.phone}. We reply
          as soon as we can, and within 30 days at the latest.
        </p>
      </PolicySection>
    </PolicyPage>
  );
}
