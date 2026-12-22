import type { NextConfig } from "next";

// No page of Gullak may be framed by another site: the counter's hold-to-stamp button and the owner's
// campaign switches must never sit under someone else's invisible overlay. These directives need no nonce.
const CSP = ["frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: CSP },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), geolocation=(self)" },
        ],
      },
      // private screens, wallets and one-off links are never shown in search results, even if a link to one leaks
      ...["/dukaan/:path*", "/counter/:path*", "/counter", "/w/:path*", "/w", "/g/:path*", "/demo", "/login", "/signup", "/recover"].map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
};
export default config;
