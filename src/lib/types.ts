import type { DayKey } from './dates';

export const AREAS = ['body', 'mind', 'work', 'life'] as const;
export type Area = (typeof AREAS)[number];
export const AREA_NAMES: Record<Area, string> = { body: 'Body', mind: 'Mind', work: 'Work', life: 'Life' };

/**
 * Everything saved is a row that can be synced on its own: the latest edit to each row wins.
 * Ticks are rows of their own, never lists inside a day, so two devices can't wipe each other's ticks.
 */
export interface Row {
  id: string;
  updatedAt: number;
  /** Kept as a marker, so that a delete reaches other devices too. */
  deleted?: boolean;
}

export interface Task extends Row {
  title: string;
  area: Area;
  /** The day it is on, or the first day it repeats from. Null is the to-do list. */
  date: DayKey | null;
  /** Minutes since midnight, or null for no time. */
  start: number | null;
  length: number;
  /** Weekdays it repeats on (0 is Monday), or null when it happens once. */
  repeat: number[] | null;
  /** A repeating task stops before this day. */
  until: DayKey | null;
  goalStep: string | null;
  /** The day it was written down. */
  createdOn: DayKey;
}

/**
 * What became of a task on a day. `moved` and `letgo` still count as not done on that day,
 * so a past day keeps its colour. `skipped` takes one repeat off its day altogether.
 */
export type MarkStatus = 'open' | 'done' | 'moved' | 'letgo' | 'skipped';
export interface Mark extends Row {
  taskId: string;
  status: MarkStatus;
}

/** The habit is due on `days` from `start` until the day before `end`. */
export interface Period {
  start: DayKey;
  end: DayKey | null;
  days: number[];
}
export interface Habit extends Row {
  name: string;
  area: Area;
  order: number;
  periods: Period[];
}
export interface Tick extends Row {
  habitId: string;
  day: DayKey;
  done: boolean;
}

export interface Tables {
  tasks: Task;
  marks: Mark;
  habits: Habit;
  ticks: Tick;
}
export type TableName = keyof Tables;
export const TABLES: readonly TableName[] = ['tasks', 'marks', 'habits', 'ticks'];

export type Data = { readonly [T in TableName]: ReadonlyMap<string, Tables[T]> };
/** A row about to be saved. The save adds the time. */
export type Draft<T extends Row> = Omit<T, 'updatedAt'>;
export type Rows = { [T in TableName]?: Draft<Tables[T]>[] };
