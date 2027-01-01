import type { DayKey } from '../lib/dates';
import { amount, MOODS, setEntry } from '../lib/entries';
import { commit } from '../lib/store';
import type { Data } from '../lib/types';

/** Mood and energy. Tapping the one already picked clears it. */
export function CheckIn({ data, day, locked }: { data: Data; day: DayKey; locked: boolean }) {
  const row = (kind: 'mood' | 'energy', label: string, names: readonly string[], hint?: string) => {
    const picked = amount(data, day, kind);
    return (
      <div className="field">
        <span id={`${kind}-label`}>{label}{hint && `, ${hint}`}</span>
        <div className="choices fives" role="group" aria-labelledby={`${kind}-label`}>
          {names.map((name, index) => (
            <button key={name} type="button" aria-pressed={picked === index + 1} disabled={locked} onClick={() => commit({ entries: [setEntry(day, kind, picked === index + 1 ? null : index + 1)] })}>
              {name}
            </button>
          ))}
        </div>
      </div>
    );
  };
  return (
    <section className="section check-in">
      <h2>Check in</h2>
      {row('mood', 'Mood', MOODS)}
      {row('energy', 'Energy', ['1', '2', '3', '4', '5'], '5 is the most')}
    </section>
  );
}
