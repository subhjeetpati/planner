import { useState, type FormEvent } from 'react';
import { addDays, dayInText, formatTime, formatWeekday, fromClock, relativeDay, toClock, type DayKey } from '../lib/dates';
import { commitWithUndo, currentData } from '../lib/store';
import { planOf, planStep, type Planned } from '../lib/tasks';
import type { Area, Data, Step } from '../lib/types';
import { CloseIcon } from './icons';
import { TaskEditor } from './TaskEditor';
import { useSheet } from './useSheet';

/** Where a step's task is, when that is still to come. */
export const waiting = (data: Data, step: Step, today: DayKey): Planned | undefined => {
  const plan = planOf(data, step.id, today);
  return plan?.status === 'open' && plan.task.date !== null && plan.day >= today ? plan : undefined;
};
export const whenPlanned = ({ task, day }: Planned, today: DayKey) =>
  `Planned for ${dayInText(day, today)}${task.start === null ? '' : `, ${formatTime(task.start)}`}`;

/** The button that puts a step on a day. Once it is on one, it opens that task instead. */
export function PlanButton({ data, step, area, today, className = 'main' }: { data: Data; step: Step; area: Area; today: DayKey; className?: string }) {
  // Kept as it was when opened: saving changes the plan, and that must not swap one panel for the other.
  const [open, setOpen] = useState<Planned | 'new' | null>(null);
  const plan = waiting(data, step, today);
  const close = () => setOpen(null);
  return (
    <>
      <button type="button" className={plan ? 'quiet' : className} aria-label={`${plan ? 'Change day' : 'Plan it'}: ${step.title}`} onClick={() => setOpen(plan ?? 'new')}>{plan ? 'Change day' : 'Plan it'}</button>
      {open === 'new' ? <PlanSheet step={step} area={area} today={today} onClose={close} /> : open && <TaskEditor item={open} today={today} onClose={close} />}
    </>
  );
}

function PlanSheet({ step, area, today, onClose }: { step: Step; area: Area; today: DayKey; onClose: () => void }) {
  const { sheet, close } = useSheet(onClose);
  const [date, setDate] = useState(today);
  const [start, setStart] = useState<number | null>(null);
  const week = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n));
  const save = (event: FormEvent) => {
    event.preventDefault();
    commitWithUndo(planStep(currentData(), step, area, { date, start }, today), `${step.title} planned for ${dayInText(date, today)}`);
    close();
  };
  return (
    <dialog {...sheet} aria-labelledby="plan-it">
      <form onSubmit={save}>
        <header>
          <h2 id="plan-it">When will you do it?</h2>
          <button type="button" className="icon-button" aria-label="Close without saving" onClick={close}><CloseIcon /></button>
        </header>
        <p className="wrap">{step.title}</p>
        <div className="choices plan-days" role="group" aria-label="Day">
          {week.map((day, n) => (
            <button key={day} type="button" aria-pressed={day === date} aria-label={relativeDay(day, today)} onClick={() => setDate(day)}>
              {n < 2 ? relativeDay(day, today) : `${formatWeekday(day).slice(0, 3)} ${Number(day.slice(8))}`}
            </button>
          ))}
        </div>
        <div className="pair">
          <label className="field">
            <span>Or another day</span>
            <input type="date" value={date} min={today} required onChange={(event) => event.target.value && setDate(event.target.value)} />
          </label>
          <label className="field">
            <span>Time, if it has one</span>
            <input type="time" value={toClock(start)} onChange={(event) => setStart(fromClock(event.target.value))} />
          </label>
        </div>
        <button type="submit" className="main">Plan it for {dayInText(date, today)}</button>
      </form>
    </dialog>
  );
}
