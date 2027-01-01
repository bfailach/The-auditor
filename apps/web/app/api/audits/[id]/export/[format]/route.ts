import { toLang } from "@auditor/core";
import { getReport } from "@/lib/audits";
import { exportReport, TooBusy } from "@/lib/report/export";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES = { pdf: "application/pdf", md: "text/markdown; charset=utf-8" };

/** The report as a file: /api/audits/<id>/export/pdf or .../md, with an optional ?lang=. Like the page, anyone with the link can open it. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string; format: string }> }) {
  const { id, format } = await ctx.params;
  if (format !== "pdf" && format !== "md") return new Response("Not found", { status: 404 });
  const data = await getReport(id);
  if (!data) return new Response("Not found", { status: 404 });
  if (data.audit.status !== "done") return new Response("This audit has no finished report.", { status: 409 });

  try {
    const file = await exportReport(data, format, toLang(new URL(req.url).searchParams.get("lang")));
    return new Response(file.body, {
      headers: {
        "content-type": TYPES[format],
        "content-disposition": `attachment; filename="${file.name}"`,
        "cache-control": "private, no-store",
        "x-robots-tag": "noindex, nofollow",
      },
    });
  } catch (e) {
    if (!(e instanceof TooBusy)) throw e;
    return new Response("Too many reports are being prepared. Try again in a few seconds.", { status: 503, headers: { "retry-after": "10" } });
  }
}
