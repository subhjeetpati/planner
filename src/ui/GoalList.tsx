import { useImperativeHandle, useState, type Ref } from 'react';
import { addGoal, MOST_GOALS, openGoals } from '../lib/goals';
import { guessArea } from '../lib/parse';
import { areaNames } from '../lib/settings';
import { commit, commitWithUndo, currentData, useData } from '../lib/store';
import type { Area } from '../lib/types';
import { GoalForm } from './GoalForm';
import { AreaPicker } from './pickers';

/** Lets a page add what is still sitting in the box when moving on. */
export interface Unfinished {
  finish: () => void;
}

/** Up to five open goals, for first-time setup. Tap one to change or remove it. */
export function GoalList({ ref }: { ref?: Ref<Unfinished> }) {
  const data = useData();
  const goals = openGoals(data);
  const names = areaNames(data);
  const [open, setOpen] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<Area | null>(null);
  const area = picked ?? guessArea(title);
  const full = goals.length >= MOST_GOALS;

  const add = () => {
    if (!title.trim() || openGoals(currentData()).length >= MOST_GOALS) return;
    commit({ goals: [addGoal(currentData(), title.trim(), area)] });
    setTitle('');
    setPicked(null);
  };
  useImperativeHandle(ref, () => ({ finish: add }));

  return (
    <>
      {goals.length > 0 && (
        <ul className="goal-list">
          {goals.map((goal) => (
            <li key={goal.id} className="card" style={{ '--area': `var(--${goal.area})` }}>
              {open === goal.id ? (
                <GoalForm
                  goal={goal}
                  onCancel={() => setOpen(null)}
                  onSave={(title, area) => { commit({ goals: [{ ...goal, title, area }] }); setOpen(null); }}
                  onRemove={() => { commitWithUndo({ goals: [{ ...goal, deleted: true }] }, `${goal.title} removed`); setOpen(null); }}
                />
              ) : (
                <button type="button" className="goal" onClick={() => setOpen(goal.id)}>
                  <span className="dot" />
                  <span className="row-text row-name">{goal.title}</span>
                  <span className="row-meta">{names[goal.area]}<span className="sr-only">. Change</span></span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {full ? (
        <p className="muted">That's five, the most you can work on at once.</p>
      ) : (
        <form className="new-goal" onSubmit={(event) => { event.preventDefault(); add(); }}>
          <label htmlFor="new-goal">{goals.length ? 'Another goal' : 'Your first goal'}</label>
          <div className="add">
            <input id="new-goal" placeholder="Learn ten songs on guitar" value={title} maxLength={120} autoComplete="off" enterKeyHint="done" onChange={(event) => setTitle(event.target.value)} />
            <button type="submit" className="main">Add</button>
          </div>
          {title.trim() && <AreaPicker value={area} onChange={setPicked} />}
        </form>
      )}
    </>
  );
}
