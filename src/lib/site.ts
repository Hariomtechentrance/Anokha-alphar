/** Public base URL of the store, used for SEO tags, the sitemap and share links. Set SITE_URL in production. */
export function siteUrl(): string {
  const raw = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}
