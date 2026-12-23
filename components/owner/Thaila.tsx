"use client";
// O6: the postman's cloth bag. One postcard per opted-in regular who has not come back in N days.
// Nothing is sent automatically: the owner taps, WhatsApp opens with the message, the owner sends it.
import { useEffect, useRef, useState } from "react";
import { api, Help } from "./Small";

type Row = { id: string; name: string | null; masked: string; lastDay: string | null; visits: number; lastPrize: string | null; sentAt: string | null };

function ago(iso: string | null) {
  if (!iso) return "never";
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
}

export default function Thaila({ shopId, days, list, demo }: { shopId: string; days: number; list: Row[]; demo: boolean }) {
  const [rows, setRows] = useState(list);
  const [asking, setAsking] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const pending = useRef<string | null>(null);

  // when the owner comes back from WhatsApp, the card asks whether it went
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible" && pending.current) {
        setAsking(pending.current);
        pending.current = null;
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  async function openWa(r: Row) {
    setErr(null);
    const w = window.open("", "_blank");
    const res = await api(`/api/v1/shops/${shopId}/comeback/${r.id}/mint`, "POST", {});
    if (!res.ok) {
      w?.close();
      return setErr(res.d.message_en || res.d.message_hi);
    }
    pending.current = r.id;
    if (w) w.location.href = res.d.waUrl;
    else location.href = res.d.waUrl;
    setTimeout(() => { if (pending.current === r.id) { setAsking(r.id); pending.current = null; } }, 1500);
  }
  async function sent(r: Row) {
    setAsking(null);
    const prev = rows;
    const at = new Date().toISOString();
    setRows([...rows.filter((x) => x.id !== r.id), { ...r, sentAt: at }]);
    const res = await api(`/api/v1/shops/${shopId}/comeback/${r.id}/sent`, "POST", {});
    if (!res.ok) setRows(prev);
  }

  return (
    <main className="wrap" style={{ padding: "18px 16px 80px" }}>
      <h1 className="f-display" style={{ fontSize: "clamp(30px, 7vw, 44px)", margin: 0 }}>Regulars</h1>
      <Help en={<>Customers who said yes to WhatsApp reminders but have not come in {days} days. Tap Open WhatsApp: the message is ready and you send it yourself. Each message carries a bonus game, valid 7 days.</>} />
      <div style={{ height: 12 }} />
      <div role="group" aria-label="Away for at least" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontWeight: 700 }}>Away for:</span>
        {[7, 14, 30].map((n) => <a key={n} className={"plate small " + (n === days ? "" : "ghost")} href={`?days=${n}`} aria-current={n === days ? "page" : undefined}>{n} days</a>)}
      </div>
      {demo && <p className="kraftp" style={{ padding: 10, marginTop: 14 }}>Demo: these numbers are not real, so WhatsApp opens without one. You see the real message and pick a contact yourself.</p>}
      {err && <p role="alert" className="paper" style={{ padding: 10, borderColor: "var(--press-red)", fontWeight: 700 }}>{err}</p>}

      <div style={{ position: "relative", marginTop: 26 }}>
        {/* the bag: its shape stretches with the page, the words sit on top as real text so they never stretch */}
        <div style={{ position: "relative" }}>
          <svg viewBox="0 0 400 90" width="100%" height="90" preserveAspectRatio="none" aria-hidden="true" style={{ display: "block" }}>
            <path d="M10 88 Q 20 20 200 14 Q 380 20 390 88 Z" fill="#7B5A3A" stroke="#1C1210" strokeWidth="3" />
            <path d="M60 50 Q200 30 340 50" stroke="#E2CDA2" strokeWidth="2" strokeDasharray="6 5" fill="none" />
          </svg>
          <p className="f-serif" style={{ position: "absolute", left: 0, right: 0, bottom: 10, margin: 0, textAlign: "center", fontSize: 19, fontWeight: 700, color: "#F5E9CF" }}>{rows.length} to invite back</p>
        </div>
        <div style={{ background: "#7B5A3A", border: "3px solid var(--ink)", borderTop: 0, padding: "14px 12px 18px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 260px), 1fr))", gap: 14 }}>
          {rows.length === 0 && (
            <div style={{ gridColumn: "1 / -1", color: "var(--newsprint)", padding: 10 }}>
              <p style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Nobody to invite back yet.</p>
              <p style={{ margin: "6px 0 0" }}>When a customer says yes to reminders after a win and then stays away for {days} days, they show up here.{days > 7 && <> Try a shorter time: <a href="?days=7" style={{ color: "var(--haldi)", textDecoration: "underline", textUnderlineOffset: 3 }}>7 days</a>.</>}</p>
              <a className="plate small" href="/w" style={{ marginTop: 10 }}>See what customers see</a>
            </div>
          )}
          {rows.map((r, i) => {
            const recent = r.sentAt && Date.now() - new Date(r.sentAt).getTime() < 7 * 86400000;
            return (
              <article key={r.id} style={{ background: "#F3E3BF", border: "2px solid var(--ink)", padding: 12, position: "relative", transform: `rotate(${((i % 3) - 1) * 0.8}deg)`, boxShadow: "3px 4px 0 var(--ink)", opacity: recent ? 0.7 : 1, animation: `rise .4s var(--spring-soft) ${i * 40}ms both` }}>
                <p className="f-chalk wrap-any" style={{ fontSize: 22, margin: "0 0 2px" }}>{r.name || "Customer"}</p>
                <p className="f-mono" style={{ margin: 0, fontSize: 15 }}>{r.masked}</p>
                <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.45 }}>
                  Last visit: <b>{r.lastDay ? ago(r.lastDay) : "never"}</b> · {r.visits} {r.visits === 1 ? "visit" : "visits"}<br />
                  Last prize: <b>{r.lastPrize ?? "none"}</b>
                </p>
                {recent && <p style={{ margin: "8px 0 0", fontWeight: 800, color: "var(--paan)" }}>Sent {ago(r.sentAt)}</p>}
                {asking === r.id ? (
                  <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <b>Did you send it?</b>
                    <button className="plate small paan" onClick={() => sent(r)}>Yes</button>
                    <button className="plate small ghost" onClick={() => setAsking(null)}>No</button>
                  </div>
                ) : (
                  <button className="plate small paan" style={{ marginTop: 10 }} onClick={() => openWa(r)}>{demo ? "Open WhatsApp (no number)" : "Open WhatsApp"}</button>
                )}
              </article>
            );
          })}
        </div>
      </div>
      <p style={{ fontSize: 14, marginTop: 14 }}>Every message says how to stop them. Up to 20 a day, so WhatsApp does not flag your number. WhatsApp Business works best.</p>
    </main>
  );
}
