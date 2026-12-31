/**
 * The auditor: a broad pixel head that blinks, and pulls a face for each grade. It is drawn
 * in light tones for a black background. Decorative: the grade is always written next to it,
 * so it is hidden from screen readers.
 */
export type Mood = "neutral" | "A" | "B" | "C" | "D" | "F";

/** x, y, width, height on a grid of WIDTH by HEIGHT pixels. */
type Box = readonly [number, number, number, number];
interface Look { brows: Box[]; eyes: Box[]; shut: Box[]; mouth: Box[] }

const WIDTH = 32;
const HEIGHT = 29;
const MIDDLE = WIDTH / 2;
const COLOR = { skin: "#EDEDED", shade: "#ACACB4", rim: "#80808C", ink: "#0B0B0D" };

/**
 * The face is close to symmetrical, so columns count outwards from the middle: 0 touches the
 * center line, 15 is the tip of an ear. `l` and `r` are the left and right side of the picture.
 */
const l = (y: number, from: number, to = from, h = 1): Box[] => [[MIDDLE - 1 - to, y, to - from + 1, h]];
const r = (y: number, from: number, to = from, h = 1): Box[] => [[MIDDLE + from, y, to - from + 1, h]];
const both = (y: number, from: number, to = from, h = 1): Box[] => [...l(y, from, to, h), ...r(y, from, to, h)];

const SKIN = [
  ...both(5, 0, 7), ...both(6, 0, 8), ...both(7, 0, 9, 5), ...both(12, 0, 10), ...both(13, 0, 12, 6),
  // The jaw steps in below the ears to a narrower, flat chin
  ...both(19, 0, 12, 4), ...both(23, 0, 11, 2), ...both(25, 0, 10), ...both(26, 0, 9), ...both(27, 0, 8), ...both(28, 0, 7),
  // Ears
  ...both(13, 13, 14), ...both(14, 14, 15, 4), ...both(17, 13), ...both(18, 13, 14),
  // Shine on the hair
  ...r(1, 2, 3), ...r(1, 5, 6), ...r(2, 1), ...r(2, 4), ...r(3, 0), ...r(3, 3),
];
/** Black hair on a black background needs an edge. */
const RIM = [...both(0, 0, 6), ...both(1, 7, 9), ...both(2, 10, 11), ...both(3, 12, 12, 10)];
const SHADE = [
  // Nose and eye bags
  ...both(13, 1, 1, 5), ...both(17, 4, 6),
  // Edge of the jaw and chin, and the cleft
  ...both(20, 12, 12, 3), ...both(23, 11, 11, 2), ...both(25, 10), ...both(26, 9), ...both(27, 8), ...both(28, 0, 7), ...both(27, 0),
];
const LINES = [
  ...both(5, 0, 5), ...both(6, 0, 2), ...both(18, 2, 3), ...both(19, 0, 4), ...both(20, 0, 6), ...both(21, 0, 8, 2),
  // The corners that set the chin apart from the jaw
  ...both(25, 8), ...both(26, 7, 7, 2),
];

const TIPS_UP = [...both(20, 8, 9), ...both(19, 9)];
const TIPS_LEVEL = both(23, 5, 8);
const TIPS_DOWN = [...both(22, 9), ...both(23, 6, 9), ...both(24, 8, 9)];
const SHUT = both(15, 3, 8);

const LOOKS: Record<Mood, Look> = {
  neutral: {
    brows: [...both(10, 3, 9), ...both(11, 1, 9), ...both(12, 1, 4)],
    eyes: [...both(14, 3, 8), ...both(15, 4, 6)],
    shut: SHUT,
    mouth: [...TIPS_LEVEL, ...both(24, 0, 2)],
  },
  // Delighted: brows up, wide eyes, an open laugh
  A: {
    brows: [...both(8, 4, 7), ...both(9, 3, 9)],
    eyes: [...both(12, 4, 6), ...both(13, 3), ...both(13, 5, 7), ...both(14, 3, 7), ...both(15, 4, 6)],
    shut: [...both(13, 4, 6), ...both(14, 3), ...both(14, 7)],
    mouth: [...TIPS_UP, ...both(23, 6), ...both(24, 0, 6), ...both(25, 0, 5), ...both(26, 0, 3)],
  },
  // Satisfied: relaxed brows, a small smile
  B: {
    brows: [...both(10, 3, 8), ...both(11, 3, 9)],
    eyes: [...both(14, 3, 7), ...both(15, 4, 6)],
    shut: SHUT,
    mouth: [...TIPS_UP, ...both(24, 4, 5), ...both(25, 0, 3)],
  },
  // Not convinced: one brow up, a crooked mouth
  C: {
    brows: [...l(10, 3, 9), ...l(11, 1, 9), ...l(12, 1, 4), ...r(8, 3, 7), ...r(9, 3, 9)],
    eyes: [...l(14, 3, 8), ...l(15, 4, 6), ...r(12, 3, 8), ...r(13, 4, 6, 3)],
    shut: SHUT,
    mouth: [...TIPS_LEVEL, ...l(25, 0, 3), ...r(24, 0, 3)],
  },
  // Displeased: brows slanting in, narrow eyes, a frown
  D: {
    brows: [...both(9, 7, 9), ...both(10, 5, 9), ...both(11, 2, 7), ...both(12, 1, 4), ...both(13, 1, 2)],
    eyes: [...both(14, 4, 8), ...both(15, 3, 5)],
    shut: SHUT,
    mouth: [...TIPS_DOWN, ...both(24, 0, 2), ...both(25, 3, 4)],
  },
  // Furious: brows down to the nose, glaring eyes, bared teeth
  F: {
    brows: [...both(8, 8, 9), ...both(9, 6, 9), ...both(10, 4, 8), ...both(11, 2, 6), ...both(12, 0, 4), ...both(13, 0, 2)],
    eyes: [...both(14, 3, 8), ...both(15, 3), ...both(15, 5), ...both(15, 8), ...both(16, 4, 7)],
    shut: SHUT,
    mouth: [...TIPS_DOWN, ...both(23, 0, 5), ...both(24, 0, 0, 2), ...both(24, 2, 2, 2), ...both(24, 5, 5, 2), ...both(26, 0, 5)],
  },
};

const path = (boxes: Box[]) => boxes.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join("");

function Expression({ look, className }: { look: Look; className?: string }) {
  return (
    <g className={className} fill={COLOR.ink}>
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
    <svg className={`portrait portrait--${mood}`} x={x} y={y} width={width} height={(width / WIDTH) * HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} shapeRendering="crispEdges" aria-hidden="true">
      <g className="portrait-head">
        <path d={path(RIM)} fill={COLOR.rim} />
        <path d={path(SKIN)} fill={COLOR.skin} />
        <path d={path(SHADE)} fill={COLOR.shade} />
        <path d={path(LINES)} fill={COLOR.ink} />
        {mood !== "neutral" && <Expression look={LOOKS.neutral} className="portrait-before" />}
        <Expression look={LOOKS[mood]} className={mood === "neutral" ? undefined : "portrait-after"} />
      </g>
    </svg>
  );
}
