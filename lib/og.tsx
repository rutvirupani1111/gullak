// Link previews for WhatsApp and every other chat app: the shagun lifafa, the shop's stall and the
// comeback note, drawn at 1200 x 630 by next/og. Each card is rendered to bytes before it is sent, so a
// drawing that fails turns into the plain Gullak card instead of a broken image, and never into a 500.
import "server-only";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { hashSeed, pal, textOn } from "./art";
import type { KeeperParts } from "./keeper";
import { localParts } from "./time";
import { bulbsSvg, envelopeSvg, fieldSvg, gullakSvg, marigoldsSvg, stallKind, stallSvg, svgUri } from "./og-art";

export const OG = { width: 1200, height: 630 } as const;
const INK = "#1C1210";
const PAPER = "#F5E9CF";
const KRAFT = "#E2CDA2";

// ---------- fonts: Gullak's own faces, cut down to the letters on this one card ----------

type Font = { name: string; data: ArrayBuffer; weight: 400 | 600 | 800; style: "normal" };
const FACES: { name: string; family: string; weight: 400 | 600 | 800 }[] = [
  { name: "Modak", family: "Modak", weight: 400 },
  { name: "Anek", family: "Anek Devanagari", weight: 600 },
  { name: "Anek", family: "Anek Devanagari", weight: 800 },
  { name: "Dekko", family: "Dekko", weight: 400 },
];
const fontMemo = new Map<string, Promise<ArrayBuffer | null>>();

function googleFont(family: string, weight: number, text: string) {
  const key = `${family}|${weight}|${text}`;
  let p = fontMemo.get(key);
  if (!p) {
    p = (async () => {
      const q = family.replace(/ /g, "+") + (weight === 400 ? "" : `:wght@${weight}`);
      const css = await fetch(`https://fonts.googleapis.com/css2?family=${q}&text=${encodeURIComponent(text)}`, { signal: AbortSignal.timeout(4000), cache: "force-cache" }).then((r) => (r.ok ? r.text() : ""));
      const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
      if (!src) return null;
      const r = await fetch(src, { signal: AbortSignal.timeout(4000), cache: "force-cache" });
      return r.ok ? r.arrayBuffer() : null;
    })().catch(() => null);
    fontMemo.set(key, p);
    if (fontMemo.size > 200) fontMemo.delete(fontMemo.keys().next().value!);
  }
  return p;
}

async function fontsFor(words: string[]): Promise<Font[] | undefined> {
  const text = [...new Set([..."Gullak0123456789", ...words.join("")])].filter((c) => c.trim()).sort().join("");
  const got = await Promise.all(FACES.map(async (f) => ({ f, data: await googleFont(f.family, f.weight, text) })));
  const fonts = got.filter((g) => g.data).map((g) => ({ name: g.f.name, data: g.data!, weight: g.f.weight, style: "normal" as const }));
  return fonts.length ? fonts : undefined;
}

// The renderer draws letters one by one and does not reorder or join them, so a Devanagari name with a
// conjunct (्), a pre-base vowel sign (ि) or a nukta would print wrongly. Those names are left off the card.
export const drawableDevanagari = (s: string | null | undefined) => !!s && /[\u0900-\u097F]/.test(s) && !/[\u093C\u093F\u094D]/.test(s);

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayLabel = (iso: string | Date) => {
  const p = localParts(new Date(iso));
  return `${p.d} ${MON[p.m]}`;
};

