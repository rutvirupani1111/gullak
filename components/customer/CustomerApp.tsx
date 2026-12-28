"use client";
import { prizeName as nameFor, type PrizeNames } from "@/lib/prizeName";
import { useCallback, useEffect, useRef, useState } from "react";
import { Amt, Bulbs, GullakArt, Keeper, type KeeperT } from "@/components/art";
import { sha256, utf8, leadingZeroBits, b64ToBytes } from "@/lib/sha256";
import { pal, moharSvg } from "@/lib/art";
import { idbPut, idbReplace } from "@/lib/idb";
import { useOfflineShell } from "./Offline";
import { usePageLang } from "./usePageLang";
import { minuteLabel } from "@/lib/time";
import { Chakri, Patti, Toss, type PlayResult } from "./Games";
import { originOf, prizeBurst, warmBurst } from "@/lib/burst";

type Shop = { slug: string; name: string; name_local: string | null; address: string; city: string; palette: string; initial: string; keeper: KeeperT; is_demo: boolean; pub: string; kv: number; language: string };
type Prize = { id: string; label_hi: string; label_en: string; label_deva?: string | null; kind: string; tier: number; minBill?: number; remaining: number | null; total: number | null; pct: number };
type Ready = {
  eligible: boolean; reason?: string; nextPlayAt?: string; visitN: number; bonus?: string;
  campaign: { id: string; game: "chakri" | "patti" | "toss"; title_hi: string; title_en: string; period: string; open_minute: number; close_minute: number; live_qr_required: boolean; geofence_m?: number | null } | null;
  prizes: Prize[]; layout: { prizeId: string; pct: number }[]; challenge: { nonce: string; bits: number; exp: number } | null; tossSeed: number;
};
type Lang = "hi" | "hinglish" | "en";
const LANGS: [Lang, string][] = [["hi", "हिं"], ["hinglish", "Hinglish"], ["en", "EN"]];

