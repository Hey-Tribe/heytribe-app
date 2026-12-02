-- Daily metrics now run as a Vercel Cron route (/api/cron/daily-metrics, 01:30 UTC, CRON_SECRET bearer).
-- Turned off after the Vercel job ran in production on 2 Dec 2026. No pg_cron jobs remain for Hey Tribe.
select cron.unschedule('heytribe-daily-metrics') where exists (select 1 from cron.job where jobname = 'heytribe-daily-metrics');
