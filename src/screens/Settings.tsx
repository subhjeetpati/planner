import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { APP_NAME } from '../config';
import { makeBackup, readBackup, type Backup } from '../lib/backup';
import { dayKey, formatDay, formatTime, minutesOf, yearOf } from '../lib/dates';
import { openedAsApp, useOfflineReady } from '../lib/offline';
import { change, typedAreaName } from '../lib/settings';
import { commit, currentData, keptBackup, restore, useData } from '../lib/store';
import { useSync } from '../lib/sync';
import { showToast } from '../lib/toast';
import { AREAS } from '../lib/types';
import { useNow } from '../lib/useNow';
import { NameField, TargetFields } from '../ui/ProfileFields';
import { StreakSettings } from '../ui/StreakSettings';
import { SyncSettings } from '../ui/SyncSettings';

/** Saves a file: the share sheet on a phone, which offers Files, and a download anywhere else. */
async function saveFile(backup: Backup) {
  const name = `${APP_NAME.toLowerCase().replace(/\W+/g, '-')}-${dayKey(new Date())}.json`;
  const file = new File([JSON.stringify(backup, null, 1)], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

function savedWhen(backup: Backup): string {
  const at = new Date(backup.savedAt);
  if (Number.isNaN(at.getTime())) return 'an unknown day';
  const day = dayKey(at);
  return `${formatDay(day)} ${yearOf(day)}, ${formatTime(minutesOf(at))}`;
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
function contents({ tables }: Backup): string {
  const daysWritten = new Set(tables.entries?.map((entry) => ('day' in entry ? entry.day : ''))).size;
  return [
    count(tables.tasks?.length ?? 0, 'task'),
    count(tables.habits?.length ?? 0, 'habit'),
    count(tables.ticks?.filter((t) => 'done' in t && t.done).length ?? 0, 'habit tick'),
    count(tables.streaks?.length ?? 0, 'streak'),
    count(tables.goals?.length ?? 0, 'goal'),
    count(tables.notes?.length ?? 0, 'note'),
    `${count(daysWritten, 'day')} of check-ins`,
  ].filter((part) => !part.startsWith('0 ')).join(', ') || (tables.settings?.length ? 'only your settings' : '');
}

export function Settings() {
  const { part } = useParams();
  const data = useData();
  const today = dayKey(useNow());
  const offline = useOfflineReady();
  const { email } = useSync();
  const [chosen, setChosen] = useState<Backup | null>(null);
  const [problem, setProblem] = useState('');
  const [kept, setKept] = useState<Backup>();

  useEffect(() => {
    const section = part && document.getElementById(part);
    if (!section) return;
    section.scrollIntoView();
    section.querySelector('h2')?.focus({ preventScroll: true });
  }, [part]);

  useEffect(() => {
    keptBackup().then(setKept, () => {});
  }, []);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    setProblem('');
    setChosen(null);
    if (!file) return;
    try {
      setChosen(readBackup(await file.text()));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That file can't be read.");
    }
    input.value = ''; // so the same file can be chosen again
  };

  const replaceWith = async (backup: Backup, message: string) => {
    try {
      await restore(backup);
      setChosen(null);
      setKept(await keptBackup());
      showToast(message);
    } catch {
      setProblem("The copy of what's here now couldn't be saved, so nothing was changed. Check that this device has free space.");
    }
  };

  return (
    <div className="page settings">
      <Link className="back always" to="/">Back to today</Link>
      <h1>Settings</h1>

      <section className="card section">
        <h2>You</h2>
        <NameField data={data} />
      </section>

      <section className="card section">
        <h2>Daily targets</h2>
        <TargetFields data={data} />
      </section>

      <StreakSettings data={data} today={today} />

      <section className="card section">
        <h2>Area names</h2>
        <p className="muted">The colours and everything in each area stay the same.</p>
        <div className="targets">
          {AREAS.map((area, index) => (
            <label key={area} className="field" style={{ '--area': `var(--${area})` }}>
              <span><span className="dot" /> Area {index + 1}</span>
              <input value={typedAreaName(data, area)} maxLength={12} autoComplete="off" enterKeyHint="done" onChange={(event) => commit(change(`area:${area}`, event.target.value))} />
            </label>
          ))}
        </div>
      </section>

      <SyncSettings />

      <section className="card section" id="backup">
        <h2 tabIndex={-1}>Backup</h2>
        <p className="muted">A file with everything in it, to keep somewhere safe.</p>
        <button type="button" className="main" onClick={() => void saveFile(makeBackup(currentData(), new Date()))}>Export everything</button>
        <label className="quiet file">
          Import a backup
          <input type="file" accept=".json,application/json" onChange={(e) => void choose(e)} />
        </label>
        {problem && <p role="alert">{problem}</p>}
        {chosen && (
          <div className="confirm" role="alert">
            <p>This backup is from {savedWhen(chosen)}. It has {contents(chosen) || 'nothing in it yet'}. It replaces everything {email ? 'on all your devices' : 'here'}, and a copy of what's here now is kept first.</p>
            <div className="halves">
              <button type="button" className="quiet" onClick={() => setChosen(null)}>Cancel</button>
              <button type="button" className="main" onClick={() => void replaceWith(chosen, 'Backup imported')}>Replace</button>
            </div>
          </div>
        )}
        {kept && contents(kept) && !chosen && (
          <div className="confirm">
            <p className="muted">Kept from before your last import: {contents(kept)}, saved {savedWhen(kept)}.</p>
            <button type="button" className="quiet" onClick={() => void replaceWith(kept, 'Put back as it was')}>Put it back</button>
          </div>
        )}
      </section>

      <section className="card section">
        <h2>This app</h2>
        <dl className="facts">
          <div><dt>Opened from its icon</dt><dd>{openedAsApp() ? 'Yes' : 'No, in a browser'}</dd></div>
          <div><dt>Saved for offline</dt><dd>{offline ? 'Yes' : 'Not yet'}</dd></div>
          <div><dt>Version</dt><dd>{__APP_VERSION__}</dd></div>
        </dl>
      </section>
    </div>
  );
}
