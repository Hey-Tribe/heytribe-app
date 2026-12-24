-- Supabase secret key for the server (roadmap f45a028c).
-- The server now calls these secret-taking functions with the Supabase secret key (service role),
-- so signed-out visitors and signed-in users no longer need to be able to execute them.
-- Each function still checks its own server secret.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('apple_event', 'apple_revoke_done', 'apple_revoke_pending', 'apple_sync', 'billing_orphans', 'billing_sync',
                        'cron_daily_metrics', 'cron_purge_expired_deletions', 'email_done', 'email_feed', 'email_stops_list',
                        'google_sync', 'reminder_done', 'reminder_feed')
      and pg_get_function_identity_arguments(p.oid) like '%p_secret%'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
