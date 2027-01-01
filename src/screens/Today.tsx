import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { addDays, dayKey, dayOfYear, daysInYear, formatDay, formatTime, formatWeekday, greeting, isDay, minutesOf, relativeDay, yearOf, yearProgress, type DayKey } from '../lib/dates';
import { activeHabits, dueHabits, isTicked, setTick } from '../lib/habits';
import { areaNames, isSetUp, userName } from '../lib/settings';
import { commit, commitWithUndo, useData } from '../lib/store';
import { dayScore, distinct, isEditable, leftovers, letGo, moveLeftovers, nextUp, percent, plannedOn, tick, type Planned } from '../lib/tasks';
import type { Data } from '../lib/types';
import { useNow } from '../lib/useNow';
import { useWide } from '../lib/useWide';
import { AddTask } from '../ui/AddTask';
import { CheckIn } from '../ui/CheckIn';
import { ClearYourHead } from '../ui/ClearYourHead';
import { GoalsToday } from '../ui/GoalsToday';
import { HabitRow } from '../ui/HabitRow';
import { BackIcon, ForwardIcon, SettingsIcon } from '../ui/icons';
import { Mountain } from '../ui/Mountain';
import { OneLine } from '../ui/OneLine';
import { Ring } from '../ui/Ring';
import { Streaks } from '../ui/Streaks';
import { TaskEditor } from '../ui/TaskEditor';
import { TaskRow } from '../ui/TaskRow';
import { TodoList } from '../ui/TodoList';
import { Trackers } from '../ui/Trackers';

export function Today() {
  const { day: asked } = useParams();
  const now = useNow();
  const data = useData();
  const today = dayKey(now);
  if (!isSetUp(data)) return <Navigate to="/setup/name" replace />;
  if (asked !== undefined && (!isDay(asked) || asked === today)) return <Navigate to="/" replace />;
  return <Day data={data} day={asked ?? today} today={today} now={now} />;
}

const pathTo = (day: DayKey, today: DayKey) => (day === today ? '/' : `/day/${day}`);

