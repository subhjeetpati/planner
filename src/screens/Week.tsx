import { useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { addDays, dayKey, formatDay, formatLength, formatMonth, formatTime, formatWeekday, isDay, relativeDay, weekNumber, weekOf, yearOf, type DayKey } from '../lib/dates';
import { areaNames, isSetUp } from '../lib/settings';
import { commitWithUndo, currentData, useData } from '../lib/store';
import { canLeaveDay, isEditable, plannedOn, reschedule, todoList, type Planned } from '../lib/tasks';
import type { Area, Data } from '../lib/types';
import { useNow } from '../lib/useNow';
import { useWide } from '../lib/useWide';
import { DAY_MINUTES, sideBySide, SNAP, snapLength, snapStart } from '../lib/week';
import { BackIcon, ForwardIcon } from '../ui/icons';
import { TaskEditor } from '../ui/TaskEditor';
import { useDragging, type Point } from '../ui/useDragging';

/** Tall enough that a quarter of an hour still fits its name. */
const HOUR = 68;
const OPENS_AT = 7;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
/** Holding something this close to the top or bottom scrolls the hours. */
const EDGE = 44;
const FASTEST = 14;

const px = (minutes: number) => (minutes / 60) * HOUR;
const hourName = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`;
const keyOf = ({ task, day }: Planned) => `${task.id}|${day}`;

/** Where a held task would land. */
interface Landing {
  /** Hours of a day, the row for tasks with no time, a day in the strip, or the tray. */
  zone: 'hours' | 'anytime' | 'day' | 'tray';
  date: DayKey | null;
  start: number | null;
  length: number;
}

interface Drag {
  item: Planned;
  resizing: boolean;
  /** How far below its top edge a block is held, so it doesn't jump under the finger. */
  grip: number;
  at: Point;
  to: Landing | null;
  /** Something from above the hours passes their top edge on the way in, which shouldn't scroll them. */
  inside: boolean;
}

export function Week() {
  const { day: asked } = useParams();
  const data = useData();
  const today = dayKey(useNow());
  if (!isSetUp(data)) return <Navigate to="/setup/name" replace />;
  if (asked !== undefined && (!isDay(asked) || asked === today)) return <Navigate to="/week" replace />;
  return <Days data={data} first={asked ?? today} today={today} />;
}

function Days({ data, first, today }: { data: Data; first: DayKey; today: DayKey }) {
  const navigate = useNavigate();
  const wide = useWide();
  const names = areaNames(data);
  const [editing, setEditing] = useState<Planned | null>(null);
  const [drag, redraw] = useState<Drag | null>(null);
  // Letting go has to use the very last position, which may not be drawn yet.
  const latest = useRef<Drag | null>(null);
  const setDrag = (next: Drag | null) => {
    latest.current = next;
    redraw(next);
  };
  const root = useRef<HTMLDivElement>(null);
  const hours = useRef<HTMLDivElement>(null);
  const swipe = useRef<Point | null>(null);

  const week = weekOf(first);
  const days = wide ? week : [0, 1, 2].map((n) => addDays(first, n));
  const plans = new Map(days.map((day) => [day, plannedOn(data, day)]));
  const waiting = todoList(data, today).filter((item) => item.status !== 'done');
  const shown = new Map([...waiting, ...[...plans.values()].flat()].map((item) => [keyOf(item), item]));

  const show = (day: DayKey) => navigate(day === today ? '/week' : `/week/${day}`, { replace: true });

  useLayoutEffect(() => {
    hours.current!.scrollTop = OPENS_AT * HOUR;
  }, []);

  /** What the finger or pointer is over. Null leaves the task where it is. */
  function landing({ item, resizing, grip }: Drag, at: Point): Landing | null {
    const { task, day } = item;
    const area = hours.current!.getBoundingClientRect();
    const midnight = hours.current!.querySelector('.week-days')!.getBoundingClientRect().top;
    const minutesAt = (y: number) => ((y - midnight) / HOUR) * 60;

    if (resizing) {
      const start = task.start!;
      return { zone: 'hours', date: day, start, length: snapLength(start, minutesAt(Math.min(at.y, area.bottom) + grip)) };
    }
    // Over the names of the hours still means the first day, and below the last hour means the last one showing.
    const firstDay = hours.current!.querySelector('.week-day')!.getBoundingClientRect().left;
    const x = at.y > area.top && at.x >= area.left ? Math.max(at.x, firstDay + 1) : at.x;
    const y = Math.min(at.y, area.bottom - 1);
    // Looks through a message that happens to be on top.
    const over = document.elementsFromPoint(x, y).map((element) => element.closest<HTMLElement>('.week [data-zone]')).find(Boolean);
    if (!over) return null;
    const zone = over.dataset.zone as Landing['zone'];
    const date = over.dataset.day ?? null;
    if (date !== day && (!canLeaveDay(item, today) || (date && !isEditable(date, today)))) return null;
    if (zone === 'tray') return task.date ? { zone, date: null, start: null, length: task.length } : null;
    if (zone === 'hours') return { zone, date, start: snapStart(minutesAt(y - grip)), length: task.length };
    return { zone, date, start: zone === 'day' ? task.start : null, length: task.length };
  }

  function save({ item, resizing, to }: Drag) {
    const { task, day } = item;
    if (!to || (to.date === (task.date && day) && to.start === task.start && to.length === task.length)) return;
    const time = to.start === null ? '' : `, ${formatTime(to.start)}`;
    const where = to.date ? `${relativeDay(to.date, today).replace(/^(To|Ye)/, (word) => word.toLowerCase())}${time}` : 'your to-do list';
    const only = task.repeat ? ', this time only' : '';
    commitWithUndo(reschedule(currentData(), item, { date: to.date, start: to.start, length: to.length }, today), resizing ? `${task.title} now lasts ${formatLength(to.length)}${only}` : `${task.title} moved to ${where}${only}`);
  }

  // A disabled button still feels a press, so closed days are refused here as well.
  const itemOf = (element: HTMLElement) => {
    const item = shown.get(element.dataset.grab!);
    return item && isEditable(item.day, today) ? item : undefined;
  };
  useDragging(root, {
    lift: (source, from) => {
      const item = itemOf(source);
      if (!item) return false;
      swipe.current = null;
      const resizing = source.dataset.resize !== undefined;
      const box = (resizing ? source.parentElement! : source).getBoundingClientRect();
      const inHours = item.task.date !== null && item.task.start !== null;
      const grip = resizing ? box.bottom - from.y : inHours ? from.y - box.top : px(SNAP) / 2;
      setDrag({ item, resizing, grip, at: from, to: null, inside: inHours });
      return true;
    },
    move: (at) => {
      const drag = latest.current;
      if (!drag) return;
      const area = hours.current!.getBoundingClientRect();
      const top = area.top + hours.current!.querySelector('.week-top')!.clientHeight;
      const near = at.y > area.bottom - EDGE ? (at.y - (area.bottom - EDGE)) / EDGE : drag.inside && at.y > top && at.y < top + EDGE ? (at.y - (top + EDGE)) / EDGE : 0;
      if (near) hours.current!.scrollTop += Math.sign(near) * Math.ceil(Math.min(1, Math.abs(near)) * FASTEST);
      const to = landing(drag, at);
      if (near || at.x !== drag.at.x || at.y !== drag.at.y || JSON.stringify(to) !== JSON.stringify(drag.to)) setDrag({ ...drag, at, to, inside: drag.inside || (at.y > top + EDGE && at.y < area.bottom - EDGE) });
    },
    drop: () => {
      if (latest.current) save(latest.current);
      setDrag(null);
    },
    cancel: () => setDrag(null),
    tap: (source) => {
      const item = itemOf(source);
      if (item) setEditing(item);
    },
  });

  const held = (item: Planned) => !!drag && keyOf(drag.item) === keyOf(item);
  const over = (zone: Landing['zone'], date: DayKey | null) => (drag?.to?.zone === zone && drag.to.date === date ? 'over' : undefined);
  const aloft = drag && !drag.resizing && drag.to?.zone !== 'hours';
  const [monthFrom, monthTo] = [days[0]!, days.at(-1)!].map(formatMonth) as [string, string];
  const year = yearOf(days.at(-1)!);

  const chip = (item: Planned) => (
    <button type="button" className={`chip ${item.status}`} style={{ '--area': `var(--${item.task.area})` }} data-grab={keyOf(item)} data-held={held(item) || undefined} disabled={!!item.task.date && !isEditable(item.day, today)} onClick={() => setEditing(item)}>
      <span>{item.task.title}</span>
      <Spoken item={item} names={names} />
    </button>
  );

  return (
    <>
      <div className={`week${drag ? ' holding' : ''}`} ref={root}>
        <header className="week-head">
          <div>
            <h1>{monthFrom === monthTo ? monthFrom : `${monthFrom.slice(0, 3)} to ${monthTo.slice(0, 3)}`}{year !== yearOf(today) && ` ${year}`}</h1>
            <p className="muted">Week {weekNumber(first)}</p>
          </div>
          <nav aria-label="Week">
            {(wide ? !week.includes(today) : first !== today) && <button type="button" className="text-button" onClick={() => show(today)}>Today</button>}
            <button type="button" className="icon-button" aria-label="Week before" onClick={() => show(addDays(first, -7))}><BackIcon /></button>
            <button type="button" className="icon-button" aria-label="Week after" onClick={() => show(addDays(first, 7))}><ForwardIcon /></button>
          </nav>
        </header>

        {!wide && (
          <div className="strip" role="group" aria-label="First day to show">
            {week.map((day) => (
              <button key={day} type="button" data-zone="day" data-day={day} className={over('day', day)} aria-pressed={day === first} aria-current={day === today ? 'date' : undefined} aria-label={`${formatWeekday(day)} ${formatDay(day)}`} onClick={() => show(day)}>
                <span>{formatWeekday(day)[0]}</span>
                {Number(day.slice(8))}
              </button>
            ))}
          </div>
        )}

        <div className={`tray ${over('tray', null) ?? ''}`} data-zone="tray" role="group" aria-label="Tasks with no day">
          <span className="muted small">{waiting.length ? 'Drag in' : 'Every task has a day'}</span>
          {waiting.length > 0 && <ul>{waiting.map((item) => <li key={keyOf(item)}>{chip(item)}</li>)}</ul>}
        </div>

        <div
          className="hours"
          ref={hours}
          role="group"
          aria-label="Days and hours"
          tabIndex={0}
          onTouchStart={({ touches }) => { swipe.current = touches.length === 1 ? { x: touches[0]!.clientX, y: touches[0]!.clientY } : null; }}
          onTouchEnd={({ changedTouches }) => {
            if (!swipe.current) return;
            const across = changedTouches[0]!.clientX - swipe.current.x;
            if (Math.abs(across) > 60 && Math.abs(across) > 2 * Math.abs(changedTouches[0]!.clientY - swipe.current.y)) show(addDays(first, days.length * -Math.sign(across)));
            swipe.current = null;
          }}
        >
          <div className="week-top">
            <span className="muted">Any time</span>
            {days.map((day) => (
              <div key={day} className={over('anytime', day)} data-zone="anytime" data-day={day}>
                <Link to={day === today ? '/' : `/day/${day}`} aria-label={`Open ${formatWeekday(day)} ${formatDay(day)}`} aria-current={day === today ? 'date' : undefined}>{formatWeekday(day).slice(0, 3)} {Number(day.slice(8))}</Link>
                <ul aria-label={`Any time on ${formatDay(day)}`}>
                  {plans.get(day)!.filter((item) => item.task.start === null).map((item) => <li key={keyOf(item)}>{chip(item)}</li>)}
                </ul>
              </div>
            ))}
          </div>

          <div className="week-days" style={{ height: px(DAY_MINUTES) }}>
            <div className="lines" aria-hidden="true">
              {HOURS.map((hour) => <span key={hour} style={{ top: px(hour * 60) }}>{hourName(hour)}</span>)}
            </div>
            {days.map((day) => {
              const timed = plans.get(day)!.filter((item) => item.task.start !== null);
              const lanes = sideBySide(timed);
              const open = isEditable(day, today);
              return (
                <div key={day} className="week-day" data-zone="hours" data-day={day}>
                  <ul aria-label={`${formatWeekday(day)} ${formatDay(day)}`}>
                    {timed.map((item, i) => (
                      <li key={keyOf(item)} className={`block ${item.status}`} data-held={held(item) || undefined} style={{ ...blockStyle(item.task.area, item.task.start!, item.task.length), left: `${(lanes[i]!.lane / lanes[i]!.lanes) * 100}%`, width: `${100 / lanes[i]!.lanes}%` }}>
                        <button type="button" data-grab={keyOf(item)} disabled={!open} onClick={() => setEditing(item)}>
                          <span>{item.task.title}</span>
                          <Spoken item={item} names={names} />
                        </button>
                        {open && <span className="edge" data-grab={keyOf(item)} data-resize="" />}
                      </li>
                    ))}
                  </ul>
                  {drag?.to?.zone === 'hours' && drag.to.date === day && (
                    <div className={`block held ${drag.resizing ? 'resizing' : ''}`} style={blockStyle(drag.item.task.area, drag.to.start!, drag.to.length)}>
                      <div><span>{drag.item.task.title}</span></div>
                    </div>
                  )}
                </div>
              );
            })}
            {drag?.to?.zone === 'hours' && (
              <output className="held-time" style={{ top: `min(${px(drag.resizing ? drag.to.start! + drag.to.length : drag.to.start!)}px, 100% - 22px)` }}>
                {formatTime(drag.resizing ? (drag.to.start! + drag.to.length) % DAY_MINUTES : drag.to.start!).replace(/ .m/, '')}
              </output>
            )}
          </div>
        </div>

        {aloft && <div className="aloft" aria-hidden="true" style={{ '--area': `var(--${drag.item.task.area})`, transform: `translate(${drag.at.x}px, ${drag.at.y}px)` }}><span>{drag.item.task.title}</span></div>}
      </div>
      {/* Outside the week, where text can't be selected and a press can pick things up. */}
      {editing && <TaskEditor item={editing} today={today} onClose={() => setEditing(null)} />}
    </>
  );
}

/** A block stops at midnight, even when the task runs on, and never cuts a line of its name in half. */
function blockStyle(area: Area, start: number, length: number) {
  const height = px(Math.max(SNAP, Math.min(length, DAY_MINUTES - start))) - 1;
  const lines = Math.max(1, Math.floor((height - 4) / 17));
  return {
    '--area': `var(--${area})`,
    '--name-lines': lines,
    '--name-break': lines === 1 ? 'break-all' : 'normal', // One line shows as much as fits.
    '--name-gap': height < 21 ? '0' : '2px',
    top: px(start),
    height,
  };
}

const ENDED: Partial<Record<Planned['status'], string>> = { done: ', done', moved: ', moved to another day', letgo: ', let go' };

/** What the eye gets from place and colour, for a screen reader. */
function Spoken({ item: { task, status }, names }: { item: Planned; names: Record<Area, string> }) {
  return <span className="sr-only">{task.start === null ? '' : `, ${formatTime(task.start)}, ${formatLength(task.length)}`}, {names[task.area]}{ENDED[status]}. Change</span>;
}
