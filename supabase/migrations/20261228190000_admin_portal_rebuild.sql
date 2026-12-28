-- Admin portal rebuild: job runs, notes, deletion cancel, and the extra admin reads
-- the operator console needs. Existing admin functions stay as they are.

alter table public.deletion_requests
  add column if not exists canceled_at timestamptz,
  add column if not exists cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 500);

create table if not exists public.admin_job_runs (
  job text primary key,
  last_started_at timestamptz,
  last_finished_at timestamptz,
  last_ok boolean,
  last_error text,
  last_detail jsonb not null default '{}'::jsonb
);
alter table public.admin_job_runs enable row level security;
revoke all on public.admin_job_runs from public, anon, authenticated;
grant select, insert, update on public.admin_job_runs to service_role;

create table if not exists public.admin_notes (
  id bigint generated always as identity primary key,
  target_type text not null check (target_type in ('person', 'family', 'ticket')),
  target_id text not null,
  body text not null check (char_length(body) between 1 and 4000),
  admin_email text,
  created_at timestamptz not null default now()
);
create index if not exists admin_notes_target_idx on public.admin_notes (target_type, target_id, created_at desc);
alter table public.admin_notes enable row level security;
revoke all on public.admin_notes from public, anon, authenticated;
grant select, insert on public.admin_notes to service_role;

create or replace function public.cron_record_job(
  p_secret text,
  p_job text,
  p_ok boolean,
  p_error text default null,
  p_detail jsonb default '{}'::jsonb
) returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'cron' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.admin_job_runs (job, last_started_at, last_finished_at, last_ok, last_error, last_detail)
  values (left(p_job, 80), now(), now(), coalesce(p_ok, false), left(p_error, 500), coalesce(p_detail, '{}'::jsonb))
  on conflict (job) do update set
    last_started_at = excluded.last_started_at,
    last_finished_at = excluded.last_finished_at,
    last_ok = excluded.last_ok,
    last_error = excluded.last_error,
    last_detail = excluded.last_detail;
end;
$$;
revoke all on function public.cron_record_job(text, text, boolean, text, jsonb) from public, anon, authenticated;
grant execute on function public.cron_record_job(text, text, boolean, text, jsonb) to service_role;

-- Skip canceled deletion requests in the 30-day purge.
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
      and canceled_at is null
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

create or replace function public.admin_search(p_q text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare q text := trim(coalesce(p_q, ''));
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'marketing', 'readonly']);
  if char_length(q) < 2 then
    return jsonb_build_object('people', '[]'::jsonb, 'families', '[]'::jsonb, 'tickets', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email, 'kind', 'person') order by u.created_at desc)
      from (
        select id, email::text as email, created_at from auth.users
        where email ilike '%' || q || '%' or id::text = q
        order by created_at desc limit 8
      ) u
    ), '[]'::jsonb),
    'families', coalesce((
      select jsonb_agg(jsonb_build_object('code', t.code, 'name', t.name, 'kind', 'family') order by t.created_at desc)
      from (
        select code, name, created_at from public.tribes
        where code <> 'SAMPLE' and (name ilike '%' || q || '%' or code ilike '%' || q || '%')
        order by created_at desc limit 8
      ) t
    ), '[]'::jsonb),
    'tickets', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'number', t.number, 'subject', t.subject, 'email', t.email, 'kind', 'ticket') order by t.updated_at desc)
      from (
        select id, number, subject, email, updated_at from public.tickets
        where subject ilike '%' || q || '%' or email ilike '%' || q || '%' or number::text = q
        order by updated_at desc limit 8
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_user_detail(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare u auth.users%rowtype;
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'readonly']);
  select * into u from auth.users where id = p_id;
  if not found then raise exception 'That login was not found.'; end if;
  return jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'created_at', u.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'confirmed', u.email_confirmed_at is not null,
    'banned_until', u.banned_until,
    'blocked', u.banned_until is not null and u.banned_until > now(),
    'families', coalesce((
      select jsonb_agg(jsonb_build_object(
        'code', t.code, 'name', t.name, 'role', m.role, 'status', m.status, 'joined', m.joined_at
      ) order by m.joined_at)
      from public.memberships m join public.tribes t on t.code = m.tribe_code
      where m.user_id = u.id
    ), '[]'::jsonb),
    'tickets', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'number', t.number, 'subject', t.subject, 'status', t.status) order by t.updated_at desc)
      from public.tickets t where t.user_id = u.id or lower(t.email) = lower(u.email)
    ), '[]'::jsonb),
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'admin_email', n.admin_email, 'created_at', n.created_at) order by n.created_at desc)
      from public.admin_notes n where n.target_type = 'person' and n.target_id = u.id::text
    ), '[]'::jsonb),
    'deletion', (
      select jsonb_build_object('id', d.id, 'kind', d.kind, 'requested_at', d.requested_at, 'done_at', d.done_at, 'canceled_at', d.canceled_at)
      from public.deletion_requests d
      where d.user_id = u.id
      order by d.requested_at desc limit 1
    )
  );
end;
$$;

