import { applyRows, emptyData } from './data';
import type { Data, Draft, Habit, Rows, Task } from './types';

/** Test helper: saves each set of rows in turn. */
export const save = (data: Data, ...sets: Rows[]) => sets.reduce((d, rows, i) => applyRows(d, rows, 1000 + i).data, data);
export const start = (...sets: Rows[]) => save(emptyData(), ...sets);

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
export const habit = (fields: Partial<Habit> = {}): Draft<Habit> => ({
  id: 'h', name: 'Journal', area: 'mind', order: 0, periods: [{ start: '2027-03-01', end: null, days: EVERY_DAY }], ...fields,
});
export const task = (fields: Partial<Task> = {}): Draft<Task> => ({
  id: 't', title: 'Bank', area: 'life', date: '2027-03-18', start: null, length: 30, repeat: null, until: null, goalStep: null, createdOn: '2027-03-01', ...fields,
});
