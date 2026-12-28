import { z } from "zod";
import { route, body, ok, fail, clientIp } from "@/lib/http";
import { withShop } from "@/lib/db";
import { ipKey, scryptVerify } from "@/lib/crypto";
import { device, knownCounter, markCounter, startStaffSession } from "@/lib/session";
import { shopBySlug, takeToken, peekTokens, logAbuse } from "@/lib/server/game";
import { pinLookup } from "@/lib/server/shop";

// Wrong PINs slow down only the phone or network that typed them. There is no shop-wide lock:
// a stranger guessing at a shop's public web name can never stop that shop's own staff from logging in.
// - per phone (device cookie): 5 wrong PINs, then one more try every 3 minutes (refills fully in 15)
// - per network (hashed IP): 12 wrong PINs, then one more every 75 seconds, a backstop for cookie-less scripts
// - per network, across every shop: 20 tries an hour, so nobody sweeps PINs over many shops
// - per shop, from phones that never signed in there: 40 wrong PINs, then 40 an hour. A network is an IPv6 /64,
//   so rotating addresses does not help, and a counter phone that signed in before is never held back by it.
const PHONE = { cap: 5, rate: 5 / 900 };
const NET = { cap: 12, rate: 12 / 900 };
const SHOP = { cap: 40, rate: 40 / 3600 };

const S = z.object({ shopSlug: z.string().max(40), pin: z.string().regex(/^[0-9]{4}([0-9]{2})?$/) });
export const POST = route(async (req) => {
  const b = await body(req, S);
  const shop = await shopBySlug(b.shopSlug.trim().toLowerCase());
  if (!shop) return fail(404, "not_found", "Yeh dukaan nahi mili. Shop ID dobara dekho.", "Shop not found. Check the shop ID.");
  const ip = ipKey(await clientIp());
  const dev = await device(false);
  const kPhone = dev ? `pinfail:${shop.id}:d:${dev}` : null;
  const kNet = `pinfail:${shop.id}:n:${ip}`;
  const wait = async () => {
    const [p, n] = await Promise.all([kPhone ? peekTokens(kPhone, PHONE.cap, PHONE.rate) : PHONE.cap, peekTokens(kNet, NET.cap, NET.rate)]);
    const secs = Math.max(p < 1 ? (1 - p) / PHONE.rate : 0, n < 1 ? (1 - n) / NET.rate : 0);
    return Math.ceil(secs);
  };
  const known = await knownCounter(shop.id);
  const kShop = `pinfail:${shop.id}:all`;
  const slow = await wait();
  if (slow > 0) {
    const mins = Math.max(1, Math.ceil(slow / 60));
    return fail(429, "pin_backoff", `Is phone se bahut galat PIN. ${mins} minute baad try karo, ya malik se PIN pucho.`, `Too many wrong PINs from this phone. Try again in ${mins} minute${mins > 1 ? "s" : ""}, or ask the owner.`, { retryAfter: slow });
  }
  if (!known && (await peekTokens(kShop, SHOP.cap, SHOP.rate)) < 1) {
    await logAbuse(shop.id, null, "staff_pin_shop_limit", dev, await clientIp());
    return fail(429, "pin_shop_backoff", "Is dukaan par abhi bahut galat PIN daale gaye. Thodi der baad try karo, ya us phone se login karo jis par pehle login hua tha.", "Too many wrong PINs at this shop right now. Try again later, or sign in on a phone that has signed in here before.");
  }
  if ((await takeToken("pin:" + ip, 20, 20 / 3600)) < 0) return fail(429, "rate_limited", "Bahut koshish ho gayi. Ek ghante baad.", "Too many tries. Wait an hour.");

  // the PIN's keyed lookup finds the one staff member it can belong to, so a guess costs one hash check at most
  const s = await withShop(shop.id, (q) => q.one("select id, name, pin_hash from staff where shop_id = $1 and pin_lookup = $2 and active", [shop.id, pinLookup(shop.id, b.pin)]));
  if (s && scryptVerify(b.pin, s.pin_hash)) {
    await startStaffSession(s.id, shop.id);
    await markCounter(shop.id);
    return ok({ name: s.name, shop: { slug: shop.slug, name: shop.name } });
  }
  const [p, n] = await Promise.all([kPhone ? takeToken(kPhone, PHONE.cap, PHONE.rate) : PHONE.cap, takeToken(kNet, NET.cap, NET.rate), known ? 0 : takeToken(kShop, SHOP.cap, SHOP.rate)]);
  // every wrong PIN is logged, so the owner home can say how many were tried today
  await logAbuse(shop.id, null, "staff_pin_wrong", dev, await clientIp());
  const left = Math.max(0, Math.floor(Math.min(p, n)));
  if (left < 1) {
    await logAbuse(shop.id, null, "staff_pin_backoff", dev, await clientIp());
    const secs = await wait();
    const mins = Math.max(1, Math.ceil(secs / 60));
    return fail(429, "pin_backoff", `PIN galat hai. Is phone se ${mins} minute baad try karo, ya malik se PIN pucho.`, `Wrong PIN. Try again from this phone in ${mins} minute${mins > 1 ? "s" : ""}, or ask the owner.`, { retryAfter: secs });
  }
  return fail(401, "bad_pin", "PIN galat hai.", "Wrong PIN.", { attemptsLeft: left });
});
