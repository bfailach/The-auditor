import { NextResponse } from "next/server";
import { checkTarget, parseAuditUrl } from "@auditor/core/net";
import { createAudit, markLaunchFailed } from "@/lib/audits";
import { config } from "@/lib/config";
import { launchAudit } from "@/lib/launcher";
import { visitorHash } from "@/lib/visitor";

export const runtime = "nodejs";

export async function POST(req: Request) {
  // Requiring JSON means another website can't start audits from a visitor's browser: a
  // cross-origin request with this content type needs a permission this API never gives.
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) {
    return NextResponse.json({ error: "Send JSON like {\"url\": \"https://example.com\"}." }, { status: 415 });
  }
  let body: { url?: unknown } | null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send JSON like {\"url\": \"https://example.com\"}." }, { status: 400 });
  }
  if (typeof body?.url !== "string" || body.url.length > 2000) {
    return NextResponse.json({ error: "Enter a website address." }, { status: 400 });
  }

  // Cheap checks first, then resolve the name. The worker checks again (and on every
  // hop), so this is for quick, friendly feedback, not the only line of defence.
  const policy = { allowPrivate: config.allowPrivate };
  const parsed = parseAuditUrl(body.url, policy);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason }, { status: 400 });
  const port = Number(parsed.url.port || (parsed.url.protocol === "https:" ? 443 : 80));
  const target = await checkTarget(parsed.url.hostname, port, policy);
  if (!target.ok) {
    const reason = /does not resolve/.test(target.reason)
      ? "That address doesn't exist. Check the spelling."
      : "Internal and private addresses can't be audited.";
    return NextResponse.json({ error: reason }, { status: 400 });
  }

  const created = await createAudit(parsed.url, visitorHash(req.headers));
  if (!created.ok) return NextResponse.json({ error: created.reason }, { status: created.status });
  try {
    await launchAudit(created.id);
  } catch (e) {
    console.error("launch failed", e);
    await markLaunchFailed(created.id);
    return NextResponse.json({ error: "The audit could not be started. Try again in a minute." }, { status: 503 });
  }
  return NextResponse.json({ id: created.id, report: `/r/${created.id}` }, { status: 201 });
}
