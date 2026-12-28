-- Follow-up fixes for the admin portal: safer deletion cancel, people search roles,
-- readable mail and push logs, sharing revoke, and admin-started account deletion.

alter table public.deletion_requests
  add column if not exists push_ids bigint[] not null default '{}'::bigint[];

-- Remember which reminder devices were live, so a later cancel does not revive ones that were already dead.
create or replace function public.request_account_deletion()
returns void language plpgsql security definer set search_path to 'public', 'auth' as $$
declare t record; closed text[] := '{}'; heir uuid; live bigint[];
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select coalesce(array_agg(id), '{}'::bigint[]) into live from push_subscriptions where user_id = auth.uid() and dead = false;
  for t in select tribe_code from memberships where user_id = auth.uid() and removed_at is null loop
    if not exists (select 1 from memberships where tribe_code = t.tribe_code and user_id <> auth.uid() and status = 'active') then
      update tribes set deleted_at = now() where code = t.tribe_code;
      update memberships set status = 'pending', removed_at = now() where tribe_code = t.tribe_code;
      closed := closed || t.tribe_code;
    else
      update memberships set status = 'pending', removed_at = now() where tribe_code = t.tribe_code and user_id = auth.uid();
      if not exists (select 1 from memberships where tribe_code = t.tribe_code and status = 'active' and role = 'parent') then
        select user_id into heir from memberships where tribe_code = t.tribe_code and status = 'active' order by joined_at limit 1;
        if heir is not null then update memberships set role = 'parent' where tribe_code = t.tribe_code and user_id = heir; end if;
      end if;
    end if;
  end loop;
  update push_subscriptions set dead = true where user_id = auth.uid() and dead = false;
  insert into deletion_requests(user_id, email, tribes, kind, push_ids)
  values (auth.uid(), (select lower(email) from auth.users where id = auth.uid()), closed, 'account', live);
end $$;

create or replace function public.close_tribe(p_code text)
returns void language plpgsql security definer set search_path to 'public', 'auth' as $$
declare live bigint[];
begin
  if p_code = 'SAMPLE' or not public.is_parent(p_code) then raise exception 'only parents can delete the family' using errcode = '42501'; end if;
  select coalesce(array_agg(id), '{}'::bigint[]) into live from push_subscriptions where tribe_code = p_code and dead = false;
  update tribes set deleted_at = now() where code = p_code;
  update memberships set status = 'pending', removed_at = now() where tribe_code = p_code;
  update push_subscriptions set dead = true where tribe_code = p_code and dead = false;
  update sitter_links set expires_at = now() where tribe_code = p_code;
  insert into deletion_requests(user_id, email, tribes, kind, push_ids)
  values (auth.uid(), (select lower(email) from auth.users where id = auth.uid()), array[p_code], 'family', live);
end $$;

create or replace function public.admin_request_account_deletion(p_user uuid)
returns bigint language plpgsql security definer set search_path to '' as $$
declare t record; closed text[] := '{}'; heir uuid; live bigint[]; v_id bigint; v_email text;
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
      update public.tribes set deleted_at = now() where code = t.tribe_code;
      update public.memberships set status = 'pending', removed_at = now() where tribe_code = t.tribe_code;
      closed := closed || t.tribe_code;
    else
      update public.memberships set status = 'pending', removed_at = now() where tribe_code = t.tribe_code and user_id = p_user;
      if not exists (select 1 from public.memberships where tribe_code = t.tribe_code and status = 'active' and role = 'parent') then
        select user_id into heir from public.memberships where tribe_code = t.tribe_code and status = 'active' order by joined_at limit 1;
        if heir is not null then update public.memberships set role = 'parent' where tribe_code = t.tribe_code and user_id = heir; end if;
      end if;
    end if;
  end loop;
  update public.push_subscriptions set dead = true where user_id = p_user and dead = false;
  insert into public.deletion_requests(user_id, email, tribes, kind, push_ids)
  values (p_user, v_email, closed, 'account', live)
  returning id into v_id;
  return v_id;
