// SVG strings for the link previews (next/og). The same hand-drawn kit as the app, written as plain
// strings because the preview renderer takes an SVG image but not nested React art. No <text> here:
// every word on a preview is laid out by the renderer over these drawings, in Gullak's own fonts.
import { patternSvg } from "./art";
import type { KeeperParts } from "./keeper";

const INK = "#1C1210";
const PAPER = "#F5E9CF";

export const svgUri = (svg: string) => "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");

/** A flat field with a halftone dot screen, like the press-printed paper behind the app. */
export function fieldSvg(w: number, h: number, bg: string, dot: string, opacity: number, step = 14) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><pattern id="ht" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><circle cx="${step / 2}" cy="${step / 2}" r="${(step / 9).toFixed(2)}" fill="${dot}"/></pattern></defs>
<rect width="${w}" height="${h}" fill="${bg}"/><rect width="${w}" height="${h}" fill="url(#ht)" opacity="${opacity}"/></svg>`;
}

/** The shagun lifafa from the gift page: rani pink, a haldi flap and a wax seal. Closed while it still holds a game. */
export function envelopeSvg(open: boolean) {
  const body = open
    ? // flap folded back on its hinge, the pocket empty, the seal broken in two
      `<path d="M10 92 L170 8 L330 92 Z" fill="#F4B400" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<path d="M30 92 L170 22 L310 92 Z" fill="#F6D27A" opacity=".8"/>
<rect x="16" y="98" width="320" height="170" fill="${INK}" opacity=".85"/>
<rect x="10" y="92" width="320" height="170" fill="#8E1450" stroke="${INK}" stroke-width="3"/>
<path d="M10 128 L170 200 L330 128 L330 262 L10 262 Z" fill="#E2207B" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<path d="M10 262 L170 196 L330 262" fill="#C81A6C" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<path d="M14 256 H326" stroke="#F4B400" stroke-width="3" stroke-dasharray="7 5" opacity=".8"/>
<g transform="rotate(-24 150 64)"><path d="M131 64 a19 19 0 0 1 19 -19 v38 a19 19 0 0 1 -19 -19z" fill="#D7261E" stroke="${INK}" stroke-width="2.5"/></g>
<g transform="rotate(30 196 70)"><path d="M196 51 a19 19 0 0 1 0 38 z" fill="#D7261E" stroke="${INK}" stroke-width="2.5"/></g>
<rect x="104" y="206" width="132" height="44" fill="${PAPER}" stroke="${INK}" stroke-width="2"/>`
    : `<rect x="16" y="98" width="320" height="170" fill="${INK}" opacity=".85"/>
<rect x="10" y="92" width="320" height="170" fill="#E2207B" stroke="${INK}" stroke-width="3"/>
<path d="M10 92 L130 186 M330 92 L210 186" stroke="${INK}" stroke-width="2" opacity=".45"/>
<path d="M10 262 L170 172 L330 262" fill="#C81A6C" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
${Array.from({ length: 14 }, (_, i) => `<circle cx="${26 + i * 22}" cy="250" r="3" fill="#F4B400" opacity=".5"/>`).join("")}
<path d="M14 240 H326" stroke="#F4B400" stroke-width="3" stroke-dasharray="7 5" opacity=".8"/>
<rect x="104" y="190" width="132" height="44" fill="${PAPER}" stroke="${INK}" stroke-width="2"/>
<path d="M10 92 L170 176 L330 92 Z" fill="#F4B400" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<path d="M40 92 L170 160 L300 92" fill="none" stroke="#C98E00" stroke-width="2" stroke-dasharray="2 5"/>
<circle cx="172" cy="152" r="21" fill="${INK}"/>
<circle cx="170" cy="150" r="21" fill="#D7261E" stroke="${INK}" stroke-width="2.5"/>
<circle cx="170" cy="150" r="15" fill="none" stroke="#9E1712" stroke-width="1.5" stroke-dasharray="3 3"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 280" width="340" height="280">${body}</svg>`;
}

