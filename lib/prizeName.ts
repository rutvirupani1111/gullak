export type PrizeNames = { label_hi: string; label_en: string; label_deva?: string | null };

/** Hindi mode shows the Devanagari name when the owner gave one, otherwise the usual name. */
export function prizeName(lang: "hi" | "hinglish" | "en", p: PrizeNames): string {
  if (lang === "en") return p.label_en;
  if (lang === "hi" && p.label_deva) return p.label_deva;
  return p.label_hi;
}
