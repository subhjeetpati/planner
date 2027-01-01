import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { APP_NAME } from '../config';

const icon = (children: ReactNode) => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const TABS = [
  { to: '/', label: 'Today', icon: icon(<><rect x="3" y="3" width="16" height="16" rx="5" /><path d="M7 11.5 10 14.5 15 8" /></>) },
  { to: '/week', label: 'Week', icon: icon(<path d="M4 4v14M11 4v14M18 4v14" />) },
  { to: '/goals', label: 'Goals', icon: icon(<><circle cx="11" cy="11" r="3.5" /><circle cx="4" cy="5" r="1.8" /><circle cx="18" cy="6" r="1.8" /><circle cx="16" cy="18" r="1.8" /><path d="M5.5 6.2 8.3 8.6M16.4 7 14 9M15 16.4 13 14" /></>) },
  { to: '/habits', label: 'Habits', railOnly: true },
  { to: '/notes', label: 'Notes', icon: icon(<><path d="M5 3h9l4 4v12H5Z" /><path d="M8.5 9.5h6M8.5 13.5h6" /></>) },
  { to: '/year', label: 'Year', icon: icon(<g fill="currentColor" stroke="none">{[3, 9, 15].flatMap((y) => [3, 9, 15].map((x) => (x + y < 30 ? <rect key={`${x}-${y}`} x={x} y={y} width="4" height="4" /> : null)))}</g>) },
];

/** Five tabs along the bottom on a phone; a rail on the left, with Habits, from 900px. */
export function Nav() {
  const { pathname } = useLocation();
  // Another day is still the Today screen.
  const current = pathname.startsWith('/day/') ? '/' : `/${pathname.split('/')[1]}`;
  return (
    <nav className="nav" aria-label="Main">
      <span className="nav-name">{APP_NAME}</span>
      <ul>
        {TABS.map((tab) => (
          <li key={tab.to} className={tab.railOnly ? 'rail-only' : undefined}>
            <Link to={tab.to} aria-current={tab.to === current ? 'page' : undefined}>
              {tab.icon}
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
