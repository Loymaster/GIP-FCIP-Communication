-- Configuration des demandes de production (2026-12-11) : contenu du formulaire public et
-- modèles des mails du circuit, modifiables depuis l'espace administrateur
-- (Production de communication › Configuration). Lecture seule pour le rôle « consultation ».

create table if not exists public.configuration (
  cle text primary key check (cle in ('formulaire', 'courriels')),
  valeur jsonb not null,
  publique boolean not null default false,   -- lisible par le formulaire public (anonyme)
  modifie_le timestamptz not null default now(),
  modifie_par text
);
comment on table public.configuration is 'Réglages des demandes de production : formulaire (public) et modèles de mails (administrateurs).';
alter table public.configuration enable row level security;

-- Administrateur autorisé à modifier (chargé ou responsable, pas la consultation seule).
create or replace function prive.peut_gerer()
 returns boolean language sql stable security definer set search_path to ''
as $$ select coalesce(prive.role_courant() in ('charge', 'responsable'), false); $$;
revoke all on function prive.peut_gerer() from public, anon;
grant execute on function prive.peut_gerer() to authenticated;

create or replace function prive.configuration_avant_maj()
 returns trigger language plpgsql security definer set search_path to ''
as $$
declare k text;
begin
  new.cle := old.cle; new.publique := old.publique;
  new.modifie_le := now(); new.modifie_par := prive.nom_courant();
  if new.cle = 'formulaire' then
    foreach k in array array['services', 'supports', 'diffusion'] loop
      if jsonb_typeof(new.valeur -> k) is distinct from 'array' or jsonb_array_length(new.valeur -> k) = 0 then
        raise exception 'La liste « % » doit contenir au moins une valeur.', k using errcode = '22023';
      end if;
    end loop;
  end if;
  if pg_column_size(new.valeur) > 60000 then
    raise exception 'Configuration trop volumineuse.' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function prive.configuration_avant_maj() from public, anon, authenticated;
create trigger configuration_avant_maj before update on public.configuration
  for each row execute function prive.configuration_avant_maj();

grant select on public.configuration to anon, authenticated;
grant update (valeur) on public.configuration to authenticated;
create policy "Lecture du formulaire par tous" on public.configuration
  for select to anon, authenticated using (publique);
create policy "Lecture de la configuration par les administrateurs" on public.configuration
  for select to authenticated using ((select prive.est_administrateur()));
create policy "Modification de la configuration par le chargé et le responsable" on public.configuration
  for update to authenticated using ((select prive.peut_gerer())) with check ((select prive.peut_gerer()));

insert into public.configuration (cle, publique, valeur) values
('formulaire', true, jsonb_build_object(
  'introduction', 'Décrivez votre besoin : le service communication l''examine, puis revient vers vous. Comptez au moins trois semaines entre la demande et l''échéance pour un support imprimé.',
  'services', jsonb_build_array('CAFOC', 'DAVA', 'DABM', 'PMSG', 'PEI', 'CFA', 'GRETA', 'GIP FCIP'),
  'supports', jsonb_build_array('Affiche', 'Flyer / dépliant', 'Plaquette / brochure', 'Kakemono / roll-up', 'Visuel réseaux sociaux', 'Vidéo / motion design', 'Logo / identité visuelle', 'Signalétique', 'Objets promotionnels'),
  'autre_support', true,
  'diffusion', jsonb_build_array('Impression interne', 'Impression externe (imprimeur)', 'Réseaux sociaux', 'Site web GIP FCIP', 'Moodle / intranet', 'Emailing', 'Affichage dans les locaux', 'Salon / événement', 'Presse locale', 'Diffusion partenaires'),
  'delai_conseille_jours', 21,
  'confirmation', 'Le service communication a bien reçu votre demande « {objet} ». Il reviendra vers vous à l''adresse {email_demandeur}.'
)),
('courriels', false, jsonb_build_object(
  'signature', 'Le service communication du GIP FCIP de l''académie de Reims',
  'copie_nouvelle_demande', '[]'::jsonb,
  'modeles', jsonb_build_object(
    'nouvelle_demande', jsonb_build_object('actif', true,
      'sujet', 'Nouvelle demande {reference} : {objet}',
      'corps', E'Une nouvelle demande de production de communication a été déposée.\n\nRéférence : {reference}\nObjet : {objet}\nService : {service}\nDispositif : {dispositif}\nDemandeur : {demandeur} ({email_demandeur})\nSupports : {supports}\nÉchéance souhaitée : {echeance}{urgence}\n\nDonnez votre avis (favorable ou défavorable) depuis la fiche de la demande :\n{lien}'),
    'accuse_reception', jsonb_build_object('actif', false,
      'sujet', 'Votre demande {reference} est bien enregistrée',
      'corps', E'Bonjour,\n\nVotre demande de production de communication « {objet} » est bien enregistrée sous la référence {reference}.\n\nLe service communication l''examine et reviendra vers vous dès qu''une décision sera prise.\n\n{signature}'),
    'arbitrage', jsonb_build_object('actif', true,
      'sujet', 'Arbitrage à faire : {reference} : {objet}',
      'corps', E'Votre avis sur la demande {reference} « {objet} » est favorable, celui du chargé de communication est défavorable.\n\n{commentaires_charge}\n\nIl vous revient de valider ou de refuser la demande, et de décider si ces commentaires sont communiqués au demandeur :\n{lien}'),
    'validation', jsonb_build_object('actif', true,
      'sujet', 'Votre demande {reference} est validée',
      'corps', E'Bonjour,\n\nVotre demande de production de communication « {objet} » ({reference}) est validée et passe en production.\n\nÉchéance souhaitée : {echeance}\n\nLe service communication reviendra vers vous pour la conception et les relectures.\n\n{signature}'),
    'refus', jsonb_build_object('actif', true,
      'sujet', 'Votre demande {reference} n''a pas été retenue',
      'corps', E'Bonjour,\n\nVotre demande de production de communication « {objet} » ({reference}) n''a pas été retenue par le service communication du GIP FCIP.\n\n{motif}\n\n{commentaires_charge}\n\nPour toute question, vous pouvez répondre à ce message.\n\n{signature}')
  )
))
on conflict (cle) do nothing;

