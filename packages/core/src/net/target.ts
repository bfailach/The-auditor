import { lookup } from "node:dns/promises";
import { isBlockedHostname, isIpLiteral, isPublicAddress } from "./address.ts";

export type Resolver = (hostname: string) => Promise<string[]>;

export const systemResolver: Resolver = async (hostname) => {
  const res = await lookup(hostname, { all: true, verbatim: true });
  return res.map((r) => r.address);
};

export interface TargetPolicy {
  /** Development only: allow private and loopback addresses (benchmark fixtures). */
  allowPrivate?: boolean;
  /** Ports a page may reach. Default 80 and 443. */
  allowedPorts?: number[];
  resolve?: Resolver;
  /** How long a DNS lookup may take. Default 10 seconds. */
  dnsTimeoutMs?: number;
  /** Tests only: names that skip the private-address rule (they stand in for public sites). */
  trustedHosts?: string[];
}

export type TargetCheck =
  | { ok: true; address: string; addresses: string[] }
  | { ok: false; reason: string };

/** A resolver that hangs must not hold a connection open. */
function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("DNS timeout")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/**
 * Resolve, then check. The caller must then connect to `address` (the checked IP),
 * not to the name again, or a DNS answer that changes between the check and the
 * connection (DNS rebinding) could slip past.
 */
export async function checkTarget(hostname: string, port: number, policy: TargetPolicy = {}): Promise<TargetCheck> {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (policy.trustedHosts?.includes(host.toLowerCase())) {
    const addresses = await (policy.resolve ?? systemResolver)(host);
    return { ok: true, address: addresses[0]!, addresses };
  }
  const ports = policy.allowedPorts ?? [80, 443];
  if (!policy.allowPrivate && !ports.includes(port)) {
    return { ok: false, reason: `port ${port} is not allowed (only ${ports.join(" and ")})` };
  }
  if (!policy.allowPrivate && isBlockedHostname(host)) {
    return { ok: false, reason: `${host} is an internal name` };
  }
  let addresses: string[];
  if (isIpLiteral(host)) {
    addresses = [host];
  } else {
    try {
      addresses = await withDeadline((policy.resolve ?? systemResolver)(host), policy.dnsTimeoutMs ?? 10_000);
    } catch {
      return { ok: false, reason: `${host} does not resolve` };
    }
  }
  if (addresses.length === 0) return { ok: false, reason: `${host} does not resolve` };
  if (!policy.allowPrivate) {
    const bad = addresses.find((a) => !isPublicAddress(a));
    if (bad) return { ok: false, reason: `${host} points to a private or internal address (${bad})` };
  }
  return { ok: true, address: addresses[0]!, addresses };
}

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };

/** Normalise what a visitor typed and apply the cheap checks that need no DNS. */
export function parseAuditUrl(
  input: string,
  policy: Pick<TargetPolicy, "allowPrivate" | "allowedPorts" | "trustedHosts"> = {},
): UrlCheck {
  let raw = input.trim();
  if (!raw) return { ok: false, reason: "Enter a website address." };
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `https://${raw}`;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "That doesn't look like a website address." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "Only http and https addresses can be audited." };
  }
  if (url.username || url.password) {
    return { ok: false, reason: "Addresses with a user name or password can't be audited." };
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (policy.trustedHosts?.includes(host.toLowerCase())) {
    url.hash = "";
    return { ok: true, url };
  }
  if (!host.includes(".") && !isIpLiteral(host) && !policy.allowPrivate) {
    return { ok: false, reason: "Use a full public address such as example.com." };
  }
  const port = Number(url.port || (url.protocol === "https:" ? 443 : 80));
  const ports = policy.allowedPorts ?? [80, 443];
  if (!policy.allowPrivate && !ports.includes(port)) {
    return { ok: false, reason: "Only the standard web ports (80 and 443) can be audited." };
  }
  if (!policy.allowPrivate && isBlockedHostname(host)) {
    return { ok: false, reason: "Internal and private addresses can't be audited." };
  }
  if (!policy.allowPrivate && isIpLiteral(host) && !isPublicAddress(host)) {
    return { ok: false, reason: "Internal and private addresses can't be audited." };
  }
  url.hash = "";
  return { ok: true, url };
}
