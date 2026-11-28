"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Keeper, Label } from "@/components/art";
import { PALETTES, pal } from "@/lib/art";
import { FACES, HEADS, PROPS, STACHES } from "@/lib/keeper";

export async function api(url: string, method: string, body?: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(url, { method, headers: { "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, d };
}

/** Owner navigation in plain words. The scene names (almirah, thaila, khoonte) stay inside the pages as art,
 *  but the menu says what each page is for, so nobody has to guess.
 *  Two rows: the shop name and Bahar scroll away with the page, the menu row stays at the top. On a narrow phone the
 *  menu scrolls sideways inside its own strip, the page you are on is centred in it, and a side with more links fades. */
export function OwnerNavInner({ slug, name }: { slug: string; name: string }) {
  const path = usePathname() ?? "";
  const strip = useRef<HTMLDivElement>(null);
  const links: [string, string][] = [["", "Ghar"], ["/hisaab", "Hisaab"], ["/wapas-bulao", "Purane grahak"], ["/poster", "Poster"], ["/staff", "Staff"], ["/chowkidar", "Chowkidar"], ["/settings", "Settings"]];
  const base = `/dukaan/${slug}`;
  const isOn = (h: string) => (h === "" ? path === base || path.startsWith(base + "/khel") : path.startsWith(base + h));
  const edges = () => {
    const box = strip.current;
    if (!box) return;
    box.dataset.l = box.scrollLeft > 4 ? "1" : "0";
    box.dataset.r = box.scrollLeft + box.clientWidth < box.scrollWidth - 4 ? "1" : "0";
  };
  useEffect(() => {
    const box = strip.current;
    const el = box?.querySelector<HTMLElement>("[aria-current=page]");
    if (box && el) {
      // measured against the strip itself, so the name row or any padding never shifts the sum
      const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
      box.scrollLeft += r.left - b.left - (b.width - r.width) / 2;
    }
    edges();
    addEventListener("resize", edges);
    return () => removeEventListener("resize", edges);
  }, [path]);
  return (
    <>
      <div className="owner-head noprint">
        <div className="wrap" style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", padding: "2px 16px" }}>
          <a href={base} className="f-display" style={{ color: "var(--haldi)", fontSize: 20, textDecoration: "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, lineHeight: "44px", minHeight: 44 }}>{name}</a>
          <button onClick={async () => { await api("/api/v1/auth/logout", "POST", {}); location.href = "/"; }} style={{ flex: "none", background: "none", color: "var(--newsprint)", border: "1px solid", padding: "8px 12px", minHeight: 44, cursor: "pointer" }}>Bahar</button>
        </div>
      </div>
      <nav className="owner-bar noprint" aria-label="Dukaan ka menu">
        <div className="wrap" style={{ padding: "0 8px" }}>
          <div ref={strip} className="owner-nav" onScroll={edges}>
            {links.map(([h, l]) => <a key={h} href={base + h} aria-current={isOn(h) ? "page" : undefined}>{l}</a>)}
            <a className="out" href={`/s/${slug}`}>Grahak ki nazar se</a>
          </div>
        </div>
      </nav>
    </>
  );
}

/** One plain line under every owner page title: what this page is for and what to do first, in Hinglish and English. */
export function Help({ hi, en }: { hi: React.ReactNode; en: React.ReactNode }) {
  return (
    <p className="help">
      {hi}
      <small>{en}</small>
    </p>
  );
}

export function AuthForm({ mode }: { mode: "login" | "signup" | "recover" }) {
  const [f, setF] = useState({ name: "", login: "", password: "", code: "" });
  const [err, setErr] = useState<string | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  if (codes)
    return (
      <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16 }}>
        <div className="paper" style={{ padding: 20, maxWidth: 440 }}>
          <h1 className="f-display" style={{ margin: 0, fontSize: 30 }}>Recovery chitthi</h1>
          <p>Password bhool gaye to inme se ek code kaam aayega. Har code ek hi baar chalta hai. Inhe abhi likh lo ya print karo: yeh dobara nahi dikhenge.</p>
          <ol className="f-mono" style={{ columns: 2, fontSize: 17, lineHeight: 1.8 }}>{codes.map((c) => <li key={c}>{c.slice(0, 5)}-{c.slice(5)}</li>)}</ol>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="plate ghost noprint" onClick={() => print()}>Print karo</button>
            <a className="plate red noprint" href="/dukaan/setup">Aage: dukaan banao</a>
          </div>
        </div>
      </main>
    );
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16 }}>
      <form className="paper" style={{ padding: 22, width: "min(400px, 100%)", boxSizing: "border-box", display: "grid", gap: 12 }} onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setErr(null);
        const url = mode === "login" ? "/api/v1/auth/login" : mode === "signup" ? "/api/v1/auth/signup" : "/api/v1/auth/recover";
        const r = await api(url, "POST", mode === "signup" ? { name: f.name, login: f.login, password: f.password } : mode === "login" ? { login: f.login, password: f.password } : f);
        setBusy(false);
        if (!r.ok) return setErr(r.d.message_hi + (r.d.issues ? " (" + r.d.issues.map((i: { path: string[] }) => i.path.join(".")).join(", ") + ")" : ""));
        if (mode === "signup") setCodes(r.d.codes);
        else location.href = "/dukaan";
      }}>
        <h1 className="f-display" style={{ margin: 0, fontSize: 32, color: "var(--press-red)" }}>{mode === "login" ? "Dukaan mein aao" : mode === "signup" ? "Nayi dukaan, naya khel" : "Password wapas"}</h1>
        {mode === "signup" && <label className="field">Aapka naam<input value={f.name} onChange={set("name")} required autoComplete="name" /></label>}
        <label className="field">Email ya phone<input value={f.login} onChange={set("login")} required autoComplete="username" /></label>
        {mode === "recover" && <label className="field">Recovery code<input value={f.code} onChange={set("code")} required className="f-mono" /></label>}
        <label className="field">{mode === "recover" ? "Naya password" : "Password"} {mode !== "login" && <small>(kam se kam 8 akshar)</small>}<input type="password" value={f.password} onChange={set("password")} required minLength={mode === "login" ? 1 : 8} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        {err && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700, margin: 0 }}>{err}</p>}
        <button className="plate red" disabled={busy}>{busy ? "..." : mode === "login" ? "Andar chalo" : mode === "signup" ? "Account banao" : "Password badlo"}</button>
        <p style={{ margin: 0, fontSize: 14 }}>
          {mode === "login" ? <><a className="tap" href="/signup">Naya account</a> · <a className="tap" href="/recover">Password bhool gaye?</a></> : <a className="tap" href="/login">Pehle se account hai? Login</a>} · <a className="tap" href="/demo">Bina login demo</a>
        </p>
      </form>
    </main>
  );
}

