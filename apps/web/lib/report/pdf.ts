import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { CATEGORIES, SEVERITIES, type Severity } from "@auditor/core";
import { fmtDateTime } from "../ui";
import { clean, type FixReport, type Problem } from "./model";
import { REPORT_TEXT, type ReportText } from "./text";

// A4, black on white, in the site's two typefaces.
const PAGE = { w: 595.28, h: 841.89 };
const LEFT = 48;
const WIDTH = PAGE.w - LEFT * 2;
const TOP = 48;
const BOTTOM = PAGE.h - 60;

type Face = "sans" | "sansBold" | "mono" | "monoBold";
/** Each typeface comes as one file per alphabet. The first one that has a character draws it. */
const FACES: Record<Face, { family: string; weight: number; subsets: string[] }> = {
  sans: { family: "space-grotesk", weight: 400, subsets: ["latin", "latin-ext", "vietnamese"] },
  sansBold: { family: "space-grotesk", weight: 700, subsets: ["latin", "latin-ext", "vietnamese"] },
  mono: { family: "ibm-plex-mono", weight: 400, subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext", "vietnamese", "symbols2"] },
  monoBold: { family: "ibm-plex-mono", weight: 600, subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext", "vietnamese", "symbols2"] },
};
const MONO_ADVANCE = 0.6; // every IBM Plex Mono glyph is 600/1000 em wide

/** Characters the auditor itself writes that neither typeface has. */
const SPELLED: Record<string, string> = { "→": "->", "←": "<-", "≥": ">=", "≤": "<=", "✓": "OK", "✕": "x" };
const NOT_SHOWN = "[…]";

const fontFiles = new Map<string, Buffer>();
let fontRoot: string | undefined;
/** next.config.ts copies these files into the standalone build, at the same place relative to the app. */
function fontFile(family: string, name: string): Buffer {
  const key = `${family}/files/${name}.woff`;
  let buf = fontFiles.get(key);
  if (!buf) {
    if (!fontRoot) {
      let dir = process.cwd();
      while (!existsSync(path.join(/* turbopackIgnore: true */ dir, "node_modules/@fontsource", key))) {
        if (dir === path.dirname(dir)) throw new Error(`Font not found: ${key}`);
        dir = path.dirname(dir);
      }
      fontRoot = path.join(/* turbopackIgnore: true */ dir, "node_modules/@fontsource");
    }
    buf = readFileSync(path.join(/* turbopackIgnore: true */ fontRoot, key));
    fontFiles.set(key, buf);
  }
  return buf;
}

interface Run { font: string; text: string }
interface TextStyle { face: Face; size: number; lead: number; color?: string; x?: number; width?: number; tag?: string; after?: number; code?: boolean }

class Writer {
  readonly doc: PDFKit.PDFDocument;
  y = TOP;
  hidText = false;
  private root: PDFKit.PDFStructureElement;
  private glyphs = new Map<string, (cp: number) => boolean>();

  constructor(title: string, created: Date, lang: string) {
    this.doc = new PDFDocument({
      size: "A4",
      margin: 0,
      bufferPages: true, // page numbers need the total
      font: null as unknown as string, // skip the built-in Helvetica
      tagged: true,
      displayTitle: true,
      lang,
      pdfVersion: "1.7",
      info: { Title: title, Author: "The auditor", Creator: "The auditor", Producer: "The auditor", CreationDate: created },
    });
    for (const [face, f] of Object.entries(FACES))
      for (const s of f.subsets) this.doc.registerFont(`${face}:${s}`, fontFile(f.family, `${f.family}-${s}-${f.weight}-normal`));
    this.root = this.doc.struct("Document");
    this.doc.addStructure(this.root);
  }

  private has(font: string, cp: number) {
    let test = this.glyphs.get(font);
    if (!test) {
      const { font: fk } = (this.doc.font(font) as unknown as { _font: { font: { hasGlyphForCodePoint(cp: number): boolean } } })._font;
      test = (c) => fk.hasGlyphForCodePoint(c);
      this.glyphs.set(font, test);
    }
    return test(cp);
  }

  /** Splits text into runs by the font file that can draw it. */
  private runs(face: Face, text: string): Run[] {
    const out: Run[] = [];
    const push = (font: string, t: string) => {
      const last = out.at(-1);
      if (last?.font === font) last.text += t;
      else out.push({ font, text: t });
    };
    const fallback = `${face}:latin`;
    for (const ch of text) {
      const subset = FACES[face].subsets.find((s) => this.has(`${face}:${s}`, ch.codePointAt(0)!));
      if (subset) push(`${face}:${subset}`, ch);
      else push(fallback, ch);
    }
    return out;
  }

  /** Replaces what the fonts can't draw, and notes that it happened. */
  private drawable(face: Face, s: string) {
    let out = "";
    for (const ch of clean(s).normalize("NFC")) {
      if (ch === "\n" || FACES[face].subsets.some((f) => this.has(`${face}:${f}`, ch.codePointAt(0)!))) out += ch;
      else if (SPELLED[ch]) out += SPELLED[ch];
      else {
        this.hidText = true;
        if (!out.endsWith(NOT_SHOWN)) out += NOT_SHOWN;
      }
    }
    return out;
  }

  private widthOf(st: TextStyle, s: string) {
    if (st.face.startsWith("mono")) return [...s].length * MONO_ADVANCE * st.size;
    return this.runs(st.face, s).reduce((w, r) => w + this.doc.font(r.font, st.size).widthOfString(r.text), 0);
  }

  lines(s: string, st: TextStyle): string[] {
    const max = st.width ?? WIDTH;
    const out: string[] = [];
    for (const para of this.drawable(st.face, s).split("\n")) {
      // Code keeps its indentation. Prose collapses runs of spaces.
      const words = st.code ? (para.match(/^\s+|\S+|\s+/g) ?? []) : para.trim().split(/\s+/).flatMap((w, i) => (i ? [" ", w] : [w]));
      let line = "";
      for (let word of words) {
        if (this.widthOf(st, line + word) <= max) {
          line += word;
          continue;
        }
        if (/^\s+$/.test(word)) continue;
        if (line.trim()) {
          out.push(line.trimEnd());
          line = "";
        }
        // A single word wider than the column, such as a long URL: break inside it.
        while (this.widthOf(st, line + word) > max) {
          const chars = [...word];
          let lo = 1;
          let hi = chars.length;
          while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            if (this.widthOf(st, line + chars.slice(0, mid).join("")) <= max) lo = mid;
            else hi = mid - 1;
          }
          out.push(line + chars.slice(0, lo).join(""));
          line = "";
          word = chars.slice(lo).join("");
          if (!word) break;
        }
        line += word;
      }
      out.push(line.trimEnd());
    }
    return out;
  }

  private drawLine(line: string, st: TextStyle, x: number, y: number) {
    for (const r of this.runs(st.face, line)) {
      const f = this.doc.font(r.font, st.size).fillColor(st.color ?? "black");
      f.text(r.text, x, y, { lineBreak: false, baseline: "alphabetic" });
      x += st.face.startsWith("mono") ? [...r.text].length * MONO_ADVANCE * st.size : f.widthOfString(r.text);
    }
  }

  newPage() {
    this.doc.addPage({ size: "A4", margin: 0 });
    this.y = TOP;
  }
  /** Starts a new page unless this much height is left. */
  need(h: number) {
    if (this.y + h > BOTTOM) this.newPage();
  }
  /** Lines and boxes. Screen readers skip them. */
  art(draw: (doc: PDFKit.PDFDocument) => void) {
    this.doc.markContent("Artifact", { type: "Layout" });
    draw(this.doc);
    this.doc.endMarkedContent();
  }

  /** Writes text, continuing on new pages. `box` draws behind each page's share of the lines. */
  text(s: string, st: TextStyle, box?: (top: number, height: number) => void) {
    const x = st.x ?? LEFT;
    const pad = box ? 8 : 0;
    const el = this.doc.struct(st.tag ?? "P");
    this.root.add(el);
    let rest = this.lines(s, st);
    while (rest.length) {
      if (this.y + pad * 2 + st.lead > BOTTOM) this.newPage();
      const fit = rest.slice(0, Math.max(1, Math.floor((BOTTOM - this.y - pad * 2) / st.lead)));
      rest = rest.slice(fit.length);
      box?.(this.y, fit.length * st.lead + pad * 2);
      el.add(this.doc.markStructureContent(st.tag ?? "P"));
      fit.forEach((l, i) => this.drawLine(l, st, x, this.y + pad + st.lead * (i + 1) - (st.lead - st.size * 0.72) / 2));
      this.doc.endMarkedContent();
      this.y += fit.length * st.lead + pad * 2;
    }
    el.end();
    this.y += st.after ?? 0;
  }

  /** Text inside a fixed box: doesn't move the cursor. */
  textAt(s: string, y: number, st: TextStyle) {
    const keep = this.y;
    this.y = y;
    this.text(s, st);
    const end = this.y;
    this.y = keep;
    return end;
  }

  link(url: string, st: TextStyle) {
    this.need(st.lead);
    const { y } = this;
    const el = this.doc.struct("Link", { alt: url });
    this.root.add(el);
    let rest = this.lines(url, st);
    // Short in practice (checker guidance pages), so it never needs to cross a page.
    this.need(rest.length * st.lead);
    if (this.y !== y) rest = this.lines(url, st);
    el.add(this.doc.markStructureContent("Link"));
    rest.forEach((l, i) => this.drawLine(l, st, st.x ?? LEFT, this.y + st.lead * (i + 1) - (st.lead - st.size * 0.72) / 2));
    this.doc.endMarkedContent();
    el.end();
    this.art((d) => d.link(st.x ?? LEFT, this.y, st.width ?? WIDTH, rest.length * st.lead, url));
    this.y += rest.length * st.lead + (st.after ?? 0);
  }

  finish(footer: string): Promise<Buffer> {
    const { start, count } = this.doc.bufferedPageRange();
    const st: TextStyle = { face: "mono", size: 8, lead: 10 };
    for (let i = start; i < start + count; i++) {
      this.doc.switchToPage(i);
      this.art((d) => {
        d.moveTo(LEFT, PAGE.h - 42).lineTo(LEFT + WIDTH, PAGE.h - 42).lineWidth(0.75).stroke("black");
        const page = `${i + 1} / ${count}`;
        this.drawLine(this.lines(footer, { ...st, width: WIDTH - 80 })[0] ?? "", st, LEFT, PAGE.h - 28);
        this.drawLine(page, st, LEFT + WIDTH - this.widthOf(st, page), PAGE.h - 28);
      });
    }
    this.root.end();
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      this.doc.on("data", (c: Buffer) => chunks.push(c));
      this.doc.on("end", () => resolve(Buffer.concat(chunks)));
      this.doc.on("error", reject);
      this.doc.end();
    });
  }
}

