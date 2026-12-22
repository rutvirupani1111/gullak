import { cookies } from "next/headers";
import { route, ok } from "@/lib/http";
import { admin } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { C_STAFF } from "@/lib/session";
// logging out ends the session on the server too, so a copied cookie stops working at once
export const POST = route(async () => {
  const jar = await cookies();
  const t = jar.get(C_STAFF)?.value;
  if (t) await admin((q) => q.query("delete from staff_sessions where token_hash = $1", [sha256(t)]));
  jar.delete(C_STAFF);
  return ok({ ok: true });
});
