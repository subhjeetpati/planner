/**
 * Plan dates are local calendar dates written "YYYY-MM-DD", never UTC timestamps.
 * India is UTC+5:30, so `toISOString()` would put 12:15 am on the day before.
 * Every date in the app is made and read through this file.
 */
export type DayKey = string;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** The calendar day this moment falls on, where the device is. */
export function dayKey(moment: Date): DayKey {
  return `${pad(moment.getFullYear(), 4)}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
}

function parts(key: DayKey): [year: number, month: number, day: number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) throw new Error(`Not a day: ${key}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

// Day arithmetic runs on UTC midnights, which are always exactly 24 hours apart.
// Local midnights are not, wherever clocks change.
const DAY_MS = 86_400_000;
const dayNumber = (key: DayKey) => {
  const [y, m, d] = parts(key);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
};

export const yearOf = (key: DayKey) => parts(key)[0];

/** 1 on 1 January. */
export const dayOfYear = (key: DayKey) => dayNumber(key) - dayNumber(`${key.slice(0, 4)}-01-01`) + 1;

export const daysInYear = (year: number) =>
  dayNumber(`${pad(year, 4)}-12-31`) - dayNumber(`${pad(year, 4)}-01-01`) + 1;

/** 0 on 1 January, 1 on 31 December. */
export const yearProgress = (key: DayKey) => (dayOfYear(key) - 1) / (daysInYear(yearOf(key)) - 1);

const format = (key: DayKey, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(dayNumber(key) * DAY_MS);

/** "18 March" */
export const formatDay = (key: DayKey) => format(key, { day: 'numeric', month: 'long' });

/** "Thursday" */
export const formatWeekday = (key: DayKey) => format(key, { weekday: 'long' });

export function greeting(moment: Date): string {
  const hour = moment.getHours();
  if (hour < 4 || hour >= 17) return 'Good evening';
  return hour < 12 ? 'Good morning' : 'Good afternoon';
}

/** Milliseconds until the local calendar day changes. */
export function untilMidnight(moment: Date): number {
  const next = new Date(moment.getFullYear(), moment.getMonth(), moment.getDate() + 1);
  return next.getTime() - moment.getTime();
}