create or replace function public.admin_email_log(p_q text default '', p_limit integer default 50, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  q text := trim(coalesce(p_q, ''));
  lim integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  off integer := greatest(coalesce(p_offset, 0), 0);
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'marketing', 'readonly']);
  return jsonb_build_object(
    'total', (select count(*) from public.email_log l where q = '' or l.key ilike '%' || q || '%'),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('key', x.key, 'sent_at', x.sent_at, 'kind', split_part(x.key, ':', 1)) order by x.sent_at desc)
      from (
        select key, sent_at from public.email_log
        where q = '' or key ilike '%' || q || '%'
        order by sent_at desc limit lim offset off
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_push_log(p_q text default '', p_limit integer default 50, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  q text := trim(coalesce(p_q, ''));
  lim integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  off integer := greatest(coalesce(p_offset, 0), 0);
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'marketing', 'readonly']);
  return jsonb_build_object(
    'total', (select count(*) from public.push_log l where q = '' or l.key ilike '%' || q || '%'),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('key', x.key, 'sent_at', x.sent_at) order by x.sent_at desc)
      from (
        select key, sent_at from public.push_log
        where q = '' or key ilike '%' || q || '%'
        order by sent_at desc limit lim offset off
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_jobs()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'marketing', 'readonly']);
  return jsonb_build_object(
    'runs', coalesce((select jsonb_agg(to_jsonb(r) order by r.job) from public.admin_job_runs r), '[]'::jsonb),
    'email_last', (select max(sent_at) from public.email_log),
    'push_last', (select max(sent_at) from public.push_log),
    'metrics_last', (select max(computed_at) from public.app_daily_metrics),
    'metrics_day', (select max(date) from public.app_daily_metrics),
    'push_devices', (select count(*) from public.push_subscriptions where dead = false),
    'sitter_links', (select count(*) from public.sitter_links where expires_at > now()),
    'calendar_feeds', (select count(*) from public.calendar_feeds)
  );
end;
$$;

create or replace function public.admin_audit_list(
  p_q text default '',
  p_action text default '',
  p_limit integer default 50,
  p_offset integer default 0
) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  q text := trim(coalesce(p_q, ''));
  act text := trim(coalesce(p_action, ''));
  lim integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  off integer := greatest(coalesce(p_offset, 0), 0);
begin
  perform private.admin_require_role(array['owner', 'admin']);
  return jsonb_build_object(
    'total', (
      select count(*) from public.admin_audit_log a
      where (q = '' or a.admin_email ilike '%' || q || '%' or a.action ilike '%' || q || '%' or coalesce(a.target_id, '') ilike '%' || q || '%')
        and (act = '' or a.action = act)
    ),
    'actions', coalesce((select jsonb_agg(distinct a.action order by a.action) from public.admin_audit_log a), '[]'::jsonb),
    'rows', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.at desc)
      from (
        select at, admin_email, action, target_type, target_id, before, after, reason
        from public.admin_audit_log a
        where (q = '' or a.admin_email ilike '%' || q || '%' or a.action ilike '%' || q || '%' or coalesce(a.target_id, '') ilike '%' || q || '%')
          and (act = '' or a.action = act)
        order by at desc limit lim offset off
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_ops()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'readonly']);
  return jsonb_build_object(
    'sitter_links', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tribe_code', s.tribe_code,
        'name', t.name,
        'created_at', s.created_at,
        'expires_at', s.expires_at,
        'active', s.expires_at > now()
      ) order by s.created_at desc)
      from public.sitter_links s join public.tribes t on t.code = s.tribe_code
      where s.tribe_code <> 'SAMPLE'
    ), '[]'::jsonb),
    'calendar_feeds', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tribe_code', c.tribe_code,
        'name', t.name,
        'created_at', c.created_at
      ) order by c.created_at desc)
      from public.calendar_feeds c join public.tribes t on t.code = c.tribe_code
      where c.tribe_code <> 'SAMPLE'
    ), '[]'::jsonb),
    'closed_families', coalesce((
      select jsonb_agg(jsonb_build_object('code', t.code, 'name', t.name, 'deleted_at', t.deleted_at) order by t.deleted_at desc)
      from public.tribes t
      where t.deleted_at is not null and t.code <> 'SAMPLE'
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_billing_rows()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'readonly']);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'code', t.code,
      'name', t.name,
      'owner_email', (select u.email::text from auth.users u where u.id = t.created_by),
      'status', s.status,
      'plan', s.plan,
      'plan_interval', s.plan_interval,
      'trial_ends_at', s.trial_ends_at,
      'current_period_end', s.current_period_end,
      'stripe_customer_id', s.stripe_customer_id,
      'stripe_subscription_id', s.stripe_subscription_id,
      'source', s.source,
      'note', s.note,
      'updated_at', s.updated_at
    ) order by t.created_at desc)
    from public.tribes t
    left join public.subscriptions s on s.tribe_code = t.code
    where t.code <> 'SAMPLE'
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_note_save(p_target_type text, p_target_id text, p_body text)
returns bigint language plpgsql security definer set search_path to '' as $$
declare v_id bigint; v_email text;
begin
  perform private.admin_require_role(array['owner', 'admin', 'support']);
  if p_target_type not in ('person', 'family', 'ticket') then raise exception 'Unknown note target.'; end if;
  if trim(coalesce(p_body, '')) = '' then raise exception 'Write a note first.'; end if;
  select email into v_email from auth.users where id = auth.uid();
  insert into public.admin_notes (target_type, target_id, body, admin_email)
  values (p_target_type, left(p_target_id, 120), left(trim(p_body), 4000), v_email)
  returning id into v_id;
  insert into public.admin_audit_log (admin_id, admin_email, action, target_type, target_id, after)
  values (auth.uid(), v_email, 'note.save', p_target_type, left(p_target_id, 120), jsonb_build_object('id', v_id));
  return v_id;
