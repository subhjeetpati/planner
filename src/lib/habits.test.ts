import { describe, expect, it } from 'vitest';
import { orderAt } from './data';
import { addDays, type DayKey } from './dates';
import { activeHabits, changeDays, dayState, isDue, monthSoFar, restartHabit, setTick, stopHabit, stoppedHabits, streak } from './habits';
import { dayScore } from './tasks';
import { EVERY_DAY, habit, save, start } from './testing';
import type { Data, Habit } from './types';

const TODAY = '2027-03-18'; // a Thursday
const get = (data: Data) => data.habits.get('h')!;
const ticked = (data: Data, ...days: DayKey[]) => save(data, { ticks: days.map((day) => setTick(get(data), day, true)) });
const between = (from: DayKey, to: DayKey) => {
  const days: DayKey[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
};
const scores = (data: Data, from: DayKey, to: DayKey) => between(from, to).map((day) => dayScore(data, day));
const change = (data: Data, fields: Partial<Habit>) => save(data, { habits: [{ ...get(data), ...fields }] });

describe('streak', () => {
  const base = ticked(start({ habits: [habit()] }), ...between('2027-03-10', '2027-03-17'));

  it('leaves today out until it is ticked, and never breaks before midnight', () => {
    expect(streak(base, get(base), TODAY, TODAY)).toBe(8);
    expect(streak(ticked(base, TODAY), get(base), TODAY, TODAY)).toBe(9);
    expect(streak(base, get(base), '2027-03-19', '2027-03-19')).toBe(0);
  });

  it('skips days it was not due', () => {
    // Mondays, Wednesdays and Fridays
    let data = start({ habits: [habit({ periods: [{ start: '2027-03-01', end: null, days: [0, 2, 4] }] })] });
    data = ticked(data, '2027-03-12', '2027-03-15', '2027-03-17');
    expect(streak(data, get(data), TODAY, TODAY)).toBe(3);
  });

  it('is exactly as it was after ticking and unticking ten times', () => {
    let data = base;
    const before = [streak(data, get(data), TODAY, TODAY), dayScore(data, TODAY)];
    for (let i = 0; i < 10; i++) {
      data = save(data, { ticks: [setTick(get(data), TODAY, true)] });
      data = save(data, { ticks: [setTick(get(data), TODAY, false)] });
    }
    expect([streak(data, get(data), TODAY, TODAY), dayScore(data, TODAY)]).toEqual(before);
  });

  it('grows when yesterday is ticked late', () => {
    const data = ticked(start({ habits: [habit()] }), '2027-03-15', '2027-03-16');
    expect(streak(data, get(data), TODAY, TODAY)).toBe(0);
    expect(streak(ticked(data, '2027-03-17'), get(data), TODAY, TODAY)).toBe(3);
  });
});

describe('changing a habit', () => {
  const base = ticked(start({ habits: [habit()] }), ...between('2027-03-10', '2027-03-17'));
  const past = scores(base, '2027-02-25', '2027-03-17');
  const samePast = (data: Data) => expect(scores(data, '2027-02-25', '2027-03-17')).toEqual(past);

  it('rename or new area: same habit, streak and history', () => {
    const data = change(base, { name: 'Write', area: 'work' });
    expect(streak(data, get(data), TODAY, TODAY)).toBe(8);
    samePast(data);
  });

  it('new days apply from today, and the streak carries on', () => {
    const data = change(base, { periods: changeDays(get(base), [0], TODAY) });
    expect(isDue(get(data), '2027-03-17')).toBe(true);
    expect(isDue(get(data), TODAY)).toBe(false);
    expect(isDue(get(data), '2027-03-22')).toBe(true);
    expect(streak(data, get(data), TODAY, TODAY)).toBe(8);
    samePast(data);
  });

  it('days changed twice on one day leave one change behind', () => {
    const once = change(base, { periods: changeDays(get(base), [0], TODAY) });
    const twice = change(once, { periods: changeDays(get(once), EVERY_DAY, TODAY) });
    expect(get(twice).periods).toHaveLength(2);
    expect(streak(twice, get(twice), TODAY, TODAY)).toBe(8);
    samePast(twice);
  });

  it('stopping takes it off from today and keeps every tick', () => {
    const data = save(base, { habits: [stopHabit(get(base), TODAY)] });
    expect(isDue(get(data), TODAY)).toBe(false);
    expect(activeHabits(data)).toEqual([]);
    expect(stoppedHabits(data)).toHaveLength(1);
    expect(data.ticks).toEqual(base.ticks);
    samePast(data);
  });

  it('stopping a habit added today leaves nothing behind', () => {
    const data = start({ habits: [habit({ periods: [{ start: TODAY, end: null, days: EVERY_DAY }] })] });
    const after = save(data, { habits: [stopHabit(get(data), TODAY)] });
    expect([...activeHabits(after), ...stoppedHabits(after)]).toEqual([]);
  });

  it('stopping on the day its days changed still stops the earlier days', () => {
    const changed = change(base, { periods: changeDays(get(base), [3], TODAY) });
    const data = save(changed, { habits: [stopHabit(get(changed), TODAY)] });
    expect(stoppedHabits(data)).toHaveLength(1);
    expect(isDue(get(data), '2027-03-25')).toBe(false);
    samePast(data);
  });

  it('a new habit counts from today, starting at 0', () => {
    const data = save(base, { habits: [habit({ id: 'n', periods: [{ start: TODAY, end: null, days: EVERY_DAY }] })] });
    expect(streak(data, data.habits.get('n')!, TODAY, TODAY)).toBe(0);
    expect(dayScore(data, TODAY)).toEqual({ done: 0, total: 2 });
    samePast(data);
  });

  it('restarting brings history back, starts at 0, and the gap is not missed', () => {
    const stopped = save(base, { habits: [stopHabit(get(base), TODAY)] });
    const back = '2027-04-02';
    const data = change(stopped, { periods: restartHabit(get(stopped), back) });
    expect(streak(data, get(data), back, back)).toBe(0);
    expect(streak(ticked(data, back), get(data), back, back)).toBe(1);
    expect(dayState(data, get(data), '2027-03-25', back)).toBe('off');
    expect(dayState(data, get(data), '2027-03-17', back)).toBe('done');
    expect(dayScore(data, '2027-03-25')).toBeNull();
    samePast(data);
  });

  it('restarting on the same day just undoes the stop', () => {
    const stopped = save(base, { habits: [stopHabit(get(base), TODAY)] });
    const data = change(stopped, { periods: restartHabit(get(stopped), TODAY) });
    expect(get(data).periods).toEqual(get(base).periods);
    expect(streak(data, get(data), TODAY, TODAY)).toBe(8);
  });
});

it('counts the month so far over days it was due', () => {
  const data = ticked(start({ habits: [habit({ periods: [{ start: '2027-03-05', end: null, days: EVERY_DAY }] })] }), ...between('2027-03-08', '2027-03-17'));
  const month = monthSoFar(data, get(data), TODAY);
  expect([month.days.length, month.done, month.due]).toEqual([31, 10, 14]);
  expect(month.days.map((d) => d.state[0]).join('')).toBe('ooooMMMddddddddddo'.replace(/M/g, 'm').padEnd(31, 'o'));
});

it('finds an order between two neighbours', () => {
  const others = [habit({ id: 'a', order: 1 }), habit({ id: 'b', order: 2 })] as Habit[];
  expect([orderAt(others, 0), orderAt(others, 1), orderAt(others, 2), orderAt([], 0)]).toEqual([0, 1.5, 3, 0]);
});
