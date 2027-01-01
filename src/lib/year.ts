import { addDays, daysInYear, yearOf, type DayKey } from './dates';
import { live } from './data';
import { dayScore, type Score } from './tasks';
import type { Data, Task } from './types';

/** 0 is nothing done or nothing due, 1 under half, 2 half or more, 3 everything. */
export type Level = 0 | 1 | 2 | 3;
export interface YearDay {
  day: DayKey;
  score: Score | null;
  level: Level;
}

export function levelOf(score: Score | null): Level {
  if (!score?.done) return 0;
  if (score.done === score.total) return 3;
  return score.done * 2 >= score.total ? 2 : 1;
}

/** Every day of the year with what got done, worked out from the ticks each time. */
export function yearDays(data: Data, year: number): YearDay[] {
  // Sorted by day first, so a full year of tasks isn't searched 365 times.
  const single = new Map<DayKey, Task[]>();
  const repeating: Task[] = [];
  for (const task of live(data.tasks)) {
    if (task.repeat) repeating.push(task);
    else if (task.date) single.set(task.date, [...(single.get(task.date) ?? []), task]);
  }
  return Array.from({ length: daysInYear(year) }, (_, i) => {
    const day = addDays(`${year}-01-01`, i);
    const score = dayScore(data, day, [...(single.get(day) ?? []), ...repeating]);
    return { day, score, level: levelOf(score) };
  });
}

/**
 * Full days, and the most in a row. A day with nothing due is passed over, and so is today
 * until it is full, because it isn't over.
 */
export function yearTotals(days: readonly YearDay[], today: DayKey): { full: number; best: number } {
  let full = 0;
  let best = 0;
  let run = 0;
  for (const { day, score, level } of days) {
    if (day > today) break;
    if (level === 3) {
      full++;
      best = Math.max(best, ++run);
    } else if (score && day < today) run = 0;
  }
  return { full, best };
}

/** Whether anything was ticked or planned in that year, so that there is something to look back at. */
export const hasYear = (data: Data, year: number) =>
  live(data.tasks).some((task) => task.date && yearOf(task.date) === year) || live(data.ticks).some((tick) => tick.done && yearOf(tick.day) === year);
