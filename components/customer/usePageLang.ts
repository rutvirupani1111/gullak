"use client";
import { useEffect } from "react";

/** Tells screen readers and phone translators the language the customer picked: Hindi for हिंदी,
 *  Indian English for English and for Hinglish (Hindi words written in Latin letters), as the root layout says. */
export function usePageLang(lang: "hi" | "hinglish" | "en") {
  useEffect(() => {
    document.documentElement.lang = lang === "hi" ? "hi" : "en-IN";
  }, [lang]);
}
