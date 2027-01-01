import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { addStep, around, finishGoal, finishedGoals, moveStep, nextStep, openGoals, progress, reopenGoal, stepsOf } from './goals';
import { dayScore, deleteTask, letGo, moveTask, planOf, plannedOn, planStep, tick, tickStep } from './tasks';
import { save, start } from './testing';
import type { Data } from './types';

const TODAY = '2027-03-18'; // a Thursday
const TOMORROW = '2027-03-19';
const goal = (id = 'g', order = 0) => ({ id, title: 'Half marathon', area: 'body' as const, order, doneOn: null });
const step = (n: number, doneOn: string | null = null) => ({ id: `s${n}`, goalId: 'g', title: `Step ${n}`, order: n, doneOn });
const base = start({ goals: [goal()], steps: [step(1, '2027-03-01'), step(2), step(3)] });
const one = (data: Data, id = 's2') => data.steps.get(id)!;
const plan = (data: Data, date: string, startsAt: number | null = null, today = TODAY) => save(data, planStep(data, one(data), 'body', { date, start: startsAt }, today));
const tap = (data: Data, today = TODAY) => save(data, tickStep(data, one(data), today));
const status = (data: Data, day: string) => plannedOn(data, day).map((item) => `${item.task.title} ${item.status}`);

it('counts steps and finds the next one', () => {
  const steps = stepsOf(base, 'g');
  expect([progress(steps), nextStep(steps)!.id]).toEqual([{ done: 1, total: 3 }, 's2']);
});

it('adds to the end and moves one step at a time, saving only that step', () => {
  const data = save(base, { steps: [addStep(base, 'g', 'Race day')] });
  expect(stepsOf(data, 'g').at(-1)!.title).toBe('Race day');
  const moved = moveStep(data, one(data, 's3'), -1)!;
  expect(moved.steps).toHaveLength(1);
  expect(stepsOf(save(data, moved), 'g').map((s) => s.title)).toEqual(['Step 1', 'Step 3', 'Step 2', 'Race day']);
  expect(moveStep(data, one(data, 's1'), -1)).toBeNull();
});

it('shows every step up to eight, then the next eight to do', () => {
  const steps = (done: number, all: number) => stepsOf(start({ steps: Array.from({ length: all }, (_, i) => step(i + 10, i < done ? TODAY : null)) }), 'g');
  const numbers = (done: number, all: number) => around(steps(done, all)).map((s) => Number(s.id.slice(1)) - 10);
  expect(numbers(3, 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(numbers(3, 14)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  expect(numbers(10, 14)).toEqual([6, 7, 8, 9, 10, 11, 12, 13]);
  expect(numbers(14, 14)).toEqual([6, 7, 8, 9, 10, 11, 12, 13]);
});

describe('a planned step', () => {
  it('goes on its day, and ticking the task completes the step', () => {
    let data = plan(base, TODAY, 600);
    const item = () => plannedOn(data, TODAY)[0]!;
    expect([item().task.title, item().task.start, item().task.area]).toEqual(['Step 2', 600, 'body']);
    data = save(data, tick(data, item(), TODAY));
    expect(one(data).doneOn).toBe(TODAY);
    data = save(data, tick(data, item(), TODAY));
    expect(one(data).doneOn).toBeNull();
  });

  it('counts as done on the day its task was for', () => {
    const data = plan(base, TODAY);
    const later = save(data, tick(data, plannedOn(data, TODAY)[0]!, TOMORROW));
    expect(one(later).doneOn).toBe(TODAY);
  });

  it('ticks its task when it is tapped on the map, and unticks it again', () => {
    let data = tap(plan(base, TODAY));
    expect([one(data).doneOn, status(data, TODAY)]).toEqual([TODAY, ['Step 2 done']]);
    data = tap(data);
    expect([one(data).doneOn, status(data, TODAY)]).toEqual([null, ['Step 2 open']]);
  });

  it('comes to today when it is finished early', () => {
    const data = tap(plan(base, TOMORROW, 600));
    expect([status(data, TODAY), status(data, TOMORROW)]).toEqual([['Step 2 done'], []]);
  });

  it('leaves the day it was missed on as it was', () => {
    const data = plan(base, TODAY);
    const late = tap(data, TOMORROW);
    expect([status(late, TODAY), status(late, TOMORROW)]).toEqual([['Step 2 moved'], ['Step 2 done']]);
    expect(dayScore(late, TODAY)).toEqual({ done: 0, total: 1 });
  });

  it('moves, rather than being planned twice', () => {
    const data = plan(plan(base, TODAY), TOMORROW);
    expect([status(data, TODAY), status(data, TOMORROW)]).toEqual([[], ['Step 2 open']]);
    const missed = plan(plan(base, TODAY), addDays(TODAY, 2), null, TOMORROW);
    expect([status(missed, TODAY), status(missed, addDays(TODAY, 2))]).toEqual([['Step 2 moved'], ['Step 2 open']]);
    expect(planOf(missed, 's2', TOMORROW)!.day).toBe(addDays(TODAY, 2));
  });

  it('keeps its link when its task moves to another day', () => {
    let data = plan(base, TODAY);
    data = save(data, moveTask(plannedOn(data, TODAY)[0]!, TOMORROW, TOMORROW));
    data = save(data, tick(data, plannedOn(data, TOMORROW)[0]!, TOMORROW));
    expect(one(data).doneOn).toBe(TOMORROW);
  });

  it('can be planned again once its task was deleted or let go', () => {
    const data = plan(base, TODAY);
    const item = plannedOn(data, TODAY)[0]!;
    expect(planOf(save(data, deleteTask(item, 'one')), 's2', TODAY)).toBeUndefined();
    expect(planOf(save(data, letGo(item)), 's2', TODAY)).toBeUndefined();
  });

  it('never touches a day that is closed', () => {
    const data = plan(base, TODAY);
    const later = addDays(TODAY, 20);
    const done = tap(data, later);
    expect([one(done).doneOn, status(done, TODAY), status(done, later)]).toEqual([later, ['Step 2 open'], []]);
  });

  it('outlives the step it came from', () => {
    let data = plan(base, TODAY);
    data = save(data, { steps: [{ ...one(data), deleted: true }] });
    data = save(data, tick(data, plannedOn(data, TODAY)[0]!, TODAY));
    expect([status(data, TODAY), one(data).deleted]).toEqual([['Step 2 done'], true]);
  });
});

it('moves a finished goal to its own list, and back while there is room', () => {
  let data = save(base, { goals: [1, 2, 3, 4].map((n) => goal(`g${n}`, n)) });
  data = save(data, finishGoal(data.goals.get('g')!, TODAY));
  expect([openGoals(data).map((g) => g.id), finishedGoals(data).map((g) => g.id)]).toEqual([['g1', 'g2', 'g3', 'g4'], ['g']]);
  const back = save(data, reopenGoal(data, data.goals.get('g')!)!);
  expect(openGoals(back).map((g) => g.id)).toEqual(['g1', 'g2', 'g3', 'g4', 'g']);
  expect(reopenGoal(save(data, { goals: [goal('g5', 5)] }), data.goals.get('g')!)).toBeNull();
});
