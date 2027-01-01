// Scripts evaluated inside the audited page. Kept as plain-JavaScript strings so the
// TypeScript build can't inject helpers that don't exist in the page.

import { storable } from "@auditor/core";

export interface PageFacts {
  title: string | null;
  description: string | null;
  viewport: string | null;
  canonical: string | null;
  robots: string | null;
  h1Count: number;
  lang: string | null;
  links: string[];
  libraries: [string, string][];
}

export const COLLECT_PAGE_FACTS = `(() => {
  const meta = (name) => document.querySelector('meta[name="' + name + '" i]')?.getAttribute('content') ?? null;
  const links = Array.from(document.querySelectorAll('a[href]'))
    .map((a) => a.href)
    .filter((h) => /^https?:/i.test(h));
  const w = window;
  const libs = [];
  const add = (name, get) => { try { const v = get(); if (typeof v === 'string' && /^\\d/.test(v)) libs.push([name, v]); } catch (e) {} };
  add('jquery', () => w.jQuery && w.jQuery.fn && w.jQuery.fn.jquery);
  add('jquery-ui', () => w.jQuery && w.jQuery.ui && w.jQuery.ui.version);
  add('bootstrap', () => (w.bootstrap && w.bootstrap.Tooltip && w.bootstrap.Tooltip.VERSION) || (w.jQuery && w.jQuery.fn.tooltip && w.jQuery.fn.tooltip.Constructor && w.jQuery.fn.tooltip.Constructor.VERSION));
  add('angularjs', () => w.angular && w.angular.version && w.angular.version.full);
  add('lodash', () => w._ && typeof w._.cloneDeep === 'function' && w._.VERSION);
  add('moment', () => w.moment && w.moment.version);
  add('handlebars', () => w.Handlebars && w.Handlebars.VERSION);
  add('dompurify', () => w.DOMPurify && w.DOMPurify.version);
  return {
    title: document.title || null,
    description: meta('description'),
    viewport: meta('viewport'),
    canonical: document.querySelector('link[rel="canonical" i]')?.getAttribute('href') ?? null,
    robots: meta('robots'),
    h1Count: document.querySelectorAll('h1').length,
    lang: document.documentElement.getAttribute('lang'),
    links: Array.from(new Set(links)).slice(0, 500),
    libraries: libs,
  };
})()`;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);

/**
 * What COLLECT_PAGE_FACTS returns comes from the audited page, which can replace
 * Array.from, URL or anything else it uses. So the result is untrusted: wrong types are
 * dropped, lengths are capped and only real http(s) links are kept.
 */
export function readPageFacts(raw: unknown): PageFacts {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const links: string[] = [];
  for (const l of Array.isArray(r.links) ? r.links.slice(0, 500) : []) {
    if (typeof l !== "string" || l.length > 2000) continue;
    try {
      const u = new URL(l);
      if (u.protocol === "http:" || u.protocol === "https:") links.push(u.href);
    } catch {
      // not a link
    }
  }
  const libraries: [string, string][] = [];
  for (const e of Array.isArray(r.libraries) ? r.libraries.slice(0, 20) : [])
    if (Array.isArray(e) && typeof e[0] === "string" && typeof e[1] === "string" && /^\d[\w.+-]{0,30}$/.test(e[1])) libraries.push([e[0].slice(0, 40), e[1]]);
  return {
    title: text(r.title, 1000),
    description: text(r.description, 2000),
    viewport: text(r.viewport, 500),
    canonical: text(r.canonical, 2000),
    robots: text(r.robots, 500),
    h1Count: typeof r.h1Count === "number" && r.h1Count >= 0 ? Math.min(r.h1Count, 10_000) : 0,
    lang: text(r.lang, 50),
    links,
    libraries,
  };
}

export interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  helpUrl: string | undefined;
  tags: string[];
  count: number;
  html: string[];
}

/**
 * axe-core runs inside the audited page too, so its results get the same treatment. Real
 * ones pass unchanged: there are about 100 rules, with short names and a guidance page at Deque.
 */
export function readAxeViolations(raw: unknown): AxeViolation[] {
  const out: AxeViolation[] = [];
  for (const v of Array.isArray(raw) ? raw.slice(0, 150) : []) {
    if (!v || typeof v.id !== "string" || !/^[a-z][a-z0-9-]{1,60}$/.test(v.id) || !Array.isArray(v.nodes)) continue;
    out.push({
      id: v.id,
      impact: text(v.impact, 20),
      help: storable(text(v.help, 200) || v.id, 200),
      helpUrl: typeof v.helpUrl === "string" && v.helpUrl.length < 300 && /^https:\/\/dequeuniversity\.com\/[\w./?=&%-]*$/.test(v.helpUrl) ? v.helpUrl : undefined,
      tags: (Array.isArray(v.tags) ? v.tags.slice(0, 40) : []).filter((t: unknown) => typeof t === "string" && t.length < 60),
      count: Math.min(v.nodes.length, 10_000),
      html: v.nodes.slice(0, 4).map((n: { html?: unknown } | null) => storable(text(n?.html, 400), 400)).filter(Boolean),
    });
  }
  return out;
}

export const LOAD_TIME_MS = `(() => {
  const nav = performance.getEntriesByType('navigation')[0];
  return nav ? Math.round(nav.loadEventEnd || nav.domContentLoadedEventEnd || nav.duration) : null;
})()`;