const BODY: TextStyle = { face: "sans", size: 10.5, lead: 15, after: 8 };
const LABEL: TextStyle = { face: "monoBold", size: 8.5, lead: 13 };
const META: TextStyle = { face: "mono", size: 8.5, lead: 13 };
const CODE: TextStyle = { face: "mono", size: 8.5, lead: 12.5, x: LEFT + 10, width: WIDTH - 20, code: true, tag: "Code" };

/** The site's title bar: [■]=====  title  ===== */
function bar(w: Writer, title: string, tag = "H2") {
  w.need(80);
  const st: TextStyle = { ...LABEL, size: 10, lead: 16, tag };
  const label = title.toUpperCase();
  const tw = [...label].length * MONO_ADVANCE * st.size;
  w.art((d) => {
    const y = w.y + 8;
    d.lineWidth(1).rect(LEFT + 0.5, y - 5, 10, 10).stroke("black");
    d.rect(LEFT + 3, y - 2.5, 5, 5).fill("black");
    d.moveTo(LEFT + 28 + tw, y - 1.75).lineTo(LEFT + WIDTH, y - 1.75).moveTo(LEFT + 28 + tw, y + 1.75).lineTo(LEFT + WIDTH, y + 1.75).stroke("black");
  });
  w.text(label, { ...st, x: LEFT + 19, width: WIDTH - 19 });
  w.y += 10;
}

