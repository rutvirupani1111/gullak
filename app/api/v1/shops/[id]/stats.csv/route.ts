import { route } from "@/lib/http";
import { ownerShop } from "@/lib/session";
import { stats, statsRange, toCsv } from "@/lib/server/stats";

export const GET = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const shop = await ownerShop((await params).id);
  const r = statsRange(new URL(req.url).searchParams);
  const s = await stats(shop.id, r.from, r.to, r.campaign);
  return new Response(toCsv(s), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="gullak-${shop.slug}-${r.from}-${r.to}.csv"` } });
});
