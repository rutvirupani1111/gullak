"use client";
// O2: the campaign editor. Prize jars with their stock, the live wheel of odds beside them, and a plain cost check on top.
// Every change shows at once, is sent debounced with If-Match, and can be taken back for 6 seconds.
import { useEffect, useMemo, useRef, useState } from "react";
import { api, Help } from "./Small";
import { GameProp } from "./GameProp";
import { Amt } from "@/components/art";
import { rupees } from "@/lib/art";
import { dayWords, daysLeftOf, lastDayOf, localDay, localDayStart, minuteLabel, startDates, stopWords } from "@/lib/time";

type Prize = { id: string; label_hi: string; label_en: string; label_deva?: string | null; kind: string; cost_paise: number; weight: number; tier: number; total_stock: number | null; remaining: number | null; daily_cap: number | null; active: boolean; version: number };
type Camp = { id: string; name: string; title_hi: string | null; title_en: string | null; status: string; game: string; starts_at: string; ends_at: string; open_minute: number; close_minute: number; play_period: string; daily_budget_paise: number; live_qr_required: boolean; strict_skill: boolean; geofence_m: number | null; version: number };
type D = { c: Camp; prizes: Prize[]; perDay: number };

const COLS = ["#F4B400", "#D7261E", "#13804F", "#E2207B", "#0E8A86", "#FF7A1A", "#B9502B", "#F5E9CF"];
const SNAP = 50; // 0.5 percent in basis points
const GAMES: [string, string, string][] = [["chakri", "Spin wheel", "A wheel that shows the real odds"], ["patti", "Scratch card", "Scratch the foil to see the prize"], ["toss", "Coin toss", "A skill game: flick a coin into the gullak"]];
const STATUS: Record<string, string> = { live: "Live", paused: "Paused", draft: "Draft", ended: "Ended" };
const isFloor = (p: Prize) => p.kind === "consolation" || p.kind === "none";
// warnings on kraft paper use a dark red that keeps 4.5:1 contrast
const WARN = "#7A1410";

/** "1 in 4 plays" when the odds are a clean fraction, else "60 in 100 plays", so 60% never reads as "1 in 2". */
function oddsWords(pct: number) {
  if (pct <= 0) return null;
  const n = 100 / pct;
  const r = Math.round(n);
  if (r >= 2 && Math.abs(n - r) / r < 0.05) return `1 in ${r.toLocaleString("en-IN")} plays`;
  return `${Math.round(pct * 10) / 10} in 100 plays`;
}
/** How often a prize comes out, from its expected wins in a day. */
function howOften(perDay: number) {
  if (!(perDay > 0)) return "";
  if (perDay >= 1.5) return `about ${Math.round(perDay)} a day`;
  if (perDay >= 0.75) return "about once a day";
  const days = 1 / perDay;
  if (days < 14) return `about once every ${Math.round(days)} days`;
  if (days < 120) return `about once every ${Math.round(days / 7)} weeks`;
  return `about once every ${Math.round(days / 30)} months`;
}

