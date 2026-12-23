"use client";

import { useEffect, useRef, useState } from "react";

const FALLBACK = "/images/photos/combo-sq1000.webp";

/** Product photo. Built-in photos come in two sizes so phones download the small one.
 *  If a photo is missing (for example a deleted upload), a default picture is shown instead. */
export function ProductImage({
  src,
  alt,
  className = "",
  sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw",
  priority = false,
}: {
  src: string | null;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const wanted = src || FALLBACK;
  const url = failed === wanted ? FALLBACK : wanted;
  const ref = useRef<HTMLImageElement>(null);
  // An image can fail before React hydrates (and misses onError), so check once on mount too.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0 && url !== FALLBACK) setFailed(wanted);
  }, [url, wanted]);
  const m = url.match(/^(\/images\/photos\/.+)-sq1000\.webp$/);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={url}
      srcSet={m ? `${m[1]}-sq500.webp 500w, ${m[1]}-sq1000.webp 1000w` : undefined}
      sizes={m ? sizes : undefined}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      onError={() => url !== FALLBACK && setFailed(wanted)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
