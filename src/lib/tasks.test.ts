import { describe, expect, it } from 'vitest';
import { applyRows, mergeRows } from './data';
import { addDays, type DayKey } from './dates';
import { setTick } from './habits';
import {
  addTask, canDelete, dayScore, deleteTask, distinct, editTask, isEditable, leftovers, letGo, moveLeftovers, moveTask, nextUp, percent, plannedOn, tick,
  type TaskFields,
} from './tasks';
import { habit, save, start, task } from './testing';
import type { Data, Task } from './types';

const TODAY = '2027-03-18'; // a Thursday
const YESTERDAY = '2027-03-17';
const on = (data: Data, day: DayKey, title?: string) => plannedOn(data, day).find((i) => !title || i.task.title === title)!;
const titles = (data: Data, day: DayKey) => plannedOn(data, day).map((i) => i.task.title);
const fields = (t: Task, changes: Partial<TaskFields> = {}): TaskFields => ({
  title: t.title, area: t.area, date: t.date, start: t.start, length: t.length, repeat: t.repeat, ...changes,
});
const history = (data: Data) => Array.from({ length: 21 }, (_, i) => dayScore(data, addDays(YESTERDAY, -i)));

describe('day score', () => {
  it('counts tasks dated that day and habits due that day, and nothing else', () => {
    let data = start({ habits: [habit()], tasks: [task(), task({ id: 'list', date: null }), task({ id: 'other', date: '2027-03-19' })] });
    expect(dayScore(data, TODAY)).toEqual({ done: 0, total: 2 });
    data = save(data, tick(data, on(data, TODAY), TODAY));
    expect(dayScore(data, TODAY)).toEqual({ done: 1, total: 2 });
    data = save(data, { ticks: [setTick(data.habits.get('h')!, TODAY, true)] });
    expect(dayScore(data, TODAY)).toEqual({ done: 2, total: 2 });
  });

  it('is empty on a day with nothing due', () => expect(dayScore(start(), TODAY)).toBeNull());

  it('only reads 100% when everything is done', () => {
    expect([percent({ done: 0, total: 3 }), percent({ done: 1, total: 3 }), percent({ done: 299, total: 300 }), percent({ done: 1, total: 300 }), percent({ done: 3, total: 3 })])
      .toEqual([0, 33, 99, 1, 100]);
  });

  it('is exactly as it was after ticking and unticking ten times', () => {
    let data = start({ tasks: [task()] });
    for (let i = 0; i < 20; i++) data = save(data, tick(data, on(data, TODAY), TODAY));
    expect(dayScore(data, TODAY)).toEqual({ done: 0, total: 1 });
  });
});

