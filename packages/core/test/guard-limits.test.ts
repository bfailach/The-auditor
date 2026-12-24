import http from "node:http";
import net from "node:net";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkTarget, isPublicAddress, startGuardProxy, type GuardOptions } from "../src/net/index.ts";

let site: http.Server;
let port: number;

beforeAll(async () => {
  site = http.createServer((req, res) => {
    if (req.url === "/endless") {
      res.writeHead(200);
      const chunk = Buffer.alloc(64 * 1024, "x");
      const pump = () => {
        while (!res.destroyed && res.write(chunk)) {}
      };
      res.on("drain", pump);
      res.on("error", () => {});
      return pump();
    }
    if (req.url === "/silent") return void res.writeHead(200).write("start"); // and never another byte
    res.writeHead(200, { "x-auditor-blocked": "1" }).end("hello");
  });
  await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
  port = (site.address() as AddressInfo).port;
});
afterAll(() => {
  site.closeAllConnections();
  site.close();
});

const start = (o: GuardOptions = {}) => startGuardProxy({ trustedHosts: ["public.test"], resolve: async () => ["127.0.0.1"], ...o });

/** A plain proxied GET. Resolves when the response ends or the connection drops. */
function get(guardPort: number, url: string): Promise<{ status: number; headers: http.IncomingHttpHeaders; bytes: number; cut: boolean }> {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port: guardPort, path: url, agent: false }, (res) => {
      let bytes = 0;
      const done = (cut: boolean) => resolve({ status: res.statusCode!, headers: res.headers, bytes, cut });
      res.on("data", (d) => (bytes += d.length));
      res.on("end", () => done(false));
      res.on("error", () => done(true));
    });
    req.on("error", reject);
  });
}

describe("guard proxy limits", () => {
  it("cuts off a site that never stops sending, and refuses new connections after that", async () => {
    const guard = await start({ maxTotalBytes: 2 * 1024 * 1024 });
    const r = await get(guard.port, `http://public.test:${port}/endless`);
    expect(r.cut).toBe(true);
    expect(guard.stats.bytes).toBeLessThan(4 * 1024 * 1024);
    expect((await get(guard.port, `http://public.test:${port}/`)).status).toBe(403);
    expect(guard.blocked.at(-1)!.kind).toBe("limit");
    await guard.close();
  });

  it("closes a connection that goes quiet", async () => {
    const guard = await start({ idleTimeoutMs: 200 });
    expect((await get(guard.port, `http://public.test:${port}/silent`)).cut).toBe(true);
    await guard.close();
  });

  it("limits how many connections are open at once, and frees them afterwards", async () => {
    const guard = await start({ maxConnections: 3 });
    const tunnel = () =>
      new Promise<{ status: number; socket: net.Socket }>((resolve) => {
        const req = http.request({ host: "127.0.0.1", port: guard.port, method: "CONNECT", path: `public.test:${port}`, agent: false });
        req.on("connect", (res, socket) => resolve({ status: res.statusCode!, socket }));
        req.end();
      });
    const all = await Promise.all(Array.from({ length: 6 }, tunnel));
    expect(all.filter((t) => t.status === 200)).toHaveLength(3);
    for (const t of all) t.socket.destroy();
    await new Promise((r) => setTimeout(r, 100));
    const again = await tunnel();
    expect(again.status).toBe(200);
    again.socket.destroy();
    await guard.close();
  });

  it("keeps the list of refusals short however often a page asks", async () => {
    const guard = await start();
    for (let i = 0; i < 250; i++) await get(guard.port, "http://10.0.0.1/");
    expect(guard.stats.blocked).toBe(250);
    expect(guard.blocked).toHaveLength(200);
    await guard.close();
  });

  it("does not let a site pose as a refusal", async () => {
    const guard = await start();
    const r = await get(guard.port, `http://public.test:${port}/`);
    expect(r.status).toBe(200);
    expect(r.headers["x-auditor-blocked"]).toBeUndefined();
    await guard.close();
  });
});

describe("addresses and names", () => {
  it.each(["::7f00:1", "4000::1", "168.63.129.16", "fec0::1", "64:ff9b:1::a00:1", "3fff::1"])("%s is not a public site", (a) => {
    expect(isPublicAddress(a)).toBe(false);
  });
  it("still accepts ordinary public IPv6", () => {
    expect(isPublicAddress("2606:4700:4700::1111")).toBe(true);
  });
  it("refuses a name if any of its addresses is private", async () => {
    const r = await checkTarget("mixed.example", 443, { resolve: async () => ["93.184.215.14", "10.0.0.5"] });
    expect(r.ok).toBe(false);
  });
  it("connects to the address it checked, so a second DNS answer changes nothing", async () => {
    let calls = 0;
    const r = await checkTarget("rebind.example", 443, { resolve: async () => (calls++ === 0 ? ["93.184.215.14"] : ["127.0.0.1"]) });
    expect(r).toMatchObject({ ok: true, address: "93.184.215.14" });
    expect(calls).toBe(1);
  });
  it("gives up on a resolver that never answers", async () => {
    const r = await checkTarget("slow.example", 443, { resolve: () => new Promise(() => {}), dnsTimeoutMs: 50 });
    expect(r).toMatchObject({ ok: false });
  });
});
