"use client";

import { useLang } from "./providers";
import { SITE, type Site } from "./site";

/** Structured public-site content for the current language. */
export function useSite(): Site {
  const { lang } = useLang();
  return SITE[lang];
}
