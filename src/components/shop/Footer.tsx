import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui/bits";
import { whatsappLink } from "@/lib/format";
import type { Settings } from "@/lib/types";

export function Footer({ settings }: { settings: Settings }) {
  return (
    <footer className="relative mt-24 overflow-hidden bg-maroon-deep text-brand-100">
      <div className="bg-motif absolute inset-0 opacity-[0.06]" aria-hidden />
      <div className="border-tri relative opacity-70" aria-hidden />
      <div className="container-x relative grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Logo name={settings.store_name} light className="h-16" />
          <p className="mt-4 font-hindi text-2xl text-gold">अनोखा अल्पाहार</p>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-brand-100/75">
            {settings.tagline}. Traditional recipes from Bihar, made fresh in small batches with pure desi ghee, sattu and gud.
          </p>
          {settings.whatsapp && (
            <a
              href={whatsappLink(settings.whatsapp, `Hi ${settings.store_name}! I'd like to place an order.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn mt-6 bg-[#25D366] text-[#073b1c] hover:bg-[#3be07c]"
            >
              <MessageCircle className="size-4" /> Order on WhatsApp
            </a>
          )}
        </div>

        <div>
          <h3 className="font-display text-lg font-semibold text-gold-light">Explore</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {[
              ["/menu", "Full menu"],
              ["/menu?category=litti-chokha", "Litti Chokha"],
              ["/menu?category=malpua", "Malpua"],
              ["/menu?category=thekua", "Thekua"],
              ["/track", "Track your order"],
              ["/account", "My account"],
              ["/about", "Our story"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="text-brand-100/75 transition hover:text-white">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-display text-lg font-semibold text-gold-light">Visit &amp; contact</h3>
          <ul className="mt-4 space-y-3 text-sm text-brand-100/75">
            {settings.address && (
              <li className="flex gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold" /> {settings.address}
              </li>
            )}
            {settings.phone && (
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 size-4 shrink-0 text-gold" />
                <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="hover:text-white">
                  {settings.phone}
                </a>
              </li>
            )}
            {settings.email && (
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-gold" />
                <a href={`mailto:${settings.email}`} className="hover:text-white">
                  {settings.email}
                </a>
              </li>
            )}
            {settings.hours && (
              <li className="flex gap-2.5">
                <Clock className="mt-0.5 size-4 shrink-0 text-gold" /> {settings.hours}
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="relative border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-xs text-brand-100/60 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {settings.store_name}. Made with love &amp; ghee in Bihar.
          </p>
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>100% vegetarian · Freshly prepared</span>
            {settings.fssai_number && <span>FSSAI Lic. No. {settings.fssai_number}</span>}
            {[
              ["/privacy", "Privacy"],
              ["/refund-policy", "Refunds & returns"],
              ["/terms", "Terms"],
              ["/credits", "Photo credits"],
            ].map(([href, label]) => (
              <Link key={href} href={href} className="underline-offset-2 hover:text-white hover:underline">
                {label}
              </Link>
            ))}
          </p>
        </div>
      </div>
    </footer>
  );
}
