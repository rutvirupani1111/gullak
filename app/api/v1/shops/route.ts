import { z } from "zod";
import { route, body, ok } from "@/lib/http";
import { admin } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { KEEPER, PALETTE, createShop, createStarterCampaign, firstGrapheme } from "@/lib/server/shop";
import { slugAllowed } from "@/lib/keeper";

const S = z.object({
  name: z.string().trim().min(2).max(60), name_local: z.string().trim().max(60).optional(), address: z.string().trim().min(3).max(140), city: z.string().trim().min(2).max(40),
  language: z.enum(["hi", "en", "hinglish"]), palette: PALETTE, initial: z.string().max(16),
  // "demo-" marks a throwaway sandbox and the template shop's name is taken for good, so a real shop can never look like either
  slug: z.string().regex(/^[a-z0-9-]{3,40}$/).refine(slugAllowed, { message: "reserved" }),
  keeper: KEEPER,
});
export const POST = route(async (req) => {
  const b = await body(req, S);
  const o = await requireOwner();
  const shop = await admin(async (q) => {
    // the shop's initial is the first letter of its name, as a person reads it (a whole emoji or akshar, never half of one).
    // Nothing on the setup screen picks it, so it is taken from the name the owner finally typed, not the first key pressed.
    const initial = (firstGrapheme(b.name) || firstGrapheme(b.initial) || "?").toUpperCase();
    const s = await createShop(q, { ...b, initial, ownerId: o.id });
    await createStarterCampaign(q, s.id);
    return s;
  });
  return ok(shop, 201);
});
export const GET = route(async (req) => {
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  const taken = await admin((q) => q.one("select 1 from shops where slug = $1", [slug]));
  return ok({ available: !taken && slugAllowed(slug) });
});
