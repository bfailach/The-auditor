import { grade } from "@auditor/core";
import { describe, expect, it } from "vitest";
import { moodFor } from "../components/Portrait";

describe("portrait", () => {
  it("has its own expression for every grade the scoring can give", () => {
    const grades = new Set(Array.from({ length: 101 }, (_, score) => grade(score)));
    for (const g of grades) expect(moodFor(g)).toBe(g);
  });

  it("keeps a straight face without a known grade", () => {
    for (const g of [null, undefined, "", "E", "toString"]) expect(moodFor(g)).toBe("neutral");
  });
});
