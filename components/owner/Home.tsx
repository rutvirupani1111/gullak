"use client";
import { useEffect, useRef, useState } from "react";
import { Keeper, Label, Bulbs } from "@/components/art";
import { pal } from "@/lib/art";
import { api, Help } from "./Small";
import { dayWords, daysLeftOf, lastDayOf, startDates } from "@/lib/time";

type D = {
  shop: { id: string; slug: string; name: string; name_local: string | null; address: string; city: string; palette: string; initial: string; keeper: { face: string; head: string; stache: string; specs: boolean; prop: string }; is_demo: boolean };
  campaigns: { id: string; name: string; title_hi: string; status: string; game: string; starts_at: string; ends_at: string }[];
  today: { scans: number; plays: number; wins: number; redeemed: number };
  staff: { id: string; name: string }[];
  alert: { staff_name: string; n: number } | null;
  pinTries: { n: number; lastAt: string } | null;
  progress: { plays: number; stamps: number; live: number; tuned: number };
};
const ST: Record<string, string> = { live: "Live", paused: "Paused", draft: "Draft", ended: "Ended" };
const GAME: Record<string, string> = { chakri: "Spin wheel", patti: "Scratch card", toss: "Coin toss" };
/** When a game stops, in words: drafts count their days from Start, and the last 3 days are a warning. */
function endLine(c: { status: string; starts_at: string; ends_at: string }): { text: string; warn: boolean } | null {
  if (c.status === "draft") {
    const days = Math.max(1, Math.round((new Date(c.ends_at).getTime() - new Date(c.starts_at).getTime()) / 86400000));
    return { text: `Runs ${days} ${days === 1 ? "day" : "days"} once started`, warn: false };
  }
  const left = daysLeftOf(c.ends_at);
  const last = dayWords(lastDayOf(c.ends_at));
  if (c.status === "ended") return left <= 0 ? { text: `Last day ${last}`, warn: false } : null;
  if (left <= 1) return { text: "Last day today", warn: true };
  if (left === 2) return { text: "Last day tomorrow", warn: true };
  return { text: `Last day ${last}`, warn: left <= 3 };
}
type Step = { key: string; done: boolean; title: string; en: string; href: string; cta: string; onGo?: () => void };

