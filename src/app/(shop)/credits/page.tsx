import type { Metadata } from "next";
import { PHOTO_CREDITS } from "@/lib/photo-credits";

export const metadata: Metadata = { title: "Photo credits" };

export default function CreditsPage() {
  return (
    <div className="container-x max-w-5xl py-12">
      <p className="eyebrow">Thank you</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">Photo credits</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">
        The food photos on this site are by photographers who shared their work on Wikimedia Commons under Creative Commons
        licences. We have cropped, resized and colour-adjusted them, and used them in product pictures, the home page, our
        brand film and the packaging mockups. Our adapted versions are shared under the same licence as each original.
      </p>

      <ul className="mt-10 grid gap-4 sm:grid-cols-2">
        {PHOTO_CREDITS.map((c) => (
          <li key={c.photo} className="flex gap-4 rounded-3xl border border-line/70 bg-white p-3 shadow-soft">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/images/photos/${c.photo}-sq500.webp`}
              alt=""
              loading="lazy"
              className="size-24 shrink-0 rounded-2xl object-cover"
            />
            <div className="min-w-0 text-sm">
              <a href={c.page} target="_blank" rel="noopener noreferrer" className="font-semibold break-words text-ink hover:text-brand-700 hover:underline">
                {c.title.replace(/\.(jpe?g|png)$/i, "")}
              </a>
              <p className="mt-1 text-ink-soft">
                by <span className="font-medium text-ink">{c.artist}</span>
              </p>
              <p className="mt-1 text-ink-soft">
                <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                  {c.license}
                </a>{" "}
                · cropped &amp; colour adjusted
              </p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-10 text-sm text-ink-soft">
        The combo picture is a collage of the Ghee Litti, Rabri Malpua and Chhath Thekua photos above. The logo, packaging
        designs and brand film are original work for {"Anokha Alpahar"}.
      </p>
    </div>
  );
}
