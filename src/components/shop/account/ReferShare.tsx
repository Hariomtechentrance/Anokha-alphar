"use client";

import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { useState } from "react";

export function ReferShare({ code, link, message }: { code: string; link: string; message: string }) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const copy = async (what: "code" | "link") => {
    await navigator.clipboard?.writeText(what === "code" ? code : link).catch(() => {});
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  };
  const text = `${message} ${link}`;
  return (
    <div className="space-y-4">
      <div className="flex items-stretch overflow-hidden rounded-2xl border-2 border-dashed border-gold/70 bg-white/95">
        <div className="flex-1 px-5 py-3">
          <div className="text-[11px] font-bold tracking-widest text-ink-soft uppercase">Your code</div>
          <div className="font-mono text-2xl font-bold tracking-wider text-maroon-deep">{code}</div>
        </div>
        <button type="button" onClick={() => copy("code")} className="flex items-center gap-1.5 bg-gold px-5 text-sm font-bold text-maroon-deep transition hover:bg-gold-light">
          {copied === "code" ? <Check className="size-4" /> : <Copy className="size-4" />} {copied === "code" ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn bg-[#25D366] font-bold text-[#073b1c] hover:bg-[#3be07c]"
        >
          <MessageCircle className="size-4" /> WhatsApp
        </a>
        <button type="button" onClick={() => copy("link")} className="btn bg-cream font-bold text-maroon-deep hover:bg-white">
          {copied === "link" ? <Check className="size-4" /> : <Copy className="size-4" />} {copied === "link" ? "Link copied" : "Copy link"}
        </button>
        <button
          type="button"
          className="btn border border-cream/40 font-bold text-cream hover:bg-white/10"
          onClick={async () => {
            if (navigator.share) await navigator.share({ title: "Anokha Alpahar", text: message, url: link }).catch(() => {});
            else copy("link");
          }}
        >
          <Share2 className="size-4" /> More
        </button>
      </div>
    </div>
  );
}