export default function Almirah({ slug, d }: { slug: string; d: D }) {
  const [c, setC] = useState(d.c);
  const [prizes, setPrizes] = useState(d.prizes);
  const [version, setVersion] = useState(d.c.version);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [conflict, setConflict] = useState<{ mine: Prize[]; theirs: { id: string; weight: number }[] } | null>(null);
  const [lifted, setLifted] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const versionRef = useRef(version);
  versionRef.current = version;
  const prizesRef = useRef(prizes);
  prizesRef.current = prizes;
  const saveT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const before = useRef<{ id: string; weight: number }[] | null>(null);

  const perDay = d.perDay > 0 ? d.perDay : 60;
  const guessed = !(d.perDay > 0);
  const total = prizes.reduce((a, p) => a + p.weight, 0) || 1;
  const pct = (p: Prize) => (p.weight / total) * 100;
  const daysLeft = Math.max(0, (new Date(c.ends_at).getTime() - Date.now()) / 86400000);
  // one model for every number on this page: a prize's wins in a day are its share of the day's plays, never more than its daily cap
  const perDayOf = (p: Prize) => Math.min((p.weight / total) * perDay, p.daily_cap ?? Infinity);
  const floor = prizes.find(isFloor);
  const cappedAway = prizes.reduce((a, p) => a + ((p.weight / total) * perDay - perDayOf(p)), 0); // plays a cap turns into the small prize
  const costPerDay = prizes.reduce((a, p) => a + perDayOf(p) * p.cost_paise, 0) + (floor ? cappedAway * floor.cost_paise : 0);
  const costPer100 = (costPerDay / perDay) * 100;
  const budgetPer100 = c.daily_budget_paise > 0 ? (c.daily_budget_paise / perDay) * 100 : Infinity;
  const beam = isFinite(budgetPer100) ? Math.max(-14, Math.min(14, ((costPer100 - budgetPer100) / budgetPer100) * 12)) : -6;
  const dayRun = (p: Prize) => (p.remaining === null || p.weight === 0 ? Infinity : p.remaining / perDayOf(p));
  const stockDays = Math.min(...prizes.map(dayRun));
  const overBudget = costPer100 > budgetPer100;

  function flash(text: string, undo?: () => void) {
    setToast({ text, undo });
    if (toastT.current) clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(null), 6000);
  }

  /** prev: the odds the server still has. A failed save puts them back on screen, and Undo after a good save returns to them. */
  async function sendWeights(list: { id: string; weight: number }[], prev: { id: string; weight: number }[] | null, quiet = false): Promise<boolean> {
    const r = await api(`/api/v1/campaigns/${c.id}/weights`, "PATCH", { weights: list }, { "If-Match": String(versionRef.current) });
    if (r.ok) {
      setVersion(r.d.version);
      // the server bumps each prize row's version with its weight
      setPrizes((ps) => ps.map((p) => (list.some((x) => x.id === p.id) ? { ...p, version: p.version + 1 } : p)));
      if (!quiet && prev) flash("Odds saved.", () => {
        setPrizes((ps) => ps.map((p) => ({ ...p, weight: prev.find((x) => x.id === p.id)?.weight ?? p.weight })));
        sendWeights(prev, list, true).then((ok) => ok && flash("Changed back."));
      });
      return true;
    }
    if (r.status === 409) {
      setConflict({ mine: prizesRef.current, theirs: r.d.current });
      setVersion(r.d.version ?? versionRef.current);
      return false;
    }
    // not saved: the wheel and the numbers go back to the odds that are really in use
    if (prev) setPrizes((ps) => ps.map((p) => ({ ...p, weight: prev.find((x) => x.id === p.id)?.weight ?? p.weight })));
    flash(`${r.d.message_en || "Not saved. Try again."}${prev ? " The odds are back to what customers see." : ""}`);
    return false;
  }

  /** Optimistic: the jar and wheel move now, the server hears 400 ms after the last change. */
  function setWeights(next: Prize[]) {
    if (!before.current) before.current = prizes.map((p) => ({ id: p.id, weight: p.weight }));
    setPrizes(next);
    if (saveT.current) clearTimeout(saveT.current);
    saveT.current = setTimeout(() => {
      const prev = before.current;
      before.current = null;
      sendWeights(next.map((p) => ({ id: p.id, weight: p.weight })), prev);
    }, 400);
  }

  /** Moves weight between prize i and prize j, keeping the total at exactly 10,000. */
  function shift(i: number, j: number, delta: number) {
    const a = prizes[i], b = prizes[j];
    const d2 = Math.max(-a.weight, Math.min(b.weight, delta));
    if (!d2) return;
    setWeights(prizes.map((p, k) => (k === i ? { ...p, weight: p.weight + d2 } : k === j ? { ...p, weight: p.weight - d2 } : p)));
  }
  const floorIdx = prizes.findIndex(isFloor);

  async function patchPrize(p: Prize, patch: Partial<Prize>, label: string) {
    const prev = p;
    setPrizes((ps) => ps.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
    const r = await api(`/api/v1/prizes/${p.id}`, "PATCH", patch, { "If-Match": String(p.version) });
    if (!r.ok) {
      setPrizes((ps) => ps.map((x) => (x.id === p.id ? (r.d.current ? { ...x, ...r.d.current } : prev) : x)));
      return flash(r.status === 409 ? "Someone else changed this. Showing the latest stock." : r.d.message_en || "Not saved. Try again.");
    }
    setPrizes((ps) => ps.map((x) => (x.id === p.id ? { ...x, ...r.d } : x)));
    flash(label, async () => {
      const back = await api(`/api/v1/prizes/${p.id}`, "PATCH", { remaining: prev.remaining, total_stock: prev.total_stock }, { "If-Match": String(r.d.version) });
      if (back.ok) setPrizes((ps) => ps.map((x) => (x.id === p.id ? { ...x, ...back.d } : x)));
    });
  }
  const stockT = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const stockFrom = useRef<Record<string, Prize>>({});
  function stepStock(p: Prize, by: number) {
    if (p.remaining === null) return;
    const remaining = Math.max(0, p.remaining + by);
    const total_stock = Math.max(p.total_stock ?? 0, remaining);
    const cur = prizes.find((x) => x.id === p.id)!;
    setPrizes((ps) => ps.map((x) => (x.id === p.id ? { ...x, remaining, total_stock } : x)));
    clearTimeout(stockT.current[p.id]);
    const first = stockFrom.current[p.id] ?? cur;
    stockFrom.current[p.id] = first;
    stockT.current[p.id] = setTimeout(() => {
      delete stockFrom.current[p.id];
      const live = prizesRef.current.find((x) => x.id === p.id)!;
      patchPrize({ ...first, version: live.version }, { remaining, total_stock }, `${p.label_hi}: ${remaining} left.`);
    }, 500);
  }

  async function pausePrize(p: Prize) {
    if (floorIdx < 0 || isFloor(p)) return;
    const i = prizes.indexOf(p);
    const moved = prizes.map((x, k) => (k === i ? { ...x, weight: 0 } : k === floorIdx ? { ...x, weight: x.weight + p.weight } : x));
    if (!(await sendWeights(moved.map((x) => ({ id: x.id, weight: x.weight })), null, true))) return;
    const r = await api(`/api/v1/prizes/${p.id}`, "PATCH", { active: false }, { "If-Match": String(p.version + 1) });
    // the odds are saved either way; the rows keep the versions the save just gave them
    const weightOf = (id: string) => moved.find((x) => x.id === id)?.weight;
    setPrizes((ps) => ps.filter((x) => !(r.ok || r.status === 409) || x.id !== p.id).map((x) => ({ ...x, weight: weightOf(x.id) ?? x.weight })));
    flash(r.ok || r.status === 409 ? `${p.label_hi} removed. Its odds went to the small prize.` : `${p.label_hi} is at 0% now, but it was not removed. Try again.`);
  }

  async function saveCamp(patch: Partial<Camp>) {
    const prev = c;
    setC({ ...c, ...patch });
    const r = await api(`/api/v1/campaigns/${c.id}`, "PATCH", patch, { "If-Match": String(versionRef.current) });
    if (!r.ok) {
      setC(prev);
      return flash(r.status === 409 ? "Someone else changed this game. Reload the page." : r.d.message_en || "Not saved. Try again.");
    }
    setVersion(r.d.version);
    flash("Saved.", async () => {
      const keys = Object.keys(patch) as (keyof Camp)[];
      const back = Object.fromEntries(keys.map((k) => [k, prev[k]]));
      setC((x) => ({ ...x, ...back }));
      const b = await api(`/api/v1/campaigns/${c.id}`, "PATCH", back, { "If-Match": String(r.d.version) });
      if (b.ok) setVersion(b.d.version);
    });
  }
  /** The last day, in shop time. The game stops at the midnight after it. */
  async function saveEnd(day: string) {
    const prevDay = lastDayOf(c.ends_at);
    const [y, m, dd] = day.split("-").map(Number);
    const r = await api(`/api/v1/campaigns/${c.id}`, "PATCH", { ends_on: day }, { "If-Match": String(versionRef.current) });
    if (!r.ok) return flash(r.status === 409 ? "Someone else changed this game. Reload the page." : r.d.message_en || "Not saved. Try again.");
    setVersion(r.d.version);
    setC((x) => ({ ...x, ends_at: localDayStart(y, m - 1, dd + 1).toISOString() }));
    // Undo works while the old last day is still today or later
    const canUndo = prevDay >= localDay();
    flash(`Last day saved: ${dayWords(day)}.`, canUndo ? async () => {
      const [py, pm, pd] = prevDay.split("-").map(Number);
      const b = await api(`/api/v1/campaigns/${c.id}`, "PATCH", { ends_on: prevDay }, { "If-Match": String(r.d.version) });
      if (!b.ok) return flash(b.d.message_en || "Not changed back. Try again.");
      setVersion(b.d.version);
      setC((x) => ({ ...x, ends_at: localDayStart(py, pm - 1, pd + 1).toISOString() }));
      flash("Changed back.");
    } : undefined);
  }
  async function status(action: "publish" | "pause" | "end") {
    const r = await api(`/api/v1/campaigns/${c.id}/status`, "POST", { action });
    if (!r.ok) return flash(r.d.message_en || "Not saved. Try again.");
    setC({ ...c, ...(action === "publish" ? startDates(c) : {}), status: action === "publish" ? "live" : action === "pause" ? "paused" : "ended" });
    setVersion((v) => v + 1);
    flash(action === "publish" ? "Game started. Customers now see this game." : action === "pause" ? "Game paused." : "Game ended.");
  }

  return (
    <main className="wrap" style={{ padding: "18px 16px 120px" }}>
      <a href={`/dukaan/${slug}`} style={{ fontWeight: 700, display: "inline-block", padding: "10px 0", textDecoration: "underline", textUnderlineOffset: 3 }}>Back to home</a>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end", justifyContent: "space-between" }}>
        <div style={{ minWidth: 0 }}>
          <h1 className="f-display wrap-any" style={{ fontSize: "clamp(30px, 7vw, 44px)", margin: 0, lineHeight: 1.05 }}>{c.name}</h1>
          <p className="f-serif" style={{ margin: "4px 0 0", fontWeight: 500 }}>Prizes and odds • <b style={{ color: c.status === "live" ? "var(--paan)" : "var(--clay-deep)" }}>{STATUS[c.status]}</b></p>
          {(c.status === "live" || c.status === "paused") && daysLeftOf(c.ends_at) <= 3 && (
            <p style={{ margin: "4px 0 0", fontWeight: 800, color: WARN }}>
              {daysLeftOf(c.ends_at) <= 1 ? "Today is this game's last day." : daysLeftOf(c.ends_at) === 2 ? "Tomorrow is this game's last day." : `This game's last day is ${dayWords(lastDayOf(c.ends_at))}.`}{" "}
              <a className="tap" href="#last-day">Change the last day</a>
            </p>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {c.status !== "live" && c.status !== "ended" && <button className="plate paan" onClick={() => status("publish")}>Start</button>}
          {c.status === "live" && <button className="plate ghost" onClick={() => status("pause")}>Pause</button>}
          {c.status !== "ended" && <button className="plate ghost" onClick={() => confirm("End this game for good? It cannot be started again.") && status("end")}>End game</button>}
        </div>
      </div>

      {conflict && (
        <div className="paper" role="alert" style={{ padding: 14, marginTop: 14, borderColor: "var(--press-red)" }}>
          <b>Someone else changed the odds.</b> Yours and theirs:
          <ul style={{ margin: "8px 0" }}>
            {conflict.mine.map((p) => {
              const t = conflict.theirs.find((x) => x.id === p.id);
              return <li key={p.id}>{p.label_hi}: yours {(p.weight / 100).toFixed(1)}%, theirs {((t?.weight ?? 0) / 100).toFixed(1)}%</li>;
            })}
          </ul>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="plate small" onClick={() => { setPrizes(prizes.map((p) => ({ ...p, weight: conflict.theirs.find((x) => x.id === p.id)?.weight ?? p.weight }))); setConflict(null); }}>Keep theirs</button>
            <button className="plate small red" onClick={() => { const mine = conflict.mine; setConflict(null); sendWeights(mine.map((p) => ({ id: p.id, weight: p.weight })), null); }}>Use mine</button>
          </div>
        </div>
      )}

      <Help en={<>Each jar is a prize and shows the stock left. Change stock with the Stock buttons, and odds with the Odds buttons or by dragging the handles on the wheel. Every change saves at once and can be undone for 6 seconds.</>} />

      {/* the cost check: what the prizes cost per 100 plays against the daily budget, and how long the stock lasts */}
      <Tarazu beam={beam} cost={costPer100} budget={budgetPer100} dailyBudget={c.daily_budget_paise} days={stockDays} overBudget={overBudget} guessed={guessed} perDay={perDay} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: 26, marginTop: 18, alignItems: "start" }}>
        {/* the prize jars and their stock */}
        <section aria-label="Prizes and stock" style={{ background: "linear-gradient(90deg,#7d8a83,#9AA7A0 30%,#8E9B94 70%,#6f7c75)", border: "3px solid var(--ink)", boxShadow: "6px 7px 0 var(--ink)", padding: "14px 12px 10px", position: "relative" }}>
          <div style={{ position: "absolute", left: "50%", top: 10, bottom: 10, width: 2, background: "rgba(28,18,16,.35)" }} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "18px 12px" }}>
            {prizes.map((p, i) => {
              const fill = p.remaining === null ? 1 : p.total_stock ? p.remaining / p.total_stock : 0;
              const warn = p.remaining !== null && dayRun(p) < daysLeft;
              return (
                // alignContent start: a shorter cell keeps its jar and name at the top, level with the prize beside it
                <div key={p.id} style={{ display: "grid", alignContent: "start", justifyItems: "center", gap: 4, paddingBottom: 8, borderBottom: "6px solid #5d6862", position: "relative", zIndex: 1, minWidth: 0 }}>
                  <button onClick={() => setLifted(lifted === p.id ? null : p.id)} aria-label={`${p.label_hi}: ${p.remaining ?? "no limit"} left`} aria-pressed={lifted === p.id}
                    style={{ background: "none", border: 0, padding: 0, cursor: "pointer", animation: warn ? "jarShake .3s ease-in-out 3" : undefined, transform: lifted === p.id ? "translateY(-8px)" : "none", transition: "transform .4s var(--spring-soft)" }}>
                    <Jar fill={fill} color={COLS[i % COLS.length]} infinite={p.remaining === null} />
                  </button>
                  <b style={{ fontSize: 16, textAlign: "center", lineHeight: 1.15, minHeight: 38, display: "grid", placeItems: "center", maxWidth: "100%", overflowWrap: "anywhere" }}><span><Amt text={p.label_hi} /></span></b>
                  {p.remaining !== null ? (
                    // the count sits on its own line above the two buttons, so the row fits a half-width column on a 360 px phone
                    <div role="group" aria-label={`Stock of ${p.label_hi}`} style={{ display: "grid", justifyItems: "center", gap: 4 }}>
                      <span style={{ fontSize: 15, fontWeight: 700, textAlign: "center" }}>Stock: <span className="f-mono">{p.remaining}</span> left</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <button className="plate small ghost" aria-label="One less in stock" onClick={() => stepStock(p, -1)} style={{ width: 44, padding: 0 }}>−</button>
                        <button className="plate small ghost" aria-label="One more in stock" onClick={() => stepStock(p, 1)} style={{ width: 44, padding: 0 }}>+</button>
                      </div>
                    </div>
                  ) : <span style={{ fontSize: 15, fontWeight: 700 }}>Never runs out</span>}
                </div>
              );
            })}
          </div>
          <button className="plate small" style={{ marginTop: 14, width: "100%" }} onClick={() => setAdding(!adding)}>{adding ? "Cancel" : "Add prize"}</button>
          {adding && <AddJar cid={c.id} onAdded={(p) => { setPrizes([...prizes, p]); setAdding(false); flash(`${p.label_hi} added at 0% odds. Use its Odds buttons to give it a chance.`); }} />}
        </section>

        {/* the live wheel of odds and one line per prize */}
        <section aria-label="Odds">
          <WheelEditor prizes={prizes} total={total} shift={shift} />
          <ul style={{ listStyle: "none", padding: 0, margin: "14px 0 0", display: "grid", gap: 10 }}>
            {prizes.map((p, i) => {
              const pc = pct(p);
              const run = dayRun(p);
              const warn = p.remaining !== null && run < daysLeft;
              const capBites = p.daily_cap !== null && (p.weight / total) * perDay > p.daily_cap;
              return (
                <li key={p.id} className="kraftp" style={{ padding: "10px 12px", borderLeft: `10px solid ${COLS[i % COLS.length]}`, outline: lifted === p.id ? "3px solid var(--haldi)" : undefined }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <b style={{ flex: "1 1 120px", minWidth: 0, overflowWrap: "anywhere" }}><Amt text={p.label_hi} /></b>
                    <span className="f-mono" style={{ fontWeight: 700, fontSize: 18 }}>{pc.toFixed(1)}%</span>
                    {!isFloor(p) && floorIdx >= 0 && (
                      <span role="group" aria-label={`Odds of ${p.label_hi}`} style={{ display: "flex", gap: 4, alignItems: "center" }}>
                        <span style={{ fontSize: 13, fontWeight: 700 }}>Odds</span>
                        <button className="plate small ghost" style={{ width: 44, padding: 0 }} aria-label={`Lower the odds of ${p.label_hi} by 0.5%`} onClick={() => shift(i, floorIdx, -SNAP)}>−</button>
                        <button className="plate small ghost" style={{ width: 44, padding: 0 }} aria-label={`Raise the odds of ${p.label_hi} by 0.5%`} onClick={() => shift(i, floorIdx, SNAP)}>+</button>
                      </span>
                    )}
                  </div>
                  <p style={{ margin: "4px 0 0", fontSize: 14 }}>
                    {pc > 0 ? <>{oddsWords(pc)}. At your crowd: {howOften(perDayOf(p))}{capBites ? " (held by the daily cap)" : ""}.</> : "0% now: this prize will not come out."}
                    {p.daily_cap !== null && <> Max {p.daily_cap} a day.</>}
                    {p.cost_paise > 0 && <> Costs you {rupees(p.cost_paise)} each time.</>}
                  </p>
                  {warn && <p style={{ margin: "4px 0 0", fontSize: 14, fontWeight: 800, color: WARN }}>Runs out in about {Math.max(1, Math.round(run))} {Math.round(run) === 1 ? "day" : "days"}; the game has {Math.round(daysLeft)} days left.</p>}
                  {!isFloor(p) && <button onClick={() => pausePrize(p)} style={{ background: "none", border: 0, padding: "8px 0 0", minHeight: 44, textDecoration: "underline", cursor: "pointer", color: "var(--clay-deep)", fontWeight: 600 }}>Remove prize</button>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* campaign settings: game, hours, play limit, budget, guards */}
      <section style={{ marginTop: 34 }}>
        <h2 className="f-serif" style={{ fontSize: 26, margin: "0 0 4px" }}>Which game</h2>
        <p style={{ margin: "0 0 10px", fontSize: 15 }}>Customers play the game you pick here.</p>
        <div role="radiogroup" aria-label="Pick a game" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))", gap: 12 }}>
          {GAMES.map(([g, t, s]) => (
            <button key={g} role="radio" aria-checked={c.game === g} onClick={() => c.game !== g && saveCamp({ game: g })} className="kraftp"
              style={{ padding: 12, textAlign: "left", cursor: "pointer", boxShadow: c.game === g ? "0 0 0 4px var(--haldi), 5px 6px 0 var(--ink)" : "3px 4px 0 var(--ink)", transform: c.game === g ? "translateY(-4px)" : "none", transition: "transform .4s var(--spring-soft)" }}>
              <GameProp game={g} size={80} />
              <b className="f-display" style={{ fontSize: 20, display: "block" }}>{t}</b>
              <span style={{ fontSize: 14 }}>{s}</span>
            </button>
          ))}
        </div>
        <div className="paper" style={{ padding: 16, marginTop: 18, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 14 }}>
          <label className="field">Opens at
            <select value={c.open_minute} onChange={(e) => saveCamp({ open_minute: Number(e.target.value) })}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h * 60} disabled={h * 60 === c.close_minute % 1440 && c.close_minute !== 1440}>{minuteLabel(h * 60)}</option>)}</select>
          </label>
          <label className="field">Closes at
            <select value={c.close_minute} onChange={(e) => saveCamp({ close_minute: Number(e.target.value) })}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={(h + 1) * 60} disabled={(h + 1) * 60 === c.open_minute}>{h === 23 ? "Midnight" : minuteLabel((h + 1) * 60)}{(h + 1) * 60 < c.open_minute ? " (next day)" : ""}</option>)}</select>
            <small style={{ fontWeight: 500 }}>{c.close_minute < c.open_minute ? `Overnight: ${minuteLabel(c.open_minute)} to ${minuteLabel(c.close_minute)} the next day. A play after midnight counts for the day before.` : c.open_minute === 0 && c.close_minute === 1440 ? "Open all day." : `${minuteLabel(c.open_minute)} to ${minuteLabel(c.close_minute % 1440)}.`}</small>
          </label>
          <EndField c={c} onSave={saveEnd} />
          <label className="field">How often a customer can play
            <select value={c.play_period} onChange={(e) => saveCamp({ play_period: e.target.value })}><option value="day">Once a day</option><option value="week">Once a week</option><option value="campaign">Once for this whole game</option></select>
          </label>
          <BudgetField paise={c.daily_budget_paise} onSave={(v) => saveCamp({ daily_budget_paise: v })} />
          <div style={{ display: "grid", gap: 2 }}>
            <label className="tog-row">
              <input type="checkbox" className="tog" checked={c.live_qr_required} onChange={(e) => saveCamp({ live_qr_required: e.target.checked })} />
              Require the Live QR
            </label>
            <span style={{ fontSize: 14 }}>A photo of the poster will not work: customers scan the code on the counter phone, which changes every minute. The surest guard for big prizes.</span>
          </div>
          <div style={{ display: "grid", gap: 2 }}>
            <label className="tog-row">
              <input type="checkbox" className="tog" checked={c.strict_skill} onChange={(e) => saveCamp({ strict_skill: e.target.checked })} />
              Skill only (coin toss)
            </label>
            <span style={{ fontSize: 14 }}>Customers always get the coin toss, whatever game is picked above. Good throws open the bigger prizes.</span>
          </div>
          <GeofenceToggle on={!!c.geofence_m} onSet={(v) => saveCamp(v as Partial<Camp>)} />
        </div>
        <p style={{ fontSize: 14 }}><a className="tap" href={`/s/${slug}/niyam`}>See the rules page</a>: these odds and stock show there by themselves.</p>
      </section>

      {toast && (
        <div role="status" style={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 60, maxWidth: 520, margin: "0 auto", background: "var(--ink)", color: "var(--newsprint)", border: "2px solid var(--haldi)", padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, animation: "rise .35s var(--spring-soft) both" }}>
          <span style={{ flex: 1 }}>{toast.text}</span>
          {toast.undo && <button className="plate small" onClick={() => { toast.undo!(); setToast(null); }}>Undo</button>}
        </div>
      )}
    </main>
  );
}

