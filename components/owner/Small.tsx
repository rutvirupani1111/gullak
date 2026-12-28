"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Keeper, Label } from "@/components/art";
import { PALETTES, pal } from "@/lib/art";
import { FACES, HEADS, PROPS, STACHES } from "@/lib/keeper";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api(url: string, method: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ ok: boolean; status: number; d: any }> {
  try {
    const r = await fetch(url, { method, headers: { "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, d };
  } catch {
    // no network: the caller shows its own "Not saved" and puts the screen back, as for any failed save
    return { ok: false, status: 0, d: { message_en: "No network. Not saved. Try again." } };
  }
}

/** Owner navigation in plain words: each item says what the page is for, so nobody has to guess.
 *  Two rows: the shop name and Log out scroll away with the page, the menu row stays at the top on a wide screen.
 *  On a phone the menu wraps onto two rows, so no item is ever cut off or hidden off the edge. */
export function OwnerNavInner({ slug, name }: { slug: string; name: string }) {
  const path = usePathname() ?? "";
  const strip = useRef<HTMLDivElement>(null);
  const links: [string, string][] = [["", "Home"], ["/hisaab", "Stats"], ["/wapas-bulao", "Regulars"], ["/poster", "Poster"], ["/staff", "Staff"], ["/chowkidar", "Activity"], ["/settings", "Settings"]];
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
          <button onClick={async () => { await api("/api/v1/auth/logout", "POST", {}); location.href = "/"; }} style={{ flex: "none", background: "none", color: "var(--newsprint)", border: "1px solid", padding: "8px 12px", minHeight: 44, cursor: "pointer" }}>Log out</button>
        </div>
      </div>
      <nav className="owner-bar noprint" aria-label="Shop menu">
        <div className="wrap" style={{ padding: "0 8px" }}>
          <div ref={strip} className="owner-nav" onScroll={edges}>
            {links.map(([h, l]) => <a key={h} href={base + h} aria-current={isOn(h) ? "page" : undefined}>{l}</a>)}
            <a className="out" href={`/s/${slug}`}>Customer view</a>
          </div>
        </div>
      </nav>
    </>
  );
}

/** One plain line under every owner page title: what this page is for and what to do first.
 *  It is said once, in plain English; the older Hinglish twin (hi) is no longer printed, so no page repeats itself. */
export function Help({ en }: { hi?: React.ReactNode; en: React.ReactNode }) {
  return <p className="help">{en}</p>;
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
          <h1 className="f-display" style={{ margin: 0, fontSize: 30 }}>Recovery codes</h1>
          <p>If you forget your password, one of these codes gets you back in. Each code works once. Write them down or print them now: they are not shown again.</p>
          <ol className="f-mono" style={{ columns: 2, fontSize: 17, lineHeight: 1.8 }}>{codes.map((c) => <li key={c}>{c.slice(0, 5)}-{c.slice(5)}</li>)}</ol>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="plate ghost noprint" onClick={() => print()}>Print</button>
            <a className="plate red noprint" href="/dukaan/setup">Next: set up your shop</a>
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
        // a field the server could not accept is named the way the form names it, never by its code name
        const FIELD: Record<string, string> = { name: "your name", login: "email or phone", password: "password", code: "recovery code" };
        if (!r.ok) return setErr((r.d.message_en || r.d.message_hi || "Something went wrong. Try again.") + (r.d.issues ? " Check: " + [...new Set(r.d.issues.map((i: { path: string[] }) => FIELD[i.path[0]] ?? i.path.join(".")))].join(", ") + "." : ""));
        if (mode === "signup") setCodes(r.d.codes);
        else location.href = "/dukaan";
      }}>
        {/* the app's name, so a person who lands here from a link knows where they are and can go back */}
        <a href="/" className="f-display" style={{ justifySelf: "start", fontSize: 24, lineHeight: 1, textDecoration: "none", color: "var(--ink)", padding: "10px 0", margin: "-10px 0 -8px" }}>Gullak</a>
        <h1 className="f-display" style={{ margin: 0, fontSize: 32, color: "var(--press-red)" }}>{mode === "login" ? "Log in" : mode === "signup" ? "Create your account" : "Reset your password"}</h1>
        {mode === "signup" && <p style={{ margin: 0 }}>For shop owners. Customers do not need an account.</p>}
        {mode === "login" && <p style={{ margin: 0 }}>For shop owners. Counter staff log in on the <a className="tap" href="/counter">counter screen</a> with their PIN.</p>}
        {mode === "signup" && <label className="field">Your name<input value={f.name} onChange={set("name")} required autoComplete="name" /></label>}
        <label className="field">Email or phone<input value={f.login} onChange={set("login")} required autoComplete="username" /></label>
        {mode === "recover" && <label className="field">Recovery code<input value={f.code} onChange={set("code")} required className="f-mono" /></label>}
        <label className="field">{mode === "recover" ? "New password" : "Password"} {mode !== "login" && <span style={{ fontSize: 14, fontWeight: 500 }}>(at least 8 characters)</span>}<input type="password" value={f.password} onChange={set("password")} required minLength={mode === "login" ? 1 : 8} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        {err && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700, margin: 0 }}>{err}</p>}
        <button className="plate red" disabled={busy}>{busy ? "..." : mode === "login" ? "Log in" : mode === "signup" ? "Create account" : "Change password"}</button>
        {/* a row of plain links that wraps cleanly on a phone, with no separator left hanging at the end of a line */}
        <p style={{ margin: 0, fontSize: 15, display: "flex", flexWrap: "wrap", gap: "0 18px" }}>
          {mode === "login" ? <><a className="tap" href="/signup">Create an account</a><a className="tap" href="/recover">Forgot password?</a></> : <a className="tap" href="/login">Have an account? Log in</a>}<a className="tap" href="/demo">Try the demo</a>
        </p>
      </form>
    </main>
  );
}

