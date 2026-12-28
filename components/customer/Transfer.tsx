"use client";
import { useEffect, useState } from "react";
import { GullakArt } from "@/components/art";
import { usePageLang } from "./usePageLang";

type Lang = "hi" | "hinglish" | "en";
const T = {
  back: { hi: "मेरी गुल्लक", hinglish: "Meri gullak", en: "My gullak" },
  title: { hi: "गुल्लक नए फ़ोन में", hinglish: "Gullak naye phone mein", en: "Move to a new phone" },
  net: { hi: "नेटवर्क नहीं मिला। दोबारा कोशिश करो।", hinglish: "Network nahi mila. Dobara try karo.", en: "No network. Try again." },
  claimAsk: { hi: "पुराने फ़ोन की गुल्लक इस फ़ोन में लानी है? सारे कूपन यहाँ आ जाएँगे। यह QR एक ही बार चलता है।", hinglish: "Purane phone ki gullak is phone mein laani hai? Saare coupon yahan aa jaayenge. Yeh QR ek hi baar chalta hai.", en: "Move the old phone's gullak here? Every coupon comes along. This QR works once." },
  claim: { hi: "हाँ, यहाँ लाओ", hinglish: "Haan, yahan laao", en: "Yes, move them here" },
  both: { hi: "पुराना फ़ोन भी यही गुल्लक दिखाएगा।", hinglish: "Purana phone bhi yahi gullak dikhayega.", en: "The old phone shows the same gullak too." },
  open: { hi: "गुल्लक खोलो", hinglish: "Gullak kholo", en: "Open my gullak" },
  makeAsk: { hi: "नया फ़ोन लिया? यहाँ QR बनाओ और नए फ़ोन के कैमरे से स्कैन करो।", hinglish: "Naya phone liya? Yahan QR banao aur naye phone ke camera se scan karo.", en: "New phone? Make a QR here and scan it with the new phone's camera." },
  make: { hi: "QR बनाओ", hinglish: "QR banao", en: "Make QR" },
  again: { hi: "नया QR बनाओ", hinglish: "Naya QR banao", en: "Make a new QR" },
};

/** Moves a gullak to a new phone: the old phone shows a 10-minute QR, the new phone opens it once. */
export default function Transfer({ claimToken }: { claimToken: string | null }) {
  const [lang, setLang] = useState<Lang>("hinglish");
  usePageLang(lang);
  const t = (k: keyof typeof T) => T[k][lang];
  const [qr, setQr] = useState<string | null>(null);
  const [exp, setExp] = useState<number>(0);
  const [now, setNow] = useState(Date.now());
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const [moved, setMoved] = useState(0);

  useEffect(() => {
    try {
      const l = localStorage.getItem("gk.lang");
      if (l === "en" || l === "hi" || l === "hinglish") setLang(l);
    } catch {}
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);

  async function make() {
    setState("busy");
    setMsg(null);
    try {
      const r = await fetch("/api/v1/wallet/transfer", { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(lang === "en" ? d.message_en : d.message_hi);
      const QR = (await import("qrcode")).default;
      setQr(await QR.toString(d.url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1C1210", light: "#FFFFFF" } }));
      setExp(new Date(d.exp).getTime());
      setState("idle");
    } catch (e) {
      setState("error");
      setMsg(e instanceof Error && e.message ? e.message : t("net"));
    }
  }

  async function claim() {
    setState("busy");
    setMsg(null);
    try {
      const r = await fetch("/api/v1/wallet/transfer/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: claimToken }) });
      const d = await r.json();
      if (!r.ok) throw new Error(lang === "en" ? d.message_en : d.message_hi);
      setMoved(d.moved);
      setState("done");
      try { localStorage.removeItem("gk.coupons"); } catch {}
    } catch (e) {
      setState("error");
      setMsg(e instanceof Error && e.message ? e.message : t("net"));
    }
  }

  const left = Math.max(0, exp - now);
  return (
    <main style={{ minHeight: "100dvh", padding: "20px 16px 40px", display: "grid", justifyItems: "center", alignContent: "start", gap: 14, background: "#2A1A12", color: "var(--newsprint)" }}>
      <a href="/w" className="plate small ghost" style={{ justifySelf: "start" }}>{t("back")}</a>
      <h1 className="f-display truck" style={{ margin: 0, fontSize: 34, color: "var(--haldi)", textAlign: "center", lineHeight: 1.05 }}>{t("title")}</h1>
      {claimToken ? (
        <div className="paper" style={{ padding: 18, width: "min(100%, 380px)", boxSizing: "border-box", textAlign: "center" }}>
          {state === "done" ? (
            <div className="rise" style={{ display: "grid", justifyItems: "center", gap: 8 }}>
              <GullakArt size={96} style={{ animation: "wobble .45s var(--spring-soft)" }} />
              <p className="f-serif" style={{ fontSize: 22, margin: 0, fontWeight: 700 }}>{lang === "en" ? `${moved} ${moved === 1 ? "coupon" : "coupons"} moved to this phone` : lang === "hi" ? `${moved} कूपन इस फ़ोन में आ गए` : `${moved} coupon is phone mein aa gaye`}</p>
              <p style={{ margin: 0 }}>{t("both")}</p>
              <a className="plate red" href="/w">{t("open")}</a>
            </div>
          ) : (
            <>
              <p style={{ marginTop: 0 }}>{t("claimAsk")}</p>
              <button className="plate red" disabled={state === "busy"} onClick={claim}>{state === "busy" ? "..." : t("claim")}</button>
            </>
          )}
          {msg && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700 }}>{msg}</p>}
        </div>
      ) : (
        <div className="paper" style={{ padding: 18, width: "min(100%, 380px)", boxSizing: "border-box", textAlign: "center" }}>
          <p style={{ marginTop: 0 }}>{t("makeAsk")}</p>
          <div style={{ width: "min(70vw, 280px)", aspectRatio: "1", margin: "8px auto", display: "grid", placeItems: "center", background: qr && left > 0 ? "#fff" : "#E9D9B5", border: "2px dashed var(--ink)" }}>
            {qr && left > 0 ? <div style={{ width: "100%" }} dangerouslySetInnerHTML={{ __html: qr }} /> : <GullakArt size={110} />}
          </div>
          {qr && left > 0 && <p className="f-mono" style={{ fontWeight: 700 }}>{Math.floor(left / 60000)}:{String(Math.floor((left % 60000) / 1000)).padStart(2, "0")} {lang === "en" ? "left" : lang === "hi" ? "बचे" : "bache"}</p>}
          <button className="plate red" disabled={state === "busy"} onClick={make}>{state === "busy" ? "..." : qr ? t("again") : t("make")}</button>
          {msg && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700 }}>{msg}</p>}
        </div>
      )}
    </main>
  );
}
