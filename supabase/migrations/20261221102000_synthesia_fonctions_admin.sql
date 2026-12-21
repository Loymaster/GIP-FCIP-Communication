-- Synthesia : fonctions de l'onglet admin « Gestionnaire de demandes Synthesia ».
-- Lecture : tout administrateur (prive.sy_peut_lire). Écriture : chargé de communication (prive.sy_peut_agir).

create or replace function synthesia.exiger_agir() returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not prive.sy_peut_agir() then raise exception 'réservé au chargé de communication (consultation seule pour les autres administrateurs)'; end if;
end; $$;

-- Tout l'espace admin en une lecture (les noms et adresses restent chiffrés : déchiffrés dans le navigateur)
create or replace function public.sy_admin_lire() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not prive.sy_peut_lire() then raise exception 'réservé aux administrateurs'; end if;
  return jsonb_build_object(
    'peut_agir', prive.sy_peut_agir(),
    'demandes', coalesce((select jsonb_agg(to_jsonb(d) || jsonb_build_object(
        'versions', coalesce((select jsonb_agg(to_jsonb(v) order by v.numero) from synthesia.versions v where v.demande_id = d.id), '[]'::jsonb),
        'historique', coalesce((select jsonb_agg(to_jsonb(h) order by h.quand) from synthesia.historique h where h.demande_id = d.id), '[]'::jsonb),
        'pieces', coalesce((select jsonb_agg(to_jsonb(p) order by p.ajoute_le) from synthesia.pieces p where p.demande_id = d.id), '[]'::jsonb),
        'attestations', coalesce((select jsonb_agg(to_jsonb(a) order by a.version) from synthesia.attestations a where a.demande_id = d.id and a.supprime_le is null), '[]'::jsonb)
      ) order by d.depose_le desc) from synthesia.demandes d), '[]'::jsonb),
    'courriels', coalesce((select jsonb_agg(to_jsonb(c) order by c.envoye_le desc) from (select * from synthesia.courriels order by envoye_le desc limit 500) c), '[]'::jsonb),
    'reglages', coalesce((select jsonb_object_agg(r.cle, r.valeur) from synthesia.reglages r), '{}'::jsonb),
    'attestations_orphelines', coalesce((select jsonb_agg(to_jsonb(a) order by a.signe_le desc) from synthesia.attestations a where a.demande_id is null and a.supprime_le is null), '[]'::jsonb),
    'rappels', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'echeance', x.echeance, 'sujet', x.sujet, 'envoye_le', x.envoye_le) order by x.echeance) from synthesia.rappels x), '[]'::jsonb)
  );
end; $$;

create or replace function public.sy_admin_action(p_id uuid, p_action text, p_lien text default null, p_texte text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes;
begin
  perform synthesia.exiger_agir();
  select * into d from synthesia.demandes where id = p_id for update;
  if not found then raise exception 'demande introuvable'; end if;

  if p_action = 'production' then
    if d.statut not in ('nouvelle', 'modif', 'maj') then raise exception 'passage en production impossible depuis le statut %', d.statut; end if;
    update synthesia.demandes set statut = 'production' where id = d.id;
    insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'admin', 'production', coalesce(p_texte, 'Production lancée sur Synthesia.'), d.version);

  elsif p_action = 'livrer' then
    if d.statut not in ('production', 'modif', 'validation') then raise exception 'livraison impossible depuis le statut %', d.statut; end if;
    if coalesce(p_lien, '') !~ '^https://' then raise exception 'lien de vidéo invalide (il doit commencer par https://)'; end if;
    update synthesia.demandes set statut = 'validation', lien = p_lien where id = d.id;
    update synthesia.versions set lien = p_lien where demande_id = d.id and numero = d.version;
    insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'admin', 'livraison', coalesce(p_texte, 'Vidéo livrée, en attente de validation.'), d.version);

  elsif p_action = 'remplacer_lien' then
    if coalesce(p_lien, '') !~ '^https://' then raise exception 'lien de vidéo invalide (il doit commencer par https://)'; end if;
    update synthesia.demandes set lien = p_lien where id = d.id;
    update synthesia.versions set lien = p_lien where demande_id = d.id and numero = d.version;
    insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'admin', 'note', coalesce(p_texte, 'Lien de la vidéo remplacé.'), d.version);

  elsif p_action = 'note' then
    if coalesce(btrim(p_texte), '') = '' then raise exception 'note vide'; end if;
    insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'admin', 'note', left(p_texte, 10000), d.version);

  elsif p_action = 'relance' then
    if d.statut <> 'validation' then raise exception 'relance possible seulement en attente de validation'; end if;
    insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'admin', 'relance', 'Relance envoyée.', d.version);

  else
    raise exception 'action inconnue';
  end if;
  return jsonb_build_object('ok', true);
