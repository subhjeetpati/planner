import { Link } from 'react-router-dom';
import { yearOf, type DayKey } from '../lib/dates';
import { nextStep, openGoals, progress, stepsOf } from '../lib/goals';
import type { Data } from '../lib/types';

/** Each open goal, how far along it is and what comes next. */
export function GoalsToday({ data, today, wide }: { data: Data; today: DayKey; wide: boolean }) {
  const goals = openGoals(data);
  return (
    <section className="section">
      <div className="section-head">
        <h2>{wide ? `Goals for ${yearOf(today)}` : 'Goals'}</h2>
        {goals.length > 0 && <Link className="text-button" to="/goals">{wide ? 'Open map' : 'See all'}</Link>}
      </div>
      {goals.length > 0 ? (
        <ul className="goals-today">
          {goals.map((goal) => {
            const steps = stepsOf(data, goal.id);
            const { done, total } = progress(steps);
            const next = nextStep(steps);
            return (
              <li key={goal.id} style={{ '--area': `var(--${goal.area})` }}>
                <Link to={`/goals/${goal.id}`}>
                  <span className="goal-line"><strong>{goal.title}</strong><span className="row-meta">{total ? `${done} of ${total}` : 'No steps yet'}</span></span>
                  <div className="bar"><div style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
                  <span className="row-meta">{next ? `Next: ${next.title}` : total ? 'Every step is done' : 'Break it into small steps'}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          <p className="muted">No goals yet. Pick one thing you want from this year.</p>
          <Link className="quiet" to="/goals">Add a goal</Link>
        </>
      )}
    </section>
  );
}
