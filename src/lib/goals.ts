import { byOrder, live, newId, orderAt } from './data';
import type { Area, Data, Draft, Goal } from './types';

/** Five circles is what the map holds on a small phone. Finished goals don't count. */
export const MOST_GOALS = 5;

export const openGoals = (data: Data) => live(data.goals).filter((g) => !g.doneOn).sort(byOrder);

export function addGoal(data: Data, title: string, area: Area): Draft<Goal> {
  const others = openGoals(data);
  return { id: newId(), title, area, order: orderAt(others, others.length), doneOn: null };
}
