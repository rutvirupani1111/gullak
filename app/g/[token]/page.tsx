import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { admin } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import Lifafa from "@/components/customer/Lifafa";

export const dynamic = "force-dynamic";

// one read serves both the page and its link preview
const slip = cache(async (token: string) => {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return null;
  return (
    (await admin((q) =>
      q.one(
        `select s.slug, s.name, s.name_local, s.address, s.city, s.palette, s.initial, g.expires_at, (g.used_play_id is not null) used, (g.saved_by_device is not null) kept
         from gift_slips g join shops s on s.id = g.shop_id where g.token_hash = $1`,
        [sha256(token)],
      ),
    )) ?? null
  );
});

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const g = await slip(token);
  // the preview's own state: once a friend keeps the slip, nobody else who sees the forward can use it
  const open = !g ? null : g.used || g.kept || new Date(g.expires_at) < new Date();
  const title = !g ? "Shagun ka lifafa" : open ? "Lifafa khul chuka" : `${g.name} ka lifafa`;
  const description = !g
    ? "Gullak: scan-and-win coupons for small shops."
    : open
      ? `Yeh lifafa istemaal ho chuka. ${g.name}, ${g.city}.`
      : `Ek muft khel, sirf ${g.name}, ${g.city} par. One free game, only at this shop.`;
  const image = `/g/${token}/og?s=${!g ? "x" : open ? "khula" : "band"}`;
  return {
    title: `${title}: Gullak`,
    description,
    robots: { index: false, follow: false },
    openGraph: { type: "website", siteName: "Gullak", title, description, images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const g = await slip(token);
  // a slip that no longer exists (or a shop that was deleted) is a real 404, with its own plain message
  if (!g) notFound();
  const state = g.used || new Date(g.expires_at) < new Date() ? "used" : "fresh";
  return <Lifafa token={token} state={state} shop={JSON.parse(JSON.stringify(g))} />;
}
