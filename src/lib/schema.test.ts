import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

/** Runs the real supabase/schema.sql in a real Postgres, with the parts of Supabase it leans on. */
const db = new PGlite();
const ME = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';
const schema = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8');

beforeAll(async () => {
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    insert into auth.users values ('${ME}'), ('${OTHER}');
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  await db.exec(schema);
  await db.exec(schema);
});

/** Runs something the way the app would, signed in as one account or not at all. */
const as = <T>(who: string | null, sql: string, values: unknown[] = []) =>
  db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [who ?? '']);
    await tx.exec(`set local role ${who ? 'authenticated' : 'anon'}`);
    return (await tx.query<T>(sql, values)).rows;
  });
const put = (who: string, id: string, at: number, title: string, owner = who) =>
  as(who, `insert into planner_rows (user_id, kind, id, updated_at, body) values ($1, 'tasks', $2, $3, $4)
    on conflict (user_id, kind, id) do update set updated_at = excluded.updated_at, body = excluded.body, deleted = excluded.deleted`, [owner, id, at, { title }]);
const titles = async (who: string) => (await as<{ title: string }>(who, `select body->>'title' as title from planner_rows order by id`)).map((row) => row.title);

describe('one account', () => {
  it('reads back what it saved', async () => {
    await put(ME, 'a', 10, 'Mine');
    expect(await titles(ME)).toEqual(['Mine']);
  });

  it('keeps the latest edit, whichever arrives last', async () => {
    await put(ME, 'b', 20, 'Newer');
    await put(ME, 'b', 15, 'Older, sent late');
    await put(ME, 'b', 20, 'Same moment');
    expect(await titles(ME)).toEqual(['Mine', 'Newer']);
    await put(ME, 'b', 21, 'Newest');
    expect(await titles(ME)).toEqual(['Mine', 'Newest']);
  });

  it('numbers changes upwards, and leaves the number alone when nothing changed', async () => {
    const seq = async (id: string) => Number((await as<{ seq: string }>(ME, 'select seq from planner_rows where id = $1', [id]))[0]!.seq);
    const before = await seq('a');
    expect(await seq('b')).toBeGreaterThan(before);
    await put(ME, 'a', 5, 'Older');
    expect(await seq('a')).toBe(before);
    await put(ME, 'a', 11, 'Mine');
    expect(await seq('a')).toBeGreaterThan(await seq('b'));
  });
});

describe('a second account', () => {
  it('cannot read my rows', async () => {
    await put(OTHER, 'z', 1, 'Theirs');
    expect(await titles(OTHER)).toEqual(['Theirs']);
    expect(await as(OTHER, `select * from planner_rows where user_id = $1`, [ME])).toEqual([]);
  });

  it('cannot change, move or add to my rows', async () => {
    await as(OTHER, `update planner_rows set updated_at = 999, body = '{"title":"Hacked"}' where user_id = $1`, [ME]);
    expect(await titles(ME)).toEqual(['Mine', 'Newest']);
    await expect(put(OTHER, 'a', 999, 'Hacked', ME)).rejects.toThrow(/row-level security/);
    await expect(put(OTHER, 'new', 999, 'Planted', ME)).rejects.toThrow(/row-level security/);
    await expect(as(OTHER, `update planner_rows set user_id = $1, updated_at = 999`, [ME])).rejects.toThrow(/row-level security/);
    await expect(as(OTHER, 'delete from planner_rows')).rejects.toThrow(/permission denied/);
  });
});

it('gives nothing to someone who is not signed in', async () => {
  await expect(as(null, 'select * from planner_rows')).rejects.toThrow(/permission denied/);
  await expect(as(null, `insert into planner_rows (user_id, kind, id, updated_at, body) values ($1, 'tasks', 'x', 1, '{}')`, [ME])).rejects.toThrow(/permission denied/);
});

it('has row-level security on every table', async () => {
  const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(`select relname, relrowsecurity from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace`);
  expect(rows).toEqual([{ relname: 'planner_rows', relrowsecurity: true }]);
});
