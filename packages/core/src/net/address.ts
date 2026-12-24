import ipaddr from "ipaddr.js";

/**
 * Host names that must never be audited, whatever they resolve to. The metadata
 * server is the classic cloud SSRF target: on Cloud Run it hands out the service
 * account's access token.
 */
const BLOCKED_NAMES = [/^metadata\.google\.internal\.?$/i, /^metadata$/i, /^localhost\.?$/i];
const BLOCKED_SUFFIXES = [".localhost", ".internal", ".local", ".localdomain", ".home.arpa", ".lan", ".corp"];

/** Public-looking addresses that are cloud platform endpoints: Azure's WireServer. */
const BLOCKED_ADDRESSES = new Set(["168.63.129.16"]);

export function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  if (BLOCKED_NAMES.some((re) => re.test(h))) return true;
  return BLOCKED_SUFFIXES.some((s) => h.endsWith(s));
}

/**
 * True only for ordinary public unicast addresses. Everything else is refused:
 * private (10/8, 172.16/12, 192.168/16), loopback, link-local (169.254/16, which
 * holds the metadata server), carrier-grade NAT (100.64/10), multicast, reserved,
 * benchmarking, IPv6 unique-local (fc00::/7) and link-local (fe80::/10), and any
 * IPv6 form that embeds an IPv4 address (mapped, NAT64, 6to4, Teredo), which is
 * judged by the IPv4 address it carries or refused outright.
 */
export function isPublicAddress(address: string): boolean {
  let addr: ipaddr.IPv4 | ipaddr.IPv6;
  try {
    addr = ipaddr.parse(address.replace(/^\[|\]$/g, ""));
  } catch {
    return false;
  }
  if (addr.kind() === "ipv6") {
    const v6 = addr as ipaddr.IPv6;
    if (v6.isIPv4MappedAddress()) return isPublicAddress(v6.toIPv4Address().toString());
    // Global unicast is 2000::/3. Anything outside it (IPv4-compatible ::7f00:1, for
    // example, which the library still calls "unicast") is not a public site.
    return v6.range() === "unicast" && (v6.parts[0]! & 0xe000) === 0x2000;
  }
  return addr.range() === "unicast" && !BLOCKED_ADDRESSES.has(addr.toString());
}

export function isIpLiteral(host: string): boolean {
  return ipaddr.isValid(host.replace(/^\[|\]$/g, ""));
}
