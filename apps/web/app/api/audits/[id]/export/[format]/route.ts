import { getReport, shortId } from "@/lib/audits";
import { renderMarkdown } from "@/lib/report/markdown";
import { buildReport, reportFilename } from "@/lib/report/model";
import { renderPdf } from "@/lib/report/pdf";
import { isReportLang } from "@/lib/report/text";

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

  const lang = new URL(req.url).searchParams.get("lang");
  const report = buildReport(data, shortId(data.audit.id), isReportLang(lang) ? lang : "en");
  const body = format === "pdf" ? new Uint8Array(await renderPdf(report)) : renderMarkdown(report);
  return new Response(body, {
    headers: {
      "content-type": TYPES[format],
      "content-disposition": `attachment; filename="${reportFilename(report, format)}"`,
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}
