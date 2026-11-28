import { z } from "zod";
import { route, body, clientIp } from "@/lib/http";
import { withShop } from "@/lib/db";
import { ipKey } from "@/lib/crypto";
import { device } from "@/lib/session";
import { shopBySlug, currentCampaign, logScan, takeToken } from "@/lib/server/game";

// The page-load beacon. It never creates a device: a phone without its cookie is not counted here,
// and its scan is counted once by /ready when the box opens. Each phone counts once per shop per day.
const S = z.object({ src: z.enum(["poster", "live", "gift", "comeback", "direct"]).default("direct"), lqt: z.string().max(20).optional() });
export const POST = route<{ params: Promise<{ slug: string }> }>(async (req, { params }) => {
  const { slug } = await params;
  const b = await body(req, S).catch(() => ({ src: "direct" as const }));
  if ((await takeToken("scan:" + ipKey(await clientIp()), 30, 30 / 3600)) < 0) return new Response(null, { status: 204 });
  const dev = await device(false);
  if (!dev) return new Response(null, { status: 204 });
  const shop = await shopBySlug(slug);
  if (!shop) return new Response(null, { status: 204 });
  await withShop(shop.id, async (q) => {
    const c = await currentCampaign(q, shop.id);
    await logScan(q, shop.id, c?.id ?? null, dev, b.src);
  });
  return new Response(null, { status: 204 });
});
