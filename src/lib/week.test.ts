import { describe, expect, it } from 'vitest';
import { applyRows, newId } from './data';
import { addDays, weekNumber, weekOf, type DayKey } from './dates';
import { describe as say, readThoughts } from './parse';
import { addTask, dayScore, editTask, leftovers, plannedOn, reschedule, tick, todoList } from './tasks';
import { save, start, task } from './testing';
import type { Data } from './types';
import { sideBySide, snapLength, snapStart } from './week';

const TODAY = '2027-03-18'; // a Thursday
const YESTERDAY = '2027-03-17';
const NOW = new Date('2027-03-18T09:00:00+05:30');
const on = (data: Data, day: DayKey, title?: string) => plannedOn(data, day).find((i) => !title || i.task.title === title)!;
const times = (data: Data, day: DayKey) => plannedOn(data, day).map((i) => `${i.task.title} ${i.task.start} ${i.task.length}`);

describe('clear your head', () => {
  it('sorts every line of the table into the week or the list, in order', () => {
    const typed = 'call plumber friday 11am\ngym every monday 7pm\n\n  rent 1 april\n- call mom at 6\n• buy flowers\n   ';
    expect(readThoughts(typed, NOW).map((t) => `${t.title}: ${say(t, TODAY)}`)).toEqual([
      'Call plumber: Tomorrow, 11:00 am',
      'Gym: Every Monday, 7:00 pm',
      'Rent: Thu 1 April',
      'Call mom: Today, 6:00 pm',
      'Buy flowers: No date',
    ]);
  });

  it('says when a repeat starts only if it skips the next one', () => {
    expect(readThoughts('gym every thursday 7am\ngym every thursday 7pm', NOW).map((t) => say(t, TODAY))).toEqual(['Every Thursday, 7:00 am, from Thu 25 March', 'Every Thursday, 7:00 pm']);
  });

  it('saves them all at once, and one undo takes them all back', () => {
    const before = start({ tasks: [task()] });
    const rows = { tasks: readThoughts('gym every monday 7pm\nbuy flowers\ngift idea for Dad', NOW).flatMap((t) => addTask(t, TODAY).tasks!) };
    const step = applyRows(before, rows, 5000);
    expect([todoList(step.data, TODAY).map((i) => i.task.title), times(step.data, '2027-03-22')]).toEqual([['Buy flowers', 'Gift idea for Dad'], ['Gym 1140 30']]);
    const undone = applyRows(step.data, step.undo, 6000).data;
    expect([todoList(undone, TODAY), times(undone, '2027-03-22'), times(undone, TODAY)]).toEqual([[], [], ['Bank null 30']]);
  });
});

describe('the to-do list', () => {
  const base = start({ tasks: [task({ id: 'b', title: 'Flowers', date: null }), task({ id: 'a', title: 'Passport', date: null, createdOn: '2027-03-02' }), task({ id: 'd', title: 'Dated' })] });

  it('keeps the order things were added, and never counts towards a day', () => {
    expect(todoList(base, TODAY).map((i) => i.task.title)).toEqual(['Flowers', 'Passport']);
    const done = save(base, tick(base, todoList(base, TODAY)[0]!, TODAY));
    expect([dayScore(done, TODAY), dayScore(base, TODAY)]).toEqual([{ done: 0, total: 1 }, { done: 0, total: 1 }]);
  });

  it('keeps a ticked one until midnight, and unticks', () => {
    const done = save(base, tick(base, todoList(base, TODAY)[0]!, TODAY));
    expect(todoList(done, TODAY).map((i) => i.status)).toEqual(['done', 'open']);
    expect(todoList(done, addDays(TODAY, 1)).map((i) => i.task.title)).toEqual(['Passport']);
    expect(todoList(save(done, tick(done, todoList(done, TODAY)[0]!, TODAY)), addDays(TODAY, 1))).toHaveLength(2);
  });

  it('gives one a day, and takes it back to the list', () => {
    const dated = save(base, reschedule(base, todoList(base, TODAY)[0]!, { date: '2027-03-19', start: 600, length: 30 }, TODAY));
    expect([times(dated, '2027-03-19'), todoList(dated, TODAY).length]).toEqual([['Flowers 600 30'], 1]);
    const back = save(dated, reschedule(dated, on(dated, '2027-03-19'), { date: null, start: null, length: 30 }, TODAY));
    expect([times(back, '2027-03-19'), todoList(back, TODAY).length]).toEqual([[], 2]);
  });

  it('a task sent to the list after its day still counts as not done there', () => {
    const data = start({ tasks: [task({ date: YESTERDAY })] });
    const item = on(data, YESTERDAY);
    const sent = save(data, editTask(data, item, { title: 'Bank', area: 'life', date: null, start: null, length: 30, repeat: null }, 'one', TODAY));
    expect([dayScore(sent, YESTERDAY), todoList(sent, TODAY).map((i) => i.task.title), leftovers(sent, TODAY)]).toEqual([{ done: 0, total: 1 }, ['Bank'], []]);
  });
});

