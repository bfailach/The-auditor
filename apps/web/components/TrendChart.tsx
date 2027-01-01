import { CATEGORIES, categoryLabel, type Category, type Lang } from "@auditor/core";
import { dict } from "@/lib/i18n";
import { CAT_COLOR, CAT_DASH, fmtDate, fmtDay } from "@/lib/ui";

export interface TrendPoint {
  date: Date;
  scores: Partial<Record<Category, number>>;
}

/** The drawing. The phone version is narrower, labels line ends with the score only (the legend names them) and dates just the ends. */
function Plot({ points, lang, label, phone = false }: { points: TrendPoint[]; lang: Lang; label: string; phone?: boolean }) {
  const { W, H, L, R, T, B } = phone ? { W: 320, H: 240, L: 34, R: 286, T: 14, B: 206 } : { W: 860, H: 330, L: 70, R: 670, T: 30, B: 290 };
  const x = (i: number) => (points.length === 1 ? (L + R) / 2 : L + (i * (R - L)) / (points.length - 1));
  const y = (v: number) => B - (Math.max(0, Math.min(100, v)) / 100) * (B - T);
  const last = points.at(-1)!;
  // Spread end labels so they don't overlap.
  const labelYs = CATEGORIES.map((c) => ({ c, y: y(last.scores[c] ?? 0) + 4 })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < labelYs.length; i++) if (labelYs[i]!.y - labelYs[i - 1]!.y < 16) labelYs[i]!.y = labelYs[i - 1]!.y + 16;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label} className={phone ? "trend--phone" : "trend--wide"} style={{ fontFamily: "IBM Plex Mono, monospace" }}>
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}>
          <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="#3A3A42" />
          <text x={L - 12} y={y(v) + 4} textAnchor="end" fill="#9A9AA2" fontSize={12}>{v}</text>
        </g>
      ))}
      {points.map((p, i) => (!phone || i === 0 || i === points.length - 1) && (
        <text key={i} x={x(i)} y={B + 28} textAnchor="middle" fill="#9A9AA2" fontSize={12}>{fmtDay(p.date, lang)}</text>
      ))}
      {CATEGORIES.map((c) => (
        <g key={c}>
          {/* An audit without a score for this category leaves no point, rather than a false zero. */}
          <polyline points={points.flatMap((p, i) => (p.scores[c] == null ? [] : [`${x(i)},${y(p.scores[c]!)}`])).join(" ")} fill="none" stroke={CAT_COLOR[c]} strokeWidth={2.5} strokeDasharray={CAT_DASH[c]} />
          {points.map((p, i) => p.scores[c] != null && (
            <rect key={i} x={x(i) - 4} y={y(p.scores[c]!) - 4} width={8} height={8} fill={CAT_COLOR[c]} stroke="#0B0B0D" strokeWidth={2} />
          ))}
          <text x={R + (phone ? 10 : 14)} y={labelYs.find((l) => l.c === c)!.y} fill="#EDEDED" fontSize={13}>{last.scores[c] ?? "–"}{!phone && ` ${categoryLabel(c, lang).toUpperCase()}`}</text>
        </g>
      ))}
    </svg>
  );
}

/** Line chart of each category's score over time: dash patterns, direct labels and a table, never colour alone. */
export function TrendChart({ points, lang }: { points: TrendPoint[]; lang: Lang }) {
  const t = dict(lang).chart;
  const last = points.at(-1)!;
  const first = points[0]!;
  const summary = CATEGORIES.map((c) => t.fromTo(categoryLabel(c, lang), first.scores[c] ?? "–", last.scores[c] ?? "–")).join(", ");

  return (
    <>
      <ul aria-label={t.styles} style={{ listStyle: "none", margin: "16px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: "8px 24px", font: "400 13px/1 var(--mono)" }}>
        {CATEGORIES.map((c) => (
          <li key={c} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <svg width="32" height="6" aria-hidden="true"><line x1="0" x2="32" y1="3" y2="3" stroke={CAT_COLOR[c]} strokeWidth={2.5} strokeDasharray={CAT_DASH[c]} /></svg>
            {categoryLabel(c, lang)}
          </li>
        ))}
      </ul>
      <div style={{ marginTop: 8 }}>
        <Plot points={points} lang={lang} label={t.label(points.length, summary)} />
        <Plot points={points} lang={lang} label={t.label(points.length, summary)} phone />
      </div>
      <details style={{ marginTop: 12 }}>
        <summary className="btn" style={{ display: "inline-flex", listStyle: "none" }}>{t.asTable}</summary>
        <div className="table-scroll" role="region" aria-label={t.table} tabIndex={0} style={{ marginTop: 12 }}>
          <table className="data">
            <thead><tr><th scope="col">{t.audit}</th>{CATEGORIES.map((c) => <th key={c} scope="col">{categoryLabel(c, lang).toUpperCase()}</th>)}</tr></thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={i}><th scope="row">{fmtDate(p.date, lang)}</th>{CATEGORIES.map((c) => <td key={c}>{p.scores[c] ?? "–"}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