const T = {
  noDl: { hi: "कोई डाउनलोड नहीं। कोई नंबर नहीं।", hinglish: "Koi download nahi. Koi number nahi.", en: "No download. No number needed." },
  prizes: { hi: "आज के इनाम", hinglish: "Aaj ke inaam", en: "Today's prizes" },
  play: { hi: "खेलो", hinglish: "Khelo", en: "Play" },
  getting: { hi: "तैयारी...", hinglish: "Taiyaari...", en: "Getting ready..." },
  howto: { hi: "खेलो दबाओ। जीतो तो बिल देते समय कूपन काउंटर पर दिखाओ।", hinglish: "Khelo dabao. Jeeto to bill dete waqt coupon counter par dikhao.", en: "Press Play. If you win, show the coupon at the counter when you pay." },
  played: { hi: "आज खेल लिया। कल फिर आना।", hinglish: "Aaj khel liya. Kal phir aana.", en: "You have played today. Come back tomorrow." },
  playedWeek: { hi: "इस हफ़्ते खेल लिया। अगले हफ़्ते फिर आना।", hinglish: "Is hafte khel liya. Agle hafte phir aana.", en: "You have played this week. Come back next week." },
  playedGame: { hi: "यह खेल आप खेल चुके हो। इसमें एक ही बार खेल सकते हैं।", hinglish: "Yeh khel aap khel chuke ho. Ismein ek hi baar khel sakte hain.", en: "You have played this game. It is one play per phone." },
  soldOut: { hi: "आज के इनाम ख़त्म। कल फिर आना।", hinglish: "Aaj ke inaam khatam. Kal phir aana.", en: "Today's prizes are finished. Come back tomorrow." },
  net: { hi: "नेटवर्क नहीं मिला। दोबारा कोशिश हो रही है।", hinglish: "Network nahi mila. Dobara try kar rahe hain.", en: "No network. Trying again." },
  lose: { hi: "इस बार नहीं। कल फिर आना।", hinglish: "Is baar nahi. Kal phir aana.", en: "Not this time. Come back tomorrow." },
  loseWeek: { hi: "इस बार नहीं। अगले हफ़्ते फिर आना।", hinglish: "Is baar nahi. Agle hafte phir aana.", en: "Not this time. Come back next week." },
  loseGame: { hi: "इस बार नहीं।", hinglish: "Is baar nahi.", en: "Not this time." },
  winTitle: { hi: "आप जीते!", hinglish: "Aap jeete!", en: "You won!" },
  smallTitle: { hi: "छोटा इनाम आपका", hinglish: "Chhota inaam aapka", en: "A small prize for you" },
  won: { hi: "कूपन आपकी गुल्लक में है। बिल देते समय काउंटर पर दिखाओ।", hinglish: "Coupon aapki gullak mein hai. Bill dete waqt counter par dikhao.", en: "The coupon is in your gullak. Show it at the counter when you pay." },
  demo: { hi: "डेमो दुकान: यह असली दुकान नहीं है", hinglish: "Demo dukaan: yeh asli dukaan nahi hai", en: "Demo shop: not a real shop" },
  wallet: { hi: "गुल्लक खोलो", hinglish: "Gullak kholo", en: "Open my gullak" },
  rules: { hi: "नियम और असली चांस", hinglish: "Niyam aur asli odds", en: "Rules and real odds" },
  left: { hi: "बचे", hinglish: "bache", en: "left" },
  always: { hi: "हमेशा मिलता है", hinglish: "hamesha milta hai", en: "never runs out" },
  minBill: { hi: "कम से कम बिल", hinglish: "kam se kam bill", en: "min bill" },
  hit1: { hi: "1 निशाना चाहिए", hinglish: "1 nishaana chahiye", en: "needs 1 hit" },
  hit3: { hi: "3 निशाने चाहिए", hinglish: "3 nishaane chahiye", en: "needs 3 hits" },
  tossOdds: { hi: "ये चांस 3 निशानों पर हैं।", hinglish: "Yeh odds 3 nishaanon par hain.", en: "Odds shown are for 3 hits." },
  liveQr: { hi: "काउंटर वाले फ़ोन का QR स्कैन करो।", hinglish: "Counter wale phone ka QR scan karo.", en: "Scan the QR on the counter phone." },
  rate: { hi: "इस नेटवर्क से बहुत खेल हो गए। थोड़ी देर बाद आना।", hinglish: "Is network se bahut khel ho gaye. Thodi der baad aana.", en: "Too many plays from this network. Come back a little later." },
  unverified: { hi: "मोहर यहाँ जाँच नहीं पाए। काउंटर पर जाँच होगी।", hinglish: "Mohar jaanch nahi paaye. Counter par dikhao, wahan jaanch hogi.", en: "Could not check the seal here. Staff will check it at the counter." },
  fake: { hi: "मोहर मेल नहीं खा रही। यह नतीजा नकली हो सकता है।", hinglish: "Mohar mel nahi kha rahi. Yeh nateeja nakli ho sakta hai.", en: "The seal does not match. This result may be fake." },
  bonusCb: { hi: "आपके लिए बोनस खेल!", hinglish: "Aapke liye bonus khel!", en: "A bonus game for you!" },
  bonusGift: { hi: "दोस्त का लिफ़ाफ़ा: एक बोनस खेल", hinglish: "Dost ka lifafa: ek bonus khel", en: "A friend's gift slip: one bonus game" },
  gift: { hi: "दोस्त को भेजो", hinglish: "Dost ko bhejo", en: "Send one to a friend" },
  giftNote: { hi: "दोस्त को एक खेल मिलेगा, पर सिर्फ़ इसी दुकान पर।", hinglish: "Dost ko ek khel milega, par sirf isi dukaan par.", en: "Your friend gets one game, only at this shop." },
  bulbsOff: { hi: "दुकान अभी बंद है", hinglish: "Dukaan abhi band hai", en: "The shop is shut for now" },
  show: { hi: "काउंटर पर दिखाओ", hinglish: "Counter par dikhao", en: "Show at the counter" },
  geoAsk: { hi: "यह खेल सिर्फ़ दुकान पर चलता है। खेलो दबाने पर फ़ोन जगह पूछेगा, वह कहीं सेव नहीं होती।", hinglish: "Yeh khel sirf dukaan par chalta hai. Khelo dabane par phone jagah poochhega. Jagah kahin save nahi hoti.", en: "This game only works at the shop. Your phone will ask for your location when you press Play. It is never stored." },
  geoNo: { hi: "जगह नहीं मिली। फ़ोन में location चालू करके दुकान पर दोबारा खेलो दबाओ।", hinglish: "Jagah nahi mili. Phone mein location on karke dukaan par dobara Khelo dabao.", en: "Could not get your location. Turn location on and press Play again at the shop." },
  geoWait: { hi: "जगह देख रहे हैं...", hinglish: "Jagah dekh rahe hain...", en: "Checking where you are..." },
  langPick: { hi: "भाषा", hinglish: "Bhasha", en: "Language" },
  noGame: { hi: "आज बोर्ड पर कोई खेल नहीं है।", hinglish: "Aaj board par koi khel nahi.", en: "No game on the board today." },
};

async function solvePow(nonce: string, bits: number, signal: { stop: boolean }): Promise<string> {
  let x = 0;
  while (!signal.stop) {
    const end = x + 1500;
    for (; x < end; x++) if (leadingZeroBits(sha256(utf8(nonce + x.toString(36)))) >= bits) return x.toString(36);
    await new Promise((r) => setTimeout(r, 0));
  }
  return "";
}

