import { describe, expect, it } from "vitest";
import { sandboxMode } from "../src/audit/browser.ts";
import { FindingSet } from "../src/audit/findings.ts";
import { readAxeViolations, readPageFacts } from "../src/audit/in-page.ts";

describe("readPageFacts: the audited page controls this data", () => {
  it.each([null, undefined, "text", 5, [], { links: "x", libraries: {}, h1Count: "9", title: {} }])("survives %j", (raw) => {
    const f = readPageFacts(raw);
    expect(f.links).toEqual([]);
    expect(f.libraries).toEqual([]);
    expect(f.title).toBeNull();
    expect(f.h1Count).toBe(0);
  });
  it("keeps only real http(s) links", () => {
    const f = readPageFacts({ links: ["https://a.example/x", "javascript:alert(1)", "not a url", 7, `https://a.example/${"y".repeat(3000)}`] });
    expect(f.links).toEqual(["https://a.example/x"]);
  });
  it("caps lengths and drops versions that aren't versions", () => {
    const f = readPageFacts({ title: "t".repeat(1e6), libraries: [["jquery", "3.4.1"], ["jquery", "1 <img onerror=x>"], ["x"]] });
    expect(f.title).toHaveLength(1000);
    expect(f.libraries).toEqual([["jquery", "3.4.1"]]);
  });
});

describe("readAxeViolations: the audited page controls this data too", () => {
  const real = { id: "image-alt", impact: "critical", help: "Images must have alternative text", helpUrl: "https://dequeuniversity.com/rules/axe/4.14/image-alt?application=playwright", tags: ["wcag2a", "wcag111"], nodes: [{ html: "<img>" }, { html: "<img src=x>" }] };
  it("passes a real result unchanged", () => {
    expect(readAxeViolations([real])).toEqual([{ id: "image-alt", impact: "critical", help: real.help, helpUrl: real.helpUrl, tags: real.tags, count: 2, html: ["<img>", "<img src=x>"] }]);
  });
  it.each([null, "x", [null], [{ id: 5 }], [{ id: "a b" }], [{ id: "image-alt", nodes: "x" }]])("drops %j", (raw) => {
    expect(readAxeViolations(raw)).toEqual([]);
  });
  it("caps what a page can invent", () => {
    const [v] = readAxeViolations([{ ...real, help: "h".repeat(1e6), helpUrl: "javascript:alert(1)", nodes: [null, { html: {} }, { html: "x".repeat(1e6) }] }]);
    expect(v).toMatchObject({ helpUrl: undefined, count: 3 });
    expect(v!.help).toHaveLength(200);
    expect(v!.html).toEqual(["x".repeat(400)]);
    expect(readAxeViolations(Array.from({ length: 5000 }, () => real))).toHaveLength(150);
  });
});

describe("FindingSet", () => {
  it("keeps evidence that the database can store", () => {
    const set = new FindingSet();
    set.add({ category: "accessibility", ruleId: "button-name", page: "/", evidence: [`${"a".repeat(399)}🎉`, "b\u0000"] });
    expect(set.list()[0]!.evidence).toEqual(["a".repeat(399), "b"]);
  });
});

describe("sandboxMode", () => {
  it("defaults to auto and rejects typos", () => {
    expect(sandboxMode("")).toBe("auto");
    expect(sandboxMode("require")).toBe("require");
    expect(() => sandboxMode("requird")).toThrow();
  });
});
