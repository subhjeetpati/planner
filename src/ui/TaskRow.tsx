import { formatLength, formatRepeat, formatTime } from '../lib/dates';
import { DEFAULT_LENGTH, type Planned } from '../lib/tasks';
import { Check } from './Check';

function details({ task, status }: Planned): string {
  const parts = [task.start === null ? 'Any time' : formatTime(task.start)];
  if (task.start !== null && task.length !== DEFAULT_LENGTH) parts.push(formatLength(task.length));
  if (task.repeat) parts.push(formatRepeat(task.repeat).replace(/^[EW]/, (letter) => letter.toLowerCase()));
  if (task.goalStep) parts.push('from your goals');
  if (status === 'moved') parts.push('moved to another day');
  if (status === 'letgo') parts.push('let go');
  return parts.join(', ');
}

/** The box ticks. The rest of the row opens the task. */
export function TaskRow({ item, areaName, locked, onTick, onOpen }: { item: Planned; areaName: string; locked: boolean; onTick: () => void; onOpen: () => void }) {
  const { task } = item;
  return (
    <li className="task" style={{ '--area': `var(--${task.area})` }}>
      <button type="button" role="checkbox" className="tick" aria-checked={item.status === 'done'} aria-label={task.title} disabled={locked} onClick={onTick}>
        <Check />
      </button>
      <button type="button" className="open" disabled={locked} onClick={onOpen}>
        <span className="row-name">{task.title}</span>
        <span className="row-meta">
          {task.date !== null && details(item)}
          <span className="sr-only">, {areaName}. Change</span>
        </span>
      </button>
    </li>
  );
}
