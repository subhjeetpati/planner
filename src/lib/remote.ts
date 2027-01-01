import { isRow } from './backup';
import type { Written } from './data';
import { TABLES, type Row, type TableName } from './types';

/** How a row is kept in the account. See supabase/schema.sql. */
export interface RemoteRow {
  kind: string;
  id: string;
  updated_at: number;
  deleted: boolean;
  body: Record<string, unknown>;
  seq?: number;
}

export function toRemote(kind: TableName, { id, updatedAt, deleted = false, ...body }: Row): RemoteRow {
  return { kind, id, updated_at: updatedAt, deleted, body };
}

/** Leaves out anything this version of the app doesn't understand, so that it can't break a screen. */
export function fromRemote(rows: readonly RemoteRow[]): Written {
  const found: { [T in TableName]?: Row[] } = {};
  for (const { kind, id, updated_at, deleted, body } of rows) {
    const table = TABLES.find((name) => name === kind);
    const row = { ...body, id, updatedAt: Number(updated_at), ...(deleted && { deleted }) };
    if (table && isRow(table, row)) (found[table] ??= []).push(row);
  }
  return found as Written;
}

/**
 * What was typed or pasted from the sign-in email: its code, or its link. New free Supabase projects
 * send a link until they have an email sender of their own, and tapping it would open a browser
 * instead of the installed app.
 */
export function readCode(text: string): { token: string } | { token_hash: string; type: string } | null {
  let link = text;
  try {
    link = decodeURIComponent(text);
  } catch {
    // Not an address with odd characters in it, so it is read as it stands.
  }
  const hash = /[?&]token(?:_hash)?=([\w-]+)/.exec(link)?.[1];
  if (hash) return { token_hash: hash, type: /[?&]type=(\w+)/.exec(link)?.[1] ?? 'email' };
  const digits = text.replace(/\s/g, '');
  return /^\d{6,10}$/.test(digits) ? { token: digits } : null;
}