function canonical(o: Record<string, unknown>) {
  return JSON.stringify(Object.keys(o).sort().reduce<Record<string, unknown>>((a, k) => ((a[k] = o[k]), a), {}));
}
/** The public key a result names by kv: this page's own, or after the owner rotated keys, the matching published one. */
async function sealKey(shop: Shop, kv: unknown): Promise<string | null> {
  if (kv === undefined || kv === shop.kv) return shop.pub;
  try {
    const r = await fetch(`/api/v1/s/${shop.slug}/keys`, { cache: "no-store" });
    const j: { keys: { kv: number; publicKey: string }[] } = await r.json();
    return j.keys.find((k) => k.kv === kv)?.publicKey ?? null;
  } catch {
    return null;
  }
}
async function verifySig(pubB64: string, payload: Record<string, unknown>, sigB64: string): Promise<boolean | null> {
  try {
    const key = await crypto.subtle.importKey("raw", b64ToBytes(pubB64) as BufferSource, { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, b64ToBytes(sigB64) as BufferSource, utf8(canonical(payload)) as BufferSource);
  } catch {
    return null; // this browser cannot check Ed25519; staff check the seal at the counter.
  }
}

export default function CustomerApp({ shop, query }: { shop: Shop; query: { lqt?: string; cb?: string; src?: string; khula?: string } }) {
  const [lang, setLang] = useState<Lang>(shop.language === "en" ? "en" : "hinglish");
  usePageLang(lang);
  const [giftMsg, setGiftMsg] = useState<string | null>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [netErr, setNetErr] = useState(false);
  const [pow, setPow] = useState<string | null>(null);
  const [result, setResult] = useState<PlayResult | null>(null);
  const [phase, setPhase] = useState<"counter" | "game" | "done">("counter");
  const [count, setCount] = useState(0);
  const [pinned, setPinned] = useState<{ id: string; expiresAt: string } | null>(null);
  const pinFrom = useCallback((list: { id: string; status: string; expiresAt: string; shop: { slug: string } }[]) => {
    const live = list.filter((x) => x.shop?.slug === shop.slug && x.status === "issued" && new Date(x.expiresAt).getTime() > Date.now());
    live.sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());
    setPinned(live[0] ? { id: live[0].id, expiresAt: String(live[0].expiresAt) } : null);
  }, [shop.slug]);
  const [verified, setVerified] = useState<boolean | null>(true);
  const [err, setErr] = useState<string | null>(null);
  const [calm, setCalm] = useState(false);
  const [dusk, setDusk] = useState(false);
  // lite mode: a slow phone keeps every result and every word, and drops the particles and half the bulbs
  const [lite, setLite] = useState(false);
  // the docked gullak steps aside once the result card is up, so it never covers the card's words or buttons
  const [dockOff, setDockOff] = useState(false);
  const gameRef = useRef<HTMLDivElement>(null);
  const scanSrc = query.lqt ? "live" : query.cb ? "comeback" : query.src === "poster" ? "poster" : "direct";
  const gullakRef = useRef<HTMLButtonElement>(null);
  const powSig = useRef({ stop: false });
  const geoRef = useRef<{ lat: number; lng: number; acc: number } | undefined>(undefined);
  const burstFor = useRef<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  useOfflineShell();
  const p = pal(shop.palette);
  const t = (k: keyof typeof T) => T[k][lang];
  const msg = (d: { message_hi?: string; message_en?: string }) => (lang === "en" ? d.message_en : d.message_hi) ?? "";

  useEffect(() => {
    try {
      const l = localStorage.getItem("gk.lang");
      if (l === "en" || l === "hi" || l === "hinglish") setLang(l);
      if (localStorage.getItem("gk.lite") === "1") setLite(true);
      const mirror = JSON.parse(localStorage.getItem("gk.coupons") || "[]");
      setCount(mirror.filter((c: { status: string }) => c.status === "issued").length);
      pinFrom(mirror);
    } catch {}
    setCalm(matchMedia("(prefers-reduced-motion: reduce)").matches);
    const h = new Date(Date.now() + 330 * 60000).getUTCHours();
    setDusk(h >= 18 || h < 6);
    try {
      navigator.sendBeacon?.(`/api/v1/s/${shop.slug}/scan`, new Blob([JSON.stringify({ src: scanSrc, lqt: query.lqt })], { type: "application/json" }));
    } catch {}
    fetch("/api/v1/wallet").then((r) => r.json()).then((w) => {
      setCount(w.coupons.filter((c: { status: string }) => c.status === "issued").length);
      pinFrom(w.coupons);
      idbReplace(w.coupons);
    }).catch(() => {});
  }, [shop.slug, query.lqt, query.cb, query.src]);

  const giftTok = () => {
    try { return localStorage.getItem("gk.gift." + shop.slug) ?? undefined; } catch { return undefined; }
  };
  const loadReady = useCallback(async (attempt = 0): Promise<void> => {
    try {
      const r = await fetch(`/api/v1/s/${shop.slug}/ready`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ src: scanSrc, lqt: query.lqt, comebackToken: query.cb, giftToken: giftTok() }) });
      if (!r.ok) throw new Error(String(r.status));
      const d: Ready = await r.json();
      setNetErr(false);
      setReady(d);
      if (d.challenge) {
        powSig.current = { stop: false };
        solvePow(d.challenge.nonce, d.challenge.bits, powSig.current).then((x) => x && setPow(x));
      }
    } catch {
      setNetErr(true);
      const wait = [1000, 2000, 4000][Math.min(attempt, 2)];
      setTimeout(() => loadReady(attempt + 1), wait);
    }
  }, [shop.slug, query.lqt, query.cb]); // eslint-disable-line react-hooks/exhaustive-deps

  // the page lands straight on the prizes and the Play button: no gate to open first
  useEffect(() => {
    loadReady();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // after Khelo the game is brought to the middle of the screen, so the wheel and its button are both in view
  useEffect(() => {
    if (phase !== "game") return;
    const r = requestAnimationFrame(() => gameRef.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" }));
    return () => cancelAnimationFrame(r);
  }, [phase, calm]);

  // frame-time monitor: the median of 30 frames after the page lands; above 20 ms (under 50 fps) this phone gets lite mode
  useEffect(() => {
    if (lite || calm) return;
    const times: number[] = [];
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      times.push(now - last);
      last = now;
      if (times.length < 31) raf = requestAnimationFrame(tick);
      else {
        const med = times.slice(1).sort((a, b) => a - b)[15];
        if (med > 20) {
          setLite(true);
          try { localStorage.setItem("gk.lite", "1"); } catch {}
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [lite, calm]);

  const play = useCallback(
    async (extra?: { toss?: { throws: { t: number; vx: number; vy: number }[] } }): Promise<PlayResult | null> => {
      if (!ready?.challenge || !pow) return null;
      let key = sessionStorage.getItem("gk.idem." + ready.campaign!.id);
      if (!key) {
        key = crypto.randomUUID();
        sessionStorage.setItem("gk.idem." + ready.campaign!.id, key);
      }
      const bodyStr = JSON.stringify({ idempotencyKey: key, nonce: ready.challenge.nonce, pow, lqt: query.lqt, comebackToken: query.cb, giftToken: ready.bonus === "gift" ? giftTok() : undefined, geo: geoRef.current, ...extra });
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const r = await fetch(`/api/v1/s/${shop.slug}/play`, { method: "POST", headers: { "content-type": "application/json" }, body: bodyStr });
          const d = await r.json();
          if (!r.ok) {
            setErr(msg(d));
            sessionStorage.removeItem("gk.idem." + ready.campaign!.id);
            if (d.error === "geofence") {
              // back to the counter with a fresh challenge, so the next Khelo asks for the location again
              geoRef.current = undefined;
              setPow(null);
              setPhase("counter");
              loadReady();
            }
            return null;
          }
          if (d.payload && d.sig) {
            const pub = await sealKey(shop, d.payload.kv);
            const ok = pub ? await verifySig(pub, d.payload, d.sig) : null;
            if (ok === false) {
              setErr(t("fake"));
              return null;
            }
            setVerified(ok);
          }
          // the signed result goes into the phone's own gullak before any animation lands, so a lost network after this point loses nothing
          if (d.couponId && d.payload && d.prize) {
            await idbPut({
              id: d.couponId, code: d.payload.k, status: "issued", issuedAt: d.payload.i, expiresAt: d.payload.e,
              label_hi: d.prize.label_hi, label_en: d.prize.label_en, label_deva: d.prize.label_deva ?? null, kind: d.prize.kind, minBill: d.prize.minBill ?? 0,
              shop: { slug: shop.slug, name: shop.name, palette: shop.palette, initial: shop.initial, address: shop.address },
              mohar: moharSvg(d.sig, shop.palette, shop.initial), redeemedAt: null,
            });
          }
          sessionStorage.removeItem("gk.idem." + ready.campaign!.id);
          if (ready.bonus === "gift") try { localStorage.removeItem("gk.gift." + shop.slug); } catch {}
          setResult(d);
          if (d.outcome === "win") void warmBurst(); // the burst's code is fetched only once the server has said "win"
          return d;
        } catch {
          await new Promise((res) => setTimeout(res, 800 * (attempt + 1))); // same key, same result
        }
      }
      setErr(t("net"));
      return null;
    },
    [ready, pow, shop.slug, shop.pub, query.lqt, query.cb, lang],
  );

  const landed = useCallback(
    (res: PlayResult, fromEl: HTMLElement | null) => {
      setPhase("done");
      // the reveal ends in a shower shaped like the sealed prize: once per play, never for a loss, never in calm mode
      if (res.outcome === "win" && res.prize && !calm && burstFor.current !== res.playId) {
        burstFor.current = res.playId;
        void prizeBurst(res.prize, originOf(fromEl), lite);
      }
      if (!res.couponId) {
        setDockOff(true);
        return;
      }
      fetch("/api/v1/wallet").then((r) => r.json()).then((w) => { pinFrom(w.coupons); return idbReplace(w.coupons); }).catch(() => {});
      const target = gullakRef.current;
      if (!fromEl || !target || calm) {
        setCount((c) => c + 1);
        setDockOff(true);
        return;
      }
      const a = fromEl.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      const coin = document.createElement("div");
      coin.className = "gk-coin";
      coin.style.cssText = `position:fixed;left:${a.left + a.width / 2 - 22}px;top:${a.top + a.height / 2 - 22}px;width:44px;height:44px;z-index:90;pointer-events:none`;
      coin.innerHTML = `<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" fill="#F4B400" stroke="#1C1210" stroke-width="3" stroke-dasharray="3 2"/><circle cx="22" cy="22" r="14" fill="#F4B400" stroke="#1C1210" stroke-width="1.5"/><text x="22" y="28" text-anchor="middle" font-size="16" font-family="var(--f-display)">${shop.initial}</text></svg>`;
      document.body.appendChild(coin);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + 10 - (a.top + a.height / 2);
      const frames: Keyframe[] = [];
      for (let i = 0; i <= 12; i++) {
        const s = i / 12;
        const x = dx * s;
        const y = dy * s - 160 * 4 * s * (1 - s);
        frames.push({ transform: `translate(${x}px,${y}px) rotate(${540 * s}deg) scale(${1 - s * 0.45})`, opacity: s > 0.93 ? 0 : 1 });
      }
      coin.animate(frames, { duration: 650, easing: "cubic-bezier(.3,.1,.4,1)" }).onfinish = () => {
        coin.remove();
        setCount((c) => c + 1);
        try { navigator.vibrate?.(30); } catch {}
        target.animate([{ transform: "rotate(0)" }, { transform: "rotate(8deg)" }, { transform: "rotate(-6deg)" }, { transform: "rotate(3deg)" }, { transform: "rotate(0)" }], { duration: 450 });
        // the coin has landed; the result card's own "Open my gullak" takes over, so the dock leaves the card clear
        setTimeout(() => setDockOff(true), 900);
      };
    },
    [calm, lite, shop.initial],
  );

  const prizeName = (pz: PrizeNames) => nameFor(lang, pz);

  async function sendGift() {
    setGiftMsg(null);
    try {
      const r = await fetch("/api/v1/gift", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shopSlug: shop.slug }) });
      const d = await r.json();
      if (!r.ok) return setGiftMsg(msg(d));
      const text = (lang === "en" ? "A free game for you at " : "Aapke liye ek muft khel, ") + shop.name + ": " + d.url;
      if (navigator.share) {
        try { await navigator.share({ title: shop.name, text, url: d.url }); setGiftMsg(t("giftNote")); return; } catch {}
      }
      location.href = "https://wa.me/?text=" + encodeURIComponent(text);
    } catch {
      setGiftMsg(t("net"));
    }
  }
  const c = ready?.campaign;
  const closedTag = ready && !ready.eligible && (ready.reason === "closed_hours" || ready.reason === "ended" || ready.reason === "paused");

  return (
    <main className={dusk ? "dusk" : ""} style={{ minHeight: "100dvh", background: dusk ? "#2A1A12" : "var(--bg)", color: dusk ? "#F5E9CF" : "var(--fg)" }}>
      {/* a regular standing at the counter reaches the live coupon in one tap; its spacer comes first, so the fixed ribbon never hides the demo notice */}
      {pinned && phase !== "done" && <><PinnedRibbon id={pinned.id} expiresAt={pinned.expiresAt} label={t("show")} lang={lang} /><div aria-hidden="true" style={{ height: 47 }} /></>}
      {shop.is_demo && (
        <div className="demo-ribbon"><div>{t("demo")}</div></div>
      )}
      {/* the language switch sits over the same column as the board, not at the far edge of a wide screen */}
      <header className="wrap" style={{ maxWidth: 552, display: "flex", alignItems: "center", justifyContent: "flex-end", paddingTop: 10, paddingBottom: 6 }}>
        <div role="group" aria-label={t("langPick")} style={{ display: "flex", gap: 8 }}>
          {LANGS.map(([l, label]) => (
            <button key={l} className={"plate small " + (lang === l ? "" : "ghost")} aria-pressed={lang === l} onClick={() => { setLang(l); try { localStorage.setItem("gk.lang", l); } catch {} }}>
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* the counter: the shop's name, today's prizes on the chalkboard, the Play button under it */}
      <section className="wrap" style={{ paddingBottom: 120 }}>
        <div style={{ position: "relative", maxWidth: 520, margin: "0 auto" }}>
          <Bulbs n={lite ? 6 : 12} lit={!!ready && !closedTag} stagger={lite ? 120 : 60} />
          <h1 className="f-display truck" style={{ fontSize: "clamp(30px, 9vw, 46px)", lineHeight: 1, margin: "6px 0 2px", color: p.a, ["--sh" as string]: p.b, textAlign: "center", overflowWrap: "anywhere" }}>
            {lang === "hi" && shop.name_local ? shop.name_local : shop.name}
          </h1>
          <p className="f-serif" style={{ textAlign: "center", margin: 0, color: dusk ? "#E2CDA2" : "var(--fg)", fontWeight: 500 }}>
            {(c && (lang === "en" ? c.title_en || c.title_hi : c.title_hi || c.title_en)) || " "}
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) clamp(96px, 30vw, 128px)", gap: 10, alignItems: "end", marginTop: 14 }}>
            <div className="chalkboard" style={{ padding: "12px 14px", minHeight: 210, minWidth: 0, animation: "rise .5s var(--spring-soft) both" }}>
              <div className="f-chalk" style={{ fontSize: 22, borderBottom: "1px dashed rgba(237,230,211,.5)", marginBottom: 6 }}>{t("prizes")}</div>
              {ready && ready.prizes.length === 0 && <p className="f-chalk" style={{ fontSize: 19, opacity: 0.85, margin: "10px 0" }}>{t("noGame")}</p>}
              {!ready && Array.from({ length: 4 }, (_, i) => <div key={i} className="skel" style={{ height: 18, margin: "10px 0", width: `${80 - i * 12}%`, background: "rgba(237,230,211,.18)" }} />)}
              {ready?.prizes.map((pz, i) => (
                <div key={pz.id} className="f-chalk" style={{ padding: "4px 0", opacity: pz.remaining === 0 ? 0.4 : 1, animation: `rise .4s var(--spring-soft) ${120 + i * 70}ms both` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, fontSize: 18, lineHeight: 1.15 }}>
                    <span style={{ textDecoration: pz.remaining === 0 ? "line-through" : undefined, minWidth: 0, overflowWrap: "anywhere" }}><Amt text={prizeName(pz)} /></span>
                    <span style={{ whiteSpace: "nowrap", flex: "none", color: "#F4B400" }}>{pz.pct}%</span>
                  </div>
                  {/* the rupee amount is set in the body face: the chalk font draws ₹ badly */}
                  <div style={{ fontSize: 14, opacity: 0.75 }}>
                    <Amt text={[pz.remaining !== null ? `${pz.remaining} ${t("left")}` : t("always"), pz.minBill ? `${t("minBill")} ₹${pz.minBill / 100}` : "", c?.game === "toss" && pz.tier > 1 ? t(pz.tier >= 3 ? "hit3" : "hit1") : ""].filter(Boolean).join(" · ")} />
                  </div>
                </div>
              ))}
              {c?.game === "toss" && ready?.prizes.some((pz) => pz.tier > 1) && <p style={{ fontSize: 14, opacity: 0.75, margin: "6px 0 0" }}>{t("tossOdds")}</p>}
            </div>
            <Keeper k={shop.keeper} apron={p.b} size={128} wave className="keeper-in" style={{ width: "100%", height: "auto" }} />
          </div>
          <div style={{ height: 22, background: "#7A4A26", border: "2.5px solid var(--ink)", marginTop: -2, boxShadow: "0 6px 0 var(--ink)" }} />

          {/* holds the Play button's place while the board loads, so the links under it do not jump; no tall empty gap */}
          <div style={{ marginTop: 22, minHeight: 170 }}>
            {netErr && <p className="paper" style={{ padding: 12 }}>{t("net")}</p>}
            {err && <p className="paper" role="alert" style={{ padding: 12, borderColor: "var(--press-red)" }}>{err}</p>}
            {ready && !ready.eligible && ready.reason === "already_played" && (
              <AlreadyPlayed at={ready.nextPlayAt!} period={c?.period ?? "day"} lang={lang} onDone={() => loadReady()} t={t} onGift={sendGift} giftMsg={giftMsg} />
            )}
            {ready && !ready.eligible && ready.reason === "sold_out" && <p className="paper" style={{ padding: 14, fontWeight: 700 }}>{t("soldOut")}</p>}
            {ready && !ready.eligible && ready.reason === "live_qr_required" && <p className="paper" style={{ padding: 14, fontWeight: 700 }}>{t("liveQr")}</p>}
            {ready && !ready.eligible && ready.reason === "rate_limited" && <p className="paper" style={{ padding: 14 }}>{t("rate")}</p>}
            {ready?.eligible && c && phase === "counter" && (
              <div style={{ textAlign: "center" }} className="rise">
                {ready.bonus && <p className="f-chalk" style={{ fontSize: 22, color: dusk ? "#FFE6A0" : undefined }}>{ready.bonus === "comeback" ? t("bonusCb") : t("bonusGift")}</p>}
                {c.geofence_m ? <p style={{ fontSize: 14, maxWidth: 340, margin: "0 auto 12px", color: dusk ? "#E2CDA2" : undefined }}>{t("geoAsk")}</p> : null}
                <button className="plate red" style={{ fontSize: 24, minWidth: 220, minHeight: 64 }} disabled={!pow || geoBusy}
                  onClick={() => {
                    if (!c.geofence_m) return setPhase("game");
                    // asked only here, only for a geofenced campaign; the server checks it and drops it
                    setErr(null);
                    if (!("geolocation" in navigator)) return setErr(t("geoNo"));
                    setGeoBusy(true);
                    navigator.geolocation.getCurrentPosition(
                      (pos) => { geoRef.current = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: Math.round(pos.coords.accuracy || 0) }; setGeoBusy(false); setPhase("game"); },
                      () => { setGeoBusy(false); setErr(t("geoNo")); },
                      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
                    );
                  }}>
                  <span className="f-display">{geoBusy ? t("geoWait") : pow ? t("play") : t("getting")}</span>
                </button>
                <p style={{ fontSize: 15, margin: "12px auto 2px", maxWidth: 340, fontWeight: 600, color: dusk ? "#F5E9CF" : undefined }}>{t("howto")}</p>
                <p style={{ fontSize: 14, margin: 0, color: dusk ? "#E2CDA2" : undefined }}>{t("noDl")}</p>
              </div>
            )}
            {ready?.eligible && c && phase !== "counter" && (
              <div className="rise" ref={gameRef}>
                {c.game === "chakri" && <Chakri autoStart prizes={ready.prizes} layout={ready.layout} play={play} onLanded={landed} lang={lang} calm={calm} lite={lite} palette={shop.palette} initial={shop.initial} />}
                {c.game === "patti" && <Patti autoStart play={play} onLanded={landed} lang={lang} palette={shop.palette} initial={shop.initial} />}
                {c.game === "toss" && <Toss play={play} onLanded={landed} lang={lang} seed={ready.tossSeed} calm={calm} />}
              </div>
            )}
            {phase === "done" && result && (
              <div className="paper rise" style={{ padding: 16, marginTop: 16, textAlign: "center" }}>
                {/* a coupon is always a prize: the small consolation reads as a small win, never as "not this time" */}
                {result.prize && result.couponId ? (
                  <>
                    {result.sig && (
                      <div aria-hidden="true" style={{ position: "relative", width: 96, height: 96, margin: "0 auto 8px" }}>
                        <span className="mohar-ink" />
                        <div className="mohar-press" dangerouslySetInnerHTML={{ __html: moharSvg(result.sig, shop.palette, shop.initial) }} />
                      </div>
                    )}
                    <p style={{ margin: 0, fontWeight: 800, fontSize: 17 }}>{result.outcome === "win" ? t("winTitle") : t("smallTitle")}</p>
                    <p className="f-display" style={{ fontSize: 28, margin: "2px 0 0", color: "var(--press-red)", overflowWrap: "anywhere" }}><Amt text={prizeName(result.prize)} /></p>
                    {result.prize.minBill > 0 && <p style={{ margin: "6px 0 0", fontWeight: 700 }}>{t("minBill")} ₹{result.prize.minBill / 100}</p>}
                    <p style={{ margin: "8px auto 14px", maxWidth: 340 }}>{t("won")}</p>
                  </>
                ) : (
                  <p className="f-chalk" style={{ fontSize: 24, margin: "0 0 12px" }}>{t(c?.period === "week" ? "loseWeek" : c?.period === "campaign" ? "loseGame" : "lose")}</p>
                )}
                {verified === null && <p style={{ fontSize: 14 }}>{t("unverified")}</p>}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                  {result.couponId && <a className="plate red" href={`/w/${result.couponId}`}>{t("show")}</a>}
                  <a className={"plate" + (result.couponId ? " ghost" : "")} href="/w">{t("wallet")}</a>
                  <button className="plate ghost" onClick={sendGift}>{t("gift")}</button>
                </div>
                {giftMsg && <p role="status" style={{ fontSize: 14, margin: "10px 0 0" }}>{giftMsg}</p>}
              </div>
            )}
            {closedTag && <ClosedTag reason={ready!.reason!} open={c?.open_minute ?? 0} lang={lang} />}
          </div>
          <p style={{ textAlign: "center", marginTop: 24 }}>
            <a href={`/s/${shop.slug}/niyam`} style={{ color: dusk ? "#E2CDA2" : "var(--fg)", fontWeight: 600, padding: "12px 4px", display: "inline-block", textDecoration: "underline", textUnderlineOffset: 3 }}>{t("rules")}</a>
          </p>
          {/* side padding keeps the address clear of the docked gullak in the bottom corner, at any scroll */}
          <p style={{ textAlign: "center", fontSize: 14, color: dusk ? "#E2CDA2" : undefined, overflowWrap: "anywhere", padding: "0 64px" }}>{shop.address}, {shop.city}</p>
        </div>
      </section>

      {/* docked gullak. It steps aside while the game is on, comes back to catch the coin, then leaves the result card clear. */}
      {(() => {
        const away = phase === "game" || dockOff;
        return (
          <button ref={gullakRef} aria-label={`${t("wallet")} (${count})`} onClick={() => (location.href = "/w")} tabIndex={away ? -1 : undefined} aria-hidden={away ? true : undefined}
            style={{ position: "fixed", right: 12, bottom: "max(12px, env(safe-area-inset-bottom))", width: 56, height: 56, background: "none", border: 0, padding: 0, zIndex: 50, viewTransitionName: "gullak", opacity: away ? 0 : 1, transform: away ? "translateY(24px)" : "none", pointerEvents: away ? "none" : undefined, transition: "opacity .25s, transform .35s var(--spring-soft)" } as React.CSSProperties}>
            <GullakArt size={56} />
            {count > 0 && <span className="f-mono" style={{ position: "absolute", top: -4, right: -4, minWidth: 24, height: 24, borderRadius: 12, background: "var(--press-red)", color: "#fff", border: "2px solid var(--ink)", fontWeight: 700, fontSize: 13, display: "grid", placeItems: "center" }}>{count}</span>}
          </button>
        );
      })()}
      <style>{`
        .keeper-in .kp-head { animation: kpLook .8s var(--spring-soft) both; }
        .kp-wave { animation: kpWave 1.1s ease-in-out .2s both; }
        .tag-tie { animation: tagSwing 1.6s var(--spring-soft) both; }
        .mohar-press { position: relative; animation: moharPress .62s cubic-bezier(.3,.1,.3,1) .15s both; }
        .mohar-ink { position: absolute; inset: 6px; border-radius: 50%; background: var(--press-red); opacity: 0; animation: inkSpread .5s ease-out .37s both; }
        @keyframes moharPress { 0% { transform: translateY(-46px) scale(1.5) rotate(-18deg); opacity: 0 } 35% { transform: translateY(0) scale(1.08, .86) rotate(-4deg); opacity: 1 } 55% { transform: scale(.96, 1.04) rotate(-2deg) } 100% { transform: none; opacity: 1 } }
        @keyframes inkSpread { 0% { transform: scale(.6); opacity: .35 } 100% { transform: scale(1.3); opacity: 0 } }
        @media (prefers-reduced-motion: reduce) { .mohar-press { animation: fadein .25s both } .mohar-ink { display: none } }
        @keyframes tagSwing { 0% { transform: rotate(-14deg) translateY(-30px); opacity: 0 } 30% { opacity: 1 } 55% { transform: rotate(7deg) } 80% { transform: rotate(-3deg) } 100% { transform: rotate(0) } }
        @media (prefers-reduced-motion: reduce) { .tag-tie { animation: fadein .25s both } }
        @keyframes kpLook { from { transform: rotate(-8deg) } to { transform: rotate(0) } }
        @keyframes kpWave { 0% { transform: rotate(0) } 25% { transform: rotate(-24deg) } 50% { transform: rotate(-6deg) } 75% { transform: rotate(-20deg) } 100% { transform: rotate(0) } }
      `}</style>
    </main>
  );
}

