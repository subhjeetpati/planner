-- The planner's one table. In Supabase: SQL Editor, paste all of this, Run. Running it again is safe.
--
-- Every task, tick, habit, note and so on is a row of its own, and only the account that owns a row
-- can read or change it. Nothing is ever deleted here: a deleted item is a row marked as deleted,
-- so that other devices hear about it.

create table if not exists public.planner_rows (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (length(kind) between 1 and 40),
  id text not null check (length(id) between 1 and 200),
  -- When the device saved it, in milliseconds. The latest one wins.
  updated_at bigint not null,
  deleted boolean not null default false,
  body jsonb not null,
  -- Goes up with every change, so a device can ask for everything since its last visit.
  seq bigint not null default 0,
  primary key (user_id, kind, id)
);
create index if not exists planner_rows_changes on public.planner_rows (user_id, seq);
create sequence if not exists public.planner_seq;

create or replace function public.planner_stamp() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  -- One save at a time for each account. Without this, two devices saving together could
  -- finish out of order, and a device reading in between would miss a change for good.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 0));
  -- An older edit arriving late changes nothing.
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null;
  end if;
  new.seq := pg_catalog.nextval('public.planner_seq');
  return new;
end;
$$;

drop trigger if exists planner_stamp on public.planner_rows;
create trigger planner_stamp before insert or update on public.planner_rows
  for each row execute function public.planner_stamp();

-- Only my account can read or change my rows.
alter table public.planner_rows enable row level security;

drop policy if exists "Read my rows" on public.planner_rows;
create policy "Read my rows" on public.planner_rows for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Add my rows" on public.planner_rows;
create policy "Add my rows" on public.planner_rows for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Change my rows" on public.planner_rows;
create policy "Change my rows" on public.planner_rows for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- New Supabase projects give no access until it is asked for. Visitors who aren't signed in get none.
revoke all on public.planner_rows from public, anon, authenticated;
revoke all on sequence public.planner_seq from public, anon, authenticated;
revoke all on function public.planner_stamp() from public, anon, authenticated;
grant select, insert, update on public.planner_rows to authenticated;
grant usage on sequence public.planner_seq to authenticated;
