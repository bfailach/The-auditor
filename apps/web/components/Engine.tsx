import { Portrait } from "./Portrait";

/** Decorative circuit board: the auditor's portrait on a chip wired to the four checks. */
export function Engine() {
  const traces: string[] = [];
  for (let i = 0; i < 10; i++) {
    const y = 185 + i * 16;
    traces.push(`M265 ${y} h-${50 + ((i * 37) % 40)} l-40 ${-30 + i * 6} h-${90 + ((i * 53) % 90)}`);
    traces.push(`M455 ${y} h${45 + ((i * 29) % 40)} l40 ${-30 + i * 6} h${100 + ((i * 41) % 80)}`);
    const x = 280 + i * 17;
    traces.push(`M${x} 165 v-${28 + ((i * 13) % 18)} l${-40 + i * 8} -30 v-${50 + ((i * 31) % 60)}`);
    traces.push(`M${x} 355 v${28 + ((i * 17) % 20)} l${-40 + i * 8} 30 v${40 + ((i * 23) % 60)}`);
  }
  const label = (x: number, y: number, w: number, fill: string, text: string) => (
    <g key={text}>
      <rect x={x} y={y} width={w} height={26} fill={fill} />
      <text x={x + 6} y={y + 18} fill="#0B0B0D" fontFamily="IBM Plex Mono, monospace" fontSize={15} fontWeight={600}>{text}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 720 520" width="100%" aria-hidden="true" style={{ display: "block" }}>
      <g stroke="#5C5C66" strokeWidth={1.5} fill="none">
        {traces.map((d, i) => <path key={i} d={d} />)}
      </g>
      <rect x={265} y={165} width={190} height={190} fill="#EDEDED" stroke="#9A9AA2" strokeWidth={2} />
      <g color="#0B0B0D"><Portrait x={276} y={168} width={168} /></g>
      {label(34, 22, 66, "#6FF0F0", "[A11Y]")}
      {label(554, 22, 66, "#FFE14D", "[PERF]")}
      {label(34, 452, 57, "#FF9C9C", "[SEC]")}
      {label(564, 452, 57, "#B48CFF", "[SEO]")}
    </svg>
  );
}
