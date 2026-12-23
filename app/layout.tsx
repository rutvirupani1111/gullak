import type { Metadata, Viewport } from "next";
import { Modak, Eczar, Anek_Devanagari, Dekko, Space_Mono } from "next/font/google";
import "./globals.css";

const display = Modak({ weight: "400", subsets: ["latin", "devanagari"], variable: "--f-display", display: "swap" });
const serif = Eczar({ weight: ["500", "700"], subsets: ["latin", "devanagari"], variable: "--f-serif", display: "swap", preload: false });
const body = Anek_Devanagari({ weight: ["400", "600", "800"], subsets: ["latin", "devanagari"], variable: "--f-body", display: "swap" });
const chalk = Dekko({ weight: "400", subsets: ["latin", "devanagari"], variable: "--f-chalk", display: "swap", preload: false });
const mono = Space_Mono({ weight: ["400", "700"], subsets: ["latin"], variable: "--f-mono", display: "swap", preload: false });

// Link previews need absolute image addresses, so every og:image is resolved against the live site.
const ENV_SITE = process.env.NEXT_PUBLIC_SITE_URL;
const PROD_HOST = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const SITE = ENV_SITE && ENV_SITE.startsWith("https://") ? ENV_SITE : PROD_HOST ? `https://${PROD_HOST}` : "https://gullak-dukaan.vercel.app";
const DESCRIPTION = "Scan-and-win coupons for small shops. Customers scan your QR, play a 10-second game and show the coupon at the counter.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Gullak: scan-and-win coupons for small shops",
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Gullak", title: "Gullak: scan-and-win coupons for small shops", description: DESCRIPTION, images: [{ url: "/og", width: 1200, height: 630, alt: "Gullak: a clay gullak under a string of bulbs" }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#D7261E" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // most pages are in English or Hinglish written in Latin letters (the landing page, the owner and counter screens, and a
    // customer page until Hindi is picked), so screen readers and search engines are told Indian English, not Hindi
    <html lang="en-IN" className={`${display.variable} ${serif.variable} ${body.variable} ${chalk.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
