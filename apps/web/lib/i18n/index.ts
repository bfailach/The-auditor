import type { Lang } from "@auditor/core";
import { en } from "./en";
import { es } from "./es";

export type Dict = typeof en;
const DICTS: Record<Lang, Dict> = { en, es };
export const dict = (lang: Lang) => DICTS[lang];

/** The address of a page in a language: localPath("es", "/how") is "/es/how". */
export const localPath = (lang: Lang, path: string) => (lang === "en" ? path : path === "/" ? `/${lang}` : `/${lang}${path}`);

/** The reverse: which language an address is in, and the page without its prefix. */
export function splitPath(pathname: string): { lang: Lang; path: string } {
  const m = /^\/(en|es)(\/.*)?$/.exec(pathname);
  return m ? { lang: m[1] as Lang, path: m[2] || "/" } : { lang: "en", path: pathname };
}
