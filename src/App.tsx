import { useEffect, useRef } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { APP_NAME } from './config';
import { Later } from './screens/Later';
import { Today } from './screens/Today';
import { Nav } from './ui/Nav';

const TITLES: Record<string, string> = {
  '/': 'Today', '/week': 'Week', '/goals': 'Goals', '/habits': 'Habits', '/notes': 'Notes', '/year': 'Year',
};

function Frame() {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = `${TITLES[pathname] ?? 'Today'} · ${APP_NAME}`;
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app">
      <button type="button" className="skip" onClick={() => main.current?.focus()}>Skip to page</button>
      <Nav />
      <main ref={main} tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/week" element={<Later title="Week" stage={4} />} />
          <Route path="/goals" element={<Later title="Goals" stage={5} />} />
          <Route path="/habits" element={<Later title="Habits" stage={2} />} />
          <Route path="/notes" element={<Later title="Notes" stage={6} />} />
          <Route path="/year" element={<Later title="Year" stage={6} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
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
