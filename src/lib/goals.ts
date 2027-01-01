import { byOrder, live, newId, orderAt } from './data';
import type { DayKey } from './dates';
import type { Area, Data, Draft, Goal, Rows, Step } from './types';

/** Five circles is what the map holds on a small phone. Finished goals don't count. */
export const MOST_GOALS = 5;
/** How many steps fit around an open goal. */
export const MOST_AROUND = 8;

export const openGoals = (data: Data) => live(data.goals).filter((g) => !g.doneOn).sort(byOrder);
/** The latest one first. */
export const finishedGoals = (data: Data) =>
  live(data.goals).filter((g) => g.doneOn).sort((a, b) => b.doneOn!.localeCompare(a.doneOn!) || byOrder(a, b));

export function addGoal(data: Data, title: string, area: Area): Draft<Goal> {
  const others = openGoals(data);
  return { id: newId(), title, area, order: orderAt(others, others.length), doneOn: null };
}

export const stepsOf = (data: Data, goalId: string) => live(data.steps).filter((s) => s.goalId === goalId).sort(byOrder);

export function addStep(data: Data, goalId: string, title: string): Draft<Step> {
  const others = stepsOf(data, goalId);
  return { id: newId(), goalId, title, order: orderAt(others, others.length), doneOn: null };
}

/** Saves only the step that moved. Null when it can't go that way. */
export function moveStep(data: Data, step: Step, by: -1 | 1): Rows | null {
  const steps = stepsOf(data, step.goalId);
  const to = steps.findIndex((s) => s.id === step.id) + by;
  if (to < 0 || to >= steps.length) return null;
  return { steps: [{ ...step, order: orderAt(steps.filter((s) => s.id !== step.id), to) }] };
}

export const progress = (steps: readonly Step[]) => ({ done: steps.filter((s) => s.doneOn).length, total: steps.length });

/** The first one not done yet. */
export const nextStep = (steps: readonly Step[]) => steps.find((s) => !s.doneOn);

/**
 * The steps drawn around a goal: all of them while they fit. After that the next eight to do,
 * and the last few finished ones when fewer than eight are left.
 */
export function around(steps: readonly Step[]): Step[] {
  if (steps.length <= MOST_AROUND) return [...steps];
  const open = steps.filter((s) => !s.doneOn).slice(0, MOST_AROUND);
  const rest = steps.filter((s) => s.doneOn);
  const shown = new Set([...open, ...rest.slice(rest.length - (MOST_AROUND - open.length))]);
  return steps.filter((s) => shown.has(s));
}

export const finishGoal = (goal: Goal, today: DayKey): Rows => ({ goals: [{ ...goal, doneOn: today }] });

/** Comes back at the end of the map, if there is room for it. */
export function reopenGoal(data: Data, goal: Goal): Rows | null {
  const others = openGoals(data);
  if (others.length >= MOST_GOALS) return null;
  return { goals: [{ ...goal, doneOn: null, order: orderAt(others, others.length) }] };
}
