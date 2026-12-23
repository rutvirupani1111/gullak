import { NextResponse } from "next/server";
import { route, clientIp } from "@/lib/http";
import { admin } from "@/lib/db";
import { setDemoCookie } from "@/lib/session";
import { buildDemo, randomSlugTail } from "@/lib/server/shop";
import { takeToken } from "@/lib/server/game";
import { ipKey } from "@/lib/crypto";

export const maxDuration = 30;

const page = (status: number, body: string) =>
  new Response(
    `<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Demo dukaan: Gullak</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:16px;box-sizing:border-box;font:600 18px/1.45 system-ui,sans-serif;background:#F5E9CF;color:#1C1210;text-align:center}
button,a{display:inline-block;font:inherit;padding:14px 22px;border:3px solid #1C1210;background:#B81E17;color:#fff;box-shadow:3px 4px 0 #1C1210;cursor:pointer;text-decoration:none}</style></head><body>${body}</body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } },
  );

// A link preview, a crawler or an image tag only ever sees this page: the sandbox is made by the POST it sends.
export const GET = route(async () =>
  page(
    200,
    `<form method="post" action="/demo"><p>Aapki demo dukaan ban rahi hai.<br><small>Your demo shop is being set up.</small></p><noscript><button type="submit">Demo dukaan kholo</button></noscript></form><script>document.forms[0].submit()</script>`,
  ),
);

// Every visitor gets a private sandbox copy of the demo shop, gone after 24 hours.
export const POST = route(async (req) => {
  const busy = () => page(429, `<div><p>Abhi bahut demo ban rahe hain. Thodi der baad try karo.<br><small>Too many demos are being made right now. Try again in a little while.</small></p><a href="/">Wapas / Back</a></div>`);
  if ((await takeToken("demo:" + ipKey(await clientIp()), 6, 6 / 3600)) < 0) return busy();
  // a ceiling for the whole site, so nobody can fill the database with sandboxes from many addresses
  if ((await takeToken("demo:all", 120, 120 / 3600)) < 0) return busy();
  const live = await admin((q) => q.one<{ n: number }>("select count(*)::int n from shops where is_demo and sandbox_expires_at > now()"));
  if ((live?.n ?? 0) >= 200) return busy();
  const shop = await buildDemo("demo-" + randomSlugTail(), true);
  await setDemoCookie(shop.id);
  return NextResponse.redirect(new URL(`/dukaan/${shop.slug}`, req.url), 303);
});
