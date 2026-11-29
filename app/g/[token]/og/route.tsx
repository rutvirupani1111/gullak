import { admin } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { card, GiftCard, giftWords, PlainCard, PLAIN_WORDS } from "@/lib/og";

// The gift slip's preview reads only the shop's printed details and the slip's state, never who sent it.
// It is "khul chuka" once a friend has kept it, played it, or it has expired: then nobody else can use it.
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return card(<PlainCard />, PLAIN_WORDS, 86400);
  const g = await admin((q) =>
    q.one(
      `select s.name, s.name_local, s.city, s.initial, g.expires_at,
              (g.used_play_id is not null or g.saved_by_device is not null or g.expires_at < now()) opened
       from gift_slips g join shops s on s.id = g.shop_id where g.token_hash = $1`,
      [sha256(token)],
    ),
  ).catch(() => undefined);
  if (!g) return card(<PlainCard />, PLAIN_WORDS, 300);
  const shop = { name: g.name, name_local: g.name_local, city: g.city, initial: g.initial, expires_at: g.expires_at };
  // an opened slip never closes again, so its card can stay cached for a day; a fresh one is re-read within 4 minutes (3 cached, 1 served stale while it refreshes)
  return card(<GiftCard shop={shop} open={!!g.opened} />, giftWords(shop, !!g.opened).list, g.opened ? 86400 : 180);
}
