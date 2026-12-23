import type { NextConfig } from "next";

const ONE_WEEK = 60 * 60 * 24 * 7;
const isProd = process.env.NODE_ENV === "production";

// What pages may load. Google sign-in needs its script, button frame and styles from accounts.google.com.
// 'unsafe-inline' scripts are needed by Next.js's own page bootstrapping (no nonces, so pages can stay cached);
// everything else is locked to this site.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://accounts.google.com/gsi/client`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  // Product photos may be pasted as web addresses in the admin; Google profile pictures come from googleusercontent.com
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  `connect-src 'self' https://accounts.google.com/gsi/${isProd ? "" : " ws: wss:"}`,
  "frame-src https://accounts.google.com/gsi/",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  compress: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          // Google's sign-in popup talks back to the page; "same-origin" would break it
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          // Browsers only honour this over https: once seen, they refuse plain http for this site for a year
          ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
        ],
      },
      // Logged-in pages and API answers carry personal data: never keep them in shared caches
      ...["/api/:path*", "/account/:path*", "/account", "/order/:path*", "/admin/:path*", "/admin"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      })),
      // Photos, brand files and the film rarely change: let browsers and CDNs keep them for a week.
      ...["/images/:path*", "/brand/:path*", "/video/:path*"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: `public, max-age=${ONE_WEEK}, stale-while-revalidate=${ONE_WEEK * 4}` }],
      })),
    ];
  },
};

export default nextConfig;
