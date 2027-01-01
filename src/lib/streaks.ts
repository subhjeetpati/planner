import { byOrder, live } from './data';
import { daysBetween, type DayKey } from './dates';
import type { Data, Draft, Slip, Streak } from './types';

const slipId = (streakId: string, day: DayKey) => `${streakId}:${day}`;

export const streaks = (data: Data) => live(data.streaks).sort(byOrder);

export const slippedOn = (data: Data, streak: Streak, day: DayKey) => {
  const slip = data.slips.get(slipId(streak.id, day));
  return !!slip && !slip.deleted;
};

/** One slip a day is enough to restart the count, so a slip is a row per streak and day. */
export const setSlip = (streak: Streak, day: DayKey, slipped: boolean): Draft<Slip> => ({
  id: slipId(streak.id, day), streakId: streak.id, day, deleted: !slipped,
});

/** Days since it was last done, counting every calendar day, and the longest that has been, both as of `day`. */
export function daysSince(data: Data, streak: Streak, day: DayKey): { days: number; best: number } {
  const slips = live(data.slips).filter((s) => s.streakId === streak.id && s.day > streak.start && s.day <= day).map((s) => s.day).sort();
  let from = streak.start;
  let best = 0;
  for (const slip of slips) {
    best = Math.max(best, daysBetween(from, slip));
    from = slip;
  }
  const days = Math.max(0, daysBetween(from, day));
  return { days, best: Math.max(best, days) };
}
