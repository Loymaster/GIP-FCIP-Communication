-- Pièces jointes du formulaire public (2026-12-15, demande de Loïs) : le demandeur joint des
-- fichiers à sa demande. 5 Mo au plus par fichier, 20 Mo au plus par demande (10 fichiers au
-- plus), fichiers supprimés automatiquement 60 jours après leur dépôt.
--
-- Déroulé côté formulaire (anonyme) : le navigateur tire l'identifiant de la demande
-- (uuid aléatoire, impossible à deviner), enregistre la demande, dépose chaque fichier dans
-- le compartiment privé « pieces-jointes » sous <id>/<uuid>.<ext>, puis l'enregistre dans
-- public.demandes_pieces. Le dépôt n'est ouvert que 30 minutes après l'enregistrement de la
-- demande. Taille et type sont relevés par la base sur le fichier réellement déposé.
-- Le visiteur anonyme ne peut ni lire, ni lister, ni remplacer, ni supprimer un fichier.
-- Administrateurs : lecture et téléchargement ; retrait par le chargé et le responsable.
-- Suppression à 60 jours et ménage des fichiers orphelins : fonction Edge
-- « purger-pieces-jointes » (l'effacement d'un fichier passe par l'API Storage), lancée
-- chaque nuit par pg_cron.
-- Écrite sans aucune suppression (ni drop).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pieces-jointes', 'pieces-jointes', false, 5242880, array[
  'application/pdf',
  'image/png', 'image/jpeg', 'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet',
  'application/vnd.oasis.opendocument.presentation'
])
on conflict (id) do nothing;

-- Le formulaire fournit l'identifiant de la demande.
grant insert (id) on public.demandes to anon;

create table if not exists public.demandes_pieces (
  id uuid primary key default gen_random_uuid(),
  demande_id uuid not null references public.demandes (id) on delete cascade,
  chemin text not null unique,
  nom_fichier text not null check (char_length(btrim(nom_fichier)) between 1 and 200),
  type_mime text not null default '',
  taille bigint not null default 0 check (taille >= 0 and taille <= 5242880),
  depose_le timestamptz not null default now(),
  expire_le timestamptz not null default now() + interval '60 days',
  constraint demandes_pieces_chemin_valide check (
    chemin ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{1,5}$'
    and split_part(chemin, '/', 1) = demande_id::text)
);
comment on table public.demandes_pieces is 'Fichiers joints par le demandeur au formulaire public (compartiment « pieces-jointes », supprimés à 60 jours).';
create index if not exists demandes_pieces_demande_idx on public.demandes_pieces (demande_id, depose_le);
create index if not exists demandes_pieces_expire_idx on public.demandes_pieces (expire_le);
alter table public.demandes_pieces enable row level security;

revoke all on public.demandes_pieces from anon, authenticated;
grant insert (demande_id, chemin, nom_fichier) on public.demandes_pieces to anon;
grant select, delete on public.demandes_pieces to authenticated;

-- Dépôt ouvert : demande enregistrée il y a moins de 30 minutes.
create or replace function prive.depot_pieces_ouvert(p_dossier text)
 returns boolean language sql stable security definer set search_path to ''
as $$
  select exists (select 1 from public.demandes d
                 where d.id::text = p_dossier and d.depose_le > now() - interval '30 minutes');
$$;
revoke all on function prive.depot_pieces_ouvert(text) from public;
grant execute on function prive.depot_pieces_ouvert(text) to anon;

-- Garde-fou du dépôt de fichier : au plus 10 fichiers et 20 Mo déjà déposés dans le dossier.
create or replace function prive.pieces_place_restante(p_dossier text)
 returns boolean language sql stable security definer set search_path to ''
as $$
  select count(*) < 10 and coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 20971520
  from storage.objects o
  where o.bucket_id = 'pieces-jointes' and (storage.foldername(o.name))[1] = p_dossier;
$$;
revoke all on function prive.pieces_place_restante(text) from public;
grant execute on function prive.pieces_place_restante(text) to anon;

create policy "Ajout de pièces jointes par le formulaire public"
  on public.demandes_pieces for insert to anon
  with check (prive.depot_pieces_ouvert(demande_id::text));
create policy "Lecture des pièces jointes par les administrateurs"
  on public.demandes_pieces for select to authenticated
  using ((select prive.est_administrateur()));
create policy "Retrait des pièces jointes par le chargé et le responsable"
  on public.demandes_pieces for delete to authenticated
  using ((select prive.peut_gerer()));

-- Enregistrement : type et taille relevés sur le fichier déposé ; 10 fichiers et 20 Mo au plus.
create or replace function prive.pieces_avant_insertion()
 returns trigger language plpgsql security definer set search_path to ''
