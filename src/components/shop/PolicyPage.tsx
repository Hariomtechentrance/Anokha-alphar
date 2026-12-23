import { Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import type { Settings } from "@/lib/types";

export const POLICY_UPDATED = "13 December 2026";

/** Shared layout for the legal pages: title, contents list and the store's contact card. */
export function PolicyPage({
  eyebrow,
  title,
  intro,
  sections,
  settings,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: React.ReactNode;
  sections: { id: string; title: string }[];
  settings: Settings;
  children: React.ReactNode;
}) {
  return (
    <div className="pb-16">
      <header className="relative overflow-hidden bg-maroon-deep text-cream">
        <div className="bg-motif absolute inset-0 opacity-[0.07]" aria-hidden />
        <div className="container-x relative max-w-5xl py-12 sm:py-16">
          <p className="text-xs font-bold tracking-[0.2em] text-gold uppercase">{eyebrow}</p>
          <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">{title}</h1>
          <div className="mt-4 max-w-2xl text-cream/80">{intro}</div>
          <p className="mt-4 text-xs text-cream/60">Last updated {POLICY_UPDATED}</p>
        </div>
        <div className="border-tri h-3" aria-hidden />
      </header>
      <div className="container-x mt-10 grid max-w-5xl gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <nav aria-label="On this page" className="text-sm">
            <p className="font-semibold">On this page</p>
            <ol className="mt-3 space-y-2 border-l border-line pl-4 text-ink-soft">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="hover:text-brand-700">
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="mt-6 hidden space-y-1 text-xs text-ink-soft lg:block">
            <Link href="/privacy" className="block hover:text-ink">Privacy Policy</Link>
            <Link href="/refund-policy" className="block hover:text-ink">Return &amp; Refund Policy</Link>
            <Link href="/terms" className="block hover:text-ink">Terms of Service</Link>
          </div>
        </aside>
        <article className="policy min-w-0">
          {children}
          <section id="contact" className="mt-12 scroll-mt-28 rounded-3xl bg-sand/60 p-6">
            <h2 className="font-display text-2xl font-semibold">Contact us</h2>
            <p className="mt-2 text-ink-soft">{settings.store_name}</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-brand-700" /> {settings.address}
              </li>
              <li className="flex gap-2">
                <Phone className="mt-0.5 size-4 shrink-0 text-brand-700" />
                <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="hover:underline">{settings.phone}</a>
              </li>
              <li className="flex gap-2">
                <Mail className="mt-0.5 size-4 shrink-0 text-brand-700" />
                <a href={`mailto:${settings.email}`} className="hover:underline">{settings.email}</a>
              </li>
            </ul>
            {settings.fssai_number && <p className="mt-3 text-xs text-ink-soft">FSSAI Lic. No. {settings.fssai_number}</p>}
          </section>
        </article>
      </div>
    </div>
  );
}

export function PolicySection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-b border-line/70 py-8 first:pt-0">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-ink/85">{children}</div>
    </section>
  );
}
