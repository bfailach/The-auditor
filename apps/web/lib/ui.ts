import type { Category } from "@auditor/core";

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

export const fmtDate = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).toUpperCase();

export const fmtDateTime = (d: Date | string) =>
  new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).toUpperCase() + " UTC";

export const fmtMs = (ms?: number | null) => (ms == null ? "–" : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);
