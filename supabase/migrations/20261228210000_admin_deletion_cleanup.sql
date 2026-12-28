-- Cleanup: canceled deletions are not pending, restores use a membership snapshot,
-- and admin-started deletions are marked so the ban can be lifted.

alter table public.deletion_requests
  add column if not exists membership_snapshot jsonb,
  add column if not exists admin_started boolean not null default false;

create or replace function private.membership_snapshot(p_user uuid, p_tribes text[])
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'tribe_code', m.tribe_code,
    'user_id', m.user_id,
    'status', m.status,
    'role', m.role,
    'removed_at', m.removed_at
  )), '[]'::jsonb)
  from public.memberships m
  where (p_user is not null and m.user_id = p_user)
     or (p_tribes is not null and m.tribe_code = any (p_tribes));
$$;

create or replace function public.request_account_deletion()
returns void language plpgsql security definer set search_path to 'public', 'auth' as $$
declare t record; closed text[] := '{}'; heir uuid; live bigint[]; snap jsonb; heirs jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select coalesce(array_agg(id), '{}'::bigint[]) into live from push_subscriptions where user_id = auth.uid() and dead = false;
  for t in select tribe_code from memberships where user_id = auth.uid() and removed_at is null loop
    if not exists (select 1 from memberships where tribe_code = t.tribe_code and user_id <> auth.uid() and status = 'active') then
      closed := closed || t.tribe_code;
    end if;
  end loop;
  snap := private.membership_snapshot(auth.uid(), closed);
  for t in select tribe_code from memberships where user_id = auth.uid() and removed_at is null loop
    if t.tribe_code = any (closed) then
      update tribes set deleted_at = now() where code = t.tribe_code;
      update memberships set status = 'pending', removed_at = now() where tribe_code = t.tribe_code;
    else
      update memberships set status = 'pending', removed_at = now() where tribe_code = t.tribe_code and user_id = auth.uid();
      if not exists (select 1 from memberships where tribe_code = t.tribe_code and status = 'active' and role = 'parent') then
        select user_id into heir from memberships where tribe_code = t.tribe_code and status = 'active' order by joined_at limit 1;
        if heir is not null then
          heirs := heirs || jsonb_build_array(jsonb_build_object('tribe_code', t.tribe_code, 'user_id', heir, 'role', (select role from memberships where tribe_code = t.tribe_code and user_id = heir)));
          update memberships set role = 'parent' where tribe_code = t.tribe_code and user_id = heir;
        end if;
      end if;
    end if;
  end loop;
  update push_subscriptions set dead = true where user_id = auth.uid() and dead = false;
  insert into deletion_requests(user_id, email, tribes, kind, push_ids, membership_snapshot)
  values (auth.uid(), (select lower(email) from auth.users where id = auth.uid()), closed, 'account', live, jsonb_build_object('memberships', snap, 'heirs', heirs));
end $$;

create or replace function public.close_tribe(p_code text)
returns void language plpgsql security definer set search_path to 'public', 'auth' as $$
declare live bigint[]; snap jsonb;
begin
  if p_code = 'SAMPLE' or not public.is_parent(p_code) then raise exception 'only parents can delete the family' using errcode = '42501'; end if;
  select coalesce(array_agg(id), '{}'::bigint[]) into live from push_subscriptions where tribe_code = p_code and dead = false;
  snap := private.membership_snapshot(null, array[p_code]);
  update tribes set deleted_at = now() where code = p_code;
  update memberships set status = 'pending', removed_at = now() where tribe_code = p_code;
  update push_subscriptions set dead = true where tribe_code = p_code and dead = false;
  update sitter_links set expires_at = now() where tribe_code = p_code;
  insert into deletion_requests(user_id, email, tribes, kind, push_ids, membership_snapshot)
  values (auth.uid(), (select lower(email) from auth.users where id = auth.uid()), array[p_code], 'family', live, jsonb_build_object('memberships', snap, 'heirs', '[]'::jsonb));
end $$;

