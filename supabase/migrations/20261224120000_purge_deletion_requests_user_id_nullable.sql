-- Fix the daily 30-day deletion purge (added in 20261223210000_billing_order_interval_and_purge).
-- private.purge_deletion_request() finishes by scrubbing the request row: done_at = now(), email = null,
-- user_id = null, so a finished request keeps its audit trail (id, kind, tribes, requested_at, done_at)
-- without keeping the person's identity. deletion_requests.user_id was still NOT NULL, so every purge
-- failed with "null value in column "user_id" of relation "deletion_requests" violates not-null constraint".
-- Allow user_id to be empty, but only on requests that are finished (done_at set), so an open request
-- always still names the person who asked.

alter table public.deletion_requests alter column user_id drop not null;

alter table public.deletion_requests drop constraint if exists deletion_requests_user_id_open;
alter table public.deletion_requests
  add constraint deletion_requests_user_id_open check (user_id is not null or done_at is not null);
