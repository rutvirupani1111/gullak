"use client";
import { useEffect, useRef, useState } from "react";
import { qrReader } from "@/lib/qrscan";
import { badBox, isValidCode, normalise, formatCode } from "@/lib/code";
import { Amt } from "@/components/art";

type Look = { state: string; coupon?: { id: string; code: string; expiresAt: string }; prize?: { label_hi: string; label_en: string; minBill: number }; mohar?: string; visitN?: number; redeemedAtLabel?: string | null; redeemedBy?: string | null; otherSlug?: string; code?: string };

const PUBLIC_DEMO = "sharma-ji-ki-tapri";

export default function Counter() {
  const [slug, setSlug] = useState("");
  const [me, setMe] = useState<{ name: string; shop: { slug: string; name: string }; count: number } | null>(null);
  const [checking, setChecking] = useState(true);
  const [pin, setPin] = useState("");
  const [pinErr, setPinErr] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  useEffect(() => {
    try { setSlug(localStorage.getItem("gk.counter.slug") || ""); } catch {}
    fetch("/api/v1/counter/shift").then(async (r) => {
      if (r.ok) { const d = await r.json(); if (d.signedIn) setMe({ name: d.name, shop: d.shop, count: d.count }); }
      setChecking(false);
    }).catch(() => setChecking(false));
  }, []);

  // a PIN is 4 or 6 digits: 6 digits go in by themselves, a 4-digit PIN goes in with OK
  const sending = useRef(false);
  function press(d: string) {
    if (pin.length >= 6 || sending.current) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 6) send(next);
  }
  async function send(next: string) {
    if (sending.current || (next.length !== 4 && next.length !== 6)) return;
    sending.current = true;
    {
      try {
        const r = await fetch("/api/v1/counter/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shopSlug: slug.trim().toLowerCase(), pin: next }) });
        const j = await r.json();
        setPin("");
        if (r.ok) {
          try { localStorage.setItem("gk.counter.slug", slug.trim().toLowerCase()); } catch {}
          setMe({ name: j.name, shop: j.shop, count: 0 });
          fetch("/api/v1/counter/shift").then((x) => x.json()).then((x) => { if (typeof x.count === "number") setMe((m) => m && { ...m, count: x.count }); }).catch(() => {});
        } else {
          setShake((s) => s + 1);
          setPinErr(j.error === "bad_pin" ? (typeof j.attemptsLeft === "number" ? `Wrong PIN. ${j.attemptsLeft} ${j.attemptsLeft === 1 ? "try" : "tries"} left.` : "Wrong PIN.") : j.error === "not_found" ? "Shop not found. Check the shop ID." : j.message_en || "Could not log in. Try again.");
        }
      } catch {
        setPin("");
        setPinErr("No network. Try again.");
      }
    }
    sending.current = false;
  }
  // the try-it hint names the shop it is for, and only shows for a demo shop: never on a real shop's counter
  const s = slug.trim().toLowerCase();
  const hint = s.startsWith("demo-") ? "Demo shop: the staff PIN is 1234." : !s || s === PUBLIC_DEMO ? `To try it: shop ID ${PUBLIC_DEMO}, PIN 1234.` : null;
  if (checking) return <main style={{ minHeight: "100dvh", background: "#5b3519" }} />;
  if (!me)
    return (
      <main style={{ minHeight: "100dvh", background: "#5b3519 repeating-linear-gradient(90deg, rgba(0,0,0,.08) 0 2px, transparent 2px 40px)", display: "grid", placeItems: "center", padding: 16 }}>
        <div style={{ width: "min(360px, 100%)" }}>
          <h1 className="f-display truck" style={{ color: "var(--haldi)", fontSize: 38, textAlign: "center", margin: "0 0 6px" }}>Counter</h1>
          <p style={{ color: "#F5E9CF", textAlign: "center", margin: "0 0 14px", lineHeight: 1.4 }}>For shop staff: check a customer&apos;s coupon and mark it as given.</p>
          <label className="field" style={{ color: "#F5E9CF" }}>1. Shop ID
            <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="e.g. sharma-ji-ki-tapri" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          </label>
          <p style={{ color: "#F5E9CF", fontWeight: 600, margin: "16px 0 0" }}>2. Type your PIN, then tap OK</p>
          <div style={{ display: "flex", justifyContent: "center", gap: 12, margin: "12px 0 18px" }} aria-hidden="true">
            {Array.from({ length: Math.max(4, pin.length) }, (_, i) => i).map((i) => <span key={i} style={{ width: 18, height: 18, borderRadius: 9, border: "2px solid #F4B400", background: i < pin.length ? "#F4B400" : "transparent" }} />)}
          </div>
          <div key={shake} style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, padding: 14, background: "linear-gradient(#C9A13B, #9C7A22)", border: "3px solid var(--ink)", boxShadow: "6px 7px 0 var(--ink)", animation: shake ? "shake3 .3s" : undefined }}>
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "OK", "0", "<"].map((k, i) => k === "OK" ? (
              <button key={i} disabled={!slug || pin.length !== 4} onClick={() => send(pin)} aria-label="OK, log in"
                className="f-mono" style={{ height: 64, fontSize: 20, fontWeight: 700, borderRadius: "50%", border: "3px solid var(--ink)", background: "#1F6B3A", color: "#FFF6DD", boxShadow: "0 4px 0 var(--ink)", cursor: slug && pin.length === 4 ? "pointer" : "not-allowed", opacity: slug && pin.length === 4 ? 1 : 0.45 }}>OK</button>
            ) : (
              <button key={i} disabled={!slug} onClick={() => (k === "<" ? setPin((p) => p.slice(0, -1)) : press(k))} aria-label={k === "<" ? "Delete" : k}
                className="f-mono" style={{ height: 64, fontSize: 26, fontWeight: 700, borderRadius: "50%", border: "3px solid var(--ink)", background: "radial-gradient(circle at 35% 30%, #FFF1B8, #D9A92A 60%, #8C6A16)", boxShadow: "0 4px 0 var(--ink)", cursor: slug ? "pointer" : "not-allowed", opacity: slug ? 1 : 0.5 }}>{k === "<" ? "⌫" : k}</button>
            ))}
          </div>
          {!slug && <p style={{ color: "#E2CDA2", fontSize: 14, margin: "10px 0 0", textAlign: "center" }}>Type the shop ID first.</p>}
          {pinErr && <p role="alert" className="paper" style={{ padding: 10, marginTop: 14 }}>{pinErr}</p>}
          {hint && <p style={{ color: "#E2CDA2", fontSize: 14, marginTop: 14 }}>{hint}</p>}
        </div>
      </main>
    );
  return <Thappa me={me} setCount={(n) => setMe({ ...me, count: n })} logout={async () => { await fetch("/api/v1/counter/logout", { method: "POST" }); setMe(null); }} />;
}

