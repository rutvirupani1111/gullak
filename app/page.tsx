import type { Metadata } from "next";
import { admin, withShop } from "@/lib/db";
import { availablePrizes, currentCampaign, isRunning, layoutOf } from "@/lib/server/game";
import { pal } from "@/lib/art";
import { Amt, Bulbs, GullakArt } from "@/components/art";
import { Kites, Sky } from "@/components/lane/Sky";
import { Stall, type StallKind } from "@/components/lane/Stall";

// the first page a stranger opens is served from the CDN and redrawn at most once a minute, so a slow phone never
// waits for a cold server or a database round trip; the demo's odds on it are at most a minute old
export const revalidate = 60;
export const metadata: Metadata = {
  title: "Gullak: scan-and-win coupons for small shops",
  description: "Customers scan your QR, play a 10-second game and show the coupon at the counter. Free to try, no app needed.",
};

const DEMO = "sharma-ji-ki-tapri";

async function demoTray() {
  try {
    const shop = await admin((q) => q.one("select id, slug, palette, initial, name from shops where slug = $1", [DEMO]));
    if (!shop) return null;
    const prizes = await withShop(shop.id, async (q) => {
      // the tray prints today's odds only for a game someone can play right now
      const c = await currentCampaign(q, shop.id);
      if (!isRunning(c)) return [];
      const list = await availablePrizes(q, c!);
      const layout = layoutOf(list);
      return list
        // this page is in English, so the tray shows each prize's English name
        .map((p) => ({ label: ((p.label_en as string) || (p.label_hi as string)), pct: layout.find((l) => l.prizeId === p.id)?.pct ?? 0, remaining: p.remaining as number | null }))
        .filter((p) => p.pct > 0)
        .sort((a, b) => a.pct - b.pct);
    });
    return { shop, prizes };
  } catch {
    return null;
  }
}

type Step = { kind: StallKind; name: string; palette: string; keeper: { face: string; head: string; stache: string; specs: boolean; prop: string }; no: string; who: string; title: string; body: string };
// what each part of the app is for, said plainly; the stalls are decoration only
const STEPS: Step[] = [
  { kind: "tapri", name: "Sharma Tapri", palette: "haldi-press-red", keeper: { face: "round", head: "topi", stache: "handlebar", specs: false, prop: "kettle" }, no: "1", who: "For customers", title: "Scan the QR and play",
    body: "The QR on the shop's poster opens today's prizes with their real odds. One 10-second game per visit. No app, no sign-up, no phone number." },
  { kind: "momo", name: "Tenzin Momos", palette: "mor-haldi", keeper: { face: "long", head: "cap", stache: "thin", specs: false, prop: "steamer" }, no: "2", who: "Coupon on the phone", title: "A win is saved on the phone",
    body: "The coupon stays in the customer's gullak, a wallet in the browser. It still opens with no network, and it says how many days it has left." },
  { kind: "kirana", name: "Gupta Kirana", palette: "paan-kesar", keeper: { face: "square", head: "none", stache: "thin", specs: true, prop: "ledger" }, no: "3", who: "At the counter", title: "Staff mark it as given",
    body: "Staff log in with a 4 or 6-digit PIN, type the coupon's code or scan its QR, check the seal and tap Mark as given. A mistake can be undone for 10 seconds." },
  { kind: "salon", name: "Rani Salon", palette: "rani-haldi", keeper: { face: "round", head: "bun", stache: "none", specs: false, prop: "scissors" }, no: "4", who: "For the owner", title: "Set prizes, see the numbers",
    body: "Choose prizes, stock and real odds, see each day's scans, plays and prizes given, print the QR poster, and invite regulars back on WhatsApp. All from your phone." },
];