export function SetupForm() {
  const [s, setS] = useState({ name: "", name_local: "", address: "", city: "", language: "hi", palette: "haldi-press-red", initial: "", slug: "" });
  const [k, setK] = useState({ face: "round", head: "topi", stache: "handlebar", specs: false, prop: "kettle" });
  const [avail, setAvail] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slugOf = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const checkSlug = async (v: string) => { if (v.length < 3) return setAvail(null); const r = await api(`/api/v1/shops?slug=${encodeURIComponent(v)}`, "GET"); setAvail(r.d.available); };
  const p = pal(s.palette);
  return (
    <main className="wrap" style={{ padding: "24px 16px 60px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 330px), 1fr))", gap: 24 }}>
      <form style={{ display: "grid", gap: 14 }} onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr(null);
        const r = await api("/api/v1/shops", "POST", { ...s, name_local: s.name_local || undefined, initial: s.initial || s.name.slice(0, 1).toUpperCase(), keeper: k });
        setBusy(false);
        if (!r.ok) return setErr(r.d.message_hi);
        location.href = `/dukaan/${r.d.slug}`;
      }}>
        <div>
          <h1 className="f-display" style={{ margin: 0, fontSize: 34 }}>Dukaan banao</h1>
          <Help hi="Naam aur pata bharo, rang aur dukaandaar chuno. Daayein phone mein dikhta hai ki grahak ko kya dikhega. Baad mein Settings mein sab badal sakte ho." en="Fill in the name and address, pick colours and a keeper. The phone on the right shows what customers will see. You can change all of it later in Settings." />
        </div>
        <label className="field">Dukaan ka naam<input required value={s.name} onChange={(e) => { const v = e.target.value; setS({ ...s, name: v, slug: slugOf(v), initial: s.initial || v.slice(0, 1).toUpperCase() }); checkSlug(slugOf(v)); }} /></label>
        <label className="field">Hindi mein naam (zaroori nahi)<input value={s.name_local} onChange={(e) => setS({ ...s, name_local: e.target.value })} /></label>
        <label className="field">Pata<input required value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} /></label>
        <label className="field">Shehar<input required value={s.city} onChange={(e) => setS({ ...s, city: e.target.value })} /></label>
        <label className="field">Web naam: {(process.env.NEXT_PUBLIC_SITE_URL || "https://gullak-dukaan.vercel.app").replace(/^https?:\/\//, "")}/s/<input required value={s.slug} pattern="[a-z0-9-]{3,40}" onChange={(e) => { setS({ ...s, slug: e.target.value }); checkSlug(e.target.value); }} />
          {avail !== null && <small style={{ color: avail ? "var(--paan)" : "var(--press-red)", fontWeight: 700 }}>{avail ? "Khaali hai" : "Pehle se liya hua"}</small>}</label>
        <fieldset style={{ border: 0, padding: 0 }}><legend style={{ fontWeight: 600 }}>Rang</legend>
          <PaletteSwatches value={s.palette} onPick={(key) => setS({ ...s, palette: key })} />
        </fieldset>
        <fieldset style={{ border: 0, padding: 0, display: "grid", gap: 8 }}><legend style={{ fontWeight: 600 }}>Dukaandaar, 3 tap mein</legend>
          <KeeperPicker k={k} onPick={(part) => setK({ ...k, ...part })} />
          <label className="tog-row"><input type="checkbox" className="tog" checked={k.specs} onChange={(e) => setK({ ...k, specs: e.target.checked })} /> Chashma</label>
        </fieldset>
        {err && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700 }}>{err}</p>}
        <button className="plate red" disabled={busy || avail === false}>{busy ? "..." : "Dukaan kholo"}</button>
      </form>
      <aside style={{ position: "sticky", top: 70, alignSelf: "start" }}>
        <div style={{ width: 300, maxWidth: "100%", margin: "0 auto", border: "10px solid var(--ink)", borderRadius: 26, background: "#E9D9B5", padding: 14, boxSizing: "border-box" }}>
          <p className="f-display truck" style={{ textAlign: "center", fontSize: 26, color: p.a, ["--sh" as string]: p.b, margin: "4px 0 10px" }}>{s.name_local || s.name || "Aapki dukaan"}</p>
          <div style={{ aspectRatio: "5/3", border: "3px solid var(--ink)", background: p.b, position: "relative", boxShadow: "5px 6px 0 var(--ink)" }}>
            <Label palette={s.palette} initial={s.initial || "?"} seed={s.slug || "x"} title={s.initial || "?"} style={{ position: "absolute", inset: "9% 7% 9% 13%" }} />
          </div>
          <div style={{ display: "grid", placeItems: "center", marginTop: 10 }}><Keeper k={k} apron={p.b} size={120} /></div>
        </div>
      </aside>
    </main>
  );
}

