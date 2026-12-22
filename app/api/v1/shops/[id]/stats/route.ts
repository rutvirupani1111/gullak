import { route, ok } from "@/lib/http";
import { ownerShop } from "@/lib/session";
import { stats, statsRange } from "@/lib/server/stats";

export const GET = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const shop = await ownerShop((await params).id);
  const r = statsRange(new URL(req.url).searchParams);
  return ok(await stats(shop.id, r.from, r.to, r.campaign));
});
