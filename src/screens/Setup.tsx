import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { APP_NAME } from '../config';
import { dayKey, yearOf, yearProgress, type DayKey } from '../lib/dates';
import { activeHabits, addHabit, stopHabit } from '../lib/habits';
import { guessArea } from '../lib/parse';
import { finishSetup, isSetUp } from '../lib/settings';
import { commit, commitWithUndo, currentData, useData } from '../lib/store';
import { canSync } from '../lib/sync';
import type { Area, Data } from '../lib/types';
import { useNow } from '../lib/useNow';
import { GoalList, type Unfinished } from '../ui/GoalList';
import { Mountain } from '../ui/Mountain';
import { NameField, TargetFields } from '../ui/ProfileFields';

const STEPS = ['name', 'goals', 'habits', 'targets'] as const;
const NEXT = ['Next: your goals', 'Next: choose habits', 'Next: daily targets', 'Go to today'];

const SUGGESTIONS: [name: string, area: Area][] = [
  ['Journal', 'mind'], ['Meditate', 'mind'], ['Stretch', 'body'], ['Go for a walk', 'body'],
  ['Read', 'mind'], ['Make the bed', 'life'], ['Plan tomorrow', 'work'], ['In bed on time', 'body'],
];

/** Four steps, each saved as it is filled in and each skippable. */
export function Setup() {
  const { step } = useParams();
  const index = STEPS.findIndex((s) => s === step);
  const data = useData();
  const today = dayKey(useNow());
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const typed = useRef<Unfinished>(null);

  useEffect(() => heading.current?.focus({ preventScroll: true }), [index]);

  if (isSetUp(data)) return <Navigate to="/" replace />;
  if (index < 0) return <Navigate to="/setup/name" replace />;

  const go = () => {
    // Finishing is enough to open Today: this page sends anyone who is set up there.
    if (index === STEPS.length - 1) commit(finishSetup());
    else navigate(`/setup/${STEPS[index + 1]}`);
  };
  const next = () => {
    typed.current?.finish();
    go();
  };
  const titles = [`Welcome to ${APP_NAME}`, `What do you want from ${yearOf(today)}?`, 'What do you want to do most days?', 'How much is enough each day?'];
  const hints = [
    'What should it call you?',
    'Pick up to five goals. You will break each one into small steps.',
    'Tap a few, or type your own. Two or three is plenty to start with.',
    'Today shows how close you are. You can change these in settings.',
  ];

  return (
    <div className="setup">
      <div className="hero"><Mountain progress={yearProgress(today)} /></div>
      <div className="setup-body">
        <div className="section-head">
          <p className="muted">Step {index + 1} of {STEPS.length}</p>
          <button type="button" className="text-button" onClick={go}>Skip</button>
        </div>
        <h1 ref={heading} tabIndex={-1}>{titles[index]}</h1>
        <p className="muted">{hints[index]}</p>
        {index === 0 && <form className="setup-step" onSubmit={(event) => { event.preventDefault(); next(); }}><NameField data={data} /></form>}
        {index === 1 && <GoalList ref={typed} />}
        {index === 2 && <HabitStep ref={typed} data={data} today={today} />}
        {index === 3 && <TargetFields data={data} />}
        <div className="setup-end">
          <button type="button" className="main" onClick={next}>{NEXT[index]}</button>
          {index === 0 && canSync && <Link className="text-button" to="/settings/sync">I use it on another device</Link>}
          {index === 0 && <Link className="text-button" to="/settings/backup">I have a backup to import</Link>}
        </div>
      </div>
    </div>
  );
}

function HabitStep({ ref, data, today }: { ref: Ref<Unfinished>; data: Data; today: DayKey }) {
  const [name, setName] = useState('');
  const habits = activeHabits(data);
  const has = (title: string) => habits.find((h) => h.name.toLowerCase() === title.toLowerCase());
  const own = habits.filter((h) => !SUGGESTIONS.some(([title]) => title.toLowerCase() === h.name.toLowerCase()));

  const add = (title: string, area: Area) => {
    const habit = addHabit(currentData(), title, area, today);
    if (habit) commit({ habits: [habit] });
  };
  const addTyped = () => {
    if (name.trim()) add(name.trim(), guessArea(name));
    setName('');
  };
  useImperativeHandle(ref, () => ({ finish: addTyped }));

  const chip = (title: string, area: Area) => {
    const habit = has(title);
    return (
      <button key={title} type="button" aria-pressed={!!habit} style={{ '--area': `var(--${area})` }} onClick={() => (habit ? commitWithUndo({ habits: [stopHabit(habit, today)] }, `${habit.name} taken off`) : add(title, area))}>
        {title}
      </button>
    );
  };
  return (
    <>
      <div className="choices chips" role="group" aria-label="Habits">
        {SUGGESTIONS.map(([title, area]) => chip(title, has(title)?.area ?? area))}
        {own.map((habit) => chip(habit.name, habit.area))}
      </div>
      <form className="new-goal" onSubmit={(event) => { event.preventDefault(); addTyped(); }}>
        <label htmlFor="new-habit">Your own</label>
        <div className="add">
          <input id="new-habit" placeholder="Practise guitar" value={name} maxLength={80} autoComplete="off" enterKeyHint="done" onChange={(event) => setName(event.target.value)} />
          <button type="submit" className="main">Add</button>
        </div>
      </form>
      <p className="muted small">They start every day. You can change the days later, in Habits.</p>
    </>
  );
}
