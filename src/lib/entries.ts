import type { DayKey } from './dates';
import type { Data, Draft, Entry, EntryKind, Tracker } from './types';

interface TrackerInfo {
  name: string;
  unit: string;
  /** What one tap of plus or minus changes. */
  step: number;
  max: number;
  colour: string;
}

export const TRACKER_INFO: Record<Tracker, TrackerInfo> = {
  water: { name: 'Water', unit: 'glasses', step: 1, max: 50, colour: 'var(--teal)' },
  sleep: { name: 'Sleep', unit: 'hours', step: 0.5, max: 24, colour: 'var(--lilac)' },
  move: { name: 'Move', unit: 'minutes', step: 10, max: 1440, colour: 'var(--coral)' },
  read: { name: 'Reading', unit: 'pages', step: 1, max: 2000, colour: 'var(--marigold)' },
};

export const MOODS = ['Low', 'Meh', 'Okay', 'Good', 'Great'] as const;

const entryId = (day: DayKey, kind: EntryKind) => `${day}:${kind}`;
const find = (data: Data, day: DayKey, kind: EntryKind) => {
  const entry = data.entries.get(entryId(day, kind));
  return entry && !entry.deleted ? entry.value : null;
};

/** The number written down for a day, or null when there isn't one. */
export function amount(data: Data, day: DayKey, kind: Exclude<EntryKind, 'line'>): number | null {
  const value = find(data, day, kind);
  return typeof value === 'number' ? value : null;
}
export const line = (data: Data, day: DayKey) => String(find(data, day, 'line') ?? '');

/** Each value of each day is a row of its own. Null or an empty line clears it. */
export const setEntry = (day: DayKey, kind: EntryKind, value: number | string | null): Draft<Entry> => ({
  id: entryId(day, kind), day, kind, value: value ?? '', deleted: value === null || value === '',
});

/** Adds to a tracker, never below nothing or past its limit. */
export const addTo = (data: Data, day: DayKey, tracker: Tracker, by: number) =>
  setEntry(day, tracker, Math.min(TRACKER_INFO[tracker].max, Math.max(0, (amount(data, day, tracker) ?? 0) + by)));
