import { useState, type FormEvent } from 'react';
import { newId, orderAt } from '../lib/data';
import { formatDay, isDay, yearOf, type DayKey } from '../lib/dates';
import { commit, commitWithUndo } from '../lib/store';
import { daysSince, streaks } from '../lib/streaks';
import type { Data, Streak } from '../lib/types';

export function StreakSettings({ data, today }: { data: Data; today: DayKey }) {
  const [open, setOpen] = useState<string | 'new' | null>(null);
  const all = streaks(data);
  const from = (day: DayKey) => `${formatDay(day)}${yearOf(day) === yearOf(today) ? '' : ` ${yearOf(day)}`}`;
  return (
    <section className="card section" id="streaks">
      <h2 tabIndex={-1}>Streaks</h2>
      <p className="muted">Things you're avoiding. Each one counts the days since you last did it.</p>
      {all.length > 0 && (
        <ul>
          {all.map((streak) => (
            <li key={streak.id} className="streak-row">
              {open === streak.id ? (
                <StreakForm
                  streak={streak}
                  today={today}
                  onCancel={() => setOpen(null)}
                  onSave={(name, start) => { commitWithUndo({ streaks: [{ ...streak, name, start }] }, `${name} saved`); setOpen(null); }}
                  onRemove={() => { commitWithUndo({ streaks: [{ ...streak, deleted: true }] }, `${streak.name} removed`); setOpen(null); }}
                />
              ) : (
                <>
                  <span className="row-text">
                    <span className="row-name">{streak.name}</span>
                    <span className="row-meta">Counting from {from(streak.start)}, best is {daysSince(data, streak, today).best}</span>
                  </span>
                  <button type="button" className="text-button" aria-label={`Edit ${streak.name}`} onClick={() => setOpen(streak.id)}>Edit</button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {open === 'new' ? (
        <StreakForm
          today={today}
          onCancel={() => setOpen(null)}
          onSave={(name, start) => { commit({ streaks: [{ id: newId(), name, start, order: orderAt(all, all.length) }] }); setOpen(null); }}
        />
      ) : (
        <button type="button" className="quiet" onClick={() => setOpen('new')}>Add a streak</button>
      )}
    </section>
  );
}

interface FormProps {
  streak?: Streak;
  today: DayKey;
  onSave: (name: string, start: DayKey) => void;
  onCancel: () => void;
  onRemove?: () => void;
}

function StreakForm({ streak, today, onSave, onCancel, onRemove }: FormProps) {
  const [name, setName] = useState(streak?.name ?? '');
  const [start, setStart] = useState(streak?.start ?? today);
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && isDay(start) && start <= today) onSave(name.trim(), start);
  };
  return (
    <form className="habit-form" onSubmit={save}>
      <label className="field">
        <span>What are you avoiding?</span>
        <input value={name} required maxLength={80} autoComplete="off" placeholder="No scrolling in bed" onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="field">
        <span>{streak ? 'Counting from' : 'When did you last do it?'}</span>
        <input type="date" value={start} max={today} required onChange={(event) => setStart(event.target.value)} />
      </label>
      <div className="halves">
        {onRemove ? <button type="button" className="quiet" onClick={onRemove}>Remove</button> : <button type="button" className="quiet" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="main">Save</button>
      </div>
      {onRemove && <button type="button" className="text-button" onClick={onCancel}>Close without saving</button>}
    </form>
  );
}
