import { NextResponse } from "next/server";
import { toLang, translateMessage } from "@auditor/core";
import { cancelAudit, getAudit } from "@/lib/audits";
import { visitorHash } from "@/lib/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const langOf = (req: Request) => toLang(new URL(req.url).searchParams.get("lang"));

/** Live status for the progress screen, polled every 2 seconds. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const lang = langOf(req);
  const a = await getAudit(id);
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(
    {
      id: a.id,
      status: a.status,
      progress: a.progress,
      stage: a.stage,
      pagesDone: a.pages_done,
      pagesTotal: a.pages_total,
      log: a.log.map((line) => ({ ...line, text: translateMessage(line.text, lang) })),
      partial: a.partial,
      error: a.error && translateMessage(a.error, lang),
      startedAt: a.started_at,
    },
    { headers: { "cache-control": "no-store" } },
  );
}

/** Cancel a queued or running audit (the worker checks between pages). */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!(await cancelAudit(id, visitorHash(req.headers))))
    return NextResponse.json({ error: translateMessage("Only the person who started an audit can cancel it, and only while it runs.", langOf(req)) }, { status: 403 });
  return new NextResponse(null, { status: 204 });
}
