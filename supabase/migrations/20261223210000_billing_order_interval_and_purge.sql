-- HeyTribe billing reliability (0013), subscription interval for MRR, and permanent data purge (now + 30-day cron).

-- 1. Out-of-order billing event protection & plan interval (month/year) on subscriptions
alter table public.subscriptions add column if not exists billing_event_at timestamptz;
alter table public.subscriptions add column if not exists plan_interval text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'subscriptions_plan_interval_check'
  ) then
    alter table public.subscriptions
      add constraint subscriptions_plan_interval_check
      check (plan_interval is null or plan_interval in ('month', 'year'));
  end if;
end $$;

drop function if exists public.billing_sync(text, text, text, text, text, timestamptz);
create or replace function public.billing_sync(
  p_secret text,
  p_code text,
  p_status text,
  p_customer text,
  p_subscription text,
  p_period_end timestamptz,
  p_event_at timestamptz default null,
  p_interval text default null
)
returns boolean language plpgsql security definer set search_path = public, private as $$
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'billing_sync' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_status not in ('active','past_due','canceled') then raise exception 'bad status' using errcode = '22023'; end if;
  if p_interval is not null and p_interval not in ('month','year') then raise exception 'bad interval' using errcode = '22023'; end if;
  if not exists (select 1 from tribes where code = p_code and code <> 'SAMPLE') then return false; end if;
  insert into subscriptions(tribe_code, status, plan_interval) values (p_code, p_status, p_interval) on conflict (tribe_code) do nothing;
  update subscriptions set
    status = case when status = 'comped' then status else p_status end,
    stripe_customer_id = coalesce(p_customer, stripe_customer_id),
    stripe_subscription_id = coalesce(p_subscription, stripe_subscription_id),
    current_period_end = coalesce(p_period_end, current_period_end),
    plan_interval = coalesce(p_interval, plan_interval),
    billing_event_at = greatest(coalesce(p_event_at, now()), coalesce(billing_event_at, '-infinity')),
    updated_at = now()
  where tribe_code = p_code
    and (p_event_at is null or billing_event_at is null or p_event_at >= billing_event_at);
  return true;
end $$;
revoke all on function public.billing_sync(text, text, text, text, text, timestamptz, timestamptz, text) from public;
grant execute on function public.billing_sync(text, text, text, text, text, timestamptz, timestamptz, text) to anon, authenticated;

drop function if exists public.apple_sync(text, text, text, text, timestamptz);
create or replace function public.apple_sync(
  p_secret text,
  p_code text,
  p_otx text,
  p_status text,
  p_period_end timestamptz,
  p_event_at timestamptz default null,
  p_interval text default null
)
returns text language plpgsql security definer set search_path = public, private as $$
declare v_ref text := 'apple:' || p_otx;
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'billing_sync' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_status not in ('active','past_due','canceled') or coalesce(p_otx, '') !~ '^[0-9]{1,30}$' then raise exception 'bad input' using errcode = '22023'; end if;
  if p_interval is not null and p_interval not in ('month','year') then raise exception 'bad interval' using errcode = '22023'; end if;
  if p_code is null then
    update subscriptions set
      status = case when status = 'comped' then status else p_status end,
      current_period_end = coalesce(p_period_end, current_period_end),
      plan_interval = coalesce(p_interval, plan_interval),
      billing_event_at = greatest(coalesce(p_event_at, now()), coalesce(billing_event_at, '-infinity')),
      updated_at = now()
    where stripe_subscription_id = v_ref
      and (p_event_at is null or billing_event_at is null or p_event_at >= billing_event_at);
    return case when found then 'ok' else 'unknown' end;
  end if;
  if not exists (select 1 from tribes where code = p_code and code <> 'SAMPLE') then return 'no_family'; end if;
  if exists (select 1 from subscriptions where stripe_subscription_id = v_ref and tribe_code <> p_code and status in ('active','past_due')) then
    return 'in_use';
  end if;
  update subscriptions set stripe_subscription_id = null where stripe_subscription_id = v_ref and tribe_code <> p_code;
  insert into subscriptions(tribe_code, status, plan_interval) values (p_code, p_status, p_interval) on conflict (tribe_code) do nothing;
  update subscriptions set
    status = case when status = 'comped' then status else p_status end,
    stripe_subscription_id = v_ref,
    current_period_end = coalesce(p_period_end, current_period_end),
    plan_interval = coalesce(p_interval, plan_interval),
    billing_event_at = greatest(coalesce(p_event_at, now()), coalesce(billing_event_at, '-infinity')),
    updated_at = now()
  where tribe_code = p_code;
  return 'ok';
end $$;
revoke all on function public.apple_sync(text, text, text, text, timestamptz, timestamptz, text) from public;
grant execute on function public.apple_sync(text, text, text, text, timestamptz, timestamptz, text) to anon, authenticated;

