import { useLayoutEffect, useRef } from 'react';
import type { DayKey } from '../lib/dates';
import { line, setEntry } from '../lib/entries';
import { commit } from '../lib/store';
import type { Data } from '../lib/types';

/** Saved with every letter, so closing the app can't lose it. The box grows so a long line is never cut off. */
export function OneLine({ data, day, today, locked }: { data: Data; day: DayKey; today: DayKey; locked: boolean }) {
  const title = day === today ? 'One line about today' : 'One line about this day';
  const box = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (!box.current) return;
    box.current.style.height = 'auto';
    box.current.style.height = `${box.current.scrollHeight}px`;
  });
  return (
    <section className="section">
      <h2>{title}</h2>
      <textarea
        ref={box}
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
