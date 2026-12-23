import { ArrowRight, Clock, Flame, Gift, Heart, Leaf, MessageCircle, Package, Play, ShieldCheck, Star, Truck } from "lucide-react";
import Link from "next/link";
import { GALLERY, Photo } from "@/components/shop/Photo";
import { ProductCard } from "@/components/shop/ProductCard";
import { listCategories, listProducts } from "@/lib/catalog";
import { inr, whatsappLink } from "@/lib/format";
import { getSettings } from "@/lib/settings";

const CATEGORY_ART: Record<string, { photo: string; hi: string; blurb: string }> = {
  "litti-chokha": { photo: "ghee-litti", hi: "लिट्टी चोखा", blurb: "Coal-roasted, ghee-dipped, sattu-stuffed" },
  malpua: { photo: "malpua-mawa", hi: "मालपुआ", blurb: "Soft, syrupy and festive" },
  thekua: { photo: "thekua-chhath", hi: "ठेकुआ", blurb: "Crunchy gud & wheat cookies" },
  combos: { photo: "litti-leaf", hi: "कॉम्बो", blurb: "A bit of everything" },
};

// Hero mosaic: a 4×4 grid filled by 8 photos
const MOSAIC: { name: string; alt: string; cls: string; delay: string }[] = [
  { name: "ghee-litti", alt: "Litti dipped in ghee with chokha", cls: "col-span-2 row-span-2", delay: "0s" },
  { name: "malpua-rabri", alt: "Malpua topped with rabri", cls: "col-span-2", delay: "-4s" },
  { name: "thekua-chhath", alt: "Thekua on a banana leaf", cls: "", delay: "-8s" },
  { name: "chokha", alt: "Bowls of chokha", cls: "", delay: "-2s" },
  { name: "litti-coal", alt: "Litti roasting over coal", cls: "row-span-2", delay: "-6s" },
  { name: "malpua-mawa", alt: "A plate of mawa malpua", cls: "col-span-2 row-span-2", delay: "-10s" },
  { name: "thekua-pattern", alt: "Hand-pressed thekua", cls: "", delay: "-3s" },
  { name: "malpua-syrup", alt: "Malpua soaking in syrup", cls: "", delay: "-7s" },
];

const PACKAGING = [
  { src: "/images/packaging/thekua.webp", t: "Chhath Special gift box", d: "Maroon & gold, for festivals and gifting", w: 1300, h: 604 },
  { src: "/images/packaging/litti.webp", t: "Litti Chokha meal box", d: "Kraft box with a sealed maroon sleeve", w: 1090, h: 535 },
  { src: "/images/packaging/malpua.webp", t: "Malpua box", d: "Saffron & cream, holds 10 pieces", w: 1140, h: 560 },
];

