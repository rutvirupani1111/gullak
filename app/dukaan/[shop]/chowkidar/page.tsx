import { ownerShop } from "@/lib/session";
import { withShop } from "@/lib/db";
import { formatCode } from "@/lib/code";
const REASON: Record<string, string> = { already_played: "Tried to play a second time", subnet_velocity: "Too many plays from one network", pow_invalid: "Fake request", nonce_reused: "Old request sent again", live_qr_missing: "Played without the Live QR", staff_pin_lock: "Wrong PIN 5 times", staff_pin_backoff: "Wrong PIN 5 times from one phone", staff_pin_shop_limit: "Many wrong PINs from new phones, held back for a while", geofence: "Too far from the shop", redeem_rate_unusual: "Staff gave more prizes than usual" };
export default async function Page({ params }: { params: Promise<{ shop: string }> }) {
  const s = await ownerShop((await params).shop);
  const d = await withShop(s.id, async (q) => ({
    abuse: await q.query("select reason, created_at from abuse_log where shop_id = $1 order by created_at desc limit 60", [s.id]),
    red: await q.query("select r.created_at, r.staff_name, r.undone_at, co.code, p.label_hi from redemptions r join coupons co on co.id = r.coupon_id join prizes p on p.id = co.prize_id where r.shop_id = $1 order by r.created_at desc limit 40", [s.id]),
  }));
  const f = (t: string) => new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return (
    <main className="wrap" style={{ padding: "20px 16px 60px" }}>
      <h1 className="f-display" style={{ fontSize: 34, margin: "0 0 4px" }}>Activity</h1>
      <p className="help" style={{ marginBottom: 12 }}>Plays that were blocked, and every prize given at the counter with who gave it and when. Nothing to do here: it is for checking.</p>
      <p className="paper" style={{ padding: 12, maxWidth: 640 }}>Someone using a private browser window or a second phone can sometimes play twice. For big prizes, require the Live QR on the game page.</p>
      {/* the demo's past days exist only as Stats numbers, so this page would otherwise contradict them */}
      {s.is_demo && <p className="kraftp" style={{ padding: 12, maxWidth: 640 }}>Demo: the past days on the Stats page are sample numbers. What you do in this demo, like giving a prize at the counter, shows here.</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20, marginTop: 16 }}>
        <section className="paper" style={{ padding: 0 }}>
          <h2 className="f-serif" style={{ margin: 0, padding: "10px 14px", borderBottom: "2px solid var(--press-red)" }}>Blocked plays</h2>
          {/* the rules start right under the heading, one per 32px line, just below the baseline */}
          <div className="ledger" style={{ padding: "0 14px 8px" }}>
            {d.abuse.length === 0 && <p>Nothing blocked yet. If someone tries to play twice, it shows here.</p>}
            {d.abuse.map((a, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span>{REASON[a.reason] ?? a.reason}</span><span className="f-mono" style={{ fontSize: 13 }}>{f(a.created_at)}</span></div>)}
          </div>
        </section>
        <section className="paper" style={{ padding: 0 }}>
          <h2 className="f-serif" style={{ margin: 0, padding: "10px 14px", borderBottom: "2px solid var(--press-red)" }}>Prizes given</h2>
          <div className="ledger" style={{ padding: "0 14px 8px" }}>
            {d.red.length === 0 && <p>No prizes given yet. The first coupon marked as given at the counter shows here.</p>}
            {d.red.map((r, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", textDecoration: r.undone_at ? "line-through" : undefined }}><span className="f-mono">{formatCode(r.code)}</span><span>{r.label_hi}</span><span>{r.staff_name}{r.undone_at ? " (undone)" : ""}</span><span className="f-mono" style={{ fontSize: 13 }}>{f(r.created_at)}</span></div>)}
          </div>
        </section>
      </div>
    </main>
  );
}
