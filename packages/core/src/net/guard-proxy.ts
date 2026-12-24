import http from "node:http";
import net from "node:net";
import { checkTarget, type TargetPolicy } from "./target.ts";

/**
 * A tiny forward proxy that every byte the audit sends must pass through: Chromium
 * (all tabs, including the one Lighthouse opens, redirects, subresources, workers and
 * WebSockets) and the worker's own fetches. For each new connection it resolves the
 * host, refuses private and internal addresses, then connects to the IP it checked.
 * Checking at this single choke point is what makes "check every hop" hold.
 */
export interface GuardOptions extends TargetPolicy {
  /**
   * Development only: chain through another HTTP proxy (e.g. a corporate or sandbox
   * egress proxy). The guard still checks every host first, but the upstream proxy
   * then resolves the name again, so DNS-rebinding protection is weaker. Never set
   * in production.
   */
  upstreamProxy?: string;
  connectTimeoutMs?: number;
  /** Most bytes one audit may download in total. Past it, every connection is closed. Default 300 MB. */
  maxTotalBytes?: number;
  /** Most connections open at once. Default 256. */
  maxConnections?: number;
  /** A connection with no traffic for this long is closed. Default 60 seconds. */
  idleTimeoutMs?: number;
}

/** A page can ask for a blocked address in a loop: keep a sample, count the rest. */
const MAX_BLOCKED_ENTRIES = 200;

export interface BlockedRequest {
  target: string;
  reason: string;
  kind: "private" | "unresolved" | "port" | "limit";
}

export interface GuardProxy {
  port: number;
  url: string;
  blocked: BlockedRequest[];
  stats: { connections: number; bytes: number; blocked: number };
  close(): Promise<void>;
}

function splitHostPort(authority: string, defaultPort: number): { host: string; port: number } {
  const m = authority.match(/^\[([^\]]+)\](?::(\d+))?$/) ?? authority.match(/^([^:]+)(?::(\d+))?$/);
  if (!m) throw new Error(`bad authority ${authority}`);
  return { host: m[1]!, port: m[2] ? Number(m[2]) : defaultPort };
}

function connectUpstream(upstream: URL, host: string, port: number, timeoutMs: number): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: upstream.hostname,
      port: Number(upstream.port || 80),
      method: "CONNECT",
      path: `${host.includes(":") ? `[${host}]` : host}:${port}`,
      headers: { host: `${host}:${port}` },
      timeout: timeoutMs,
    });
    req.once("connect", (res, socket) => {
      if (res.statusCode === 200) resolve(socket);
      else {
        socket.destroy();
        reject(new Error(`upstream proxy refused ${host}:${port} (${res.statusCode})`));
      }
    });
    req.once("timeout", () => req.destroy(new Error("upstream proxy timeout")));
    req.once("error", reject);
    req.end();
  });
}

function connectDirect(address: string, port: number, timeoutMs: number): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    const sock = net.connect({ host: address, port });
    const timer = setTimeout(() => sock.destroy(new Error("connect timeout")), timeoutMs);
    sock.once("connect", () => {
      clearTimeout(timer);
      resolve(sock);
    });
    sock.once("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
  });
}