/** Renders now, so a failure is caught here; the CDN keeps the bytes for `sMaxAge` seconds. */
export async function card(node: ReactNode, words: string[], sMaxAge: number): Promise<Response> {
  const headers = { "content-type": "image/png", "cache-control": `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=60` };
  try {
    const fonts = await fontsFor(words);
    const buf = await new ImageResponse(node as React.ReactElement, { ...OG, fonts }).arrayBuffer();
    return new Response(buf, { headers: { ...headers, "content-length": String(buf.byteLength) } });
  } catch (e) {
    console.error("og card failed", e);
  }
  // the plain card in Gullak's faces, then in the renderer's built-in face: a preview always arrives
  for (const fonts of [await fontsFor(PLAIN_WORDS).catch(() => undefined), undefined]) {
    try {
      const buf = await new ImageResponse(<PlainCard />, { ...OG, fonts }).arrayBuffer();
      return new Response(buf, { headers: { ...headers, "cache-control": "public, max-age=0, s-maxage=60", "content-length": String(buf.byteLength) } });
    } catch (e) {
      console.error("og plain card failed", e);
    }
  }
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}

// ---------- shared bits ----------

const img = (svg: string, w: number, h: number, style: React.CSSProperties = {}) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={svgUri(svg)} width={w} height={h} alt="" style={{ position: "absolute", ...style }} />
);

function Brand({ color = PAPER, label }: { color?: string; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={svgUri(gullakSvg())} width={58} height={58} alt="" />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontFamily: "Modak", fontSize: 40, lineHeight: 1, color }}>Gullak</span>
        <span style={{ fontFamily: "Anek", fontWeight: 600, fontSize: 20, color, opacity: 0.85 }}>{label}</span>
      </div>
    </div>
  );
}

// ---------- the plain Gullak card: the home page, a bad link, a shop that is gone ----------

export const PLAIN_WORDS = ["Gullak", "Scan-and-win coupons for small shops", "Customers scan your QR, play a 10-second game", "and show the coupon at the counter."];

export function PlainCard() {
  return (
    <div style={{ ...OG, display: "flex", position: "relative", background: PAPER, fontFamily: "Anek" }}>
      {img(fieldSvg(1200, 630, PAPER, "#B9502B", 0.16), 1200, 630, { left: 0, top: 0 })}
      {img(bulbsSvg(1200, 14), 1200, 70, { left: 0, top: 0 })}
      {img(marigoldsSvg(1200, 26), 1200, 40, { left: 0, top: 590 })}
      {img(gullakSvg(), 360, 360, { left: 90, top: 150 })}
      <div style={{ position: "absolute", left: 500, top: 150, width: 640, display: "flex", flexDirection: "column" }}>
        <span style={{ fontFamily: "Modak", fontSize: 168, lineHeight: 1, color: "#D7261E", textShadow: `7px 7px 0 ${INK}` }}>Gullak</span>
        <span style={{ fontWeight: 800, fontSize: 38, lineHeight: 1.15, color: INK, marginTop: 18 }}>{PLAIN_WORDS[1]}</span>
        <span style={{ fontWeight: 600, fontSize: 26, lineHeight: 1.3, color: INK, marginTop: 14, opacity: 0.85 }}>{PLAIN_WORDS[2] + " " + PLAIN_WORDS[3]}</span>
      </div>
    </div>
  );
}

// ---------- the shagun lifafa ----------

export type GiftShop = { name: string; name_local: string | null; city: string; initial: string; expires_at: string | Date };

export function giftWords(s: GiftShop, open: boolean) {
  const date = dayLabel(s.expires_at);
  const local = drawableDevanagari(s.name_local) ? s.name_local! : null;
  const w = open
    ? { head: "Lifafa khul chuka", line: "Yeh lifafa istemaal ho chuka ya purana ho gaya.", en: "This gift slip has already been opened." }
    : { head: "Ek muft khel", line: `Sirf ${s.name} par, ${date} tak`, en: `One free game, only at this shop, till ${date}.` };
  return { ...w, date, local, chalk: "Kisi dost ne aapke liye bheja hai", list: [w.head, w.line, w.en, "Kisi dost ne aapke liye bheja hai", "shagun ka lifafa", "शुभ", "KHUL CHUKA", s.name, s.city, s.initial, local ?? "", date] };
}

