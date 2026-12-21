-- Synthesia : fonctions réservées aux fonctions Edge (rôle service) et tâches planifiées.
--   synthesia-courriels : envois par Brevo (dépôt, actions du formateur, admin, jalons quotidiens, attestation PDF)
--   entretien quotidien : jalons, anonymisation à 2 ans, purge des pièces, attestations à 5 ans, rappels datés.

-- Une demande lue par son jeton, avec son id (courriels du formateur)
create or replace function public.sy_srv_suivi(p_token uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select public.sy_lire_suivi(p_token) || jsonb_build_object('id', d.id, 'token', d.token)
  from synthesia.demandes d where d.token = p_token; $$;

create or replace function public.sy_srv_demande(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select public.sy_lire_suivi(d.token) || jsonb_build_object('id', d.id, 'token', d.token)
  from synthesia.demandes d where d.id = p_id; $$;

create or replace function public.sy_srv_marquer_accuse(p_token uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update synthesia.demandes set accuse_envoye_le = now()
   where token = p_token and accuse_envoye_le is null and depose_le > now() - interval '15 minutes';
  get diagnostics n = row_count;
  return n = 1;
end; $$;

-- Un courriel du formateur par action, dans les 15 minutes qui suivent (contrôle repris de marquer_courriel_formateur)
create or replace function public.sy_srv_marquer_courriel_formateur(p_token uuid, p_modele text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes; ev text; dernier timestamptz;
begin
  ev := case p_modele when 'attestation' then 'validation' when 'modif_confirmation' then 'modification' when 'maj_confirmation' then 'mise_a_jour' end;
  if ev is null then return false; end if;
  select * into d from synthesia.demandes where token = p_token for update;
  if not found then return false; end if;
  select max(quand) into dernier from synthesia.historique
   where demande_id = d.id and acteur = 'formateur' and evenement = ev and quand > now() - interval '15 minutes';
  if dernier is null then return false; end if;
  if exists (select 1 from synthesia.courriels where demande_id = d.id and modele = p_modele and envoye_le >= dernier) then return false; end if;
  return true;
end; $$;

-- Envois des pages publiques sur la dernière heure (limite horaire, comme le script Google : 40)
create or replace function public.sy_srv_envois_publics_heure() returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from synthesia.courriels where public and envoye_le > now() - interval '1 hour'; $$;

create or replace function public.sy_srv_journal(p_demande uuid, p_modele text, p_resultat text, p_public boolean default false) returns void
language sql security definer set search_path = '' as $$
  insert into synthesia.courriels (demande_id, modele, resultat, public) values (p_demande, left(p_modele, 40), left(coalesce(p_resultat, 'envoyé'), 200), p_public); $$;

-- Modèles personnalisés et réglages (expéditeur, signature, adresse des alertes, attestation)
create or replace function public.sy_srv_reglages() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(cle, valeur), '{}'::jsonb) from synthesia.reglages; $$;

-- Jalons dus (repris de robot_jalons)
create or replace function public.sy_srv_jalons() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actif boolean;
begin
  select coalesce((valeur->>'actif')::boolean, false) into actif from synthesia.reglages where cle = 'automatisation';
  if not coalesce(actif, false) then return jsonb_build_object('actif', false, 'jalons', '[]'::jsonb); end if;
  return jsonb_build_object('actif', true, 'jalons', coalesce((
    select jsonb_agg(x) from (
      select d.id, d.ref, d.token, d.type, d.version, d.lien, d.contact_robot,
             coalesce(d.contenu->>'titre', d.contenu->>'sujet') as titre, d.contenu->>'duree' as duree, d.contenu->>'publicVise' as public_vise,
             d.livree_le, d.echeance_suppression,
             case when d.type = 'syren' then greatest(0, 2 - d.modifs_utilisees) end as modifs_restantes,
             case
               when now() >= d.echeance_suppression then 'suppression'
               when now() >= d.echeance_suppression - interval '7 days' and d.avert_semaine_le is null then 'avert_semaine'
               when now() >= d.echeance_suppression - interval '1 month' and d.avert_mois_le is null and d.avert_semaine_le is null then 'avert_mois'
               when now() >= d.livree_le + interval '15 days' and d.relance_auto_le is null and d.avert_mois_le is null and d.avert_semaine_le is null
                    and now() < d.echeance_suppression - interval '1 month' - interval '7 days' then 'relance'
             end as jalon
      from synthesia.demandes d
      where d.statut = 'validation' and d.anonymise_le is null and d.echeance_suppression is not null and d.livree_le is not null
    ) x where x.jalon is not null), '[]'::jsonb));
end; $$;

create or replace function public.sy_srv_jalon_fait(p_id uuid, p_jalon text, p_resultat text, p_par text default 'systeme') returns jsonb
language sql security definer set search_path = '' as $$ select synthesia.noter_jalon(p_id, p_jalon, p_resultat, p_par); $$;

-- Clé des envois automatiques : la partie privée est rangée dans le coffre (Vault), jamais lisible par l'API publique
create or replace function public.sy_srv_cle_robot() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'publique', (select valeur from synthesia.reglages where cle = 'cle_robot'),
    'privee', (select decrypted_secret from vault.decrypted_secrets where name = 'synthesia_cle_robot')); $$;

create or replace function public.sy_srv_definir_cle_robot(p_publique text, p_empreinte text, p_privee text) returns void
language plpgsql security definer set search_path = '' as $$
declare existant uuid;
begin
  select id into existant from vault.secrets where name = 'synthesia_cle_robot';
  if existant is null then perform vault.create_secret(p_privee, 'synthesia_cle_robot', 'Clé privée des envois automatiques Synthesia');
  else perform vault.update_secret(existant, p_privee); end if;
  insert into synthesia.reglages (cle, valeur) values ('cle_robot', jsonb_build_object('publique', p_publique, 'empreinte', p_empreinte, 'creee_le', now()))
    on conflict (cle) do update set valeur = excluded.valeur, maj_le = now();
end; $$;

-- Attestations PDF
create or replace function public.sy_srv_attestations_a_creer() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('demande_id', v.demande_id, 'numero', v.numero, 'token', d.token)), '[]'::jsonb)
  from synthesia.versions v join synthesia.demandes d on d.id = v.demande_id
  where v.statut in ('validee', 'remplacee') and v.validation is not null and v.validation ? 'nom'
    and not exists (select 1 from synthesia.attestations a where a.demande_id = v.demande_id and a.version = v.numero); $$;