/** Clay gullak with a coin slot (components/art.tsx GullakArt). */
export function gullakSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
<ellipse cx="62" cy="70" rx="44" ry="40" fill="#D7261E" opacity=".3"/>
<path d="M60 18 q-12 0 -12 8 q-34 10 -34 44 q0 40 46 42 q46 -2 46 -42 q0 -34 -34 -44 q0 -8 -12 -8z" fill="#B9502B" stroke="${INK}" stroke-width="3"/>
<path d="M26 78 q34 16 68 0" stroke="#6E2C17" stroke-width="3" fill="none"/>
<path d="M30 60 q30 10 60 0" stroke="#F4B400" stroke-width="3" fill="none" stroke-dasharray="6 5"/>
<rect x="47" y="24" width="26" height="6" rx="3" fill="${INK}"/>
<path d="M36 44 q-6 10 -4 22" stroke="${PAPER}" stroke-width="4" stroke-linecap="round" opacity=".55" fill="none"/>
<path d="M44 106 h32 v6 h-32z" fill="#6E2C17" stroke="${INK}" stroke-width="2.5"/></svg>`;
}

/** A string of lit bulbs across the top, as over the stall. */
export function bulbsSvg(w: number, n: number) {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 70" width="${w}" height="70"><path d="M0 8 Q ${w / 2} 58 ${w} 8" stroke="${INK}" stroke-width="2.5" fill="none"/>`;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = t * w;
    const y = 8 + 100 * t * (1 - t) - 2; // on the quadratic: 8 + 2 * 50 * t(1-t)
    const col = ["#F4B400", "#D7261E", "#13804F", "#E2207B"][i % 4];
    s += `<circle cx="${x.toFixed(1)}" cy="${(y + 12).toFixed(1)}" r="17" fill="#FFE6A0" opacity=".7"/><rect x="${(x - 3).toFixed(1)}" y="${(y - 1).toFixed(1)}" width="6" height="6" fill="${INK}"/><ellipse cx="${x.toFixed(1)}" cy="${(y + 13).toFixed(1)}" rx="7" ry="10" fill="${col}" stroke="${INK}" stroke-width="2"/>`;
  }
  return s + "</svg>";
}

/** The marigold garland that hangs along the bottom of the home card. */
export function marigoldsSvg(w: number, n: number) {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 40" width="${w}" height="40"><path d="M0 6 Q ${w / 2} 34 ${w} 6" stroke="#13804F" stroke-width="3" fill="none"/>`;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    s += `<circle cx="${(t * w).toFixed(1)}" cy="${(6 + 56 * t * (1 - t)).toFixed(1)}" r="10" fill="${i % 2 ? "#FF7A1A" : "#F4B400"}" stroke="${INK}" stroke-width="2"/>`;
  }
  return s + "</svg>";
}

export type StallKind = "tapri" | "momo" | "kirana" | "salon";
/** What a shop's stall looks like follows what its dukaandaar holds. */
export const stallKind = (prop: string): StallKind => (prop === "steamer" ? "momo" : prop === "ledger" ? "kirana" : prop === "scissors" ? "salon" : "tapri");