end;
$$;

create or replace function public.admin_cancel_deletion(p_id bigint, p_reason text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_req public.deletion_requests%rowtype;
  v_code text;
  v_email text;
begin
  perform private.admin_require_role(array['owner', 'admin']);
  if trim(coalesce(p_reason, '')) = '' then raise exception 'Give a reason for keeping this account.'; end if;
  select * into v_req from public.deletion_requests where id = p_id for update;
  if not found then raise exception 'That deletion request was not found.'; end if;
  if v_req.done_at is not null then raise exception 'This request was already finished.'; end if;
  if v_req.canceled_at is not null then raise exception 'This request was already kept.'; end if;

  foreach v_code in array coalesce(v_req.tribes, '{}'::text[]) loop
    if v_code is not null and v_code <> 'SAMPLE' then
      update public.tribes set deleted_at = null where code = v_code and deleted_at is not null;
      update public.memberships
        set status = 'active', removed_at = null
        where tribe_code = v_code and (v_req.user_id is null or user_id = v_req.user_id);
    end if;
  end loop;

  if v_req.kind = 'account' and v_req.user_id is not null then
    update public.memberships
      set status = 'active', removed_at = null
      where user_id = v_req.user_id;
    update public.push_subscriptions set dead = false where user_id = v_req.user_id;
  end if;

  update public.deletion_requests
    set canceled_at = now(), cancel_reason = left(trim(p_reason), 500), done_at = now()
    where id = p_id;

  select email into v_email from auth.users where id = auth.uid();
  insert into public.admin_audit_log (admin_id, admin_email, action, target_type, target_id, reason, after)
  values (auth.uid(), v_email, 'deletion.cancel', 'deletion_request', p_id::text, left(trim(p_reason), 500),
          jsonb_build_object('kind', v_req.kind, 'tribes', v_req.tribes));
  return jsonb_build_object('canceled', true, 'id', p_id);
end;
$$;

create or replace function public.admin_family_notes(p_code text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'readonly']);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'admin_email', n.admin_email, 'created_at', n.created_at) order by n.created_at desc)
    from public.admin_notes n where n.target_type = 'family' and n.target_id = p_code
  ), '[]'::jsonb);
end;
$$;

-- Include canceled requests in the deletion list so Support can see what was kept.
drop function if exists public.admin_deletion_requests();
create function public.admin_deletion_requests()
returns table(
  id bigint,
  email text,
  tribes text[],
  kind text,
  requested_at timestamptz,
  done_at timestamptz,
  purge_after timestamptz,
  canceled_at timestamptz,
  cancel_reason text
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
    d.requested_at + interval '30 days' as purge_after,
    d.canceled_at,
    d.cancel_reason
  from public.deletion_requests d
  order by d.done_at nulls first, d.requested_at desc
  limit 100;
end;
$$;
revoke all on function public.admin_deletion_requests() from public, anon;
grant execute on function public.admin_deletion_requests() to authenticated;

revoke all on function public.admin_search(text) from public, anon;
revoke all on function public.admin_user_detail(uuid) from public, anon;
revoke all on function public.admin_email_log(text, integer, integer) from public, anon;
revoke all on function public.admin_push_log(text, integer, integer) from public, anon;
revoke all on function public.admin_jobs() from public, anon;
revoke all on function public.admin_audit_list(text, text, integer, integer) from public, anon;
revoke all on function public.admin_ops() from public, anon;
revoke all on function public.admin_billing_rows() from public, anon;
revoke all on function public.admin_note_save(text, text, text) from public, anon;
revoke all on function public.admin_cancel_deletion(bigint, text) from public, anon;
revoke all on function public.admin_family_notes(text) from public, anon;
grant execute on function public.admin_search(text) to authenticated;
grant execute on function public.admin_user_detail(uuid) to authenticated;
grant execute on function public.admin_email_log(text, integer, integer) to authenticated;
grant execute on function public.admin_push_log(text, integer, integer) to authenticated;
grant execute on function public.admin_jobs() to authenticated;
grant execute on function public.admin_audit_list(text, text, integer, integer) to authenticated;
grant execute on function public.admin_ops() to authenticated;
grant execute on function public.admin_billing_rows() to authenticated;
grant execute on function public.admin_note_save(text, text, text) to authenticated;
grant execute on function public.admin_cancel_deletion(bigint, text) to authenticated;
grant execute on function public.admin_family_notes(text) to authenticated;
