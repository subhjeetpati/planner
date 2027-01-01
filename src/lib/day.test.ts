import { describe, expect, it } from 'vitest';
import { applyRows, mergeRows } from './data';
import { addTo, amount, line, setEntry } from './entries';
import { activeHabits, addHabit, stopHabit, stoppedHabits } from './habits';
import { areaNames, change, isSetUp, finishSetup, target, userName } from './settings';
import { daysSince, setSlip, slippedOn } from './streaks';
import { dayScore } from './tasks';
import { habit, save, start } from './testing';
import type { Data } from './types';

const TODAY = '2027-03-18';

describe('days since', () => {
  const base = start({ streaks: [{ id: 's', name: 'No sugar', order: 0, start: '2027-03-01' }] });
  const streak = base.streaks.get('s')!;
  const since = (data: Data, day = TODAY) => Object.values(daysSince(data, data.streaks.get('s')!, day));
  const slip = (data: Data, ...days: string[]) => save(data, { slips: days.map((day) => setSlip(streak, day, true)) });

  it('counts every calendar day, and today adds one at midnight', () => {
    expect([since(base), since(base, '2027-03-19'), since(base, '2027-03-01')]).toEqual([[17, 17], [18, 18], [0, 0]]);
  });

  it('restarts after a slip and keeps the best run', () => {
    const data = slip(base, '2027-03-10', '2027-03-12');
    expect([since(data), since(data, '2027-03-12'), since(data, '2027-03-11')]).toEqual([[6, 9], [0, 9], [1, 9]]);
  });

  it('is exactly as it was after a slip is undone', () => {
    const step = applyRows(base, { slips: [setSlip(streak, TODAY, true)] }, 5);
    expect([since(step.data), slippedOn(step.data, streak, TODAY)]).toEqual([[0, 17], true]);
    const undone = applyRows(step.data, step.undo, 6).data;
    expect([since(undone), slippedOn(undone, streak, TODAY)]).toEqual([[17, 17], false]);
  });

  it('slipping twice in a day is one slip, and one before the start is ignored', () => {
    expect(since(slip(base, TODAY, TODAY))).toEqual([0, 17]);
    expect(since(slip(base, '2027-02-20'))).toEqual([17, 17]);
  });
});

describe('what is written down about a day', () => {
  it('keeps each value apart, and clears it', () => {
    let data = start({ entries: [setEntry(TODAY, 'mood', 4), setEntry(TODAY, 'sleep', 7.5), setEntry(TODAY, 'line', 'Good walk')] });
    expect([amount(data, TODAY, 'mood'), amount(data, TODAY, 'sleep'), line(data, TODAY), amount(data, TODAY, 'energy'), line(data, '2027-03-17')]).toEqual([4, 7.5, 'Good walk', null, '']);
    data = save(data, { entries: [setEntry(TODAY, 'mood', null), setEntry(TODAY, 'line', '')] });
    expect([amount(data, TODAY, 'mood'), line(data, TODAY), amount(data, TODAY, 'sleep')]).toEqual([null, '', 7.5]);
  });

  it('counts past the target, and never below nothing', () => {
    let data = start();
    for (let i = 0; i < 10; i++) data = save(data, { entries: [addTo(data, TODAY, 'water', 1)] });
    expect(amount(data, TODAY, 'water')).toBe(10);
    for (let i = 0; i < 12; i++) data = save(data, { entries: [addTo(data, TODAY, 'water', -1)] });
    expect(amount(data, TODAY, 'water')).toBe(0);
  });

  it("doesn't count towards the day's score", () => {
    const data = start({ habits: [habit()], entries: [setEntry(TODAY, 'water', 8), setEntry(TODAY, 'mood', 5)], streaks: [{ id: 's', name: 'x', order: 0, start: TODAY }] });
    expect(dayScore(data, TODAY)).toEqual({ done: 0, total: 1 });
    expect(dayScore(save(data, { habits: [{ ...habit(), deleted: true }] }), TODAY)).toBeNull();
  });

  it('two devices filling in the same day keep both', () => {
    const phone = applyRows(start(), { entries: [setEntry(TODAY, 'mood', 4)] }, 50);
    const laptop = applyRows(start(), { entries: [setEntry(TODAY, 'water', 3)], settings: change('name', 'Riya').settings }, 60);
    const both = mergeRows(phone.data, laptop.written);
    expect([amount(both, TODAY, 'mood'), amount(both, TODAY, 'water'), userName(both)]).toEqual([4, 3, 'Riya']);
  });
});

it('reads settings, and falls back to the usual ones', () => {
  const none = start();
  expect([userName(none), target(none, 'water'), areaNames(none).body, isSetUp(none)]).toEqual(['', 8, 'Body', false]);
  const data = start(change('name', ' Riya '), change('target:water', 10), change('area:body', 'Health'), change('area:mind', '  '), finishSetup());
  expect([userName(data), target(data, 'water'), target(data, 'sleep'), areaNames(data).body, areaNames(data).mind, isSetUp(data)]).toEqual(['Riya', 10, 7.5, 'Health', 'Mind', true]);
});

it('adding a habit that was stopped brings that one back', () => {
  const data = start({ habits: [habit()] });
  const stopped = save(data, { habits: [stopHabit(data.habits.get('h')!, '2027-03-10')] });
  const again = save(stopped, { habits: [addHabit(stopped, 'journal', 'mind', TODAY)!] });
  expect(addHabit(again, 'JOURNAL', 'mind', TODAY)).toBeNull();
  expect([activeHabits(again).length, stoppedHabits(again).length, activeHabits(again)[0]!.periods.length]).toEqual([1, 0, 2]);
});
