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

const fromDayNumber = (n: number): DayKey => new Date(n * DAY_MS).toISOString().slice(0, 10);

/** True only for real calendar days, so 2027-02-30 is refused. */
export const isDay = (value: unknown): value is DayKey =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && fromDayNumber(dayNumber(value)) === value;

export const addDays = (key: DayKey, days: number): DayKey => fromDayNumber(dayNumber(key) + days);

/** How many days `to` is after `from`. */
export const daysBetween = (from: DayKey, to: DayKey) => dayNumber(to) - dayNumber(from);

/** 0 is Monday, 6 is Sunday. 1 January 1970 was a Thursday. */
export const weekday = (key: DayKey) => (((dayNumber(key) + 3) % 7) + 7) % 7;

/** Monday to Sunday of the week `key` falls in. */
export const weekOf = (key: DayKey): DayKey[] => [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(key, n - weekday(key)));

/** Weeks start on Monday, and week 1 is the one with the year's first Thursday. */
export const weekNumber = (key: DayKey) => Math.ceil(dayOfYear(weekOf(key)[3]!) / 7);

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

/** Every day of the month that `key` falls in. */
export function monthDays(key: DayKey): DayKey[] {
  const first = `${key.slice(0, 7)}-01`;
  const days: DayKey[] = [];
  for (let day = first; day.slice(0, 7) === key.slice(0, 7); day = addDays(day, 1)) days.push(day);
  return days;
}

export const formatMonth = (key: DayKey) => format(key, { month: 'long' });

/** "Today", "Tomorrow", "Yesterday", or "Fri 19 March", with the year when it isn't this one. */
export function relativeDay(key: DayKey, today: DayKey): string {
  const away = daysBetween(today, key);
  if (away === 0) return 'Today';
  if (away === 1) return 'Tomorrow';
  if (away === -1) return 'Yesterday';
  const year = yearOf(key) === yearOf(today) ? '' : ` ${yearOf(key)}`;
  return `${formatWeekday(key).slice(0, 3)} ${formatDay(key)}${year}`;
}

/** The same inside a sentence: "moved to tomorrow", "moved to Fri 19 March". */
export const dayInText = (key: DayKey, today: DayKey) => relativeDay(key, today).replace(/^(Today|Tomorrow|Yesterday)$/, (word) => word.toLowerCase());

/** For a time box: 660 is "11:00", and no time is empty. */
export const toClock = (minutes: number | null) => (minutes === null ? '' : `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
export function fromClock(value: string): number | null {
  const [hour, minute] = value.split(':').map(Number);
  return hour === undefined || minute === undefined || Number.isNaN(hour + minute) ? null : hour * 60 + minute;
}

/** Minutes since local midnight. */
export const minutesOf = (moment: Date) => moment.getHours() * 60 + moment.getMinutes();

/** 660 is "11:00 am" */
export function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${pad(minutes % 60)} ${hour < 12 ? 'am' : 'pm'}`;
}

/** 90 is "1 h 30 min" */
export function formatLength(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
}

/** "Every day", "Weekdays", "Every Monday" or "Every Mon, Wed and Fri" */
export function formatRepeat(days: readonly number[]): string {
  if (days.length === 7) return 'Every day';
  if (days.join() === '0,1,2,3,4') return 'Weekdays';
  if (days.length === 1) return `Every ${WEEKDAYS[days[0]!]}`;
  const names = days.map((d) => WEEKDAYS[d]!.slice(0, 3));
  return `Every ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

export function greeting(moment: Date): string {
  const hour = moment.getHours();
  if (hour < 4 || hour >= 17) return 'Good evening';
  return hour < 12 ? 'Good morning' : 'Good afternoon';
}
