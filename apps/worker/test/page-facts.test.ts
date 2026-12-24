import { describe, expect, it } from "vitest";
import { sandboxMode } from "../src/audit/browser.ts";
import { readPageFacts } from "../src/audit/in-page.ts";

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

describe("sandboxMode", () => {
  it("defaults to auto and rejects typos", () => {
    expect(sandboxMode("")).toBe("auto");
    expect(sandboxMode("require")).toBe("require");
    expect(() => sandboxMode("requird")).toThrow();
  });
});
