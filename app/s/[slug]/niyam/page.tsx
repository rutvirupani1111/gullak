import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { admin, withShop } from "@/lib/db";
import { availablePrizes, currentCampaign, isFloor, isRunning, layoutOf } from "@/lib/server/game";
import { minuteLabel } from "@/lib/time";
import { rupees } from "@/lib/art";

export const dynamic = "force-dynamic";
// the rules page has its own title in search results and browser tabs; a visitor's 24-hour demo copy is never listed
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = /^[a-z0-9-]{3,40}$/.test(slug) ? await admin((q) => q.one("select name, city, (is_demo and sandbox_expires_at is not null) sandbox from shops where slug = $1", [slug])) : undefined;
  if (!s) return { title: "Gullak", robots: { index: false, follow: true } };
  return {
    title: `Rules and odds, ${s.name}: Gullak`,
    description: `The prizes, their real odds and the rules of the game at ${s.name}, ${s.city}.`,
    robots: s.sandbox ? { index: false, follow: false } : undefined,
  };
}
export default async function Rules({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await admin((q) => q.one("select * from shops where slug = $1", [slug]));
  if (!shop) notFound();
  const d = await withShop(shop.id, async (q) => {
    // only a game that is live and inside its dates has rules and odds to print; a jar set to 0% is not one of its prizes
    const c = await currentCampaign(q, shop.id);
    if (!isRunning(c)) return null;
    const all = await availablePrizes(q, c!);
    // in the toss game hits raise the prize ceiling, so the odds are printed for each number of hits
    const skill = c!.game === "toss" || c!.strict_skill;
    const byHits = skill ? [layoutOf(await availablePrizes(q, c!, 1)), layoutOf(await availablePrizes(q, c!, 2)), layoutOf(all)] : null;
    return { c: c!, prizes: all.filter((p) => p.weight > 0 || isFloor(p)), layout: layoutOf(all), byHits };
  });
  const fmt = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  return (
    <main style={{ minHeight: "100dvh", padding: "24px 16px", background: "var(--tin)" }}>
      <article className="paper" style={{ maxWidth: 680, margin: "0 auto", padding: "22px 20px", transform: "rotate(-.4deg)" }}>
        <p className="f-chalk" style={{ margin: 0 }}>Suchna / Official rules</p>
        <h1 className="f-display" style={{ fontSize: 34, margin: "4px 0 6px", color: "var(--press-red)", overflowWrap: "anywhere" }}>{shop.name}</h1>
        <p style={{ margin: 0 }}>Aayojak / Organiser: {shop.name}, {shop.address}, {shop.city}</p>
        {shop.is_demo && <p style={{ fontWeight: 800 }}>Demo dukaan: yeh asli dukaan nahi hai.</p>}
        {!d ? <p>Abhi koi khel nahi chal raha. / No game is running right now.</p> : (
          <>
            <h2 className="f-serif" style={{ fontSize: 22 }}>{d.c.title_hi} / {d.c.title_en}</h2>
            <ul style={{ lineHeight: 1.6, paddingLeft: 18 }}>
              <li>Taareekh / Dates: {fmt(d.c.starts_at)} se {fmt(d.c.ends_at)} tak</li>
              <li>Samay / Hours: {d.c.open_minute === 0 && d.c.close_minute >= 1440 ? "poore din, raat 12 se raat 12 tak / all day" : `${minuteLabel(d.c.open_minute)} se ${d.c.close_minute < d.c.open_minute ? "agle din " : ""}${minuteLabel(d.c.close_minute % 1440)} tak${d.c.close_minute < d.c.open_minute ? " / overnight" : ""}`} (Asia/Kolkata)</li>
              <li><b>Khelne ke liye kuch kharidna zaroori nahi.</b> No purchase is necessary to play.</li>
              <li>{d.c.play_period === "campaign" ? "Ek phone, poore khel mein ek baar / One play per phone for the whole game." : `Ek phone, ek khel har ${d.c.play_period === "week" ? "hafte" : "din"} / One play per phone per ${d.c.play_period === "week" ? "week" : "day"}.`}</li>
              {d.c.live_qr_required && <li>Counter ke phone ka QR scan karna zaroori hai / The live QR on the counter phone is required.</li>}
              {d.c.geofence_m ? <li>Sirf dukaan ke {d.c.geofence_m} m ke andar khel sakte hain. Khelo dabane par phone jagah poochhta hai; jagah sirf jaanch ke liye hai, save nahi hoti. / Play works only within {d.c.geofence_m} m of the shop. Your location is checked once and never stored.</li> : null}
              <li>Nateeja server tay karta hai aur dukaan ki chaabi se seal karta hai. The server draws every result and signs it with the shop key.</li>
              <li>Rozana inaam budget / Daily give-away budget: {d.c.daily_budget_paise > 0 ? `${rupees(d.c.daily_budget_paise)}. Budget poora hone par us din sirf hamesha milne wala inaam milta hai. / Once it is used up, only the prize that never runs out is given that day.` : "koi hadd nahi / no limit"}</li>
            </ul>
            <h3 className="f-serif">Inaam aur asli odds / Prizes and live odds</h3>
            {/* one stacked row per prize: reads the same on a 360 px phone as on a desktop, no columns to run together */}
            <ul style={{ listStyle: "none", padding: 0, margin: 0, borderTop: "2px solid var(--ink)", fontSize: 15 }}>
              {d.prizes.map((p) => (
                <li key={p.id} style={{ padding: "8px 2px", borderBottom: "1px dashed var(--ink)" }}>
                  <b style={{ display: "block", overflowWrap: "anywhere" }}>{p.label_hi} / {p.label_en}</b>
                  <span>
                    Odds <b className="f-mono">{d.layout.find((l) => l.prizeId === p.id)?.pct ?? 0}%</b>
                    {" • "}{p.remaining === null ? "no stock limit" : `${p.remaining} of ${p.total_stock} left`}
                    {p.daily_cap ? ` • max ${p.daily_cap} a day` : ""}
                    {p.min_bill_paise ? ` • min bill ${rupees(p.min_bill_paise)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
            {d.byHits && (
              <>
                <p style={{ marginBottom: 4 }}><b>Gullak toss mein nishaane se odds badalte hain. / In the toss game, hits change the odds:</b></p>
                <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.5 }}>
                  {(["0 nishaana / 0 hits", "1 ya 2 nishaane / 1 or 2 hits", "3 nishaane / 3 hits"] as const).map((label, i) => (
                    <li key={label} style={{ overflowWrap: "anywhere" }}>
                      {label}: {d.byHits![i].map((l) => `${d.prizes.find((p) => p.id === l.prizeId)?.label_en ?? ""} ${l.pct}%`).join(", ")}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p>Jab koi inaam khatam ho jaata hai, baaki inaamon ke odds unke wazan ke hisaab se barabar badh jaate hain. When a prize runs out, the remaining odds are recomputed in proportion to the other prizes' weights.</p>
            <p>Coupon {d.prizes[0]?.expiry_days ?? 7} din tak chalta hai aur counter par ek hi baar diya jaata hai. A coupon is valid for {d.prizes[0]?.expiry_days ?? 7} days and can be used once at the counter.</p>
          </>
        )}
        <h3 className="f-serif">Data</h3>
        <p>Hum aapka naam ya number nahi maangte. Phone number sirf tab, jab aap khud gullak mein WhatsApp reminder chunein. Gullak kholkar &quot;Mera data hatao&quot; se kabhi bhi hata sakte hain. IP address kabhi seedha save nahi hota.</p>
        <p>We do not ask for your name or number. A phone number is kept only if you choose WhatsApp reminders in your gullak, and &quot;Delete my data&quot; there removes it any time. IP addresses are never stored as they are.</p>
        <p><a href={`/s/${slug}`} className="plate small">Back to the shop / Wapas dukaan par</a></p>
      </article>
    </main>
  );
}