export default function HomePage() {
  const settings = getSettings();
  const categories = listCategories();
  // Featured items first, topped up with other available dishes so the grid fills whole rows of 4
  const available = listProducts({ onlyAvailable: true });
  const picked = [...available.filter((p) => p.is_featured), ...available.filter((p) => !p.is_featured)];
  const featured = picked.slice(0, picked.length >= 8 ? 8 : Math.min(4, picked.length));
  const fromPrice = available.length ? Math.min(...available.map((p) => p.price)) : null;
  const waLink = settings.whatsapp
    ? whatsappLink(settings.whatsapp, `Hi ${settings.store_name}! I'd like to place an order.`)
    : null;

  return (
    <>
      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-maroon-deep text-cream">
        <div className="bg-motif absolute inset-0 -z-10 opacity-[0.07]" aria-hidden />
        <div
          className="absolute -top-48 -left-40 -z-10 size-[640px] rounded-full bg-[radial-gradient(closest-side,rgba(212,162,74,0.28),transparent)]"
          aria-hidden
        />
        <div
          className="absolute -right-56 -bottom-64 -z-10 size-[760px] rounded-full bg-[radial-gradient(closest-side,rgba(227,134,44,0.22),transparent)]"
          aria-hidden
        />

        <div className="container-x grid items-center gap-10 pt-6 pb-16 sm:pt-10 lg:grid-cols-[1fr_1.08fr] lg:gap-14 lg:pt-16 lg:pb-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-white/5 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-gold-light backdrop-blur">
              <Star className="size-3.5 fill-gold text-gold" /> Authentic Bihari kitchen · Made by hand
            </span>
            <p className="mt-6 font-hindi text-2xl text-gold sm:text-3xl">बिहार का असली स्वाद</p>
            <h1 className="mt-2 font-display text-[2.75rem] leading-[1.02] font-semibold tracking-tight text-balance sm:text-6xl lg:text-[4.5rem]">
              Bihar ka{" "}
              <span className="text-gold-gradient animate-shine italic" style={{ fontVariationSettings: "'SOFT' 100" }}>
                asli swaad
              </span>
              , ab aapke ghar.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-cream/75 sm:text-lg">
              Coal-roasted litti dunked in desi ghee, smoky chokha, syrupy malpua and crunchy gud thekua. Made fresh every
              morning, packed in our signature boxes and delivered hot to your door.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/menu"
                className="btn btn-lg bg-gradient-to-b from-gold-light to-gold font-bold text-maroon-deep shadow-lg shadow-black/25 hover:from-[#f7dca0] hover:to-[#dcae5a]"
              >
                Order now <ArrowRight className="size-5" />
              </Link>
              <a href="#film" className="btn btn-lg border border-gold/40 text-cream hover:bg-white/10">
                <span className="grid size-7 place-items-center rounded-full bg-gold text-maroon-deep">
                  <Play className="size-3.5 fill-current" />
                </span>
                Watch our story
              </a>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-3">
              {[
                { icon: Flame, k: "Coal roasted", v: "Traditional" },
                { icon: Leaf, k: "Pure veg", v: "Desi ghee" },
                { icon: Clock, k: "Delivery", v: settings.delivery_eta },
              ].map(({ icon: Icon, k, v }) => (
                <div key={k} className="rounded-2xl border border-gold/20 bg-white/[0.04] p-3 backdrop-blur">
                  <Icon className="size-5 text-gold" />
                  <dt className="mt-2 text-xs text-cream/60">{k}</dt>
                  <dd className="text-sm font-bold text-cream">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Photo mosaic (shown first on phones so the food is the first thing you see) */}
          <div className="relative order-first mx-auto w-full max-w-[640px] lg:order-none">
            <div className="grid aspect-square grid-cols-4 grid-rows-4 gap-2.5 sm:gap-3">
              {MOSAIC.map((m, i) => (
                <div
                  key={m.name}
                  className={`group relative overflow-hidden rounded-2xl bg-maroon ring-1 ring-gold/25 sm:rounded-3xl ${m.cls} animate-fade-up`}
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  <div className="h-full w-full animate-kenburns" style={{ animationDelay: m.delay }}>
                    <Photo
                      name={m.name}
                      alt={m.alt}
                      priority={i < 2}
                      sizes={m.cls.includes("col-span-2") ? "(min-width: 1024px) 320px, 50vw" : "(min-width: 1024px) 160px, 25vw"}
                    />
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
                </div>
              ))}
            </div>
            {/* seal */}
            {fromPrice !== null && (
              <div className="absolute -top-5 -right-3 grid size-24 rotate-12 place-items-center rounded-full bg-gradient-to-br from-gold-light to-gold text-center text-maroon-deep shadow-lift ring-4 ring-maroon-deep sm:-right-6 sm:size-28">
                <div>
                  <div className="text-[10px] font-bold tracking-widest uppercase">from</div>
                  <div className="font-display text-2xl leading-none font-bold sm:text-3xl">{inr(fromPrice)}</div>
                </div>
              </div>
            )}
            {/* floating packaging */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/packaging/bag.webp"
              alt="Anokha Alpahar carry bag"
              width={720}
              height={990}
              className="absolute -bottom-10 -left-8 hidden w-32 animate-float drop-shadow-2xl sm:block lg:-left-14 lg:w-40"
            />
            <div className="absolute right-3 -bottom-5 flex items-center gap-2.5 rounded-2xl bg-cream py-2 pr-4 pl-2 text-ink shadow-lift">
              <span className="grid size-10 place-items-center rounded-xl bg-maroon text-gold">
                <Truck className="size-5" />
              </span>
              <span className="text-sm leading-tight">
                <b className="block">Hot & fresh</b>
                <span className="text-xs text-ink-soft">at your door in {settings.delivery_eta}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Photo strip */}
        <div className="relative border-t border-gold/15 bg-black/15 py-5" aria-label="Photos of our food">
          <div className="flex w-max animate-marquee gap-4 hover:[animation-play-state:paused]">
            {[...GALLERY, ...GALLERY].map((g, i) => (
              <figure
                key={`${g.name}-${i}`}
                className="relative h-36 w-56 shrink-0 overflow-hidden rounded-2xl ring-1 ring-gold/20 sm:h-44 sm:w-72"
                aria-hidden={i >= GALLERY.length}
              >
                <Photo name={g.name} alt={i >= GALLERY.length ? "" : g.en} sizes="288px" />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pt-8 pb-2.5">
                  <span className="block font-hindi text-base leading-none text-gold-light">{g.hi}</span>
                  <span className="mt-1 block text-xs font-semibold text-white/90">{g.en}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* TRUST BAR */}
      <section className="border-b border-line bg-white">
        <div className="container-x grid grid-cols-2 gap-x-6 gap-y-4 py-6 text-sm md:grid-cols-4">
          {[
            { icon: Leaf, t: "100% vegetarian", d: "Pure desi ghee & gud" },
            { icon: Flame, t: "Made fresh daily", d: "No preservatives" },
            { icon: ShieldCheck, t: "Hygienic kitchen", d: "Sealed, tamper-proof boxes" },
            { icon: Gift, t: "Gift-ready packs", d: "Perfect for festivals" },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-maroon ring-1 ring-brand-200">
                <Icon className="size-5" />
              </span>
              <span>
                <b className="block text-ink">{t}</b>
                <span className="text-xs text-ink-soft">{d}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="container-x py-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">What are you craving?</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Shop by favourite</h2>
          </div>
          <Link href="/menu" className="hidden items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800 sm:flex">
            View full menu <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {categories.map((c) => {
            const art = CATEGORY_ART[c.slug] ?? CATEGORY_ART.combos;
            return (
              <Link
                key={c.id}
                href={`/menu?category=${c.slug}`}
                className="group relative flex h-60 flex-col justify-end overflow-hidden rounded-3xl bg-maroon p-4 text-white sm:h-80 sm:p-6 shadow-soft ring-1 ring-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-lift"
              >
                <div className="absolute inset-0 transition duration-700 group-hover:scale-110">
                  <Photo name={art.photo} alt="" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-maroon-deep via-maroon-deep/55 to-transparent" />
                <div className="relative">
                  <p className="font-hindi text-xl leading-none text-gold-light">{art.hi}</p>
                  <h3 className="mt-1 font-display text-xl font-semibold sm:text-2xl">{c.name}</h3>
                  <p className="mt-1 hidden max-w-[16rem] text-sm text-white/80 sm:block">{c.description || art.blurb}</p>
                  <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-gold px-3 py-1.5 sm:mt-4 text-xs font-bold text-maroon-deep transition group-hover:bg-gold-light">
                    {c.product_count} items <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* BESTSELLERS */}
      {featured.length > 0 && (
        <section className="container-x py-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Loved by our regulars</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Bestsellers</h2>
            </div>
            <Link href="/menu" className="btn btn-outline btn-sm">
              See all <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 4} />
            ))}
          </div>
        </section>
      )}

      {/* BRAND FILM */}
      <section id="film" className="scroll-mt-24 py-16">
        <div className="container-x">
          <div className="relative overflow-hidden rounded-[2.5rem] bg-maroon-deep p-3 shadow-lift sm:p-4">
            <div className="bg-motif absolute inset-0 opacity-[0.06]" aria-hidden />
            <div className="relative grid gap-8 lg:grid-cols-[1fr_1.7fr] lg:items-center">
              <div className="px-5 pt-8 text-cream sm:px-8 lg:py-10">
                <p className="text-xs font-bold tracking-[0.18em] text-gold uppercase">The Anokha film</p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  From our angeethi <span className="text-gold italic">to your door</span>
                </h2>
                <p className="mt-4 text-cream/70">
                  Sattu ground in-house, litti roasted on coal, malpua fried to order and thekua pressed on a wooden saancha.
                  Then sealed in our maroon-and-gold boxes and sent out hot.
                </p>
                <Link href="/about" className="btn mt-6 border border-gold/40 text-cream hover:bg-white/10">
                  Read our story <ArrowRight className="size-4" />
                </Link>
              </div>
              <div className="overflow-hidden rounded-[2rem] ring-1 ring-gold/30">
                <video
                  className="aspect-video w-full bg-black object-cover"
                  src="/video/brand-film.mp4"
                  poster="/video/brand-film-poster.jpg"
                  autoPlay
                  muted
                  loop
                  playsInline
                  controls
                  preload="metadata"
                  aria-label="Anokha Alpahar brand film: litti chokha, malpua and thekua"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT'S MADE */}
      <section className="container-x py-10">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div className="relative">
            <div className="grid grid-cols-5 grid-rows-5 gap-3">
              <div className="col-span-3 row-span-5 aspect-[3/4] overflow-hidden rounded-3xl shadow-lift">
                <Photo name="litti-grill" alt="Litti roasting on a grill over coal" sizes="(min-width: 1024px) 30vw, 60vw" />
              </div>
              <div className="col-span-2 row-span-3 overflow-hidden rounded-3xl shadow-soft">
                <Photo name="malpua-frying" alt="Malpua frying in a kadhai" sizes="(min-width: 1024px) 20vw, 40vw" />
              </div>
              <div className="col-span-2 row-span-2 overflow-hidden rounded-3xl shadow-soft">
                <Photo name="thekua-moulds" alt="Wooden thekua moulds" sizes="(min-width: 1024px) 20vw, 40vw" />
              </div>
            </div>
          </div>
          <div>
            <p className="eyebrow">The Anokha way</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Slow food, the way <span className="text-brand-700 italic">Nani</span> made it
            </h2>
            <p className="mt-4 text-ink-soft">
              No shortcuts and no preservatives. Every litti is hand-rolled, every malpua is fried to order and every thekua is
              pressed on a wooden saancha.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                { icon: Heart, t: "Sattu ground in-house", d: "Roasted chana sattu with ajwain, garlic, lemon and mustard oil." },
                { icon: Flame, t: "Roasted on coal", d: "Slow-roasted for the smoky crust you can't get from a pan." },
                { icon: Leaf, t: "Dunked in desi ghee", d: "Pure ghee, local jaggery and whole wheat. Nothing refined." },
                { icon: Truck, t: "Packed hot, delivered fast", d: `Sealed fresh and on its way in ${settings.delivery_eta}.` },
              ].map(({ icon: Icon, t, d }) => (
                <div key={t} className="rounded-3xl border border-line/70 bg-white p-5 shadow-soft">
                  <div className="grid size-11 place-items-center rounded-2xl bg-maroon text-gold">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 font-semibold">{t}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PACKAGING */}
      <section className="relative mt-12 overflow-hidden bg-gradient-to-b from-sand to-cream py-16">
        <div className="container-x">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Signature packaging</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Every order arrives like a gift</h2>
            <p className="mt-3 text-ink-soft">
              Maroon and gold boxes with Madhubani borders, sealed for freshness. Ready to gift for Chhath, Holi, Diwali or just
              because.
            </p>
          </div>
          <div className="mt-10 overflow-hidden rounded-[2.5rem] shadow-lift ring-1 ring-black/5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/packaging/scene-1200.webp"
              srcSet="/images/packaging/scene-1200.webp 1200w, /images/packaging/scene.webp 2400w"
              sizes="(min-width: 1280px) 1216px, 100vw"
              alt="Anokha Alpahar packaging: carry bag, thekua gift box, litti chokha meal box, malpua box and thekua pouch"
              width={2400}
              height={1500}
              loading="lazy"
              className="w-full"
            />
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {PACKAGING.map((p) => (
              <div key={p.t} className="flex items-center gap-4 rounded-3xl border border-line/70 bg-white p-4 shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt="" width={p.w} height={p.h} loading="lazy" className="w-28 shrink-0" />
                <div>
                  <div className="font-semibold">{p.t}</div>
                  <div className="text-sm text-ink-soft">{p.d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FESTIVE THEKUA BANNER */}
      <section className="container-x py-12">
        <div className="relative grid overflow-hidden rounded-[2.5rem] bg-maroon text-cream md:grid-cols-2">
          <div className="bg-motif absolute inset-0 opacity-[0.07]" aria-hidden />
          <div className="relative z-10 p-8 sm:p-12">
            <span className="chip bg-white/10 text-gold-light ring-gold/40">
              <Package className="size-3.5" /> Stays fresh for 15 days
            </span>
            <p className="mt-5 font-hindi text-2xl text-gold">छठ पूजा स्पेशल</p>
            <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Thekua that tastes like Chhath ghat</h2>
            <p className="mt-3 max-w-md text-cream/75">
              Hand-pressed with gud, ghee, coconut and elaichi, just like the prasad. Perfect for gifting, travel and tea-time.
            </p>
            <Link href="/menu?category=thekua" className="btn btn-lg mt-7 bg-gold font-bold text-maroon-deep hover:bg-gold-light">
              Shop thekua <ArrowRight className="size-5" />
            </Link>
          </div>
          <div className="relative min-h-72">
            <Photo name="thekua-chhath" alt="Thekua on a banana leaf" sizes="(min-width: 768px) 50vw, 100vw" />
            <div className="absolute inset-0 bg-gradient-to-r from-maroon via-maroon/10 to-transparent md:via-transparent" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/packaging/pouch.webp"
              alt="Gud thekua pouch"
              width={503}
              height={841}
              loading="lazy"
              className="absolute right-6 bottom-6 w-28 drop-shadow-2xl sm:w-32"
            />
          </div>
        </div>
      </section>

      {/* DELIVERY STRIP */}
      <section className="container-x py-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: Truck,
              t: settings.free_delivery_above > 0 ? `Free delivery above ${inr(settings.free_delivery_above)}` : "Fast delivery",
              d: `Otherwise just ${inr(settings.delivery_fee)}`,
              href: null as string | null,
            },
            { icon: Clock, t: settings.hours || "Open daily", d: "Order online any time we're open", href: null },
            { icon: MessageCircle, t: "Order on WhatsApp", d: settings.phone || "Chat with us directly", href: waLink },
          ].map(({ icon: Icon, t, d, href }) => {
            const body = (
              <>
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-maroon ring-1 ring-brand-200">
                  <Icon className="size-6" />
                </div>
                <div>
                  <div className="font-semibold">{t}</div>
                  <div className="text-sm text-ink-soft">{d}</div>
                </div>
              </>
            );
            const cls = "flex items-center gap-4 rounded-3xl border border-line/70 bg-white p-5 shadow-soft";
            return href ? (
              <a key={t} href={href} target="_blank" rel="noopener noreferrer" className={`${cls} transition hover:-translate-y-0.5 hover:shadow-lift`}>
                {body}
              </a>
            ) : (
              <div key={t} className={cls}>
                {body}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
