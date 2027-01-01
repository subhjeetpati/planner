import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { dayInText, dayKey, yearOf, type DayKey } from '../lib/dates';
import { addGoal, finishedGoals, MOST_GOALS, nextStep, openGoals, progress, stepsOf } from '../lib/goals';
import { userName } from '../lib/settings';
import { commit, useData } from '../lib/store';
import type { Goal, Step } from '../lib/types';
import { useNow } from '../lib/useNow';
import { useWide } from '../lib/useWide';
import { GoalForm } from '../ui/GoalForm';
import { GoalMap, GOALS_LAYOUT, ONLY_CENTRE, placeOf } from '../ui/GoalMap';
import { NextStep } from '../ui/NextStep';
import { waiting } from '../ui/PlanIt';

/** My year in the middle, with up to five goals around it. */
export function Goals() {
  const data = useData();
  const today = dayKey(useNow());
  const wide = useWide();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const goals = openGoals(data);
  const finished = finishedGoals(data);
  // Two devices can each add a fifth goal while apart. The map holds five, so a list takes the rest.
  const mapped = goals.slice(0, MOST_GOALS);
  const extra = goals.slice(MOST_GOALS);
  const name = userName(data);
  const owner = name ? `${name}'s` : 'My';

  const next = mapped.flatMap((goal) => {
    const step = nextStep(stepsOf(data, goal.id));
    return step ? [{ goal, step }] : [];
  });
  // On a phone there is room for one: the first that still needs a day.
  const shown = wide ? next : [next.find(({ step }) => !waiting(data, step, today)) ?? next[0]].filter((item) => !!item);

  return (
    <div className="page goals">
      <header className="page-head">
        <div>
          <h1>Goals</h1>
          <p className="muted">{goals.length ? 'Tap a goal to see its steps' : `What do you want from ${yearOf(today)}?`}</p>
        </div>
        {!adding && goals.length < MOST_GOALS && <button type="button" className="main" onClick={() => setAdding(true)}>Add</button>}
      </header>

      {adding && (
        <div className="card">
          <h2>New goal</h2>
          <GoalForm
            onCancel={() => setAdding(false)}
            onSave={(title, area) => {
              const goal = addGoal(data, title, area);
              commit({ goals: [goal] });
              navigate(`/goals/${goal.id}`);
            }}
          />
        </div>
      )}

      <div className="with-map">
        <GoalMap
          layout={goals.length ? GOALS_LAYOUT : ONLY_CENTRE}
          label="Goals"
          centre={<div className={`hub${owner.length > 11 ? ' tiny' : owner.length > 7 ? ' small-name' : ''}`}><span>{owner}</span><span>{yearOf(today)}</span></div>}
          items={mapped.map((goal, i) => ({ id: goal.id, content: <Orb goal={goal} steps={stepsOf(data, goal.id)} from={placeOf(GOALS_LAYOUT, mapped.length, i)} /> }))}
        />
        <div className="map-side">
          {shown.map(({ goal, step }) => <NextStep key={goal.id} data={data} goal={goal} step={step} today={today} named={mapped.length > 1} />)}
          {!goals.length && <p className="muted">Your goals go around the middle, each with a ring that fills as its steps get done. Pick up to five.</p>}
          {goals.length >= MOST_GOALS && <p className="muted">That's {goals.length === 5 ? 'five' : goals.length} goals, {goals.length > MOST_GOALS ? 'more than the five that fit' : 'the most you can work on at once'}. Finish one to make room.</p>}
          {extra.length > 0 && <GoalRows title="Also open" goals={extra} today={today} />}
          {finished.length > 0 && <GoalRows title="Finished" goals={finished} today={today} />}
        </div>
      </div>
    </div>
  );
}

const RADIUS = 48;
const AROUND = 2 * Math.PI * RADIUS;

function Orb({ goal, steps, from }: { goal: Goal; steps: Step[]; from: { x: string; y: string } }) {
  const { done, total } = progress(steps);
  const share = total ? done / total : 0;
  return (
    <Link className="orb" to={`/goals/${goal.id}`} state={{ from }} style={{ '--area': `var(--${goal.area})` }}>
      <svg aria-hidden="true" viewBox="0 0 104 104" fill="none" strokeWidth="6">
        <circle cx="52" cy="52" r={RADIUS} stroke="var(--track)" />
        {share > 0 && <circle cx="52" cy="52" r={RADIUS} stroke="var(--area)" strokeLinecap="round" strokeDasharray={`${share * AROUND} ${AROUND}`} transform="rotate(-90 52 52)" />}
      </svg>
      <span className="orb-name">{goal.title}</span>
      <span className="orb-count">{total ? `${done} of ${total}` : 'No steps'}<span className="sr-only">{total ? ' steps done' : ' yet'}</span></span>
    </Link>
  );
}

function GoalRows({ title, goals, today }: { title: string; goals: Goal[]; today: DayKey }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      <ul>
        {goals.map((goal) => (
          <li key={goal.id} className="goal-row" style={{ '--area': `var(--${goal.area})` }}>
            <Link to={`/goals/${goal.id}`}>
              <span className="dot" />
              <span className="row-text">
                <span className="row-name">{goal.title}</span>
                {goal.doneOn && <span className="row-meta">Finished {dayInText(goal.doneOn, today)}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
