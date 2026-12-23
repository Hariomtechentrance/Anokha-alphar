import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default function manifest(): MetadataRoute.Manifest {
  const s = getSettings();
  return {
    name: s.store_name,
    short_name: s.store_name.split(" ")[0] || s.store_name,
    description: s.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#fbf5ea",
    theme_color: "#3e1013",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