create or replace function public.admin_request_account_deletion(p_user uuid)
returns bigint language plpgsql security definer set search_path to '' as $$
declare t record; closed text[] := '{}'; heir uuid; live bigint[]; v_id bigint; v_email text; snap jsonb; heirs jsonb := '[]'::jsonb;
begin
  perform private.admin_require_role(array['owner', 'admin']);
  if p_user is null then raise exception 'Pick a person first.'; end if;
  if p_user = auth.uid() then raise exception 'You cannot start deletion of your own login.'; end if;
  select lower(email) into v_email from auth.users where id = p_user;
  if v_email is null then raise exception 'That login was not found.'; end if;
  if exists (select 1 from public.admin_emails a where lower(a.email) = v_email) then
    raise exception 'Admin logins cannot be deleted from here.';
  end if;
  if exists (select 1 from public.deletion_requests d where d.user_id = p_user and d.done_at is null and d.canceled_at is null) then
    raise exception 'This person already has a deletion request waiting.';
  end if;
  select coalesce(array_agg(id), '{}'::bigint[]) into live from public.push_subscriptions where user_id = p_user and dead = false;
  for t in select tribe_code from public.memberships where user_id = p_user and removed_at is null loop
    if not exists (select 1 from public.memberships where tribe_code = t.tribe_code and user_id <> p_user and status = 'active') then
      closed := closed || t.tribe_code;
    end if;
  end loop;
  snap := private.membership_snapshot(p_user, closed);
  for t in select tribe_code from public.memberships where user_id = p_user and removed_at is null loop
    if t.tribe_code = any (closed) then
      update public.tribes set deleted_at = now() where code = t.tribe_code;
      update public.memberships set status = 'pending', removed_at = now() where tribe_code = t.tribe_code;
    else
      update public.memberships set status = 'pending', removed_at = now() where tribe_code = t.tribe_code and user_id = p_user;
      if not exists (select 1 from public.memberships where tribe_code = t.tribe_code and status = 'active' and role = 'parent') then
        select user_id into heir from public.memberships where tribe_code = t.tribe_code and status = 'active' order by joined_at limit 1;
        if heir is not null then
          heirs := heirs || jsonb_build_array(jsonb_build_object('tribe_code', t.tribe_code, 'user_id', heir, 'role', (select role from public.memberships where tribe_code = t.tribe_code and user_id = heir)));
          update public.memberships set role = 'parent' where tribe_code = t.tribe_code and user_id = heir;
        end if;
      end if;
    end if;
  end loop;
  update public.push_subscriptions set dead = true where user_id = p_user and dead = false;
  insert into public.deletion_requests(user_id, email, tribes, kind, push_ids, membership_snapshot, admin_started)
  values (p_user, v_email, closed, 'account', live, jsonb_build_object('memberships', snap, 'heirs', heirs), true)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.admin_cancel_deletion(p_id bigint, p_reason text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_req public.deletion_requests%rowtype;
  v_code text;
  v_email text;
  v_item jsonb;
begin
  perform private.admin_require_role(array['owner', 'admin']);
  if trim(coalesce(p_reason, '')) = '' then raise exception 'Give a reason for keeping this account.'; end if;
  select * into v_req from public.deletion_requests where id = p_id for update;
  if not found then raise exception 'That deletion request was not found.'; end if;
  if v_req.done_at is not null then raise exception 'This request was already finished.'; end if;
  if v_req.canceled_at is not null then raise exception 'This request was already kept.'; end if;
  if v_req.apple_revoked_at is not null then raise exception 'Apple already revoked this account, so it cannot be restored.'; end if;

  if v_req.membership_snapshot is null then
    if v_req.kind = 'family' then
      raise exception 'This family close was saved before restore snapshots, so it cannot be restored from here.';
    end if;
    if v_req.user_id is null then raise exception 'That login is already gone.'; end if;
    foreach v_code in array coalesce(v_req.tribes, '{}'::text[]) loop
      if v_code is not null and v_code <> 'SAMPLE' then
        update public.tribes set deleted_at = null where code = v_code and deleted_at is not null;
      end if;
    end loop;
    update public.memberships
      set status = 'active', removed_at = null
      where user_id = v_req.user_id and removed_at = v_req.requested_at;
  else
    foreach v_code in array coalesce(v_req.tribes, '{}'::text[]) loop
      if v_code is not null and v_code <> 'SAMPLE' then
        update public.tribes set deleted_at = null where code = v_code and deleted_at is not null;
      end if;
    end loop;
    for v_item in select value from jsonb_array_elements(coalesce(v_req.membership_snapshot -> 'memberships', '[]'::jsonb)) loop
      update public.memberships
        set status = v_item ->> 'status',
            role = v_item ->> 'role',
            removed_at = nullif(v_item ->> 'removed_at', '')::timestamptz
        where tribe_code = v_item ->> 'tribe_code' and user_id = (v_item ->> 'user_id')::uuid;
    end loop;
    for v_item in select value from jsonb_array_elements(coalesce(v_req.membership_snapshot -> 'heirs', '[]'::jsonb)) loop
      update public.memberships
        set role = v_item ->> 'role'
        where tribe_code = v_item ->> 'tribe_code' and user_id = (v_item ->> 'user_id')::uuid;
    end loop;
  end if;

  update public.push_subscriptions
    set dead = false
    where id = any (coalesce(v_req.push_ids, '{}'::bigint[])) and dead = true;

  update public.deletion_requests
    set canceled_at = now(), cancel_reason = left(trim(p_reason), 500)
    where id = p_id;

  select email into v_email from auth.users where id = auth.uid();
  insert into public.admin_audit_log (admin_id, admin_email, action, target_type, target_id, reason, after)
  values (auth.uid(), v_email, 'deletion.cancel', 'deletion_request', p_id::text, left(trim(p_reason), 500),
          jsonb_build_object('kind', v_req.kind, 'tribes', v_req.tribes, 'admin_started', v_req.admin_started));
  return jsonb_build_object('canceled', true, 'id', p_id, 'user_id', v_req.user_id, 'admin_started', v_req.admin_started);
end $$;

create or replace function public.my_deletion_pending()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from deletion_requests
    where user_id = auth.uid() and kind = 'account' and done_at is null and canceled_at is null
  );
