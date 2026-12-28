"use client";
import { useEffect, useState } from "react";
import type { WalletCoupon } from "@/lib/server/wallet";
import { formatCode } from "@/lib/code";
import { Amt } from "@/components/art";
import { prizeName } from "@/lib/prizeName";
import { useOfflineShell } from "./Offline";
import { usePageLang } from "./usePageLang";

type Lang = "hi" | "hinglish" | "en";
const T = {
  back: { hi: "मेरी गुल्लक", hinglish: "Meri gullak", en: "My gullak" },
  show: { hi: "यह स्क्रीन स्टाफ को दिखाओ।", hinglish: "Yeh screen staff ko dikhao.", en: "Show this screen to the staff." },
  until: { hi: "तक चलेगा", hinglish: "tak chalega", en: "Valid until" },
  given: { hi: "यह कूपन दिया जा चुका है", hinglish: "Yeh coupon diya ja chuka hai", en: "This coupon has been given" },
  expired: { hi: "यह कूपन ख़त्म हो गया", hinglish: "Yeh coupon khatam ho gaya", en: "This coupon has expired" },
  minBill: { hi: "कम से कम बिल", hinglish: "Kam se kam bill", en: "Minimum bill" },
  offline: { hi: "ऑफ़लाइन: दिखाने के लिए ठीक है। स्टाफ नेटवर्क आने पर दे पाएँगे।", hinglish: "Offline: dikhane ke liye theek hai. Staff network aane par de payenge.", en: "Offline: fine to show. Staff can give it once the network is back." },
};

/** The counter screen: paper white, max contrast, wake lock on. Deliberately no decoration. */
export default function ShowCoupon({ c, qr }: { c: WalletCoupon; qr: string }) {
  const [now, setNow] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const [lang, setLang] = useState<Lang>("hinglish");
  const t = (k: keyof typeof T) => T[k][lang];
  useOfflineShell();
  usePageLang(lang);
  useEffect(() => {
    try {
      const l = localStorage.getItem("gk.lang");
      if (l === "en" || l === "hi" || l === "hinglish") setLang(l);
    } catch {}
    setOffline(!navigator.onLine);
    const off = () => setOffline(true), on = () => setOffline(false);
    addEventListener("offline", off);
    addEventListener("online", on);
    return () => { removeEventListener("offline", off); removeEventListener("online", on); };
  }, []);
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 30000);
    return () => { clearInterval(i); lock?.release().catch(() => {}); };
  }, []);
  // a 7-day coupon shows its last day and time; only the final hour counts down in minutes
  const exp = new Date(c.expiresAt);
  const when = exp.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
  const ms = now === null ? Infinity : exp.getTime() - now;
  const lastHour = ms > 0 && ms < 3600000;
  const mins = Math.max(1, Math.ceil(ms / 60000));
  const expired = c.status === "issued" && ms <= 0;
  const validity = lastHour
    ? (lang === "en" ? `Ends in ${mins} min` : lang === "hi" ? `${mins} मिनट में ख़त्म` : `${mins} min mein khatam`)
    : lang === "en" ? `${t("until")} ${when}` : `${when} ${t("until")}`;
  return (
    <main style={{ minHeight: "100dvh", background: "#fff", color: "#000", display: "grid", justifyItems: "center", alignContent: "start", padding: "16px 16px 30px", gap: 10, textAlign: "center" }}>
      <a href="/w" className="plate small ghost" style={{ justifySelf: "start" }}>{t("back")}</a>
      <h1 className="wrap-any" style={{ margin: 0, fontSize: 22 }}>{c.shop.name}</h1>
      <p className="wrap-any" style={{ margin: 0, fontSize: 28, fontWeight: 800, lineHeight: 1.15 }}><Amt text={prizeName(lang, c)} /></p>
      <p style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{t("show")}</p>
      <div style={{ width: "min(70vw, 340px)", aspectRatio: "1" }} dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="f-mono" style={{ fontSize: "clamp(40px, 13vw, 64px)", fontWeight: 700, margin: 0, letterSpacing: 3, lineHeight: 1 }}>{formatCode(c.code)}</p>
      <div dangerouslySetInnerHTML={{ __html: c.mohar }} style={{ width: 96, height: 96 }} />
      <p style={{ margin: 0, fontWeight: 700, fontSize: 17 }}>
        {c.status === "redeemed" ? t("given") : c.status !== "issued" || expired ? t("expired") : now === null ? " " : validity}
      </p>
      {c.minBill > 0 && <p style={{ margin: 0 }}>{t("minBill")} ₹{c.minBill / 100}</p>}
      {offline && <p style={{ margin: 0, fontSize: 14, fontWeight: 700, border: "2px solid #000", padding: "4px 10px" }}>{t("offline")}</p>}
    </main>
  );
}
