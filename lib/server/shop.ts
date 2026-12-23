import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { admin, HttpError, type Q } from "../db";
import { z } from "zod";
import { appHmac, encPhone, newShopKey, phoneHash, scryptHash } from "../crypto";
import { PALETTES } from "../art";
import { FACES, HEADS, PROPS, STACHES, keys } from "../keeper";
import { localDay, localDayStart, localParts } from "../time";

/** What a stored shop may hold: one of the real palettes, and a keeper drawn only from parts the art knows. */
export const KEEPER = z.object({ face: z.enum(keys(FACES)), head: z.enum(keys(HEADS)), stache: z.enum(keys(STACHES)), specs: z.boolean(), prop: z.enum(keys(PROPS)) });
export const PALETTE = z.enum(Object.keys(PALETTES) as [string, ...string[]]);
/** A shop's initial is its first letter as a person sees it: a whole emoji or akshar, never half of one. */
export function firstGrapheme(s: string) {
  const t = s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "").trim();
  for (const { segment } of new Intl.Segmenter("en", { granularity: "grapheme" }).segment(t)) return segment;
  return "";
}

export const RESERVED = new Set(["admin", "api", "counter", "demo", "dukaan", "g", "s", "w", "login", "signup", "niyam", "gullak"]);
export const pinLookup = (shopId: string, pin: string) => appHmac("pin:" + shopId + ":" + pin);

export type Keeper = { face: string; head: string; stache: string; specs: boolean; prop: string };
export const DEFAULT_KEEPER: Keeper = { face: "round", head: "topi", stache: "handlebar", specs: false, prop: "kettle" };

export async function createShop(
  q: Q,
  s: { ownerId: string | null; slug: string; name: string; name_local?: string | null; address: string; city: string; language?: string; palette?: string; initial: string; keeper: Keeper; isDemo?: boolean },
) {
  if (RESERVED.has(s.slug)) throw new HttpError(409, "slug_taken", "Yeh shop ID pehle se liya hua hai. Koi aur chuno.", "That shop ID is taken. Pick another.");
  // the stats watermark sits on a shop-local hour, the same hours the Hisaab is counted in
  const shop = await q.one<{ id: string; slug: string }>(
    `insert into shops (owner_id, slug, name, name_local, address, city, language, palette, initial, keeper, is_demo, sandbox_expires_at, stats_watermark)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, case when $11 then now() + interval '24 hours' end,
             date_trunc('hour', now() + interval '330 minutes') - interval '330 minutes' - interval '48 hours')
     on conflict (slug) do nothing returning id, slug`,
    [s.ownerId, s.slug, s.name, s.name_local ?? null, s.address, s.city, s.language ?? "hi", s.palette ?? "haldi-press-red", s.initial, s.keeper, !!s.isDemo],
  );
  if (!shop) throw new HttpError(409, "slug_taken", "Yeh shop ID pehle se liya hua hai. Koi aur chuno.", "That shop ID is taken. Pick another.");
  const k = newShopKey();
  await q.query("insert into shop_keys (shop_id, kv, public_key, private_key_enc) values ($1, 1, $2, $3)", [shop.id, k.pub, k.privEnc]);
  return shop;
}

/** A starter campaign: draft chakri with a floor prize that can never be deleted. Its days count from when it goes live,
 *  and like every game it stops at the end of a shop day. */
