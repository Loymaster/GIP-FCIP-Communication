-- Synthesia : fonctions des pages publiques (formulaires Studio et Syren, suivi, avancement).
-- Reprises des fonctions de l'ancien projet (deposer_demande, enregistrer_piece, deposer_contact_robot, lire_suivi,
-- retour_formateur, tableau_public, reglages_publics, jeton_actuel) avec le préfixe sy_ et le schéma synthesia.

create or replace function synthesia.noter_tentative(p_id bigint, p_resultat text, p_detail text) returns void
language sql security definer set search_path = '' as $$
  update synthesia.tentatives set resultat = p_resultat, detail = left(p_detail, 500) where id = p_id; $$;

create or replace function synthesia.prochaine_ref() returns text language plpgsql security definer set search_path = '' as $$
declare a int := extract(year from now() at time zone 'Europe/Paris')::int; n int;
begin
  insert into synthesia.compteurs_ref (annee, dernier) values (a, 1)
  on conflict (annee) do update set dernier = synthesia.compteurs_ref.dernier + 1
  returning dernier into n;
  return 'VID-' || a || '-' || lpad(n::text, 3, '0');
end; $$;

create or replace function synthesia.champs_modifiables(p jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(coalesce(p, '{}'::jsonb)) as e(k, v)
  where k in ('script', 'storyboard', 'precisions', 'titre', 'publicVise', 'duree',
              'voixOff', 'sujet', 'objectif', 'publics', 'publicAutre', 'ton', 'tonAutre', 'langue', 'langueAutre', 'info', 'documents'); $$;

create or replace function public.sy_deposer_demande(p_cle text, p_type text, p_identite text, p_contenu jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes; r text; t bigint;
begin
  insert into synthesia.tentatives (action, cle, resultat) values ('depot', left(p_cle, 80), 'recu') returning id into t;
  begin
    if (select count(*) from synthesia.tentatives where action = 'depot' and recu_le > now() - interval '10 minutes') > 60 then
      raise exception 'trop de dépôts récents, réessayez dans quelques minutes';
    end if;
    if p_type not in ('classique', 'syren') then raise exception 'type de demande inconnu'; end if;
    if p_cle is null or length(p_cle) < 8 or length(p_cle) > 80 then raise exception 'clé de dépôt invalide'; end if;
    if p_identite is null or length(p_identite) < 20 or length(p_identite) > 4000 then raise exception 'identité chiffrée absente ou invalide'; end if;
    if p_contenu is null or jsonb_typeof(p_contenu) <> 'object' or length(p_contenu::text) > 200000 then raise exception 'contenu invalide ou trop volumineux'; end if;

    select * into d from synthesia.demandes where cle_depot = p_cle;
    if found then
      perform synthesia.noter_tentative(t, 'deja_enregistree', d.ref);
      return jsonb_build_object('ok', true, 'deja', true, 'id', d.id, 'ref', d.ref, 'token', d.token);
    end if;

    r := synthesia.prochaine_ref();
    insert into synthesia.demandes (ref, type, cle_depot, identite_chiffree, contenu)
      values (r, p_type, p_cle, p_identite, p_contenu) returning * into d;
    insert into synthesia.versions (demande_id, numero) values (d.id, 1);
    insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'formateur', 'depot', 'Demande déposée.', 1);
    perform synthesia.noter_tentative(t, 'ok', r);
    return jsonb_build_object('ok', true, 'deja', false, 'id', d.id, 'ref', d.ref, 'token', d.token);
  exception when others then
    perform synthesia.noter_tentative(t, 'erreur', sqlerrm);
    return jsonb_build_object('ok', false, 'erreur', sqlerrm);
  end;
end; $$;

create or replace function public.sy_enregistrer_piece(p_token uuid, p_chemin text, p_nom text, p_taille bigint, p_type text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes;
begin
  select * into d from synthesia.demandes where token = p_token;
  if not found then return jsonb_build_object('ok', false, 'erreur', 'demande introuvable'); end if;
  if split_part(p_chemin, '/', 1) <> d.id::text or not prive.sy_piece_depot_autorise(p_chemin) then
    return jsonb_build_object('ok', false, 'erreur', 'dépôt de fichier non autorisé');
  end if;
  insert into synthesia.pieces (demande_id, version, chemin, nom, taille, type_mime)
    values (d.id, d.version, p_chemin, left(p_nom, 255), p_taille, left(p_type, 120))
    on conflict (chemin) do nothing;
  return jsonb_build_object('ok', true);
end; $$;

create or replace function public.sy_deposer_contact_robot(p_token uuid, p_contact text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(length(p_contact), 0) < 20 or length(p_contact) > 2000 then return false; end if;
  update synthesia.demandes set contact_robot = p_contact
   where token = p_token and contact_robot is null and depose_le > now() - interval '15 minutes';
  return found;
end; $$;

create or replace function public.sy_lire_suivi(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes;
begin
  select * into d from synthesia.demandes where token = p_token;
  if not found then return null; end if;
  return jsonb_build_object(
    'ref', d.ref, 'type', d.type, 'statut', d.statut, 'version', d.version, 'lien', d.lien,
    'contenu', d.contenu, 'depose_le', d.depose_le, 'anonymisee', d.anonymise_le is not null,
    'modifs_restantes', case when d.type = 'syren' then greatest(0, 2 - d.modifs_utilisees) end,
    'peut_valider', d.statut = 'validation',
    'peut_modifier', d.statut = 'validation' and (d.type = 'classique' or d.modifs_utilisees < 2),
    'peut_mettre_a_jour', d.statut = 'validee',
    'versions', coalesce((select jsonb_agg(jsonb_build_object('numero', v.numero, 'statut', v.statut, 'lien', v.lien,
                            'valide_le', v.valide_le, 'declarations', v.validation->'declarations', 'nom', v.validation->>'nom', 'fonction', v.validation->>'fonction', 'signe_le', v.validation->>'signe_le') order by v.numero)
                          from synthesia.versions v where v.demande_id = d.id), '[]'::jsonb),
    'historique', coalesce((select jsonb_agg(jsonb_build_object('quand', h.quand, 'acteur', h.acteur, 'evenement', h.evenement, 'texte', h.texte, 'version', h.version) order by h.quand)
                            from synthesia.historique h where h.demande_id = d.id), '[]'::jsonb)
  );
end; $$;

create or replace function public.sy_retour_formateur(p_token uuid, p_action text, p_donnees jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d synthesia.demandes; t bigint; remarques text := left(coalesce(p_donnees->>'remarques', ''), 10000);
begin
  insert into synthesia.tentatives (action, cle, resultat) values ('retour_' || left(coalesce(p_action, '?'), 20), left(p_token::text, 80), 'recu') returning id into t;
  begin
    select * into d from synthesia.demandes where token = p_token for update;
    if not found then raise exception 'demande introuvable'; end if;

    if p_action = 'validation' then
      if d.statut <> 'validation' then raise exception 'cette vidéo n''est pas en attente de validation'; end if;
      if coalesce(length(p_donnees->>'signature_chiffree'), 0) < 20 then raise exception 'signature absente'; end if;
      if coalesce(length(btrim(p_donnees->>'nom')), 0) < 2 then raise exception 'nom du signataire absent'; end if;
      update synthesia.versions set statut = 'remplacee' where demande_id = d.id and statut = 'validee' and numero <> d.version;
      update synthesia.versions set statut = 'validee', valide_le = now(), lien = d.lien,
        validation = jsonb_build_object('signature_chiffree', p_donnees->>'signature_chiffree', 'declarations', p_donnees->'declarations', 'signe_le', now(),
            'nom', left(btrim(p_donnees->>'nom'), 120), 'fonction', nullif(left(btrim(coalesce(p_donnees->>'fonction', '')), 160), ''))
        where demande_id = d.id and numero = d.version;
      update synthesia.demandes set statut = 'validee', derniere_validation_le = now() where id = d.id;
      insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'formateur', 'validation', 'Vidéo validée.', d.version);

    elsif p_action = 'modification' then
      if d.statut <> 'validation' then raise exception 'cette vidéo n''est pas en attente de validation'; end if;
      if d.type = 'syren' and d.modifs_utilisees >= 2 then raise exception 'quota de modifications atteint'; end if;
      if length(remarques) < 3 then raise exception 'remarques absentes'; end if;
      update synthesia.demandes set statut = 'modif', modifs_utilisees = d.modifs_utilisees + 1,
        contenu = d.contenu || synthesia.champs_modifiables(p_donnees->'champs') where id = d.id;
      insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'formateur', 'modification', remarques, d.version);

    elsif p_action = 'mise_a_jour' then
      if d.statut <> 'validee' then raise exception 'seule une vidéo validée peut être mise à jour'; end if;
      if length(remarques) < 3 then raise exception 'description de la mise à jour absente'; end if;
      update synthesia.demandes set statut = 'maj', version = d.version + 1,
        contenu = d.contenu || synthesia.champs_modifiables(p_donnees->'champs') where id = d.id;
      insert into synthesia.versions (demande_id, numero) values (d.id, d.version + 1);
      insert into synthesia.historique (demande_id, acteur, evenement, texte, version) values (d.id, 'formateur', 'mise_a_jour', remarques, d.version + 1);

    else
      raise exception 'action inconnue';
    end if;

    perform synthesia.noter_tentative(t, 'ok', d.ref);
    return jsonb_build_object('ok', true, 'ref', d.ref);
  exception when others then
    perform synthesia.noter_tentative(t, 'erreur', sqlerrm);
    return jsonb_build_object('ok', false, 'erreur', sqlerrm);
  end;
end; $$;

create or replace function public.sy_tableau_public()
returns table(ref text, type text, titre text, public_vise text, duree text, urgence text, statut text, version integer, depose_le timestamptz)
language sql stable security definer set search_path = '' as $$
  select d.ref, d.type, coalesce(d.contenu->>'titre', d.contenu->>'sujet'),
         coalesce(d.contenu->>'publicVise', d.contenu->>'publicTexte'), d.contenu->>'duree', d.contenu->>'urgence',
         d.statut, d.version, d.depose_le
  from synthesia.demandes d where not d.archive and d.statut <> 'supprimee' order by d.depose_le desc; $$;

create or replace function public.sy_reglages_publics() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'declarations', (select valeur->'__declarations' from synthesia.reglages where cle = 'modeles'),
    'reglages', (select jsonb_strip_nulls(jsonb_build_object(
        'signature', r->'signature', 'organisme', r->'organisme', 'entite', r->'entite',
        'responsableNom', r->'responsableNom', 'responsableFonction', r->'responsableFonction',
        'conservation', r->'conservation', 'contactDpo', r->'contactDpo', 'outilNom', r->'outilNom',
        'mentionLegale', r->'mentionLegale'))
      from (select valeur->'__reglages' as r from synthesia.reglages where cle = 'modeles') x),
    'cleRobot', (select jsonb_build_object('publique', valeur->>'publique', 'empreinte', valeur->>'empreinte') from synthesia.reglages where cle = 'cle_robot')); $$;

create or replace function public.sy_jeton_actuel(p_ancien text) returns uuid language sql stable security definer set search_path = '' as $$
  select token from synthesia.demandes where ancien_jeton = p_ancien and p_ancien is not null and length(p_ancien) between 3 and 100; $$;

revoke all on function public.sy_deposer_demande(text, text, text, jsonb), public.sy_enregistrer_piece(uuid, text, text, bigint, text),
  public.sy_deposer_contact_robot(uuid, text), public.sy_lire_suivi(uuid), public.sy_retour_formateur(uuid, text, jsonb),
  public.sy_tableau_public(), public.sy_reglages_publics(), public.sy_jeton_actuel(text) from public;
grant execute on function public.sy_deposer_demande(text, text, text, jsonb), public.sy_enregistrer_piece(uuid, text, text, bigint, text),
  public.sy_deposer_contact_robot(uuid, text), public.sy_lire_suivi(uuid), public.sy_retour_formateur(uuid, text, jsonb),
  public.sy_tableau_public(), public.sy_reglages_publics(), public.sy_jeton_actuel(text) to anon, authenticated;
revoke all on all functions in schema synthesia from public, anon, authenticated;