$$;

create or replace function public.apple_revoke_pending(p_secret text)
returns table(user_id uuid, refresh_token text, client_id text) language plpgsql stable security definer set search_path = public, private as $$
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'cron' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query select t.user_id, t.refresh_token, t.client_id from private.apple_tokens t
    where exists (
      select 1 from deletion_requests d
      where d.user_id = t.user_id and d.kind = 'account' and d.done_at is null and d.canceled_at is null
    )
    order by t.saved_at limit 50;
end $$;

create or replace function public.apple_revoke_done(p_secret text, p_user uuid, p_error text)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'cron' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_error is null then
    delete from private.apple_tokens where user_id = p_user;
    update deletion_requests set apple_revoked_at = now(), apple_revoke_error = null
      where user_id = p_user and kind = 'account' and done_at is null and canceled_at is null;
  else
    update deletion_requests set apple_revoke_error = left(p_error, 300)
      where user_id = p_user and kind = 'account' and done_at is null and canceled_at is null;
  end if;
end $$;

create or replace function public.apple_event(p_secret text, p_sub text, p_type text, p_email text)
returns text language plpgsql security definer set search_path = public, private, auth as $$
declare v_user uuid;
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'cron' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select i.user_id into v_user from auth.identities i where i.provider = 'apple' and i.provider_id = p_sub limit 1;
  if p_type in ('email-disabled', 'email-enabled') and coalesce(p_email, '') <> '' then
    if p_type = 'email-disabled' then
      insert into private.email_stops(email, reason) values (lower(p_email), 'Apple email forwarding turned off') on conflict (email) do nothing;
    else
      delete from private.email_stops where email = lower(p_email);
    end if;
    return 'ok';
  end if;
  if v_user is null then return 'unknown'; end if;
  if p_type = 'consent-revoked' then
    delete from private.apple_tokens where user_id = v_user;
    return 'ok';
  end if;
  if p_type = 'account-delete' then
    delete from private.apple_tokens where user_id = v_user;
    if not exists (select 1 from deletion_requests where user_id = v_user and kind = 'account' and done_at is null and canceled_at is null) then
      perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', v_user::text, true);
      perform public.request_account_deletion();
      update deletion_requests set apple_revoked_at = now()
        where user_id = v_user and kind = 'account' and done_at is null and canceled_at is null;
    end if;
    return 'ok';
  end if;
  return 'ignored';
end $$;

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
  where id = p_id and done_at is null and canceled_at is null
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