export default async function Lane() {
  const tray = await demoTray();
  const demoPal = pal(tray?.shop.palette ?? "haldi-press-red");
  return (
    <main className="lane">
      <header className="lane-hero">
        <div className="lane-sky"><Sky /></div>
        {/* kites fly in the open sky to the right, never behind the words */}
        <div className="lane-kites" aria-hidden="true"><Kites /></div>
        <div className="lane-bulbs"><Bulbs lit n={14} stagger={70} delay={300} /></div>
        <div className="wrap lane-title">
          <p className="f-serif lane-strip small">गुल्लक</p>
          <h1 className="f-display truck" style={{ fontSize: "clamp(64px, 19vw, 132px)", lineHeight: 0.92, margin: "0 0 6px", color: "#F5E9CF", ["--sh" as string]: "#D7261E" }}>Gullak</h1>
          {/* the words sit on pasted paper, never on the busy rooftops */}
          <div className="handbill">
            <p className="f-serif" style={{ margin: 0, fontSize: "clamp(24px, 6vw, 32px)", fontWeight: 700, lineHeight: 1.15 }}>Scan-and-win coupons for small shops</p>
            <p style={{ margin: "8px 0 0", fontSize: 18, lineHeight: 1.4 }}>Customers scan your QR, play a 10-second game and show the coupon at the counter.</p>
            <div className="lane-actions" style={{ marginTop: 14 }}>
              <a className="plate red" href="/demo" style={{ fontSize: 18 }}>Try the demo shop</a>
              <a className="plate ghost" href="/signup">Create your shop</a>
            </div>
            <p style={{ margin: "10px 0 0", fontSize: 15 }}>The demo is your own pretend shop for 24 hours. No sign-up.</p>
            <p style={{ margin: "4px 0 0", fontSize: 15 }}>Have an account? <a className="tap" href="/login" style={{ fontWeight: 700 }}>Log in</a></p>
          </div>
        </div>
        <div className="lane-parapet">
          <GullakArt size={92} className="parapet-gullak" />
          <span className="parapet-coin" aria-hidden="true" />
        </div>
      </header>

      {/* how it works, one shopfront per step */}
      <div className="lane-road">
        {STEPS.map((s, i) => {
          const p = pal(s.palette);
          return (
            <section key={s.kind} className={"lane-step " + (i % 2 ? "flip" : "")} aria-labelledby={`step-${s.kind}`}>
              <div className="wrap lane-grid">
                <div className="lane-stall" aria-hidden="true"><Stall kind={s.kind} name={s.name} a={p.a} b={p.b} keeper={s.keeper} pattern={i * 2 + 1} /></div>
                <div className="lane-copy">
                  <p className="lane-no"><span className="f-serif">{s.no}</span> {s.who}</p>
                  <h2 id={`step-${s.kind}`} className="f-display" style={{ fontSize: "clamp(32px, 8vw, 48px)", lineHeight: 1.05, margin: "4px 0 10px", color: p.b === "#F5E9CF" ? "var(--ink)" : p.b }}>{s.title}</h2>
                  <p style={{ margin: 0, fontSize: 17, lineHeight: 1.5 }}>{s.body}</p>
                  {i === 0 && (
                    <div className="chalkboard" style={{ marginTop: 18, maxWidth: 420, padding: "12px 14px" }}>
                      <p className="f-chalk" style={{ margin: "0 0 6px", fontSize: 21, borderBottom: "1px dashed rgba(237,230,211,.5)" }}>Today at {tray?.shop.name ?? "Sharma Ji Ki Tapri"} (demo)</p>
                      {tray && tray.prizes.length > 0 ? (
                        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 4 }}>
                          {tray.prizes.map((pz, k) => (
                            <li key={k} className="f-chalk" style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 18 }}>
                              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><Amt text={pz.label} /></span>
                              <span style={{ flex: "none", color: "#F4B400" }}>{pz.pct}%</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p style={{ margin: 0 }}>The demo game is being set up. Try again in a minute.</p>
                      )}
                      <a className="plate small" href={`/s/${DEMO}`} style={{ marginTop: 12, "--pb": demoPal.a } as React.CSSProperties}>Play the demo game</a>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })}
        <section className="lane-step" aria-labelledby="start-h" style={{ borderBottom: 0 }}>
          <div className="wrap" style={{ textAlign: "center" }}>
            <h2 id="start-h" className="f-display" style={{ fontSize: "clamp(32px, 8vw, 48px)", lineHeight: 1.05, margin: "0 0 14px", color: "#F5E9CF" }}>See it work in 2 minutes</h2>
            <div className="lane-actions" style={{ justifyContent: "center" }}>
              <a className="plate red" href="/demo" style={{ fontSize: 18 }}>Try the demo shop</a>
              <a className="plate ghost" href="/signup">Create your shop</a>
              <a className="plate ghost" href="/login">Log in</a>
            </div>
          </div>
        </section>
      </div>

      <footer className="lane-foot">
        <div className="wrap">
          <div className="ticket-strip">
            <span>No app to download</span>
            <span>No phone number needed</span>
            <span>No purchase needed to play</span>
            <span>Real odds, shown up front</span>
          </div>
          <p style={{ fontSize: 14, margin: "14px 0 0", color: "#E2CDA2" }}>Gullak is a demo product. Sharma Ji Ki Tapri is not a real shop. This is not legal advice.</p>
        </div>
      </footer>
    </main>
  );
}
