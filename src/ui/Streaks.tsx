import { Link } from 'react-router-dom';
import type { DayKey } from '../lib/dates';
import { commit, commitWithUndo } from '../lib/store';
import { daysSince, setSlip, slippedOn, streaks } from '../lib/streaks';
import type { Data } from '../lib/types';

/** Days since each thing being avoided was last done, as of the day being shown. */
export function Streaks({ data, day, today, locked }: { data: Data; day: DayKey; today: DayKey; locked: boolean }) {
  const all = streaks(data);
  const shown = all.filter((streak) => streak.start <= day);
  return (
    <section className="section">
      <div className="section-head">
        <h2>Streaks</h2>
        {all.length > 0 && <Link className="text-button" to="/settings/streaks">Edit</Link>}
      </div>
      {shown.length > 0 && (
        <ul>
          {shown.map((streak) => {
            const { days, best } = daysSince(data, streak, day);
            const slipped = slippedOn(data, streak, day);
            return (
              <li key={streak.id} className="streak">
                <b>{days}</b>
                <span className="row-text">
                  <span className="row-name">{streak.name}</span>
                  <span className="row-meta">{days === 1 ? 'day' : 'days'}, best is {best}</span>
                </span>
                {slipped ? (
                  <button type="button" disabled={locked} aria-label={`Undo slip, ${streak.name}`} onClick={() => commit({ slips: [setSlip(streak, day, false)] })}>Undo slip</button>
                ) : (
                  <button type="button" disabled={locked} aria-label={`I slipped, ${streak.name}`} onClick={() => commitWithUndo({ slips: [setSlip(streak, day, true)] }, `${streak.name} starts again${day === today ? '' : ' from that day'}`)}>I slipped</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!shown.length && (all.length ? (
        <p className="muted">No streaks had started by this day.</p>
      ) : (
        <>
          <p className="muted">Count the days since you last did something you're avoiding.</p>
          <Link className="quiet" to="/settings/streaks">Add a streak</Link>
        </>
      ))}
    </section>
  );
}