export async function createStarterCampaign(q: Q, shopId: string, opts: { name?: string; status?: string; game?: string; startOffsetDays?: number; days?: number; title_hi?: string; title_en?: string; prizes?: P[] } = {}) {
  const c = await q.one<{ id: string }>(
    `insert into campaigns (shop_id, name, title_hi, title_en, status, game, starts_at, ends_at, open_minute, close_minute, daily_budget_paise)
     values ($1,$2,$3,$4,$5,$6, now() + make_interval(days => $7),
             date_trunc('day', now() + make_interval(days => $7 + $8) + interval '330 minutes' - interval '1 microsecond') + interval '1 day' - interval '330 minutes',
             0, 1440, 50000) returning id`,
    [shopId, opts.name ?? "Shaam ka khel", opts.title_hi ?? "Chai pe chakri", opts.title_en ?? "Spin with your chai", opts.status ?? "draft", opts.game ?? "chakri", opts.startOffsetDays ?? 0, opts.days ?? 30],
  );
  const prizes = opts.prizes ?? STARTER;
  let i = 0;
  for (const p of prizes) {
    await q.query(
      `insert into prizes (shop_id, campaign_id, label_hi, label_en, kind, value, cost_paise, weight, tier, total_stock, remaining, daily_cap, min_bill_paise, sort)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,$11,$12,$13)`,
      [shopId, c!.id, p.hi, p.en, p.kind, p.value ?? 0, p.cost ?? 0, p.w, p.tier ?? 1, p.stock ?? null, p.cap ?? null, p.minBill ?? 0, i++],
    );
  }
  return c!;
}
type P = { hi: string; en: string; kind: string; w: number; cost?: number; value?: number; tier?: number; stock?: number | null; cap?: number | null; minBill?: number };
// the small prize is valid the moment it is won, so it is called what it is: ₹2 off
const STARTER: P[] = [
  { hi: "₹2 off", en: "₹2 off", kind: "consolation", w: 6000, cost: 200, value: 200 },
  { hi: "Muft cutting chai", en: "Free cutting chai", kind: "free_item", w: 2500, cost: 800, tier: 1, stock: 60, cap: 12 },
  { hi: "Muft bun maska", en: "Free bun maska", kind: "free_item", w: 1200, cost: 1500, tier: 2, stock: 25, cap: 5 },
  { hi: "Poora order 20% off", en: "20% off the whole order", kind: "pct_off", value: 20, w: 300, cost: 3000, tier: 3, stock: 6, cap: 1, minBill: 5000 },
];
// the demo's live game runs about two months, so its jars were filled for the whole game at each prize's daily cap:
// a visitor's first look at the game page is a healthy shop, with no "runs out before the game ends" warning
const DEMO_LIVE: P[] = STARTER.map((p) => (p.stock ? { ...p, stock: p.kind === "pct_off" ? 80 : p.cap === 12 ? 800 : 400 } : p));

/** Removes shops with everything they hold, including their events, and the phones only they knew. */
export async function purgeShopsIn(q: Q, ids: string[]) {
  if (!ids.length) return 0;
  const devs = (await q.query<{ device_id: string }>("select distinct device_id from visits where shop_id = any($1::uuid[])", [ids])).map((r) => r.device_id);
  await q.query("delete from events where shop_id = any($1::uuid[])", [ids]);
  for (const t of ["redemptions", "gift_slips", "comeback_tokens", "coupons", "plays"]) await q.query(`delete from ${t} where shop_id = any($1::uuid[])`, [ids]);
  const n = (await q.query("delete from shops where id = any($1::uuid[]) returning id", [ids])).length;
  if (devs.length) {
    await q.query(
      `delete from devices d where d.id = any($1::uuid[]) and d.merged_into is null
         and not exists (select 1 from visits v where v.device_id = d.id)
         and not exists (select 1 from customers c where c.device_id = d.id)
         and not exists (select 1 from plays p where p.device_id = d.id)
         and not exists (select 1 from coupons co where co.device_id = d.id)
         and not exists (select 1 from gift_slips g where g.from_device = d.id or g.saved_by_device = d.id)
         and not exists (select 1 from device_transfers t where t.from_device = d.id or t.claimed_by = d.id)
         and not exists (select 1 from devices m where m.merged_into = d.id)`,
      [devs],
    );
  }
  return n;
}
export const purgeShops = (ids: string[]) => admin((q) => purgeShopsIn(q, ids));

