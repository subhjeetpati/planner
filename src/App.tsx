import { useEffect, useRef } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { APP_NAME } from './config';
import { Clear } from './screens/Clear';
import { Goal } from './screens/Goal';
import { Goals } from './screens/Goals';
import { Habits } from './screens/Habits';
import { Notes } from './screens/Notes';
import { Settings } from './screens/Settings';
import { Setup } from './screens/Setup';
import { Today } from './screens/Today';
import { Week } from './screens/Week';
import { Year } from './screens/Year';
import { Nav } from './ui/Nav';
import { ToastBar } from './ui/ToastBar';

const TITLES: Record<string, string> = {
  '/': 'Today', '/week': 'Week', '/goals': 'Goals', '/habits': 'Habits', '/notes': 'Notes', '/year': 'Year', '/settings': 'Settings', '/setup': 'Setup', '/clear': 'Clear your head',
};

function Frame() {
  const { pathname, state } = useLocation();
  const [, section, part] = pathname.split('/');
  // First-time setup and sorting are one thing at a time, so the tabs step aside.
  const focused = section === 'setup' || section === 'clear';
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = `${TITLES[pathname] ?? TITLES[`/${section}`] ?? 'Today'} · ${APP_NAME}`;
    // An address like /settings/streaks goes to that part of the page instead.
    if (!(section === 'settings' && part) && !state?.to) window.scrollTo(0, 0);
  }, [pathname, section, part, state]);

  return (
    <div className={focused ? 'app focused' : 'app'}>
      <button type="button" className="skip" onClick={() => main.current?.focus()}>Skip to page</button>
      {!focused && <Nav />}
      <main ref={main} tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/day/:day" element={<Today />} />
          <Route path="/week/:day?" element={<Week />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/goals/:id" element={<Goal />} />
          <Route path="/habits" element={<Habits />} />
          <Route path="/notes/:id?" element={<Notes />} />
          <Route path="/year/:year?" element={<Year />} />
          <Route path="/clear" element={<Clear />} />
          <Route path="/settings/:part?" element={<Settings />} />
          <Route path="/setup/:step?" element={<Setup />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <ToastBar />
    </div>
  );
}

// Addresses use "#/week" so a refresh works on a plain file host like GitHub Pages.
export default function App() {
  return (
    <HashRouter>
      <Frame />
    </HashRouter>
  );
}