-- Listes du formulaire, pour le contrôle du dépôt anonyme.
create or replace function prive.liste_formulaire(p_cle text)
 returns text[] language sql stable security definer set search_path to ''
as $$
  select coalesce(array(select jsonb_array_elements_text(c.valeur -> p_cle)), '{}')
  from public.configuration c where c.cle = 'formulaire';
$$;
revoke all on function prive.liste_formulaire(text) from public;
grant usage on schema prive to anon;
grant execute on function prive.liste_formulaire(text) to anon, authenticated;

alter policy "Dépôt d'une demande par le formulaire public" on public.demandes
  with check (
    (statut = 'avis_en_attente'::statut_demande)
    and (service = any (prive.liste_formulaire('services')))
    and (supports <@ (prive.liste_formulaire('supports') || array['Autre support']))
    and (diffusion <@ prive.liste_formulaire('diffusion'))
    and ((cardinality(supports) >= 1) and (cardinality(supports) <= 30))
    and (char_length(demandeur_email) <= 200) and (char_length(dispositif) <= 200)
    and (char_length(description) <= 5000) and (char_length(autre_support) <= 200)
    and (char_length(public_cible) <= 500) and (char_length(quantite) <= 200)
    and (char_length(budget) <= 200) and (char_length(mentions) <= 2000)
    and (char_length(elements) <= 2000) and (char_length(contraintes) <= 2000)
    and ((echeance is null) or ((echeance >= current_date) and (echeance <= (current_date + 730))))
  );

-- Mails à partir des modèles.
create or replace function prive.emails_role(p_role text)
 returns text[] language sql stable security definer set search_path to ''
as $$
  select coalesce(array_agg(u.email), '{}') from public.administrateurs a join auth.users u on u.id = a.user_id
  where a.role = p_role and not a.lecture_seule and u.email is not null;
$$;

create or replace function prive.remplir_modele(p_texte text, d public.demandes, p_nature text)
 returns text language plpgsql stable security definer set search_path to ''
as $$
declare
  v_motif text := ''; v_com text := ''; t text := coalesce(p_texte, '');
  sig text := coalesce((select c.valeur ->> 'signature' from public.configuration c where c.cle = 'courriels'), '');
