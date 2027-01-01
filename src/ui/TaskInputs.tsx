import type { ReactNode } from 'react';
import { addDays, formatLength, formatRepeat, weekday, type DayKey } from '../lib/dates';
import { EDITABLE_DAYS, type TaskFields } from '../lib/tasks';
import { AreaPicker, WeekdayPicker } from './pickers';

const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240, 480];

const toClock = (minutes: number | null) =>
  minutes === null ? '' : `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
function fromClock(value: string): number | null {
  const [hour, minute] = value.split(':').map(Number);
  return hour === undefined || minute === undefined || Number.isNaN(hour + minute) ? null : hour * 60 + minute;
}

interface Props {
  fields: TaskFields;
  onChange: (fields: TaskFields) => void;
  today: DayKey;
  showDate?: boolean;
  /** Whether it may have no day, which puts it on the to-do list. */
  dateOptional?: boolean;
  showRepeat?: boolean;
  /** Goes under the name. */
  children?: ReactNode;
}

/** Name, area, day, time, length and repeat. Used for a task, and for a thought before it is saved. */
export function TaskInputs({ fields, onChange, today, showDate = true, dateOptional = true, showRepeat = true, children }: Props) {
  const change = (changes: Partial<TaskFields>) => onChange({ ...fields, ...changes });
  const setDate = (date: DayKey | null) => change(date || !dateOptional ? { date } : { date, start: null, repeat: null });
  const setRepeat = (repeat: number[]) => {
    if (!repeat.length || fields.repeat?.length) return change({ repeat });
    // With a day picked, starting to repeat normally means that weekday as well.
    if (fields.date) return change({ repeat: [...new Set([...repeat, weekday(fields.date)])].sort((a, b) => a - b) });
    let date = today;
    while (!repeat.includes(weekday(date))) date = addDays(date, 1);
    change({ repeat, date });
  };

  return (
    <>
      <label className="field">
        <span>Name</span>
        <input value={fields.title} onChange={(e) => change({ title: e.target.value })} required maxLength={200} autoComplete="off" />
      </label>
      {children}
      <div className="field">
        <span aria-hidden="true">Area</span>
        <AreaPicker value={fields.area} onChange={(area) => change({ area })} />
      </div>
      <div className="pair">
        {showDate && (
          <label className="field">
            <span>{fields.date || !dateOptional ? 'Day' : 'Day, none yet'}</span>
            <input type="date" value={fields.date ?? ''} min={addDays(today, -EDITABLE_DAYS)} required={!dateOptional} onChange={(e) => setDate(e.target.value || null)} />
          </label>
        )}
        <label className="field">
          <span>Time</span>
          <input type="time" value={toClock(fields.start)} onChange={(e) => change({ start: fromClock(e.target.value), date: fields.date ?? today })} />
        </label>
      </div>
      {((showDate && dateOptional && fields.date) || fields.start !== null) && (
        <div className="pair">
          {showDate && dateOptional && fields.date && <button type="button" className="quiet" onClick={() => setDate(null)}>No day</button>}
          {fields.start !== null && <button type="button" className="quiet" onClick={() => change({ start: null })}>No time</button>}
        </div>
      )}
      {fields.start !== null && (
        <label className="field">
          <span>Length</span>
          <select value={fields.length} onChange={(e) => change({ length: Number(e.target.value) })}>
            {[...new Set([...LENGTHS, fields.length])].sort((a, b) => a - b).map((minutes) => <option key={minutes} value={minutes}>{formatLength(minutes)}</option>)}
          </select>
        </label>
      )}
      {showRepeat && (
        <div className="field">
          <span>{fields.repeat?.length ? `Repeats: ${formatRepeat(fields.repeat).replace(/^[EW]/, (letter) => letter.toLowerCase())}` : 'Repeats: no'}</span>
          <WeekdayPicker label="Repeats on" area={fields.area} value={fields.repeat ?? []} onChange={setRepeat} />
        </div>
      )}
    </>
  );
}
