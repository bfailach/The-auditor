import { createHash } from "node:crypto";

/**
 * A stable, anonymous id for rate limiting: sha256 of the visitor's IP and a secret salt.
 * The raw IP is never stored. Behind Cloud Run's front end, the client address is the
 * last entry of X-Forwarded-For (entries before it can be written by the client).
 */
export function visitorHash(headers: Headers): string {
  const xff = headers.get("x-forwarded-for") ?? "";
  const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
  const ip = parts.at(-1) ?? headers.get("x-real-ip") ?? "unknown";
  const salt = process.env.VISITOR_SALT ?? "dev-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}
