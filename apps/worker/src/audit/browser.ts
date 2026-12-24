import { chromium, type Browser } from "playwright";

/**
 * Playwright starts Chromium with --no-sandbox unless told otherwise. The audited page is
 * untrusted, so the sandbox is the layer that contains a renderer exploit.
 *
 * AUDITOR_CHROMIUM_SANDBOX:
 *   auto (default)  use the sandbox; if this machine can't provide it (Chromium running as
 *                   root, or a container without user namespaces), warn and go on without
 *   require         refuse to audit without it: set this once the host is known to support it
 *   off             no sandbox: only for auditing your own fixtures
 */
export type SandboxMode = "auto" | "require" | "off";

export function sandboxMode(value = process.env.AUDITOR_CHROMIUM_SANDBOX): SandboxMode {
  if (!value || value === "auto") return "auto";
  if (value === "require" || value === "off") return value;
  // A typo must not quietly weaken the setting.
  throw new Error(`AUDITOR_CHROMIUM_SANDBOX must be auto, require or off, not "${value}"`);
}

export async function launchChromium(args: string[], mode: SandboxMode = sandboxMode()): Promise<Browser> {
  if (mode === "off") return chromium.launch({ args, chromiumSandbox: false });
  try {
    return await chromium.launch({ args, chromiumSandbox: true });
  } catch (e) {
    if (mode === "require") throw e;
    console.warn("WARNING: Chromium's sandbox is not available here, so pages run without it. See AUDITOR_CHROMIUM_SANDBOX in the README.");
    return chromium.launch({ args, chromiumSandbox: false });
  }
}