export function SetupForm() {
  // a new shop's customer page opens in Hinglish, the language it really shows; English can be picked later in Settings
  const [s, setS] = useState({ name: "", name_local: "", address: "", city: "", language: "hinglish", palette: "haldi-press-red", initial: "", slug: "" });
  const [k, setK] = useState({ face: "round", head: "topi", stache: "handlebar", specs: false, prop: "kettle" });
  const [avail, setAvail] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slugOf = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  // the initial on the preview is the first letter of the name as it stands now, the same one the server stores,
  // so correcting the first letter of the name corrects the preview too
  const initialOf = (n: string) => {
    const v = n.trim();
    if (!v) return "";
    const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("en", { granularity: "grapheme" }).segment(v)[Symbol.iterator]().next().value?.segment : undefined;
    return (seg ?? Array.from(v)[0] ?? "").toUpperCase();
  };
  const checkSlug = async (v: string) => { if (v.length < 3) return setAvail(null); const r = await api(`/api/v1/shops?slug=${encodeURIComponent(v)}`, "GET"); setAvail(r.d.available); };
  const p = pal(s.palette);
  return (
    <main className="wrap" style={{ padding: "24px 16px 60px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 330px), 1fr))", gap: 24 }}>
      <form style={{ display: "grid", gap: 14 }} onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr(null);
        const r = await api("/api/v1/shops", "POST", { ...s, name_local: s.name_local || undefined, initial: initialOf(s.name), keeper: k });
        setBusy(false);
        if (!r.ok) return setErr(r.d.message_en || r.d.message_hi);
        location.href = `/dukaan/${r.d.slug}`;
      }}>
        <div>
          <h1 className="f-display" style={{ margin: 0, fontSize: 34 }}>Set up your shop</h1>
          <Help en="Fill in the name and address and pick a colour. The preview shows your name in the colours you pick. You can change all of it later in Settings." />
        </div>
        <label className="field">Shop name<input required value={s.name} onChange={(e) => { const v = e.target.value; setS({ ...s, name: v, slug: slugOf(v), initial: initialOf(v) }); checkSlug(slugOf(v)); }} /></label>
        <label className="field">Name in Hindi (optional)<input value={s.name_local} onChange={(e) => setS({ ...s, name_local: e.target.value })} /></label>
        <label className="field">Address<input required value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} /></label>
        <label className="field">City<input required value={s.city} onChange={(e) => setS({ ...s, city: e.target.value })} /></label>
        <label className="field">Shop ID (your link: {(process.env.NEXT_PUBLIC_SITE_URL || "https://gullak-dukaan.vercel.app").replace(/^https?:\/\//, "")}/s/{s.slug || "..."})<input required value={s.slug} pattern="[a-z0-9-]{3,40}" title="3 to 40 small letters, numbers or dashes" onChange={(e) => { setS({ ...s, slug: e.target.value }); checkSlug(e.target.value); }} />
          {avail !== null && <small style={{ color: avail ? "var(--paan)" : "var(--press-red)", fontWeight: 700 }}>{avail ? "Available" : "Already taken"}</small>}</label>
        <fieldset style={{ border: 0, padding: 0 }}><legend style={{ fontWeight: 600 }}>Colour</legend>
          <PaletteSwatches value={s.palette} onPick={(key) => setS({ ...s, palette: key })} />
        </fieldset>
        {/* the shopkeeper drawing is decoration: it is folded away so the form asks only for what a shop needs */}
        <details>
          <summary style={{ fontWeight: 600, cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center" }}>Change the shopkeeper picture (optional)</summary>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            <KeeperPicker k={k} onPick={(part) => setK({ ...k, ...part })} />
            <label className="tog-row"><input type="checkbox" className="tog" checked={k.specs} onChange={(e) => setK({ ...k, specs: e.target.checked })} /> Glasses</label>
          </div>
        </details>
        {err && <p role="alert" style={{ color: "var(--press-red)", fontWeight: 700 }}>{err}</p>}
        <button className="plate red" disabled={busy || avail === false}>{busy ? "..." : "Create shop"}</button>
      </form>
      <aside style={{ position: "sticky", top: 70, alignSelf: "start" }}>
        <div style={{ width: 300, maxWidth: "100%", margin: "0 auto", border: "10px solid var(--ink)", borderRadius: 26, background: "#E9D9B5", padding: 14, boxSizing: "border-box" }}>
          {/* the name the customer page opens with; the Hindi name shows when a customer switches to Hindi */}
          <p className="f-display truck" style={{ textAlign: "center", fontSize: 26, color: p.a, ["--sh" as string]: p.b, margin: "4px 0 10px", overflowWrap: "anywhere" }}>{s.name || "Your shop"}</p>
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
/** The keeper's parts in plain words (Round, Turban, Kettle), one row each, the chosen one pressed in. */
export function KeeperPicker({ k, onPick, withFace = false }: { k: KeeperState; onPick: (part: Partial<KeeperState>) => void; withFace?: boolean }) {
  type Part = "face" | "head" | "stache" | "prop";
  const rows: [string, readonly (readonly [string, string])[], Part][] = [...(withFace ? [["Face", FACES, "face"] as [string, readonly (readonly [string, string])[], Part]] : []), ["Head", HEADS, "head"], ["Moustache", STACHES, "stache"], ["Holding", PROPS, "prop"]];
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
          <span style={{ fontSize: 13, fontWeight: value === key ? 800 : 600, lineHeight: 1.15, textAlign: "center" }}>{v.name}</span>
        </button>
      ))}
    </div>
  );
}
