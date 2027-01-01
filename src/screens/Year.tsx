import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { dayKey, dayOfYear, daysInYear, formatDay, formatMonth, yearOf, type DayKey } from '../lib/dates';
import { useData } from '../lib/store';
import { useNow } from '../lib/useNow';
import { useWide } from '../lib/useWide';
import { hasYear, yearDays, yearTotals, type YearDay } from '../lib/year';
import { BackIcon, ForwardIcon } from '../ui/icons';

const LEVELS = ['Nothing', 'Under half', 'Half or more', 'Everything'];
const monthOf = (day: DayKey) => Number(day.slice(5, 7));
const dateOf = (day: DayKey) => Number(day.slice(8));

/** A square for every day: months across on a phone, months down on a laptop. */
export function Year() {
  const { year: asked } = useParams();
  const data = useData();
  const today = dayKey(useNow());
  const thisYear = yearOf(today);
  const year = /^\d{4}$/.test(asked ?? '') ? Number(asked) : thisYear;
  const days = useMemo(() => yearDays(data, year), [data, year]);
  const { full, best } = yearTotals(days, today);
  const length = daysInYear(year);
  const gone = year < thisYear ? length : year > thisYear ? 0 : dayOfYear(today);
  const goTo = (to: number) => (to === thisYear ? '/year' : `/year/${to}`);

  return (
    <div className="page year">
      <header className="page-head">
        <div>
          <h1>{year}</h1>
          <p className="muted">{year === thisYear ? `Day ${gone} of ${length}` : `${length} days`}</p>
        </div>
        <nav aria-label="Year">
          {(hasYear(data, year - 1) || year > thisYear) && <Link className="icon-button" to={goTo(year - 1)} aria-label={`${year - 1}`}><BackIcon /></Link>}
          {year < thisYear && <Link className="icon-button" to={goTo(year + 1)} aria-label={`${year + 1}`}><ForwardIcon /></Link>}
        </nav>
      </header>

      <Squares key={year} days={days} today={today} />

      <div className="year-foot">
        <dl className="totals">
          <div className="full"><dt>{full === 1 ? 'full day' : 'full days'}</dt><dd>{full}</dd></div>
          <div><dt>best run</dt><dd>{best}</dd></div>
          <div><dt>{length - gone === 1 ? 'day left' : 'days left'}</dt><dd>{length - gone}</dd></div>
        </dl>
        <ul className="legend" aria-label="What the squares mean">
          {LEVELS.map((name, level) => <li key={name}><span className={`square level-${level}`} />{name}</li>)}
        </ul>
      </div>
    </div>
  );
}

function Squares({ days, today }: { days: YearDay[]; today: DayKey }) {
  const wide = useWide();
  const navigate = useNavigate();
  const grid = useRef<HTMLDivElement>(null);
  // One stop for the Tab key. The arrow keys move between days.
  const [at, setAt] = useState(() => Math.max(0, days.findIndex(({ day }) => day === today)));

  const onKeyDown = (event: KeyboardEvent) => {
    const day = days[at]!.day;
    const sameDate = (by: number) => {
      const month = days.filter((other) => monthOf(other.day) === monthOf(day) + by);
      const found = month[Math.min(dateOf(day), month.length) - 1];
      return found ? days.indexOf(found) : at;
    };
    const [before, after, left, right] = wide ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] : ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    const to = event.key === before ? at - 1 : event.key === after ? at + 1 : event.key === left ? sameDate(-1) : event.key === right ? sameDate(1) : null;
    if (to === null) return;
    event.preventDefault();
    const index = Math.min(days.length - 1, Math.max(0, to));
    setAt(index);
    grid.current?.querySelectorAll<HTMLElement>('button')[index]?.focus();
  };

  return (
    <div className="squares" ref={grid} role="group" aria-label="A square for every day, brighter when more got done" onKeyDown={onKeyDown}>
      {days.filter(({ day }) => dateOf(day) === 1).map(({ day }) => (
        <span key={day} aria-hidden="true" className="month-name" style={{ '--month': monthOf(day) }}>{wide ? formatMonth(day).slice(0, 3) : formatMonth(day)[0]}</span>
      ))}
      {[1, 5, 10, 15, 20, 25, 30].map((date) => <span key={date} aria-hidden="true" className="date-name" style={{ '--date': date }}>{date}</span>)}
      {days.map(({ day, score, level }, i) => (
        <button
          key={day}
          type="button"
          tabIndex={i === at ? 0 : -1}
          className={`square level-${level}`}
          aria-current={day === today ? 'date' : undefined}
          aria-label={`${formatDay(day)}, ${score ? `${score.done} of ${score.total} done` : 'nothing planned'}`}
          title={wide ? `${formatDay(day)}: ${score ? `${score.done} of ${score.total} done` : 'nothing planned'}` : undefined}
          style={{ '--month': monthOf(day), '--date': dateOf(day) }}
          onClick={() => navigate(day === today ? '/' : `/day/${day}`)}
        />
      ))}
    </div>
  );
}
