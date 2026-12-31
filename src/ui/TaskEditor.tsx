import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addDays, formatLength, formatRepeat, relativeDay, weekday, type DayKey } from '../lib/dates';
import { commitWithUndo, currentData } from '../lib/store';
import { canDelete, deleteTask, editTask, letGo, moveTask, EDITABLE_DAYS, type Planned, type Scope, type TaskFields } from '../lib/tasks';
import { CloseIcon } from './icons';
import { AreaPicker, WeekdayPicker } from './pickers';

const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240, 480];

const toClock = (minutes: number | null) =>
  minutes === null ? '' : `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
function fromClock(value: string): number | null {
  const [hour, minute] = value.split(':').map(Number);
  return hour === undefined || minute === undefined || Number.isNaN(hour + minute) ? null : hour * 60 + minute;
}

export function TaskEditor({ item, today, onClose }: { item: Planned; today: DayKey; onClose: () => void }) {
  const { task, day, status } = item;
  const past = day < today;
  const dialog = useRef<HTMLDialogElement>(null);
  const [fields, setFields] = useState<TaskFields>({
    title: task.title, area: task.area, date: day, start: task.start, length: task.length, repeat: task.repeat,
  });
  const [scope, setScope] = useState<Scope>('one');
  const change = (changes: Partial<TaskFields>) => setFields((f) => ({ ...f, ...changes }));

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const wasRepeating = !!task.repeat;
  const wholeSeries = wasRepeating && scope === 'later';
  const showRepeat = !past && (!wasRepeating || wholeSeries);
  // A day that is over keeps its done items, and "this and later" follows the weekdays instead.
  const showDate = !wholeSeries && !(past && status === 'done');

  // Closing the dialog itself, rather than just removing it, puts focus back on the task.
  const close = () => dialog.current?.close();
  const save = (event: FormEvent) => {
    event.preventDefault();
    const title = fields.title.trim();
    if (!title) return;
    const next: TaskFields = {
      ...fields,
      title,
      date: fields.date ?? day,
      repeat: showRepeat && fields.repeat?.length ? fields.repeat : null,
    };
    const away = !wholeSeries && next.date !== day;
    commitWithUndo(editTask(currentData(), item, next, scope, today), away ? `${title} moved to ${relativeDay(next.date!, today)}` : `${title} saved`);
    close();
  };
  const move = (to: DayKey) => {
    commitWithUndo(moveTask(item, to, today), `${task.title} moved to ${relativeDay(to, today).toLowerCase()}`);
    close();
  };
  const remove = () => {
    commitWithUndo(deleteTask(item, scope), wholeSeries ? `${task.title} stopped from ${relativeDay(day, today)}` : `${task.title} deleted`);
    close();
  };

  return (
    <dialog ref={dialog} className="sheet" aria-labelledby="edit-task" onClose={onClose} onClick={(event) => event.target === dialog.current && close()}>
      <form onSubmit={save}>
        <header>
          <h2 id="edit-task">Edit task</h2>
          <button type="button" className="icon-button" aria-label="Close without saving" onClick={close}><CloseIcon /></button>
        </header>

        <label className="field">
          <span>Name</span>
          <input value={fields.title} onChange={(e) => change({ title: e.target.value })} required maxLength={200} autoComplete="off" />
        </label>

        {wasRepeating && !past && (
          <div className="choices halves" role="group" aria-label="Which days to change">
            <button type="button" aria-pressed={scope === 'one'} onClick={() => setScope('one')}>This day only</button>
            <button type="button" aria-pressed={scope === 'later'} onClick={() => setScope('later')}>This and later days</button>
          </div>
        )}

        <div className="field">
          <span aria-hidden="true">Area</span>
          <AreaPicker value={fields.area} onChange={(area) => change({ area })} />
        </div>

        <div className="pair">
          {showDate && (
            <label className="field">
              <span>Day</span>
              <input type="date" value={fields.date ?? ''} min={addDays(today, -EDITABLE_DAYS)} required onChange={(e) => change({ date: e.target.value || null })} />
            </label>
          )}
          <label className="field">
            <span>Time</span>
            <input type="time" value={toClock(fields.start)} onChange={(e) => change({ start: fromClock(e.target.value) })} />
          </label>
        </div>
        {fields.start !== null && (
          <div className="pair">
            <label className="field">
              <span>Length</span>
              <select value={fields.length} onChange={(e) => change({ length: Number(e.target.value) })}>
                {[...new Set([...LENGTHS, fields.length])].sort((a, b) => a - b).map((minutes) => <option key={minutes} value={minutes}>{formatLength(minutes)}</option>)}
              </select>
            </label>
            <button type="button" className="quiet level" onClick={() => change({ start: null })}>No time</button>
          </div>
        )}

        {showRepeat && (
          <div className="field">
            <span>{fields.repeat?.length ? `Repeats: ${formatRepeat(fields.repeat).toLowerCase().replace(/\b(mon|tue|wed|thu|fri|sat|sun)/g, (d) => d[0]!.toUpperCase() + d.slice(1))}` : 'Repeats: no'}</span>
            <WeekdayPicker label="Repeats on" area={fields.area} value={fields.repeat ?? []} onChange={(repeat) => {
              // Starting to repeat on a Thursday normally means Thursdays as well.
              const first = !fields.repeat?.length && fields.date && !repeat.includes(weekday(fields.date));
              change({ repeat: first ? [...repeat, weekday(fields.date!)].sort((a, b) => a - b) : repeat });
            }} />
          </div>
        )}

        {(status === 'open' || status === 'letgo') && !wholeSeries && day <= today && (
          <button type="button" className="quiet" onClick={() => move(past ? today : addDays(today, 1))}>{past ? 'Move to today' : 'Move to tomorrow'}</button>
        )}
        <div className="halves">
          {canDelete(item, today) ? (
            <button type="button" className="quiet" onClick={remove}>{wholeSeries ? 'Delete from here on' : 'Delete'}</button>
          ) : (
            <button type="button" className="quiet" disabled={status !== 'open'} onClick={() => { commitWithUndo(letGo(item), `${task.title} let go`); close(); }}>Let it go</button>
          )}
          <button type="submit" className="main">Save</button>
        </div>
        {past && <p className="muted small">Its day is over, so it still counts there if you move it or let it go.</p>}
      </form>
    </dialog>
  );
}
