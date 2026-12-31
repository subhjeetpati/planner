/**
 * The trail up the mountain, as curves in the drawing's own units (390 wide).
 * Both the dotted line and the marker come from this list, so they can't drift apart.
 */
type Point = readonly [x: number, y: number];
type Curve = readonly [control1: Point, control2: Point, end: Point];

const START: Point = [96, 248];
const TO_SNOW: readonly Curve[] = [
  [[130, 230], [118, 214], [150, 204]],
  [[182, 194], [164, 176], [192, 164]],
  [[212, 154], [208, 140], [222, 126]],
];
const SNOW_START: Point = [222, 126];
const TO_SUMMIT: readonly Curve[] = [[[230, 117], [231, 106], [236, 97]]];

const toPath = (start: Point, curves: readonly Curve[]) =>
  `M${start.join(' ')} ${curves.map((curve) => `C${curve.map((p) => p.join(' ')).join(' ')}`).join(' ')}`;

/** Up to the snow line, drawn light. */
export const TRAIL_PATH = toPath(START, TO_SNOW);
/** Over the snow, drawn dark so it still shows. */
export const SNOW_PATH = toPath(SNOW_START, TO_SUMMIT);

const STEPS = 60;
const samples: { x: number; y: number; along: number }[] = [{ x: START[0], y: START[1], along: 0 }];
let from = START;
for (const [c1, c2, end] of [...TO_SNOW, ...TO_SUMMIT]) {
  for (let i = 1; i <= STEPS; i++) {
    const t = i / STEPS;
    const u = 1 - t;
    const at = (axis: 0 | 1) =>
      u ** 3 * from[axis] + 3 * u * u * t * c1[axis] + 3 * u * t * t * c2[axis] + t ** 3 * end[axis];
    const x = at(0);
    const y = at(1);
    const last = samples[samples.length - 1]!;
    samples.push({ x, y, along: last.along + Math.hypot(x - last.x, y - last.y) });
  }
  from = end;
}

/** Where the marker stands: 0 is the trailhead on 1 January, 1 is the summit on 31 December. */
export function trailPoint(progress: number): { x: number; y: number } {
  const target = Math.min(1, Math.max(0, progress)) * samples[samples.length - 1]!.along;
  const i = Math.max(1, samples.findIndex((s) => s.along >= target));
  const a = samples[i - 1]!;
  const b = samples[i]!;
  const t = (target - a.along) / (b.along - a.along);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
