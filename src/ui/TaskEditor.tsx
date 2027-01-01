import { useState, type FormEvent } from 'react';
import { addDays, relativeDay, type DayKey } from '../lib/dates';
import { commitWithUndo, currentData } from '../lib/store';
import { canDelete, canLeaveDay, deleteTask, editTask, letGo, moveTask, type Planned, type Scope, type TaskFields } from '../lib/tasks';
import { CloseIcon } from './icons';
import { TaskInputs } from './TaskInputs';
import { useSheet } from './useSheet';

export function TaskEditor({ item, today, onClose }: { item: Planned; today: DayKey; onClose: () => void }) {
  const { task, day, status } = item;
  const listed = task.date === null;
  const past = day < today;
  const { sheet, close } = useSheet(onClose);
  const [fields, setFields] = useState<TaskFields>({
    title: task.title, area: task.area, date: listed ? null : day, start: task.start, length: task.length, repeat: task.repeat,
  });
  const [scope, setScope] = useState<Scope>('one');

  const wasRepeating = !!task.repeat;
  const wholeSeries = wasRepeating && scope === 'later';
  const showRepeat = !past && (!wasRepeating || wholeSeries);
  const unfinished = status === 'open' || status === 'letgo';

  const save = (event: FormEvent) => {
    event.preventDefault();
    const title = fields.title.trim();
    if (!title) return;
    const next: TaskFields = { ...fields, title, repeat: showRepeat && fields.repeat?.length ? fields.repeat : null };
    const away = !wholeSeries && next.date !== (listed ? null : day);
    const where = next.date ? relativeDay(next.date, today) : 'your to-do list';
    commitWithUndo(editTask(currentData(), item, next, scope, today), away ? `${title} moved to ${where}` : `${title} saved`);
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
    <dialog {...sheet} aria-labelledby="edit-task">
      <form onSubmit={save}>
        <header>
          <h2 id="edit-task">Edit task</h2>
          <button type="button" className="icon-button" aria-label="Close without saving" onClick={close}><CloseIcon /></button>
        </header>

        {/* A day that is over keeps its done items, and "this and later" follows the weekdays instead. */}
        <TaskInputs fields={fields} onChange={setFields} today={today} showDate={!wholeSeries && canLeaveDay(item, today)} dateOptional={listed || (unfinished && !wholeSeries)} showRepeat={showRepeat}>
          {wasRepeating && !past && (
            <div className="choices halves" role="group" aria-label="Which days to change">
              <button type="button" aria-pressed={scope === 'one'} onClick={() => setScope('one')}>This day only</button>
              <button type="button" aria-pressed={scope === 'later'} onClick={() => setScope('later')}>This and later days</button>
            </div>
          )}
        </TaskInputs>

        {unfinished && !wholeSeries && day <= today && (
          <button type="button" className="quiet" onClick={() => move(past || listed ? today : addDays(today, 1))}>{past || listed ? 'Move to today' : 'Move to tomorrow'}</button>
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