as $$
declare v_taille bigint; v_type text; v_total bigint; v_nombre int;
begin
  select coalesce((o.metadata ->> 'size')::bigint, 0), coalesce(o.metadata ->> 'mimetype', '')
    into v_taille, v_type
    from storage.objects o where o.bucket_id = 'pieces-jointes' and o.name = new.chemin;
  if not found or v_taille <= 0 then
    raise exception 'Le fichier n''a pas été reçu.' using errcode = '23503';
  end if;
  perform pg_advisory_xact_lock(hashtext('pieces:' || new.demande_id::text));
  select count(*), coalesce(sum(p.taille), 0) into v_nombre, v_total
    from public.demandes_pieces p where p.demande_id = new.demande_id;
  if v_nombre >= 10 then
    raise exception 'Dix fichiers au plus par demande.' using errcode = '23514';
  end if;
  if v_total + v_taille > 20971520 then
    raise exception 'Les fichiers d''une demande ne peuvent pas dépasser 20 Mo au total.' using errcode = '23514';
  end if;
  new.nom_fichier := left(btrim(new.nom_fichier), 200);
  new.taille := v_taille;
  new.type_mime := v_type;
  new.depose_le := now();
  new.expire_le := now() + interval '60 days';
  return new;
end;
$$;
revoke all on function prive.pieces_avant_insertion() from public, anon, authenticated;

create trigger pieces_avant_insertion
  before insert on public.demandes_pieces
  for each row execute function prive.pieces_avant_insertion();

-- Journal : retrait par un administrateur (la suppression à 60 jours journalise à part).
create or replace function prive.pieces_journal()
 returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if coalesce(current_setting('gip.purge_pieces', true), '') <> 'oui'
     and exists (select 1 from public.demandes d where d.id = old.demande_id) then
    perform prive.journaliser(old.demande_id, 'Pièce jointe retirée : ' || old.nom_fichier);
  end if;
  return null;
end;
$$;
revoke all on function prive.pieces_journal() from public, anon, authenticated;

create trigger pieces_journal
  after delete on public.demandes_pieces
  for each row execute function prive.pieces_journal();

-- ── Règles d'accès aux fichiers du compartiment « pieces-jointes » ──
create policy "Pièces jointes : dépôt par le formulaire public"
  on storage.objects for insert to anon
  with check (bucket_id = 'pieces-jointes'
    and prive.depot_pieces_ouvert((storage.foldername(name))[1])
    and prive.pieces_place_restante((storage.foldername(name))[1]));
create policy "Pièces jointes : lecture par les administrateurs"
  on storage.objects for select to authenticated
  using (bucket_id = 'pieces-jointes' and (select prive.est_administrateur()));
create policy "Pièces jointes : suppression par le chargé et le responsable"
  on storage.objects for delete to authenticated
  using (bucket_id = 'pieces-jointes' and (select prive.peut_gerer()));

-- ── Ménage (appelé par la fonction Edge avec la clé de service uniquement) ──
-- Fichiers à effacer : pièces jointes expirées, et fichiers sans ligne depuis plus d'un jour
-- (dépôt interrompu, demande supprimée) dans « pieces-jointes » et « devis ».
create or replace function public.fichiers_a_purger(p_limite int default 500)
 returns table (compartiment text, chemin text, motif text)
 language sql stable security definer set search_path to ''
as $$
  (select 'pieces-jointes'::text, p.chemin, 'expire'::text
     from public.demandes_pieces p where p.expire_le <= now()
   union all
   select o.bucket_id, o.name, 'orphelin'
     from storage.objects o
    where o.bucket_id in ('pieces-jointes', 'devis')
      and o.created_at < now() - interval '1 day'
      and not exists (select 1 from public.demandes_pieces p where p.chemin = o.name and o.bucket_id = 'pieces-jointes')
      and not exists (select 1 from public.demandes_devis v where v.chemin = o.name and o.bucket_id = 'devis'))
  limit greatest(1, least(coalesce(p_limite, 500), 1000));
$$;
revoke all on function public.fichiers_a_purger(int) from public, anon, authenticated;
grant execute on function public.fichiers_a_purger(int) to service_role;

-- Après effacement des fichiers expirés : lignes retirées, une ligne de journal par demande.
create or replace function public.pieces_purgees(p_chemins text[])
 returns int language plpgsql security definer set search_path to ''
as $$
declare n int;
begin
  perform set_config('gip.purge_pieces', 'oui', true);
  with sup as (
    delete from public.demandes_pieces p where p.chemin = any (p_chemins) and p.expire_le <= now()
    returning p.demande_id
  ), par as (select demande_id, count(*) as nb from sup group by demande_id),
  j as (
    insert into public.demandes_journal (demande_id, auteur, action)
    select demande_id, 'Suppression automatique',
           case when nb = 1 then 'Pièce jointe du demandeur supprimée (60 jours)'
                else nb || ' pièces jointes du demandeur supprimées (60 jours)' end
    from par returning 1
  )
  select coalesce((select sum(nb) from par), 0)::int into n;
  perform set_config('gip.purge_pieces', '', true);
  return n;
end;
$$;
revoke all on function public.pieces_purgees(text[]) from public, anon, authenticated;
grant execute on function public.pieces_purgees(text[]) to service_role;

create or replace function prive.declencher_purge_pieces()
 returns void language plpgsql security definer set search_path to ''
as $$
begin
  perform net.http_post(
    url := 'https://cggkewyxjhghzabhlmmk.supabase.co/functions/v1/purger-pieces-jointes',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;
revoke all on function prive.declencher_purge_pieces() from public, anon, authenticated;

-- Chaque nuit à 3 h 15 (UTC).
select cron.schedule('purger-pieces-jointes', '15 3 * * *', $$select prive.declencher_purge_pieces()$$);
