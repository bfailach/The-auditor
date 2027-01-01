"use client";
import { useEffect, useRef, useState } from "react";
import { Portrait } from "./Portrait";
import { Win } from "./Win";

/** How long a square takes to move one step toward the chip. Higher is calmer. */
const SECONDS_PER_STEP = 2;

/** The tunnel runs from the chip (near) out past the edge of the drawing (far), in STEPS rings. */
const WIDTH = 720;
const HEIGHT = 520;
const NEAR = { x: 265, y: 165, w: 190, h: 190 };
const FAR = { x: -60, y: -36, w: 840, h: 592 };
const STEPS = 8;
const GROWTH = 1.34;
/** Each wall is this many tiles wide. */
const LANES = 8;
/** A tile starts beyond the edge and ends behind the chip, so it is never seen to appear or vanish. */
const LOOP = STEPS + 1;
/** Any moment works for the still drawing; this one spreads the tiles well. */
const STILL = 0.3;

const CHECKS = [
  { text: "[A11Y]", x: 34, y: 22, color: "#6FF0F0" },
  { text: "[PERF]", x: 620, y: 22, color: "#FFE14D" },
  { text: "[SEC]", x: 34, y: 472, color: "#FF9C9C" },
  { text: "[SEO]", x: 620, y: 472, color: "#B48CFF" },
];

/** wall (0 top, 1 right, 2 bottom, 3 left), lane and starting step of the lit tiles, for each check in
 * turn. Each check's steps are spread over the loop, so some of its tiles are always in view. */
const TILES: [number, number, number][][] = [
  [[0, 1, 2], [0, 2, 5], [3, 5, 0], [3, 6, 7]],
  [[0, 5, 6], [0, 6, 3], [1, 1, 1], [1, 2, 8]],
  [[2, 5, 4], [2, 6, 1], [3, 1, 6], [3, 2, 8]],
  [[1, 5, 5], [1, 6, 3], [2, 1, 0], [2, 3, 7]],
];

const px = (n: number) => +n.toFixed(1);

/** The tunnel's cross-section at a depth counted in steps from the chip. */
function section(step: number) {
  const t = step <= 0 ? 0 : (GROWTH ** step - 1) / (GROWTH ** STEPS - 1);
  const mix = (k: keyof typeof NEAR) => NEAR[k] + (FAR[k] - NEAR[k]) * t;
  return { x: mix("x"), y: mix("y"), w: mix("w"), h: mix("h") };
}

/** A point on a wall, `along` going clockwise from 0 to 1. */
function point(wall: number, along: number, step: number) {
  const { x, y, w, h } = section(step);
  const [a, b] = [[x + w * along, y], [x + w, y + h * along], [x + w * (1 - along), y + h], [x, y + h * (1 - along)]][wall]!;
  return `${px(a!)} ${px(b!)}`;
}

/** The moving parts after `phase` steps: every ring as one path, and one path of tiles per check. */
export function tunnel(phase: number): { rings: string; tiles: string[] } {
  const rings = Array.from({ length: STEPS }, (_, i) => {
    const { x, y, w, h } = section(i + 1 - (phase % 1));
    return `M${px(x)} ${px(y)}h${px(w)}v${px(h)}h${px(-w)}z`;
  }).join("");
  const tiles = TILES.map((group) => group.map(([wall, lane, start]) => {
    const step = (((start - phase + 1) % LOOP) + LOOP) % LOOP - 1;
    const [a, b] = [lane / LANES, (lane + 1) / LANES];
    return `M${point(wall, a, step)}L${point(wall, b, step)}L${point(wall, b, step + 1)}L${point(wall, a, step + 1)}z`;
  }).join(""));
  return { rings, tiles };
}

const LANE_LINES = [0, 1, 2, 3].flatMap((wall) =>
  Array.from({ length: LANES - 1 }, (_, i) => `M${point(wall, (i + 1) / LANES, 0)}L${point(wall, (i + 1) / LANES, STEPS)}`)).join("");
