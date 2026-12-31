import { isDay } from './dates';
import { live } from './data';
import { AREAS, TABLES, type Data, type Draft, type Row, type Rows, type TableName } from './types';

/** Everything in one JSON file. */
export interface Backup {
  app: 'planner';
  version: 1;
  savedAt: string;
  tables: { [T in TableName]?: Row[] };
}

export const makeBackup = (data: Data, now: Date): Backup => ({
  app: 'planner',
  version: 1,
  savedAt: now.toISOString(),
  tables: Object.fromEntries(TABLES.map((name) => [name, live<Row>(data[name])])),
});

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown) => typeof value === 'string';
const isNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value);
const isArea = (value: unknown) => (AREAS as readonly unknown[]).includes(value);
const isWeekdays = (value: unknown) => Array.isArray(value) && value.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);
const orNull = (check: (value: unknown) => boolean) => (value: unknown) => value === null || check(value);

const SHAPES: { [T in TableName]: Record<string, (value: unknown) => boolean> } = {
  tasks: {
    title: isText, area: isArea, date: orNull(isDay), start: orNull(isNumber), length: isNumber,
    repeat: orNull(isWeekdays), until: orNull(isDay), goalStep: orNull(isText), createdOn: isDay,
  },
  marks: { taskId: isText, status: (value) => ['open', 'done', 'moved', 'letgo', 'skipped'].includes(value as string) },
  habits: {
    name: isText, area: isArea, order: isNumber,
    periods: (value) => Array.isArray(value) && value.every((p) => isObject(p) && isDay(p.start) && orNull(isDay)(p.end) && isWeekdays(p.days)),
  },
  ticks: { habitId: isText, day: isDay, done: (value) => typeof value === 'boolean' },
};

/** Reads a backup file. Throws a message fit to show when it isn't one. */
export function readBackup(text: string): Backup {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("That file can't be read. Choose a backup saved from this app.");
  }
  if (!isObject(file) || file.app !== 'planner' || !isObject(file.tables)) {
    throw new Error("That isn't a backup from this app.");
  }
  if (file.version !== 1) throw new Error('That backup is from a newer version of the app. Update the app, then try again.');
  const tables: Backup['tables'] = {};
  for (const name of TABLES) {
    const rows = file.tables[name] ?? [];
    const good = Array.isArray(rows) && rows.every(
      (row) => isObject(row) && isText(row.id) && Object.entries(SHAPES[name]).every(([field, check]) => check(row[field])),
    );
    if (!good) throw new Error(`That backup is damaged: its ${name} can't be read. Nothing was changed.`);
    tables[name] = rows as Row[];
  }
  return { app: 'planner', version: 1, savedAt: isText(file.savedAt) ? String(file.savedAt) : '', tables };
}

/** The rows that make the data match the backup: everything in it comes back, everything else goes. */
export function restoreRows(data: Data, backup: Backup): Rows {
  const rows: { [T in TableName]?: Draft<Row>[] } = {};
  for (const name of TABLES) {
    const saved = backup.tables[name] ?? [];
    const kept = new Set(saved.map((row) => row.id));
    rows[name] = [
      ...saved.map((row) => ({ ...row, deleted: false })),
      ...live<Row>(data[name]).filter((row) => !kept.has(row.id)).map((row) => ({ ...row, deleted: true })),
    ];
  }
  return rows as Rows;
}