end; $$;

-- Modifications directes de l'administrateur (comme majDemande du Gestionnaire) : phase manuelle, archive, carte du catalogue,
-- identité corrigée (rechiffrée dans le navigateur), adresse chiffrée pour les envois automatiques.
create or replace function public.sy_admin_maj(p_id uuid, p_patch jsonb, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes; nouveau text;
begin
  -- contact_robot seul : rechiffrement automatique à l'ouverture de l'onglet, permis à tout administrateur qui a la clé
  if not (p_patch ?| array['statut', 'archive', 'catalogue', 'identite_chiffree']) and p_patch ? 'contact_robot' then
    if not prive.sy_peut_lire() then raise exception 'réservé aux administrateurs'; end if;
  else
    perform synthesia.exiger_agir();
  end if;
  select * into d from synthesia.demandes where id = p_id for update;
  if not found then raise exception 'demande introuvable'; end if;

  if p_patch ? 'statut' then
    nouveau := p_patch->>'statut';
    if nouveau not in ('nouvelle', 'production', 'validation', 'modif', 'validee', 'maj') then raise exception 'statut inconnu'; end if;
    if nouveau <> d.statut then
      update synthesia.demandes set statut = nouveau,
        derniere_validation_le = case when nouveau = 'validee' then now() else derniere_validation_le end
      where id = d.id;
      insert into synthesia.historique (demande_id, acteur, evenement, texte, version)
        values (d.id, 'admin', 'phase', coalesce(p_note, 'Phase modifiée manuellement : « ' || d.statut || ' » → « ' || nouveau || ' ».'), d.version);
    end if;
  end if;
  if p_patch ? 'archive' then
    update synthesia.demandes set archive = coalesce((p_patch->>'archive')::boolean, false) where id = d.id;
    insert into synthesia.historique (demande_id, acteur, evenement, texte, version)
      values (d.id, 'admin', 'note', case when (p_patch->>'archive')::boolean then 'Demande archivée.' else 'Demande sortie des archives.' end, d.version);
  end if;
  if p_patch ? 'catalogue' then
    update synthesia.demandes set catalogue = nullif(p_patch->'catalogue', 'null'::jsonb) where id = d.id;
  end if;
  if p_patch ? 'identite_chiffree' then
    if coalesce(length(p_patch->>'identite_chiffree'), 0) < 20 then raise exception 'identité chiffrée invalide'; end if;
    update synthesia.demandes set identite_chiffree = p_patch->>'identite_chiffree' where id = d.id;
    insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'admin', 'note', 'Coordonnées du demandeur corrigées.', d.version);
  end if;
  if p_patch ? 'contact_robot' then
    if coalesce(length(p_patch->>'contact_robot'), 0) < 20 or length(p_patch->>'contact_robot') > 2000 then raise exception 'adresse chiffrée invalide'; end if;
    update synthesia.demandes set contact_robot = p_patch->>'contact_robot' where id = d.id;
  end if;
  return jsonb_build_object('ok', true);
end; $$;

