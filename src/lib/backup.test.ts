import { expect, it } from 'vitest';
import { makeBackup, readBackup, restoreRows } from './backup';
import { live } from './data';
import { setTick, streak } from './habits';
import { dayScore, plannedOn, tick } from './tasks';
import { habit, save, start, task } from './testing';

const TODAY = '2027-03-18';
const NOW = new Date('2027-03-18T10:00:00+05:30');
let full = start({ habits: [habit()], tasks: [task(), task({ id: 'r', title: 'Gym', repeat: [3], start: 1140 })] });
full = save(full, tick(plannedOn(full, TODAY)[0]!), { ticks: [setTick(full.habits.get('h')!, TODAY, true)] });
const file = JSON.stringify(makeBackup(full, NOW));
const plain = (data: typeof full) => [data.tasks, data.marks, data.habits, data.ticks].map((t) => live<{ id: string; updatedAt: number }>(t).map(({ updatedAt, ...row }) => JSON.stringify({ ...row, deleted: undefined })).sort());

it('brings everything back on an empty device', () => {
  const data = save(start(), restoreRows(start(), readBackup(file)));
  expect(plain(data)).toEqual(plain(full));
  expect(dayScore(data, TODAY)).toEqual({ done: 2, total: 3 });
  expect(streak(data, data.habits.get('h')!, TODAY, TODAY)).toBe(1);
});

it('replaces what was there, and can be undone from its own backup', () => {
  const other = start({ tasks: [task({ title: 'Changed since' }), task({ id: 'new', title: 'New' })] });
  const before = JSON.stringify(makeBackup(other, NOW));
  const restored = save(other, restoreRows(other, readBackup(file)));
  expect(plain(restored)).toEqual(plain(full));
  expect(plain(save(restored, restoreRows(restored, readBackup(before))))).toEqual(plain(other));
});

it.each([
  ['not json', "can't be read"],
  ['{"app":"shelf","tables":{}}', "isn't a backup"],
  ['{"app":"planner","version":2,"tables":{}}', 'newer version'],
  ['{"app":"planner","version":1,"tables":{"ticks":[{"id":"x","habitId":"h","day":"2027-02-30","done":true}]}}', 'damaged'],
])('refuses %s', (text, message) => expect(() => readBackup(text)).toThrow(message));
