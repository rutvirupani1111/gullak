import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { admin } from "@/lib/db";
import { hashSeed } from "@/lib/art";
import CustomerApp from "@/components/customer/CustomerApp";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string>> }): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const s = /^[a-z0-9-]{3,40}$/.test(slug) ? await admin((q) => q.one("select name, name_local, city, palette, initial, keeper, (is_demo and sandbox_expires_at is not null) sandbox from shops where slug = $1", [slug])) : undefined;
  if (!s) return { title: "Gullak", robots: { index: false, follow: true } };
  // a visitor's private demo copy is gone in 24 hours, so search engines are told not to list it
  const robots = s.sandbox ? { index: false, follow: false } : undefined;
  // a comeback link (?cb=) gets the "ek khel wapas" card; the image address never carries the token itself
  const comeback = typeof sp.cb === "string" && /^[A-Za-z0-9_-]{16,40}$/.test(sp.cb);
  const v = hashSeed([s.name, s.name_local, s.city, s.palette, s.initial, JSON.stringify(s.keeper)].join("|")).toString(36);
  const title = comeback ? `${s.name}: aapke liye ek khel wapas` : `${s.name}, ${s.city}`;
  const description = comeback
    ? `Aapke liye ${s.name} par ek khel wapas rakha hai. A game is waiting for you at ${s.name}, ${s.city}.`
    : `Scan karo, khelo, jeeto. Play a sealed 10-second game at ${s.name}, ${s.city}, and keep the coupon in your gullak.`;
  const image = `/s/${slug}/og?${comeback ? "k=wapas&" : ""}v=${v}`;
  return {
    title: `${title}: Gullak`,
    description,
    robots,
    openGraph: { type: "website", siteName: "Gullak", title, description, images: [{ url: image, width: 1200, height: 630, alt: `${s.name}, ${s.city}` }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const s = await admin((q) =>
    q.one("select s.slug, s.name, s.name_local, s.address, s.city, s.palette, s.initial, s.keeper, s.is_demo, s.language, encode(k.public_key, 'base64') pub, k.kv from shops s join shop_keys k on k.shop_id = s.id and k.retired_at is null where s.slug = $1 order by k.kv desc limit 1", [slug]),
  );
  if (!s) notFound();
  return <CustomerApp shop={s as never} query={{ lqt: sp.lqt, cb: sp.cb, src: sp.src, khula: sp.khula }} />;
}
