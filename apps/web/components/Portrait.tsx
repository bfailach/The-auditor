/**
 * The auditor: a one-color pixel portrait that blinks, and pulls a face for each grade.
 * Everything is drawn in currentColor on whatever is behind it. Decorative: the grade is
 * always written next to it, so it is hidden from screen readers.
 */
export type Mood = "neutral" | "A" | "B" | "C" | "D" | "F";

/** x, y, width, height on a grid of WIDTH by HEIGHT pixels. */
type Box = readonly [number, number, number, number];
interface Look { brows: Box[]; eyes: Box[]; shut: Box[]; mouth: Box[] }

export const WIDTH = 28;
export const HEIGHT = 31;

/** Draw the left half; the right half is its mirror image. */
const both = (...boxes: Box[]): Box[] => boxes.flatMap(([x, y, w, h]): Box[] => [[x, y, w, h], [WIDTH - x - w, y, w, h]]);

const HEAD: Box[] = [
  // Hair, combed over from a parting on the left
  [11, 0, 9, 1], [8, 1, 14, 1], [6, 2, 17, 1], [5, 3, 19, 1], [4, 4, 5, 1], [10, 4, 14, 1],
  [4, 5, 4, 1], [10, 5, 14, 1], [4, 6, 3, 1], [12, 6, 12, 1],
  ...both(
    [4, 7, 2, 5], [5, 12, 1, 1],
    // Ears, jaw and chin
    [3, 12, 2, 1], [2, 13, 1, 3], [3, 16, 2, 1], [4, 14, 1, 1], [5, 14, 1, 8], [6, 22, 1, 1], [7, 23, 1, 1], [8, 24, 1, 1], [9, 25, 5, 1],
    // Nose and moustache
    [11, 15, 1, 2], [12, 17, 1, 1], [10, 18, 4, 1], [8, 19, 6, 1], [8, 20, 4, 1],
    // Neck, collar and tie
    [9, 26, 1, 1], [7, 27, 3, 1], [5, 28, 2, 1], [10, 28, 1, 1], [3, 29, 2, 1], [11, 29, 1, 1], [2, 30, 1, 1], [12, 27, 2, 2], [13, 29, 1, 2],
  ),
];

const TIPS_UP = both([7, 18, 1, 2]);
const TIPS_LEVEL = both([7, 20, 1, 1]);
const TIPS_DOWN = both([7, 20, 1, 2], [8, 21, 1, 1]);
const SHUT = both([7, 14, 4, 1]);

const LOOKS: Record<Mood, Look> = {
  neutral: {
    brows: both([7, 10, 5, 2]),
    eyes: both([7, 13, 4, 1], [8, 14, 2, 1]),
    shut: SHUT,
    mouth: [...TIPS_LEVEL, [12, 22, 4, 1]],
  },
  // Delighted: brows up, wide eyes, a grin
  A: {
    brows: both([8, 8, 3, 1], [7, 9, 5, 1]),
    eyes: both([8, 12, 2, 3], [7, 13, 1, 1], [10, 13, 1, 1]),
    shut: both([8, 12, 2, 1], [7, 13, 1, 1], [10, 13, 1, 1]),
    mouth: [...TIPS_UP, [10, 21, 8, 1], ...both([10, 22, 1, 1]), [11, 23, 6, 1]],
  },
  // Satisfied: a small smile
  B: {
    brows: both([7, 10, 5, 1]),
    eyes: both([8, 12, 2, 2], [7, 12, 4, 1]),
    shut: SHUT,
    mouth: [...TIPS_UP, ...both([10, 22, 1, 1]), [11, 23, 6, 1]],
  },
  // Not convinced: one brow up, a crooked mouth
  C: {
    brows: [[7, 11, 5, 2], [16, 8, 4, 1], [16, 9, 5, 1], [20, 10, 1, 1]],
    eyes: [[7, 14, 4, 1], [8, 15, 1, 1], [17, 12, 4, 1], [18, 13, 2, 2]],
    shut: SHUT,
    mouth: [...TIPS_LEVEL, [11, 23, 4, 1], [15, 22, 3, 1]],
  },
  // Displeased: brows slanting in, narrow eyes, a frown
  D: {
    brows: both([6, 9, 2, 2], [8, 10, 2, 2], [10, 11, 2, 2]),
    eyes: both([7, 13, 3, 1], [8, 14, 3, 1]),
    shut: SHUT,
    mouth: [...TIPS_DOWN, [11, 22, 6, 1], ...both([10, 23, 1, 1])],
  },
  // Furious: brows down to the nose, glaring eyes, bared teeth
  F: {
    brows: both([6, 8, 2, 2], [7, 9, 2, 2], [8, 10, 2, 2], [10, 11, 2, 2], [12, 12, 1, 2]),
    eyes: both([7, 12, 1, 3], [8, 14, 3, 1], [9, 13, 1, 1]),
    shut: SHUT,
    mouth: [...TIPS_DOWN, [10, 21, 8, 1], ...both([10, 22, 1, 1]), [10, 23, 8, 1], ...both([12, 22, 1, 1])],
  },
};

const path = (boxes: Box[]) => boxes.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join("");

function Expression({ look, className }: { look: Look; className?: string }) {
  return (
    <g className={className}>
      <path d={path([...look.brows, ...look.mouth])} />
      <path className="portrait-open" d={path(look.eyes)} />
      <path className="portrait-shut" d={path(look.shut)} />
    </g>
  );
}

const isMood = (grade: string | null | undefined): grade is Mood => grade != null && Object.hasOwn(LOOKS, grade);

/** The expression for a grade; anything unknown keeps a straight face. */
export const moodFor = (grade: string | null | undefined): Mood => (isMood(grade) ? grade : "neutral");

/** With a mood, the face starts out neutral and then reacts. Place it inside another svg with x, y and width. */
export function Portrait({ mood = "neutral", width, x, y }: { mood?: Mood; width: number; x?: number; y?: number }) {
  return (
    <svg className={`portrait portrait--${mood}`} x={x} y={y} width={width} height={(width / WIDTH) * HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <g className="portrait-head">
        <path d={path(HEAD)} />
        {mood !== "neutral" && <Expression look={LOOKS.neutral} className="portrait-before" />}
        <Expression look={LOOKS[mood]} className={mood === "neutral" ? undefined : "portrait-after"} />
      </g>
    </svg>
  );
}
