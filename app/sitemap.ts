import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_SITE_URL : "https://gullak-dukaan.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/s/sharma-ji-ki-tapri`, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE}/s/sharma-ji-ki-tapri/niyam`, changeFrequency: "daily", priority: 0.3 },
  ];
}
