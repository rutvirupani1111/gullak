import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_SITE_URL : "https://gullak-dukaan.vercel.app";

// Shop pages and their rules are public; owner screens, the counter, wallets, gift slips and the API are not for search.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/dukaan", "/counter", "/w", "/g/", "/demo", "/login", "/signup", "/recover"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
