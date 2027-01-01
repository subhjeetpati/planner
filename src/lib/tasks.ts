import { addDays, weekday, type DayKey } from './dates';
import { live, newId } from './data';
import { dueHabits, isTicked } from './habits';
import type { Area, Data, Draft, Mark, MarkStatus, Rows, Task } from './types';

export const DEFAULT_LENGTH = 30;
/** Today and this many days before it can be changed. Older days are for reading. */
export const EDITABLE_DAYS = 7;
export const isEditable = (day: DayKey, today: DayKey) => day >= addDays(today, -EDITABLE_DAYS);

/** A task on a day, with what became of it. */
export interface Planned {
  task: Task;
  day: DayKey;
  status: MarkStatus;
}

// A single task keeps its tick when it changes day, so its mark goes by the task alone.
const markId = (task: Pick<Task, 'id' | 'repeat'>, day: DayKey) => (task.repeat ? `${task.id}:${day}` : task.id);
const mark = (task: Pick<Task, 'id' | 'repeat'>, day: DayKey, status: MarkStatus): Draft<Mark> => ({
  id: markId(task, day), taskId: task.id, status,
});

/** In the order they were added. */
const byAdded = (a: Task, b: Task) => a.createdOn.localeCompare(b.createdOn) || a.id.localeCompare(b.id);

const isOn = (task: Task, day: DayKey) =>
  task.repeat
    ? task.date !== null && task.date <= day && (!task.until || day < task.until) && task.repeat.includes(weekday(day))
    : task.date === day;

function statusOf(data: Data, task: Task, day: DayKey): MarkStatus {
  const found = data.marks.get(markId(task, day));
  return found && !found.deleted ? found.status : 'open';
}

/** Everything planned for a day: by time, then tasks with no time in the order they were added. */
export function plannedOn(data: Data, day: DayKey): Planned[] {
  return live(data.tasks)
    .filter((task) => isOn(task, day))
    .map((task) => ({ task, day, status: statusOf(data, task, day) }))
    .filter((item) => item.status !== 'skipped')
    .sort((a, b) => (a.task.start ?? 1440) - (b.task.start ?? 1440) || byAdded(a.task, b.task));
}

/**
 * The to-do list: tasks with no day, seen from today. One that is ticked stays until midnight,
 * so that it can be unticked.
 */
export const todoList = (data: Data, today: DayKey): Planned[] =>
  live(data.tasks)
    .filter((task) => task.date === null && (statusOf(data, task, today) !== 'done' || data.marks.get(task.id)?.on === today))
    .sort(byAdded)
    .map((task) => ({ task, day: today, status: statusOf(data, task, today) }));

/** Done items out of all items: tasks dated that day and habits due that day. Null when nothing was due. */
export function dayScore(data: Data, day: DayKey): { done: number; total: number } | null {
  const tasks = plannedOn(data, day);
  const habits = dueHabits(data, day);
  const total = tasks.length + habits.length;
  if (!total) return null;
  const done = tasks.filter((t) => t.status === 'done').length + habits.filter((h) => isTicked(data, h, day)).length;
  return { done, total };
}

/** Whole percent, where only a full day reads 100 and only an empty one reads 0. */
export function percent({ done, total }: { done: number; total: number }): number {
  if (done === 0 || done === total) return done ? 100 : 0;
  return Math.min(99, Math.max(1, Math.round((done / total) * 100)));
}

export interface TaskFields {
  title: string;
  area: Area;
  date: DayKey | null;
  start: number | null;
  length: number;
  repeat: number[] | null;
}

export const addTask = (fields: TaskFields, today: DayKey): Rows => ({
  tasks: [{ ...fields, id: newId(), until: null, goalStep: null, createdOn: today }],
});

export const tick = ({ task, day, status }: Planned): Rows => ({
  marks: [{ ...mark(task, day, status === 'done' ? 'open' : 'done'), ...(task.date === null && { on: day }) }],
});

/** A new single task made from one day of another. */
const copyOf = (task: Task, fields: Partial<Task>, today: DayKey): Draft<Task> => ({
  ...task, ...fields, id: newId(), repeat: null, until: null, deleted: false, createdOn: today,
});

/** `one` changes this day only. `later` changes a repeating task from this day on. */
export type Scope = 'one' | 'later';

/** Puts an unfinished task on another day, or on the list. Once its day is over it stays there too, as not done. */
export function moveTask({ task, day }: Planned, to: DayKey | null, today: DayKey): Rows {
  if (day >= today && !task.repeat) return { tasks: [{ ...task, date: to }] };
  return {
    tasks: [copyOf(task, { date: to }, today)],
    marks: [mark(task, day, day < today ? 'moved' : 'skipped')],
  };
}

