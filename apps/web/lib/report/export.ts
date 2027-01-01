import type { Lang } from "@auditor/core";
import { getReport, shortId } from "../audits";
import { renderMarkdown } from "./markdown";
import { buildReport, reportFilename } from "./model";
import { renderPdf } from "./pdf";

export type ExportFormat = "pdf" | "md";
export interface ExportFile { name: string; body: Uint8Array<ArrayBuffer> | string }

/**
 * Drawing a PDF keeps the processor busy for up to a few seconds, and anyone with a link can
 * ask for one. So PDFs are drawn one at a time, a few may wait, and the latest are kept: a
 * finished report never changes.
 */
const KEPT = 12;
const WAITING = 6;

export class TooBusy extends Error {}

const kept = new Map<string, Promise<ExportFile>>();
let waiting = 0;
let turn: Promise<unknown> = Promise.resolve();

/** Runs `make` after those before it, or refuses at once if too many are waiting. */
export function inTurn<T>(make: () => Promise<T>): Promise<T> {
  if (waiting >= WAITING) return Promise.reject(new TooBusy());
  waiting++;
  const mine = turn.then(make).finally(() => waiting--);
  turn = mine.catch(() => {});
  return mine;
}

/** The latest files by key. A failed one is forgotten, so the next request tries again. */
export function remember<T>(files: Map<string, Promise<T>>, key: string, make: () => Promise<T>, most = KEPT): Promise<T> {
  const old = files.get(key);
  if (old) {
    files.delete(key);
    files.set(key, old);
    return old;
  }
  const made = make();
  files.set(key, made);
  made.catch(() => files.get(key) === made && files.delete(key));
  if (files.size > most) files.delete(files.keys().next().value!);
  return made;
}

/** The report of a finished audit as a file. */
export function exportReport(data: NonNullable<Awaited<ReturnType<typeof getReport>>>, format: ExportFormat, lang: Lang): Promise<ExportFile> {
  const report = () => buildReport(data, shortId(data.audit.id), lang);
  if (format === "md") {
    const r = report();
    return Promise.resolve({ name: reportFilename(r, "md"), body: renderMarkdown(r) });
  }
  return remember(kept, `${data.audit.id}:${lang}`, () =>
    inTurn(async () => {
      const r = report();
      return { name: reportFilename(r, "pdf"), body: new Uint8Array(await renderPdf(r)) };
    }));
}