/** The wall that starts at each check's corner: top left, top right, bottom left, bottom right. */
const CORNERS = [0, 1, 3, 2].map((wall) => `M${point(wall, 0, 0)}L${point(wall, 0, STEPS)}`);

/** Moves the tunnel until it is paused. Visitors who ask for reduced motion get the still drawing. */
function useTunnel(paused: boolean) {
  const rings = useRef<SVGPathElement>(null);
  const tiles = useRef<SVGGElement>(null);
  const phase = useRef(STILL);
  useEffect(() => {
    if (paused) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let request = 0;
    let last = 0;
    const draw = (now: number) => {
      request = requestAnimationFrame(draw);
      if (now - last < 30) return; // about 30 frames a second is smooth at this speed
      // Coming back to a hidden tab carries on from where it was
      phase.current = (phase.current + Math.min(now - last, 100) / 1000 / SECONDS_PER_STEP) % LOOP;
      last = now;
      const next = tunnel(phase.current);
      rings.current?.setAttribute("d", next.rings);
      next.tiles.forEach((d, i) => tiles.current?.children[i]?.setAttribute("d", d));
    };
    const update = () => {
      cancelAnimationFrame(request);
      if (reduced.matches) return;
      last = performance.now();
      request = requestAnimationFrame(draw);
    };
    update();
    reduced.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(request);
      reduced.removeEventListener("change", update);
    };
  }, [paused]);
  return { rings, tiles };
}

/** Decorative window: the auditor's portrait on a chip, at the end of a tunnel lit by the four checks. */
export function Engine({ title, pause, play }: { title: string; pause: string; play: string }) {
  const [paused, setPaused] = useState(false);
  const { rings, tiles } = useTunnel(paused);
  const [still] = useState(() => tunnel(STILL));
  const toggle = (
    <button type="button" className="engine-toggle" aria-label={paused ? play : pause} onClick={() => setPaused(!paused)}>
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
        <path d={paused ? "M1 0L10 5L1 10z" : "M1 0h3v10h-3zM6 0h3v10h-3z"} fill="currentColor" />
      </svg>
    </button>
  );
  return (
    <Win title={title} titleId="eng" headingLevel={2} className={`home-engine ${paused ? "home-engine--paused" : ""}`} aside={toggle}>
      <div className="home-engine-art">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width="100%" aria-hidden="true" style={{ display: "block" }}>
          <clipPath id="tunnel-edge"><rect x={6} y={6} width={WIDTH - 12} height={HEIGHT - 12} /></clipPath>
          <g clipPath="url(#tunnel-edge)" fill="none" strokeWidth={1.5}>
            <g ref={tiles} fillOpacity={0.8}>
              {still.tiles.map((d, i) => <path key={i} d={d} fill={CHECKS[i]!.color} />)}
            </g>
            <path d={LANE_LINES} stroke="#55555F" />
            {CORNERS.map((d, i) => <path key={i} d={d} stroke={CHECKS[i]!.color} strokeWidth={3} />)}
            <path ref={rings} d={still.rings} stroke="#7A7A84" />
          </g>
          <rect x={6} y={6} width={WIDTH - 12} height={HEIGHT - 12} fill="none" stroke="#7A7A84" strokeWidth={1.5} />
          <rect {...{ x: NEAR.x, y: NEAR.y, width: NEAR.w, height: NEAR.h }} fill="#0B0B0D" stroke="#9A9AA2" strokeWidth={2} />
          <Portrait x={270} y={178} width={180} />
          {CHECKS.map(({ text, x, y, color }) => (
            <g key={text}>
              <rect x={x} y={y} width={66} height={26} fill={color} />
              <text x={x + 33} y={y + 18} textAnchor="middle" fill="#0B0B0D" fontFamily="IBM Plex Mono, monospace" fontSize={15} fontWeight={600}>{text}</text>
            </g>
          ))}
        </svg>
      </div>
    </Win>
  );
}
