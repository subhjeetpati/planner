import type { DayKey } from '../lib/dates';
import { line, setEntry } from '../lib/entries';
import { commit } from '../lib/store';
import type { Data } from '../lib/types';
import { GrowingText } from './GrowingText';

/** Saved with every letter, so closing the app can't lose it. */
export function OneLine({ data, day, today, locked }: { data: Data; day: DayKey; today: DayKey; locked: boolean }) {
  const title = day === today ? 'One line about today' : 'One line about this day';
  return (
    <section className="section">
      <h2>{title}</h2>
      <GrowingText
        rows={1}
        aria-label={title}
        placeholder={locked ? 'Nothing was written' : 'What do you want to remember?'}
        value={line(data, day)}
        readOnly={locked}
        maxLength={280}
        enterKeyHint="done"
        onChange={(event) => commit({ entries: [setEntry(day, 'line', event.target.value.replace(/\s*\n\s*/g, ' '))] })}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.currentTarget.blur();
        }}
      />
    </section>
  );
}