/** Severity by shape as well as word, as on the site. */
function shape(d: PDFKit.PDFDocument, s: Severity, x: number, y: number) {
  if (s === "critical") d.polygon([x, y + 4], [x + 4, y - 4], [x + 8, y + 4]);
  else if (s === "serious") d.polygon([x, y], [x + 4, y - 4.5], [x + 8, y], [x + 4, y + 4.5]);
  else d.circle(x + 4, y, 3.8);
  d.fill("black");
}

function codeBlock(w: Writer, label: string, code: string, filled = false) {
  w.need(20 + 16 + CODE.lead * 2);
  w.art((d) => {
    d.lineWidth(0.75).rect(LEFT, w.y, WIDTH, 18);
    if (filled) d.fillAndStroke("black", "black");
    else d.stroke("black");
  });
  w.textAt(label.toUpperCase(), w.y + 2.5, { ...LABEL, x: LEFT + 10, width: WIDTH - 20, color: filled ? "white" : "black" });
  w.y += 18;
  w.text(code, CODE, (top, h) => w.art((d) => d.lineWidth(0.75).rect(LEFT, top, WIDTH, h).stroke("black")));
  w.y += 8;
}

function problem(w: Writer, p: Problem, t: ReportText, outline: PDFKit.PDFOutline) {
  const head: TextStyle = { face: "sansBold", size: 14, lead: 18, tag: "H3", after: 8 };
  const title = `${p.number}. ${p.title}`;
  // Keep the heading with the start of its explanation.
  w.need(13 + w.lines(title, head).length * head.lead + 60);
  outline.addItem(clean(title));
  w.art((d) => shape(d, p.severity, LEFT, w.y + 6.5));
  w.text([t.severity[p.severity], t.category[p.category], p.reference].filter(Boolean).join(" · ").toUpperCase(), { ...LABEL, x: LEFT + 14, width: WIDTH - 14, after: 2 });
  w.text(title, head);

  const section = (label: string, body: string, st = BODY) => {
    w.need(LABEL.lead + st.lead * 2);
    w.text(label.toUpperCase(), LABEL);
    w.text(body, st);
  };
  if (p.fix) {
    section(t.whatsWrong, p.fix.whatsWrong);
    section(t.whyItMatters, p.fix.whyItMatters);
    section(t.whoItAffects, p.fix.whoItAffects);
  } else {
    w.text(t.noFix, BODY);
  }
  section(t.where, p.where?.map((x) => (x === "/" ? `/ (${t.homePage})` : x)).join("\n") ?? t.wholeSite, { ...META, after: 8 });
  if (p.evidence.length) codeBlock(w, t.onYourSite, p.evidence.join("\n\n"));
  if (p.fix) {
    codeBlock(w, `− ${t.before}`, p.fix.before);
    codeBlock(w, `+ ${t.after}`, p.fix.after, true);
  }
  if (p.helpUrl) {
    w.need(LABEL.lead + META.lead * 2);
    w.text(t.moreGuidance.toUpperCase(), LABEL);
    w.link(p.helpUrl, { ...META, after: 8 });
  }
  w.y += 14;
}

