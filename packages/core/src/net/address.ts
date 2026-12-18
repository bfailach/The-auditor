import ipaddr from "ipaddr.js";

/**
 * Host names that must never be audited, whatever they resolve to. The metadata
 * server is the classic cloud SSRF target: on Cloud Run it hands out the service
 * account's access token.
 */
const BLOCKED_NAMES = [/^metadata\.google\.internal\.?$/i, /^metadata$/i, /^localhost\.?$/i];
const BLOCKED_SUFFIXES = [".localhost", ".internal", ".local", ".localdomain", ".home.arpa", ".lan", ".corp"];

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
    return v6.range() === "unicast";
  }
  return addr.range() === "unicast";
}

export function isIpLiteral(host: string): boolean {
  return ipaddr.isValid(host.replace(/^\[|\]$/g, ""));
}
