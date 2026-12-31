import { useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { dayKey, formatDay, formatMonth, formatRepeat, type DayKey } from '../lib/dates';
import { newId } from '../lib/data';
import { activeHabits, changeDays, monthSoFar, orderAt, restartHabit, stopHabit, stoppedHabits, streak } from '../lib/habits';
import { guessArea } from '../lib/parse';
import { commit, commitWithUndo, useData } from '../lib/store';
import type { Area, Data, Habit } from '../lib/types';
import { useNow } from '../lib/useNow';
import { days as dayCount } from '../ui/HabitRow';
import { GripIcon } from '../ui/icons';
import { AreaPicker, WeekdayPicker } from '../ui/pickers';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

export function Habits() {
  const data = useData();
  const today = dayKey(useNow());
  const [open, setOpen] = useState<string | 'new' | null>(null);
  const habits = activeHabits(data);
  const stopped = stoppedHabits(data);
  const list = useReorder(habits);

  return (
    <div className="page habits">
      <Link className="back" to="/">Back to today</Link>
      <header className="page-head">
        <div>
          <h1>Habits</h1>
          <p className="muted">{formatMonth(today)} so far</p>
        </div>
        {open !== 'new' && <button type="button" className="main" onClick={() => setOpen('new')}>Add</button>}
      </header>

      {open === 'new' && (
        <div className="card">
          <h2>New habit</h2>
          <HabitForm
            onCancel={() => setOpen(null)}
            onSave={(name, area, days) => {
              commit({ habits: [{ id: newId(), name, area, order: orderAt(habits, habits.length), periods: [{ start: today, end: null, days }] }] });
              setOpen(null);
            }}
          />
        </div>
      )}

      {!habits.length && open !== 'new' && <p className="muted">No habits yet. Add one and it counts from today.</p>}

      <ul className="cards" ref={list.ref}>
        {habits.map((habit, index) => (
          <li key={habit.id} className={list.dragging === habit.id ? 'card dragging' : 'card'} style={{ transform: list.shift(index) }}>
            <div className="habit-head">
              <span className="grip" aria-hidden="true" {...list.handle(index)}><GripIcon /></span>
              <HabitSummary data={data} habit={habit} today={today} />
              {open !== habit.id && <button type="button" className="text-button" aria-label={`Edit ${habit.name}`} onClick={() => setOpen(habit.id)}>Edit</button>}
            </div>
            <Month data={data} habit={habit} today={today} />
            {open === habit.id && (
              <HabitForm
                habit={habit}
                onCancel={() => setOpen(null)}
                onSave={(name, area, days) => {
                  commitWithUndo({ habits: [{ ...habit, name, area, periods: changeDays(habit, days, today) }] }, `${name} saved`);
                  setOpen(null);
                }}
                onStop={() => {
                  commitWithUndo({ habits: [stopHabit(habit, today)] }, `${habit.name} stopped`);
                  setOpen(null);
                }}
                onMove={(by) => list.move(index, index + by)}
                first={index === 0}
                last={index === habits.length - 1}
              />
            )}
          </li>
        ))}
      </ul>

      {stopped.length > 0 && (
        <section className="section">
          <h2>Stopped</h2>
          <ul>
            {stopped.map((habit) => (
              <li key={habit.id} className="stopped">
                <span className="row-text">
                  <span className="row-name">{habit.name}</span>
                  <span className="row-meta">Stopped {formatDay(habit.periods.at(-1)!.end!)}. Its ticks are kept.</span>
                </span>
                <button type="button" className="text-button" aria-label={`Restart ${habit.name}`} onClick={() => commitWithUndo({ habits: [{ ...habit, periods: restartHabit(habit, today) }] }, `${habit.name} restarted`)}>Restart</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function HabitSummary({ data, habit, today }: { data: Data; habit: Habit; today: DayKey }) {
  const { done, due } = monthSoFar(data, habit, today);
  const days = habit.periods.at(-1)!.days;
  return (
    <span className="row-text">
      <strong>{habit.name}</strong>
      <span className="row-meta">{streak(data, habit, today, today)} day streak, {done} of {due} in {formatMonth(today)}</span>
      {days.length < 7 && <span className="row-meta">{formatRepeat(days)}</span>}
    </span>
  );
}

function Month({ data, habit, today }: { data: Data; habit: Habit; today: DayKey }) {
  const { days, done } = monthSoFar(data, habit, today);
  const missed = days.filter((d) => d.state === 'missed').length;
  return (
    <div className="month" role="img" aria-label={`${formatMonth(today)}: ${dayCount(done)} done, ${missed} missed`} style={{ '--area': `var(--${habit.area})` }}>
      {days.map(({ day, state }) => <span key={day} className={state} />)}
    </div>
  );
}

interface FormProps {
  habit?: Habit;
  onSave: (name: string, area: Area, days: number[]) => void;
  onCancel: () => void;
  onStop?: () => void;
  onMove?: (by: -1 | 1) => void;
  first?: boolean;
  last?: boolean;
}

function HabitForm({ habit, onSave, onCancel, onStop, onMove, first, last }: FormProps) {
  const [name, setName] = useState(habit?.name ?? '');
  const [picked, setPicked] = useState<Area | null>(habit?.area ?? null);
  const [days, setDays] = useState<number[]>(habit?.periods.at(-1)?.days ?? EVERY_DAY);
  const area = picked ?? guessArea(name);
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && days.length) onSave(name.trim(), area, days);
  };
  return (
    <form className="habit-form" onSubmit={save}>
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="off" placeholder={habit ? undefined : 'Journal'} />
      </label>
      <div className="field">
        <span>{days.length ? `Due: ${formatRepeat(days).replace(/^[EW]/, (c) => c.toLowerCase())}` : 'Pick at least one day'}</span>
        <WeekdayPicker label="Days it is due" value={days} area={area} onChange={setDays} />
      </div>
      <AreaPicker value={area} onChange={setPicked} />
      {onMove && (
        <div className="halves">
          <button type="button" className="quiet" disabled={first} onClick={() => onMove(-1)}>Move up</button>
          <button type="button" className="quiet" disabled={last} onClick={() => onMove(1)}>Move down</button>
        </div>
      )}
      <div className="halves">
        {onStop ? <button type="button" className="quiet" onClick={onStop}>Stop habit</button> : <button type="button" className="quiet" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="main" disabled={!days.length}>Save</button>
      </div>
      {onStop && (
        <>
          <p className="muted small">New days start today, and past days stay as they were. Stopping keeps every day you already ticked.</p>
          <button type="button" className="text-button" onClick={onCancel}>Close without saving</button>
        </>
      )}
    </form>
  );
}

/** Drag by the handle. Only the habit that moved is saved, so two devices reordering don't clash. */
function useReorder(habits: Habit[]) {
  const ref = useRef<HTMLUListElement>(null);
  const start = useRef<{ y: number; boxes: { top: number; height: number }[] } | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null);

  const move = (from: number, to: number) => {
    const others = habits.filter((_, i) => i !== from);
    if (to === from || to < 0 || to > others.length) return;
    commit({ habits: [{ ...habits[from]!, order: orderAt(others, to) }] });
  };

  const handle = (index: number) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !ref.current) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = {
        y: event.pageY,
        boxes: [...ref.current.children].map((child) => {
          const box = child.getBoundingClientRect();
          return { top: box.top + window.scrollY, height: box.height };
        }),
      };
      setDrag({ from: index, to: index, dy: 0 });
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (!start.current) return;
      if (event.clientY < 90) window.scrollBy(0, -10);
      else if (event.clientY > window.innerHeight - 130) window.scrollBy(0, 10);
      const { y, boxes } = start.current;
      const dy = event.pageY - y;
      const middle = boxes[index]!.top + boxes[index]!.height / 2 + dy;
      const to = boxes.filter((box, i) => i !== index && box.top + box.height / 2 < middle).length;
      setDrag({ from: index, to, dy });
    },
    onPointerUp: () => {
      if (start.current && drag) move(drag.from, drag.to);
      start.current = null;
      setDrag(null);
    },
    onPointerCancel: () => {
      start.current = null;
      setDrag(null);
    },
  });

  /** How far each card stands aside while another is dragged past it. */
  const shift = (index: number): string | undefined => {
    if (!drag || !start.current) return undefined;
    if (index === drag.from) return `translateY(${drag.dy}px)`;
    const gap = start.current.boxes[drag.from]!.height + 12;
    if (index > drag.from && index <= drag.to) return `translateY(${-gap}px)`;
    if (index < drag.from && index >= drag.to) return `translateY(${gap}px)`;
    return undefined;
  };

  return { ref, handle, shift, move, dragging: drag ? habits[drag.from]?.id : undefined };
}
