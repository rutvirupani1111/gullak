import { z } from "zod";
import { route, body, ok, fail } from "@/lib/http";
import { withShop } from "@/lib/db";
import { campaignForOwner, MIDNIGHT_AFTER } from "@/lib/server/owner";

const S = z.object({ action: z.enum(["publish", "pause", "end"]) });
export const POST = route<{ params: Promise<{ cid: string }> }>(async (req, { params }) => {
  const { c, shop } = await campaignForOwner((await params).cid);
  const { action } = await body(req, S);
  const r = await withShop(shop.id, async (q) => {
    if (action === "publish") {
      const cons = await q.one("select 1 from prizes where campaign_id = $1 and kind in ('consolation','none') and active", [c.id]);
      if (!cons) return "no_consolation";
      await q.query("update campaigns set status = 'paused', version = version + 1 where shop_id = $1 and status = 'live' and id <> $2", [shop.id, c.id]);
      // a draft's days count from the moment it goes live, not from when it was made; a paused game gets at least a week more.
      // Either way it stops at the end of a shop day (midnight, Asia/Kolkata), so its last day is a whole day.
      await q.query(
        `update campaigns set status = 'live',
           starts_at = case when status = 'draft' then now() else least(starts_at, now()) end,
           ends_at = ${MIDNIGHT_AFTER("case when status = 'draft' then now() + greatest(ends_at - starts_at, interval '1 day') else greatest(ends_at, now() + interval '7 days') end")},
           version = version + 1 where id = $1`,
        [c.id],
      );
    } else {
      await q.query("update campaigns set status = $2, version = version + 1 where id = $1", [c.id, action === "pause" ? "paused" : "ended"]);
    }
    return "ok";
  });
  if (r === "no_consolation") return fail(409, "no_consolation", "Ek inaam aisa chahiye jo kabhi khatam na ho.", "The game needs one prize that never runs out.");
  return ok({ ok: true });
});
