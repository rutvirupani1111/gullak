import { z } from "zod";
import { route, body, ok, fail } from "@/lib/http";
import { admin, withShop } from "@/lib/db";
import { ownerShop } from "@/lib/session";
import { KEEPER, PALETTE, firstGrapheme, purgeShopsIn } from "@/lib/server/shop";

const S = z.object({
  name: z.string().trim().min(2).max(60).optional(), name_local: z.string().trim().max(60).nullable().optional(),
  address: z.string().trim().min(3).max(140).optional(), city: z.string().trim().min(2).max(40).optional(),
  // the palette list itself, never a key lookup: "constructor" is "in" every object
  language: z.enum(["hi", "en", "hinglish"]).optional(), palette: PALETTE.optional(),
  initial: z.string().max(16).transform(firstGrapheme).pipe(z.string().min(1)).optional(),
  keeper: KEEPER.optional(),
});
type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const shop = await ownerShop((await params).id);
  return ok(await withShop(shop.id, (q) => q.one("select id, slug, name, name_local, address, city, language, palette, initial, keeper, is_demo from shops where id = $1", [shop.id])));
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  const shop = await ownerShop((await params).id);
  const b = await body(req, S);
  // a renamed shop takes the new name's first letter on its box, coin and seal, unless an initial was sent with it
  if (b.name && b.initial === undefined) {
    const first = firstGrapheme(b.name).toUpperCase();
    if (first) b.initial = first;
  }
  const keys = Object.keys(b) as (keyof typeof b)[];
  if (!keys.length) return ok({ ok: true });
  const sets = keys.map((k, i) => `${k} = $${i + 2}`).join(", ");
  const r = await withShop(shop.id, (q) => q.one(`update shops set ${sets} where id = $1 returning slug, name, name_local, address, city, language, palette, initial, keeper`, [shop.id, ...keys.map((k) => b[k])]));
  return ok(r);
});

// Removing a shop clears every campaign, coupon, customer phone and key it holds. The owner types the web name to confirm.
export const DELETE = route<Ctx>(async (req, { params }) => {
  const shop = await ownerShop((await params).id);
  const { confirm } = await body(req, z.object({ confirm: z.string().max(40) }));
  if (confirm !== shop.slug) return fail(400, "confirm_mismatch", "Web naam theek se likho, tabhi dukaan hategi.", "Type the shop's web name exactly to remove it.");
  await admin((q) => purgeShopsIn(q, [shop.id]));
  return ok({ deleted: true });
});
