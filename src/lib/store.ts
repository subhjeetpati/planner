import Dexie, { type Table } from 'dexie';
import { useSyncExternalStore } from 'react';
import { applyRows, emptyData, mergeRows, type Written } from './data';
import { makeBackup, restoreRows, type Backup } from './backup';
import { finishSetup } from './settings';
import { showToast } from './toast';
import { TABLES, type Data, type Row, type Rows } from './types';

/**
 * Everything is held in memory, so a tick shows at once, and saved to IndexedDB on this
 * device straight after. Other open tabs hear about each save.
 */
const db = new Dexie('planner');
db.version(1).stores({ tasks: 'id', marks: 'id', habits: 'id', ticks: 'id', kept: 'id' });
db.version(2).stores({ entries: 'id', streaks: 'id', slips: 'id', goals: 'id', settings: 'id' });

let data: Data = emptyData();
const listeners = new Set<() => void>();
const tabs = 'BroadcastChannel' in globalThis ? new BroadcastChannel('planner') : null;

function set(next: Data) {
  data = next;
  for (const listener of listeners) listener();
}

export async function loadData() {
  const tables = await db.transaction('r', [...TABLES], () => Promise.all(TABLES.map((name) => db.table<Row>(name).toArray())));
  set(mergeRows(data, Object.fromEntries(TABLES.map((name, i) => [name, tables[i]])) as Written));
  localStorage.removeItem('planner:stage-1'); // left by the first test page
  tabs?.addEventListener('message', (event: MessageEvent<Written>) => set(mergeRows(data, event.data)));
}

async function save(written: Written) {
  try {
    await db.transaction('rw', [...TABLES], () =>
      Promise.all(TABLES.map((name) => (written[name] ? (db.table(name) as Table<Row>).bulkPut(written[name]) : undefined))),
    );
    tabs?.postMessage(written);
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