create or replace function public.sy_srv_attestation_enregistree(p_demande uuid, p_ref text, p_version integer, p_chemin text, p_signe_le timestamptz) returns void
language sql security definer set search_path = '' as $$
  insert into synthesia.attestations (demande_id, ref, version, chemin, signe_le, conserver_jusqua)
  values (p_demande, p_ref, p_version, p_chemin, p_signe_le, coalesce(p_signe_le, now()) + interval '5 years')
  on conflict (chemin) do update set demande_id = excluded.demande_id, cree_le = now(), supprime_le = null; $$;

-- Entretien quotidien (repris de prive.anonymiser_donnees et pieces_a_purger, plus attestations et rappels)
create or replace function public.sy_srv_anonymiser() returns jsonb language plpgsql security definer set search_path = '' as $$
declare ids uuid[]; n_journal integer;
begin
  select coalesce(array_agg(id), '{}') into ids from synthesia.demandes
  where anonymise_le is null and (
        (statut = 'validee' and derniere_validation_le < now() - interval '2 years')
     or (statut <> 'validee' and maj_le < now() - interval '2 years'));
  update synthesia.demandes set identite_chiffree = null, contact_robot = null, anonymise_le = now() where id = any(ids);
  update synthesia.versions set validation = validation - 'signature_chiffree' - 'nom' - 'fonction' where demande_id = any(ids) and validation is not null;
  update synthesia.historique set texte = '[texte supprimé lors de l''anonymisation]'
    where demande_id = any(ids) and acteur = 'formateur' and texte is not null;
  insert into synthesia.historique (demande_id, acteur, evenement, texte)
    select unnest(ids), 'systeme', 'anonymisation', 'Données personnelles supprimées (durée de conservation de 2 ans atteinte).';
  delete from synthesia.tentatives where recu_le < now() - interval '12 months';
  get diagnostics n_journal = row_count;
  return jsonb_build_object('demandes_anonymisees', coalesce(array_length(ids, 1), 0), 'journal_purge', n_journal);
end; $$;

