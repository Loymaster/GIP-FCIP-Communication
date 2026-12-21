-- Entretien quotidien Synthesia : 7 h 05 UTC (8 h 05 à Paris en hiver, 9 h 05 en été).
-- Jalons et rappels ne partent qu'une fois synthesia.reglages 'bascule' = {faite:true}.
select cron.unschedule(jobid) from cron.job where jobname = 'synthesia-quotidien';
select cron.schedule('synthesia-quotidien', '5 7 * * *', $cron$
  select net.http_post(
    url := 'https://cggkewyxjhghzabhlmmk.supabase.co/functions/v1/synthesia-courriels',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cle-entretien', (select decrypted_secret from vault.decrypted_secrets where name = 'synthesia_cle_entretien')),
    body := '{"action":"quotidien"}'::jsonb,
    timeout_milliseconds := 120000);
$cron$);
