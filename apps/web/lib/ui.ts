import type { Category, Lang } from "@auditor/core";

export const CAT_COLOR: Record<Category, string> = {
  accessibility: "#6FF0F0",
  performance: "#FFE14D",
  security: "#FF9C9C",
  seo: "#B48CFF",
};

/** Dash patterns so the trend lines differ by more than colour. */
export const CAT_DASH: Record<Category, string | undefined> = {
  accessibility: "2 4",
  performance: "14 4 2 4",
  security: "10 5",
  seo: undefined,
};

const LOCALE: Record<Lang, string> = { en: "en-GB", es: "es-ES" };

export const fmtDate = (d: Date | string, lang: Lang = "en") =>
  new Date(d).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).toUpperCase();

/** Without the year, for headings and chart axes. */
export const fmtDay = (d: Date | string, lang: Lang = "en") =>
  new Date(d).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "short", timeZone: "UTC" }).toUpperCase();

export const fmtDateTime = (d: Date | string, lang: Lang = "en") =>
  new Date(d).toLocaleString(LOCALE[lang], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).toUpperCase() + " UTC";

export const fmtMs = (ms?: number | null) => (ms == null ? "–" : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);
