import { describe, expect, it } from "vitest";
import { tunnel } from "../components/Engine";

describe("engine tunnel", () => {
  it("loops without a jump", () => {
    expect(tunnel(9)).toEqual(tunnel(0));
  });

  it("keeps the lit tiles of each check on its own side", () => {
    const side = (d: string) => d.match(/-?[\d.]+ -?[\d.]+/g)!.map((p) => p.split(" ").map(Number) as [number, number]);
    for (let phase = 0; phase < 9; phase += 0.25) {
      const [a11y, perf, sec, seo] = tunnel(phase).tiles.map(side);
      for (const [x] of [...a11y!, ...sec!]) expect(x).toBeLessThanOrEqual(360);
      for (const [x] of [...perf!, ...seo!]) expect(x).toBeGreaterThanOrEqual(360);
      for (const [, y] of [...a11y!, ...perf!]) expect(y).toBeLessThanOrEqual(260);
      for (const [, y] of [...sec!, ...seo!]) expect(y).toBeGreaterThanOrEqual(260);
    }
  });
});