drop function if exists public.google_sync(text, text, text, text, timestamptz);
create or replace function public.google_sync(
  p_secret text,
  p_code text,
  p_order text,
  p_status text,
  p_period_end timestamptz,
  p_event_at timestamptz default null,
  p_interval text default null
)
returns text language plpgsql security definer set search_path = public, private as $$
declare v_ref text := 'google:' || p_order;
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'billing_sync' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_status not in ('active','past_due','canceled') or coalesce(p_order, '') !~ '^GPA\.[0-9-]{10,40}$' then
    raise exception 'bad input' using errcode = '22023';
  end if;
  if p_interval is not null and p_interval not in ('month','year') then raise exception 'bad interval' using errcode = '22023'; end if;
  if p_code is null then
    update subscriptions set
      status = case when status = 'comped' then status else p_status end,
      current_period_end = coalesce(p_period_end, current_period_end),
      plan_interval = coalesce(p_interval, plan_interval),
      billing_event_at = greatest(coalesce(p_event_at, now()), coalesce(billing_event_at, '-infinity')),
      updated_at = now()
    where stripe_subscription_id = v_ref
      and (p_event_at is null or billing_event_at is null or p_event_at >= billing_event_at);
    return case when found then 'ok' else 'unknown' end;
  end if;
  if not exists (select 1 from tribes where code = p_code and code <> 'SAMPLE') then return 'no_family'; end if;
  if exists (select 1 from subscriptions where stripe_subscription_id = v_ref and tribe_code <> p_code and status in ('active','past_due')) then
    return 'in_use';
  end if;
  update subscriptions set stripe_subscription_id = null where stripe_subscription_id = v_ref and tribe_code <> p_code;
  insert into subscriptions(tribe_code, status, plan_interval) values (p_code, p_status, p_interval) on conflict (tribe_code) do nothing;
  update subscriptions set
    status = case when status = 'comped' then status else p_status end,
    stripe_subscription_id = v_ref,
    current_period_end = coalesce(p_period_end, current_period_end),
    plan_interval = coalesce(p_interval, plan_interval),
    billing_event_at = greatest(coalesce(p_event_at, now()), coalesce(billing_event_at, '-infinity')),
    updated_at = now()
  where tribe_code = p_code;
  return 'ok';
end $$;
revoke all on function public.google_sync(text, text, text, text, timestamptz, timestamptz, text) from public;
grant execute on function public.google_sync(text, text, text, text, timestamptz, timestamptz, text) to anon, authenticated;

-- 2. Orphaned Stripe subscriptions on deleted families (called by /api/reminders cron)
create or replace function public.billing_orphans(p_secret text)
returns table(tribe_code text, stripe_subscription_id text) language plpgsql stable security definer set search_path = public, private as $$
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'cron' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query select s.tribe_code, s.stripe_subscription_id from subscriptions s join tribes t on t.code = s.tribe_code
    where t.deleted_at is not null and s.status in ('active','past_due') and s.stripe_subscription_id like 'sub\_%';
end $$;
revoke all on function public.billing_orphans(text) from public;
grant execute on function public.billing_orphans(text) to anon;

-- 3. Website forms spam rate limit (5/hr per email, 300/hr overall)
create or replace function public.site_submissions_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from site_submissions where lower(email) = lower(new.email) and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from site_submissions where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'too many messages, try again later' using errcode = '54000';
  end if;
  return new;
end $$;
drop trigger if exists site_submissions_limit on public.site_submissions;
revoke all on function public.site_submissions_limit() from public, anon, authenticated;
create trigger site_submissions_limit before insert on public.site_submissions for each row execute function public.site_submissions_limit();

-- 4. Daily metrics: compute real MRR cents from plan_interval ($4.99/mo = 499c, $39.99/yr = 333c/mo)
create or replace function private.compute_daily_metrics(p_from date, p_to date)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.app_daily_metrics as m
    (date, mrr_cents, paying_customers, new_signups, active_users, trials_started, spend_cents, tickets_open, computed_at)
  select
    d::date,
    case when d::date = current_date
      then coalesce((
        select sum(case when s.plan_interval = 'year' then 333 else 499 end)::bigint
        from public.subscriptions s
        where s.status in ('active', 'past_due') and s.tribe_code <> 'SAMPLE'
      ), 0)
      else 0 end,
    case when d::date = current_date
      then (select count(*) from public.subscriptions where status in ('active', 'past_due') and tribe_code <> 'SAMPLE')
      else greatest(0, (select count(*) from public.product_events e where e.name = 'subscribed' and e.created_at::date <= d::date)
                     - (select count(*) from public.product_events e where e.name = 'canceled' and e.created_at::date <= d::date))::int end,
    (select count(*) from public.product_events e where e.name = 'signup' and e.created_at::date = d::date),
    (select count(distinct e.user_id) from public.product_events e where e.name = 'key_action' and e.created_at::date = d::date),
    (select count(*) from public.product_events e where e.name = 'trial_started' and e.created_at::date = d::date),
    coalesce((select sum(x.spend_cents) from public.marketing_spend_daily x where x.date = d::date), 0),
    (select count(*) from public.tickets t where t.created_at::date <= d::date and (t.status = 'open' or (t.status <> 'open' and t.updated_at::date > d::date))),
    now()
  from generate_series(p_from, p_to, interval '1 day') d
  on conflict (date) do update set
    mrr_cents = case when excluded.date = current_date then excluded.mrr_cents else m.mrr_cents end,
    paying_customers = excluded.paying_customers,
    new_signups = excluded.new_signups,
    active_users = excluded.active_users,
    trials_started = excluded.trials_started,
    spend_cents = excluded.spend_cents,
    tickets_open = excluded.tickets_open,
    computed_at = excluded.computed_at;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- 5. Permanent data purge (admin "erase now" + daily 30-day automatic purge)
