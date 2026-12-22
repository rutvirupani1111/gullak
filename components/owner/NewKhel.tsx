"use client";
import { useState } from "react";
import { Label } from "@/components/art";
import { TEMPLATES } from "@/lib/templates";
import { api, Help } from "./Small";
import { GameProp } from "./GameProp";

const GAMES = [
  ["chakri", "Spin wheel", "A wheel where each slice is as big as its real odds."],
  ["patti", "Scratch card", "Scratch the foil with a finger to see the prize."],
  ["toss", "Coin toss", "Flick a coin into a swinging gullak. Good aim opens bigger prizes."],
] as const;

/** New game: pick a template, pick a game, name it. Prizes and odds are set on the next page. */
export default function NewKhel({ shop, last }: { shop: { id: string; slug: string; palette: string; initial: string }; last: { id: string; name: string; game: string } | null }) {
  const [tpl, setTpl] = useState(TEMPLATES[0].key);
  const t = TEMPLATES.find((x) => x.key === tpl)!;
  const [game, setGame] = useState<string>(t.game);
  const [name, setName] = useState(t.name);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function create(body: Record<string, unknown>) {
    setBusy(true);
    setErr(null);
    const r = await api(`/api/v1/shops/${shop.id}/campaigns`, "POST", body);
    if (!r.ok) {
      setBusy(false);
      return setErr(r.d.message_en ?? r.d.message_hi ?? "The game was not created. Try again.");
    }
    location.href = `/dukaan/${shop.slug}/khel/${r.d.id}`;
  }

  return (
    <main className="wrap" style={{ padding: "24px 16px 80px" }}>
      <h1 className="f-display" style={{ margin: "0 0 4px", fontSize: 34 }}>New game</h1>
      <Help en="Pick a template, pick a game and give it a name. You set prizes and odds on the next page. The game stays a draft until you press Start." />
      <div style={{ height: 18 }} />

      <h2 className="f-serif" style={{ fontSize: 22, margin: "0 0 10px" }}>1. Template</h2>
      <div role="radiogroup" aria-label="Template" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(46%, 170px), 1fr))", gap: 16, paddingBottom: 14, borderBottom: "14px solid #7A4A26", boxShadow: "0 8px 0 var(--ink)" }}>
        {TEMPLATES.map((x, i) => (
          <button key={x.key} role="radio" aria-checked={tpl === x.key} onClick={() => { setTpl(x.key); setGame(x.game); setName(x.name); }}
            style={{ background: "none", border: 0, padding: 0, textAlign: "left", cursor: "pointer", transform: tpl === x.key ? "translateY(-8px) rotate(-1.5deg)" : "none", transition: "transform .35s var(--spring-snap)" }}>
            <div style={{ aspectRatio: "180/110", border: "3px solid var(--ink)", boxShadow: tpl === x.key ? `0 0 0 4px ${x.ink}, 5px 6px 0 var(--ink)` : "4px 5px 0 var(--ink)" }}>
              <Label palette={shop.palette} initial={shop.initial} seed={x.key + shop.slug} title={x.hi} pattern={i * 3 + 1} />
            </div>
            <b style={{ display: "block", marginTop: 8 }}>{x.name}</b>
            <span style={{ fontSize: 14 }}>{x.days} days · {x.prizes.length} prizes</span>
          </button>
        ))}
      </div>

      <h2 className="f-serif" style={{ fontSize: 22, margin: "30px 0 10px" }}>2. Game</h2>
      <div role="radiogroup" aria-label="Game" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))", gap: 14 }}>
        {GAMES.map(([g, l, s]) => (
          <button key={g} role="radio" aria-checked={game === g} onClick={() => setGame(g)} className="kraftp"
            style={{ padding: 12, textAlign: "left", cursor: "pointer", display: "grid", gridTemplateColumns: "72px 1fr", gap: 10, alignItems: "center", boxShadow: game === g ? "0 0 0 4px var(--haldi), 5px 6px 0 var(--ink)" : "3px 4px 0 var(--ink)", transform: game === g ? "translateY(-4px)" : "none", transition: "transform .4s var(--spring-soft)" }}>
            <GameProp game={g} size={72} />
            <span><b className="f-serif" style={{ fontSize: 19 }}>{l}</b><br /><span style={{ fontSize: 14 }}>{s}</span></span>
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginTop: 26 }}>
        <label className="field" style={{ flex: "1 1 240px" }}>3. Name<input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} /></label>
        <button className="plate red" disabled={busy || name.trim().length < 2} onClick={() => create({ name: name.trim(), template: tpl, game })}>{busy ? "..." : "Create game"}</button>
      </div>
      {last && (
        <p style={{ marginTop: 18 }}>
          Or start from your last game: <button className="plate small ghost" disabled={busy} onClick={() => create({ name: last.name + " (copy)", duplicateFrom: last.id })}>Copy &ldquo;{last.name}&rdquo;</button>
        </p>
      )}
      {err && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700 }}>{err}</p>}
      <p style={{ fontSize: 14, marginTop: 20 }}>Customers never have to buy anything to play. This is not legal advice.</p>
    </main>
  );
}
