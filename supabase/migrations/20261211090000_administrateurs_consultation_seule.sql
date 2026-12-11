-- Administrateurs en consultation seule (appliquée le 2026-12-11) : ils voient les demandes
-- mais ne donnent ni avis, ni arbitrage, ni changement d'étape. Le blocage est fait dans les
-- fonctions de la base (les demandes ne sont modifiables que par elles) ; ils ne reçoivent
-- pas les mails du circuit. Le reste de l'espace administrateur leur reste ouvert.
alter table public.administrateurs add column if not exists lecture_seule boolean not null default false;
alter table prive.administrateurs_prevus add column if not exists lecture_seule boolean not null default false;

create or replace function prive.role_courant()
 returns text language sql stable security definer set search_path to ''
as $$
  select case when a.lecture_seule then 'lecteur' else a.role end
  from public.administrateurs a where a.user_id = (select auth.uid());
$$;

create or replace function prive.courriel_au_role(p_role text, p_demande uuid, p_nature text, p_sujet text, p_corps text)
 returns void language plpgsql security definer set search_path to ''
as $$
begin
  insert into public.courriels (demande_id, nature, destinataire, sujet, corps)
  select p_demande, p_nature, u.email, p_sujet, p_corps
  from public.administrateurs a
  join auth.users u on u.id = a.user_id
  where a.role = p_role and not a.lecture_seule and u.email is not null;
end;
$$;

create or replace function prive.rattacher_administrateur_prevu()
 returns trigger language plpgsql security definer set search_path to ''
as $$
declare p prive.administrateurs_prevus;
begin
  select * into p from prive.administrateurs_prevus where email = lower(new.email);
  if found then
    insert into public.administrateurs (user_id, nom, fonction, role, lecture_seule)
    values (new.id, p.nom, p.fonction, p.role, p.lecture_seule)
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;

-- donner_avis et changer_statut : même code qu'avant, plus le refus pour le rôle 'lecteur'
-- (auparavant, tout rôle autre que 'charge' était traité comme le responsable).
-- Voir la définition complète dans la base (pg_get_functiondef) ; contrôle ajouté :
--   if v_role not in ('charge', 'responsable') then
--     raise exception 'Votre accès permet de consulter les demandes, pas de donner un avis.' using errcode = '42501';
--   end if;
--   (et « … pas de changer leur étape. » pour changer_statut)
