import { GoalList } from '../ui/GoalList';

/** The list of goals, until the map and its steps are built in stage 5. */
export function Goals() {
  return (
    <div className="page goals">
      <h1>Goals</h1>
      <p className="muted">The map, and breaking each goal into steps, come in stage 5.</p>
      <GoalList />
    </div>
  );
}
