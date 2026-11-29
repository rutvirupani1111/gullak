// The win burst: a short shower shaped like the prize itself, fired only after the server has sealed a win.
// canvas-confetti is fetched the moment a win comes back, never on page load, and draws in a worker on one
// fixed canvas that taps pass straight through. Reduced motion, or a calm/lite phone, gets less or nothing.
import type confettiT from "canvas-confetti";

type Confetti = typeof confettiT;
type Prize = { kind: string; label_hi: string; label_en: string };
export type BurstShape = "chai" | "glass" | "mithai" | "coins" | "marigold";

let lib: Promise<Confetti> | null = null;
/** Starts loading the burst code. Called once the /play answer says "win". */
export function warmBurst() {
  if (!lib) lib = import("canvas-confetti").then((m) => m.default);
  return lib;
}

let fire: confettiT.CreateTypes | null = null;
function cannon(c: Confetti) {
  if (fire) return fire;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.gk = "burst";
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:80";
  document.body.appendChild(canvas);
  fire = c.create(canvas, { resize: true, useWorker: true, disableForReducedMotion: true });
  return fire;
}

const DRINK = /\b(chai|tea|coffee|kulhad|kadak)\b/i;
const GLASS = /\b(lassi|thandai|chaas|doodh|milk|sharbat|juice)\b/i;
const SWEET = /\b(mithai|jalebi|kaju|katli|laddoo|ladoo|laddu|gujiya|sewaiyan|sheer|barfi|peda|rasgulla|gulab|halwa|kheer|rabri|imarti|sandesh|sweets?)\b/i;

/** Chai cups for a free chai, mithai for a sweet, coins for money off, marigolds for anything else. */
export function prizeShape(p: Prize): BurstShape {
  if (p.kind === "pct_off" || p.kind === "flat_off") return "coins";
  const t = `${p.label_en} ${p.label_hi}`;
  if (DRINK.test(t)) return "chai";
  if (GLASS.test(t)) return "glass";
  if (SWEET.test(t)) return "mithai";
  return "marigold";
}

const EMOJI: Record<Exclude<BurstShape, "coins">, string> = { chai: "\u2615\uFE0F", glass: "🥛", mithai: "🍬", marigold: "🌼" };
const shapes = new Map<string, confettiT.Shape>();
function emoji(c: Confetti, kind: Exclude<BurstShape, "coins">, scalar: number) {
  const key = kind + scalar;
  let s = shapes.get(key);
  if (!s) {
    s = c.shapeFromText({ text: EMOJI[kind], scalar }); // rasterised once, then reused
    shapes.set(key, s);
  }
  return s;
}

/** Where on screen (0..1) the burst starts: the centre of the thing that just revealed the prize. */
export function originOf(el: Element | null | undefined) {
  const r = el?.getBoundingClientRect();
  if (!r || !innerWidth || !innerHeight) return { x: 0.5, y: 0.45 };
  const clamp = (v: number) => Math.min(0.95, Math.max(0.05, v));
  return { x: clamp((r.left + r.width / 2) / innerWidth), y: clamp((r.top + r.height / 2) / innerHeight) };
}

const slowPhone = (lite: boolean) => lite || (navigator.hardwareConcurrency || 8) <= 4;
const BRASS = ["#F4B400", "#E0A100", "#C98E00", "#FFD54A"];

async function shower(kind: BurstShape, origin: { x: number; y: number }, o: { count: number; spread: number; velocity: number; ticks: number }) {
  const c = await warmBurst();
  const f = cannon(c);
  const scalar = kind === "coins" ? 1.8 : 2;
  const base = { particleCount: o.count, spread: o.spread, startVelocity: o.velocity, ticks: o.ticks, origin, gravity: 0.95, decay: 0.91, scalar, disableForReducedMotion: true };
  if (kind === "coins") return void f({ ...base, shapes: ["circle"], colors: BRASS }); // coins flip as they fall
  let shape: confettiT.Shape;
  try {
    shape = emoji(c, kind, scalar);
  } catch {
    return void f({ ...base, shapes: ["circle"], colors: BRASS }); // no OffscreenCanvas on this phone: plain brass coins
  }
  f({ ...base, flat: true, shapes: [shape] }); // flat keeps a chai cup upright and readable
}

/** One burst for one sealed win. */
export function prizeBurst(prize: Prize, origin: { x: number; y: number }, lite: boolean) {
  const low = slowPhone(lite);
  return shower(prizeShape(prize), origin, { count: low ? 25 : 40, spread: 80, velocity: 36, ticks: 120 }).catch(() => {});
}

/** A smaller marigold puff when a friend's lifafa is safely kept in the gullak. */
export function marigoldPuff(origin: { x: number; y: number }) {
  const low = slowPhone(false);
  return shower("marigold", origin, { count: low ? 12 : 18, spread: 110, velocity: 22, ticks: 90 }).catch(() => {});
}