/** Optional geofence, off by default: the owner stands in the shop and taps once; that spot becomes the centre of a 150 m circle.
 *  Customers are asked for their location only on this campaign, only when they press Play, and it is never stored. */
function GeofenceToggle({ on, onSet }: { on: boolean; onSet: (v: { geofence_m: number | null; here?: { lat: number; lng: number } }) => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  return (
    <div style={{ display: "grid", gap: 4 }}>
      <label className="tog-row">
        <input type="checkbox" className="tog" checked={on} disabled={busy}
          onChange={(e) => {
            setNote(null);
            if (!e.target.checked) return onSet({ geofence_m: null });
            if (!("geolocation" in navigator)) return setNote("This phone has no location.");
            setBusy(true);
            navigator.geolocation.getCurrentPosition(
              (pos) => { setBusy(false); onSet({ geofence_m: 150, here: { lat: pos.coords.latitude, lng: pos.coords.longitude } }); setNote("Shop location saved. The game now works only within 150 m."); },
              () => { setBusy(false); setNote("Could not get the location. Turn location on and try again."); },
              { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
            );
          }} />
        {busy ? "Finding your location..." : "Only near the shop (150 m)"}
      </label>
      <span style={{ fontSize: 14 }}>Turn it on while standing in the shop. It trusts the phone&apos;s location, which can be faked, so it only stops people far away; for big prizes also require the Live QR. Customers are asked for their location only when they press Play, and it is never stored.</span>
      {note && <span role="status" style={{ fontSize: 14, fontWeight: 700 }}>{note}</span>}
    </div>
  );
}

/** The game's last day. A draft counts its days from Start, so its date can be changed once it is live. */
function EndField({ c, onSave }: { c: Camp; onSave: (day: string) => Promise<void> }) {
  const last = lastDayOf(c.ends_at);
  const [v, setV] = useState(last);
  const [busy, setBusy] = useState(false);
  useEffect(() => setV(last), [last]);
  if (c.status === "draft") {
    const days = Math.max(1, Math.round((new Date(c.ends_at).getTime() - new Date(c.starts_at).getTime()) / 86400000));
    return (
      <div className="field" id="last-day">Last day
        <span style={{ fontWeight: 500 }}>The game runs {days} {days === 1 ? "day" : "days"} from when you press Start. You can change its last day once it is live.</span>
      </div>
    );
  }
  if (c.status === "ended") return <div className="field" id="last-day">Last day<span style={{ fontWeight: 500 }}>This game ended on {dayWords(last)}.</span></div>;
  const left = daysLeftOf(c.ends_at);
  return (
    <div className="field" id="last-day">
      <label htmlFor="gk-last-day">Last day of the game</label>
      <input id="gk-last-day" type="date" value={v} min={localDay()} max={localDay(new Date(Date.now() + 365 * 86400000))} onChange={(e) => setV(e.target.value)} />
      {v && v !== last && (
        <button className="plate small" disabled={busy} onClick={async () => { setBusy(true); await onSave(v); setBusy(false); }}>{busy ? "Saving..." : "Save last day"}</button>
      )}
      <small style={{ fontWeight: 500 }}>The game stops {stopWords(c.ends_at)}. {left <= 1 ? "Today is its last day." : `${left} days left, counting today.`}</small>
    </div>
  );
}

function BudgetField({ paise, onSave }: { paise: number; onSave: (v: number) => void }) {
  const [v, setV] = useState(String(Math.round(paise / 100)));
  useEffect(() => setV(String(Math.round(paise / 100))), [paise]);
  return (
    <label className="field">Daily prize budget (₹)
      <input inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ""))} onBlur={() => { const n = Number(v) * 100; if (n !== paise) onSave(n); }} />
      <small style={{ fontWeight: 500 }}>0 means no limit. When the day&apos;s budget is used up, only the small prize is given.</small>
    </label>
  );
}

