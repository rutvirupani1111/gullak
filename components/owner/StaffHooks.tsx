"use client";
// O7: wooden key hooks, one brass key tag per staff member. PINs are set here and never shown again.
import { useState } from "react";
import { api, Help } from "./Small";

type St = { id: string; name: string; active: boolean; locked_until: string | null; today: number };

export default function StaffHooks({ shopId, slug, initial }: { shopId: string; slug: string; initial: St[] }) {
  const [staff, setStaff] = useState(initial);
  const [f, setF] = useState({ name: "", pin: "" });
  // 6 digits is much harder to guess; 4-digit PINs keep working
  const [len, setLen] = useState(4);
  const [newLen, setNewLen] = useState(4);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [pinFor, setPinFor] = useState<string | null>(null);
  const [newPin, setNewPin] = useState("");
  const [busy, setBusy] = useState(false);

  function flash(text: string, undo?: () => void) {
    setToast({ text, undo });
    setTimeout(() => setToast((t) => (t?.text === text ? null : t)), 6000);
  }
  async function toggle(s: St) {
    const next = !s.active;
    setStaff((x) => x.map((y) => (y.id === s.id ? { ...y, active: next } : y)));
    const r = await api(`/api/v1/staff/${s.id}`, "PATCH", { active: next });
    if (!r.ok) {
      setStaff((x) => x.map((y) => (y.id === s.id ? s : y)));
      return flash(r.d.message_en || r.d.message_hi);
    }
    flash(next ? `${s.name} can use the counter again.` : `${s.name} removed from the counter.`, async () => {
      setStaff((x) => x.map((y) => (y.id === s.id ? { ...y, active: s.active } : y)));
      await api(`/api/v1/staff/${s.id}`, "PATCH", { active: s.active });
    });
  }

  return (
    <main className="wrap" style={{ padding: "18px 16px 100px" }}>
      <h1 className="f-display" style={{ fontSize: "clamp(30px, 7vw, 44px)", margin: 0 }}>Staff</h1>
      <Help en={<>Each staff member gets a name and a 4 or 6-digit PIN. A 6-digit PIN is much harder to guess. On the shop phone they open the <a className="tap" href="/counter" onClick={() => { try { localStorage.setItem("gk.counter.slug", slug); } catch {} }}>Counter screen</a> and enter the shop ID <b className="f-mono">{slug}</b> and their PIN.</>} />

      {/* the board of hooks */}
      <div style={{ marginTop: 20, background: "repeating-linear-gradient(90deg,#8A5A32 0 46px,#7A4A26 46px 48px)", border: "3px solid var(--ink)", boxShadow: "6px 7px 0 var(--ink)", padding: "26px 14px 22px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "26px 14px" }}>
        {staff.length === 0 && (
          <p style={{ gridColumn: "1 / -1", color: "var(--newsprint)", margin: 0, fontWeight: 600 }}>No staff yet. Add a name and PIN below to let someone use the counter.</p>
        )}
        {staff.map((s, i) => {
          const locked = s.locked_until && new Date(s.locked_until) > new Date();
          return (
            <div key={s.id} style={{ display: "grid", justifyItems: "center", animation: `rise .4s var(--spring-soft) ${i * 50}ms both` }}>
              <svg viewBox="0 0 40 30" width="40" height="30" aria-hidden="true"><circle cx="20" cy="8" r="6" fill="#C8962E" stroke="#1C1210" strokeWidth="2" /><path d="M20 12 v14" stroke="#1C1210" strokeWidth="3" /></svg>
              <div style={{ opacity: s.active ? 1 : 0.4, transform: s.active ? "rotate(-3deg)" : "rotate(8deg) translateY(10px)", transition: "transform .45s var(--spring-soft), opacity .3s", transformOrigin: "50% 0" }}>
                <svg viewBox="0 0 120 92" width="132" height="100" aria-hidden="true">
                  <path d="M60 2 l14 14 h40 v70 h-108 v-70 h40z" fill="#E0B04A" stroke="#1C1210" strokeWidth="3" />
                  <circle cx="60" cy="14" r="5" fill="#8A5A32" stroke="#1C1210" strokeWidth="2" />
                  <path d="M16 30 h88" stroke="#1C1210" strokeWidth="1.5" strokeDasharray="3 3" />
                </svg>
              </div>
              {/* the name and count are real text under the tag, so a long name wraps instead of being cut */}
              <b className="wrap-any" style={{ color: "var(--newsprint)", textAlign: "center", fontSize: 17, marginTop: 4, maxWidth: "100%" }}>{s.name}</b>
              <span style={{ color: "var(--newsprint)", fontSize: 14 }}>{s.active ? `${s.today} given today` : "Removed"}</span>
              {locked && <span style={{ background: "var(--press-red)", color: "#fff", fontSize: 13, fontWeight: 800, padding: "2px 6px" }}>Locked for 15 min</span>}
              <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", justifyContent: "center" }}>
                <button className="plate small" onClick={() => { setPinFor(s.id); setNewPin(""); setNewLen(4); }}>Change PIN</button>
                <button className="plate small ghost" onClick={() => toggle(s)}>{s.active ? "Remove" : "Add back"}</button>
              </div>
              {pinFor === s.id && (
                <form style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", justifyContent: "center" }} onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await api(`/api/v1/staff/${s.id}`, "PATCH", { pin: newPin });
                  if (!r.ok) return flash(r.d.message_en || r.d.message_hi);
                  setPinFor(null);
                  setStaff((x) => x.map((y) => (y.id === s.id ? { ...y, locked_until: null } : y)));
                  flash(`New PIN set for ${s.name}. They are logged out of the counter.`);
                }}>
                  <select aria-label="PIN length" value={newLen} onChange={(e) => { setNewLen(Number(e.target.value)); setNewPin((p) => p.slice(0, Number(e.target.value))); }} style={{ minHeight: 44, border: "2px solid var(--ink)", background: "#FBF4E2" }}><option value={4}>4 digits</option><option value={6}>6 digits</option></select>
                  <input aria-label={`New ${newLen}-digit PIN`} inputMode="numeric" maxLength={newLen} pattern={`[0-9]{${newLen}}`} required value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))} className="f-mono" style={{ width: newLen === 6 ? 100 : 74, minHeight: 44, fontSize: 20, textAlign: "center", border: "2px solid var(--ink)", background: "#FBF4E2" }} />
                  <button className="plate small paan">Save</button>
                </form>
              )}
            </div>
          );
        })}
      </div>

      <form className="paper" style={{ padding: 16, marginTop: 26, display: "grid", gap: 12, maxWidth: 460 }} onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setErr(null);
        const r = await api(`/api/v1/shops/${shopId}/staff`, "POST", f);
        setBusy(false);
        if (!r.ok) return setErr(r.d.message_en || r.d.message_hi);
        setStaff([...staff, { ...r.d, locked_until: null, today: 0 }]);
        setF({ name: "", pin: "" });
        flash(`${r.d.name} can now use the counter.`);
      }}>
        <h2 className="f-serif" style={{ margin: 0 }}>Add staff</h2>
        <label className="field">Name<input required maxLength={30} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ramesh" /></label>
        <label className="field">PIN length<select value={len} onChange={(e) => { const n = Number(e.target.value); setLen(n); setF((x) => ({ ...x, pin: x.pin.slice(0, n) })); }}><option value={4}>4 digits</option><option value={6}>6 digits, harder to guess</option></select></label>
        <label className="field">{len}-digit PIN<input required inputMode="numeric" pattern={`[0-9]{${len}}`} maxLength={len} value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, "") })} className="f-mono" /></label>
        {err && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700, margin: 0 }}>{err}</p>}
        <button className="plate red" disabled={busy}>{busy ? "..." : "Add staff"}</button>
      </form>

      {toast && (
        <div role="status" style={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 60, maxWidth: 520, margin: "0 auto", background: "var(--ink)", color: "var(--newsprint)", border: "2px solid var(--haldi)", padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, animation: "rise .35s var(--spring-soft) both" }}>
          <span style={{ flex: 1 }}>{toast.text}</span>
          {toast.undo && <button className="plate small" onClick={() => { toast.undo!(); setToast(null); }}>Undo</button>}
        </div>
      )}
    </main>
  );
}
