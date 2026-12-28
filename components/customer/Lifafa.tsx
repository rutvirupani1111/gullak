"use client";
import { useEffect, useState } from "react";
import { pal, textOn } from "@/lib/art";
import { GullakArt } from "@/components/art";
import { marigoldPuff, originOf } from "@/lib/burst";
import { usePageLang } from "./usePageLang";

type Shop = { slug: string; name: string; name_local: string | null; address: string; city: string; palette: string; initial: string; expires_at: string };
type Lang = "hi" | "hinglish" | "en";

const T = {
  sent: { hi: "किसी दोस्त ने आपके लिए एक मुफ़्त खेल भेजा है", hinglish: "Kisi dost ne aapke liye ek muft khel bheja hai", en: "A friend sent you a free game" },
  free: { hi: "एक मुफ़्त खेल", hinglish: "Ek muft khel", en: "One free game" },
  onlyShop: { hi: "यह खेल सिर्फ़ दुकान पर चलेगा: वहाँ का QR स्कैन करो।", hinglish: "Yeh khel sirf dukaan par chalega: wahan ka QR scan karo.", en: "It only works at the shop: scan the QR there." },
  keep: { hi: "गुल्लक में रखो", hinglish: "Gullak mein rakho", en: "Keep this game" },
  kept: { hi: "रख लिया। दुकान पर जाकर QR स्कैन करो, एक बोनस खेल मिलेगा।", hinglish: "Rakh liya. Dukaan par jaake QR scan karo, ek bonus khel milega.", en: "Saved. Scan the QR at the shop for one bonus game." },
  wallet: { hi: "मेरी गुल्लक", hinglish: "Meri gullak", en: "My gullak" },
  usedTitle: { hi: "यह लिफ़ाफ़ा खुल चुका", hinglish: "Lifafa khul chuka", en: "This gift has been used" },
  usedBody: { hi: "यह लिफ़ाफ़ा इस्तेमाल हो चुका है या 7 दिन पुराना हो गया।", hinglish: "Yeh lifafa istemaal ho chuka hai ya 7 din purana ho gaya.", en: "This gift slip has been used or is more than 7 days old." },
  net: { hi: "नेटवर्क नहीं मिला। दोबारा कोशिश करो।", hinglish: "Network nahi mila. Dobara try karo.", en: "No network. Try again." },
  note: { hi: "भेजने वाले को कोई इनाम नहीं मिलता। कुछ खरीदना ज़रूरी नहीं।", hinglish: "Bhejne wale ko koi inaam nahi milta. Kuch kharidna zaroori nahi.", en: "The sender gets no reward. No purchase needed." },
  open: { hi: "लिफ़ाफ़ा खोलो", hinglish: "Lifafa kholo", en: "Open the gift" },
};

