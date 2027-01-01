import { describe, expect, it } from "vitest";
import { storable } from "../src/index.ts";

describe("storable", () => {
  it("never leaves half an emoji where it cuts", () => {
    expect(storable("ab🎉", 3)).toBe("ab");
    expect(storable("ab🎉", 4)).toBe("ab🎉");
    expect(storable("\udf89ab\ud83c", 10)).toBe("ab");
  });
  it("drops NUL and accepts anything", () => {
    expect(storable("a\u0000b", 10)).toBe("ab");
    expect(storable(undefined, 10)).toBe("");
    expect(storable(12, 10)).toBe("12");
  });
});
