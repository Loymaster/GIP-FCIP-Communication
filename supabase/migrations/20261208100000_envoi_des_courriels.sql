-- Envoi réel des mails de la file public.courriels par la fonction Edge
-- « envoyer-courriels » (API Brevo). Aucune suppression dans cette migration.

-- 1. Réservation d'un mail avant envoi (évite les doubles envois).
alter table public.courriels add column if not exists reserve_le timestamptz;

create or replace function public.reserver_courriels(p_limite int default 20)
returns table (id bigint, destinataire text, sujet text, corps text, tentatives int)
language sql
security definer
set search_path = ''
as $$
  with lot as (
    select c.id
      from public.courriels c
     where c.statut = 'en_attente'
       and (c.reserve_le is null or c.reserve_le < now() - interval '5 minutes')
     order by c.cree_le
     limit greatest(1, least(coalesce(p_limite, 20), 50))
     for update skip locked
  )
  update public.courriels c
     set reserve_le = now()
    from lot
   where c.id = lot.id
  returning c.id, c.destinataire, c.sujet, c.corps, c.tentatives;
$$;

revoke all on function public.reserver_courriels(int) from public, anon, authenticated;
grant execute on function public.reserver_courriels(int) to service_role;

-- 2. Appel de la fonction Edge depuis la base.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create or replace function prive.declencher_envoi()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.courriels where statut = 'en_attente') then
    perform net.http_post(
      url := 'https://cggkewyxjhghzabhlmmk.supabase.co/functions/v1/envoyer-courriels',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  end if;
end;
$$;

revoke all on function prive.declencher_envoi() from public, anon, authenticated;

-- Une seule requête par instruction INSERT, envoyée après validation de la transaction.
create or replace function prive.courriels_apres_insertion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform prive.declencher_envoi();
  return null;
end;
$$;

revoke all on function prive.courriels_apres_insertion() from public, anon, authenticated;

create or replace trigger courriels_envoi_immediat
  after insert on public.courriels
  for each statement
  execute function prive.courriels_apres_insertion();

-- 3. Reprise toutes les 5 minutes (mails en échec temporaire, service pas encore configuré).
select cron.schedule('envoyer-courriels', '*/5 * * * *', $$select prive.declencher_envoi()$$);
