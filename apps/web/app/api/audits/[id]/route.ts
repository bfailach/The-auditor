import { NextResponse } from "next/server";
import { cancelAudit, getAudit } from "@/lib/audits";
import { visitorHash } from "@/lib/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Live status for the progress screen, polled every 2 seconds. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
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
      log: a.log,
      partial: a.partial,
      error: a.error,
      startedAt: a.started_at,
    },
    { headers: { "cache-control": "no-store" } },
  );
}

/** Cancel a queued or running audit (the worker checks between pages). */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!(await cancelAudit(id, visitorHash(req.headers))))
    return NextResponse.json({ error: "Only the person who started an audit can cancel it, and only while it runs." }, { status: 403 });
  return new NextResponse(null, { status: 204 });
}
