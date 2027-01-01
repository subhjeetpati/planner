import { addDays, monthDays, weekday, type DayKey } from './dates';
import { byOrder, live, newId, orderAt } from './data';
import type { Area, Data, Draft, Habit, Period, Tick } from './types';

export const tickId = (habitId: string, day: DayKey) => `${habitId}:${day}`;

const covers = (period: Period, day: DayKey) => period.start <= day && (!period.end || day < period.end);

/** Whether the habit was due on this day, under the days it had then. */
export const isDue = (habit: Habit, day: DayKey) =>
  habit.periods.some((period) => covers(period, day) && period.days.includes(weekday(day)));

export const isTicked = (data: Data, habit: Habit, day: DayKey) => {
  const tick = data.ticks.get(tickId(habit.id, day));
  return !!tick && !tick.deleted && tick.done;
};

export const setTick = (habit: Habit, day: DayKey, done: boolean): Draft<Tick> => ({
  id: tickId(habit.id, day), habitId: habit.id, day, done,
});

const last = (habit: Habit) => habit.periods.at(-1);

export const isStopped = (habit: Habit) => !!last(habit)?.end;
export const activeHabits = (data: Data) => live(data.habits).filter((h) => !isStopped(h)).sort(byOrder);
export const stoppedHabits = (data: Data) => live(data.habits).filter(isStopped).sort(byOrder);
export const dueHabits = (data: Data, day: DayKey) => live(data.habits).filter((h) => isDue(h, day)).sort(byOrder);

/** The first day of the current run. Changing the days carries a run on; stopping and restarting begins a new one. */
function runStart(habit: Habit): DayKey | null {
  let start: DayKey | null = null;
  for (const period of [...habit.periods].reverse()) {
    if (start && period.end !== start) break;
    start = period.start;
  }
  return start;
}

/**
 * Due days in a row that are done, up to `day`. Days it wasn't due are skipped.
 * An unticked `today` is left out rather than breaking the streak, until midnight.
 */
export function streak(data: Data, habit: Habit, day: DayKey, today: DayKey): number {
  const start = runStart(habit);
  if (!start) return 0;
  let count = 0;
  for (let d = day; d >= start; d = addDays(d, -1)) {
    if (!isDue(habit, d)) continue;
    if (isTicked(data, habit, d)) count++;
    else if (d !== today) break;
  }
  return count;
}

export type DayState = 'done' | 'missed' | 'open' | 'off';

/** `off` is a day it wasn't due. `open` is today, or a day still to come. */
export function dayState(data: Data, habit: Habit, day: DayKey, today: DayKey): DayState {
  if (!isDue(habit, day)) return 'off';
  if (isTicked(data, habit, day)) return 'done';
  return day < today ? 'missed' : 'open';
}

export const lastSeven = (day: DayKey) => [-6, -5, -4, -3, -2, -1, 0].map((n) => addDays(day, n));

/** This month day by day, with how many of the days due so far were done. */
export function monthSoFar(data: Data, habit: Habit, today: DayKey) {
  const days = monthDays(today).map((day) => ({ day, state: dayState(data, habit, day, today) }));
  const soFar = days.filter((d) => d.day <= today && d.state !== 'off');
  return { days, due: soFar.length, done: soFar.filter((d) => d.state === 'done').length };
}

const sameDays = (a: readonly number[], b: readonly number[]) => a.join() === b.join();

/** New days apply from today. Past days keep the days they had. */
export function changeDays(habit: Habit, days: number[], today: DayKey): Period[] {
  const current = last(habit);
  if (!current || current.end || sameDays(current.days, days)) return habit.periods;
  const before = habit.periods.slice(0, -1);
  const next: Period = { start: today, end: null, days };
  // Changed twice in one day: there is nothing before today to keep.
  if (current.start >= today) return [...before, { ...next, start: current.start }];
  return [...before, { ...current, end: today }, next];
}

/** Gone from today onwards. Ticks are untouched. */
export function stopHabit(habit: Habit, today: DayKey): Draft<Habit> {
  const current = last(habit);
  if (!current || current.end) return habit;
  const before = habit.periods.slice(0, -1);
  if (current.start < today) return { ...habit, periods: [...before, { ...current, end: today }] };
  // The current days only began today, so the days before them are what was stopped.
  // With nothing before them the habit was never due, and there is nothing to keep.
  return before.length ? { ...habit, periods: before } : { ...habit, deleted: true };
}

/** Comes back from today. On the day it was stopped that just undoes the stop; later, a new run begins. */
export function restartHabit(habit: Habit, today: DayKey): Period[] {
  const current = last(habit);
  if (!current?.end) return habit.periods;
  if (current.end === today) return [...habit.periods.slice(0, -1), { ...current, end: null }];
  return [...habit.periods, { start: today, end: null, days: current.days }];
}

/** Counts from today, and goes at the end of the list. */
export function newHabit(data: Data, name: string, area: Area, days: number[], today: DayKey): Draft<Habit> {
  const others = activeHabits(data);
  return { id: newId(), name, area, order: orderAt(others, others.length), periods: [{ start: today, end: null, days }] };
}

const named = (habits: Habit[], name: string) => habits.find((h) => h.name.toLowerCase() === name.toLowerCase());

/** Adds a habit by name alone. If one with that name was stopped, that one comes back with its history. */
export function addHabit(data: Data, name: string, area: Area, today: DayKey): Draft<Habit> | null {
  if (named(activeHabits(data), name)) return null;
  const stopped = named(stoppedHabits(data), name);
  return stopped ? { ...stopped, periods: restartHabit(stopped, today) } : newHabit(data, name, area, [0, 1, 2, 3, 4, 5, 6], today);
}
