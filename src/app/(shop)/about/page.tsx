import { ArrowRight, Flame, Heart, Leaf, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GALLERY, Photo } from "@/components/shop/Photo";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Our story",
  description: "How we make litti chokha, malpua and thekua the traditional Bihari way, and how we pack them.",
};

const PACKS = [
  { src: "/images/packaging/thekua.webp", w: 1300, h: 604, t: "Chhath Special Thekua box", hi: "ठेकुआ", d: "Maroon and gold with a Madhubani border. Holds 500 g, made for gifting." },
  { src: "/images/packaging/litti.webp", w: 1090, h: 535, t: "Litti Chokha meal box", hi: "लिट्टी चोखा", d: "Sturdy kraft box with a maroon sleeve that seals it shut, so it arrives hot." },
  { src: "/images/packaging/malpua.webp", w: 1140, h: 560, t: "Malpua box", hi: "मालपुआ", d: "Saffron and cream, with a grease-proof lining. Fits 10 malpua." },
  { src: "/images/packaging/pouch.webp", w: 503, h: 841, t: "Thekua pouch", hi: "गुड़ ठेकुआ", d: "Resealable kraft pouch with a window. Keeps thekua crisp for 15 days." },
  { src: "/images/packaging/bag.webp", w: 720, h: 990, t: "Carry bag", hi: "अनोखा अल्पाहार", d: "Every order goes out in our maroon carry bag with gold rope handles." },
];

export default function AboutPage() {
  const s = getSettings();
  return (
    <>
      <section className="relative isolate overflow-hidden bg-maroon-deep text-cream">
        <div className="bg-motif absolute inset-0 -z-10 opacity-[0.07]" aria-hidden />
        <div className="container-x grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-24">
          <div className="animate-fade-up">
            <p className="font-hindi text-2xl text-gold">हमारी कहानी</p>
            <h1 className="mt-2 font-display text-5xl font-semibold tracking-tight sm:text-6xl">Our story</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream/75">
              {s.store_name} started with one idea: the litti, malpua and thekua we grew up with in Bihar should taste the same
              wherever you are. So we cook them the slow way, on coal and in desi ghee, and pack them like a gift.
            </p>
            <Link href="/menu" className="btn btn-lg mt-8 bg-gold font-bold text-maroon-deep hover:bg-gold-light">
              See the menu <ArrowRight className="size-5" />
            </Link>
          </div>
          <div className="mx-auto w-full max-w-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-stacked-light.svg" alt={`${s.store_name} logo`} width={1000} height={960} className="w-full" />
          </div>
        </div>
      </section>

      <section className="container-x py-16">
        <div className="overflow-hidden rounded-[2rem] shadow-lift ring-1 ring-black/5">
          <video
            className="aspect-video w-full bg-black object-cover"
            src="/video/brand-film.mp4"
            poster="/video/brand-film-poster.jpg"
            controls
            muted
            playsInline
            preload="metadata"
            aria-label={`${s.store_name} brand film`}
          />
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            { icon: Heart, t: "Family recipes", d: "Sattu masala, chokha and thekua dough made the way our grandmothers taught us." },
            { icon: Flame, t: "Cooked on coal", d: "Litti is roasted over an angeethi for the smoky crust, then dipped in ghee." },
            { icon: Leaf, t: "Honest ingredients", d: "Whole wheat, local gud, pure desi ghee. No preservatives, ever." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-3xl border border-line/70 bg-white p-6 shadow-soft">
              <div className="grid size-12 place-items-center rounded-2xl bg-maroon text-gold">
                <Icon className="size-6" />
              </div>
              <h2 className="mt-4 font-display text-xl font-semibold">{t}</h2>
              <p className="mt-1 text-ink-soft">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-gradient-to-b from-sand to-cream py-16">
        <div className="container-x">
          <div className="max-w-2xl">
            <p className="eyebrow">Packaging</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Packed with as much care as it&apos;s cooked</h2>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {PACKS.map((p) => (
              <div key={p.t} className="flex flex-col rounded-3xl border border-line/70 bg-white p-6 shadow-soft">
                <div className="grid h-52 place-items-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.src} alt={p.t} width={p.w} height={p.h} loading="lazy" className="max-h-52 w-auto max-w-full drop-shadow-xl" />
                </div>
                <p className="mt-4 font-hindi text-lg leading-none text-brand-700">{p.hi}</p>
                <h3 className="mt-1 font-display text-xl font-semibold">{p.t}</h3>
                <p className="mt-1 text-sm text-ink-soft">{p.d}</p>
              </div>
            ))}
            <div className="flex flex-col justify-center rounded-3xl bg-maroon p-6 text-cream shadow-soft">
              <Sparkles className="size-7 text-gold" />
              <h3 className="mt-4 font-display text-xl font-semibold">Ordering for a festival or event?</h3>
              <p className="mt-1 text-sm text-cream/75">We do bulk gift boxes for Chhath, Holi, Diwali, weddings and offices.</p>
              <Link href="/menu?category=thekua" className="btn mt-5 w-fit bg-gold font-bold text-maroon-deep hover:bg-gold-light">
                Shop gift packs <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="container-x py-16">
        <p className="eyebrow">From our kitchen</p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Gallery</h2>
        <div className="mt-8 columns-2 gap-4 sm:columns-3 lg:columns-4 [&>figure]:mb-4">
          {GALLERY.map((g) => (
            <figure key={g.name} className="break-inside-avoid overflow-hidden rounded-2xl bg-sand shadow-soft">
              <Photo name={g.name} alt={g.en} className="h-auto" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" />
              <figcaption className="flex items-baseline justify-between gap-2 px-3 py-2 text-xs">
                <span className="font-semibold text-ink">{g.en}</span>
                <span className="font-hindi text-sm text-brand-700">{g.hi}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-6 text-xs text-ink-soft">
          Photos by Wikimedia Commons contributors. See{" "}
          <Link href="/credits" className="underline">
            photo credits
          </Link>
          .
        </p>
      </section>
    </>
  );
}