function scores(w: Writer, r: FixReport, t: ReportText) {
  const gap = 8;
  const cell = (WIDTH - gap * 4) / 5;
  const h = 74;
  const top = w.y;
  const cells = [
    { label: t.overall.toUpperCase(), big: r.grade, small: `${r.overall} / 100`, filled: true },
    ...CATEGORIES.map((c) => ({ label: t.category[c].toUpperCase(), big: r.scores[c] == null ? "–" : String(r.scores[c]), small: r.scores[c] == null ? t.notMeasured : "/ 100", filled: false })),
  ];
  cells.forEach((c, i) => {
    const x = LEFT + i * (cell + gap);
    w.art((d) => {
      d.lineWidth(1).rect(x, top, cell, h);
      if (c.filled) d.fillAndStroke("black", "black");
      else d.stroke("black");
    });
    const color = c.filled ? "white" : "black";
    const at = { x: x + 9, width: cell - 14, color };
    w.textAt(c.label, top + 7, { ...LABEL, size: 8, ...at });
    w.textAt(c.big, top + 21, { face: "sansBold", size: 28, lead: 32, ...at });
    w.textAt(c.small, top + 54, { ...META, ...at });
  });
  w.y = top + h + 14;
}

export async function renderPdf(r: FixReport): Promise<Buffer> {
  const t = REPORT_TEXT[r.lang];
  const w = new Writer(t.title(r.host), r.finished, r.lang);
  const { outline } = w.doc;

  w.text(t.kicker(r.reference).toUpperCase(), { ...LABEL, after: 6 });
  w.text(r.host.toUpperCase(), { face: "sansBold", size: 28, lead: 32, tag: "H1", after: 4 });
  w.text(`${r.url}\n${fmtDateTime(r.finished, r.lang)}`, { ...META, after: 16 });
  scores(w, r, t);

  outline.addItem(t.summary);
  bar(w, t.summary);
  for (const s of r.summary) w.text(s, { ...BODY, size: 11.5, lead: 17 });
  w.y += 6;
  for (const c of CATEGORIES) w.text(`${t.category[c]}: ${t.categoryMeaning[c]}${c === "performance" && r.vitals ? ` ${r.vitals}` : ""}`, { ...BODY, after: 3 });
  w.y += 14;

  if (r.problems.length) {
    outline.addItem(t.inOrder);
    bar(w, t.inOrder);
    for (const p of r.problems) {
      const st: TextStyle = { ...BODY, x: LEFT + 40, width: WIDTH - 40 - 170, after: 4 };
      w.need(w.lines(p.title, st).length * st.lead);
      const { y } = w;
      w.art((d) => shape(d, p.severity, LEFT, y + 7.5));
      w.textAt(String(p.number), y + 1, { ...META, x: LEFT + 16, width: 24 });
      w.text(p.title, st);
      w.textAt(`${t.severity[p.severity]} · ${t.category[p.category]}`, y + 1, { ...META, x: LEFT + WIDTH - 155, width: 155 });
    }
    w.y += 14;

    for (const s of SEVERITIES) {
      const group = r.problems.filter((p) => p.severity === s);
      if (!group.length) continue;
      if (s === r.problems[0]!.severity) w.newPage(); // the fixes start on a page of their own
      else w.need(220);
      const heading = `${t.severity[s]} (${group.length})`;
      bar(w, heading);
      w.text(t.severityMeaning[s], { ...BODY, after: s === r.problems[0]!.severity ? 6 : 16 });
      if (s === r.problems[0]!.severity) w.text(t.exampleNote, { ...BODY, after: 16 });
      const item = outline.addItem(heading);
      for (const p of group) problem(w, p, t, item);
    }
  }

  outline.addItem(t.about);
  bar(w, t.about);
  w.text(t.pagesChecked.toUpperCase(), LABEL);
  w.text(r.pages.map((p) => `${p.path}${p.error ? `: ${t.pageError(p.error)}` : ""}`).join("\n") || t.none, { ...META, after: 10 });
  w.text(t.limits, BODY);
  if (w.hidText) w.text(t.hiddenCharacters(NOT_SHOWN), BODY);

  return w.finish(`${r.host} · ${r.reference}`);
}
