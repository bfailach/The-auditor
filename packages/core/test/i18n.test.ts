import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findingTitle, FIXES, getFix, translateEvidence, translateMessage, VULNERABLE_LIBRARIES } from "../src/index.ts";
import { AXE_TITLES_ES, FIXES_ES } from "../src/fixes/library.es.ts";
import { EVIDENCE_ES, LIBRARY_RISKS_ES, MESSAGES_ES } from "../src/i18n/messages.ts";

const root = path.resolve(import.meta.dirname, "../../..");
const files = (dir: string): string[] =>
  readdirSync(path.join(root, dir), { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(root, dir, f));
const source = [...files("apps/worker/src"), ...files("packages/core/src/net"), ...files("apps/web/app/api"), path.join(root, "apps/web/lib/audits.ts")]
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

describe("Spanish fix library", () => {
  it("has the same rules as the English one", () => {
    expect(Object.keys(FIXES_ES).sort()).toEqual(Object.keys(FIXES).sort());
  });
  it("only gives axe titles to rules without a hand-written fix", () => {
    expect(Object.keys(AXE_TITLES_ES).filter((r) => r in FIXES)).toEqual([]);
  });
  it("keeps severity, category and reference, and falls back to the English snippet", () => {
    const fix = getFix("target-size", "es")!;
    expect(fix).toMatchObject({ category: "accessibility", reference: "WCAG 2.5.8", before: FIXES["target-size"]!.before });
    expect(fix.whatsWrong).not.toBe(FIXES["target-size"]!.whatsWrong);
    expect(getFix("target-size")).toBe(FIXES["target-size"]);
  });
  it("agrees in number", () => {
    const f = (count: number) => findingTitle({ rule_id: "image-alt", title: "x", count, pages: ["/"] }, "es");
    expect([f(1), f(2)]).toEqual(["1 imagen no tiene descripción de texto", "2 imágenes no tienen descripción de texto"]);
    expect(findingTitle({ rule_id: "tabindex", title: "x", count: 1, pages: ["/"] }, "es")).toBe(AXE_TITLES_ES.tabindex);
    expect(findingTitle({ rule_id: "no-such-rule", title: "Kept", count: 1, pages: ["/"] }, "es")).toBe("Kept");
  });
});

describe("messages in Spanish", () => {
  it("still match the English text in the code", () => {
    // Written with a condition inside, so the whole sentence isn't in the code in one piece.
    const literal = (en: string) => en.split(/\{\w+\}/).map((s) => s.trim()).filter((s) => s.length > 3);
    const pieces: [RegExp, string][] = [
      [/ pages?( to check)?$/, " page"], [/ requests? to private/, " request"],
      [/^(Accessibility|Performance) could/, "could"], [/^80 and 443$/, ' and '], [/no response$/, '"no response"'],
    ];
    const orphans = [...MESSAGES_ES, ...EVIDENCE_ES].map(([en]) => en).filter((en) => !en.startsWith("Est savings")).filter((en) => {
      if (/to the auditor's browser/.test(en)) return !source.includes("to the auditor's browser") || !source.includes(", which usually means it blocks automated visitors");
      const special = pieces.find(([re]) => re.test(en));
      return special ? !source.includes(special[1]) : !literal(en).every((s) => source.includes(s));
    });
    expect(orphans).toEqual([]);
  });

  it("cover every fixed sentence the worker and the API send", () => {
    const sent = [...source.matchAll(/(?:log\("\w+", |AuditRefused\(|reason: |error: )"((?:[^"\\]|\\.)+)"/g)].map((m) => m[1]!);
    expect(sent.length).toBeGreaterThan(20);
    const internal = /^(Send JSON|Not found|DNS timeout)/;
    expect(sent.filter((s) => !internal.test(s) && translateMessage(s, "es") === s)).toEqual([]);
  });

  it("fill in the details, inside one another too", () => {
    expect(translateMessage("Refused: a.example points to a private or internal address (10.0.0.1).", "es")).toBe(
      "Rechazada: a.example apunta a una dirección privada o interna (10.0.0.1).",
    );
    expect(translateMessage("Couldn't check /menu: Reading the page took longer than 15 s", "es")).toBe(
      "No se pudo revisar /menu: La lectura de la página tardó más de 15 s",
    );
    expect(translateMessage("Found 1 linked page to check", "es")).toBe("Se encontró 1 página enlazada para revisar");
    expect(translateMessage("net::ERR_ABORTED", "es")).toBe("net::ERR_ABORTED");
    expect(translateMessage("Cancelled.", "en")).toBe("Cancelled.");
  });

  it("translate the auditor's words in evidence and leave the site's code alone", () => {
    expect(translateEvidence('"Home" (4 characters)', "es")).toBe('"Home" (4 caracteres)');
    expect(translateEvidence('<img src="/a.png">', "es")).toBe('<img src="/a.png">');
    const v = VULNERABLE_LIBRARIES.lodash![0]!;
    expect(translateEvidence(`lodash 4.0.0: ${v.summary} (${v.advisory}); fixed in ${v.fixedIn}`, "es")).toBe(
      "lodash 4.0.0: inyección de comandos mediante template (CVE-2021-23337); corregido en 4.17.21",
    );
    const summaries = Object.values(VULNERABLE_LIBRARIES).flat().map((x) => x.summary);
    expect(summaries.filter((s) => !LIBRARY_RISKS_ES[s])).toEqual([]);
  });
});
