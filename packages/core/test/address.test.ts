import { describe, expect, it } from "vitest";
import { checkTarget, isPublicAddress, parseAuditUrl } from "../src/net/index.ts";

describe("isPublicAddress", () => {
  it.each([
    ["93.184.216.34", true],
    ["8.8.8.8", true],
    ["2606:4700:4700::1111", true],
    ["127.0.0.1", false],
    ["10.1.2.3", false],
    ["172.16.0.1", false],
    ["172.31.255.255", false],
    ["192.168.1.1", false],
    ["169.254.169.254", false], // cloud metadata server
    ["100.64.0.1", false], // carrier-grade NAT
    ["0.0.0.0", false],
    ["255.255.255.255", false],
    ["224.0.0.1", false],
    ["198.18.0.1", false], // benchmarking
    ["::1", false],
    ["fc00::1", false],
    ["fd00:ec2::254", false], // AWS metadata over IPv6
    ["fe80::1", false],
    ["::ffff:127.0.0.1", false], // IPv4-mapped loopback
    ["::ffff:169.254.169.254", false],
    ["::ffff:8.8.8.8", true],
    ["64:ff9b::a9fe:a9fe", false], // NAT64 form of 169.254.169.254
    ["2002:a9fe:a9fe::", false], // 6to4 form
    ["not-an-ip", false],
  ])("%s → %s", (ip, expected) => {
    expect(isPublicAddress(ip)).toBe(expected);
  });
});

describe("parseAuditUrl", () => {
  it("adds https:// when missing", () => {
    const r = parseAuditUrl("example.com");
    expect(r.ok && r.url.href).toBe("https://example.com/");
  });
  it.each([
    ["ftp://example.com", "Only http and https"],
    ["file:///etc/passwd", "Only http and https"],
    ["javascript:alert(1)", "doesn't look like"],
    ["https://user:pw@example.com", "user name or password"],
    ["http://localhost:3000", "full public address"],
    ["http://shop.localhost", "Internal and private"],
    ["http://localhost", "full public address"],
    ["http://127.0.0.1", "Internal and private"],
    ["http://2130706433", "Internal and private"], // 127.0.0.1 written as a number
    ["http://0x7f.1", "Internal and private"],
    ["http://[::1]/", "Internal and private"],
    ["http://169.254.169.254/latest/meta-data/", "Internal and private"],
    ["http://metadata.google.internal/computeMetadata/v1/", "Internal and private"],
    ["http://printer.local", "Internal and private"],
    ["https://example.com:8443", "web ports"],
  ])("refuses %s", (input, why) => {
    const r = parseAuditUrl(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain(why);
  });
});

describe("checkTarget", () => {
  const resolver = (map: Record<string, string[]>) => async (h: string) => {
    if (!map[h]) throw new Error("ENOTFOUND");
    return map[h]!;
  };
  it("accepts a name that resolves only to public addresses", async () => {
    const r = await checkTarget("shop.example", 443, { resolve: resolver({ "shop.example": ["93.184.216.34"] }) });
    expect(r).toMatchObject({ ok: true, address: "93.184.216.34" });
  });
  it("refuses a public-looking name that resolves to the metadata server", async () => {
    const r = await checkTarget("evil.example", 80, { resolve: resolver({ "evil.example": ["169.254.169.254"] }) });
    expect(r.ok).toBe(false);
  });
  it("refuses when any one of several answers is private", async () => {
    const r = await checkTarget("mixed.example", 443, { resolve: resolver({ "mixed.example": ["93.184.216.34", "10.0.0.5"] }) });
    expect(r.ok).toBe(false);
  });
  it("refuses metadata.google.internal by name, before resolving", async () => {
    const r = await checkTarget("metadata.google.internal", 80, { resolve: async () => ["93.184.216.34"] });
    expect(r.ok).toBe(false);
  });
  it("refuses other ports", async () => {
    const r = await checkTarget("shop.example", 22, { resolve: resolver({ "shop.example": ["93.184.216.34"] }) });
    expect(r.ok).toBe(false);
  });
  it("refuses names that don't resolve", async () => {
    const r = await checkTarget("nope.example", 443, { resolve: resolver({}) });
    expect(r.ok).toBe(false);
  });
});
