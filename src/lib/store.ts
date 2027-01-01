import Dexie, { type Table } from 'dexie';
import { useSyncExternalStore } from 'react';
import { applyRows, emptyData, mergeRows, type Written } from './data';
import { makeBackup, restoreRows, type Backup } from './backup';
import { finishSetup } from './settings';
import { showToast } from './toast';
import { TABLES, type Data, type Row, type Rows, type TableName } from './types';

/** A row saved here that the account doesn't have yet. Kept whether or not anyone is signed in. */
export interface Waiting {
  key: string;
  table: TableName;
  id: string;
  updatedAt: number;
}
/** The account this device syncs with, and the last change it has seen there. */
export interface Link {
  userId: string;
  email: string;
  seen: number;
  /** A new version of the app reads everything again, in case it understands more than the last one did. */
  version: string;
  signedIn: boolean;
}

/**
 * Everything is held in memory, so a tick shows at once, and saved to IndexedDB on this
 * device straight after. Other open tabs hear about each save.
 */
const db = new Dexie('planner-1');
db.version(1).stores({ ...Object.fromEntries(TABLES.map((name) => [name, 'id'])), kept: 'id', outbox: 'key' });

let data: Data = emptyData();
const listeners = new Set<() => void>();
const tabs = 'BroadcastChannel' in globalThis ? new BroadcastChannel('planner-1') : null;

function set(next: Data) {
  data = next;
  for (const listener of listeners) listener();
}

export async function loadData() {
  const tables = await db.transaction('r', [...TABLES], () => Promise.all(TABLES.map((name) => db.table<Row>(name).toArray())));
  set(mergeRows(data, Object.fromEntries(TABLES.map((name, i) => [name, tables[i]])) as Written));
  tabs?.addEventListener('message', (event: MessageEvent<Written>) => set(mergeRows(data, event.data)));
}

const outbox = db.table<Waiting, string>('outbox');
const toWaiting = (rows: Written): Waiting[] =>
  TABLES.flatMap((table) => (rows[table] ?? []).map(({ id, updatedAt }) => ({ key: `${table}/${id}`, table, id, updatedAt })));

let afterSave = () => {};
/** Sync asks to hear about every save. */
export const onSave = (listener: () => void) => void (afterSave = listener);

async function save(written: Written) {
  try {
    await db.transaction('rw', [...TABLES, 'outbox'], () =>
      Promise.all([...TABLES.map((name) => (written[name] ? (db.table(name) as Table<Row>).bulkPut(written[name]) : undefined)), outbox.bulkPut(toWaiting(written))]),
    );
    tabs?.postMessage(written);
    afterSave();
  } catch {
    showToast("That couldn't be saved on this device. Check that it has free space.");
  }
}

/** Saves rows and gives back a way to undo it. */
export function commit(rows: Rows): () => void {
  const step = applyRows(data, rows, Date.now());
  set(step.data);
  void save(step.written);
  return () => void commit(step.undo);
}

/** Saves rows, then says so with an Undo button. */
export const commitWithUndo = (rows: Rows, message: string) => showToast(message, commit(rows));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useData = () => useSyncExternalStore(subscribe, () => data);
export const currentData = () => data;

const BEFORE_RESTORE = 'before-restore';

/** What was here before the last restore, if there has been one. */
export const keptBackup = async () => (await db.table<{ id: string; backup: Backup }>('kept').get(BEFORE_RESTORE))?.backup;

/** Replaces everything with the backup, after keeping a copy of what was here. */
export async function restore(backup: Backup) {
  await db.table('kept').put({ id: BEFORE_RESTORE, backup: makeBackup(data, new Date()) });
  commit(restoreRows(data, backup));
  // Whoever brings their own data has no need of the first-time setup, and old backups don't say it was done.
  commit(finishSetup());
}

/* For sync */

export const waiting = () => outbox.toArray();
export const waitingCount = () => outbox.count();

/** The account has these now, unless one was changed again while it was being sent. */
export const sent = (items: readonly Waiting[]) =>
  db.transaction('rw', outbox, async () => {
    const now = await outbox.bulkGet(items.map((item) => item.key));
    await outbox.bulkDelete(items.filter((item, i) => now[i] && now[i].updatedAt <= item.updatedAt).map((item) => item.key));
  });

const LINK = 'account';
export const readLink = async () => (await db.table<{ id: string; link: Link }>('kept').get(LINK))?.link;
export const saveLink = (link: Link) => db.table('kept').put({ id: LINK, link });

/** Takes in rows from the account, and remembers how far it got in the same step. The latest edit to each row wins. */
export async function takeIn(rows: Written, link: Link) {
  set(mergeRows(data, rows));
  await db.transaction('rw', [...TABLES, 'kept'], async () => {
    for (const name of TABLES) {
      const incoming: readonly Row[] = rows[name] ?? [];
      if (!incoming.length) continue;
      const table = db.table<Row, string>(name);
      const here = await table.bulkGet(incoming.map((row) => row.id));
      await table.bulkPut(incoming.filter((row, i) => row.updatedAt >= (here[i]?.updatedAt ?? 0)));
    }
    await saveLink(link);
  });
  tabs?.postMessage(rows);
}

/** Everything on this device goes to the account it is moving to. */
export async function sendEverything() {
  const all = Object.fromEntries(TABLES.map((name) => [name, [...data[name].values()]])) as Written;
  await outbox.bulkPut(toWaiting(all));
}
