import type { Metadata } from "next";
import Link from "next/link";
import { DeleteAccount, GoogleSection, PhoneSection, ProfileForm } from "@/components/shop/account/ProfileForms";
import { requireCustomerPage } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { googleClientId } from "@/lib/google";

export const metadata: Metadata = { title: "My profile" };

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default async function ProfilePage() {
  const user = await requireCustomerPage("/account/profile");
  return (
    <div className="space-y-6">
      <Section title="Your details" hint="Used on your orders and receipts.">
        <ProfileForm name={user.name} email={user.email} />
      </Section>
      <Section title="Mobile number" hint="You log in with a code sent to this number, and our delivery partner calls it.">
        <PhoneSection phone={user.phone} verified={!!user.phone_verified_at} />
      </Section>
      {user.role === "customer" && (
        <Section title="Log in with Google">
          <GoogleSection linked={!!user.google_sub} clientId={googleClientId()} canUnlink={!!user.phone} />
        </Section>
      )}
      {user.role === "customer" && (
        <Section title="Privacy" hint={`Member since ${formatDate(user.created_at)}.`}>
          <p className="mb-4 text-sm text-ink-soft">
            Read how we use your data in our{" "}
            <Link href="/privacy" className="font-semibold text-brand-700 underline">
              Privacy Policy
            </Link>
            . You can delete your account at any time.
          </p>
          <DeleteAccount />
        </Section>
      )}
    </div>
  );
}