export async function startGuardProxy(opts: GuardOptions = {}): Promise<GuardProxy> {
  const blocked: BlockedRequest[] = [];
  const stats = { connections: 0, bytes: 0, blocked: 0 };
  const maxTotalBytes = opts.maxTotalBytes ?? 300 * 1024 * 1024;
  const maxConnections = opts.maxConnections ?? 256;
  const idleTimeoutMs = opts.idleTimeoutMs ?? 60_000;
  let openUpstream = 0;
  const timeoutMs = opts.connectTimeoutMs ?? 15_000;
  const upstream = opts.upstreamProxy ? new URL(opts.upstreamProxy) : null;
  const sockets = new Set<net.Socket>();

  function refuse(host: string, port: number, reason: string, kind: BlockedRequest["kind"]): never {
    stats.blocked++;
    if (blocked.length < MAX_BLOCKED_ENTRIES) blocked.push({ target: `${host}:${port}`, reason, kind });
    throw Object.assign(new Error(reason), { blocked: true });
  }

  function countBytes(chunk: Buffer) {
    stats.bytes += chunk.length;
    if (stats.bytes > maxTotalBytes) for (const s of sockets) s.destroy();
  }

  async function open(host: string, port: number): Promise<net.Socket> {
    if (stats.bytes > maxTotalBytes) refuse(host, port, "the audit's download limit was reached", "limit");
    if (openUpstream >= maxConnections) refuse(host, port, "too many connections at once", "limit");
    openUpstream++; // reserved before the lookup, so a burst can't slip past the limit
    try {
      const sock = await openChecked(host, port);
      sock.once("close", () => openUpstream--);
      return sock;
    } catch (e) {
      openUpstream--;
      throw e;
    }
  }

  async function openChecked(host: string, port: number): Promise<net.Socket> {
    const check = await checkTarget(host, port, opts);
    if (!check.ok) {
      const kind = /does not resolve/.test(check.reason) ? "unresolved" : /^port/.test(check.reason) ? "port" : "private";
      refuse(host, port, check.reason, kind);
    }
    stats.connections++;
    const sock = upstream
      ? await connectUpstream(upstream, host, port, timeoutMs)
      : await connectDirect(check.address, port, timeoutMs);
    sockets.add(sock);
    sock.once("close", () => sockets.delete(sock));
    sock.on("data", countBytes);
    sock.setTimeout(idleTimeoutMs, () => sock.destroy(new Error("idle timeout")));
    return sock;
  }

  const server = http.createServer(async (req, res) => {
    // Plain-HTTP proxying: the request line carries an absolute URL.
    let target: URL;
    try {
      target = new URL(req.url ?? "");
      if (target.protocol !== "http:") throw new Error("only http in absolute form");
    } catch {
      res.writeHead(400).end("absolute http URL required");
      return;
    }
    const { host, port } = splitHostPort(target.host, 80);
    let sock: net.Socket;
    try {
      sock = await open(host, port);
    } catch (e: any) {
      res.writeHead(e?.blocked ? 403 : 502, { "content-type": "text/plain", "x-auditor-blocked": e?.blocked ? "1" : "0" });
      res.end(String(e?.message ?? e));
      return;
    }
    const headers: http.OutgoingHttpHeaders = { ...req.headers, host: target.host, connection: "close" };
    delete headers["proxy-connection"];
    delete headers["proxy-authorization"];
    const out = http.request({
      method: req.method,
      path: target.pathname + target.search,
      headers,
      createConnection: () => sock,
    });
    out.on("response", (up) => {
      // Only the guard may set this header: a site must not be able to pose as a refusal.
      const { "x-auditor-blocked": _spoofed, ...upHeaders } = up.headers;
      res.writeHead(up.statusCode ?? 502, upHeaders);
      up.on("error", () => res.destroy());
      up.pipe(res);
    });
    res.on("close", () => sock.destroy());
    out.on("error", () => {
      // Cut off half way: drop the connection, so a truncated file can't pass for a whole one.
      if (res.headersSent) res.destroy();
      else res.writeHead(502).end();
    });
    req.pipe(out);
  });

  server.on("connect", async (req, client: net.Socket, head) => {
    sockets.add(client);
    client.once("close", () => sockets.delete(client));
    client.on("error", () => {});
    let host: string, port: number;
    try {
      ({ host, port } = splitHostPort(req.url ?? "", 443));
    } catch {
      client.end("HTTP/1.1 400 Bad Request\r\n\r\n");
      return;
    }
    let up: net.Socket;
    try {
      up = await open(host, port);
    } catch (e: any) {
      client.end(`HTTP/1.1 ${e?.blocked ? "403 Forbidden" : "502 Bad Gateway"}\r\nx-auditor-blocked: ${e?.blocked ? 1 : 0}\r\n\r\n`);
      return;
    }
    up.on("error", () => client.destroy());
    client.on("error", () => up.destroy());
    client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    if (head?.length) up.write(head);
    up.pipe(client);
    client.pipe(up);
  });

  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as net.AddressInfo).port;
  return {
    port,
    url: `http://127.0.0.1:${port}`,
    blocked,
    stats,
    close: () =>
      new Promise((resolve) => {
        for (const s of sockets) s.destroy();
        server.close(() => resolve());
      }),
  };
}