create or replace function public.sy_srv_a_purger() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'pieces', coalesce((select jsonb_agg(p.chemin) from (
        select p.chemin from synthesia.pieces p join synthesia.demandes d on d.id = p.demande_id
        where p.supprime_le is null and ((d.statut = 'validee' and d.derniere_validation_le < now() - interval '30 days') or d.statut = 'supprimee')
        order by p.ajoute_le limit 500) p), '[]'::jsonb),
    'attestations', coalesce((select jsonb_agg(a.chemin) from synthesia.attestations a where a.supprime_le is null and a.conserver_jusqua < now()), '[]'::jsonb)); $$;

create or replace function public.sy_srv_confirmer_purge(p_pieces text[], p_attestations text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare n int; m int;
begin
  n := synthesia.confirmer_purge(coalesce(p_pieces, '{}'), 'systeme');
  update synthesia.attestations set supprime_le = now() where chemin = any(coalesce(p_attestations, '{}')) and supprime_le is null;
  get diagnostics m = row_count;
  return jsonb_build_object('pieces', n, 'attestations', m);
end; $$;

create or replace function public.sy_srv_rappels_dus() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from synthesia.rappels r where r.envoye_le is null and r.echeance <= now(); $$;

create or replace function public.sy_srv_rappel_envoye(p_id bigint) returns void language sql security definer set search_path = '' as $$
  update synthesia.rappels set envoye_le = now() where id = p_id; $$;

-- Reprise des données de l'ancien projet (fonction Edge synthesia-reprise) : remplace tout le contenu du schéma
create or replace function public.sy_srv_reprise(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  -- « where true » : l'extension safeupdate refuse les DELETE sans clause WHERE
  delete from synthesia.courriels where true; delete from synthesia.historique where true; delete from synthesia.pieces where true;
  delete from synthesia.versions where true; delete from synthesia.demandes where true; delete from synthesia.compteurs_ref where true;
  delete from synthesia.tentatives where true;
  delete from synthesia.reglages where cle in ('modeles', 'automatisation');

  -- dates reprises telles quelles : pas de recalcul des jalons ni de maj_le pendant la copie
  alter table synthesia.demandes disable trigger calendrier_jalons;
  alter table synthesia.demandes disable trigger demandes_maj;
  insert into synthesia.demandes select * from jsonb_populate_recordset(null::synthesia.demandes, p->'demandes');
  alter table synthesia.demandes enable trigger calendrier_jalons;
  alter table synthesia.demandes enable trigger demandes_maj;
  -- attestations déjà produites : rattachées de nouveau à leur demande (le chemin commence par son id)
  update synthesia.attestations a set demande_id = d.id from synthesia.demandes d
   where a.demande_id is null and a.supprime_le is null and split_part(a.chemin, '/', 1) = d.id::text;
  insert into synthesia.versions select * from jsonb_populate_recordset(null::synthesia.versions, p->'versions');
  insert into synthesia.historique select * from jsonb_populate_recordset(null::synthesia.historique, p->'historique');
  insert into synthesia.pieces select * from jsonb_populate_recordset(null::synthesia.pieces, p->'pieces');
  insert into synthesia.courriels (id, demande_id, modele, envoye_le, resultat)
    select id, demande_id, modele, envoye_le, resultat from jsonb_populate_recordset(null::synthesia.courriels, p->'courriels');
  insert into synthesia.compteurs_ref select * from jsonb_populate_recordset(null::synthesia.compteurs_ref, p->'compteurs_ref');
  insert into synthesia.reglages (cle, valeur, maj_le)
    select cle, valeur, maj_le from jsonb_populate_recordset(null::synthesia.reglages, p->'reglages') where cle in ('modeles', 'automatisation');
  perform setval(pg_get_serial_sequence('synthesia.historique', 'id'), greatest(1, (select coalesce(max(id), 0) from synthesia.historique)));
  perform setval(pg_get_serial_sequence('synthesia.courriels', 'id'), greatest(1, (select coalesce(max(id), 0) from synthesia.courriels)));
  return jsonb_build_object('demandes', (select count(*) from synthesia.demandes), 'versions', (select count(*) from synthesia.versions),
    'historique', (select count(*) from synthesia.historique), 'pieces', (select count(*) from synthesia.pieces),
    'courriels', (select count(*) from synthesia.courriels), 'compteurs_ref', (select count(*) from synthesia.compteurs_ref));
end; $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'sy\_srv\_%' loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;
revoke all on all functions in schema synthesia from public, anon, authenticated;