create or replace function private.purge_deletion_request(p_id bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_req record;
  v_code text;
  v_tribes_purged integer := 0;
  v_user_deleted boolean := false;
  v_rows integer := 0;
begin
  select id, user_id, email, tribes, kind
  into v_req
  from public.deletion_requests
  where id = p_id and done_at is null
  for update;

  if not found then
    return jsonb_build_object('purged', false, 'reason', 'not_found_or_done');
  end if;

  foreach v_code in array coalesce(v_req.tribes, '{}'::text[]) loop
    if v_code is not null and v_code <> 'SAMPLE' then
      delete from public.tribes
      where code = v_code
        and (deleted_at is not null or v_req.kind = 'family');
      get diagnostics v_rows = row_count;
      v_tribes_purged := v_tribes_purged + v_rows;
    end if;
  end loop;

  if v_req.kind = 'account' and v_req.user_id is not null then
    delete from public.tribes
    where created_by = v_req.user_id
      and deleted_at is not null
      and code <> 'SAMPLE';
    get diagnostics v_rows = row_count;
    v_tribes_purged := v_tribes_purged + v_rows;

    if not exists (
      select 1 from public.admin_emails ae
      where ae.user_id = v_req.user_id
         or lower(ae.email) = lower(coalesce(v_req.email, ''))
    ) then
      delete from auth.users where id = v_req.user_id;
      get diagnostics v_rows = row_count;
      v_user_deleted := v_rows > 0;
    end if;
  end if;

  update public.deletion_requests
  set done_at = now(), email = null, user_id = null
  where id = v_req.id;

  return jsonb_build_object(
    'purged', true,
    'id', v_req.id,
    'kind', v_req.kind,
    'tribes_purged', v_tribes_purged,
    'user_deleted', v_user_deleted
  );
end;
$$;

create or replace function public.admin_deletion_requests()
returns table(
  id bigint,
  email text,
  tribes text[],
  kind text,
  requested_at timestamptz,
  done_at timestamptz,
  purge_after timestamptz
) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.admin_require_role(array['owner', 'admin']);
  return query
  select
    d.id,
    d.email,
    d.tribes,
    d.kind,
    d.requested_at,
    d.done_at,
    d.requested_at + interval '30 days' as purge_after
  from public.deletion_requests d
  order by d.done_at nulls first, d.requested_at desc
  limit 100;
end;
$$;
revoke all on function public.admin_deletion_requests() from public, anon;
grant execute on function public.admin_deletion_requests() to authenticated;

create or replace function public.admin_purge_deletion(p_id bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_res jsonb;
begin
  perform private.admin_require_role(array['owner', 'admin']);
  v_res := private.purge_deletion_request(p_id);
  if coalesce((v_res ->> 'purged')::boolean, false) then
    insert into public.admin_audit_log (admin_id, admin_email, action, target_type, target_id, after)
    values (
      auth.uid(),
      (select email from auth.users where id = auth.uid()),
      'deletion.purge_now',
      'deletion_request',
      p_id::text,
      v_res
    );
  end if;
  return v_res;
end;
$$;
revoke all on function public.admin_purge_deletion(bigint) from public, anon;
grant execute on function public.admin_purge_deletion(bigint) to authenticated;

create or replace function public.cron_purge_expired_deletions(p_secret text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_req record;
  v_count integer := 0;
  v_orphan_tribes integer := 0;
  v_res jsonb;
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'cron' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  for v_req in
    select id
    from public.deletion_requests
    where done_at is null
      and requested_at <= now() - interval '30 days'
    order by requested_at
    limit 100
  loop
    v_res := private.purge_deletion_request(v_req.id);
    if coalesce((v_res ->> 'purged')::boolean, false) then
      v_count := v_count + 1;
    end if;
  end loop;

  delete from public.tribes
  where deleted_at is not null
    and deleted_at <= now() - interval '30 days'
    and code <> 'SAMPLE';
  get diagnostics v_orphan_tribes = row_count;

  return v_count + v_orphan_tribes;
end;
$$;
revoke all on function public.cron_purge_expired_deletions(text) from public;
grant execute on function public.cron_purge_expired_deletions(text) to anon;
