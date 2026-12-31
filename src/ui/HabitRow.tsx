import { dayState, isTicked, lastSeven, streak } from '../lib/habits';
import type { DayKey } from '../lib/dates';
import type { Data, Habit } from '../lib/types';
import { Check } from './Check';

export const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

export function HabitRow({ data, habit, day, today, locked, onTick }: { data: Data; habit: Habit; day: DayKey; today: DayKey; locked: boolean; onTick: () => void }) {
  const run = streak(data, habit, day, today);
  return (
    <li>
      <button type="button" role="checkbox" className="habit" aria-checked={isTicked(data, habit, day)} aria-label={`${habit.name}, streak ${days(run)}`} disabled={locked} onClick={onTick} style={{ '--area': `var(--${habit.area})` }}>
        <Check />
        <span className="row-text row-name">{habit.name}</span>
        <span className="dots">
          {lastSeven(day).map((d) => <span key={d} className={dayState(data, habit, d, today)} />)}
        </span>
        <span className="run">{days(run)}</span>
      </button>
    </li>
  );
}