type KeeperState = { face: string; head: string; stache: string; specs: boolean; prop: string };
/** The keeper's parts in plain words (Gol, Pagdi, Ketli), one row each, the chosen one pressed in. */
export function KeeperPicker({ k, onPick, withFace = false }: { k: KeeperState; onPick: (part: Partial<KeeperState>) => void; withFace?: boolean }) {
  type Part = "face" | "head" | "stache" | "prop";
  const rows: [string, readonly (readonly [string, string])[], Part][] = [...(withFace ? [["Chehra", FACES, "face"] as [string, readonly (readonly [string, string])[], Part]] : []), ["Sar", HEADS, "head"], ["Moonchh", STACHES, "stache"], ["Haath mein", PROPS, "prop"]];
  return (
    <>
      {rows.map(([l, opts, key]) => (
        <div key={key} role="group" aria-label={l} style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ width: 84, fontWeight: 600 }}>{l}</span>
          {opts.map(([o, word]) => (
            <button type="button" key={o} className={"plate small " + (k[key] === o ? "" : "ghost")} aria-pressed={k[key] === o} onClick={() => k[key] !== o && onPick({ [key]: o } as Partial<KeeperState>)}>{word}</button>
          ))}
        </div>
      ))}
    </>
  );
}

/** The eight colour pairs as painted tin chips, each with its name printed under it. */
export function PaletteSwatches({ value, onPick }: { value: string; onPick: (key: string) => void }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "12px 10px" }}>
      {Object.entries(PALETTES).map(([key, v]) => (
        <button type="button" key={key} aria-pressed={value === key} onClick={() => value !== key && onPick(key)}
          style={{ display: "grid", gap: 4, justifyItems: "stretch", background: "none", border: 0, padding: 0, cursor: "pointer", color: "inherit", font: "inherit" }}>
          <span aria-hidden="true" style={{ height: 46, border: "2.5px solid var(--ink)", background: v.a, position: "relative", boxShadow: value === key ? "0 0 0 3px var(--haldi), 3px 3px 0 var(--ink)" : "3px 3px 0 var(--ink)", transform: value === key ? "translateY(-3px)" : "none", transition: "transform .3s var(--spring-snap)" }}>
            <span style={{ position: "absolute", right: 5, bottom: 5, width: 18, height: 18, borderRadius: 9, background: v.b, border: "2px solid var(--ink)" }} />
          </span>
          <span style={{ fontSize: 12, fontWeight: value === key ? 800 : 600, lineHeight: 1.15, textAlign: "center" }}>{v.name}</span>
        </button>
      ))}
    </div>
  );
}