function AlreadyPlayed({ at, period, lang, onDone, t, onGift, giftMsg }: { at: string; period: string; lang: Lang; onDone: () => void; t: (k: keyof typeof T) => string; onGift: () => void; giftMsg: string | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  const ms = Math.max(0, new Date(at).getTime() - now);
  // when the wait is over, ask again: the Play button comes back without a reload
  const asked = useRef<string | null>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (ms > 0 || period === "campaign" || asked.current === at) return;
    asked.current = at;
    setTimeout(() => done.current(), 2000);
  }, [ms, at, period]);
  const dd = Math.floor(ms / 86400000), hh = Math.floor((ms % 86400000) / 3600000), mm = Math.floor((ms % 3600000) / 60000), ss = Math.floor((ms % 60000) / 1000);
  const days = dd > 0 ? `${dd} ${lang === "en" ? (dd === 1 ? "day" : "days") : lang === "hi" ? "दिन" : "din"} ` : "";
  return (
    <div className="chalkboard" style={{ padding: 16, textAlign: "center" }}>
      <p className="f-chalk" style={{ fontSize: 22, margin: 0 }}>{t(period === "week" ? "playedWeek" : period === "campaign" ? "playedGame" : "played")}</p>
      {period !== "campaign" && <p className="f-mono" style={{ fontSize: 30, margin: "8px 0", color: "#F4B400" }}>{days}{String(hh).padStart(2, "0")}:{String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}</p>}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
        <a className="plate" href="/w">{t("wallet")}</a>
        <button className="plate ghost" onClick={onGift}>{t("gift")}</button>
      </div>
      {giftMsg && <p role="status" style={{ fontSize: 14, margin: "10px 0 0" }}>{giftMsg}</p>}
    </div>
  );
}

