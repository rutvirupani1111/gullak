"use client";
import { useEffect, useState } from "react";
import { Amt, GullakArt } from "@/components/art";
import { pal } from "@/lib/art";
import type { WalletCoupon } from "@/lib/server/wallet";
import { formatCode } from "@/lib/code";
import { prizeName } from "@/lib/prizeName";
import { CONSENT_VERSION, consentText } from "@/lib/consent";
import { idbCoupons, idbReplace, warmCouponPages } from "@/lib/idb";
import { useOfflineShell } from "./Offline";
import { usePageLang } from "./usePageLang";

type Lang = "hi" | "hinglish" | "en";
const T = {
  back: { hi: "वापस", hinglish: "Wapas", en: "Back" },
  title: { hi: "मेरी गुल्लक", hinglish: "Meri gullak", en: "My gullak" },
  sub: { hi: "आपके जीते हुए कूपन", hinglish: "Aapke jeete hue coupon", en: "The coupons you have won" },
  offline: { hi: "ऑफ़लाइन: कूपन दिखा सकते हो। स्टाफ नेटवर्क आने पर दे पाएँगे।", hinglish: "Offline: coupon dikha sakte ho. Staff network aane par de payenge.", en: "Offline: you can show a coupon. Staff can mark it as given once the network is back." },
  emptyT: { hi: "अभी कोई कूपन नहीं", hinglish: "Abhi koi coupon nahi", en: "No coupons yet" },
  emptyB: { hi: "किसी दुकान का QR स्कैन करो और खेलो। जीता हुआ कूपन यहाँ आएगा।", hinglish: "Kisi dukaan ka QR scan karo aur khelo. Jeeta hua coupon yahan aayega.", en: "Scan a shop's QR and play. A coupon you win shows up here." },
  demo: { hi: "डेमो दुकान पर खेलो", hinglish: "Demo dukaan par khelo", en: "Play at the demo shop" },
  show: { hi: "काउंटर पर दिखाओ", hinglish: "Counter par dikhao", en: "Show at the counter" },
  last: { hi: "आख़िरी दिन", hinglish: "Aakhri din", en: "Last day" },
  minBill: { hi: "कम से कम बिल", hinglish: "Kam se kam bill", en: "Minimum bill" },
  past: { hi: "पुराने कूपन", hinglish: "Purane coupon", en: "Used and expired" },
  given: { hi: "दिया गया", hinglish: "Diya gaya", en: "Given" },
  expired: { hi: "ख़त्म", hinglish: "Khatam", en: "Expired" },
  remind: { hi: "अगली बार याद दिलाएँ?", hinglish: "Agli baar yaad dilaayein?", en: "Remind me next time?" },
  forget: { hi: "मेरा डेटा हटाओ", hinglish: "Mera data hatao", en: "Delete my data" },
  forgetAsk: { hi: "हर दुकान से आपका नंबर मिट जाएगा। कूपन रहेंगे।", hinglish: "Har dukaan se aapka number mit jayega. Coupon rahenge.", en: "Your number is removed from every shop. Your coupons stay." },
  yes: { hi: "हाँ, हटाओ", hinglish: "Haan, hatao", en: "Yes, delete" },
  no: { hi: "रहने दो", hinglish: "Rehne do", en: "Cancel" },
  move: { hi: "नया फ़ोन? गुल्लक नए फ़ोन में ले जाओ", hinglish: "Naya phone? Gullak naye phone mein le jao", en: "New phone? Move your gullak to it" },
  net: { hi: "नेटवर्क नहीं मिला। कुछ नहीं हटा। दोबारा कोशिश करो।", hinglish: "Network nahi mila. Kuch nahi hata. Dobara try karo.", en: "No network. Nothing was deleted. Try again." },
  none: { hi: "आपका कोई नंबर सेव नहीं था।", hinglish: "Aapka koi number save nahi tha.", en: "No number of yours was saved." },
  name: { hi: "नाम (ज़रूरी नहीं)", hinglish: "Naam (zaroori nahi)", en: "Name (optional)" },
  mobile: { hi: "मोबाइल (+91)", hinglish: "Mobile (+91)", en: "Mobile (+91)" },
  badPhone: { hi: "6 से 9 से शुरू होने वाला 10 अंकों का मोबाइल नंबर डालो।", hinglish: "10 ankon ka mobile number daalo (6 se 9 se shuru).", en: "Enter a 10-digit mobile number starting with 6 to 9." },
  tick: { hi: "हाँ कहने के लिए डिब्बे पर टिक करो।", hinglish: "Haan kehne ke liye dabba tick karo.", en: "Tick the box to say yes." },
  notSaved: { hi: "सेव नहीं हुआ। दोबारा कोशिश करो।", hinglish: "Save nahi hua. Dobara try karo.", en: "Not saved. Try again." },
  yesRemind: { hi: "हाँ, याद दिलाओ", hinglish: "Haan, yaad dilao", en: "Yes, remind me" },
};
/** The button that opens the reminder form for one shop: says what it does and for which shop. */
const remindFor = (name: string, lang: Lang) => (lang === "en" ? `WhatsApp reminders from ${name}` : lang === "hi" ? `${name} से WhatsApp पर याद दिलाएँ` : `${name} se WhatsApp reminder`);
/** What the form says once the number is saved, and after "Delete my data". */
const savedMsg = (name: string, lang: Lang) => (lang === "en" ? `${name} will remind you on WhatsApp. Stop any time with "Delete my data".` : lang === "hi" ? `${name} आपको WhatsApp पर याद दिलाएगा। "मेरा डेटा हटाओ" से कभी भी बंद करो।` : `${name} aapko WhatsApp par yaad dilayega. "Mera data hatao" se kabhi bhi band.`);
const removedMsg = (n: number, lang: Lang) => (lang === "en" ? `Done. Your number was removed from ${n} ${n === 1 ? "shop" : "shops"}.` : lang === "hi" ? `हटा दिया। ${n} दुकान से आपका नंबर मिटा दिया गया।` : `Hata diya. ${n} dukaan se aapka number mita diya gaya.`);

