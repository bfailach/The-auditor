import { CATEGORY_LABEL, type Category, type Severity } from "../types.ts";

/** Languages the site and the exports come in. English is the default and the source text. */
export const LANGS = ["en", "es"] as const;
export type Lang = (typeof LANGS)[number];

export const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);
/** For anything a visitor can send (a query parameter, a JSON field): unknown values mean English. */
export const toLang = (v: unknown): Lang => (isLang(v) ? v : "en");

const CATEGORY: Record<Lang, Record<Category, string>> = {
  en: CATEGORY_LABEL,
  es: { accessibility: "Accesibilidad", performance: "Rendimiento", security: "Seguridad", seo: "SEO" },
};
const SEVERITY: Record<Lang, Record<Severity, string>> = {
  en: { critical: "Critical", serious: "Serious", minor: "Minor" },
  es: { critical: "Crítico", serious: "Grave", minor: "Menor" },
};

export const categoryLabel = (c: Category, lang: Lang = "en") => CATEGORY[lang][c];
export const severityLabel = (s: Severity, lang: Lang = "en") => SEVERITY[lang][s];
