-- SAL Hub shared admin contract (announcements, alerts view, summary RPC)
create table if not exists public.sal_hub_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  level text not null default 'info',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sal_hub_announcements enable row level security;
revoke all on table public.sal_hub_announcements from public, anon, authenticated;
grant select, insert, update, delete on table public.sal_hub_announcements to service_role;

create or replace view public.sal_admin_alerts as
select
  'ticket:' || t.id::text as id,
  'support'::text as kind,
  case
    when lower(coalesce(t.priority, '')) in ('urgent', 'high') then 'critical'
    when lower(coalesce(t.priority, '')) = 'medium' then 'warn'
    else 'info'
  end as severity,
  coalesce(nullif(t.subject, ''), 'Support ticket #' || coalesce(t.number::text, '')) as title,
  left(coalesce(t.category, '') || case when t.email is not null then ' — ' || t.email else '' end, 300) as detail,
  coalesce(nullif(t.status, ''), 'open') as status,
  '/admin'::text as path,
  t.created_at
from public.tickets t
where lower(coalesce(t.status, 'open')) not in ('resolved', 'closed', 'archived', 'spam')
union all
select
  'submission:' || s.id::text as id,
  'support'::text as kind,
  'info'::text as severity,
  coalesce(nullif(s.topic, ''), nullif(s.kind, ''), 'Site submission') as title,
  left(coalesce(s.message, ''), 300) as detail,
  coalesce(nullif(s.status, ''), 'new') as status,
  '/admin'::text as path,
  s.created_at
from public.site_submissions s
where lower(coalesce(s.status, 'new')) not in ('resolved', 'closed', 'archived', 'spam')
union all
select
  'error:' || e.id::text as id,
  'error'::text as kind,
  'warn'::text as severity,
  coalesce(nullif(e.area, ''), 'Client error') as title,
  left(coalesce(e.message, ''), 300) as detail,
  'open'::text as status,
  '/admin'::text as path,
  e.at as created_at
from public.client_errors e
where e.at >= now() - interval '7 days'
union all
select
  'billing:' || sub.tribe_code as id,
  'billing'::text as kind,
  'warn'::text as severity,
  'Subscription ' || coalesce(sub.status, 'issue') as title,
  'Tribe ' || sub.tribe_code || ' (' || coalesce(sub.plan, 'unknown') || ')' as detail,
  coalesce(sub.status, 'past_due') as status,
  '/admin'::text as path,
  coalesce(sub.updated_at, now()) as created_at
from public.subscriptions sub
where lower(coalesce(sub.status, '')) in ('past_due', 'unpaid');

revoke all on public.sal_admin_alerts from public, anon, authenticated;
grant select on public.sal_admin_alerts to service_role;

create or replace function public.sal_admin_summary()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_open_support int := 0;
  v_recent_errors int := 0;
  v_active_users_7d int := 0;
  v_paying_customers int := 0;
  v_mrr_cents int := null;
begin
  select
    (select count(*)::int from public.tickets where lower(coalesce(status, 'open')) not in ('resolved', 'closed', 'archived', 'spam'))
    + (select count(*)::int from public.site_submissions where lower(coalesce(status, 'new')) not in ('resolved', 'closed', 'archived', 'spam'))
  into v_open_support;

  select count(*)::int into v_recent_errors
  from public.client_errors
  where at >= now() - interval '7 days';

  select count(*)::int into v_active_users_7d
  from auth.users u
  where u.last_sign_in_at >= now() - interval '7 days'
    and (
      u.email is null
      or (
        u.email not ilike 'sal-qa-%'
        and u.email not ilike 'tib-e2e-%'
        and u.email not ilike '%@mailinator.com'
        and u.email not ilike '%@example.com'
      )
    );

  select count(*)::int into v_paying_customers
  from public.subscriptions
  where lower(coalesce(status, '')) = 'active'
    and lower(coalesce(plan, 'free')) not in ('free', '');

  return jsonb_build_object(
    'open_support', v_open_support,
    'recent_errors', v_recent_errors,
    'active_users_7d', v_active_users_7d,
    'paying_customers', v_paying_customers,
    'mrr_cents', v_mrr_cents,
    'updated_at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  );
end;
$$;

revoke all on function public.sal_admin_summary() from public, anon, authenticated;
grant execute on function public.sal_admin_summary() to service_role;