function leftText(iso: string, now: number, lang: Lang) {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return T.expired[lang];
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.max(1, Math.floor((ms % 3600000) / 60000));
  if (lang === "en") return d ? `${d} ${d === 1 ? "day" : "days"} left` : h ? `${h} hr ${m} min left` : `${m} min left`;
  if (lang === "hi") return d ? `${d} दिन बचे` : h ? `${h} घंटे ${m} मिनट बचे` : `${m} मिनट बचे`;
  return d ? `${d} din bache` : h ? `${h} ghante ${m} min bache` : `${m} min bache`;
}

/** The customer's coupons as a plain list: prize, shop, time left and one button to show it at the counter. */
export default function Wallet({ initial }: { initial: WalletCoupon[] }) {
  const [coupons, setCoupons] = useState(initial);
  const [now, setNow] = useState(Date.now());
  const [offline, setOffline] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [forgetAsk, setForgetAsk] = useState(false);
  const [lang, setLang] = useState<Lang>("hinglish");
  const t = (k: keyof typeof T) => T[k][lang];
  useOfflineShell();
  usePageLang(lang);
  useEffect(() => {
    try {
      const l = localStorage.getItem("gk.lang");
      if (l === "en" || l === "hi" || l === "hinglish") setLang(l);
    } catch {}
    const i = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    // online, the server's list is the truth and the phone keeps a copy; offline, the phone's own copy is shown
    let gone = false;
    if (navigator.onLine) {
      idbReplace(initial).then(() => warmCouponPages(initial));
    } else {
      idbCoupons().then((local) => {
        if (gone) return;
        setOffline(true);
        if (local.length) setCoupons(local);
      });
    }
    const goOff = () => setOffline(true);
    const goOn = () => setOffline(false);
    addEventListener("offline", goOff);
    addEventListener("online", goOn);
    return () => { gone = true; removeEventListener("offline", goOff); removeEventListener("online", goOn); };
  }, [initial]);

  const live = coupons.filter((c) => c.status === "issued" && new Date(c.expiresAt).getTime() > now);
  const past = coupons.filter((c) => !live.includes(c));
  const shops = [...new Map(coupons.map((c) => [c.shop.slug, c.shop])).values()];
  const label = (c: WalletCoupon) => prizeName(lang, c);

  return (
    <main style={{ minHeight: "100dvh", background: "#E9D9B5", color: "var(--ink)" }}>
      <div className="wrap" style={{ maxWidth: 560, paddingTop: 16, paddingBottom: 40 }}>
        <a href={coupons[0] ? `/s/${coupons[0].shop.slug}` : "/"} className="plate small ghost">{t("back")}</a>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 10 }}>
          <GullakArt size={64} style={{ viewTransitionName: "gullak", flex: "none" } as React.CSSProperties} />
          <div>
            <h1 className="f-display" style={{ fontSize: 36, margin: 0, lineHeight: 1 }}>{t("title")}</h1>
            <p style={{ margin: "4px 0 0", fontWeight: 600 }}>{t("sub")}</p>
          </div>
        </div>
        {offline && <p className="paper" style={{ padding: 10, textAlign: "center", marginTop: 16 }}>{t("offline")}</p>}

        {coupons.length === 0 && (
          <div className="paper" style={{ padding: 18, margin: "24px auto", textAlign: "center" }}>
            <p style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>{t("emptyT")}</p>
            <p>{t("emptyB")}</p>
            <a className="plate" href="/s/sharma-ji-ki-tapri">{t("demo")}</a>
          </div>
        )}

        {live.length > 0 && (
          <ul style={{ listStyle: "none", padding: 0, margin: "22px 0 0", display: "grid", gap: 14 }}>
            {live.map((c) => {
              const soon = new Date(c.expiresAt).getTime() - now < 86400000;
              return (
                <li key={c.id} className="paper" style={{ padding: "12px 14px", borderLeft: `10px solid ${pal(c.shop.palette).a}`, display: "grid", gap: 4 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                    <b className="wrap-any" style={{ fontSize: 20, lineHeight: 1.2 }}><Amt text={label(c)} /></b>
                    {soon && <span style={{ flex: "none", background: "var(--press-red)", color: "#fff", padding: "1px 8px", fontWeight: 800, fontSize: 13 }}>{t("last")}</span>}
                  </div>
                  <span className="wrap-any">{c.shop.name}</span>
                  <span style={{ fontSize: 14 }}>
                    {leftText(c.expiresAt, now, lang)} • <span className="f-mono" style={{ fontWeight: 700 }}>{formatCode(c.code)}</span>
                    {c.minBill > 0 && <> • {t("minBill")} ₹{c.minBill / 100}</>}
                  </span>
                  <a className="plate red" href={`/w/${c.id}`} style={{ justifySelf: "start", marginTop: 6 }}>{t("show")}</a>
                </li>
              );
            })}
          </ul>
        )}

        {past.length > 0 && (
          <>
            <h2 style={{ fontSize: 18, margin: "28px 0 8px" }}>{t("past")}</h2>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
              {past.map((c) => (
                <li key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 12px", background: "#F5E9CF", border: "2px solid rgba(28,18,16,.4)", color: "#4a3a33" }}>
                  <span className="wrap-any"><Amt text={label(c)} /> • {c.shop.name}</span>
                  <span style={{ flex: "none", fontWeight: 800, fontSize: 13, color: "var(--press-red)" }}>{c.status === "redeemed" ? t("given") : t("expired")}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        {shops.length > 0 && (
          <div style={{ marginTop: 30, display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            {shops.map((s) => (
              <button key={s.slug} className="plate small ghost wrap-any" onClick={() => setSheet(s.slug)}>{remindFor(s.name, lang)}</button>
            ))}
            {!forgetAsk ? (
              <button className="plate small ghost" onClick={() => setForgetAsk(true)}>{t("forget")}</button>
            ) : (
              <span className="paper" role="group" aria-label={t("forget")} style={{ display: "inline-flex", gap: 8, alignItems: "center", padding: "6px 10px", flexWrap: "wrap" }}>
                <span style={{ fontSize: 14 }}>{t("forgetAsk")}</span>
                <button className="plate small red" onClick={async () => {
                  setForgetAsk(false);
                  try {
                    const r = await fetch("/api/v1/wallet/forget", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
                    const d = await r.json();
                    setMsg(d.removed ? removedMsg(d.removed, lang) : t("none"));
                  } catch {
                    setMsg(t("net"));
                  }
                }}>{t("yes")}</button>
                <button className="plate small ghost" onClick={() => setForgetAsk(false)}>{t("no")}</button>
              </span>
            )}
          </div>
        )}
        {msg && <p className="paper" role="status" style={{ padding: 12, margin: "14px auto" }}>{msg}</p>}
        {coupons.length > 0 && (
          <p style={{ textAlign: "center", margin: "22px auto 0" }}>
            <a className="tap" href="/w/transfer" style={{ fontWeight: 800 }}>{t("move")}</a>
          </p>
        )}
      </div>
      {sheet && <Inland shop={shops.find((s) => s.slug === sheet)!} lang={lang} onClose={(m) => { setSheet(null); if (m) setMsg(m); }} />}
    </main>
  );
}

function Inland({ shop, lang, onClose }: { shop: { slug: string; name: string }; lang: Lang; onClose: (m?: string) => void }) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const en = lang === "en";
  const t = (k: keyof typeof T) => T[k][lang];
  // the consent wording exists in English and Hinglish; a Hindi screen shows the Hinglish one
  const consentLang = en ? "en" : "hinglish";
  const text = consentText(shop.name, consentLang);
  return (
    <div role="dialog" aria-modal="true" aria-label={T.remind[lang]} style={{ position: "fixed", inset: 0, background: "rgba(28,18,16,.55)", display: "grid", alignItems: "end", zIndex: 60 }} onClick={() => onClose()}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        if (!/^[6-9][0-9]{9}$/.test(phone)) return setErr(t("badPhone"));
        if (!agree) return setErr(t("tick"));
        setBusy(true);
        const r = await fetch("/api/v1/wallet/opt-in", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shopSlug: shop.slug, phone, firstName: name || undefined, consent: { version: CONSENT_VERSION, lang: consentLang, checked: true } }) });
        setBusy(false);
        if (!r.ok) { const d = await r.json().catch(() => ({})); return setErr((en ? d.message_en : d.message_hi) || t("notSaved")); }
        onClose(savedMsg(shop.name, lang));
      }}
        style={{ background: "#F5E9CF", border: "3px solid var(--ink)", borderBottom: 0, padding: "18px 16px 26px", maxWidth: 520, width: "100%", margin: "0 auto", boxSizing: "border-box", animation: "rise .45s var(--spring-soft)" }}>
        <p style={{ fontSize: 22, fontWeight: 800, margin: "0 0 2px" }}>{T.remind[lang]}</p>
        <p className="wrap-any" style={{ margin: "0 0 12px", fontSize: 15 }}>{shop.name}</p>
        <label className="field">{t("name")}<input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="given-name" /></label>
        <label className="field" style={{ marginTop: 10 }}>{t("mobile")}<input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" autoComplete="tel-national" /></label>
        <label style={{ display: "flex", gap: 10, marginTop: 12, alignItems: "flex-start", fontSize: 14 }}>
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ width: 24, height: 24, flex: "none" }} /> {text}
        </label>
        {err && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700 }}>{err}</p>}
        <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
          <button className="plate red" disabled={busy}>{busy ? "..." : t("yesRemind")}</button>
          <button type="button" className="plate ghost" onClick={() => onClose()}>{T.no[lang]}</button>
        </div>
      </form>
    </div>
  );
}
