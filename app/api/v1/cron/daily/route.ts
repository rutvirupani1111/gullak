import { route, ok, fail } from "@/lib/http";
import { admin } from "@/lib/db";
import { buildDemoIn, purgeShops, purgeShopsIn } from "@/lib/server/shop";

export const maxDuration = 60;
export const GET = route(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return fail(401, "no", "Nahi.", "Unauthorized.");
  const out: Record<string, number | string> = {};
  // Every step runs on its own, so one failure can never block the steps after it (the demo rebuild above all).
  const step = async (name: string, fn: () => Promise<number>) => {
    try {
      out[name] = await fn();
    } catch (e) {
      console.error("cron step failed:", name, e);
      out[name] = "failed";
    }
  };
  // Each purge runs in chunks of 2,000 rows, one short transaction each, so a busy day never holds a long lock.
  const chunked = (sql: string) => async () => {
    let total = 0;
    for (let i = 0; i < 50; i++) {
      const n = (await admin((q) => q.query(sql))).length;
      total += n;
      if (n < 2000) break;
    }
    return total;
  };
  await step("sandboxes", async () => {
    let total = 0;
    for (let i = 0; i < 20; i++) {
      const ids = (await admin((q) => q.query<{ id: string }>("select id from shops where is_demo and sandbox_expires_at < now() limit 100"))).map((r) => r.id);
      if (!ids.length) break;
      total += await purgeShops(ids);
    }
    return total;
  });
  await step("rate_buckets", chunked("delete from rate_buckets where key in (select key from rate_buckets where updated_at < now() - interval '1 day' limit 2000 for update skip locked) returning key"));
  await step("pow_nonces", chunked("delete from pow_nonces where nonce in (select nonce from pow_nonces where used_at < now() - interval '1 day' limit 2000 for update skip locked) returning nonce"));
  await step("transfers", chunked("delete from device_transfers where token_hash in (select token_hash from device_transfers where expires_at < now() limit 2000 for update skip locked) returning token_hash"));
  await step("abuse", chunked("delete from abuse_log where id in (select id from abuse_log where created_at < now() - interval '90 days' limit 2000 for update skip locked) returning id"));
  await step("sessions", async () =>
    (await admin((q) => q.query("delete from owner_sessions where expires_at < now() - interval '1 day' returning id"))).length +
    (await admin((q) => q.query("delete from staff_sessions where expires_at < now() - interval '1 day' returning id"))).length,
  );
  await step("old_slips", async () =>
    (await admin((q) => q.query("delete from gift_slips where expires_at < now() - interval '30 days' returning id"))).length +
    (await admin((q) => q.query("delete from comeback_tokens where expires_at < now() - interval '30 days' returning id"))).length,
  );
  // raw events already counted into the hourly table and older than 90 days are not read by anything any more,
  // and neither are the few left by a shop that was removed while one of its plays was still being saved
  await step("old_events", chunked(
    `delete from events where (id, created_at) in (
       select e.id, e.created_at from events e left join shops s on s.id = e.shop_id
        where e.created_at < now() - interval '1 day'
          and (s.id is null or (e.created_at < s.stats_watermark and e.created_at < now() - interval '90 days')) limit 2000) returning id`,
  ));
  // Monthly event partitions are made by the owner role in migrations; anything outside them lands in events_default.
  await step("ended", async () => (await admin((q) => q.query("update campaigns set status = 'ended' where status in ('live','paused') and ends_at < now() returning id"))).length);
  // The public demo shop on the landing page is rebuilt fresh each day, in one transaction: if the new one
  // cannot be built, yesterday's stays.
  await step("demo", () =>
    admin(async (q) => {
      const demo = await q.one<{ id: string }>("select id from shops where slug = 'sharma-ji-ki-tapri'");
      if (demo) await purgeShopsIn(q, [demo.id]);
      await buildDemoIn(q, "sharma-ji-ki-tapri", false);
      return 1;
    }),
  );
  const failed = Object.entries(out).filter(([, v]) => v === "failed").map(([k]) => k);
  return ok({ ...out, failed }, failed.length ? 500 : 200);
});
