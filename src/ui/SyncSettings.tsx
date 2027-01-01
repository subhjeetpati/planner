import { useState, type FormEvent } from 'react';
import { formatTime, minutesOf } from '../lib/dates';
import { canSync, changeAccount, sendEmail, signIn, signOut, syncNow, useSync, type SyncState } from '../lib/sync';
import { showToast } from '../lib/toast';

/** Signing in by email, and how the last sync went. */
export function SyncSettings() {
  const sync = useSync();
  return (
    <section className="card section" id="sync">
      <h2 tabIndex={-1}>Phone and laptop</h2>
      {!canSync ? (
        <p className="muted">Sync isn't connected yet, so everything stays on this device. Until then, use a backup to move it.</p>
      ) : sync.before ? (
        <OtherAccount sync={sync} />
      ) : sync.email ? (
        <SignedIn sync={sync} />
      ) : (
        <SignIn />
      )}
    </section>
  );
}

const changes = (n: number) => `${n} change${n === 1 ? '' : 's'}`;
function howItWent({ phase, problem, waiting, last }: SyncState): string {
  if (phase === 'syncing') return 'Syncing…';
  if (phase === 'failed') return `Couldn't sync. ${problem}`;
  if (phase === 'offline') return waiting ? `No signal. ${changes(waiting)} will go when it's back.` : "No signal. It will sync when it's back.";
  return last ? `Everything is synced, last at ${formatTime(minutesOf(new Date(last)))}.` : 'Syncing…';
}

function SignedIn({ sync }: { sync: SyncState }) {
  return (
    <>
      <p className="wrap">Signed in as <strong>{sync.email}</strong></p>
      <p className="muted" role="status">{howItWent(sync)}</p>
      <div className="halves">
        <button type="button" className="quiet" onClick={() => void signOut().then(() => showToast('Signed out. Everything stays on this device.'))}>Sign out</button>
        <button type="button" className="main" disabled={sync.phase === 'syncing'} onClick={() => void syncNow()}>Sync now</button>
      </div>
    </>
  );
}

function OtherAccount({ sync }: { sync: SyncState }) {
  return (
    <div className="confirm" role="alert">
      <p className="wrap">This device was synced with {sync.before}. If you go on as {sync.email}, everything here is copied to that account too.</p>
      <div className="halves">
        <button type="button" className="quiet" onClick={() => void signOut()}>Cancel</button>
        <button type="button" className="main" onClick={() => void changeAccount()}>Go on</button>
      </div>
    </div>
  );
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const run = async (work: () => Promise<string | undefined>, then?: () => void) => {
    setBusy(true);
    setProblem('');
    try {
      const wrong = await work();
      if (wrong) setProblem(wrong);
      else then?.();
    } catch {
      setProblem('There is no signal. Try again when you are online.');
    } finally {
      setBusy(false);
    }
  };
  const ask = () => run(() => sendEmail(email.trim()), () => setAsked(true));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void (asked ? run(() => signIn(email.trim(), code)) : ask());
  };

  return (
    <form className="sign-in" onSubmit={submit}>
      <p className="muted">{asked ? 'The email has a code or a link. Type the code, or copy the link without opening it and paste it here.' : 'Sign in with the same email on both, and each shows the same planner. It all still works with no signal.'}</p>
      {asked ? (
        <label className="field">
          <span className="wrap">Sent to {email.trim()}</span>
          <input key="code" value={code} required autoFocus autoComplete="one-time-code" autoCapitalize="off" spellCheck={false} placeholder="Code, or the whole link" onChange={(event) => setCode(event.target.value)} />
        </label>
      ) : (
        <label className="field">
          <span>Email</span>
          <input key="email" type="email" value={email} required autoComplete="email" placeholder="riya@example.com" onChange={(event) => setEmail(event.target.value)} />
        </label>
      )}
      {problem && <p role="alert">{problem}</p>}
      <button type="submit" className="main" disabled={busy}>{busy ? 'One moment…' : asked ? 'Sign in' : 'Email me a code'}</button>
      {asked && (
        <div className="halves">
          <button type="button" className="text-button" disabled={busy} onClick={() => { setAsked(false); setCode(''); setProblem(''); }}>Change email</button>
          <button type="button" className="text-button" disabled={busy} onClick={() => void ask()}>Send another</button>
        </div>
      )}
    </form>
  );
}
