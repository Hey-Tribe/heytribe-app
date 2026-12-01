-- Per-table row level security, checked for every family table (any public table with a tribe_code column,
-- plus tribes itself), so a new table is covered the day it is added:
--   * a member sees every row of their own family (or the table is closed to signed-in people),
--   * a person in another family sees none of them,
--   * a signed-out visitor sees none of them.
-- Run with: supabase test db (CI runs it against a fresh local Supabase on every push).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select * from no_plan();

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'own@example.com', now()),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'other@example.com', now());

create temp table t_fam (who text primary key, code text);
grant all on t_fam to anon, authenticated;

create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  execute 'set local role anon';
end $$;

-- Each person starts a family through the app's own function and adds a list to it.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into t_fam select 'own', (create_tribe('Own family', 'Own'))->>'code';
insert into docs(tribe_code, col, id, data) select code, 'lists', 'groceries', '{"title":"Groceries"}' from t_fam where who = 'own';
reset role;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000002');
insert into t_fam select 'other', (create_tribe('Other family', 'Other'))->>'code';
reset role;

-- The family tables, and how many rows each holds for the first family (counted with full rights).
create temp table t_tables as
  select c.relname::text as tbl, case when c.relname = 'tribes' then 'code' else 'tribe_code' end as col
  from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and (c.relname = 'tribes' or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tribe_code' and not a.attisdropped));
alter table t_tables add column own_rows int;
do $$ declare r record; n int; begin
  for r in select * from t_tables loop
    execute format('select count(*)::int from public.%I where %I = (select code from t_fam where who = ''own'')', r.tbl, r.col) into n;
    update t_tables set own_rows = n where tbl = r.tbl;
  end loop;
end $$;
grant select on t_tables to anon, authenticated;

select ok((select count(*) from t_tables) >= 5, 'found the family tables');
select ok((select own_rows from t_tables where tbl = 'docs') > 0 and (select own_rows from t_tables where tbl = 'tribes') = 1
  and (select own_rows from t_tables where tbl = 'memberships') > 0, 'the first family has rows to protect');

-- Every family table has row level security switched on.
select is(
  (select coalesce(array_agg(t.tbl order by t.tbl), '{}') from t_tables t join pg_class c on c.relname = t.tbl and c.relnamespace = 'public'::regnamespace where not c.relrowsecurity),
  '{}'::text[], 'every family table has row level security on');

-- Counts one table as whoever is signed in now. A table closed to this role counts as -1.
create or replace function pg_temp.visible(tbl text, col text) returns int language plpgsql as $$
declare n int;
begin
  if not has_table_privilege(current_user, 'public.' || quote_ident(tbl), 'select') then return -1; end if;
  execute format('select count(*)::int from public.%I where %I = (select code from t_fam where who = ''own'')', tbl, col) into n;
  return n;
end $$;

-- 1. A member sees all of their own family's rows (or the table is server-only).
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
create temp table t_own as select tbl, own_rows, pg_temp.visible(tbl, col) as seen from t_tables;
reset role;
select ok(seen = -1 or seen = own_rows, format('%s: a member sees their own family''s rows (%s of %s)', tbl, seen, own_rows))
  from t_own order by tbl;

-- 2. Someone in another family sees none of them.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000002');
create temp table t_other as select tbl, pg_temp.visible(tbl, col) as seen from t_tables;
reset role;
select ok(seen <= 0, format('%s: another family sees nothing (%s rows)', tbl, seen)) from t_other order by tbl;

-- 3. A signed-out visitor sees none of them.
select pg_temp.as_anon();
create temp table t_anon as select tbl, pg_temp.visible(tbl, col) as seen from t_tables;
reset role;
select ok(seen <= 0, format('%s: a signed-out visitor sees nothing (%s rows)', tbl, seen)) from t_anon order by tbl;

-- 4. Nobody outside the family can write to it.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok(format($q$ insert into docs(tribe_code, col, id, data) values (%L, 'lists', 'x', '{}') $q$, (select code from t_fam where who = 'own')),
  '42501', null, 'another family cannot add to a family');
select is((select count(*)::int from (select 1 from docs where tribe_code = (select code from t_fam where who = 'own')) d), 0, 'and cannot read it back');
reset role;
select pg_temp.as_anon();
select throws_ok(format($q$ insert into docs(tribe_code, col, id, data) values (%L, 'lists', 'y', '{}') $q$, (select code from t_fam where who = 'own')),
  '42501', null, 'a signed-out visitor cannot add to a family');
reset role;

-- 5. The roadmap is admin-only now (no public items).
insert into roadmap_items(title, lane) values ('Test item', 'next');
select pg_temp.as_anon();
select is((select count(*)::int from roadmap_items), 0, 'a signed-out visitor cannot read the roadmap');
reset role;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from roadmap_items), 0, 'a normal user cannot read the roadmap');
reset role;

select * from finish();
rollback;
