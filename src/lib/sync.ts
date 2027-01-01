import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { fromRemote, readCode, toRemote, type RemoteRow } from './remote';
import { currentData, onSave, readLink, saveLink, sendEverything, sent, takeIn, waiting, waitingCount, type Link } from './store';
import { showToast } from './toast';
import type { Row } from './types';

const ADDRESS: string = import.meta.env.VITE_SUPABASE_URL ?? '';
const KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? '';
/** False until the page is built with an address and key. The app is complete without them, on one device. */
export const canSync = !!ADDRESS && !!KEY;

const SEND = 200;
const READ = 500;
const SOON = 800;
const EVERY = 30_000;

export interface SyncState {
  /** Who is signed in, or null. */
  email: string | null;
  /** The account this device synced with before, when a different one has just signed in. */
  before: string | null;
  phase: 'idle' | 'syncing' | 'offline' | 'failed';
  problem: string;
  waiting: number;
  last: number | null;
}
let state: SyncState = { email: null, before: null, phase: 'idle', problem: '', waiting: 0, last: null };
const listeners = new Set<() => void>();
function set(changes: Partial<SyncState>) {
  state = { ...state, ...changes };
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useSync = () => useSyncExternalStore(subscribe, () => state);

let made: Promise<SupabaseClient> | undefined;
/** Every sync renews the session when it has to, so the library needn't try by itself, least of all with no signal. */
const client = () =>
  (made ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(ADDRESS, KEY, { auth: { storageKey: 'planner-1:account', detectSessionInUrl: false, autoRefreshToken: false } })));

/** True when nothing got through, rather than being turned down. The library's errors aren't all of one kind. */
const isOffline = (error: unknown) => {
  const { name = '', message = '' } = (error ?? {}) as { name?: string; message?: string };
  return !navigator.onLine || name === 'AuthRetryableFetchError' || /failed to fetch|load failed|networkerror/i.test(message);
};
const wordsOf = (error: unknown) => {
  const { code = '', message = '' } = (error ?? {}) as { code?: string; message?: string };
  if (/PGRST205|42P01|42501/.test(code)) return "The account is there, but its table isn't. Run supabase/schema.sql in Supabase.";
  return message || 'Something went wrong';
};

async function send(supabase: SupabaseClient, userId: string) {
  const all = await waiting();
  for (let i = 0; i < all.length; i += SEND) {
    const data = currentData();
    const items = all.slice(i, i + SEND).flatMap((item) => {
      const row = data[item.table].get(item.id) as Row | undefined;
      return row ? [{ item: { ...item, updatedAt: row.updatedAt }, row }] : [];
    });
    const { error } = await supabase
      .from('planner_rows')
      .upsert(items.map(({ item, row }) => ({ user_id: userId, ...toRemote(item.table, row) })), { onConflict: 'user_id,kind,id' });
    if (error) throw error;
    await sent(items.map(({ item }) => item));
  }
}

async function read(supabase: SupabaseClient, link: Link) {
  let seen = link.version === __APP_VERSION__ ? link.seen : 0;
  for (;;) {
    const { data, error } = await supabase
      .from('planner_rows')
      .select('kind,id,updated_at,deleted,body,seq')
      .gt('seq', seen)
      .order('seq')
      .limit(READ)
      .returns<(RemoteRow & { seq: number })[]>();
    if (error) throw error;
    if (data.length) seen = data.at(-1)!.seq;
    if (data.length || link.version !== __APP_VERSION__) await takeIn(fromRemote(data), { ...link, seen, version: __APP_VERSION__ });
    if (data.length < READ) return;
  }
}

