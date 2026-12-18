import { describe, expect, it } from "vitest";
import { compareAudits, grade, overallScore, scoreCategories, type Finding } from "../src/index.ts";

const f = (category: Finding["category"], ruleId: string, severity: Finding["severity"]): Finding => ({
  category, ruleId, severity, title: ruleId, pages: ["/"], count: 1, evidence: [],
});

describe("scoring", () => {
  it("takes points off per distinct problem and uses Lighthouse for performance", () => {
    const s = scoreCategories([f("accessibility", "image-alt", "critical"), f("accessibility", "label", "serious"), f("seo", "x", "minor")], 58);
    expect(s).toEqual({ accessibility: 70, performance: 58, security: 100, seo: 97 });
    expect(overallScore(s)).toBe(81);
    expect(grade(81)).toBe("B");
  });
  it("never goes below zero", () => {
    const many = Array.from({ length: 10 }, (_, i) => f("security", `r${i}`, "critical"));
    expect(scoreCategories(many, null).security).toBe(0);
  });
});

describe("compareAudits", () => {
  it("counts fixed and new problems and names the biggest move", () => {
    const before = { findings: [f("accessibility", "image-alt", "critical"), f("performance", "image-delivery-insight", "serious")], scores: { accessibility: 55, performance: 46, security: 70, seo: 84 }, overall: 64 };
    const after = { findings: [f("accessibility", "image-alt", "critical"), f("seo", "seo-broken-links", "serious")], scores: { accessibility: 64, performance: 58, security: 72, seo: 88 }, overall: 71 };
    const c = compareAudits(before, after);
    expect(c.fixed.map((x) => x.ruleId)).toEqual(["image-delivery-insight"]);
    expect(c.added.map((x) => x.ruleId)).toEqual(["seo-broken-links"]);
    expect(c.headline).toBe("1 problem fixed, 1 new, performance up 12 points");
  });
});
