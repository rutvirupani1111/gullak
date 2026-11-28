// The dukaandaar's parts, with the words the owner sees for each. One list for the setup form,
// the settings page and the server's validation, so a stored keeper is always one that can be drawn.
export const FACES = [["round", "Gol"], ["long", "Lamba"], ["square", "Chaukor"]] as const;
export const HEADS = [["topi", "Topi"], ["pagdi", "Pagdi"], ["dupatta", "Dupatta"], ["cap", "Cap"], ["bun", "Joodaa"], ["none", "Kuch nahi"]] as const;
export const STACHES = [["handlebar", "Ghani moonchh"], ["thin", "Patli moonchh"], ["none", "Bina moonchh"]] as const;
export const PROPS = [["kettle", "Ketli"], ["ladle", "Karchi"], ["steamer", "Momo steamer"], ["tawa", "Tawa"], ["scissors", "Kainchi"], ["ledger", "Bahi khata"]] as const;

type V<T extends readonly (readonly [string, string])[]> = T[number][0];
export type KeeperParts = { face: V<typeof FACES>; head: V<typeof HEADS>; stache: V<typeof STACHES>; specs: boolean; prop: V<typeof PROPS> };
export const keys = <T extends readonly (readonly [string, string])[]>(list: T) => list.map(([k]) => k) as unknown as [V<T>, ...V<T>[]];

/** Slugs a new shop may not take: app routes, the public demo shop, and the "demo-" prefix that marks a throwaway sandbox. */
export const TEMPLATE_SLUG = "sharma-ji-ki-tapri";
export const RESERVED_SLUGS = ["admin", "api", "counter", "demo", "dukaan", "g", "s", "w", "login", "signup", "recover", "niyam", "gullak", TEMPLATE_SLUG];
export const slugAllowed = (slug: string) => /^[a-z0-9-]{3,40}$/.test(slug) && !RESERVED_SLUGS.includes(slug) && !slug.startsWith("demo-");
