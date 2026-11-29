import { admin } from "@/lib/db";
import { card, PlainCard, PLAIN_WORDS, ShopCard, shopWords } from "@/lib/og";

// The shop's stall in its own palette. ?k=wapas is the comeback note's version: the same stall, an invitation
// back, and nothing about the customer it was sent to.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const comeback = new URL(req.url).searchParams.get("k") === "wapas";
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return card(<PlainCard />, PLAIN_WORDS, 86400);
  const s = await admin((q) => q.one("select name, name_local, city, palette, initial, keeper from shops where slug = $1", [slug])).catch(() => undefined);
  if (!s) return card(<PlainCard />, PLAIN_WORDS, 300);
  const shop = { name: s.name, name_local: s.name_local, city: s.city, palette: s.palette, initial: s.initial, keeper: s.keeper };
  return card(<ShopCard shop={shop} comeback={comeback} />, shopWords(shop, comeback).list, 86400);
}
