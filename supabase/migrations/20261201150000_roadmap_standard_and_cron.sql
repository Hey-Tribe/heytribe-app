-- 1. Roadmap in the Squared Away Labs standard format:
--    lane (now, next, later, done, declined), priority (critical, high, normal, low), title, detail, area,
--    target_on, blocked_reason, declined_reason, done_at.
--    Old values: in_progress -> now, planned -> next, idea -> later, shipped -> done; 1/2/3 -> high/normal/low.
--    The old milestone label (target) becomes the first line of detail ("Milestone: ..."), since target_on is a date.
--    The old columns are copied to private.roadmap_items_legacy first, so nothing is lost.
create table if not exists private.roadmap_items_legacy as
  select id, status, priority, details, target, public, sort, now() as copied_at from public.roadmap_items;

alter table public.roadmap_items
  add column if not exists lane text,
  add column if not exists detail text,
  add column if not exists target_on date,
  add column if not exists blocked_reason text,
  add column if not exists declined_reason text,
  add column if not exists done_at timestamptz;

update public.roadmap_items set
  lane = case status when 'in_progress' then 'now' when 'planned' then 'next' when 'shipped' then 'done' else 'later' end,
  detail = nullif(concat_ws(E'\n\n', case when target is not null then 'Milestone: ' || target end, details), ''),
  done_at = case when status = 'shipped' then updated_at end;

alter table public.roadmap_items drop constraint if exists roadmap_items_priority_check;
alter table public.roadmap_items alter column priority drop default;
alter table public.roadmap_items alter column priority type text
  using case priority when 1 then 'high' when 3 then 'low' else 'normal' end;
alter table public.roadmap_items alter column priority set default 'normal';
alter table public.roadmap_items alter column lane set default 'later';
alter table public.roadmap_items alter column lane set not null;
alter table public.roadmap_items add constraint roadmap_items_lane_check check (lane in ('now', 'next', 'later', 'done', 'declined'));
alter table public.roadmap_items add constraint roadmap_items_priority_check check (priority in ('critical', 'high', 'normal', 'low'));
alter table public.roadmap_items add constraint roadmap_items_detail_check check (char_length(detail) <= 4200);

drop policy if exists roadmap_public_read on public.roadmap_items;
create policy roadmap_admin_read on public.roadmap_items for select using (public.is_admin());
alter table public.roadmap_items drop column status, drop column details, drop column target, drop column public, drop column sort;
create index if not exists roadmap_items_lane_idx on public.roadmap_items (lane, priority);

-- 2. Daily metrics move from pg_cron to Vercel Cron (/api/cron/daily-metrics), which calls this with the cron secret.
create or replace function public.cron_daily_metrics(p_secret text, p_days integer default 3)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'cron' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return private.compute_daily_metrics(current_date - least(greatest(coalesce(p_days, 3), 0), 31), current_date);
end;
$$;
revoke all on function public.cron_daily_metrics(text, integer) from public;
grant execute on function public.cron_daily_metrics(text, integer) to anon, authenticated;
