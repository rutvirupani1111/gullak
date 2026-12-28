import { notFound } from "next/navigation";
import { ownerShop } from "@/lib/session";
import { isUuid, withShop } from "@/lib/db";
import { EFFECTIVE_STATUS } from "@/lib/server/owner";
import Almirah from "@/components/owner/Almirah";

export default async function Page({ params }: { params: Promise<{ shop: string; campaign: string }> }) {
  const p = await params;
  const s = await ownerShop(p.shop);
  if (!isUuid(p.campaign)) notFound();
  const d = await withShop(s.id, async (q) => {
    const c = await q.one(`select id, name, title_hi, title_en, ${EFFECTIVE_STATUS} status, game, starts_at, ends_at, open_minute, close_minute, play_period, daily_budget_paise, live_qr_required, strict_skill, geofence_m, version from campaigns where id = $1`, [p.campaign]);
    if (!c) return null;
    const prizes = await q.query("select id, label_hi, label_en, label_deva, kind, cost_paise, weight, tier, total_stock, remaining, daily_cap, active, version from prizes where campaign_id = $1 and active order by sort, id", [c.id]);
    // median plays a day over the last 14 whole days (today is not over, so it would pull the median down);
    // one day of this campaign is not a crowd, so it needs 3 days before it wins over the shop's own history
    const med = await q.one<{ m: number | null; n: number }>(
      `select percentile_cont(.5) within group (order by plays) m, count(*)::int n from campaign_daily
        where campaign_id = $1 and day < (now() + interval '330 minutes')::date and day >= (now() + interval '330 minutes')::date - 14`,
      [c.id],
    );
    const hist = await q.one<{ m: number | null; n: number }>(
      `select percentile_cont(.5) within group (order by p) m, count(*)::int n from (
         select date_trunc('day', hour + interval '330 minutes') d, sum(plays) p from shop_hourly_stats
          where shop_id = $1 and hour < date_trunc('day', now() + interval '330 minutes') - interval '330 minutes'
            and hour >= date_trunc('day', now() + interval '330 minutes') - interval '330 minutes' - interval '14 days' group by 1) x`,
      [s.id],
    );
    // a whole number of plays: the median of an even count of days can land on a half
    const perDay = Math.round(med && med.n >= 3 ? Number(med.m) : hist && hist.n >= 3 ? Number(hist.m) : 0);
    return { c, prizes, perDay: perDay || 0 };
  });
  if (!d) notFound();
  return <Almirah slug={s.slug} d={JSON.parse(JSON.stringify(d))} />;
}
