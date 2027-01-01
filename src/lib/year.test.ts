import { expect, it } from 'vitest';
import { changeDays, newHabit, setTick, stopHabit } from './habits';
import { moveTask, plannedOn, tick } from './tasks';
import { habit, save, start, task } from './testing';
import type { Data } from './types';
import { levelOf, yearDays, yearTotals } from './year';

const TODAY = '2027-03-18';
const levels = (data: Data, from = '2027-03-01', to = TODAY) => yearDays(data, 2027).filter(({ day }) => day >= from && day <= to).map(({ level }) => level).join('');

it.each([[null, 0], [[0, 4], 0], [[1, 4], 1], [[2, 4], 2], [[1, 2], 2], [[3, 4], 2], [[99, 100], 2], [[4, 4], 3], [[1, 1], 3]] as const)('%j is level %i', (score, level) =>
  expect(levelOf(score && { done: score[0], total: score[1] })).toBe(level));

it('has a square for every day, also in a leap year', () => {
  expect([yearDays(start(), 2027).length, yearDays(start(), 2028).length]).toEqual([365, 366]);
});

it('agrees with the day itself, repeating tasks and all', () => {
  const data = start({ tasks: [task({ date: '2027-01-04', repeat: [0, 3], until: '2027-02-01' }), task({ id: 'one', date: '2027-03-18' })], habits: [habit()] });
  for (const { day, score } of yearDays(data, 2027)) expect(score?.total ?? 0).toBe(plannedOn(data, day).length + (day >= '2027-03-01' ? 1 : 0));
});

const WEEKDAYS = [0, 1, 2, 3, 4];
const ticked = (days: number[]) => days.map((n) => setTick(habit() as never, `2027-03-${String(n).padStart(2, '0')}`, true));

it('passes over days with nothing due, and a day that is not over', () => {
  // Weekdays only from Monday the 1st: two full weeks, then a miss on the 16th.
  const data = start({ habits: [habit({ periods: [{ start: '2027-03-01', end: null, days: WEEKDAYS }] })], ticks: ticked([1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 15, 17]) });
  expect(levels(data)).toBe('333330033333003030');
  expect(yearTotals(yearDays(data, 2027), TODAY)).toEqual({ full: 12, best: 11 });
  const full = save(data, { ticks: ticked([18]) });
  expect(yearTotals(yearDays(full, 2027), TODAY)).toEqual({ full: 13, best: 11 });
});

it('keeps past days as they were when habits are added, changed and stopped', () => {
  const journal = habit();
  let data = start({ habits: [journal, habit({ id: 'w', name: 'Walk' })], ticks: ticked([1, 2, 3, 5, 8, 13, 17]) });
  const before = levels(data, '2027-01-01', '2027-03-17');
  const now = (id: string) => data.habits.get(id)!;
  data = save(data, { habits: [newHabit(data, 'Read', 'mind', WEEKDAYS, TODAY)] });
  expect(levels(data, '2027-01-01', '2027-03-17')).toBe(before);
  data = save(data, { habits: [{ ...now('h'), name: 'Diary', area: 'work', periods: changeDays(now('h'), [6], TODAY) }] });
  expect(levels(data, '2027-01-01', '2027-03-17')).toBe(before);
  data = save(data, { habits: [stopHabit(now('w'), TODAY)] });
  expect(levels(data, '2027-01-01', '2027-03-17')).toBe(before);
});

it('keeps past days as they were when unfinished tasks move on', () => {
  let data = start({ tasks: [task({ date: '2027-03-17' }), task({ id: 'b', date: '2027-03-17' })] });
  data = save(data, tick(data, plannedOn(data, '2027-03-17')[1]!, TODAY));
  const before = levels(data, '2027-01-01', '2027-03-17');
  data = save(data, moveTask(plannedOn(data, '2027-03-17')[0]!, TODAY, TODAY));
  expect([levels(data, '2027-01-01', '2027-03-17'), before.at(-1)]).toEqual([before, '2']);
});

it('is quick with a full year in it', () => {
  const days = yearDays(start(), 2027).map(({ day }) => day);
  const data = start({
    tasks: days.flatMap((day, i) => Array.from({ length: 10 }, (_, n) => task({ id: `t${i}-${n}`, date: day }))),
    habits: Array.from({ length: 10 }, (_, n) => habit({ id: `h${n}`, periods: [{ start: '2027-01-01', end: null, days: [0, 1, 2, 3, 4, 5, 6] }] })),
  });
  const from = performance.now();
  expect(yearDays(data, 2027)[200]!.score).toEqual({ done: 0, total: 20 });
  expect(performance.now() - from).toBeLessThan(250);
});
