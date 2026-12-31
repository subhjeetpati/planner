import { useId, useState, type FormEvent } from 'react';
import { dayKey, relativeDay, type DayKey } from '../lib/dates';
import { describe, parseLine } from '../lib/parse';
import { commit, commitWithUndo } from '../lib/store';
import { addTask } from '../lib/tasks';

/** Reads "Dentist tomorrow 3pm". Anything with no day goes on the day being shown. */
function read(text: string, now: Date, shown: DayKey) {
  const parsed = parseLine(text, now);
  const onShown = !parsed.dayTyped && (parsed.date === null || shown !== dayKey(now));
  return { ...parsed, date: onShown ? shown : parsed.date! };
}

export function AddTask({ day }: { day: DayKey }) {
  const [text, setText] = useState('');
  const hint = useId();
  const now = new Date();
  const today = dayKey(now);
  const typed = text.trim() ? read(text, now, day) : null;
  const understood = typed && (typed.date !== day || typed.start !== null || typed.repeat);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    const at = new Date();
    const { title, area, date, start, length, repeat } = read(text, at, day);
    const rows = addTask({ title, area, date, start, length, repeat }, dayKey(at));
    if (date === day) commit(rows);
    else commitWithUndo(rows, `${title} added: ${describe({ date, start, repeat }, dayKey(at))}`);
    setText('');
  };

  return (
    <form className="add" onSubmit={add}>
      <input
        aria-label={day === today ? 'Add to today' : `Add to ${relativeDay(day, today)}`}
        aria-describedby={hint}
        placeholder="Dentist tomorrow 3pm"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
      />
      <button type="submit" className="main">Add</button>
      <p id={hint} className="muted small" aria-live="polite">{understood ? `${typed.title}: ${describe(typed, today)}` : ''}</p>
    </form>
  );
}