/** Builds a complete demo shop: 3 campaigns, staff Ramesh (PIN 1234), 40 fictional regulars, 30 days of history. */
export const buildDemo = (slug: string, isSandbox: boolean) => admin((q) => buildDemoIn(q, slug, isSandbox));
export async function buildDemoIn(q: Q, slug: string, isSandbox: boolean) {
  const shop = await createShop(q, {
    ownerId: null, slug, name: "Sharma Ji Ki Tapri", name_local: "शर्मा जी की टपरी", address: "Shop 4, Chhappan Dukaan, New Palasia", city: "Indore",
    palette: "haldi-press-red", initial: "श", keeper: DEFAULT_KEEPER, isDemo: true,
  });
  if (!isSandbox) await q.query("update shops set sandbox_expires_at = null where id = $1", [shop.id]);
  // the public demo's game runs for a year, so the landing page stays playable even on a day the nightly rebuild misses
  const live = await createStarterCampaign(q, shop.id, { name: "Shaam ki chakri", status: "live", startOffsetDays: -31, days: isSandbox ? 61 : 400, prizes: DEMO_LIVE });
  await createStarterCampaign(q, shop.id, {
    name: "Lottery patti", status: "paused", game: "patti", startOffsetDays: -5, days: 25, title_hi: "Ghiso aur jeeto", title_en: "Scratch and win",
    prizes: [
      { hi: "₹3 off", en: "₹3 off", kind: "consolation", w: 7000, cost: 300, value: 300 },
      { hi: "Muft poha", en: "Free poha", kind: "free_item", w: 2400, cost: 2000, tier: 1, stock: 30, cap: 6 },
      { hi: "Muft jalebi 100g", en: "Free jalebi 100g", kind: "free_item", w: 600, cost: 3000, tier: 2, stock: 10, cap: 2 },
    ],
  });
  await createStarterCampaign(q, shop.id, {
    name: "Diwali gullak toss", status: "ended", game: "toss", startOffsetDays: -60, days: 12, title_hi: "Sikka gullak mein", title_en: "Coin in the gullak",
    prizes: [
      { hi: "₹5 off", en: "₹5 off", kind: "consolation", w: 7000, cost: 500, value: 500 },
      { hi: "Muft samosa", en: "Free samosa", kind: "free_item", w: 3000, cost: 1500, tier: 2, stock: 40 },
    ],
  });
  const pinHash = scryptHash("1234");
  await q.query("insert into staff (shop_id, name, pin_hash, pin_lookup) values ($1, 'Ramesh', $2, $3)", [shop.id, pinHash, pinLookup(shop.id, "1234")]);
  await seedHistory(q, shop.id, live.id);
  return shop;
}

// ---------- demo history: simulated customers, so every number obeys the app's own rules ----------
const OFF = 330 * 60000;
const HOUR = 3600000;
const DAY = 86400000;
/** The start of the shop-local hour holding this instant (IST hours begin at :30 UTC). */
const localHour = (t: number) => Math.floor((t + OFF) / HOUR) * HOUR - OFF;
// how busy a tapri is at each local hour: morning chai, a slow afternoon, the evening rush
const RUSH = [0, 0, 0, 0, 0, 0, 0.1, 0.55, 0.55, 0.55, 0.18, 0.18, 0.18, 0.18, 0.18, 0.18, 0.18, 1, 1, 1, 1, 1, 0.25, 0.05];
const RUSH_SUM = RUSH.reduce((a, b) => a + b, 0);
function rushMinute() {
  let r = Math.random() * RUSH_SUM;
  for (let h = 0; h < 24; h++) {
    if (r < RUSH[h]) return h * 60 + Math.floor(Math.random() * 60);
    r -= RUSH[h];
  }
  return 18 * 60;
}