/** Stops asking about it. It still counts as not done on its day. */
export const letGo = ({ task, day }: Planned): Rows => ({ marks: [mark(task, day, 'letgo')] });

/** Once a day is over, what was done or already moved on stays there. */
export const canLeaveDay = ({ day, status }: Planned, today: DayKey) => status === 'open' || status === 'letgo' || (status === 'done' && day >= today);

/** A planned day keeps what was on it, unless the task was only written in afterwards. */
export const canDelete = ({ task, day }: Planned, today: DayKey) => day >= today || (!task.repeat && task.createdOn > day);

export function deleteTask({ task, day }: Planned, scope: Scope): Rows {
  if (!task.repeat) return { tasks: [{ ...task, deleted: true }] };
  if (scope === 'one') return { marks: [mark(task, day, 'skipped')] };
  return { tasks: [day === task.date ? { ...task, deleted: true } : { ...task, until: day }] };
}

/**
 * Saves the task editor. A repeating task changes on this day only, or is split so that
 * days before this one keep the old name, time and days.
 */
export function editTask(data: Data, item: Planned, fields: TaskFields, scope: Scope, today: DayKey): Rows {
  const { task, day, status } = item;
  const past = day < today;

  if (!task.repeat) {
    if (past && fields.date !== day && status !== 'done') {
      const moved = moveTask(item, fields.date, today);
      return { ...moved, tasks: moved.tasks!.map((copy) => ({ ...copy, ...fields, repeat: null })) };
    }
    const next = { ...task, ...fields };
    // The mark goes by day once a task repeats, so a tick has to follow it.
    return { tasks: [next], marks: next.repeat && next.date ? [mark(next, next.date, status)] : [] };
  }

  if (past || scope === 'one') {
    if (past && fields.date !== day && status !== 'done') {
      return { tasks: [copyOf(task, { ...fields }, today)], marks: [mark(task, day, 'moved')] };
    }
    // Written on its own day, so that a past day can't gain or lose an item this way.
    const copy = copyOf(task, { ...fields }, day);
    return { tasks: [copy], marks: [mark(task, day, 'skipped'), mark(copy, day, status)] };
  }

  const changed = { ...task, ...fields, date: day };
  if (day === task.date) return { tasks: [changed], marks: changed.repeat ? [] : [mark(changed, day, status)] };

  const rest: Draft<Task> = { ...changed, id: newId() };
  const later = rest.repeat
    ? live(data.marks)
        .filter((m) => m.taskId === task.id && m.id.slice(task.id.length + 1) >= day)
        .map((m) => mark(rest, m.id.slice(task.id.length + 1), m.status))
    : [mark(rest, day, status)];
  return { tasks: [{ ...task, until: day }, rest], marks: later };
}

/** A drop in the week: a new day, time or length. One day of a repeating task moves by itself. */
export const reschedule = (data: Data, item: Planned, to: Pick<TaskFields, 'date' | 'start' | 'length'>, today: DayKey): Rows =>
  editTask(data, item, { title: item.task.title, area: item.task.area, repeat: null, ...to }, 'one', today);

/** Unfinished tasks from the days that can still be changed, newest first, one per repeating task. */
export function leftovers(data: Data, today: DayKey): Planned[] {
  const found: Planned[] = [];
  for (let back = 1; back <= EDITABLE_DAYS; back++) {
    for (const item of plannedOn(data, addDays(today, -back))) {
      // A repeat that comes round again today is already on the plan.
      if (item.status === 'open' && !(item.task.repeat && isOn(item.task, today))) found.push(item);
    }
  }
  return found;
}

/** The leftovers as separate tasks, counting a repeating one once. */
export const distinct = (items: readonly Planned[]) =>
  items.filter((item, i) => items.findIndex((other) => other.task.id === item.task.id) === i);

export function moveLeftovers(items: readonly Planned[], today: DayKey): Rows {
  const wanted = new Set(distinct(items));
  const moves = items.map((item) => (wanted.has(item) ? moveTask(item, today, today) : letGo(item)));
  return { tasks: moves.flatMap((m) => m.tasks ?? []), marks: moves.flatMap((m) => m.marks ?? []) };
}

/** What comes next: the next task by the clock, then anything else still open. */
export function nextUp(items: readonly Planned[], minutes: number): Planned | undefined {
  const open = items.filter((item) => item.status === 'open');
  return open.find((item) => item.task.start !== null && item.task.start >= minutes) ?? open[0];
}
