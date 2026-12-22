import "server-only";
import { withShop } from "../db";

// One source for every count on the calendar, the Hisaab table and the CSV.
// Closed hours come from shop_hourly_stats (rolled up lazily here, on read); the open tail comes from events.
// Hours are the shop's own (Asia/Kolkata): a local hour starts at :30 UTC, so 12:10 am is filed under its own day.
export type DayRow = { day: string; scans: number; opens: number; plays: number; wins: number; consolations: number; redemptions: number; paise: number };
const LOCAL_HOUR = (col: string) => `date_trunc('hour', ${col} + interval '330 minutes') - interval '330 minutes'`;

export async function rollup(shopId: string) {
  await withShop(shopId, async (q) => {
    const s = await q.one<{ w: string }>("select stats_watermark as w from shops where id = $1 for update", [shopId]);
    if (!s) return;
    // only hours that closed more than 10 minutes ago: a play that began just before the hour has committed by then
    const edge = LOCAL_HOUR("now() - interval '10 minutes'");
    await q.query(
      `insert into shop_hourly_stats (shop_id, campaign_id, hour, scans, opens, plays, wins, consolations, redemptions, paise_given)
       select shop_id, coalesce(campaign_id, '00000000-0000-0000-0000-000000000000'), ${LOCAL_HOUR("created_at")},
              count(*) filter (where kind = 'scan'), count(*) filter (where kind = 'open'), count(*) filter (where kind = 'play'),
              count(*) filter (where kind = 'win'), count(*) filter (where kind = 'consolation'),
              count(*) filter (where kind = 'redeem') - count(*) filter (where kind = 'undo'),
              coalesce(sum(paise) filter (where kind in ('win', 'consolation')), 0)
       from events where shop_id = $1 and created_at >= $2 and created_at < ${edge}
       group by 1, 2, 3
       on conflict (shop_id, campaign_id, hour) do update set scans = shop_hourly_stats.scans + excluded.scans,
         opens = shop_hourly_stats.opens + excluded.opens, plays = shop_hourly_stats.plays + excluded.plays,
         wins = shop_hourly_stats.wins + excluded.wins, consolations = shop_hourly_stats.consolations + excluded.consolations,
         redemptions = shop_hourly_stats.redemptions + excluded.redemptions, paise_given = shop_hourly_stats.paise_given + excluded.paise_given`,
      [shopId, s.w],
    );
    await q.query(`update shops set stats_watermark = greatest(stats_watermark, ${edge}) where id = $1`, [shopId]);
  });
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The from, to and campaign of a stats request. Anything malformed falls back to the last 30 days; at most 400 days. */
export function statsRange(u: URLSearchParams) {
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const day = (v: string | null) => (v && DAY_RE.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")) ? v : null);
  const to = day(u.get("to")) ?? today;
  let from = day(u.get("from")) ?? new Date(Date.parse(to + "T00:00:00Z") - 29 * 86400000).toISOString().slice(0, 10);
  if (from > to) from = to;
  if (Date.parse(to) - Date.parse(from) > 400 * 86400000) from = new Date(Date.parse(to + "T00:00:00Z") - 400 * 86400000).toISOString().slice(0, 10);
  const c = u.get("campaign");
  return { from, to, campaign: c && UUID_RE.test(c) ? c : null };
}

export async function stats(shopId: string, from: string, to: string, campaignId?: string | null) {
  await rollup(shopId);
  return withShop(shopId, async (q) => {
    const cFilter = campaignId ? "and campaign_id = $4" : "";
    const params: unknown[] = [shopId, from, to];
    if (campaignId) params.push(campaignId);
    const hours = await q.query<{ h: string; scans: number; opens: number; plays: number; wins: number; consolations: number; redemptions: number; paise: number }>(
      `select h, sum(scans)::int scans, sum(opens)::int opens, sum(plays)::int plays, sum(wins)::int wins, sum(consolations)::int consolations,
              sum(redemptions)::int redemptions, sum(paise)::int paise from (
         select hour h, scans, opens, plays, wins, consolations, redemptions, paise_given paise from shop_hourly_stats
          where shop_id = $1 and hour >= $2::date - interval '330 minutes' and hour < $3::date + interval '1 day' - interval '330 minutes' ${cFilter}
         union all
         select ${LOCAL_HOUR("e.created_at")}, (e.kind='scan')::int, (e.kind='open')::int, (e.kind='play')::int, (e.kind='win')::int,
                (e.kind='consolation')::int, (e.kind='redeem')::int - (e.kind='undo')::int, case when e.kind in ('win','consolation') then e.paise else 0 end
           from events e join shops sh on sh.id = e.shop_id where e.shop_id = $1 and e.created_at >= sh.stats_watermark
            and e.created_at >= $2::date - interval '330 minutes' and e.created_at < $3::date + interval '1 day' - interval '330 minutes' ${cFilter.replace("campaign_id", "e.campaign_id")}
       ) x group by h order by h`,
      params,
    );
    const days = new Map<string, DayRow & { byHour: number[] }>();
    for (const r of hours) {
      const local = new Date(new Date(r.h).getTime() + 330 * 60000);
      const day = local.toISOString().slice(0, 10);
      const d = days.get(day) ?? { day, scans: 0, opens: 0, plays: 0, wins: 0, consolations: 0, redemptions: 0, paise: 0, byHour: Array(24).fill(0) };
      d.scans += r.scans; d.opens += r.opens; d.plays += r.plays; d.wins += r.wins; d.consolations += r.consolations; d.redemptions += r.redemptions; d.paise += r.paise;
      d.byHour[local.getUTCHours()] += r.plays;
      days.set(day, d);
    }
    const repeat = await q.one<{ n: number; total: number }>(
      `select count(*) filter (where nd >= 2)::int n, count(*)::int total from (
         select device_id, count(distinct day) nd, bool_or(day between $2::date and $3::date) inr from visits where shop_id = $1 group by device_id) v where inr`,
      [shopId, from, to],
    );
    const newVsOld = await q.query<{ day: string; fresh: number; old: number }>(
      `select v.day::text, count(*) filter (where f.first = v.day)::int fresh, count(*) filter (where f.first < v.day)::int old
       from visits v join (select device_id, min(day) first from visits where shop_id = $1 group by device_id) f using (device_id)
       where v.shop_id = $1 and v.day between $2::date and $3::date group by v.day`,
      [shopId, from, to],
    );
    const list = [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
    const zero = { scans: 0, opens: 0, plays: 0, wins: 0, consolations: 0, redemptions: 0, paise: 0 };
    const totals = list.reduce(
      (a, d) => ({ scans: a.scans + d.scans, opens: a.opens + d.opens, plays: a.plays + d.plays, wins: a.wins + d.wins, consolations: a.consolations + d.consolations, redemptions: a.redemptions + d.redemptions, paise: a.paise + d.paise }),
      zero,
    );
    return { from, to, days: list, totals, repeatVisitors: repeat?.n ?? 0, visitors: repeat?.total ?? 0, newVsOld };
  });
}

export function toCsv(s: Awaited<ReturnType<typeof stats>>) {
  const head = "day,scans,boxes_opened,plays,prizes_won,small_prize_coupons,stamped,rupees_given";
  return [head, ...s.days.map((d) => [d.day, d.scans, d.opens, d.plays, d.wins, d.consolations, d.redemptions, (d.paise / 100).toFixed(0)].join(","))].join("\n") + "\n";
}
