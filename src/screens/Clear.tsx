import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { dayKey, type DayKey } from '../lib/dates';
import { describe, readThoughts } from '../lib/parse';
import { areaNames } from '../lib/settings';
import { commit, useData } from '../lib/store';
import { addTask, type TaskFields } from '../lib/tasks';
import { currentThoughts, setThoughts } from '../lib/thoughts';
import { showToast } from '../lib/toast';
import { useNow } from '../lib/useNow';
import { CloseIcon } from '../ui/icons';
import { TaskInputs } from '../ui/TaskInputs';
import { useSheet } from '../ui/useSheet';

const count = (n: number, where: string) => (n ? [`${n} ${where}`] : []);

/** What each thought was taken to mean. Nothing is saved until "Looks right". */
export function Clear() {
  const navigate = useNavigate();
  const names = areaNames(useData());
  const today = dayKey(useNow());
  const [text] = useState(currentThoughts);
  const [thoughts, setSorted] = useState<(TaskFields | null)[]>(() => readThoughts(text, new Date()).map(({ title, area, date, start, length, repeat }) => ({ title, area, date, start, length, repeat })));
  const [changing, setChanging] = useState<number | null>(null);

  if (!text.trim()) return <Navigate to="/" replace />;

  const rows = thoughts.flatMap((thought, index) => (thought ? [{ thought, index }] : []));
  const week = rows.filter((row) => row.thought.date);
  const list = rows.filter((row) => !row.thought.date);

  const save = () => {
    const undo = commit({ tasks: rows.flatMap(({ thought }) => addTask(thought, today).tasks!) });
    setThoughts('');
    // Opens on the first of them, so that something just sorted is on screen.
    const first = week.map(({ thought }) => thought.date!).sort()[0];
    navigate(first ? `/week/${first}` : '/week', { replace: true });
    showToast([...count(week.length, 'in your week'), ...count(list.length, 'on your list')].join(', ') || 'Nothing to save', () => {
      undo();
      // Anything typed since then stays, after what came back.
      setThoughts([text, currentThoughts()].filter(Boolean).join('\n'));
    });
  };

  const section = (title: string, part: typeof rows) => part.length > 0 && (
    <section>
      <h2>{title}</h2>
      <ul>
        {part.map(({ thought, index }) => (
          <li key={index} className="thought" style={{ '--area': `var(--${thought.area})` }}>
            <span className="dot" />
            <span className="row-text">
              <span className="row-name">{thought.title}</span>
              <span className="row-meta">{describe(thought, today)}<span className="sr-only">, {names[thought.area]}</span></span>
            </span>
            <button type="button" className="text-button" aria-label={`Change ${thought.title}`} onClick={() => setChanging(index)}>Change</button>
          </li>
        ))}
      </ul>
    </section>
  );

  const replace = (index: number, thought: TaskFields | null) => setSorted((all) => all.map((old, i) => (i === index ? thought : old)));
  const open = changing === null ? null : thoughts[changing];

  return (
    <div className="sorted">
      <header>
        <div>
          <h1>Clear your head</h1>
          <p>{text.trim()}</p>
        </div>
      </header>
      <div className="sorted-body">
        {section('In your week', week)}
        {section('On your list', list)}
        {!rows.length && <p className="muted">You left everything out.</p>}
      </div>
      <div className="sorted-end">
        <button type="button" className="quiet" onClick={() => navigate('/', { replace: true, state: { to: 'thoughts' } })}>Undo</button>
        <button type="button" className="main" onClick={save}>Looks right</button>
      </div>
      {open && <ChangeThought thought={open} today={today} onSave={(next) => replace(changing!, next)} onClose={() => setChanging(null)} />}
    </div>
  );
}

function ChangeThought({ thought, today, onSave, onClose }: { thought: TaskFields; today: DayKey; onSave: (thought: TaskFields | null) => void; onClose: () => void }) {
  const { sheet, close } = useSheet(onClose);
  const [fields, setFields] = useState(thought);
  const save = (event: FormEvent) => {
    event.preventDefault();
    const title = fields.title.trim();
    if (!title) return;
    onSave({ ...fields, title, repeat: fields.repeat?.length ? fields.repeat : null });
    close();
  };
  return (
    <dialog {...sheet} aria-labelledby="change-thought">
      <form onSubmit={save}>
        <header>
          <h2 id="change-thought">Change</h2>
          <button type="button" className="icon-button" aria-label="Close without changing" onClick={close}><CloseIcon /></button>
        </header>
        <TaskInputs fields={fields} onChange={setFields} today={today} />
        <div className="halves">
          <button type="button" className="quiet" onClick={() => { onSave(null); close(); }}>Leave it out</button>
          <button type="submit" className="main">Done</button>
        </div>
      </form>
    </dialog>
  );
}
