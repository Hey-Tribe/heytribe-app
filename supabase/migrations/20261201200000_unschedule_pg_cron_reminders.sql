-- Reminders now run as a Vercel Cron route (/api/reminders, every 5 minutes, CRON_SECRET bearer).
-- Turned off after the Vercel job was seen running in production on 1 Dec 2026.
select cron.unschedule('heytribe-reminders') where exists (select 1 from cron.job where jobname = 'heytribe-reminders');