create or replace function public.email_feed(p_secret text)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare since timestamptz := '2026-10-12 18:00:00+00';
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'cron' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return json_build_object(
    'replies', (select coalesce(json_agg(json_build_object(
        'key', 'tm:' || m.id, 'to', t.email, 'name', t.name, 'number', t.number, 'subject', t.subject, 'body', m.body, 'source', t.source)), '[]')
      from ticket_messages m join tickets t on t.id = m.ticket_id
      where m.author = 'team' and not m.internal and m.created_at > since and t.email is not null
        and not exists (select 1 from email_log l where l.key = 'tm:' || m.id)),
    'new_tickets', (select coalesce(json_agg(json_build_object(
        'key', 'tk:' || t.id, 'number', t.number, 'subject', t.subject, 'email', t.email, 'name', t.name, 'source', t.source, 'category', t.category,
        'body', (select body from ticket_messages m where m.ticket_id = t.id and m.author = 'customer' order by created_at limit 1))), '[]')
      from tickets t where t.created_at > since and not exists (select 1 from email_log l where l.key = 'tk:' || t.id)),
    'team', (select coalesce(json_agg(email), '[]') from admin_emails),
    'trials', (select coalesce(json_agg(json_build_object(
        'key', 'tr:' || s.tribe_code || ':' || to_char(s.trial_ends_at, 'YYYY-MM-DD'), 'tribe', tr.name, 'ends', s.trial_ends_at,
        'to', (select coalesce(json_agg(lower(u.email)), '[]') from memberships mm join auth.users u on u.id = mm.user_id
               where mm.tribe_code = s.tribe_code and mm.status = 'active' and mm.role = 'parent'))), '[]')
      from subscriptions s join tribes tr on tr.code = s.tribe_code
      where s.status = 'trialing' and tr.deleted_at is null and s.trial_ends_at between now() and now() + interval '48 hours'
        and not exists (select 1 from email_log l where l.key = 'tr:' || s.tribe_code || ':' || to_char(s.trial_ends_at, 'YYYY-MM-DD'))),
    'welcomes', (select coalesce(json_agg(json_build_object('key', 'tw:' || tr.code, 'to', lower(u.email), 'tribe', tr.name, 'code', tr.code)), '[]')
      from tribes tr join auth.users u on u.id = tr.created_by
      where tr.created_at > since and tr.deleted_at is null and tr.code <> 'SAMPLE'
        and not exists (select 1 from email_log l where l.key = 'tw:' || tr.code)),
    'join_requests', (select coalesce(json_agg(json_build_object('key', 'jr:' || m.tribe_code || ':' || m.user_id, 'tribe', tr.name, 'who', lower(u.email),
        'to', (select coalesce(json_agg(lower(pu.email)), '[]') from memberships pm join auth.users pu on pu.id = pm.user_id
               where pm.tribe_code = m.tribe_code and pm.status = 'active' and pm.role = 'parent'))), '[]')
      from memberships m join tribes tr on tr.code = m.tribe_code join auth.users u on u.id = m.user_id
      where m.status = 'pending' and m.removed_at is null and m.joined_at > since and tr.deleted_at is null
        and not exists (select 1 from email_log l where l.key = 'jr:' || m.tribe_code || ':' || m.user_id)),
    'approvals', (select coalesce(json_agg(json_build_object('key', 'ja:' || m.tribe_code || ':' || m.user_id, 'to', lower(u.email), 'tribe', tr.name, 'role', m.role)), '[]')
      from memberships m join tribes tr on tr.code = m.tribe_code join auth.users u on u.id = m.user_id
      where m.status = 'active' and m.joined_at > since and m.user_id is distinct from tr.created_by and tr.deleted_at is null
        and not exists (select 1 from email_log l where l.key = 'ja:' || m.tribe_code || ':' || m.user_id)),
    'billing', (select coalesce(json_agg(json_build_object(
        'key', case s.status when 'active' then 'pa:' || s.stripe_subscription_id
                             when 'past_due' then 'pd:' || s.stripe_subscription_id || ':' || to_char(coalesce(s.current_period_end, s.updated_at), 'YYYY-MM-DD')
                             else 'pc:' || s.stripe_subscription_id end,
        'kind', s.status, 'tribe', tr.name, 'period_end', s.current_period_end,
        'to', (select coalesce(json_agg(lower(pu.email)), '[]') from memberships pm join auth.users pu on pu.id = pm.user_id
               where pm.tribe_code = s.tribe_code and pm.status = 'active' and pm.role = 'parent'))), '[]')
      from subscriptions s join tribes tr on tr.code = s.tribe_code
      where s.stripe_subscription_id is not null and s.status in ('active', 'past_due', 'canceled') and s.updated_at > since
        and not exists (select 1 from email_log l where l.key = case s.status when 'active' then 'pa:' || s.stripe_subscription_id
                             when 'past_due' then 'pd:' || s.stripe_subscription_id || ':' || to_char(coalesce(s.current_period_end, s.updated_at), 'YYYY-MM-DD')
                             else 'pc:' || s.stripe_subscription_id end)),
    'deletions', (select coalesce(json_agg(json_build_object('key', 'dr:' || d.id, 'to', d.email, 'kind', d.kind,
        'tribe', (select name from tribes where code = d.tribes[1]))), '[]')
      from deletion_requests d where d.requested_at > since and d.email is not null
        and d.canceled_at is null
        and not exists (select 1 from email_log l where l.key = 'dr:' || d.id))
  );
