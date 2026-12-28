import { route, ok } from "@/lib/http";
import { staff } from "@/lib/session";
import { shiftCount } from "@/lib/server/counter";

// A phone that is not signed in gets a plain answer, not an error: the counter asks this on every open,
// and a 401 there filled the browser console with errors before anyone had typed a PIN.
export const GET = route(async () => {
  const st = await staff();
  if (!st) return ok({ signedIn: false });
  return ok({ signedIn: true, count: await shiftCount(st), name: st.name, shop: { slug: st.slug, name: st.shop_name } });
});
