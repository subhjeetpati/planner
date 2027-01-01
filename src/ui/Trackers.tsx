import { useState, type FormEvent } from 'react';
import { formatWeekday, type DayKey } from '../lib/dates';
import { addTo, amount, setEntry, TRACKER_INFO } from '../lib/entries';
import { lastSeven } from '../lib/habits';
import { target } from '../lib/settings';
import { commit } from '../lib/store';
import { TRACKERS, type Data, type Tracker } from '../lib/types';
import { CloseIcon, MinusIcon, PlusIcon } from './icons';
import { readNumber } from './NumberInput';
import { useSheet } from './useSheet';

/** What follows the number on a card: "5 of 8", "20 of 30 min". */
const SHORT_UNIT: Record<Tracker, string> = { water: '', sleep: ' h', move: ' min', read: '' };

export function Trackers({ data, day, locked }: { data: Data; day: DayKey; locked: boolean }) {
  const [setting, setSetting] = useState<Tracker | null>(null);
  return (
    <section className="trackers" aria-label="Water, sleep, movement and reading">
      {TRACKERS.map((tracker) => {
        const { name, unit, step, max, colour } = TRACKER_INFO[tracker];
        const value = amount(data, day, tracker);
        const goal = target(data, tracker);
        const shown = value ?? 0;
        return (
          <div key={tracker} className="card tracker" style={{ '--area': colour }}>
            <div className="tracker-head">
              <span>{tracker === 'read' ? 'Reading, pages' : name}</span>
              {tracker !== 'sleep' && (
                <button type="button" className="minus" aria-label={`${name}, take away ${step} ${unit}`} disabled={locked || shown <= 0} onClick={() => commit({ entries: [addTo(data, day, tracker, -step)] })}>
                  <MinusIcon />
                </button>
              )}
            </div>
            <div className="tracker-value">
              <button type="button" className="amount" disabled={locked} aria-label={`${name}, ${value === null ? 'nothing yet' : value}, target ${goal} ${unit}. Change`} onClick={() => setSetting(tracker)}>
                {tracker === 'sleep' && value === null ? (
                  <span className="add-amount">{locked ? '–' : 'Add'}</span>
                ) : (
                  <><b>{shown}</b> <span>of {goal}{SHORT_UNIT[tracker]}</span></>
                )}
              </button>
              {tracker === 'sleep' ? (
                <SevenNights data={data} day={day} goal={goal} />
              ) : (
                <button type="button" className="plus" aria-label={`${name}, add ${step} ${unit}`} disabled={locked || shown >= max} onClick={() => commit({ entries: [addTo(data, day, tracker, step)] })}>
                  <PlusIcon />
                </button>
              )}
            </div>
            <div className="bar" aria-hidden="true"><div style={{ width: `${Math.min(100, (shown / goal) * 100)}%` }} /></div>
          </div>
        );
      })}
      {setting && <AmountSheet data={data} day={day} tracker={setting} onClose={() => setSetting(null)} />}
    </section>
  );
}

function SevenNights({ data, day, goal }: { data: Data; day: DayKey; goal: number }) {
  const nights = lastSeven(day).map((d) => ({ day: d, hours: amount(data, d, 'sleep') }));
  const tallest = Math.max(goal, ...nights.map((n) => n.hours ?? 0));
  const said = nights.map((n) => `${formatWeekday(n.day)} ${n.hours === null ? 'nothing' : `${n.hours} hours`}`).join(', ');
  return (
    <div className="nights" role="img" aria-label={`Sleep over the last seven nights: ${said}`}>
      {nights.map((n) => <span key={n.day} className={n.hours === null ? 'none' : undefined} style={{ height: n.hours === null ? 4 : Math.max(4, (n.hours / tallest) * 40) }} />)}
    </div>
  );
}

/** Types an exact number, for sleep or for thirty pages at once. */
function AmountSheet({ data, day, tracker, onClose }: { data: Data; day: DayKey; tracker: Tracker; onClose: () => void }) {
  const { sheet, close } = useSheet(onClose);
  const { name, unit, step, max } = TRACKER_INFO[tracker];
  const limits = { min: 0, max, whole: tracker !== 'sleep' };
  const goal = target(data, tracker);
  const saved = amount(data, day, tracker);
  const [text, setText] = useState(String(saved ?? (tracker === 'sleep' ? goal : 0)));
  const value = readNumber(text, limits);
  const by = (amount: number) => setText(String(Math.min(max, Math.max(0, (value ?? 0) + amount))));

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (value === null) return;
    commit({ entries: [setEntry(day, tracker, value)] });
    close();
  };
  return (
    <dialog {...sheet} aria-labelledby="set-amount">
      <form onSubmit={save}>
        <header>
          <h2 id="set-amount">{name}</h2>
          <button type="button" className="icon-button" aria-label="Close without saving" onClick={close}><CloseIcon /></button>
        </header>
        <div className="stepper">
          <button type="button" className="quiet" aria-label={`Take away ${step}`} onClick={() => by(-step)}><MinusIcon /></button>
          <input aria-label={`${name}, ${unit}`} aria-invalid={value === null} inputMode={limits.whole ? 'numeric' : 'decimal'} autoComplete="off" value={text} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} />
          <button type="button" className="quiet" aria-label={`Add ${step}`} onClick={() => by(step)}><PlusIcon /></button>
        </div>
        <p className="muted small" role="status">{value === null ? `Type a number from 0 to ${max}.` : `${unit[0]!.toUpperCase()}${unit.slice(1)}, target ${goal}`}</p>
        <div className="halves">
          <button type="button" className="quiet" disabled={saved === null} onClick={() => { commit({ entries: [setEntry(day, tracker, null)] }); close(); }}>Clear</button>
          <button type="submit" className="main" disabled={value === null}>Save</button>
        </div>
      </form>
    </dialog>
  );
}