async function seedHistory(q: Q, shopId: string, campaignId: string) {
  const now = Date.now();
  const watermark = localHour(now) - 48 * HOUR;
  const p0 = localParts(new Date(now));
  const todayStart = localDayStart(p0.y, p0.m, p0.d).getTime();
  const prizes = await q.query<{ id: string; kind: string; weight: number; cost_paise: number; daily_cap: number | null; total_stock: number | null }>(
    "select id, kind, weight, cost_paise, daily_cap, total_stock from prizes where campaign_id = $1 and active order by sort, id",
    [campaignId],
  );
  const budget = 50000;

  // 40 fictional regulars on reserved +91 90000 0xxxx numbers. The first 12 stopped coming 8 to 26 days ago.
  const names = ["Asha", "Bilal", "Chetan", "Divya", "Farhan", "Gita", "Harsh", "Imran", "Jaya", "Kunal", "Lata", "Manoj", "Nisha", "Omkar", "Pooja", "Qasim", "Ritu", "Sanjay", "Tara", "Uday"];
  type Person = { dev: string; first: number; last: number; p: number; regular: boolean };
  const people: Person[] = [];
  for (let i = 0; i < 40; i++) {
    const phone = "+9190000" + String(i + 1).padStart(5, "0");
    const dev = randomUUID();
    await q.query("insert into devices (id) values ($1)", [dev]);
    await q.query(
      `insert into customers (shop_id, device_id, first_name, phone_enc, phone_hash, wa_opt_in, consent_version, consent_at, consent_lang, consent_source, created_at)
       values ($1,$2,$3,$4,$5,true,'demo-v1', now() - interval '29 days','hi','demo_seed', now() - interval '29 days')`,
      [shopId, dev, i % 3 === 0 ? null : names[i % 20], encPhone(phone), phoneHash(phone)],
    );
    people.push({ dev, first: 29, last: i < 12 ? 8 + ((i * 5) % 19) : i % 3, p: 0.5, regular: true });
  }
  // about 360 passers-by: each comes once on a day of the month, and now and then again
  const casual: string[] = [];
  for (let j = 0; j < 360; j++) {
    const dev = randomUUID();
    casual.push(dev);
    people.push({ dev, first: Math.floor(Math.random() * 30), last: 0, p: 0.05, regular: false });
  }
  await q.query("insert into devices (id) select unnest($1::uuid[])", [casual]);

  type Ev = { t: number; dev: string; kind: string; paise: number };
  const events: Ev[] = [];
  const visits: { dev: string; day: string; at: number }[] = [];
  const prizeDay = new Map<string, number>();
  const campDay = new Map<string, { spent: number; plays: number }>();
  const given = new Map<string, number>();
  for (let ago = 29; ago >= 0; ago--) {
    const start = todayStart - ago * DAY;
    const day = localDay(new Date(start));
    const dow = new Date(start + OFF).getUTCDay();
    const busy = dow === 0 || dow === 6 ? 1.3 : 1;
    const today: { t: number; dev: string }[] = [];
    for (const v of people) {
      if (ago > v.first || ago < v.last) continue;
      // a regular comes on their first and last day for sure; anyone else on their first day, then now and then
      const comes = ago === v.first || (v.regular && ago === v.last) || Math.random() < v.p * busy;
      if (comes) today.push({ t: start + rushMinute() * 60000 + Math.floor(Math.random() * 60000), dev: v.dev });
    }
    today.sort((a, b) => a.t - b.t);
    const issued = new Map<string, number>();
    let spent = 0, plays = 0;
    for (const { t, dev } of today) {
      if (t > now) continue;
      events.push({ t, dev, kind: "scan", paise: 0 });
      if (Math.random() > 0.93) continue;
      const opened = t + 15000 + Math.floor(Math.random() * 25000);
      if (opened > now) continue;
      events.push({ t: opened, dev, kind: "open", paise: 0 });
      visits.push({ dev, day, at: opened });
      if (Math.random() > 0.9) continue;
      const played = opened + 30000 + Math.floor(Math.random() * 60000);
      if (played > now) continue;
      events.push({ t: played, dev, kind: "play", paise: 0 });
      plays++;
      // the same draw the server makes: live weights over what is still available today, else the floor prize
      const open = prizes.filter((p) => {
        const floor = p.kind === "consolation" || p.kind === "none";
        if (p.daily_cap !== null && (issued.get(p.id) ?? 0) >= p.daily_cap) return false;
        if (p.total_stock !== null && (given.get(p.id) ?? 0) >= p.total_stock) return false;
        if (!floor && p.cost_paise > 0 && spent + p.cost_paise > budget) return false;
        return p.weight > 0;
      });
      const total = open.reduce((a, p) => a + p.weight, 0);
      let r = Math.random() * total;
      const won = open.find((p) => (r -= p.weight) < 0) ?? prizes.find((p) => p.kind === "consolation");
      if (!won) continue;
      issued.set(won.id, (issued.get(won.id) ?? 0) + 1);
      given.set(won.id, (given.get(won.id) ?? 0) + 1);
      spent += won.cost_paise;
      const real = won.kind !== "consolation" && won.kind !== "none";
      if (won.kind === "none") continue;
      events.push({ t: played + 2000, dev, kind: real ? "win" : "consolation", paise: won.cost_paise });
      const stamped = played + 3 * 60000 + Math.floor(Math.random() * 12 * 60000);
      if (stamped <= now && Math.random() < (real ? 0.72 : 0.45)) events.push({ t: stamped, dev, kind: "redeem", paise: 0 });
    }
    for (const [id, n] of issued) prizeDay.set(id + "|" + day, n);
    if (plays) campDay.set(day, { spent, plays });
  }

  // closed hours go into the hourly table, the last 48 hours stay as raw events, just as the rollup leaves them
  const hours = new Map<number, number[]>();
  const COL: Record<string, number> = { scan: 0, open: 1, play: 2, win: 3, consolation: 4, redeem: 5 };
  const tail: Ev[] = [];
  for (const e of events) {
    if (e.t >= watermark) { tail.push(e); continue; }
    const h = localHour(e.t);
    const row = hours.get(h) ?? [0, 0, 0, 0, 0, 0, 0];
    row[COL[e.kind]]++;
    if (e.kind === "win" || e.kind === "consolation") row[6] += e.paise;
    hours.set(h, row);
  }
  const hk = [...hours.keys()];
  const col = (i: number) => hk.map((h) => hours.get(h)![i]);
  await q.query(
    `insert into shop_hourly_stats (shop_id, campaign_id, hour, scans, opens, plays, wins, consolations, redemptions, paise_given)
     select $1, $2, h, a, b, c, d, e, f, g from unnest($3::timestamptz[], $4::int[], $5::int[], $6::int[], $7::int[], $8::int[], $9::int[], $10::bigint[]) as x(h, a, b, c, d, e, f, g)`,
    [shopId, campaignId, hk.map((h) => new Date(h).toISOString()), col(0), col(1), col(2), col(3), col(4), col(5), col(6)],
  );
  await q.query(
    `insert into events (shop_id, campaign_id, device_id, kind, paise, created_at)
     select $1, $2, d, k, p, t from unnest($3::uuid[], $4::text[], $5::int[], $6::timestamptz[]) as x(d, k, p, t)`,
    [shopId, campaignId, tail.map((e) => e.dev), tail.map((e) => e.kind), tail.map((e) => e.paise), tail.map((e) => new Date(e.t).toISOString())],
  );
  await q.query(
    `insert into visits (shop_id, device_id, day, first_at)
     select $1, d, dy::date, t from unnest($2::uuid[], $3::text[], $4::timestamptz[]) as x(d, dy, t) on conflict do nothing`,
    [shopId, visits.map((v) => v.dev), visits.map((v) => v.day), visits.map((v) => new Date(v.at).toISOString())],
  );
  const pd = [...prizeDay.entries()].map(([k, n]) => [...k.split("|"), n] as [string, string, number]);
  await q.query(
    "insert into prize_daily (shop_id, prize_id, day, issued) select $1, p, dy::date, n from unnest($2::uuid[], $3::text[], $4::int[]) as x(p, dy, n)",
    [shopId, pd.map((x) => x[0]), pd.map((x) => x[1]), pd.map((x) => x[2])],
  );
  const cd = [...campDay.entries()];
  await q.query(
    "insert into campaign_daily (shop_id, campaign_id, day, spent_paise, plays) select $1, $2, dy::date, s, n from unnest($3::text[], $4::int[], $5::int[]) as x(dy, s, n)",
    [shopId, campaignId, cd.map((x) => x[0]), cd.map((x) => x[1].spent), cd.map((x) => x[1].plays)],
  );
  for (const p of prizes) if (p.total_stock !== null) await q.query("update prizes set remaining = greatest(0, total_stock - $2::int) where id = $1", [p.id, given.get(p.id) ?? 0]);
  await q.query("update shops set stats_watermark = $2 where id = $1", [shopId, new Date(watermark).toISOString()]);
}

export const randomSlugTail = () => randomBytes(4).toString("hex").slice(0, 6);
