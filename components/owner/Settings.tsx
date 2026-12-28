"use client";
import { useRef, useState } from "react";
import { Keeper, Label } from "@/components/art";
import { pal } from "@/lib/art";
import { api, Help, KeeperPicker, PaletteSwatches } from "./Small";

type Shop = { id: string; slug: string; name: string; name_local: string | null; address: string; city: string; language: string; palette: string; initial: string; keeper: { face: string; head: string; stache: string; specs: boolean; prop: string }; is_demo: boolean };
type Key = { kv: number; created_at: string; retired_at: string | null };


/** Settings: every change saves on its own, shows at once, and can be taken back for 6 seconds. */
export default function Settings({ d }: { d: { shop: Shop; keys: Key[] } }) {
  const [s, setS] = useState(d.shop);
  const [keys, setKeys] = useState(d.keys);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const p = pal(s.palette);

  function say(msg: string, undo?: () => void) {
    setToast({ msg, undo });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 6000);
  }
  async function save(patch: Partial<Shop>, label: string) {
    const prev = s;
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, prev[k as keyof Shop]])) as Partial<Shop>;
    setS({ ...s, ...patch });
    const r = await api(`/api/v1/shops/${s.id}`, "PATCH", patch);
    if (!r.ok) {
      setS(prev);
      return setErr(r.d.message_en ?? r.d.message_hi ?? "Not saved. Try again.");
    }
    setErr(null);
    // a new name brings a new initial, which the server picks: the preview shows the one it stored
    const initialFrom = (d: { initial?: unknown } | undefined): Partial<Shop> => {
      const i = d?.initial;
      return typeof i === "string" && i ? { initial: i } : {};
    };
    setS((cur) => ({ ...cur, ...initialFrom(r.d) }));
    say(`${label} saved.`, async () => {
      setS((cur) => ({ ...cur, ...before }));
      const back = await api(`/api/v1/shops/${s.id}`, "PATCH", before);
      if (back.ok) setS((cur) => ({ ...cur, ...initialFrom(back.d) }));
      say(`${label} changed back.`);
    });
  }

  return (
    <main className="wrap" style={{ padding: "24px 16px 90px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 330px), 1fr))", gap: 28, alignItems: "start" }}>
      <section style={{ display: "grid", gap: 18 }}>
        <div>
          <h1 className="f-display" style={{ margin: 0, fontSize: 34 }}>Settings</h1>
          <Help en="Change your shop's name, address, language and colour. The preview shows your name in the colours you pick." />
        </div>
        <form className="kraftp" style={{ padding: 16, display: "grid", gap: 12, boxShadow: "4px 5px 0 var(--ink)" }} onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          save({ name: String(f.get("name")), name_local: String(f.get("name_local") || "") || null, address: String(f.get("address")), city: String(f.get("city")) }, "Name and address");
        }}>
          <label className="field">Shop name<input name="name" defaultValue={s.name} required minLength={2} /></label>
          <label className="field">Name in Hindi (optional)<input name="name_local" defaultValue={s.name_local ?? ""} /></label>
          <label className="field">Address<input name="address" defaultValue={s.address} required /></label>
          <label className="field">City<input name="city" defaultValue={s.city} required /></label>
          <button className="plate" style={{ justifySelf: "start" }}>Save name and address</button>
        </form>

        <fieldset className="kraftp" style={{ padding: 16, boxShadow: "4px 5px 0 var(--ink)" }}>
          <legend className="f-serif" style={{ fontWeight: 700, fontSize: 18, background: "var(--kraft)", padding: "0 6px", border: "2px solid var(--ink)" }}>Customer language</legend>
          <p style={{ marginTop: 0 }}>The language your customer page opens in. Customers can still switch to हिंदी, Hinglish or English on the page.</p>
          {/* only the two choices the customer page really opens in: a shop saved as Hindi has always opened in Hinglish */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[["hinglish", "Hinglish"], ["en", "English"]].map(([k, l]) => {
              const on = k === "en" ? s.language === "en" : s.language !== "en";
              return <button key={k} type="button" className={"plate small " + (on ? "" : "ghost")} aria-pressed={on} onClick={() => !on && save({ language: k }, "Language")}>{l}</button>;
            })}
          </div>
        </fieldset>

        <fieldset className="kraftp" style={{ padding: 16, boxShadow: "4px 5px 0 var(--ink)" }}>
          <legend className="f-serif" style={{ fontWeight: 700, fontSize: 18, background: "var(--kraft)", padding: "0 6px", border: "2px solid var(--ink)" }}>Colour</legend>
          <PaletteSwatches value={s.palette} onPick={(key) => save({ palette: key }, "Colour")} />
        </fieldset>

        {/* the shopkeeper drawing is decoration, so it is folded away under its own heading */}
        <details className="kraftp" style={{ padding: "8px 16px", boxShadow: "4px 5px 0 var(--ink)" }}>
          <summary className="f-serif" style={{ fontWeight: 700, fontSize: 18, cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center" }}>Customise the shopkeeper picture</summary>
          <div style={{ display: "grid", gap: 8, padding: "6px 0 10px" }}>
            <KeeperPicker withFace k={s.keeper} onPick={(part) => save({ keeper: { ...s.keeper, ...part } }, "Picture")} />
            <label className="tog-row"><input type="checkbox" className="tog" checked={s.keeper.specs} onChange={(e) => save({ keeper: { ...s.keeper, specs: e.target.checked } }, "Glasses")} /> Glasses</label>
          </div>
        </details>

        <details className="kraftp" style={{ padding: "8px 16px", boxShadow: "4px 5px 0 var(--ink)" }}>
          <summary className="f-serif" style={{ fontWeight: 700, fontSize: 18, cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center" }}>Advanced: coupon seal key</summary>
          <p>Every coupon carries a seal made with your shop&apos;s secret key, so a fake coupon is caught at the counter. Make a new key only if you think someone copied it. Coupons already won keep working.</p>
          <ul style={{ paddingLeft: 18, fontSize: 15 }}>
            {keys.map((k) => <li key={k.kv}>Key {k.kv}: {k.retired_at ? "old, only checks earlier coupons" : "in use"}</li>)}
          </ul>
          <button type="button" className="plate small ghost" style={{ marginBottom: 10 }} onClick={async () => {
            const r = await api(`/api/v1/shops/${s.id}/keys/rotate`, "POST", {});
            if (!r.ok) return setErr(r.d.message_en || r.d.message_hi);
            setKeys([{ kv: r.d.kv, created_at: new Date().toISOString(), retired_at: null }, ...keys.map((k) => ({ ...k, retired_at: k.retired_at ?? new Date().toISOString() }))]);
            say(`New key ${r.d.kv} is in use.`);
          }}>Make a new key</button>
        </details>

        {!s.is_demo && (
          <fieldset style={{ padding: 16, border: "2.5px dashed var(--press-red)" }}>
            <legend style={{ fontWeight: 800, color: "var(--press-red)" }}>Delete shop</legend>
            <p style={{ marginTop: 0 }}>All games, coupons, customer numbers and keys are deleted for good. This cannot be undone. To confirm, type your shop ID: <b className="f-mono">{s.slug}</b></p>
            <label className="field">Shop ID<input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></label>
            <button type="button" className="plate red" style={{ marginTop: 10 }} disabled={confirm !== s.slug} onClick={async () => {
              const r = await api(`/api/v1/shops/${s.id}`, "DELETE", { confirm });
              if (!r.ok) return setErr(r.d.message_en || r.d.message_hi);
              location.href = "/dukaan";
            }}>Delete for good</button>
          </fieldset>
        )}
        {err && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700 }}>{err}</p>}
      </section>

      <aside style={{ position: "sticky", top: 70 }}>
        <div style={{ width: 300, maxWidth: "100%", margin: "0 auto", border: "10px solid var(--ink)", borderRadius: 26, background: "#2A1A12", padding: 14, boxSizing: "border-box" }}>
          {/* the name the customer page opens with; the Hindi name shows when a customer switches to Hindi */}
          <p className="f-display truck" style={{ textAlign: "center", fontSize: 26, color: p.a, ["--sh" as string]: p.b, margin: "4px 0 10px", lineHeight: 1, overflowWrap: "anywhere" }}>{s.name}</p>
          <div style={{ aspectRatio: "5/3", border: "3px solid var(--ink)", background: p.b, position: "relative", boxShadow: "5px 6px 0 #000" }}>
            <Label palette={s.palette} initial={s.initial} seed={s.slug} title={s.initial} style={{ position: "absolute", inset: "9% 7% 9% 13%" }} />
          </div>
          <div style={{ display: "grid", placeItems: "center", marginTop: 10 }}><Keeper k={s.keeper} apron={p.b} size={120} /></div>
          <p style={{ color: "#E2CDA2", textAlign: "center", fontSize: 14, margin: "6px 0 0" }}>Your name and colours</p>
        </div>
      </aside>

      {toast && (
        <div role="status" className="rise" style={{ position: "fixed", left: 16, right: 16, bottom: 16, margin: "0 auto", maxWidth: 460, zIndex: 60, background: "var(--ink)", color: "var(--newsprint)", padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, border: "2px solid var(--haldi)" }}>
          <span style={{ flex: 1 }}>{toast.msg}</span>
          {toast.undo && <button className="plate small" onClick={() => { const u = toast.undo!; setToast(null); u(); }}>Undo</button>}
        </div>
      )}
    </main>
  );
}