function Jar({ fill, color, infinite }: { fill: number; color: string; infinite: boolean }) {
  const h = 70 * Math.max(0, Math.min(1, fill));
  return (
    <svg viewBox="0 0 80 100" width="80" height="100" aria-hidden="true">
      <rect x="22" y="4" width="36" height="10" fill="#6E2C17" stroke="#1C1210" strokeWidth="2.5" />
      <path d="M16 18 h48 q6 0 6 8 v62 q0 8 -8 8 h-44 q-8 0 -8 -8 v-62 q0 -8 6 -8z" fill="#E8EFEA" stroke="#1C1210" strokeWidth="2.5" />
      <clipPath id={"j" + color.slice(1)}><path d="M16 18 h48 q6 0 6 8 v62 q0 8 -8 8 h-44 q-8 0 -8 -8 v-62 q0 -8 6 -8z" /></clipPath>
      <g clipPath={`url(#j${color.slice(1)})`}>
        <rect x="8" y={96 - h} width="64" height={h} fill={color} style={{ transition: "y .45s var(--spring-soft), height .45s var(--spring-soft)" }} />
        {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={20 + (i % 3) * 20} cy={90 - Math.floor(i / 3) * 14} r="5" fill="#1C1210" opacity={h > 10 + Math.floor(i / 3) * 14 ? 0.18 : 0} />)}
      </g>
      <path d="M24 26 v50" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".6" />
      {infinite && <text x="40" y="66" textAnchor="middle" fontSize="26" fontWeight="800" fill="#1C1210">∞</text>}
    </svg>
  );
}