end $$;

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
  if v_req.apple_revoked_at is not null then raise exception 'Apple already revoked this account, so it cannot be restored.'; end if;

  if v_req.kind = 'family' then
    foreach v_code in array coalesce(v_req.tribes, '{}'::text[]) loop
      if v_code is not null and v_code <> 'SAMPLE' then
        update public.tribes set deleted_at = null where code = v_code and deleted_at is not null;
        update public.memberships
          set status = 'active', removed_at = null
          where tribe_code = v_code and removed_at = v_req.requested_at;
      end if;
    end loop;
  elsif v_req.user_id is not null then
    foreach v_code in array coalesce(v_req.tribes, '{}'::text[]) loop
      if v_code is not null and v_code <> 'SAMPLE' then
        update public.tribes set deleted_at = null where code = v_code and deleted_at is not null;
      end if;
    end loop;
    update public.memberships
      set status = 'active', removed_at = null
      where user_id = v_req.user_id and removed_at = v_req.requested_at;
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
          jsonb_build_object('kind', v_req.kind, 'tribes', v_req.tribes));
  return jsonb_build_object('canceled', true, 'id', p_id);
end $$;

create or replace function public.admin_search(p_q text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  q text := trim(coalesce(p_q, ''));
  v_role text;
  see_people boolean;
begin
  perform private.admin_require_role(array['owner', 'admin', 'support', 'marketing', 'readonly']);
  v_role := private.admin_email_role();
  see_people := v_role in ('owner', 'admin', 'support', 'readonly');
  if char_length(q) < 2 then
    return jsonb_build_object('people', '[]'::jsonb, 'families', '[]'::jsonb, 'tickets', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'people', case when see_people then coalesce((
      select jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email, 'kind', 'person') order by u.created_at desc)
      from (
        select id, email::text as email, created_at from auth.users
        where email ilike '%' || q || '%' or id::text = q
        order by created_at desc limit 8
      ) u
    ), '[]'::jsonb) else '[]'::jsonb end,
    'families', coalesce((
      select jsonb_agg(jsonb_build_object('code', t.code, 'name', t.name, 'kind', 'family') order by t.created_at desc)
      from (
        select code, name, created_at from public.tribes
        where code <> 'SAMPLE' and (name ilike '%' || q || '%' or code ilike '%' || q || '%')
        order by created_at desc limit 8
      ) t
    ), '[]'::jsonb),
    'tickets', case when see_people then coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'number', t.number, 'subject', t.subject, 'email', t.email, 'kind', 'ticket') order by t.updated_at desc)
      from (
        select id, number, subject, email, updated_at from public.tickets
        where subject ilike '%' || q || '%' or email ilike '%' || q || '%' or number::text = q
        order by updated_at desc limit 8
      ) t
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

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
      select jsonb_agg(jsonb_build_object(
        'key', x.key, 'sent_at', x.sent_at, 'kind', split_part(x.key, ':', 1),
        'label', case split_part(x.key, ':', 1)
          when 'tm' then 'Support reply' when 'tk' then 'New support request' when 'tr' then 'Trial ending'
          when 'tw' then 'Welcome' when 'jr' then 'Join request' when 'ja' then 'Join approved'
          when 'pa' then 'Premium started' when 'pd' then 'Payment problem' when 'pc' then 'Premium ended'
          when 'dr' then 'Deletion received' else 'Email' end,
        'who', case split_part(x.key, ':', 1)
          when 'tw' then (select t.name from public.tribes t where t.code = split_part(x.key, ':', 2))
          when 'tr' then (select t.name from public.tribes t where t.code = split_part(x.key, ':', 2))
          when 'jr' then (select t.name from public.tribes t where t.code = split_part(x.key, ':', 2))
          when 'ja' then (select t.name from public.tribes t where t.code = split_part(x.key, ':', 2))
          when 'tk' then (select coalesce(tk.email, tk.name) from public.tickets tk where tk.id::text = split_part(x.key, ':', 2))
          when 'tm' then (select coalesce(tk.email, tk.name) from public.ticket_messages m join public.tickets tk on tk.id = m.ticket_id where m.id::text = split_part(x.key, ':', 2))
          when 'dr' then (select d.email from public.deletion_requests d where d.id::text = split_part(x.key, ':', 2))
          when 'pa' then (select t.name from public.subscriptions s join public.tribes t on t.code = s.tribe_code where s.stripe_subscription_id = split_part(x.key, ':', 2))
          when 'pc' then (select t.name from public.subscriptions s join public.tribes t on t.code = s.tribe_code where s.stripe_subscription_id = split_part(x.key, ':', 2))
          when 'pd' then (select t.name from public.subscriptions s join public.tribes t on t.code = s.tribe_code where s.stripe_subscription_id = split_part(x.key, ':', 2))
          else null end
      ) order by x.sent_at desc)
      from (
        select key, sent_at from public.email_log
        where q = '' or key ilike '%' || q || '%'
        order by sent_at desc limit lim offset off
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
    'total', (select count(*) from public.push_log l where q = '' or l.key ilike '%' || q || '%'),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'key', x.key, 'sent_at', x.sent_at,
        'label', case split_part(x.key, '|', 2)
          when 'ev' then 'Plan reminder' when 'med' then 'Medicine reminder' when 'bill' then 'Bill reminder'
          when 'slip' then 'School form reminder' when 'cd' then 'Countdown reminder' else 'Reminder' end,
        'who', (
          select coalesce(t.name, u.email::text)
          from public.push_subscriptions s
          left join public.tribes t on t.code = s.tribe_code
          left join auth.users u on u.id = s.user_id
          where s.id::text = split_part(x.key, '|', 1)
        )
      ) order by x.sent_at desc)
      from (
        select key, sent_at from public.push_log
        where q = '' or key ilike '%' || q || '%'
        order by sent_at desc limit lim offset off
      ) x
    ), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_tribe_detail(p_code text)