describe('a single task', () => {
  it('sorts by time, with no time last', () => {
    const data = start({ tasks: [task({ id: 'a', title: 'None' }), task({ id: 'b', title: 'Late', start: 900 }), task({ id: 'c', title: 'Early', start: 60 })] });
    expect(titles(data, TODAY)).toEqual(['Early', 'Late', 'None']);
  });

  it('moves from today without leaving a mark on today', () => {
    let data = start({ tasks: [task()] });
    data = save(data, moveTask(on(data, TODAY), '2027-03-19', TODAY));
    expect([dayScore(data, TODAY), titles(data, '2027-03-19')]).toEqual([null, ['Bank']]);
  });

  it.each(['move', 'let go', 'edit the date'])('%s after its day is over: still not done on that day', (way) => {
    let data = start({ tasks: [task({ date: YESTERDAY }), task({ id: 'x', title: 'Done', date: YESTERDAY })] });
    data = save(data, tick(data, on(data, YESTERDAY, 'Done'), TODAY));
    const item = on(data, YESTERDAY, 'Bank');
    data = save(data, way === 'move' ? moveTask(item, TODAY, TODAY) : way === 'let go' ? letGo(item) : editTask(data, item, fields(item.task, { date: TODAY }), 'one', TODAY));
    expect(dayScore(data, YESTERDAY)).toEqual({ done: 1, total: 2 });
    expect(titles(data, TODAY)).toEqual(way === 'let go' ? [] : ['Bank']);
    expect(leftovers(data, TODAY)).toEqual([]);
    if (way !== 'let go') expect(dayScore(save(data, tick(data, on(data, TODAY), TODAY)), YESTERDAY)).toEqual({ done: 1, total: 2 });
  });

  it('keeps its tick when it starts to repeat, and when it stops', () => {
    let data = start({ tasks: [task()] });
    data = save(data, tick(data, on(data, TODAY), TODAY));
    data = save(data, editTask(data, on(data, TODAY), fields(on(data, TODAY).task, { repeat: [3] }), 'one', TODAY));
    expect([on(data, TODAY).status, on(data, '2027-03-25').status]).toEqual(['done', 'open']);
    data = save(data, editTask(data, on(data, TODAY), fields(on(data, TODAY).task, { repeat: null }), 'later', TODAY));
    expect([on(data, TODAY).status, titles(data, '2027-03-25')]).toEqual(['done', []]);
  });

  it('can be deleted from a past day only if it was written in afterwards', () => {
    const data = start({ tasks: [task({ date: YESTERDAY }), task({ id: 'late', title: 'Late', date: YESTERDAY, createdOn: TODAY })] });
    expect([canDelete(on(data, YESTERDAY, 'Bank'), TODAY), canDelete(on(data, YESTERDAY, 'Late'), TODAY)]).toEqual([false, true]);
  });
});

describe('a repeating task', () => {
  // Every day from 1 March, ticked on the 15th and on today.
  let base = start({ tasks: [task({ title: 'Gym', date: '2027-03-01', repeat: [0, 1, 2, 3, 4, 5, 6], start: 1140 })] });
  base = save(base, tick(base, on(base, '2027-03-15'), TODAY), tick(base, on(base, TODAY), TODAY));
  const past = history(base);

  it('ticks one day at a time', () => {
    expect(['2027-03-15', '2027-03-16', TODAY].map((d) => on(base, d).status)).toEqual(['done', 'open', 'done']);
  });

  it('moving one repeat changes only that day', () => {
    const data = save(base, moveTask(on(base, '2027-03-20'), '2027-03-21', TODAY));
    expect([titles(data, '2027-03-19'), titles(data, '2027-03-20'), titles(data, '2027-03-21'), titles(data, '2027-03-22')])
      .toEqual([['Gym'], [], ['Gym', 'Gym'], ['Gym']]);
    expect(history(data)).toEqual(past);
  });

  it('changing this day only leaves the other days alone and keeps the tick', () => {
    const data = save(base, editTask(base, on(base, TODAY), fields(on(base, TODAY).task, { title: 'Swim', date: TODAY }), 'one', TODAY));
    expect([titles(data, TODAY), on(data, TODAY).status, titles(data, '2027-03-19'), titles(data, YESTERDAY)]).toEqual([['Swim'], 'done', ['Gym'], ['Gym']]);
  });

  it('changing this and later days never rewrites the past', () => {
    const skipped = save(base, deleteTask(on(base, '2027-03-24'), 'one'));
    const data = save(skipped, editTask(skipped, on(skipped, TODAY), fields(on(base, TODAY).task, { title: 'Swim', repeat: [2, 3], date: TODAY }), 'later', TODAY));
    expect(history(data)).toEqual(past);
    expect([titles(data, YESTERDAY), titles(data, TODAY), titles(data, '2027-03-19'), titles(data, '2027-03-25')]).toEqual([['Gym'], ['Swim'], [], ['Swim']]);
    expect(on(data, TODAY).status).toBe('done');
    expect(titles(data, '2027-03-24')).toEqual([]); // the day taken off stays off
  });

  it('deletes one day, or this and later days', () => {
    const one = save(base, deleteTask(on(base, TODAY), 'one'));
    expect([titles(one, TODAY), titles(one, '2027-03-19')]).toEqual([[], ['Gym']]);
    const later = save(base, deleteTask(on(base, TODAY), 'later'));
    expect([titles(later, YESTERDAY), titles(later, TODAY), titles(later, '2027-03-30')]).toEqual([['Gym'], [], []]);
    expect(history(later)).toEqual(past);
  });

  it('editing a past day keeps that day the same size', () => {
    const data = save(base, editTask(base, on(base, '2027-03-15'), fields(on(base, '2027-03-15').task, { title: 'Run', date: '2027-03-15' }), 'one', TODAY));
    expect([titles(data, '2027-03-15'), on(data, '2027-03-15').status]).toEqual([['Run'], 'done']);
    expect(history(data)).toEqual(past);
  });
});