function Day({ data, day, today, now }: { data: Data; day: DayKey; today: DayKey; now: Date }) {
  const wide = useWide();
  const [editing, setEditing] = useState<Planned | null>(null);
  const plan = plannedOn(data, day);
  const habits = dueHabits(data, day);
  const score = dayScore(data, day);
  const locked = !isEditable(day, today);
  const near = relativeDay(day, today);
  const name = userName(data);
  const areas = areaNames(data);
  const named = ['Today', 'Yesterday', 'Tomorrow'].includes(near);

  const first = (
    <>
      <div className="top">
        <nav className="days" aria-label="Day">
          <Link className="icon-button" to={pathTo(addDays(day, -1), today)} aria-label={`Day before, ${relativeDay(addDays(day, -1), today)}`}><BackIcon /></Link>
          <span>{named ? `${near}, ${formatWeekday(day)}` : formatWeekday(day)}</span>
          {day !== today && <Link className="text-button" to="/">Go to today</Link>}
          <Link className="icon-button" to={pathTo(addDays(day, 1), today)} aria-label={`Day after, ${relativeDay(addDays(day, 1), today)}`}><ForwardIcon /></Link>
        </nav>
        <div className="summary">
          <Ring percent={score && percent(score)} />
          <div role="status">
            <strong>{score ? `${score.done} of ${score.total} done` : 'Nothing planned'}</strong>
            {day >= today && <span className="muted">{whatsNext(plan, score, day === today ? minutesOf(now) : 0)}</span>}
            <span className="muted small">Day {dayOfYear(day)} of {daysInYear(yearOf(day))}</span>
          </div>
        </div>
      </div>
      {day === today && <Leftovers items={leftovers(data, today)} today={today} />}
      {locked && <p className="card muted">This day is closed. You can change today and the seven days before it.</p>}
      <section className="section">
        <h2>{day === today ? "Today's plan" : 'Plan'}</h2>
        {plan.length ? (
          <ul>
            {plan.map((item) => (
              <TaskRow key={item.task.id} item={item} areaName={areas[item.task.area]} locked={locked} onTick={() => commit(tick(data, item, today))} onOpen={() => setEditing(item)} />
            ))}
          </ul>
        ) : (
          <p className="muted">{locked ? 'Nothing was planned.' : 'Nothing planned yet. Type something below, with a day or time if you like.'}</p>
        )}
        {!locked && <AddTask key={day} day={day} />}
      </section>
    </>
  );
  const habitList = (
    <section className="section">
      <div className="section-head">
        <h2>Habits</h2>
        {activeHabits(data).length > 0 && <Link className="text-button" to="/habits">Edit</Link>}
      </div>
      {habits.length > 0 ? (
        <ul>
          {habits.map((habit) => (
            <HabitRow key={habit.id} data={data} habit={habit} day={day} today={today} locked={locked || day > today} onTick={() => commit({ ticks: [setTick(habit, day, !isTicked(data, habit, day))] })} />
          ))}
        </ul>
      ) : activeHabits(data).length > 0 ? (
        <p className="muted">No habits {day < today ? 'were' : 'are'} due on this day.</p>
      ) : (
        <>
          <p className="muted">No habits yet. Start with one you want to do most days.</p>
          <Link className="quiet" to="/habits">Add a habit</Link>
        </>
      )}
      {day > today && habits.length > 0 && <p className="muted small">You can tick these when the day comes.</p>}
    </section>
  );
  // Nothing to write down about a day to come, and the list and loose thoughts belong to today.
  const clear = day === today && <ClearYourHead />;
  const todo = day === today && <TodoList data={data} today={today} areas={areas} onOpen={setEditing} />;
  const goals = day === today && <GoalsToday data={data} today={today} wide={wide} />;
  const checkIn = day <= today && <CheckIn data={data} day={day} locked={locked} />;
  const trackers = day <= today && <Trackers data={data} day={day} locked={locked} />;
  const rest = day <= today && (
    <>
      <Streaks data={data} day={day} today={today} locked={locked} />
      <OneLine data={data} day={day} today={today} locked={locked} />
    </>
  );

  return (
    <>
      <header className="hero">
        <Mountain progress={yearProgress(day)} />
        <div className="hero-text">
          <div>
            <h1>
              <span className="weekday">{formatWeekday(day)} </span>
              {formatDay(day)}
            </h1>
            <p>{day === today ? `${greeting(now)}${name && `, ${name}`}` : near === 'Yesterday' || near === 'Tomorrow' ? near : yearOf(day) === yearOf(today) ? formatWeekday(day) : yearOf(day)}</p>
          </div>
          <Link className="round" to="/settings" aria-label="Settings">{name ? [...name][0]!.toUpperCase() : <SettingsIcon />}</Link>
        </div>
      </header>

      {wide ? (
        <div className="sections">
          <div className="column">{first}{clear}</div>
          <div className="column">{habitList}{trackers}{checkIn}</div>
          {day <= today && <div className="column">{goals}{todo}{rest}</div>}
        </div>
      ) : (
        <div className="sections">{first}{habitList}{clear}{todo}{checkIn}{trackers}{rest}{goals}</div>
      )}

      {editing && <TaskEditor item={editing} today={today} onClose={() => setEditing(null)} />}
    </>
  );
}

function whatsNext(plan: Planned[], score: ReturnType<typeof dayScore>, minutes: number): string {
  if (!score) return 'Add something below';
  if (score.done === score.total) return 'Everything is done';
  const next = nextUp(plan, minutes);
  if (!next) return 'Next: your habits';
  return `Next: ${next.task.title}${next.task.start === null ? '' : ` at ${formatTime(next.task.start)}`}`;
}

/** One line about unfinished tasks from the last seven days. */
function Leftovers({ items, today }: { items: Planned[]; today: DayKey }) {
  if (!items.length) return null;
  const tasks = distinct(items);
  const since = items.every((item) => item.day === addDays(today, -1)) ? 'yesterday' : 'earlier days';
  const count = `${tasks.length} left from ${since}`;
  return (
    <section className="card leftovers" aria-label={count}>
      <div>
        <strong>{count}</strong>
        <span className="muted small">{tasks.map((item) => item.task.title).join(', ')}</span>
      </div>
      <div className="halves">
        <button type="button" className="quiet" onClick={() => commitWithUndo({ marks: items.flatMap((item) => letGo(item).marks!) }, `${tasks.length} let go`)}>Let go</button>
        <button type="button" className="main" onClick={() => commitWithUndo(moveLeftovers(items, today), `${tasks.length} moved to today`)}>Move to today</button>
      </div>
    </section>
  );
}