/** Sends what is waiting here, then reads what changed elsewhere. */
async function syncOnce() {
  const link = await readLink();
  if (!navigator.onLine) return set({ email: link?.signedIn ? link.email : null, phase: 'offline', waiting: await waitingCount() });
  const supabase = await client();
  const { data, error } = await supabase.auth.getSession();
  const { session } = data;
  if (!session) {
    // With no signal an old session can't be renewed yet, which isn't the same as being signed out.
    if (error && isOffline(error)) {
      made = undefined; // It would hold on to the failure for a minute. A new one tries again at once.
      return set({ email: link?.signedIn ? link.email : null, phase: 'offline', waiting: await waitingCount() });
    }
    if (link?.signedIn) {
      await saveLink({ ...link, signedIn: false });
      showToast('This device was signed out, so it has stopped syncing. Sign in again in settings.');
    }
    return set({ email: null, before: null, phase: 'idle', problem: '' });
  }
  const { id: userId, email = '' } = session.user;
  if (link && link.userId !== userId) return set({ email, before: link.email || 'another account', phase: 'idle' });

  set({ email, before: null, phase: 'syncing' });
  try {
    const mine = link ?? { userId, email, seen: 0, version: __APP_VERSION__, signedIn: true };
    if (!mine.signedIn || !link) await saveLink({ ...mine, signedIn: true });
    await send(supabase, userId);
    await read(supabase, { ...mine, signedIn: true });
    set({ phase: 'idle', problem: '', last: Date.now() });
  } catch (problem) {
    set(isOffline(problem) ? { phase: 'offline', problem: '' } : { phase: 'failed', problem: wordsOf(problem) });
  }
  set({ waiting: await waitingCount() });
}

let running = false;
let again = false;
/** One at a time, also across tabs. A save made in the meantime goes straight after. */
export async function syncNow() {
  if (!canSync) return;
  again = true;
  if (running) return;
  running = true;
  try {
    while (again) {
      again = false;
      await (navigator.locks ? navigator.locks.request('planner-1:sync', syncOnce) : syncOnce());
    }
  } catch (problem) {
    set({ phase: 'failed', problem: wordsOf(problem) });
  } finally {
    running = false;
  }
}

let soon: ReturnType<typeof setTimeout> | undefined;

export function startSync() {
  if (!canSync) return;
  onSave(() => {
    clearTimeout(soon);
    soon = setTimeout(() => void syncNow(), SOON);
  });
  // On the way out as well, so a tick made just before the app is closed still goes.
  document.addEventListener('visibilitychange', () => void syncNow());
  window.addEventListener('online', () => void syncNow());
  window.addEventListener('offline', () => set({ phase: state.email ? 'offline' : state.phase }));
  setInterval(() => document.hidden || void syncNow(), EVERY);
  void syncNow();
}

/** Why an email couldn't be sent or a code didn't work, in plain words. */
function explain(error: { message: string; code?: string; status?: number }): string {
  if (isOffline(error)) return 'There is no signal. Try again when you are online.';
  if (error.code === 'otp_expired') return 'That code is wrong or has run out. Ask for a new one.';
  if (error.status === 429) return 'Too many emails in a short time. Wait an hour, then try again.';
  if (error.code === 'email_address_not_authorized') return 'Supabase only sends to the address you signed up there with, until you add your own email sender.';
  if (error.code === 'signup_disabled' || error.code === 'otp_disabled') return 'This address has no account here.';
  return error.message;
}

/** These give back what went wrong, or nothing when it worked. */
export async function sendEmail(email: string): Promise<string | undefined> {
  const { error } = await (await client()).auth.signInWithOtp({ email });
  return error ? explain(error) : undefined;
}

export async function signIn(email: string, typed: string): Promise<string | undefined> {
  const code = readCode(typed);
  if (!code) return 'Type the code from the email, or paste the whole link.';
  const { error } = await (await client()).auth.verifyOtp('token' in code ? { email, token: code.token, type: 'email' } : code);
  if (error) return explain(error);
  await syncNow();
}

/** Keeps everything on the device. */
export async function signOut() {
  const link = await readLink();
  if (link && !state.before) await saveLink({ ...link, signedIn: false });
  await (await client()).auth.signOut({ scope: 'local' });
  set({ email: null, before: null, phase: 'idle', problem: '' });
}

/** Moves this device to the account that has just signed in, with everything on it. */
export async function changeAccount() {
  const { data } = await (await client()).auth.getSession();
  const user: Session['user'] | undefined = data.session?.user;
  if (!user) return;
  await sendEverything();
  await saveLink({ userId: user.id, email: user.email ?? '', seen: 0, version: __APP_VERSION__, signedIn: true });
  await syncNow();
}
