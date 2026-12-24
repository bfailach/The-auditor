import tls from "node:tls";
import http from "node:http";
import { ProxyAgent, fetch as undiciFetch } from "undici";

export interface SafeResponse {
  url: string;
  status: number;
  headers: Headers;
  text: string;
}

/**
 * The worker's own requests (robots.txt, sitemap, exposed-file and link checks) go
 * through the same guard proxy as Chromium, so they get the same address checks on
 * every hop, redirects included.
 */
export function makeSafeFetch(guardUrl: string, userAgent: string) {
  const dispatcher = new ProxyAgent(guardUrl);
  return async function safeFetch(
    url: string,
    init: { method?: "GET" | "HEAD"; timeoutMs?: number; maxBytes?: number; redirect?: "follow" | "manual" } = {},
  ): Promise<SafeResponse> {
    const res = await undiciFetch(url, {
      method: init.method ?? "GET",
      dispatcher,
      redirect: init.redirect ?? "follow",
      headers: { "user-agent": userAgent, accept: "*/*" },
      signal: AbortSignal.timeout(init.timeoutMs ?? 10_000),
    });
    // Over https the guard refuses the tunnel and fetch throws, so this header can only be
    // the guard's own on plain http. On https it would come from the site: ignore it.
    if (res.url.startsWith("http:") && res.headers.get("x-auditor-blocked") === "1") {
      await res.body?.cancel().catch(() => {});
      throw Object.assign(new Error("blocked by the address guard"), { blocked: true });
    }
    let text = "";
    if (init.method !== "HEAD" && res.body) {
      const max = init.maxBytes ?? 256 * 1024;
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (size < max) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
      }
      await reader.cancel().catch(() => {});
      text = Buffer.concat(chunks).toString("utf8").slice(0, max);
    }
    return { url: res.url || url, status: res.status, headers: res.headers as unknown as Headers, text };
  };
}

export type SafeFetch = ReturnType<typeof makeSafeFetch>;

export interface TlsInfo {
  authorized: boolean;
  error: string | null;
  validTo: Date | null;
  issuer: string | null;
}

/** Open a TLS connection through the guard proxy and read the certificate. */
export function inspectTls(guardUrl: string, host: string, port = 443): Promise<TlsInfo> {
  const g = new URL(guardUrl);
  return new Promise((resolve, reject) => {
    const req = http.request({ host: g.hostname, port: Number(g.port), method: "CONNECT", path: `${host}:${port}`, timeout: 10_000 });
    req.once("connect", (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        reject(new Error(`guard refused ${host}`));
        return;
      }
      const t = tls.connect({ socket, servername: host, rejectUnauthorized: false }, () => {
        const cert = t.getPeerCertificate();
        resolve({
          authorized: t.authorized,
          error: t.authorizationError ? String(t.authorizationError) : null,
          validTo: cert?.valid_to ? new Date(cert.valid_to) : null,
          issuer: (cert?.issuer?.O as string) ?? null,
        });
        t.end();
      });
      t.once("error", reject);
      t.setTimeout(10_000, () => t.destroy(new Error("tls timeout")));
    });
    req.once("timeout", () => req.destroy(new Error("timeout")));
    req.once("error", reject);
    req.end();
  });
}