export default function Home({ d }: { d: D }) {
  const [camps, setCamps] = useState(d.campaigns);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [local, setLocal] = useState<{ poster: boolean; hisaab: boolean; hide: boolean }>({ poster: false, hisaab: false, hide: false });
  const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const p = pal(d.shop.palette);
  const slug = d.shop.slug;
  const base = `/dukaan/${slug}`;
  useEffect(() => {
    try {
      setLocal({ poster: !!localStorage.getItem("gk.poster." + slug), hisaab: !!localStorage.getItem("gk.hisaab." + slug), hide: !!localStorage.getItem("gk.guide.hide." + slug) });
    } catch {}
  }, [slug]);

  function flash(text: string, undo?: () => void) {
    setToast({ text, undo });
    if (toastT.current) clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(null), 6000);
  }
  /** Optimistic: the game card changes at once; the server hears it now; Undo puts it back. */
  async function act(id: string, action: "publish" | "pause" | "end", quiet = false) {
    const prev = camps;
    const was = camps.find((c) => c.id === id)!.status;
    const wasLive = camps.find((c) => c.status === "live" && c.id !== id)?.id ?? null;
    setCamps((cs) => cs.map((c) => (c.id === id ? { ...c, ...(action === "publish" ? startDates(c) : {}), status: action === "publish" ? "live" : action === "pause" ? "paused" : "ended" } : action === "publish" && c.status === "live" ? { ...c, status: "paused" } : c)));
    const r = await api(`/api/v1/campaigns/${id}/status`, "POST", { action });
    if (!r.ok) {
      setCamps(prev);
      return flash(r.d.message_en || "Not saved. Try again.");
    }
    if (quiet) return;
    const undo = async () => {
      // put the shelf back the way it was: the other live game first, then this one
      if (wasLive) await act(wasLive, "publish", true);
      else if (was !== "live" && action === "publish") await act(id, "pause", true);
      else if (was === "live" && action === "pause") await act(id, "publish", true);
      flash("Changed back.");
    };
    flash(action === "publish" ? "Game started. Customers now see this game." : "Game paused. Customers see 'Next game soon'.", undo);
  }

  const live = camps.find((c) => c.status === "live");
  const firstCamp = live ?? camps.find((c) => c.status !== "ended");
  const rememberCounter = () => { try { localStorage.setItem("gk.counter.slug", slug); } catch {} };
  const steps: Step[] = d.shop.is_demo
    ? [
        { key: "play", done: d.progress.plays > 0, title: "Play as a customer", en: "Open your shop's customer page and play once.", href: `/s/${slug}`, cta: "Open customer page" },
        { key: "stamp", done: d.progress.stamps > 0, title: "Give the prize at the counter", en: "On the counter screen, look up the coupon you won and mark it as given. Staff PIN is 1234.", href: "/counter", cta: "Open counter", onGo: rememberCounter },
        { key: "tune", done: d.progress.tuned > 0, title: "Change a prize", en: "Open the live game and change a prize's stock or odds.", href: firstCamp ? `${base}/khel/${firstCamp.id}` : `${base}/khel/new`, cta: "Open game" },
        { key: "see", done: local.hisaab, title: "See your numbers", en: "Tap today on the calendar: your play is counted there.", href: `${base}/hisaab`, cta: "Open stats" },
      ]
    : [
        { key: "live", done: d.progress.live > 0, title: "Add prizes and start the game", en: "Open your game, add prizes and stock, then press Start.", href: firstCamp ? `${base}/khel/${firstCamp.id}` : `${base}/khel/new`, cta: "Open game" },
        { key: "staff", done: d.staff.length > 0, title: "Add your staff", en: "Add the counter person's name and a PIN.", href: `${base}/staff`, cta: "Add staff" },
        { key: "poster", done: local.poster, title: "Print the QR poster", en: "Download the poster and stick it on your counter.", href: `${base}/poster`, cta: "Make poster" },
        { key: "play", done: d.progress.plays > 0, title: "Try it yourself", en: "Scan the QR with your phone to see what customers see.", href: `/s/${slug}`, cta: "Open customer page" },
      ];
  const next = steps.find((s) => !s.done);
  const doneN = steps.filter((s) => s.done).length;

  return (
    <main>
      <section style={{ background: "#2A1A12", color: "var(--newsprint)", paddingBottom: 26 }}>
        <Bulbs lit />
        <div className="wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 20, alignItems: "end" }}>
          <div>
            {/* a long name stays on two lines at a smaller size, so the buttons and today's numbers stay in view */}
            {/* the same name as the menu bar above and the customer page, so the shop has one name on every screen */}
            <h1 className="f-display truck clamp2" style={{ fontSize: d.shop.name.length > 22 ? "clamp(28px, 6vw, 40px)" : "clamp(34px, 8vw, 54px)", color: p.a, ["--sh" as string]: p.b, margin: "0 0 6px", lineHeight: 1.05 }}>{d.shop.name}</h1>
            <p className="wrap-any" style={{ margin: 0 }}>{d.shop.address}, {d.shop.city}</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
              <a className="plate" href={`/s/${slug}`}>Customer view</a>
              <a className="plate ghost" href="/counter" onClick={rememberCounter}>Counter screen</a>
              <a className="plate ghost" href={`/counter/live?shop=${slug}`}>Live QR</a>
            </div>
          </div>
          {/* the counter board, chalked with today's numbers */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "end", gap: 8 }}>
            <div className="chalkboard" style={{ padding: 14 }}>
              <p className="f-chalk" style={{ margin: "0 0 6px", fontSize: 20 }}>Today</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6, textAlign: "center" }}>
                {([["Scans", d.today.scans], ["Plays", d.today.plays], ["Won", d.today.wins], ["Given", d.today.redeemed]] as const).map(([l, n]) => (
                  <div key={l}><div className="f-chalk" style={{ fontSize: 30, color: "#F4B400" }}>{n}</div><div style={{ fontSize: 14, fontWeight: 600 }}>{l}</div></div>
                ))}
              </div>
            </div>
            <Keeper k={d.shop.keeper} apron={p.b} size={96} />
          </div>
        </div>
      </section>

      <div className="wrap" style={{ padding: "22px 16px 90px" }}>
        {d.pinTries && <p className="paper" style={{ padding: 12, borderColor: "var(--press-red)" }}><b>Wrong staff PIN tried {d.pinTries.n} {d.pinTries.n === 1 ? "time" : "times"} today.</b> Last try at {new Date(d.pinTries.lastAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })}. If this was not your staff, give them new PINs. <a className="tap" href={`${base}/staff`}>Staff PINs</a></p>}
        {d.alert && <p className="paper" style={{ padding: 12, borderColor: "var(--press-red)" }}><b>Check this:</b> {d.alert.staff_name} gave {d.alert.n} prizes today, 3 times more than usual. <a className="tap" href={`${base}/chowkidar`}>See activity</a></p>}

        {/* what to do next: every tick is read from the database (or this phone), never assumed */}
        {next && !local.hide ? (
          <section aria-labelledby="next-h" className="paper" style={{ padding: "14px 14px 16px", marginBottom: 26 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <h2 id="next-h" className="f-serif" style={{ margin: 0, fontSize: 24 }}>What to do next</h2>
              <span style={{ fontWeight: 700 }}>{doneN} of {steps.length} done</span>
            </div>
            <p style={{ margin: "4px 0 12px", fontSize: 15 }}>{d.shop.is_demo ? "Four steps show how it works. Each one ticks itself when you do it." : "Four steps get your shop ready. Each one ticks itself when it is done."}</p>
            <ol className="guide">
              {steps.map((s) => (
                <li key={s.key} data-done={s.done ? "1" : undefined} data-next={s === next ? "1" : undefined}>
                  <div>
                    <b style={{ fontSize: 17 }}>{s.title}</b>
                    <p>{s.en}</p>
                    {s === next && <a className="plate red small" href={s.href} onClick={s.onGo} style={{ marginTop: 8 }}>{s.cta}</a>}
                    {s.done && <p style={{ fontWeight: 800, color: "var(--paan)" }}>Done</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <p style={{ margin: "0 0 18px", fontSize: 14 }}>
            {next ? <button className="plate small ghost" onClick={() => { try { localStorage.removeItem("gk.guide.hide." + slug); } catch {} setLocal({ ...local, hide: false }); }}>Show next steps</button> : <><b style={{ color: "var(--paan)" }}>All set.</b> Customers can scan your QR and play.</>}
          </p>
        )}

        <h2 className="f-serif" style={{ fontSize: 26, margin: "4px 0 0" }}>Your games</h2>
        <Help en={<>Only one game runs at a time. Tap a game to change its prizes, odds and hours.</>} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 240px), 1fr))", gap: 22, marginTop: 14, paddingBottom: 12, borderBottom: "14px solid #7A4A26", boxShadow: "0 8px 0 var(--ink)" }}>
          {camps.map((c, i) => (
            <div key={c.id} style={{ animation: `rise .4s var(--spring-soft) ${i * 60}ms both` }}>
              <a href={`${base}/khel/${c.id}`} style={{ display: "block", aspectRatio: "180/110", border: "3px solid var(--ink)", boxShadow: "5px 6px 0 var(--ink)", opacity: c.status === "ended" ? 0.55 : 1, transition: "opacity .3s, transform .4s var(--spring-soft)", transform: c.status === "live" ? "translateY(-4px)" : "none" }} aria-label={`${c.name}: prizes and odds`}>
                <Label palette={d.shop.palette} initial={d.shop.initial} seed={c.id} title={GAME[c.game]} pattern={i * 3} />
              </a>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, gap: 6 }}>
                <div style={{ minWidth: 0 }}>
                  <b className="wrap-any">{c.name}</b>
                  <div style={{ fontSize: 14 }}>{GAME[c.game]} • <span style={{ fontWeight: 800, color: c.status === "live" ? "var(--paan)" : undefined }}>{ST[c.status]}</span></div>
                  {(() => { const e = endLine(c); return e && <div style={{ fontSize: 14, fontWeight: e.warn ? 800 : 500, color: e.warn ? "#7A1410" : undefined }}>{e.text}</div>; })()}
                </div>
                {c.status !== "live" && c.status !== "ended" && <button className="plate small paan" onClick={() => act(c.id, "publish")}>Start</button>}
                {c.status === "live" && <button className="plate small ghost" onClick={() => act(c.id, "pause")}>Pause</button>}
              </div>
            </div>
          ))}
          <a href={`${base}/khel/new`} className="kraftp" style={{ display: "grid", placeItems: "center", aspectRatio: "180/110", border: "3px dashed var(--ink)", textDecoration: "none", fontWeight: 800, textAlign: "center", padding: 10 }}>
            <span style={{ display: "grid", justifyItems: "center", gap: 6 }}>
              <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><path d="M17 5v24M5 17h24" stroke="#1C1210" strokeWidth="4" strokeLinecap="round" /></svg>
              New game
            </span>
          </a>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 16, marginTop: 34 }}>
          {([["hisaab", "Stats", "Scans, plays and prizes given, day by day."], ["wapas-bulao", "Regulars", "Invite back regulars who stopped coming, on WhatsApp."], ["poster", "Poster", "Make and print your QR poster."], ["staff", "Staff", `${d.staff.length} staff. Add staff or change a PIN.`]] as const).map(([h, t, s]) => (
            <a key={h} href={`${base}/${h}`} className="kraftp" style={{ padding: 16, textDecoration: "none", boxShadow: "4px 5px 0 var(--ink)" }}>
              <b className="f-serif" style={{ fontSize: 21 }}>{t}</b>
              <p style={{ margin: "4px 0 0" }}>{s}</p>
            </a>
          ))}
        </div>
        {next && !local.hide && (
          <p style={{ marginTop: 22, fontSize: 13 }}><button style={{ background: "none", border: 0, textDecoration: "underline", cursor: "pointer", minHeight: 44, padding: 0 }} onClick={() => { try { localStorage.setItem("gk.guide.hide." + slug, "1"); } catch {} setLocal({ ...local, hide: true }); }}>Hide next steps</button></p>
        )}
      </div>

      {toast && (
        <div role="status" style={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 60, maxWidth: 520, margin: "0 auto", background: "var(--ink)", color: "var(--newsprint)", border: "2px solid var(--haldi)", padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, animation: "rise .35s var(--spring-soft) both" }}>
          <span style={{ flex: 1 }}>{toast.text}</span>
          {toast.undo && <button className="plate small" onClick={() => { const u = toast.undo!; setToast(null); u(); }}>Undo</button>}
        </div>
      )}
    </main>
  );
}
