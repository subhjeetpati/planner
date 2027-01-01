import { useEffect, useRef } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { APP_NAME } from './config';
import { Goals } from './screens/Goals';
import { Habits } from './screens/Habits';
import { Later } from './screens/Later';
import { Settings } from './screens/Settings';
import { Setup } from './screens/Setup';
import { Today } from './screens/Today';
import { Nav } from './ui/Nav';
import { ToastBar } from './ui/ToastBar';

const TITLES: Record<string, string> = {
  '/': 'Today', '/week': 'Week', '/goals': 'Goals', '/habits': 'Habits', '/notes': 'Notes', '/year': 'Year', '/settings': 'Settings', '/setup': 'Setup',
};

function Frame() {
  const { pathname } = useLocation();
  const [, section, part] = pathname.split('/');
  const settingUp = section === 'setup';
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = `${TITLES[pathname] ?? TITLES[`/${section}`] ?? 'Today'} · ${APP_NAME}`;
    // An address like /settings/streaks goes to that part of the page instead.
    if (!(section === 'settings' && part)) window.scrollTo(0, 0);
  }, [pathname, section, part]);

  return (
    <div className={settingUp ? 'app setting-up' : 'app'}>
      <button type="button" className="skip" onClick={() => main.current?.focus()}>Skip to page</button>
      {!settingUp && <Nav />}
      <main ref={main} tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/day/:day" element={<Today />} />
          <Route path="/week" element={<Later title="Week" stage={4} />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/habits" element={<Habits />} />
          <Route path="/notes" element={<Later title="Notes" stage={6} />} />
          <Route path="/year" element={<Later title="Year" stage={6} />} />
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