returns json language plpgsql stable security definer set search_path to 'public', 'auth' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return json_build_object(
    'counts', coalesce((select json_object_agg(col, n) from (select col, count(*) n from docs where tribe_code = p_code group by col) x), '{}'::json),
    'logins', coalesce((select json_agg(json_build_object('email', u.email, 'joined', m.joined_at, 'role', m.role, 'status', m.status) order by m.joined_at) from memberships m join auth.users u on u.id = m.user_id where m.tribe_code = p_code and m.removed_at is null), '[]'::json),
    'pending', coalesce((select json_agg(json_build_object('email', u.email, 'asked', m.joined_at) order by m.joined_at) from memberships m join auth.users u on u.id = m.user_id where m.tribe_code = p_code and m.status = 'pending' and m.removed_at is null), '[]'::json)
  );
end $$;

create or replace function public.admin_revoke_sitter(p_code text, p_reason text)
returns void language plpgsql security definer set search_path to '' as $$
declare v_email text;
begin
  perform private.admin_require_role(array['owner', 'admin', 'support']);
  if trim(coalesce(p_reason, '')) = '' then raise exception 'Give a reason for turning this link off.'; end if;
  update public.sitter_links set expires_at = now() where tribe_code = p_code and expires_at > now();
  select email into v_email from auth.users where id = auth.uid();
  insert into public.admin_audit_log (admin_id, admin_email, action, target_type, target_id, reason)
  values (auth.uid(), v_email, 'sharing.revoke_sitter', 'family', p_code, left(trim(p_reason), 500));
end $$;

create or replace function public.admin_revoke_calendar(p_code text, p_reason text)
returns void language plpgsql security definer set search_path to '' as $$
declare v_email text;
begin
  perform private.admin_require_role(array['owner', 'admin', 'support']);
  if trim(coalesce(p_reason, '')) = '' then raise exception 'Give a reason for turning this feed off.'; end if;
  delete from public.calendar_feeds where tribe_code = p_code;
  select email into v_email from auth.users where id = auth.uid();
  insert into public.admin_audit_log (admin_id, admin_email, action, target_type, target_id, reason)
  values (auth.uid(), v_email, 'sharing.revoke_calendar', 'family', p_code, left(trim(p_reason), 500));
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
end $$;

revoke all on function public.admin_request_account_deletion(uuid) from public, anon;
revoke all on function public.admin_revoke_sitter(text, text) from public, anon;
revoke all on function public.admin_revoke_calendar(text, text) from public, anon;
grant execute on function public.admin_request_account_deletion(uuid) to authenticated;
grant execute on function public.admin_revoke_sitter(text, text) to authenticated;
grant execute on function public.admin_revoke_calendar(text, text) to authenticated;