begin
  if p_nature = 'refus' then
    if d.motif_visible then v_motif := coalesce(nullif(btrim(d.decision_motif), ''), nullif(btrim(d.avis_resp_motif), ''), ''); end if;
    if d.commentaires_charge_visibles then v_com := coalesce(btrim(d.avis_charge_motif), ''); end if;
  elsif p_nature = 'arbitrage' then
    v_com := coalesce(btrim(d.avis_charge_motif), '');
  end if;
  t := replace(t, '{reference}', coalesce(d.reference, ''));
  t := replace(t, '{objet}', coalesce(d.objet, ''));
  t := replace(t, '{service}', coalesce(d.service, ''));
  t := replace(t, '{dispositif}', coalesce(nullif(btrim(d.dispositif), ''), 'non indiqué'));
  t := replace(t, '{demandeur}', coalesce(d.demandeur_nom, ''));
  t := replace(t, '{email_demandeur}', coalesce(d.demandeur_email, ''));
  t := replace(t, '{supports}', array_to_string(array_remove(d.supports, 'Autre support') || nullif(btrim(d.autre_support), ''), ', '));
  t := replace(t, '{echeance}', prive.date_fr(d.echeance));
  t := replace(t, '{urgence}', case when d.urgence = 'Urgente' then ' · URGENTE' else '' end);
  t := replace(t, '{lien}', prive.url_fiche(d.reference));
  t := replace(t, '{motif}', case when v_motif <> '' then 'Motif : ' || v_motif else '' end);
  t := replace(t, '{commentaires_charge}', case when v_com <> '' then 'Commentaires du chargé de communication : ' || v_com else '' end);
  t := replace(t, '{signature}', sig);
  return btrim(regexp_replace(t, E'\\n[ \\t]*\\n([ \\t]*\\n)+', E'\n\n', 'g'), E' \n');
end;
$$;

create or replace function prive.courriel_modele(p_nature text, p_demande uuid, p_destinataires text[])
 returns void language plpgsql security definer set search_path to ''
as $$
declare
  m jsonb := (select c.valeur -> 'modeles' -> p_nature from public.configuration c where c.cle = 'courriels');
  d public.demandes;
begin
  if m is null or not coalesce((m ->> 'actif')::boolean, false) then return; end if;
  select * into d from public.demandes where id = p_demande;
  if not found then return; end if;
  insert into public.courriels (demande_id, nature, destinataire, sujet, corps)
  select d.id, p_nature, e, prive.remplir_modele(m ->> 'sujet', d, p_nature), prive.remplir_modele(m ->> 'corps', d, p_nature)
  from (select distinct lower(btrim(x)) e from unnest(p_destinataires) x where x ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') s;
end;
$$;
revoke all on function prive.emails_role(text), prive.remplir_modele(text, public.demandes, text), prive.courriel_modele(text, uuid, text[]) from public, anon, authenticated;

create or replace function prive.demandes_apres_insertion()
 returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  perform prive.courriel_modele('nouvelle_demande', new.id,
    prive.emails_role('responsable') || prive.emails_role('charge')
    || coalesce((select array(select jsonb_array_elements_text(c.valeur -> 'copie_nouvelle_demande')) from public.configuration c where c.cle = 'courriels'), '{}'));
  perform prive.courriel_modele('accuse_reception', new.id, array[new.demandeur_email]);
  perform prive.journaliser(new.id, 'Demande déposée par ' || new.demandeur_nom);
  return null;
end;
$$;

create or replace function prive.courriel_validation(p_id uuid)
 returns void language plpgsql security definer set search_path to ''
as $$
begin
  perform prive.courriel_modele('validation', p_id, array[(select d.demandeur_email from public.demandes d where d.id = p_id)]);
end;
$$;

create or replace function prive.courriel_refus(p_id uuid)
 returns void language plpgsql security definer set search_path to ''
as $$
begin
  perform prive.courriel_modele('refus', p_id, array[(select d.demandeur_email from public.demandes d where d.id = p_id)]);
end;
$$;

create or replace function prive.appliquer_regles(p_id uuid)
 returns void language plpgsql security definer set search_path to ''
as $$
declare
  d public.demandes;
begin
  select * into d from public.demandes where id = p_id for update;
  if d.decision is not null then return; end if;

  if d.avis_resp = 'defavorable' then
    update public.demandes set decision = 'refusee', decision_le = now(), statut = 'refusee' where id = p_id;
    perform prive.journaliser(p_id, 'Demande refusée (avis défavorable du responsable)');
    perform prive.courriel_refus(p_id);
  elsif d.avis_resp = 'favorable' and d.avis_charge = 'favorable' then
    update public.demandes set decision = 'validee', decision_le = now(), statut = 'en_etude' where id = p_id;
    perform prive.journaliser(p_id, 'Demande validée (deux avis favorables)');
    perform prive.courriel_validation(p_id);
  elsif d.avis_resp = 'favorable' and d.avis_charge = 'defavorable' and d.arbitrage_demande_le is null then
    update public.demandes set arbitrage_demande_le = now() where id = p_id;
    perform prive.journaliser(p_id, 'Arbitrage du responsable demandé');
    perform prive.courriel_modele('arbitrage', p_id, prive.emails_role('responsable'));
  end if;
end;
$$;

-- Droits par défaut de Supabase restreints : lecture pour tous, modification de la seule valeur.
revoke insert, delete, truncate, references, trigger on public.configuration from anon, authenticated;
revoke update on public.configuration from anon, authenticated;
grant update (valeur) on public.configuration to authenticated;
