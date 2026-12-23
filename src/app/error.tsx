"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="bg-grain grid min-h-[70vh] place-items-center bg-cream px-6 text-center">
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/icon.svg" alt="" className="mx-auto size-20" />
        <h1 className="mt-6 font-display text-3xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-ink-soft">Sorry about that. Please try again. If it keeps happening, call or WhatsApp us.</p>
        <div className="mt-8 flex justify-center gap-3">
          <button onClick={reset} className="btn btn-primary">
            Try again
          </button>
          <Link href="/" className="btn btn-outline">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
