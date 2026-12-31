import { useState } from 'react';
import { dayKey, dayOfYear, daysInYear, formatDay, formatWeekday, greeting, yearOf, yearProgress } from '../lib/dates';
import { openedAsApp, useOfflineReady } from '../lib/offline';
import { useNow } from '../lib/useNow';
import { Mountain } from '../ui/Mountain';
import { Ring } from '../ui/Ring';

// Stage 1 test page. The list below is replaced by the real plan in stage 2.
const CHECKS = [
  { id: 'install', name: 'Add it to my home screen', how: 'iPhone: Share, then Add to Home Screen. Android: menu, then Install app.', area: 'body' },
  { id: 'open', name: 'Open it from its icon', how: 'No browser bar should show.', area: 'work' },
  { id: 'offline', name: 'Open it in flight mode', how: 'Open it once with signal first.', area: 'mind' },
  { id: 'tabs', name: 'Try all five tabs', how: 'Today, Week, Goals, Notes and Year.', area: 'life' },
];
const SAVED_AS = 'planner:stage-1';

function readChecks(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SAVED_AS) ?? '[]');
    return CHECKS.map((c) => c.id).filter((id) => Array.isArray(saved) && saved.includes(id));
  } catch {
    return [];
  }
}

export function Today() {
  const now = useNow();
  const today = dayKey(now);
  const [done, setDone] = useState(readChecks);
  const offlineReady = useOfflineReady();

  const toggle = (id: string) => {
    const next = done.includes(id) ? done.filter((d) => d !== id) : [...done, id];
    setDone(next);
    try {
      localStorage.setItem(SAVED_AS, JSON.stringify(next));
    } catch {
      // Private browsing can refuse. The tick still shows until the page closes.
    }
  };

  return (
    <>
      <header className="hero">
        <Mountain progress={yearProgress(today)} />
        <div className="hero-text">
          <h1>
            <span className="weekday">{formatWeekday(today)} </span>
            {formatDay(today)}
          </h1>
          <p>{greeting(now)}</p>
        </div>
      </header>
      <div className="sections">
        <div className="column">
          <div className="summary">
            <Ring share={done.length / CHECKS.length} />
            <p role="status">
              <strong>{done.length} of {CHECKS.length} done</strong>
              <span className="muted small">Day {dayOfYear(today)} of {daysInYear(yearOf(today))}</span>
            </p>
          </div>
          <section className="section">
            <h2>Try stage 1</h2>
            <div>
              {CHECKS.map((check) => (
                <button key={check.id} type="button" className="row" aria-pressed={done.includes(check.id)} onClick={() => toggle(check.id)} style={{ '--area': `var(--${check.area})` }}>
                  <span className="box">
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--ground)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 7.5 5.5 11 12 3.5" />
                    </svg>
                  </span>
                  <span className="row-text">
                    <span className="row-name">{check.name}</span>
                    <span className="row-meta">{check.how}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
        <section className="section">
          <h2>What the app sees</h2>
          <dl className="card facts">
            <div><dt>Opened from its icon</dt><dd>{openedAsApp() ? 'Yes' : 'No, in a browser'}</dd></div>
            <div><dt>Saved for offline</dt><dd>{offlineReady ? 'Yes' : 'Not yet'}</dd></div>
            <div><dt>Version</dt><dd>{__APP_VERSION__}</dd></div>
          </dl>
        </section>
      </div>
    </>
  );
}
