import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans, Rozha_One } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import { getSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import "./globals.css";

// Store data changes all the time (orders, stock, settings), so render on every request.
export const dynamic = "force-dynamic";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  style: ["normal", "italic"],
  axes: ["SOFT", "opsz"],
});
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const rozha = Rozha_One({ subsets: ["devanagari", "latin"], weight: "400", variable: "--font-rozha", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const s = getSettings();
  const title = `${s.store_name} · Litti Chokha, Malpua & Thekua`;
  const description = `${s.tagline}. Order authentic Bihari litti chokha, malpua and thekua online, made fresh with desi ghee.`;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s · ${s.store_name}` },
    description,
    applicationName: s.store_name,
    keywords: ["litti chokha", "malpua", "thekua", "Bihari food", "order online", s.store_name],
    openGraph: {
      type: "website",
      siteName: s.store_name,
      title,
      description,
      locale: "en_IN",
      images: [{ url: "/brand/og.jpg", width: 1200, height: 630, alt: `${s.store_name}: litti chokha, malpua and thekua` }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/brand/og.jpg"] },
    alternates: { canonical: "/" },
  };
}

export const viewport: Viewport = { themeColor: "#3e1013" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${jakarta.variable} ${rozha.variable}`}>
      <body className="min-h-dvh font-sans">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
