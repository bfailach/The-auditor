import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ProxyAgent, fetch } from "undici";
import { startGuardProxy, type GuardProxy } from "../src/net/index.ts";

// A local server stands in for a public website ("public.test"). Its pages try to reach
// internal addresses; the guard must refuse every one of those hops.
let site: http.Server;
let sitePort: number;
let guard: GuardProxy;

beforeAll(async () => {
  site = http.createServer((req, res) => {
    if (req.url === "/to-metadata") {
      res.writeHead(302, { location: "http://169.254.169.254/computeMetadata/v1/" }).end();
    } else if (req.url === "/to-metadata-name") {
      res.writeHead(302, { location: "http://metadata.google.internal/computeMetadata/v1/" }).end();
    } else if (req.url === "/to-loopback") {
      res.writeHead(302, { location: `http://127.0.0.1:${sitePort}/secret` }).end();
    } else {
      res.writeHead(200, { "content-type": "text/plain" }).end("hello");
    }
  });
  await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
  sitePort = (site.address() as AddressInfo).port;
  guard = await startGuardProxy({
    trustedHosts: ["public.test"],
    resolve: async (h) => (h === "public.test" ? ["127.0.0.1"] : h === "metadata.google.internal" ? ["169.254.169.254"] : []),
  });
});

afterAll(async () => {
  await guard.close();
  site.close();
});

const viaGuard = (url: string) => fetch(url, { dispatcher: new ProxyAgent(guard.url), signal: AbortSignal.timeout(5000) });

/** Blocked means: the tunnel was refused (fetch rejects) or the guard answered 403 itself. */
async function expectBlocked(url: string) {
  const outcome = await viaGuard(url).then(
    (r) => (r.headers.get("x-auditor-blocked") === "1" ? "blocked" : `reached (${r.status})`),
    () => "blocked",
  );
  expect(outcome).toBe("blocked");
}

describe("guard proxy", () => {
  it("lets a public site through", async () => {
    const r = await viaGuard(`http://public.test:${sitePort}/`);
    expect(await r.text()).toBe("hello");
  });
  it("refuses a redirect to the metadata server IP", async () => {
    await expectBlocked(`http://public.test:${sitePort}/to-metadata`);
    expect(guard.blocked.some((b) => b.target.startsWith("169.254.169.254"))).toBe(true);
  });
  it("refuses a redirect to metadata.google.internal", async () => {
    await expectBlocked(`http://public.test:${sitePort}/to-metadata-name`);
    expect(guard.blocked.some((b) => b.target.startsWith("metadata.google.internal"))).toBe(true);
  });
  it("refuses a redirect to loopback", async () => {
    await expectBlocked(`http://public.test:${sitePort}/to-loopback`);
    expect(guard.blocked.some((b) => b.target.startsWith("127.0.0.1"))).toBe(true);
  });
  it("refuses a direct HTTPS tunnel to a private address", async () => {
    await expectBlocked("https://10.0.0.1/");
    expect(guard.blocked.some((b) => b.target === "10.0.0.1:443")).toBe(true);
  });
});