/** The cost check in words, with the brass scale as decoration only: it tips when the prizes cost more than the budget. */
function Tarazu({ beam, cost, budget, dailyBudget, days, overBudget, guessed, perDay }: { beam: number; cost: number; budget: number; dailyBudget: number; days: number; overBudget: boolean; guessed: boolean; perDay: number }) {
  const crowd = `${perDay} plays a day${guessed ? " (a guess until there are 3 days of plays)" : ""}`;
  return (
    <section aria-label="Cost and stock" style={{ marginTop: 16, background: "#2A1A12", color: "var(--newsprint)", border: "3px solid var(--ink)", padding: "14px 14px 16px", boxShadow: "6px 7px 0 var(--ink)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 14, alignItems: "center" }}>
      <svg viewBox="0 0 360 150" width="100%" style={{ maxHeight: 150, display: "block" }} aria-hidden="true">
        <path d="M168 146 h24 l-4 -16 h-16z" fill="#C8962E" stroke="#1C1210" strokeWidth="2.5" />
        <rect x="176" y="40" width="8" height="92" fill="#C8962E" stroke="#1C1210" strokeWidth="2.5" />
        <g style={{ transform: `rotate(${beam}deg)`, transformOrigin: "180px 42px", transition: "transform .5s var(--spring-soft)" }}>
          <rect x="40" y="36" width="280" height="10" rx="5" fill="#E0B04A" stroke="#1C1210" strokeWidth="2.5" />
          {[60, 300].map((x, i) => (
            <g key={x} style={{ transform: `rotate(${-beam}deg)`, transformOrigin: `${x}px 41px`, transition: "transform .5s var(--spring-soft)" }}>
              <path d={`M${x} 41 l-34 56 M${x} 41 l34 56`} stroke="#1C1210" strokeWidth="1.5" />
              <path d={`M${x - 46} 97 q46 26 92 0z`} fill={i === 0 && overBudget ? "#D7261E" : "#E0B04A"} stroke="#1C1210" strokeWidth="2.5" />
            </g>
          ))}
          <circle cx="180" cy="41" r="9" fill="#C8962E" stroke="#1C1210" strokeWidth="2.5" />
        </g>
      </svg>
      <div style={{ display: "grid", gap: 10, fontSize: 16, lineHeight: 1.4 }}>
        <p style={{ margin: 0 }}>Prizes cost about <b style={{ color: "var(--haldi)" }}>{rupees(cost)}</b> per 100 plays.</p>
        {isFinite(budget) ? (
          <p style={{ margin: 0 }}>
            Your daily budget of {rupees(dailyBudget)} covers about {rupees(budget)} per 100 plays.{" "}
            {overBudget
              ? <b style={{ color: "#FFB3AA" }}>That is less than the prizes cost, so the budget runs out before the day ends; after that only the small prize is given.</b>
              : <>That is enough.</>}
          </p>
        ) : <p style={{ margin: 0 }}>No daily budget is set.</p>}
        <p style={{ margin: 0 }}>{isFinite(days) ? <>Stock lasts about <b style={{ color: "var(--haldi)" }}>{Math.max(0, Math.round(days))} {Math.round(days) === 1 ? "day" : "days"}</b>.</> : <>The stock never runs out.</>}</p>
        <p style={{ margin: 0, fontSize: 14, color: "#E2CDA2" }}>Based on {crowd}.</p>
      </div>
    </section>
  );
}

/** Drag the boundary between two segments to move weight from one prize to its neighbour. */
function WheelEditor({ prizes, total, shift }: { prizes: Prize[]; total: number; shift: (i: number, j: number, d: number) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<number | null>(null);
  const segs = useMemo(() => {
    let a = 0;
    return prizes.map((p) => {
      const span = (p.weight / total) * 360;
      const s = { start: a, end: a + span };
      a += span;
      return s;
    });
  }, [prizes, total]);
  const pt = (a: number, r: number) => [150 + r * Math.sin((a * Math.PI) / 180), 150 - r * Math.cos((a * Math.PI) / 180)];
  const arc = (a0: number, a1: number) => {
    if (a1 - a0 >= 359.99) return "M150 10A140 140 0 1 1 149.99 10Z";
    if (a1 - a0 <= 0.001) return "";
    const [x0, y0] = pt(a0, 140), [x1, y1] = pt(a1, 140);
    return `M150 150L${x0} ${y0}A140 140 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}Z`;
  };
  function onMove(e: React.PointerEvent) {
    if (drag.current === null || !svg.current) return;
    const r = svg.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 300 - 150, y = ((e.clientY - r.top) / r.height) * 300 - 150;
    let ang = (Math.atan2(x, -y) * 180) / Math.PI;
    if (ang < 0) ang += 360;
    const i = drag.current;
    const lo = segs[i].start, hi = segs[i + 1].end;
    const clamped = Math.max(lo, Math.min(hi, ang));
    const want = Math.round((((clamped - lo) / 360) * total) / SNAP) * SNAP;
    const delta = want - prizes[i].weight;
    if (delta) shift(i, i + 1, delta);
  }
  return (
    <div style={{ width: "min(100%, 320px)", margin: "0 auto", aspectRatio: "1", position: "relative", touchAction: "none" }}>
      <svg ref={svg} viewBox="0 0 300 300" width="100%" height="100%" onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
        <circle cx="153" cy="154" r="144" fill="#1C1210" />
        {segs.map((s, i) => <path key={prizes[i].id} d={arc(s.start, s.end)} fill={COLS[i % COLS.length]} stroke="#1C1210" strokeWidth="2.5" />)}
        {segs.map((s, i) => {
          if (s.end - s.start < 16) return null;
          // a narrow slice prints its number nearer the middle, clear of the drag handles on its two edges
          const [x, y] = pt((s.start + s.end) / 2, s.end - s.start < 60 ? 76 : 98);
          return <text key={"t" + i} x={x} y={y + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill="#1C1210" style={{ fontFamily: "var(--f-mono)" }}>{((prizes[i].weight / total) * 100).toFixed(1)}%</text>;
        })}
        <circle cx="150" cy="150" r="20" fill="#F5E9CF" stroke="#1C1210" strokeWidth="3" />
        {segs.slice(0, -1).map((s, i) => {
          const [x, y] = pt(s.end, 140);
          const [hx, hy] = pt(s.end, 116);
          return (
            <g key={"h" + i}>
              <line x1="150" y1="150" x2={x} y2={y} stroke="#1C1210" strokeWidth="3" />
              <circle cx={hx} cy={hy} r="21" fill="#F5E9CF" stroke="#1C1210" strokeWidth="3" tabIndex={0} role="slider"
                aria-label={`Odds between ${prizes[i].label_hi} and ${prizes[i + 1].label_hi}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((prizes[i].weight / total) * 1000) / 10}
                style={{ cursor: "grab", outline: "none" }}
                onPointerDown={(e) => { drag.current = i; (e.target as Element).setPointerCapture?.(e.pointerId); }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); shift(i, i + 1, SNAP); }
                  if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); shift(i, i + 1, -SNAP); }
                }} />
              {/* a grip, not a plus: the handle moves odds, it does not add anything */}
              <path d={`M${hx - 7} ${hy - 4}h14M${hx - 7} ${hy}h14M${hx - 7} ${hy + 4}h14`} stroke="#1C1210" strokeWidth="2" pointerEvents="none" />
            </g>
          );
        })}
        <path d="M150 0 l11 20 h-22z" fill="#1C1210" />
      </svg>
      <p style={{ textAlign: "center", fontSize: 14, margin: "6px 0 0" }}>Drag a handle to move odds between two prizes. The total is always 100%.</p>
    </div>
  );
}

function AddJar({ cid, onAdded }: { cid: string; onAdded: (p: Prize) => void }) {
  const [f, setF] = useState({ label_hi: "", label_en: "", label_deva: "", kind: "free_item", cost: "10", stock: "20", tier: "1" });
  const [err, setErr] = useState<string | null>(null);
  return (
    <form style={{ display: "grid", gap: 10, marginTop: 12, background: "var(--newsprint)", border: "2px solid var(--ink)", padding: 12 }} onSubmit={async (e) => {
      e.preventDefault();
      const r = await api(`/api/v1/campaigns/${cid}/prizes`, "POST", { label_hi: f.label_hi, label_en: f.label_en || f.label_hi, label_deva: f.label_deva.trim() || null, kind: f.kind, cost_paise: Math.round(Number(f.cost) * 100), stock: Number(f.stock), tier: Number(f.tier) });
      if (!r.ok) return setErr(r.d.message_en || r.d.message_hi);
      onAdded(r.d);
    }}>
      <label className="field">Prize name (Hinglish)<input required value={f.label_hi} onChange={(e) => setF({ ...f, label_hi: e.target.value })} placeholder="Muft samosa" /></label>
      <label className="field">Prize name in Hindi (optional)<input lang="hi" value={f.label_deva} maxLength={40} onChange={(e) => setF({ ...f, label_deva: e.target.value })} placeholder="मुफ़्त समोसा" /></label>
      <label className="field">Prize name (English)<input value={f.label_en} onChange={(e) => setF({ ...f, label_en: e.target.value })} placeholder="Free samosa" /></label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
        <label className="field">What it costs you (₹)<input inputMode="numeric" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value.replace(/\D/g, "") })} /></label>
        <label className="field">How many you have<input inputMode="numeric" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value.replace(/\D/g, "") })} /></label>
      </div>
      <label className="field">Who can win it
        <select value={f.tier} onChange={(e) => setF({ ...f, tier: e.target.value })}><option value="1">Everyone</option><option value="2">Coin toss: after 1 hit</option><option value="3">Coin toss: after 3 hits</option></select>
      </label>
      {err && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700, margin: 0 }}>{err}</p>}
      <button className="plate red">Add prize</button>
    </form>
  );
}
