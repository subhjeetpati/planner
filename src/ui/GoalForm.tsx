import { useState, type FormEvent } from 'react';
import { guessArea } from '../lib/parse';
import type { Area, Goal } from '../lib/types';
import { AreaPicker } from './pickers';

/** Names a goal and picks its area. With `onRemove` it is for changing one that is there. */
export function GoalForm({ goal, onSave, onCancel, onRemove }: { goal?: Goal; onSave: (title: string, area: Area) => void; onCancel: () => void; onRemove?: () => void }) {
  const [title, setTitle] = useState(goal?.title ?? '');
  const [picked, setPicked] = useState<Area | null>(goal?.area ?? null);
  const area = picked ?? guessArea(title);
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (title.trim()) onSave(title.trim(), area);
  };
  return (
    <form className="habit-form" onSubmit={save}>
      <label className="field">
        <span>Goal</span>
        <input value={title} required maxLength={120} autoComplete="off" placeholder={goal ? undefined : 'Run a half marathon'} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <AreaPicker value={area} onChange={setPicked} />
      <div className="halves">
        {onRemove ? <button type="button" className="quiet" onClick={onRemove}>Remove</button> : <button type="button" className="quiet" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="main">Save</button>
      </div>
      {onRemove && <button type="button" className="text-button" onClick={onCancel}>Close without saving</button>}
    </form>
  );
}