end $$;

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
    'is_admin', exists (select 1 from public.admin_emails a where lower(a.email) = lower(u.email)),
    'families', coalesce((
      select jsonb_agg(jsonb_build_object(
        'code', t.code, 'name', t.name, 'role', m.role, 'status', m.status, 'joined', m.joined_at, 'removed_at', m.removed_at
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
      select jsonb_build_object('id', d.id, 'kind', d.kind, 'requested_at', d.requested_at, 'done_at', d.done_at, 'canceled_at', d.canceled_at, 'admin_started', d.admin_started)
      from public.deletion_requests d
      where d.user_id = u.id and d.done_at is null and d.canceled_at is null
      order by d.requested_at desc limit 1
    )
  );
end $$;

-- Search mail and push by the readable label or the family or recipient, as well as the stored key.
create or replace function public.admin_email_log(p_q text default '', p_limit integer default 50, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  q text := trim(coalesce(p_q, ''));
  lim integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  off integer := greatest(coalesce(p_offset, 0), 0);
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'marketing', 'readonly']);
  return jsonb_build_object(
    'total', (select count(*) from (
      select l.key,
        case split_part(l.key, ':', 1)
          when 'tm' then 'Support reply' when 'tk' then 'New support request' when 'tr' then 'Trial ending'
          when 'tw' then 'Welcome' when 'jr' then 'Join request' when 'ja' then 'Join approved'
          when 'pa' then 'Premium started' when 'pd' then 'Payment problem' when 'pc' then 'Premium ended'
          when 'dr' then 'Deletion received' else 'Email' end as label,
        case split_part(l.key, ':', 1)
          when 'tw' then (select t.name from public.tribes t where t.code = split_part(l.key, ':', 2))
          when 'tr' then (select t.name from public.tribes t where t.code = split_part(l.key, ':', 2))
          when 'jr' then (select t.name from public.tribes t where t.code = split_part(l.key, ':', 2))
          when 'ja' then (select t.name from public.tribes t where t.code = split_part(l.key, ':', 2))
          when 'tk' then (select coalesce(tk.email, tk.name) from public.tickets tk where tk.id::text = split_part(l.key, ':', 2))
          when 'tm' then (select coalesce(tk.email, tk.name) from public.ticket_messages m join public.tickets tk on tk.id = m.ticket_id where m.id::text = split_part(l.key, ':', 2))
          when 'dr' then (select d.email from public.deletion_requests d where d.id::text = split_part(l.key, ':', 2))
          when 'pa' then (select t.name from public.subscriptions s join public.tribes t on t.code = s.tribe_code where s.stripe_subscription_id = split_part(l.key, ':', 2))
          when 'pc' then (select t.name from public.subscriptions s join public.tribes t on t.code = s.tribe_code where s.stripe_subscription_id = split_part(l.key, ':', 2))
          when 'pd' then (select t.name from public.subscriptions s join public.tribes t on t.code = s.tribe_code where s.stripe_subscription_id = split_part(l.key, ':', 2))
          else null end as who
      from public.email_log l
    ) x where q = '' or x.key ilike '%' || q || '%' or x.label ilike '%' || q || '%' or coalesce(x.who, '') ilike '%' || q || '%'),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('key', x.key, 'sent_at', x.sent_at, 'kind', split_part(x.key, ':', 1), 'label', x.label, 'who', x.who) order by x.sent_at desc)
      from (
        select * from (
          select l.key, l.sent_at,
            case split_part(l.key, ':', 1)
              when 'tm' then 'Support reply' when 'tk' then 'New support request' when 'tr' then 'Trial ending'
              when 'tw' then 'Welcome' when 'jr' then 'Join request' when 'ja' then 'Join approved'
              when 'pa' then 'Premium started' when 'pd' then 'Payment problem' when 'pc' then 'Premium ended'
              when 'dr' then 'Deletion received' else 'Email' end as label,
            case split_part(l.key, ':', 1)
              when 'tw' then (select t.name from public.tribes t where t.code = split_part(l.key, ':', 2))
              when 'tr' then (select t.name from public.tribes t where t.code = split_part(l.key, ':', 2))
              when 'jr' then (select t.name from public.tribes t where t.code = split_part(l.key, ':', 2))
              when 'ja' then (select t.name from public.tribes t where t.code = split_part(l.key, ':', 2))
              when 'tk' then (select coalesce(tk.email, tk.name) from public.tickets tk where tk.id::text = split_part(l.key, ':', 2))
              when 'tm' then (select coalesce(tk.email, tk.name) from public.ticket_messages m join public.tickets tk on tk.id = m.ticket_id where m.id::text = split_part(l.key, ':', 2))
              when 'dr' then (select d.email from public.deletion_requests d where d.id::text = split_part(l.key, ':', 2))
              when 'pa' then (select t.name from public.subscriptions s join public.tribes t on t.code = s.tribe_code where s.stripe_subscription_id = split_part(l.key, ':', 2))
              when 'pc' then (select t.name from public.subscriptions s join public.tribes t on t.code = s.tribe_code where s.stripe_subscription_id = split_part(l.key, ':', 2))
              when 'pd' then (select t.name from public.subscriptions s join public.tribes t on t.code = s.tribe_code where s.stripe_subscription_id = split_part(l.key, ':', 2))
              else null end as who
          from public.email_log l
        ) y
        where q = '' or y.key ilike '%' || q || '%' or y.label ilike '%' || q || '%' or coalesce(y.who, '') ilike '%' || q || '%'
        order by y.sent_at desc limit lim offset off
      ) x
    ), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_push_log(p_q text default '', p_limit integer default 50, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  q text := trim(coalesce(p_q, ''));
  lim integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  off integer := greatest(coalesce(p_offset, 0), 0);
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'marketing', 'readonly']);
  return jsonb_build_object(
    'total', (select count(*) from (
      select l.key,
        case split_part(l.key, '|', 2)
          when 'ev' then 'Plan reminder' when 'med' then 'Medicine reminder' when 'bill' then 'Bill reminder'
          when 'slip' then 'School form reminder' when 'cd' then 'Countdown reminder' else 'Reminder' end as label,
        (select coalesce(t.name, u.email::text) from public.push_subscriptions s
          left join public.tribes t on t.code = s.tribe_code left join auth.users u on u.id = s.user_id
          where s.id::text = split_part(l.key, '|', 1)) as who
      from public.push_log l
    ) x where q = '' or x.key ilike '%' || q || '%' or x.label ilike '%' || q || '%' or coalesce(x.who, '') ilike '%' || q || '%'),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('key', x.key, 'sent_at', x.sent_at, 'label', x.label, 'who', x.who) order by x.sent_at desc)
      from (
        select * from (
          select l.key, l.sent_at,
            case split_part(l.key, '|', 2)
              when 'ev' then 'Plan reminder' when 'med' then 'Medicine reminder' when 'bill' then 'Bill reminder'
              when 'slip' then 'School form reminder' when 'cd' then 'Countdown reminder' else 'Reminder' end as label,
            (select coalesce(t.name, u.email::text) from public.push_subscriptions s
              left join public.tribes t on t.code = s.tribe_code left join auth.users u on u.id = s.user_id
              where s.id::text = split_part(l.key, '|', 1)) as who
          from public.push_log l
        ) y
        where q = '' or y.key ilike '%' || q || '%' or y.label ilike '%' || q || '%' or coalesce(y.who, '') ilike '%' || q || '%'
        order by y.sent_at desc limit lim offset off
      ) x
    ), '[]'::jsonb)
  );
end $$;

revoke all on function private.membership_snapshot(uuid, text[]) from public, anon, authenticated;