function Thappa({ me, setCount, logout }: { me: { name: string; shop: { slug: string; name: string }; count: number }; setCount: (n: number) => void; logout: () => void }) {
  const [boxes, setBoxes] = useState<string[]>(Array(7).fill(""));
  const [bad, setBad] = useState(-1);
  const [msg, setMsg] = useState<string | null>(null);
  const [look, setLook] = useState<Look | null>(null);
  const [stamped, setStamped] = useState<{ id: string | null; at: number; open: boolean } | null>(null);
  const [offline, setOffline] = useState(false);
  const [scan, setScan] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const undoWanted = useRef(false);
  const video = useRef<HTMLVideoElement>(null);
  const code = boxes.join("");

  function setChar(i: number, v: string) {
    const ch = normalise(v).slice(-1);
    const next = [...boxes];
    next[i] = ch;
    setBoxes(next);
    setBad(-1);
    setMsg(null);
    if (ch && i < 6) refs.current[i + 1]?.focus();
    if (next.join("").length === 7) check(next.join(""));
  }
  async function check(c: string, qr?: string) {
    if (!qr) {
      const b = badBox(c);
      if (b >= 0 || !isValidCode(c)) {
        setBad(b >= 0 ? b : 6);
        setMsg("This code does not look right. Check it again.");
        return; // caught on the phone, no network call
      }
    }
    try {
      const r = await fetch("/api/v1/counter/lookup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(qr ? { qr } : { code: c }) });
      const d = await r.json();
      setOffline(false);
      if (!r.ok) return setMsg(d.message_en || d.message_hi);
      setLook(d);
      setStamped(null);
    } catch {
      setOffline(true); // never guess: keep the typed code, change nothing
    }
  }
  /** One tap. Optimistic: the coupon shows as given and the undo bar appears at once; the server confirms behind it.
   *  An undo pressed before the server answers is held and sent the moment the redemption's id arrives. */
  async function commit() {
    if (!look?.coupon || look.state !== "issued" || stamped) return;
    const id = look.coupon.id;
    const before = me.count;
    undoWanted.current = false;
    setStamped({ id: null, at: Date.now(), open: true });
    setCount(before + 1);
    try { navigator.vibrate?.([30, 40, 30]); } catch {}
    try {
      const r = await fetch("/api/v1/counter/redeem", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ couponId: id, idempotencyKey: crypto.randomUUID() }) });
      const d = await r.json();
      if (!r.ok) { setStamped(null); setCount(before); setMsg(d.message_en || d.message_hi); return; }
      setStamped((s) => (s ? { ...s, id: d.redemptionId } : s));
      if (undoWanted.current) undo(d.redemptionId, before + 1);
    } catch {
      setStamped(null); setCount(before); setOffline(true);
    }
  }
  async function undo(idArg?: string, countNow = me.count) {
    const id = idArg ?? stamped?.id;
    if (!id) {
      undoWanted.current = true;
      setMsg("Undoing...");
      return;
    }
    undoWanted.current = false;
    try {
      const r = await fetch("/api/v1/counter/undo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ redemptionId: id }) });
      const d = await r.json();
      if (!r.ok) return setMsg(d.message_en || d.message_hi);
      setStamped(null); setCount(Math.max(0, countNow - 1));
      setMsg("Undone. The coupon can be used again.");
    } catch {
      setMsg("No network. The coupon is still marked as given. Press Undo again.");
    }
  }
  function reset() {
    setBoxes(Array(7).fill("")); setLook(null); setStamped(null); setMsg(null); setBad(-1);
    setTimeout(() => refs.current[0]?.focus(), 0);
  }
  // the undo bar closes 10 seconds after the tap, a little before the server's own 10 second window
  useEffect(() => {
    if (!stamped?.at) return;
    const t = setTimeout(() => setStamped((s) => (s ? { ...s, open: false } : s)), 9500);
    return () => clearTimeout(t);
  }, [stamped?.at]);
  useEffect(() => {
    if (!scan) return;
    let stream: MediaStream | null = null, stop = false;
    // BarcodeDetector where the phone has it, else jsQR loaded on demand; about 6 frames a second either way
    const det = qrReader(480);
    if (!navigator.mediaDevices?.getUserMedia) { setMsg("This phone cannot open the camera. Type the code."); setScan(false); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(async (s) => {
      stream = s;
      if (!video.current) return;
      video.current.srcObject = s;
      await video.current.play();
      while (!stop) {
        const raw = video.current ? await det.read(video.current) : null;
        if (raw) { setScan(false); check("", raw); break; }
        await new Promise((x) => setTimeout(x, 166));
      }
    }).catch(() => { setMsg("The camera did not open. Type the code."); setScan(false); });
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [scan]);

  const exp = look?.coupon && new Date(look.coupon.expiresAt);
  const sep = " • ";
  return (
    // while the Undo bar is up, the page keeps room under it so "Next coupon" is never hidden behind the bar
    <main style={{ minHeight: "100dvh", background: "#6E4423 repeating-linear-gradient(90deg, rgba(0,0,0,.09) 0 2px, transparent 2px 60px)", padding: stamped?.open ? "12px 16px 120px" : "12px 16px 40px" }}>
      <header style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", color: "#F5E9CF", gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <b style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontSize: 17 }}>{me.shop.name}</b>
          <div style={{ fontSize: 14 }}>{me.name}</div>
        </div>
        <button className="plate small ghost" style={{ minWidth: 92 }} onClick={logout}>Log out</button>
      </header>
      <div className="tin" style={{ display: "inline-block", marginTop: 10, padding: "4px 10px", fontWeight: 800 }}>Given today: {me.count}</div>
      <div style={{ maxWidth: 520, margin: "18px auto 0" }}>
        {!look && (
          <div className="rise">
            <p style={{ color: "#F5E9CF", textAlign: "center", margin: "0 0 12px", lineHeight: 1.4, fontSize: 18, fontWeight: 700 }}>
              Type the code from the customer&apos;s phone, or scan their QR.
            </p>
            <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
              {boxes.map((b, i) => (
                <input key={i} ref={(el) => { refs.current[i] = el; }} value={b} aria-label={`Code letter ${i + 1}`} maxLength={2} autoCapitalize="characters" autoComplete="off" autoFocus={i === 0}
                  onChange={(e) => setChar(i, e.target.value)} onKeyDown={(e) => { if (e.key === "Backspace" && !b && i) refs.current[i - 1]?.focus(); }}
                  className="f-mono" style={{ width: "min(10.6vw, 52px)", height: 58, textAlign: "center", fontSize: 26, fontWeight: 700, border: `3px solid ${bad === i ? "var(--press-red)" : "var(--ink)"}`, background: bad === i ? "#FCD9D6" : "#F5E9CF", marginRight: i === 3 ? 10 : 0 }} />
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 16 }}>
              <button className="plate" onClick={() => setScan(true)}>Scan QR</button>
              {code && <button className="plate ghost" onClick={reset}>Clear</button>}
            </div>
            {scan && <video ref={video} playsInline muted style={{ width: "100%", marginTop: 12, border: "3px solid var(--ink)" }} />}
          </div>
        )}
        {offline && <p className="paper" role="alert" style={{ padding: 12, marginTop: 14 }}>Cannot check right now. The coupon is fine: try again when the network is back. <button className="plate small" onClick={() => check(code)}>Try again</button></p>}
        {msg && <p className="paper" role="status" style={{ padding: 12, marginTop: 14 }}>{msg}</p>}
        {look && (
          <div className="rise" style={{ marginTop: 6 }}>
            {look.state === "not_found" && <Slip tone="#E2CDA2"><b>This code is not from this shop.</b><p style={{ margin: "6px 0 0" }}>Ask the customer to show it again.</p></Slip>}
            {look.state === "wrong_shop" && <Slip tone="#E2CDA2"><b className="wrap-any">This coupon is for another shop ({look.otherSlug}).</b></Slip>}
            {look.coupon && (
              <Slip tone={look.state === "issued" ? "#F5E9CF" : "#D9D3C4"} torn={look.state === "expired"}>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <div style={{ width: 96, height: 96, flex: "none" }} dangerouslySetInnerHTML={{ __html: look.mohar! }} />
                  <div style={{ minWidth: 0 }}>
                    <p className="f-display wrap-any" style={{ fontSize: 26, margin: 0, color: "var(--press-red)", lineHeight: 1.1 }}><Amt text={look.prize!.label_hi} /></p>
                    <p className="wrap-any" style={{ margin: "2px 0" }}><Amt text={look.prize!.label_en} /></p>
                    <p className="f-mono" style={{ margin: 0 }}>{formatCode(look.coupon.code)}</p>
                    <p style={{ margin: "4px 0 0", fontSize: 14 }}>
                      Visit {look.visitN}{look.prize!.minBill ? `${sep}min bill ₹${look.prize!.minBill / 100}` : ""}{sep}expires {exp!.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}
                    </p>
                  </div>
                </div>
                {look.state === "issued" && !stamped && <p style={{ fontSize: 14, margin: "10px 0 0" }}>Match this seal with the one on the customer&apos;s screen. A different seal means a fake coupon.</p>}
                {look.state === "redeemed" && !stamped && (
                  <div style={{ marginTop: 12 }}>
                    <p style={{ margin: 0, fontWeight: 800, color: "#7A1410" }}>Already given at {look.redeemedAtLabel}, by {look.redeemedBy ?? "staff"}.</p>
                    <p style={{ margin: "2px 0 10px", fontWeight: 600 }}>Do not give it again.</p>
                    <Blot text="PAID / दिया" />
                  </div>
                )}
                {look.state === "expired" && <p style={{ fontWeight: 800, color: "#7A1410", margin: "12px 0 0" }}>This coupon has expired. Do not give it.</p>}
                {look.state === "void" && <p style={{ fontWeight: 800, color: "#7A1410", margin: "12px 0 0" }}>This coupon is void. Do not give it.</p>}
                {stamped && (
                  <div aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", marginTop: 12 }}>
                    <Blot text="PAID / दिया" fresh />
                    <b style={{ fontSize: 18 }}>Marked as given</b>
                  </div>
                )}
              </Slip>
            )}
            {look.state === "issued" && !stamped && (
              <button className="plate paan" onClick={commit} style={{ width: "100%", marginTop: 18, minHeight: 68, flexDirection: "column", gap: 0, lineHeight: 1.15 }}>
                <span style={{ fontSize: 22 }}>Mark as given</span>
                <span style={{ fontSize: 15, fontWeight: 600 }}>दे दिया</span>
              </button>
            )}
            <div style={{ display: "flex", justifyContent: "center", marginTop: 18 }}>
              <button className="plate" onClick={reset}>Next coupon</button>
            </div>
          </div>
        )}
        {/* outside the rising slip: a transformed parent would pin this bar to the slip instead of the screen */}
        {stamped?.open && <UndoBar key={stamped.at} onUndo={() => undo()} />}
      </div>
    </main>
  );
}
/** For 10 seconds after a tap, with a strip that drains so staff can see the window closing. */
function UndoBar({ onUndo }: { onUndo: () => void }) {
  return (
    <div className="tin" role="status" style={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 40, padding: "12px 12px 16px", display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", maxWidth: 520, margin: "0 auto", animation: "rise .3s var(--spring-soft)", overflow: "hidden" }}>
      <span style={{ fontWeight: 700 }}>Marked by mistake?</span>
      <button className="plate red small" onClick={onUndo}>Undo</button>
      <span aria-hidden="true" style={{ position: "absolute", left: 0, bottom: 0, height: 5, width: "100%", background: "var(--press-red)", transformOrigin: "0 50%", animation: "drain 9.5s linear forwards" }} />
    </div>
  );
}
function Slip({ children, tone, torn }: { children: React.ReactNode; tone: string; torn?: boolean }) {
  return (
    <div style={{ position: "relative", background: tone, border: "2px solid var(--ink)", boxShadow: "5px 6px 0 rgba(0,0,0,.5)", padding: 16, clipPath: torn ? "polygon(0 0, 88% 0, 100% 14%, 100% 100%, 0 100%)" : undefined, overflow: "hidden" }}>{children}</div>
  );
}
/** The PAID stamp, drawn in the slip's own flow so it never sits on top of any words. */
function Blot({ text, fresh }: { text: string; fresh?: boolean }) {
  return (
    <div aria-hidden="true" style={{ display: "inline-block", transform: "rotate(-8deg)", border: "4px double #B71F18", color: "#B71F18", padding: "4px 12px", fontWeight: 800, fontSize: fresh ? 24 : 20, background: "rgba(245,233,207,.6)", animation: fresh ? "blot .35s var(--spring-snap) both" : undefined }}>
      {text}
      <style>{"@keyframes blot{from{transform:rotate(-8deg) scale(.4);opacity:0}to{transform:rotate(-8deg) scale(1);opacity:1}}"}</style>
    </div>
  );
}
