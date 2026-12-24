import { z } from "zod";
import { route, body, ok, fail } from "@/lib/http";
import { admin, isUuid, withShop } from "@/lib/db";
import { ownerShop } from "@/lib/session";

const S = z.object({ remaining: z.number().int().min(0).max(100000).optional(), total_stock: z.number().int().min(0).max(100000).optional(), active: z.boolean().optional(), daily_cap: z.number().int().min(0).max(10000).nullable().optional(), cost_paise: z.number().int().min(0).max(1000000).optional() });
export const PATCH = route<{ params: Promise<{ pid: string }> }>(async (req, { params }) => {
  const { pid } = await params;
  if (!isUuid(pid)) return fail(404, "not_found", "Nahi mila.", "Not found.");
  const b = await body(req, S);
  const row = await admin((q) => q.one("select shop_id, kind, total_stock, remaining from prizes where id = $1", [pid]));
  if (!row) return fail(404, "not_found", "Nahi mila.", "Not found.");
  const shop = await ownerShop(row.shop_id);
  const floor = row.kind === "consolation" || row.kind === "none";
  if (b.active === false && floor) return fail(409, "required", "Yeh inaam hamesha rehta hai, ise hata nahi sakte.", "This is the prize that never runs out, so it cannot be removed.");
  // every draw falls back to the floor prize, so it can never run out: no stock and no daily limit
  if (floor && (b.remaining !== undefined || b.total_stock !== undefined || (b.daily_cap !== undefined && b.daily_cap !== null)))
    return fail(409, "floor_unlimited", "Yeh inaam kabhi khatam nahi hota, isliye iska stock ya roz ki hadd nahi lagti.", "This prize never runs out, so it has no stock or daily limit.");
  // the jar can never hold more than it was filled with: remaining stays at or under total stock
  const total = b.total_stock !== undefined ? b.total_stock : row.total_stock;
  const left = b.remaining !== undefined ? b.remaining : row.remaining;
  if (left !== null && total === null) return fail(400, "no_stock_limit", "Yeh inaam hamesha rehta hai, iska stock nahi ginte.", "This prize never runs out, so it has no stock count.");
  if (left !== null && total !== null && left > total)
    return fail(400, "over_stock", `Bacha hua stock (${left}) kul stock (${total}) se zyada nahi ho sakta. Kul stock bhi badhao.`, `Stock left (${left}) cannot be more than the total stock (${total}). Raise the total too.`);
  const keys = Object.keys(b) as (keyof typeof b)[];
  const ifMatch = Number(req.headers.get("if-match"));
  const sets = keys.map((k, i) => `${k} = $${i + 3}`).join(", ");
  const r = await withShop(shop.id, (q) => q.one(`update prizes set ${sets}, version = version + 1 where id = $1 and version = $2 returning *`, [pid, ifMatch, ...keys.map((k) => b[k])]));
  if (!r) {
    const cur = await withShop(shop.id, (q) => q.one("select * from prizes where id = $1", [pid]));
    return fail(409, "version_conflict", "Kisi aur ne badla.", "Someone else changed this.", { current: cur });
  }
  return ok(r);
});