describe('left from earlier days', () => {
  it('finds the last seven days, but not a repeat that is due again today', () => {
    const data = start({
      tasks: [
        task({ id: 'a', title: 'Yesterday', date: YESTERDAY }),
        task({ id: 'b', title: 'Week ago', date: '2027-03-11' }),
        task({ id: 'c', title: 'Too old', date: '2027-03-10' }),
        task({ id: 'd', title: 'Daily', date: '2027-03-01', repeat: [0, 1, 2, 3, 4, 5, 6] }),
        task({ id: 'e', title: 'Mon and Wed', date: '2027-03-01', repeat: [0, 2] }),
      ],
    });
    const left = leftovers(data, TODAY);
    expect(distinct(left).map((i) => i.task.title).sort()).toEqual(['Mon and Wed', 'Week ago', 'Yesterday']);
    const before = history(data);
    const moved = save(data, moveLeftovers(left, TODAY));
    expect(titles(moved, TODAY).sort()).toEqual(['Daily', 'Mon and Wed', 'Week ago', 'Yesterday']);
    expect(leftovers(moved, TODAY)).toEqual([]);
    expect(history(moved)).toEqual(before);
  });

  it('lets a week be changed, and no more', () => {
    expect([TODAY, '2027-03-11', '2027-03-10', '2027-04-01'].map((d) => isEditable(d, TODAY))).toEqual([true, true, false, true]);
  });
});

it('says what is next: by the clock, then whatever is still open', () => {
  const data = start({ tasks: [task({ id: 'a', title: 'Nine', start: 540 }), task({ id: 'b', title: 'Two', start: 840 }), task({ id: 'c', title: 'Any' })] });
  const next = (minutes: number) => nextUp(plannedOn(data, TODAY), minutes)?.task.title;
  expect([next(0), next(600), next(900)]).toEqual(['Nine', 'Two', 'Nine']);
});

describe('saving', () => {
  it('undo puts everything back, even within the same millisecond', () => {
    const base = start({ tasks: [task({ date: YESTERDAY })] });
    const step = applyRows(base, moveTask(on(base, YESTERDAY), TODAY, TODAY), 5);
    const undone = applyRows(step.data, step.undo, 5).data;
    expect([titles(undone, TODAY), on(undone, YESTERDAY).status]).toEqual([[], 'open']);
  });

  it('keeps ticks made on two devices', () => {
    const base = start({ habits: [habit(), habit({ id: 'g' })] });
    const phone = applyRows(base, { ticks: [setTick(base.habits.get('h')!, TODAY, true)] }, 50);
    const laptop = applyRows(base, { ticks: [setTick(base.habits.get('g')!, TODAY, true)] }, 60);
    expect(dayScore(mergeRows(phone.data, laptop.written), TODAY)).toEqual({ done: 2, total: 2 });
    expect(dayScore(mergeRows(laptop.data, phone.written), TODAY)).toEqual({ done: 2, total: 2 });
  });

  it('adds a task from the add box', () => {
    const data = start(addTask({ title: 'Dentist', area: 'body', date: TODAY, start: 900, length: 30, repeat: null }, TODAY));
    expect(titles(data, TODAY)).toEqual(['Dentist']);
  });
});
