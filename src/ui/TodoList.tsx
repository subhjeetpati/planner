import { commit } from '../lib/store';
import { tick, todoList, type Planned } from '../lib/tasks';
import type { Area, Data } from '../lib/types';
import { TaskRow } from './TaskRow';

/** Tasks with no date. Opening one is how it gets a day. */
export function TodoList({ data, today, areas, onOpen }: { data: Data; today: string; areas: Record<Area, string>; onOpen: (item: Planned) => void }) {
  const items = todoList(data, today);
  return (
    <section className="section">
      <h2>To-do list</h2>
      {items.length ? (
        <ul className="todo">
          {items.map((item) => <TaskRow key={item.task.id} item={item} areaName={areas[item.task.area]} locked={false} onTick={() => commit(tick(data, item, today))} onOpen={() => onOpen(item)} />)}
        </ul>
      ) : (
        <p className="muted">Nothing on your list. Thoughts with no day land here when you clear your head.</p>
      )}
    </section>
  );
}