/** Pinned on every page of this shop while one of its coupons is live: one tap to the paper-white counter screen. */
function PinnedRibbon({ id, expiresAt, label, lang }: { id: string; expiresAt: string; label: string; lang: Lang }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(i);
  }, []);
  const ms = now === null ? 0 : Math.max(0, new Date(expiresAt).getTime() - now);
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  const left = now === null ? ""
    : lang === "en" ? (d ? `${d} ${d === 1 ? "day" : "days"} left` : `${h} hr ${m} min left`)
    : lang === "hi" ? (d ? `${d} दिन ${h} घंटे बचे` : `${h} घंटे ${m} मिनट बचे`)
    : d ? `${d} din ${h} ghante bache` : `${h} ghante ${m} min bache`;
  return (
    <a href={`/w/${id}`} className="pin-ribbon" onClick={(e) => e.stopPropagation()} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 44, background: "var(--press-red)", color: "#FFF6E0", fontWeight: 800, textDecoration: "none", borderBottom: "3px solid var(--ink)", position: "fixed", top: 0, left: 0, right: 0, zIndex: 85, padding: "0 12px" }}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="#F4B400" stroke="#1C1210" strokeWidth="2" strokeDasharray="3 2" /><circle cx="13" cy="13" r="6" fill="none" stroke="#1C1210" strokeWidth="1.5" /></svg>
      <span>{label}</span>
      {left && <span style={{ fontWeight: 600, fontSize: 14 }}>{left}</span>}
    </a>
  );
}

