import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { dayInText, dayKey, type DayKey } from '../lib/dates';
import { addStep, around, finishGoal, moveStep, nextStep, progress, reopenGoal, stepsOf } from '../lib/goals';
import { areaNames } from '../lib/settings';
import { commit, commitWithUndo, currentData, useData } from '../lib/store';
import { percent, tickStep } from '../lib/tasks';
import { showToast } from '../lib/toast';
import type { Data, Goal as GoalRow, Step } from '../lib/types';
import { useNow } from '../lib/useNow';
import { Check } from '../ui/Check';
import { GoalForm } from '../ui/GoalForm';
import { GoalMap, ONLY_CENTRE, STEPS_LAYOUT } from '../ui/GoalMap';
import { NextStep } from '../ui/NextStep';
import { PlanButton, waiting, whenPlanned } from '../ui/PlanIt';

/** One goal in the middle, with its steps around it. */
export function Goal() {
  const { id = '' } = useParams();
  const { state } = useLocation();
  const data = useData();
  const today = dayKey(useNow());
  const [editing, setEditing] = useState(false);
  const goal = data.goals.get(id);
  if (!goal || goal.deleted) return <Navigate to="/goals" replace />;

  const steps = stepsOf(data, id);
  const shown = around(steps);
  const score = progress(steps);
  const next = nextStep(steps);
  const closed = !!goal.doneOn;
  const all = score.total > 0 && score.done === score.total;
  const finish = () => commitWithUndo(finishGoal(goal, today), `${goal.title} finished`);
  const reopen = () => {
    const rows = reopenGoal(currentData(), goal);
    if (rows) commitWithUndo(rows, `${goal.title} is open again`);
    else showToast('You already have five open goals. Finish one first.');
  };

  return (
    <div className="page goals" style={{ '--area': `var(--${goal.area})` }}>
      <Link className="back always" to="/goals">All goals</Link>
      <header className="page-head">
        <div>
          <h1>{goal.title}</h1>
          <p className="muted">
            {closed ? `Finished ${dayInText(goal.doneOn!, today)}` : steps.length ? 'Tap a step when it is done' : 'Break it into small steps'}
            <span className="sr-only">. {areaNames(data)[goal.area]}</span>
          </p>
        </div>
        {!editing && <button type="button" className="text-button" aria-label={`Edit ${goal.title}`} onClick={() => setEditing(true)}>Edit</button>}
      </header>

      {editing && (
        <div className="card">
          <GoalForm
            goal={goal}
            onCancel={() => setEditing(false)}
            onSave={(title, area) => { commitWithUndo({ goals: [{ ...goal, title, area }] }, `${title} saved`); setEditing(false); }}
            onRemove={() => commitWithUndo({ goals: [{ ...goal, deleted: true }] }, `${goal.title} removed`)}
          />
        </div>
      )}

      <div className="with-map">
        <GoalMap
          layout={steps.length ? STEPS_LAYOUT : ONLY_CENTRE}
          label={steps.length > shown.length ? `Next ${shown.length} steps` : 'Steps'}
          area={goal.area}
          from={state?.from}
          centre={<div className="goal-hub"><b>{score.total ? `${percent(score)}%` : '0%'}</b><span>{score.total ? `${score.done} of ${score.total} steps` : 'No steps yet'}</span></div>}
          items={shown.map((step) => ({
            id: step.id,
            content: <button type="button" className="pill" aria-pressed={!!step.doneOn} disabled={closed} onClick={() => commit(tickStep(data, step, today))}><span>{step.title}</span></button>,
          }))}
        />
        <div className="map-side">
          {all && !closed && (
            <section className="card next-step">
              <strong className="row-text">Every step is done</strong>
              <button type="button" className="main" onClick={finish}>Finish goal</button>
            </section>
          )}
          {closed && <button type="button" className="quiet" onClick={reopen}>Open it again</button>}
          {next && !closed && <NextStep data={data} goal={goal} step={next} today={today} named={false} />}
          {!closed && <AddStep goalId={id} />}
          {steps.length > 0 && (
            <section className="section">
              <h2>All steps</h2>
              <ul>{steps.map((step, i) => <StepRow key={step.id} data={data} goal={goal} step={step} today={today} first={i === 0} last={i === steps.length - 1} />)}</ul>
            </section>
          )}
          {!closed && !all && <button type="button" className="quiet" onClick={finish}>Mark the goal as finished</button>}
        </div>
      </div>
    </div>
  );
}

function AddStep({ goalId }: { goalId: string }) {
  const [title, setTitle] = useState('');
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    commit({ steps: [addStep(currentData(), goalId, title.trim())] });
    setTitle('');
  };
  return (
    <form className="add add-step" onSubmit={add}>
      <input aria-label="Add a step" placeholder="Add a step" value={title} maxLength={120} autoComplete="off" enterKeyHint="done" onChange={(event) => setTitle(event.target.value)} />
      <button type="submit" className="main">Add</button>
    </form>
  );
}

/** The box ticks. The rest of the row opens the step to change it. */
function StepRow({ data, goal, step, today, first, last }: { data: Data; goal: GoalRow; step: Step; today: DayKey; first: boolean; last: boolean }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(step.title);
  const plan = waiting(data, step, today);
  const closed = !!goal.doneOn;
  const meta = step.doneOn ? `Done ${dayInText(step.doneOn, today)}` : plan && whenPlanned(plan, today);
  const move = (by: -1 | 1) => {
    const rows = moveStep(currentData(), step, by);
    if (rows) commit(rows);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    if (title.trim() !== step.title) commitWithUndo({ steps: [{ ...step, title: title.trim() }] }, `${title.trim()} saved`);
    setOpen(false);
  };
  return (
    <li className="step">
      <div className="task">
        <button type="button" role="checkbox" className="tick" aria-checked={!!step.doneOn} aria-label={step.title} disabled={closed} onClick={() => commit(tickStep(data, step, today))}>
          <Check />
        </button>
        <button type="button" className="open" aria-expanded={open} disabled={closed} onClick={() => { setTitle(step.title); setOpen(!open); }}>
          <span className="row-name">{step.title}</span>
          {meta && <span className="row-meta">{meta}</span>}
        </button>
      </div>
      {open && !closed && !step.doneOn && <PlanButton data={data} step={step} area={goal.area} today={today} className="quiet" />}
      {open && !closed && (
        <form className="habit-form" onSubmit={save}>
          <label className="field">
            <span>Step</span>
            <input value={title} required maxLength={120} autoComplete="off" onChange={(event) => setTitle(event.target.value)} />
          </label>
          <div className="halves">
            <button type="button" className="quiet" disabled={first} onClick={() => move(-1)}>Move up</button>
            <button type="button" className="quiet" disabled={last} onClick={() => move(1)}>Move down</button>
          </div>
          <div className="halves">
            <button type="button" className="quiet" onClick={() => commitWithUndo({ steps: [{ ...step, deleted: true }] }, `${step.title} removed`)}>Remove</button>
            <button type="submit" className="main">Save</button>
          </div>
        </form>
      )}
    </li>
  );
}