/** A shagun envelope with the shop's address printed on it. It opens by itself; the button under it does the work. */
export default function Lifafa({ token, state, shop }: { token: string; state: "fresh" | "used"; shop: Shop | null }) {
  const [phase, setPhase] = useState<"shut" | "open" | "kept">("shut");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState<Lang>("hinglish");
  usePageLang(lang);
  const p = pal(shop?.palette ?? "haldi-press-red");
  const t = (k: keyof typeof T) => T[k][lang];

  useEffect(() => {
    try {
      const l = localStorage.getItem("gk.lang");
      if (l === "en" || l === "hi" || l === "hinglish") setLang(l);
    } catch {}
    // the flap lifts on its own after a beat: the envelope is decoration, never a lock
    const i = setTimeout(() => setPhase((x) => (x === "shut" ? "open" : x)), 700);
    return () => clearTimeout(i);
  }, []);

  async function keep(from: HTMLElement) {
    const at = originOf(from);
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/v1/gift/${token}/save`, { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error((lang === "en" ? d.message_en : d.message_hi) || "");
      try { localStorage.setItem("gk.gift." + d.slug, token); } catch {}
      setPhase("kept");
      void marigoldPuff(at); // only once the server has put the slip in this phone's gullak
    } catch (e) {
      setErr(e instanceof Error && e.message ? e.message : t("net"));
    } finally {
      setBusy(false);
    }
  }

  const name = lang === "hi" && shop?.name_local ? shop.name_local : shop?.name ?? "";
  return (
    <main style={{ minHeight: "100dvh", background: "#5B1F14", color: "var(--newsprint)", display: "grid", placeItems: "center", padding: "24px 16px", overflow: "hidden" }}>
      <div className="halftone" style={{ position: "fixed", inset: 0, opacity: 0.12, pointerEvents: "none" }} />
      <div style={{ width: "min(100%, 380px)", textAlign: "center", position: "relative" }}>
        {state !== "fresh" || !shop ? (
          <div className="paper" style={{ padding: 22 }}>
            <p className="f-display" style={{ fontSize: 30, margin: 0, color: "var(--press-red)" }}>{t("usedTitle")}</p>
            <p>{t("usedBody")}</p>
            <a className="plate" href="/w">{t("wallet")}</a>
          </div>
        ) : (
          <>
            <p className="f-chalk" style={{ fontSize: 22, margin: "0 0 10px" }}>{t("sent")}</p>
            <button
              onClick={() => phase === "shut" && setPhase("open")}
              aria-label={t("open")}
              style={{ position: "relative", width: "100%", aspectRatio: "16 / 10", background: "none", border: 0, padding: 0, cursor: phase === "shut" ? "pointer" : "default", perspective: 900 }}
            >
              {/* the slip inside rises out when the flap opens */}
              <div className="paper" style={{ position: "absolute", left: "8%", right: "8%", top: "10%", height: "78%", padding: "10px 12px", textAlign: "left", transform: phase === "shut" ? "translateY(0)" : "translateY(-46%)", transition: "transform .8s var(--ease-hero) .25s", zIndex: 1 }}>
                <p className="f-display" style={{ margin: 0, fontSize: 22, color: p.a === "#F5E9CF" ? "var(--ink)" : p.b }}>{t("free")}</p>
                <p className="clamp2" style={{ margin: "2px 0 0", fontSize: 14, fontWeight: 600 }}>{name}</p>
              </div>
              {/* envelope body: kraft shagun lifafa */}
              <svg viewBox="0 0 320 200" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 2 }} aria-hidden="true">
                <path d="M4 40 h312 v156 h-312z" fill="#E2207B" stroke="#1C1210" strokeWidth="3" />
                <path d="M4 196 L160 104 L316 196" fill="#C81A6C" stroke="#1C1210" strokeWidth="3" />
                <path d="M4 40 L120 132 M316 40 L200 132" stroke="#1C1210" strokeWidth="2" opacity=".5" />
                <g opacity=".35">{Array.from({ length: 14 }, (_, i) => <circle key={i} cx={20 + i * 22} cy={186} r="3" fill="#F4B400" />)}</g>
                {/* the shubh mark sits in the open corner, clear of the flap */}
                <text x="14" y="162" fontSize="22" fill="#F4B400" style={{ fontFamily: "var(--f-display)" }}>शुभ</text>
              </svg>
              {/* the printed address label sits below the flap's point and seal, so the name is never covered; it wraps to two lines */}
              <div style={{ position: "absolute", left: "26%", right: "26%", top: "69%", bottom: "4%", zIndex: 2, background: "#F5E9CF", border: "2px solid #1C1210", color: "#1C1210", display: "grid", alignContent: "center", padding: "2px 6px", boxSizing: "border-box", lineHeight: 1.1 }} aria-hidden="true">
                <span className="clamp2" style={{ fontWeight: 800, fontSize: 13 }}>{name}</span>
                <span style={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{shop.city}</span>
              </div>
              {/* the flap folds back on its top hinge */}
              <svg viewBox="0 0 320 120" style={{ position: "absolute", left: 0, right: 0, top: "20%", width: "100%", zIndex: phase === "shut" ? 3 : 0, transformOrigin: "50% 0", transform: phase === "shut" ? "rotateX(0)" : "rotateX(180deg)", transition: "transform .6s var(--ease-hero)" }} aria-hidden="true">
                <path d="M4 0 L160 96 L316 0z" fill="#F4B400" stroke="#1C1210" strokeWidth="3" />
                <circle cx="160" cy="70" r="16" fill="#D7261E" stroke="#1C1210" strokeWidth="2.5" />
                <text x="160" y="77" textAnchor="middle" fontSize="18" fill={textOn("#D7261E")} style={{ fontFamily: "var(--f-display)" }}>{shop.initial}</text>
              </svg>
            </button>
            <div style={{ marginTop: 22, minHeight: 150 }}>
              {phase !== "kept" ? (
                <div>
                  <p style={{ margin: "0 0 4px", fontWeight: 600, overflowWrap: "anywhere" }}>{shop.address}, {shop.city}</p>
                  <p style={{ margin: "0 0 14px", fontSize: 15 }}>{t("onlyShop")}</p>
                  <button className="plate red" disabled={busy} onClick={(e) => keep(e.currentTarget)} style={{ minWidth: 220 }}>
                    <span className="f-display" style={{ fontSize: 20 }}>{busy ? "..." : t("keep")}</span>
                  </button>
                  {err && <p role="alert" style={{ color: "var(--haldi)", fontWeight: 700 }}>{err}</p>}
                </div>
              ) : (
                <div className="rise" style={{ display: "grid", justifyItems: "center", gap: 8 }}>
                  <GullakArt size={84} style={{ animation: "wobble .45s var(--spring-soft)" }} />
                  <p style={{ margin: 0, fontWeight: 700 }}>{t("kept")}</p>
                  <a className="plate ghost" href="/w">{t("wallet")}</a>
                </div>
              )}
            </div>
            <p style={{ fontSize: 14, opacity: 0.85 }}>{t("note")}</p>
          </>
        )}
      </div>
    </main>
  );
}
