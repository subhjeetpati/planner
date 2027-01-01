import type { Planned } from './tasks';

/** Everything dropped in the week lands on a quarter of an hour. */
export const SNAP = 15;
export const DAY_MINUTES = 1440;

const snap = (minutes: number) => Math.round(minutes / SNAP) * SNAP;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Where a dragged task starts, from where its top edge is. */
export const snapStart = (minutes: number) => clamp(snap(minutes), 0, DAY_MINUTES - SNAP);

/** How long a task lasts when its bottom edge is dragged to here. It can't end before it starts, or after midnight. */
export const snapLength = (start: number, end: number) => clamp(snap(end), Math.min(start + SNAP, DAY_MINUTES), DAY_MINUTES) - start;

export interface Lane {
  lane: number;
  lanes: number;
}

/** Tasks that overlap sit side by side. Takes one day's timed tasks, already in order of start. */
export function sideBySide(items: readonly Planned[]): Lane[] {
  const placed: Lane[] = [];
  let group: number[] = [];
  let ends: number[] = [];
  const close = () => {
    for (const i of group) placed[i]!.lanes = ends.length;
    group = [];
    ends = [];
  };
  items.forEach(({ task }, i) => {
    const start = task.start ?? 0;
    if (ends.every((end) => end <= start)) close();
    const free = ends.findIndex((end) => end <= start);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = start + Math.max(SNAP, task.length);
    placed.push({ lane, lanes: 1 });
    group.push(i);
  });
  close();
  return placed;
}
