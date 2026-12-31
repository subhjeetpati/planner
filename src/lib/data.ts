import { TABLES, type Data, type Draft, type Row, type Rows, type TableName, type Tables } from './types';

export const emptyData = (): Data => ({ tasks: new Map(), marks: new Map(), habits: new Map(), ticks: new Map() });

export const newId = () => crypto.randomUUID();

export type Written = { [T in TableName]?: Tables[T][] };

/** Puts rows into the data, stamped with the time, and works out the rows that would put it back. */
export function applyRows(data: Data, rows: Rows, now: number): { data: Data; written: Written; undo: Rows } {
  const next: Record<string, ReadonlyMap<string, Row>> = { ...data };
  const written: Record<string, Row[]> = {};
  const undo: Record<string, Draft<Row>[]> = {};
  for (const name of TABLES) {
    const drafts: readonly Draft<Row>[] = rows[name] ?? [];
    if (!drafts.length) continue;
    const table = new Map<string, Row>(data[name]);
    for (const draft of drafts) {
      const before = table.get(draft.id);
      // Always later than the row it replaces, even if the device's clock has gone back.
      const row: Row = { ...draft, updatedAt: Math.max(now, (before?.updatedAt ?? 0) + 1) };
      table.set(row.id, row);
      (written[name] ??= []).push(row);
      (undo[name] ??= []).push(before ?? { ...draft, deleted: true });
    }
    next[name] = table;
  }
  return { data: next as unknown as Data, written: written as Written, undo: undo as Rows };
}

/** Takes in rows saved elsewhere. The latest edit to each row wins. */
export function mergeRows(data: Data, rows: Written): Data {
  const next: Record<string, ReadonlyMap<string, Row>> = { ...data };
  for (const name of TABLES) {
    const incoming: readonly Row[] = rows[name] ?? [];
    if (!incoming.length) continue;
    const table = new Map<string, Row>(data[name]);
    for (const row of incoming) if (row.updatedAt > (table.get(row.id)?.updatedAt ?? -1)) table.set(row.id, row);
    next[name] = table;
  }
  return next as unknown as Data;
}

export const live = <T extends Row>(table: ReadonlyMap<string, T>): T[] => [...table.values()].filter((row) => !row.deleted);