function keeperSvg(k: KeeperParts, apron: string) {
  const face = k.face === "long" ? { rx: 21, ry: 27 } : k.face === "square" ? { rx: 24, ry: 23 } : { rx: 24, ry: 25 };
  const s = `stroke="${INK}" stroke-width="3"`;
  const prop: Record<string, string> = {
    ladle: `<g ${s}><path d="M38 172 l-10 -34" fill="none"/><ellipse cx="27" cy="136" rx="9" ry="6" fill="#8E9B94"/></g>`,
    steamer: `<g ${s}><rect x="16" y="160" width="40" height="14" fill="#B9502B"/><rect x="18" y="148" width="36" height="12" fill="#E2CDA2"/><path d="M28 140 q4 -6 0 -10 M44 140 q4 -6 0 -10" fill="none" stroke-width="2"/></g>`,
    tawa: `<g ${s}><ellipse cx="34" cy="172" rx="22" ry="7" fill="#1E2B24"/><path d="M56 172 h18"/></g>`,
    scissors: `<g ${s} fill="none"><circle cx="30" cy="178" r="5"/><circle cx="44" cy="178" r="5"/><path d="M33 174 l14 -24 M41 174 l-14 -24"/></g>`,
    ledger: `<g ${s}><rect x="18" y="156" width="34" height="24" fill="#D7261E"/><path d="M24 164 h22 M24 170 h16" stroke-width="2"/></g>`,
    kettle: `<g ${s}><path d="M22 160 h28 l-3 20 h-22z" fill="#8E9B94"/><path d="M50 164 q12 2 6 12" fill="none"/><path d="M22 162 q-10 -6 -12 -14" fill="none"/><path d="M30 150 q3 -5 0 -9 M40 150 q3 -5 0 -9" fill="none" stroke-width="2"/></g>`,
  };
  const head: Record<string, string> = {
    topi: `<path d="M56 66 q24 -16 48 0 l-3 -14 q-21 -8 -42 0z" fill="${PAPER}" ${s}/>`,
    pagdi: `<g ${s}><path d="M52 70 q28 -34 56 0 q-28 -10 -56 0z" fill="#FF7A1A"/><path d="M58 64 q22 -14 44 -2" fill="none" stroke-width="2"/><path d="M104 64 q12 6 8 22" fill="none"/></g>`,
    dupatta: `<path d="M50 96 q-4 -46 30 -50 q34 4 30 50 q-6 -30 -30 -32 q-24 2 -30 32z" fill="#E2207B" ${s}/>`,
    cap: `<path d="M56 70 q24 -26 48 0z M100 68 l20 2 l-2 4 l-20 -2z" fill="#0E8A86" ${s}/>`,
    bun: `<g fill="${INK}"><path d="M56 78 q24 -36 48 0 q-24 -14 -48 0z"/><circle cx="80" cy="52" r="10"/></g>`,
    none: `<path d="M58 74 q22 -26 44 0 q-22 -10 -44 0z" fill="${INK}"/>`,
  };
  const stache =
    k.stache === "thin" ? `<path d="M70 96 q10 -4 20 0" stroke="${INK}" stroke-width="3" fill="none"/>`
    : k.stache === "handlebar" ? `<path d="M62 92 q4 8 12 3 q6 -3 6 -3 q0 0 6 3 q8 5 12 -3" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : "";
  const specs = k.specs ? `<g fill="none" stroke="${INK}" stroke-width="2"><circle cx="71" cy="84" r="7"/><circle cx="89" cy="84" r="7"/><path d="M78 84h4"/></g>` : "";
  return `<path d="M44 196 q-4 -62 36 -74 q40 12 36 74z" fill="${PAPER}" ${s}/>
<path d="M58 196 l4 -58 h36 l4 58z" fill="${apron}" ${s}/>
<path d="M66 150 h28" stroke="${INK}" stroke-width="2" stroke-dasharray="3 3"/>
<path d="M52 132 q-20 18 -14 40" stroke="${INK}" stroke-width="11" stroke-linecap="round" fill="none"/>
<path d="M52 132 q-20 18 -14 40" stroke="#C98A5B" stroke-width="7" stroke-linecap="round" fill="none"/>
${prop[k.prop] ?? prop.kettle}
<path d="M108 132 q22 -6 26 -30" stroke="${INK}" stroke-width="11" stroke-linecap="round" fill="none"/>
<path d="M108 132 q22 -6 26 -30" stroke="#C98A5B" stroke-width="7" stroke-linecap="round" fill="none"/>
<circle cx="134" cy="98" r="7" fill="#C98A5B" stroke="${INK}" stroke-width="2.5"/>
<path d="M72 116 h16 v10 h-16z" fill="#C98A5B" stroke="${INK}" stroke-width="2.5"/>
<ellipse cx="81.5" cy="88" rx="${face.rx}" ry="${face.ry}" fill="#D7261E" opacity=".35"/>
<ellipse cx="80" cy="87" rx="${face.rx}" ry="${face.ry}" fill="#C98A5B" ${s}/>
<circle cx="71" cy="84" r="2.6" fill="${INK}"/><circle cx="89" cy="84" r="2.6" fill="${INK}"/>
${specs}
<path d="M74 103 q6 4 12 0" stroke="${INK}" stroke-width="2.2" fill="none"/>
${stache}
${head[k.head] ?? head.none}`;
}

function wallSvg(kind: StallKind, a: string, b: string) {
  if (kind === "kirana")
    return `<g stroke="${INK}" stroke-width="2">${[100, 140]
      .map((y, r) => `<rect x="40" y="${y + 24}" width="220" height="6" fill="#6E2C17"/>` + Array.from({ length: 9 }, (_, i) => `<rect x="${46 + i * 24}" y="${y + (i % 3) * 3}" width="18" height="${24 - (i % 3) * 3}" fill="${[a, b, "#13804F", PAPER, "#E2207B", "#0E8A86"][(i + r * 2) % 6]}"/>`).join(""))
      .join("")}</g>`;
  if (kind === "salon")
    return `<g stroke="${INK}" stroke-width="2.5"><ellipse cx="72" cy="128" rx="26" ry="36" fill="#BFD7D2"/><path d="M58 108 l14 -10" stroke="${PAPER}" stroke-width="3"/><ellipse cx="228" cy="128" rx="26" ry="36" fill="#BFD7D2"/><path d="M214 108 l14 -10" stroke="${PAPER}" stroke-width="3"/><rect x="140" y="84" width="20" height="8" fill="${a}"/></g>`;
  if (kind === "momo")
    return `<g stroke="${INK}" stroke-width="2"><path d="M42 96 h216" stroke-dasharray="2 6"/>${Array.from({ length: 6 }, (_, i) => `<path d="M${54 + i * 38} 96 v10 q0 10 8 10 q8 0 8 -10 v-10" fill="${i % 2 ? a : "#F4B400"}"/>`).join("")}<rect x="200" y="128" width="54" height="36" fill="${PAPER}"/></g>`;
  return `<g stroke="${INK}" stroke-width="2"><rect x="44" y="96" width="50" height="34" fill="${PAPER}"/><path d="M200 112 h60"/>${Array.from({ length: 4 }, (_, i) => `<path d="M${204 + i * 14} 98 h10 l-1.5 14 h-7z" fill="#F4E1B0"/>`).join("")}</g>`;
}

function counterSvg(kind: StallKind, a: string, b: string) {
  if (kind === "tapri")
    return `<g stroke="${INK}" stroke-width="2.5"><rect x="48" y="176" width="44" height="20" fill="#6E2C17"/><path d="M54 176 q0 -30 16 -30 q16 0 16 30z" fill="#8E9B94"/><path d="M86 160 l14 -10"/><path d="M62 140 q4 -10 0 -18 M72 138 q4 -10 0 -18" fill="none" stroke-width="2" opacity=".55"/>${Array.from({ length: 3 }, (_, i) => `<path d="M${206 + i * 20} 178 h14 l-2 18 h-10z" fill="#F4E1B0"/><rect x="${208.5 + i * 20}" y="184" width="9" height="11" fill="#B9502B" stroke="none"/>`).join("")}</g>`;
  if (kind === "momo")
    return `<g stroke="${INK}" stroke-width="2.5">${[0, 1, 2].map((i) => `<rect x="${54 + i * 3}" y="${180 - i * 14}" width="${50 - i * 6}" height="14" fill="${i === 2 ? "#E2CDA2" : "#B9502B"}"/>`).join("")}<path d="M66 148 q4 -10 0 -18 M80 146 q4 -10 0 -18 M94 148 q4 -10 0 -18" fill="none" stroke-width="2" opacity=".55"/><ellipse cx="226" cy="190" rx="26" ry="6" fill="${PAPER}"/>${Array.from({ length: 5 }, (_, i) => `<path d="M${208 + i * 9} 188 q4 -10 8 0z" fill="#FBF4E2" stroke-width="1.5"/>`).join("")}</g>`;
  if (kind === "kirana")
    return `<g stroke="${INK}" stroke-width="2.5"><rect x="52" y="168" width="34" height="28" fill="${a}"/><rect x="58" y="160" width="22" height="8" fill="#6E2C17"/><path d="M206 196 l10 -26 h32 l10 26z" fill="#C8962E"/><path d="M232 170 v-22 M222 148 h20"/></g>`;
  return `<g stroke="${INK}" stroke-width="2.5"><rect x="50" y="170" width="20" height="26" fill="${b}"/><rect x="74" y="164" width="14" height="32" fill="${a}"/><path d="M216 196 q0 -24 18 -24 q18 0 18 24z" fill="#8E9B94"/></g>`;
}

function qrGlyph() {
  const cells = [5, 7, 9, 12, 14, 18, 19, 22, 25, 27, 30, 31, 33, 36, 38, 41, 43, 44, 47];
  return (
    [[5, 5], [27, 5], [5, 27]].map(([x, y]) => `<rect x="${x}" y="${y}" width="12" height="12" fill="${INK}"/><rect x="${x + 2.5}" y="${y + 2.5}" width="7" height="7" fill="${PAPER}"/><rect x="${x + 4.5}" y="${y + 4.5}" width="3" height="3" fill="${INK}"/>`).join("") +
    cells.map((c) => `<rect x="${21 + (c % 6) * 3.4}" y="${21 + Math.floor(c / 6) * 2.6}" width="3" height="2.4" fill="${INK}"/>`).join("")
  );
}

/** One shopfront, as on the landing lane (components/lane/Stall.tsx), in the shop's own palette and with its own dukaandaar.
 *  The signboard's paper panel (x 66..234, y 13..43 of the 300 x 290 box) is left blank for the name. */
export function stallSvg(o: { kind: StallKind; a: string; b: string; keeper: KeeperParts; pattern: number }) {
  const { kind, a, b } = o;
  const stripes = Array.from({ length: 10 }, (_, i) => `<path d="M${8 + i * 28.4} 52 h28.4 v28 q-14.2 14 -28.4 0z" fill="${i % 2 ? PAPER : a}" stroke="${INK}" stroke-width="2.5"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 290" width="300" height="290">
<defs><pattern id="ht" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.1" fill="${INK}" opacity=".18"/></pattern>
<clipPath id="sign"><rect x="44" y="6" width="212" height="44"/></clipPath></defs>
<path d="M0 262 h300 l-10 26 h-280z" fill="#8E9B94" stroke="${INK}" stroke-width="3"/>
<path d="M14 270 h60 M96 276 h48 M168 270 h70 M250 278 h30" stroke="${INK}" stroke-width="1.5" opacity=".45"/>
<rect x="18" y="74" width="264" height="190" fill="#E2CDA2" stroke="${INK}" stroke-width="3"/>
<rect x="18" y="74" width="264" height="190" fill="url(#ht)"/>
<rect x="18" y="74" width="16" height="190" fill="${b}" stroke="${INK}" stroke-width="3"/>
<rect x="266" y="74" width="16" height="190" fill="${b}" stroke="${INK}" stroke-width="3"/>
${wallSvg(kind, a, b)}
<svg x="96" y="92" width="108" height="135" viewBox="0 0 160 200">${keeperSvg(o.keeper, b)}</svg>
<rect x="26" y="196" width="248" height="14" fill="#7A4A26" stroke="${INK}" stroke-width="3"/>
<rect x="34" y="210" width="232" height="52" fill="#8A5A32" stroke="${INK}" stroke-width="3"/>
<path d="M92 210 v52 M150 210 v52 M208 210 v52" stroke="${INK}" stroke-width="1.5" opacity=".4"/>
<g transform="translate(126 214)"><rect x="2" y="2" width="44" height="44" fill="${INK}"/><rect width="44" height="44" fill="${PAPER}" stroke="${INK}" stroke-width="2.5"/>${qrGlyph()}</g>
${counterSvg(kind, a, b)}
<g transform="translate(1.5 1)" opacity=".45"><path d="M8 52 h284 v28 q-14 14 -28.4 0 q-14 14 -28.4 0 q-14 14 -28.4 0 q-14 14 -28.4 0 q-14 14 -28.4 0 q-14 14 -28.4 0 q-14 14 -28.4 0 q-14 14 -28.4 0 q-14 14 -28.4 0 q-14 14 -28.4 0z" fill="#E2207B"/></g>
${stripes}
<rect x="47" y="9" width="212" height="44" fill="${INK}"/>
<g clip-path="url(#sign)"><g transform="translate(44 6)">${patternSvg(o.pattern, 212, 44, a, b)}</g></g>
<rect x="44" y="6" width="212" height="44" fill="none" stroke="${INK}" stroke-width="3"/>
<rect x="66" y="13" width="168" height="30" fill="${PAPER}" stroke="${INK}" stroke-width="2.5"/>
</svg>`;
}