create or replace function public.sy_admin_supprimer(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes; chemins text[];
begin
  perform synthesia.exiger_agir();
  select * into d from synthesia.demandes where id = p_id;
  if not found then raise exception 'demande introuvable'; end if;
  select coalesce(array_agg(chemin), '{}') into chemins from synthesia.pieces where demande_id = d.id and supprime_le is null;
  delete from synthesia.courriels where demande_id = d.id;
  delete from synthesia.demandes where id = d.id;
  return jsonb_build_object('ok', true, 'ref', d.ref, 'chemins', to_jsonb(chemins));
end; $$;

create or replace function synthesia.confirmer_purge(p_chemins text[], p_acteur text default 'systeme') returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer; d record;
begin
  update synthesia.pieces set supprime_le = now() where chemin = any(p_chemins) and supprime_le is null;
  get diagnostics n = row_count;
  for d in select p.demande_id, count(*) as nb from synthesia.pieces p
           where p.chemin = any(p_chemins) and p.supprime_le > now() - interval '1 minute' group by p.demande_id loop
    insert into synthesia.historique (demande_id, acteur, evenement, texte)
      values (d.demande_id, p_acteur, 'purge_pieces', d.nb || ' pièce(s) jointe(s) supprimée(s).');
    update synthesia.demandes set pieces_purgees_le = now()
      where id = d.demande_id and not exists (select 1 from synthesia.pieces where demande_id = d.demande_id and supprime_le is null);
  end loop;
  return n;
end; $$;

create or replace function public.sy_admin_pieces_supprimees(p_chemins text[]) returns integer language plpgsql security definer set search_path = '' as $$
begin
  perform synthesia.exiger_agir();
  return synthesia.confirmer_purge(p_chemins, 'admin');
end; $$;

create or replace function synthesia.supprimer_en_trace(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update synthesia.demandes set
    statut = 'supprimee', supprimee_le = now(), anonymise_le = now(),
    identite_chiffree = null, contact_robot = null, lien = null, catalogue = null,
    contenu = jsonb_strip_nulls(jsonb_build_object('titre', contenu->>'titre', 'sujet', contenu->>'sujet', 'duree', contenu->>'duree', 'publicVise', contenu->>'publicVise'))
  where id = p_id;
  update synthesia.versions set validation = null, lien = null where demande_id = p_id;
  update synthesia.historique set texte = '[texte supprimé]' where demande_id = p_id and acteur = 'formateur' and evenement not in ('depot');
end; $$;

create or replace function synthesia.noter_jalon(p_id uuid, p_jalon text, p_resultat text, p_par text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes; libelle text; acteur text := case when p_par = 'admin' then 'admin' else 'systeme' end;
begin
  select * into d from synthesia.demandes where id = p_id for update;
  if not found then raise exception 'demande introuvable'; end if;
  if d.statut <> 'validation' then raise exception 'la vidéo n''est plus en attente de validation (statut %)', d.statut; end if;
  libelle := case p_jalon
    when 'relance' then 'Relance envoyée (15 jours sans réponse).'
    when 'avert_mois' then 'Avertissement envoyé : suppression prévue le ' || to_char(d.echeance_suppression at time zone 'Europe/Paris', 'DD/MM/YYYY') || ' (dans un mois).'
    when 'avert_semaine' then 'Avertissement envoyé : suppression prévue le ' || to_char(d.echeance_suppression at time zone 'Europe/Paris', 'DD/MM/YYYY') || ' (dans une semaine).'
    when 'suppression' then 'Demande supprimée après 3 mois sans réponse ; demande de suppression de la vidéo adressée au concepteur.'
    else null end;
  if libelle is null then raise exception 'jalon inconnu'; end if;
  insert into synthesia.courriels (demande_id, modele, resultat) values (d.id, 'jalon_' || p_jalon, left(coalesce(p_resultat, 'envoyé'), 200));
  if p_jalon = 'relance' then update synthesia.demandes set relance_auto_le = now() where id = d.id;
  elsif p_jalon = 'avert_mois' then update synthesia.demandes set avert_mois_le = now() where id = d.id;
  elsif p_jalon = 'avert_semaine' then update synthesia.demandes set avert_semaine_le = now(), avert_mois_le = coalesce(avert_mois_le, now()) where id = d.id;
  end if;
  insert into synthesia.historique (demande_id, acteur, evenement, texte, version)
    values (d.id, acteur, case when p_jalon = 'suppression' then 'suppression' when p_jalon = 'relance' then 'relance' else 'avertissement' end,
            libelle || case when p_par = 'admin' then ' (envoi anticipé)' else '' end, d.version);
  if p_jalon = 'suppression' then perform synthesia.supprimer_en_trace(d.id); end if;
  return jsonb_build_object('ok', true, 'ref', d.ref, 'jalon', p_jalon);
end; $$;

create or replace function public.sy_admin_prolonger(p_id uuid, p_echeance timestamptz) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes;
begin
  perform synthesia.exiger_agir();
  select * into d from synthesia.demandes where id = p_id for update;
  if not found then raise exception 'demande introuvable'; end if;
  if d.statut <> 'validation' then raise exception 'seule une vidéo en attente de validation a une échéance'; end if;
  if p_echeance <= now() + interval '1 day' then raise exception 'la nouvelle échéance doit être postérieure à demain'; end if;
  update synthesia.demandes set echeance_suppression = p_echeance,
    avert_mois_le = case when p_echeance - interval '1 month' > now() then null else avert_mois_le end,
    avert_semaine_le = case when p_echeance - interval '7 days' > now() then null else avert_semaine_le end
  where id = d.id;
  insert into synthesia.historique (demande_id, acteur, evenement, texte, version)
    values (d.id, 'admin', 'prolongation', 'Échéance de suppression reportée au ' || to_char(p_echeance at time zone 'Europe/Paris', 'DD/MM/YYYY') || '.', d.version);
  return jsonb_build_object('ok', true);
end; $$;

-- Réglages modifiables depuis l'onglet : modèles (+ __reglages, __declarations) et automatisation
create or replace function public.sy_admin_reglages(p_cle text, p_valeur jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform synthesia.exiger_agir();
  if p_cle not in ('modeles', 'automatisation') then raise exception 'réglage inconnu'; end if;
  if jsonb_typeof(p_valeur) <> 'object' or length(p_valeur::text) > 200000 then raise exception 'valeur invalide'; end if;
  insert into synthesia.reglages (cle, valeur) values (p_cle, p_valeur)
    on conflict (cle) do update set valeur = excluded.valeur, maj_le = now();
  return jsonb_build_object('ok', true);
end; $$;

-- Pour la fonction Edge : l'appelant peut-il agir ? (vérifié avec son propre jeton de session)
create or replace function public.sy_admin_peut_agir() returns boolean language sql stable security definer set search_path = '' as $$
  select prive.sy_peut_agir(); $$;

revoke all on function public.sy_admin_lire(), public.sy_admin_action(uuid, text, text, text), public.sy_admin_maj(uuid, jsonb, text),
  public.sy_admin_supprimer(uuid), public.sy_admin_pieces_supprimees(text[]), public.sy_admin_prolonger(uuid, timestamptz),
  public.sy_admin_reglages(text, jsonb), public.sy_admin_peut_agir() from public, anon;
grant execute on function public.sy_admin_lire(), public.sy_admin_action(uuid, text, text, text), public.sy_admin_maj(uuid, jsonb, text),
  public.sy_admin_supprimer(uuid), public.sy_admin_pieces_supprimees(text[]), public.sy_admin_prolonger(uuid, timestamptz),
  public.sy_admin_reglages(text, jsonb), public.sy_admin_peut_agir() to authenticated;
revoke all on all functions in schema synthesia from public, anon, authenticated;