export function GiftCard({ shop, open }: { shop: GiftShop; open: boolean }) {
  const w = giftWords(shop, open);
  // the envelope is drawn on a 340 x 280 box, shown 1.75x
  const k = 1.75, ex = 52, ey = open ? 82 : 66;
  const at = (x: number, y: number) => ({ left: ex + x * k, top: ey + y * k });
  const blockY = open ? 206 : 190;
  const nameSize = Math.max(16, Math.min(30, Math.floor((132 * k - 16) / Math.max(6, shop.name.length * 0.56))));
  // a long shop name or a Devanagari line needs the room: "Ek muft khel" then sets on one line, so the
  // date and the Gullak mark always stay on the card
  const tight = !open && (!!w.local || [...`Sirf ${shop.name} par`].length > 24);
  return (
    <div style={{ ...OG, display: "flex", position: "relative", background: "#5B1F14", fontFamily: "Anek", color: PAPER }}>
      {img(fieldSvg(1200, 630, "#5B1F14", PAPER, 0.1, 16), 1200, 630, { left: 0, top: 0 })}
      {img(envelopeSvg(open), 340 * k, 280 * k, { left: ex, top: ey })}
      {/* the address block printed on the front: shop name and city */}
      <div style={{ position: "absolute", ...at(104, blockY), width: 132 * k, height: 44 * k, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: INK }}>
        <span style={{ fontWeight: 800, fontSize: nameSize, lineHeight: 1.05, textAlign: "center", maxWidth: 132 * k - 12 }}>{shop.name}</span>
        <span style={{ fontWeight: 600, fontSize: 20, lineHeight: 1.1 }}>{shop.city}</span>
      </div>
      {!open && <span style={{ position: "absolute", ...at(20, 135), fontFamily: "Modak", fontSize: 50, color: "#F4B400", lineHeight: 1 }}>शुभ</span>}
      {!open && (
        <div style={{ position: "absolute", ...at(149, 129), width: 42 * k, height: 42 * k, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontFamily: "Modak", fontSize: 40, lineHeight: 1, color: textOn("#D7261E") }}>{shop.initial}</span>
        </div>
      )}
      {open && (
        <div style={{ position: "absolute", left: 150, top: 300, display: "flex", padding: "6px 20px", border: "6px solid #D7261E", color: "#D7261E", background: "rgba(245,233,207,.9)", transform: "rotate(-9deg)" }}>
          <span style={{ fontFamily: "Modak", fontSize: 60, lineHeight: 1.1, letterSpacing: 2 }}>KHUL CHUKA</span>
        </div>
      )}

      <div style={{ position: "absolute", left: 682, top: 64, width: 470, height: 520, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", marginTop: open ? 70 : 12 }}>
          {!open && <span style={{ fontFamily: "Dekko", fontSize: 36, color: KRAFT, lineHeight: 1.1 }}>{w.chalk}</span>}
          <span style={{ fontFamily: "Modak", fontSize: open ? 86 : tight ? 76 : 104, lineHeight: 1, color: open ? PAPER : "#F4B400", textShadow: `6px 6px 0 ${INK}`, marginTop: 10 }}>{w.head}</span>
          {w.local && !open && <span style={{ fontFamily: "Anek", fontWeight: 800, fontSize: 34, marginTop: 14 }}>{w.local}</span>}
          <span style={{ fontWeight: 800, fontSize: 34, lineHeight: 1.15, marginTop: w.local && !open ? 2 : 18 }}>{open ? w.line : `Sirf ${shop.name} par`}</span>
          {!open && (
            <div style={{ display: "flex", marginTop: 18 }}>
              <div style={{ display: "flex", background: "#F4B400", color: INK, border: `4px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, padding: "6px 18px" }}>
                <span style={{ fontWeight: 800, fontSize: 32 }}>{`${w.date} tak`}</span>
              </div>
            </div>
          )}
          <span style={{ fontWeight: 600, fontSize: 25, lineHeight: 1.3, color: KRAFT, marginTop: 20 }}>{w.en}</span>
        </div>
        <Brand label="shagun ka lifafa" />
      </div>
    </div>
  );
}

// ---------- the shop's stall, and the comeback note ----------

export type StallShop = { name: string; name_local: string | null; city: string; palette: string; initial: string; keeper: KeeperParts };

export function shopWords(s: StallShop, comeback: boolean) {
  const head = comeback ? "Aapke liye ek khel wapas" : "Scan karo, khelo, jeeto";
  const en = comeback ? `A game is waiting for you at ${s.name}.` : "Scan the QR at the shop, play a sealed game and win a coupon.";
  const local = drawableDevanagari(s.name_local) ? s.name_local! : null;
  return { head, en, local, list: [head, en, s.name, s.city, s.initial, local ?? "", "Dukaan ka khel, counter ka thappa", "wapas aao"] };
}

export function ShopCard({ shop, comeback }: { shop: StallShop; comeback: boolean }) {
  const w = shopWords(shop, comeback);
  const { a, b } = pal(shop.palette);
  const k = 1.78, sx = 40, sy = 84; // the stall is 300 x 290, shown 1.78x
  // the signboard keeps a margin on both sides; a long name takes two lines there instead of running into the frame
  const chars = Math.max(6, [...shop.name].length * 0.62);
  const oneLine = Math.floor((168 * k - 28) / chars);
  const nameSize = oneLine >= 22 ? Math.min(36, oneLine) : Math.max(14, Math.min(26, Math.floor((2 * (168 * k - 28)) / chars)));
  // the right-hand title steps down for long names, so the brand line at the foot always has its room
  const titleSize = [...shop.name].length <= 18 ? 40 : [...shop.name].length <= 30 ? 32 : 26;
  return (
    <div style={{ ...OG, display: "flex", position: "relative", background: PAPER, fontFamily: "Anek", color: INK }}>
      {img(fieldSvg(1200, 630, PAPER, "#B9502B", 0.14), 1200, 630, { left: 0, top: 0 })}
      {img(bulbsSvg(1200, 14), 1200, 70, { left: 0, top: 0 })}
      {img(stallSvg({ kind: stallKind(shop.keeper?.prop ?? "kettle"), a, b, keeper: shop.keeper, pattern: hashSeed(shop.name) % 8 }), 300 * k, 290 * k, { left: sx, top: sy })}
      {/* the shop's name on its own signboard */}
      <div style={{ position: "absolute", left: sx + 66 * k, top: sy + 13 * k, width: 168 * k, height: 30 * k, padding: "0 14px", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontFamily: "Modak", fontSize: nameSize, lineHeight: 1, color: INK, textAlign: "center", textShadow: `2px 2px 0 ${b}` }}>{shop.name}</span>
      </div>

      <div style={{ position: "absolute", left: 640, top: 96, width: 520, height: 500, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 104, height: 104, borderRadius: 52, background: a, border: `5px solid ${INK}`, boxShadow: `5px 5px 0 ${INK}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontFamily: "Modak", fontSize: 58, lineHeight: 1, color: textOn(a) }}>{shop.initial}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <span style={{ fontWeight: 800, fontSize: titleSize, lineHeight: 1.05 }}>{shop.name}</span>
              {w.local && <span style={{ fontWeight: 800, fontSize: 30, lineHeight: 1.2 }}>{w.local}</span>}
              <span style={{ fontWeight: 600, fontSize: 26, opacity: 0.8 }}>{shop.city}</span>
            </div>
          </div>
          <div style={{ display: "flex", marginTop: 34 }}>
            <div style={{ display: "flex", background: comeback ? "#D7261E" : "#F4B400", color: comeback ? PAPER : INK, border: `5px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: "14px 26px 8px" }}>
              <span style={{ fontFamily: "Modak", fontSize: comeback ? 54 : 60, lineHeight: 1.05 }}>{w.head}</span>
            </div>
          </div>
          <span style={{ fontWeight: 600, fontSize: 25, lineHeight: 1.3, marginTop: 26, opacity: 0.85 }}>{w.en}</span>
        </div>
        <Brand color={INK} label="Dukaan ka khel, counter ka thappa" />
      </div>
    </div>
  );
}
