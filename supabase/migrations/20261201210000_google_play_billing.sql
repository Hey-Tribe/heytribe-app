-- Premium bought in the Android app through Google Play. Same shape as apple_sync: the server confirms the
-- purchase with Google first, then records it with the billing secret. The Play order id (GPA.xxxx-xxxx-xxxx-xxxxx,
-- without the renewal suffix) is stored as "google:<order>" in stripe_subscription_id, as Apple uses "apple:<otx>".
-- p_code null = an update from Google's real-time notifications for a subscription we already know.
create or replace function public.google_sync(p_secret text, p_code text, p_order text, p_status text, p_period_end timestamptz)
returns text
language plpgsql
security definer
set search_path = public, private
as $$
declare v_ref text := 'google:' || p_order;
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'billing_sync' and value = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_status not in ('active','past_due','canceled') or coalesce(p_order, '') !~ '^GPA\.[0-9-]{10,40}$' then
    raise exception 'bad input' using errcode = '22023';
  end if;

  if p_code is null then
    update subscriptions set
      status = case when status = 'comped' then status else p_status end,
      current_period_end = coalesce(p_period_end, current_period_end),
      updated_at = now()
    where stripe_subscription_id = v_ref;
    return case when found then 'ok' else 'unknown' end;
  end if;

  if not exists (select 1 from tribes where code = p_code and code <> 'SAMPLE') then return 'no_family'; end if;
  if exists (select 1 from subscriptions where stripe_subscription_id = v_ref and tribe_code <> p_code and status in ('active','past_due')) then
    return 'in_use';
  end if;
  update subscriptions set stripe_subscription_id = null where stripe_subscription_id = v_ref and tribe_code <> p_code;
  insert into subscriptions(tribe_code, status) values (p_code, p_status) on conflict (tribe_code) do nothing;
  update subscriptions set
    status = case when status = 'comped' then status else p_status end,
    stripe_subscription_id = v_ref,
    current_period_end = coalesce(p_period_end, current_period_end),
    updated_at = now()
  where tribe_code = p_code;
  return 'ok';
end $$;
revoke all on function public.google_sync(text, text, text, text, timestamptz) from public;
grant execute on function public.google_sync(text, text, text, text, timestamptz) to anon, authenticated;
