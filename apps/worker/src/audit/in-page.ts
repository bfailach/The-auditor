// Scripts evaluated inside the audited page. Kept as plain-JavaScript strings so the
// TypeScript build can't inject helpers that don't exist in the page.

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

export const LOAD_TIME_MS = `(() => {
  const nav = performance.getEntriesByType('navigation')[0];
  return nav ? Math.round(nav.loadEventEnd || nav.domContentLoadedEventEnd || nav.duration) : null;
})()`;
