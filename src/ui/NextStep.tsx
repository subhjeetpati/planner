import type { DayKey } from '../lib/dates';
import type { Data, Goal, Step } from '../lib/types';
import { PlanButton, waiting, whenPlanned } from './PlanIt';

/** The next thing to do for a goal, and the button that puts it on a day. */
export function NextStep({ data, goal, step, today, named }: { data: Data; goal: Goal; step: Step; today: DayKey; named: boolean }) {
  const plan = waiting(data, step, today);
  return (
    <section className="card next-step" aria-label={`Next step for ${goal.title}`}>
      <div className="row-text">
        <span className="row-meta">{named ? `Next for ${goal.title}` : 'Next step'}</span>
        <strong>{step.title}</strong>
        {plan && <span className="row-meta">{whenPlanned(plan, today)}</span>}
      </div>
      <PlanButton data={data} step={step} area={goal.area} today={today} />
    </section>
  );
}