/** The hand-tied kraft tag of C8. The words sit inside the tag body, clear of the string's eyelet, and shrink to fit. */
function HangTag({ text }: { text: string }) {
  const fs = Math.max(15, Math.min(26, Math.floor(124 / Math.max(1, [...text].length * 0.42))));
  return (
    <svg viewBox="0 0 220 160" width="100%" role="img" aria-label={text} style={{ display: "block", overflow: "visible" }}>
      <path d="M182 6 q-26 18 -8 52" stroke="#6E2C17" strokeWidth="2.5" fill="none" strokeDasharray="5 2" />
      <g transform="rotate(-4 110 104)">
        <path d="M20 58 h140 l26 46 l-26 46 h-140z" fill="#E2CDA2" stroke="#1C1210" strokeWidth="3" />
        <path d="M28 66 h128 l21 38 l-21 38 h-128z" fill="none" stroke="#6E2C17" strokeWidth="1.2" strokeDasharray="4 3" opacity=".6" />
        <circle cx="168" cy="104" r="7" fill="#F5E9CF" stroke="#1C1210" strokeWidth="2.5" />
        <text x="88" y={104 + fs * 0.34} textAnchor="middle" fontFamily="var(--f-chalk)" fontSize={fs} fill="#1C1210">{text}</text>
      </g>
    </svg>
  );
}

function ClosedTag({ reason, open, lang }: { reason: string; open: number; lang: Lang }) {
  const at = minuteLabel(open);
  const msg = reason === "closed_hours"
    // the next opening can be tomorrow (after closing time at night), so the tag never says "today"
    ? (lang === "en" ? `Opens at ${at}` : lang === "hi" ? `${at} से खुलेगा` : `${at} se khulega`)
    : lang === "en" ? "Next game soon" : lang === "hi" ? "अगला खेल जल्द" : "Agla khel jald";
  return (
    <div style={{ display: "grid", placeItems: "center", padding: 20 }}>
      <div className="tag-tie" style={{ width: 230, transformOrigin: "80% 0" }}><HangTag text={msg} /></div>
      <p style={{ marginTop: 14, fontWeight: 600 }}>{lang === "en" ? "No game right now." : lang === "hi" ? "अभी खेल बंद है।" : "Abhi khel band hai."}</p>
    </div>
  );
}
