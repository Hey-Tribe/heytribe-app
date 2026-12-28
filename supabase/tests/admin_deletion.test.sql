-- Deletion cancel restores only the memberships removed with that request.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(18);

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'authenticated', 'authenticated', 'owner-test@example.com', now()),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'authenticated', 'authenticated', 'pat@example.com', now()),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'authenticated', 'authenticated', 'sam@example.com', now()),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'authenticated', 'authenticated', 'lee@example.com', now());
insert into public.admin_emails (email, role, user_id) values ('owner-test@example.com', 'owner', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');

insert into public.tribes (code, name, created_by) values
  ('KEEP1', 'Keep Family', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  ('CLOSE1', 'Close Family', 'cccccccc-cccc-cccc-cccc-cccccccccccc');
insert into public.memberships (tribe_code, user_id, role, status, joined_at, removed_at) values
  ('KEEP1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'parent', 'active', now(), null),
  ('KEEP1', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'parent', 'pending', now() - interval '2 days', now() - interval '2 days'),
  ('CLOSE1', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'parent', 'active', now(), null),
  ('CLOSE1', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'parent', 'active', now(), null);
insert into public.push_subscriptions (user_id, tribe_code, endpoint, p256dh, auth, dead) values
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'KEEP1', 'https://push.example/live', 'p', 'a', false),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'KEEP1', 'https://push.example/dead', 'p', 'a', true),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'CLOSE1', 'https://push.example/close-live', 'p', 'a', false),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'CLOSE1', 'https://push.example/close-dead', 'p', 'a', true);

create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
  execute 'set local role authenticated';
end $$;

select pg_temp.as_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select lives_ok($$ select request_account_deletion() $$, 'Pat asks to delete the account');
reset role;
select is((select status from memberships where tribe_code = 'KEEP1' and user_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd'), 'pending', 'an earlier removal stays pending');
select ok((select dead from push_subscriptions where endpoint = 'https://push.example/dead'), 'a device that was already dead stays dead');

select pg_temp.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select lives_ok($$ select admin_cancel_deletion((select id from deletion_requests where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'changed their mind') $$, 'owner keeps Pat');
reset role;
select is((select status from memberships where tribe_code = 'KEEP1' and user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'active', 'Pat is back in the family');
select is((select status from memberships where tribe_code = 'KEEP1' and user_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd'), 'pending', 'Lee stays removed from before the request');
select ok(not (select dead from push_subscriptions where endpoint = 'https://push.example/live'), 'the live device comes back');
select ok((select dead from push_subscriptions where endpoint = 'https://push.example/dead'), 'the already dead device stays dead');

select pg_temp.as_user('cccccccc-cccc-cccc-cccc-cccccccccccc');
select lives_ok($$ select close_tribe('CLOSE1') $$, 'Sam closes the family');
reset role;
select pg_temp.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select lives_ok($$ select admin_cancel_deletion((select id from deletion_requests where kind = 'family' and 'CLOSE1' = any (tribes)), 'keep the family') $$, 'owner keeps the closed family');
reset role;
select is((select count(*)::int from memberships where tribe_code = 'CLOSE1' and status = 'active' and removed_at is null), 2, 'every member removed with the close is restored');
select ok(not (select dead from push_subscriptions where endpoint = 'https://push.example/close-live'), 'the family live device comes back');
select ok((select dead from push_subscriptions where endpoint = 'https://push.example/close-dead'), 'the family dead device stays dead');

select pg_temp.as_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select lives_ok($$ select request_account_deletion() $$, 'Pat asks again');
reset role;
select pg_temp.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select lives_ok($$ select admin_cancel_deletion((select id from deletion_requests where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' and canceled_at is null order by id desc limit 1), 'keep again') $$, 'owner keeps Pat again');
reset role;
select pg_temp.as_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select is(my_deletion_pending(), false, 'a kept request is not pending');
reset role;
select pg_temp.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select is((admin_purge_deletion((select id from deletion_requests where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' and canceled_at is not null order by id desc limit 1)) ->> 'purged')::boolean, false, 'erase now does not purge a kept request');
reset role;
insert into private.app_secrets(name, value) values ('cron', 'test-cron-secret') on conflict (name) do update set value = excluded.value;
set local role service_role;
select is((select count(*)::int from apple_revoke_pending('test-cron-secret') where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Apple revoke skips a kept request');
reset role;

select * from finish();
rollback;