describe('dragging in the week', () => {
  let gym = start({ tasks: [task({ id: 'g', title: 'Gym', date: '2027-03-01', repeat: [0, 3], start: 1140, length: 60 })] });
  gym = save(gym, tick(gym, on(gym, '2027-03-15'), TODAY));
  const scores = (data: Data) => Array.from({ length: 21 }, (_, i) => dayScore(data, addDays(YESTERDAY, -i)));

  it('lands on quarters of an hour, inside the day', () => {
    expect([snapStart(607), snapStart(608), snapStart(-40), snapStart(1439)]).toEqual([600, 615, 0, 1425]);
    expect([snapLength(600, 652), snapLength(600, 300), snapLength(1410, 2000), snapLength(400, 430)]).toEqual([45, 15, 30, 35]);
  });

  it('moving one repeat changes only that day', () => {
    const data = save(gym, reschedule(gym, on(gym, TODAY), { date: '2027-03-19', start: 600, length: 60 }, TODAY));
    expect([times(data, TODAY), times(data, '2027-03-19'), times(data, '2027-03-22'), times(data, '2027-03-25')]).toEqual([[], ['Gym 600 60'], ['Gym 1140 60'], ['Gym 1140 60']]);
    expect(scores(data)).toEqual(scores(gym));
  });

  it('changing the length of one repeat changes only that day', () => {
    const data = save(gym, reschedule(gym, on(gym, TODAY), { date: TODAY, start: 1140, length: 90 }, TODAY));
    expect([times(data, TODAY), times(data, '2027-03-22')]).toEqual([['Gym 1140 90'], ['Gym 1140 60']]);
  });

  it('a new time on a past day keeps its tick and its score', () => {
    const data = save(gym, reschedule(gym, on(gym, '2027-03-15'), { date: '2027-03-15', start: 480, length: 60 }, TODAY));
    expect([times(data, '2027-03-15'), on(data, '2027-03-15').status, scores(data)]).toEqual([['Gym 480 60'], 'done', scores(gym)]);
  });
});

it('puts overlapping tasks side by side, and no others', () => {
  const at = (...spans: [number, number][]) => sideBySide(spans.map(([start, length], i) => ({ task: { ...task({ id: `${i}`, start, length }), updatedAt: 0 }, day: TODAY, status: 'open' as const })));
  const lanes = (...spans: [number, number][]) => at(...spans).map((l) => `${l.lane}/${l.lanes}`);
  expect(lanes([540, 60], [600, 30])).toEqual(['0/1', '0/1']);
  expect(lanes([540, 60], [570, 60], [600, 30], [700, 30])).toEqual(['0/2', '1/2', '0/2', '0/1']);
  expect(lanes([540, 30], [540, 30], [540, 30])).toEqual(['0/3', '1/3', '2/3']);
  expect(lanes()).toEqual([]);
});

it('numbers weeks from Monday, also around New Year', () => {
  expect(weekOf(TODAY)).toEqual(['2027-03-15', '2027-03-16', YESTERDAY, TODAY, '2027-03-19', '2027-03-20', '2027-03-21']);
  expect(['2027-03-18', '2026-12-31', '2027-01-01', '2027-01-03', '2027-01-04', '2027-12-31', '2028-01-03'].map(weekNumber)).toEqual([11, 53, 53, 53, 1, 52, 1]);
});

it('makes ids that sort in the order they were made', () => {
  const ids = Array.from({ length: 50 }, newId);
  expect([...ids].sort()).toEqual(ids);
  expect(new Set(ids).size).toBe(50);
});
