-- Plateforme communication · GIP FCIP de l'académie de Reims
-- Migration 5 : circuit de validation des demandes, journal, file de mails,
-- calendrier des publications sur les réseaux sociaux.
--
-- Circuit (défini par le service le 8 décembre 2026) :
--   1. Dépôt du formulaire : mail au responsable et au chargé de communication.
--   2. Chacun donne son avis : favorable ou défavorable. Le motif est
--      facultatif pour le responsable, obligatoire pour un avis défavorable
--      du chargé.
--   3. Règles :
--      a. Responsable défavorable : son avis prime, la demande est refusée ;
--         mail au demandeur, avec le motif si le responsable le décide.
--      b. Responsable favorable, chargé défavorable : mail au responsable,
--         qui tranche (validée ou refusée) et décide d'afficher ou non son
--         motif et les commentaires du chargé.
--      c. Deux avis favorables, ou validation par le responsable : demande
--         validée (« en étude ») ; mail de validation au demandeur.
--   4. Suivi de production : en étude, conception, révision, diffusion, archivé.
--
-- Toutes les écritures passent par des fonctions qui vérifient le rôle de
-- l'appelant : aucun droit UPDATE direct sur les demandes. Aucun « drop ».

-- ───────────────────────── Rôles ─────────────────────────
alter table public.administrateurs
  add column if not exists role text not null default 'charge'
  check (role in ('responsable', 'charge'));

comment on column public.administrateurs.role is 'responsable : responsable de la communication (avis qui prime, arbitrage) ; charge : chargé de communication.';

create or replace function prive.role_courant()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select a.role from public.administrateurs a where a.user_id = (select auth.uid());
$$;

create or replace function prive.nom_courant()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select a.nom from public.administrateurs a where a.user_id = (select auth.uid());
$$;

-- ───────────────────────── Avis et décision ─────────────────────────
alter table public.demandes
  add column if not exists avis_resp text not null default 'en_attente'
    check (avis_resp in ('en_attente', 'favorable', 'defavorable')),
  add column if not exists avis_resp_motif text not null default '',
  add column if not exists avis_resp_le timestamptz,
  add column if not exists avis_charge text not null default 'en_attente'
    check (avis_charge in ('en_attente', 'favorable', 'defavorable')),
  add column if not exists avis_charge_motif text not null default '',
  add column if not exists avis_charge_le timestamptz,
  add column if not exists arbitrage_demande_le timestamptz,
  add column if not exists decision text check (decision in ('validee', 'refusee')),
  add column if not exists decision_le timestamptz,
  add column if not exists decision_motif text not null default '',
  add column if not exists motif_visible boolean not null default false,
  add column if not exists commentaires_charge_visibles boolean not null default false;

alter table public.demandes
  add constraint demandes_statut_en_service check (statut <> 'attente_tech'),
  add constraint demandes_motif_charge_obligatoire
    check (avis_charge <> 'defavorable' or char_length(btrim(avis_charge_motif)) > 0);

comment on column public.demandes.motif_visible is 'Le responsable a choisi de communiquer son motif de refus au demandeur.';
comment on column public.demandes.commentaires_charge_visibles is 'Le responsable a choisi de communiquer les commentaires du chargé au demandeur (arbitrage).';

-- Dépôt : statut et avis toujours remis à l'état initial.
create or replace function public.demandes_avant_insertion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.reference := 'COM-' || to_char(now() at time zone 'Europe/Paris', 'YYYY') || '-'
                   || lpad(nextval('public.demandes_numero_seq')::text, 3, '0');
  new.statut      := 'avis_en_attente';
  new.avis_resp   := 'en_attente';
  new.avis_charge := 'en_attente';
  new.decision    := null;
  new.depose_le   := now();
  new.maj_le      := now();
  return new;
end;
$$;
revoke execute on function public.demandes_avant_insertion() from public, anon, authenticated;

-- ───────────────────────── Journal ─────────────────────────
create table if not exists public.demandes_journal (
  id          bigint generated always as identity primary key,
  demande_id  uuid not null references public.demandes (id) on delete cascade,
  le          timestamptz not null default now(),
  auteur      text not null default '',
  action      text not null
);
create index if not exists demandes_journal_demande_idx on public.demandes_journal (demande_id, le);
alter table public.demandes_journal enable row level security;
revoke all on public.demandes_journal from anon, authenticated;
grant select on public.demandes_journal to authenticated;
create policy "Lecture du journal par les administrateurs"
  on public.demandes_journal for select to authenticated
  using ((select prive.est_administrateur()));

-- ───────────────────────── File de mails ─────────────────────────
-- Les mails sont préparés ici ; une fonction Edge les envoie (service d'envoi
-- externe). Sans service branché, ils restent « en_attente ».
create table if not exists public.courriels (
  id           bigint generated always as identity primary key,
  demande_id   uuid references public.demandes (id) on delete set null,
  nature       text not null,             -- nouvelle_demande, arbitrage, refus, validation
  destinataire text not null,
  sujet        text not null,
  corps        text not null,             -- texte brut ; mise en forme par la fonction d'envoi
  statut       text not null default 'en_attente' check (statut in ('en_attente', 'envoye', 'erreur')),
  tentatives   int not null default 0,
  erreur       text not null default '',
  cree_le      timestamptz not null default now(),
  envoye_le    timestamptz
);
create index if not exists courriels_statut_idx on public.courriels (statut, cree_le);
alter table public.courriels enable row level security;
revoke all on public.courriels from anon, authenticated;
grant select on public.courriels to authenticated;
create policy "Lecture des mails par les administrateurs"
  on public.courriels for select to authenticated
  using ((select prive.est_administrateur()));

create or replace function prive.url_fiche(p_reference text)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'https://loymaster.github.io/GIP-FCIP-Communication/admin/tableau-de-bord.html#' || p_reference;
$$;

create or replace function prive.date_fr(p date)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p is null then 'non indiquée' else to_char(p, 'DD/MM/YYYY') end;
$$;

-- Un mail par administrateur du rôle demandé (adresse de son compte).
create or replace function prive.courriel_au_role(p_role text, p_demande uuid, p_nature text, p_sujet text, p_corps text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.courriels (demande_id, nature, destinataire, sujet, corps)
  select p_demande, p_nature, u.email, p_sujet, p_corps
  from public.administrateurs a
  join auth.users u on u.id = a.user_id
  where a.role = p_role and u.email is not null;
end;
$$;

create or replace function prive.journaliser(p_demande uuid, p_action text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.demandes_journal (demande_id, auteur, action)
  values (p_demande, coalesce(prive.nom_courant(), 'Formulaire public'), p_action);
$$;

-- Mails au dépôt d'une demande.
create or replace function prive.demandes_apres_insertion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sujet text := 'Nouvelle demande ' || new.reference || ' : ' || new.objet;
  v_corps text;
begin
  v_corps := 'Une nouvelle demande de production de communication a été déposée.' || E'\n\n'
    || 'Référence : ' || new.reference || E'\n'
    || 'Objet : ' || new.objet || E'\n'
    || 'Service : ' || new.service || coalesce(nullif(' · ' || new.dispositif, ' · '), '') || E'\n'
    || 'Demandeur : ' || new.demandeur_nom || ' (' || new.demandeur_email || ')' || E'\n'
    || 'Supports : ' || array_to_string(new.supports, ', ') || E'\n'
    || 'Échéance souhaitée : ' || prive.date_fr(new.echeance)
    || case when new.urgence = 'Urgente' then ' · URGENTE' else '' end || E'\n\n'
    || 'Donnez votre avis (favorable ou défavorable) depuis la fiche de la demande :' || E'\n'
    || prive.url_fiche(new.reference);
  perform prive.courriel_au_role('responsable', new.id, 'nouvelle_demande', v_sujet, v_corps);
  perform prive.courriel_au_role('charge', new.id, 'nouvelle_demande', v_sujet, v_corps);
  perform prive.journaliser(new.id, 'Demande déposée par ' || new.demandeur_nom);
  return null;
end;
$$;

create trigger demandes_apres_insertion
  after insert on public.demandes
  for each row execute function prive.demandes_apres_insertion();

-- Mails au demandeur.
create or replace function prive.courriel_refus(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.demandes;
  v_corps text;
begin
  select * into d from public.demandes where id = p_id;
  v_corps := 'Bonjour,' || E'\n\n'
    || 'Votre demande de production de communication « ' || d.objet || ' » (' || d.reference
    || ') n''a pas été retenue par le service communication du GIP FCIP.' || E'\n';
  if d.motif_visible then
    if char_length(btrim(d.decision_motif)) > 0 then
      v_corps := v_corps || E'\nMotif : ' || d.decision_motif || E'\n';
    elsif char_length(btrim(d.avis_resp_motif)) > 0 then
      v_corps := v_corps || E'\nMotif : ' || d.avis_resp_motif || E'\n';
    end if;
  end if;
  if d.commentaires_charge_visibles and char_length(btrim(d.avis_charge_motif)) > 0 then
    v_corps := v_corps || E'\nCommentaires du chargé de communication : ' || d.avis_charge_motif || E'\n';
  end if;
  v_corps := v_corps || E'\nPour toute question, vous pouvez répondre à ce message.' || E'\n\n'
    || 'Le service communication du GIP FCIP de l''académie de Reims';
  insert into public.courriels (demande_id, nature, destinataire, sujet, corps)
  values (d.id, 'refus', d.demandeur_email, 'Votre demande ' || d.reference || ' n''a pas été retenue', v_corps);
end;
$$;

create or replace function prive.courriel_validation(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.demandes;
begin
  select * into d from public.demandes where id = p_id;
  insert into public.courriels (demande_id, nature, destinataire, sujet, corps)
  values (d.id, 'validation', d.demandeur_email, 'Votre demande ' || d.reference || ' est validée',
    'Bonjour,' || E'\n\n'
    || 'Votre demande de production de communication « ' || d.objet || ' » (' || d.reference
    || ') est validée et passe en production.' || E'\n\n'
    || 'Échéance souhaitée : ' || prive.date_fr(d.echeance) || E'\n\n'
    || 'Le service communication reviendra vers vous pour la conception et les relectures.' || E'\n\n'
    || 'Le service communication du GIP FCIP de l''académie de Reims');
end;
$$;

-- Application des règles après chaque avis.
create or replace function prive.appliquer_regles(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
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
    perform prive.courriel_au_role('responsable', p_id, 'arbitrage',
      'Arbitrage à faire : ' || d.reference || ' : ' || d.objet,
      'Votre avis sur la demande ' || d.reference || ' « ' || d.objet || ' » est favorable, '
      || 'celui du chargé de communication est défavorable.' || E'\n\n'
      || 'Commentaires du chargé : ' || d.avis_charge_motif || E'\n\n'
      || 'Il vous revient de valider ou de refuser la demande, et de décider si ces commentaires '
      || 'sont communiqués au demandeur :' || E'\n'
      || prive.url_fiche(d.reference));
  end if;
end;
$$;

-- ───────────────────────── Fonctions appelées par le site ─────────────────────────
create or replace function public.donner_avis(
  p_demande uuid,
  p_avis text,
  p_motif text default '',
  p_motif_visible boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := prive.role_courant();
  d public.demandes;
  v_motif text := btrim(coalesce(p_motif, ''));
begin
  if v_role is null then
    raise exception 'Accès réservé aux administrateurs.' using errcode = '42501';
  end if;
  if p_avis not in ('favorable', 'defavorable') then
    raise exception 'Avis inconnu.' using errcode = '22023';
  end if;
  if char_length(v_motif) > 2000 then
    raise exception 'Motif trop long (2 000 caractères au plus).' using errcode = '22023';
  end if;
  select * into d from public.demandes where id = p_demande for update;
  if not found then
    raise exception 'Demande introuvable.' using errcode = 'P0002';
  end if;
  if d.decision is not null then
    raise exception 'La décision est déjà prise pour cette demande.' using errcode = '55000';
  end if;

  if v_role = 'charge' then
    if p_avis = 'defavorable' and v_motif = '' then
      raise exception 'Un avis défavorable du chargé doit être motivé.' using errcode = '22023';
    end if;
    update public.demandes
       set avis_charge = p_avis, avis_charge_motif = v_motif, avis_charge_le = now()
     where id = p_demande;
    perform prive.journaliser(p_demande, 'Avis du chargé : ' || p_avis);
  else
    update public.demandes
       set avis_resp = p_avis, avis_resp_motif = v_motif, avis_resp_le = now(),
           motif_visible = (p_avis = 'defavorable' and coalesce(p_motif_visible, false) and v_motif <> '')
     where id = p_demande;
    perform prive.journaliser(p_demande, 'Avis du responsable : ' || p_avis);
  end if;

  perform prive.appliquer_regles(p_demande);
end;
$$;

create or replace function public.arbitrer(
  p_demande uuid,
  p_decision text,
  p_motif text default '',
  p_motif_visible boolean default false,
  p_commentaires_charge_visibles boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.demandes;
  v_motif text := btrim(coalesce(p_motif, ''));
begin
  if prive.role_courant() is distinct from 'responsable' then
    raise exception 'L''arbitrage revient au responsable de la communication.' using errcode = '42501';
  end if;
  if p_decision not in ('validee', 'refusee') then
    raise exception 'Décision inconnue.' using errcode = '22023';
  end if;
  if char_length(v_motif) > 2000 then
    raise exception 'Motif trop long (2 000 caractères au plus).' using errcode = '22023';
  end if;
  select * into d from public.demandes where id = p_demande for update;
  if not found then
    raise exception 'Demande introuvable.' using errcode = 'P0002';
  end if;
  if d.decision is not null then
    raise exception 'La décision est déjà prise pour cette demande.' using errcode = '55000';
  end if;
  if not (d.avis_resp = 'favorable' and d.avis_charge = 'defavorable') then
    raise exception 'Pas d''arbitrage à faire pour cette demande.' using errcode = '55000';
  end if;

  if p_decision = 'validee' then
    update public.demandes
       set decision = 'validee', decision_le = now(), decision_motif = v_motif, statut = 'en_etude'
     where id = p_demande;
    perform prive.journaliser(p_demande, 'Demande validée par arbitrage du responsable');
    perform prive.courriel_validation(p_demande);
  else
    update public.demandes
       set decision = 'refusee', decision_le = now(), decision_motif = v_motif, statut = 'refusee',
           motif_visible = coalesce(p_motif_visible, false) and v_motif <> '',
           commentaires_charge_visibles = coalesce(p_commentaires_charge_visibles, false)
     where id = p_demande;
    perform prive.journaliser(p_demande, 'Demande refusée par arbitrage du responsable');
    perform prive.courriel_refus(p_demande);
  end if;
end;
$$;

create or replace function public.changer_statut(p_demande uuid, p_statut public.statut_demande)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.demandes;
  v_libelle text;
begin
  if prive.role_courant() is null then
    raise exception 'Accès réservé aux administrateurs.' using errcode = '42501';
  end if;
  select * into d from public.demandes where id = p_demande for update;
  if not found then
    raise exception 'Demande introuvable.' using errcode = 'P0002';
  end if;
  if d.decision is null then
    raise exception 'Les avis sont encore attendus pour cette demande.' using errcode = '55000';
  end if;
  if d.decision = 'validee' and p_statut not in ('en_etude', 'conception', 'revision', 'diffusion', 'archivee') then
    raise exception 'Étape impossible pour une demande validée.' using errcode = '22023';
  end if;
  if d.decision = 'refusee' and p_statut not in ('refusee', 'archivee') then
    raise exception 'Une demande refusée ne peut qu''être archivée.' using errcode = '22023';
  end if;
  if d.statut = p_statut then return; end if;
  update public.demandes set statut = p_statut where id = p_demande;
  v_libelle := case p_statut
    when 'en_etude' then 'Demande en étude' when 'conception' then 'Conception'
    when 'revision' then 'Révision' when 'diffusion' then 'Diffusion'
    when 'archivee' then 'Archivé' when 'refusee' then 'Demande refusée' else p_statut::text end;
  perform prive.journaliser(p_demande, 'Étape : ' || v_libelle);
end;
$$;

revoke execute on function public.donner_avis(uuid, text, text, boolean) from public, anon;
revoke execute on function public.arbitrer(uuid, text, text, boolean, boolean) from public, anon;
revoke execute on function public.changer_statut(uuid, public.statut_demande) from public, anon;
grant execute on function public.donner_avis(uuid, text, text, boolean) to authenticated;
grant execute on function public.arbitrer(uuid, text, text, boolean, boolean) to authenticated;
grant execute on function public.changer_statut(uuid, public.statut_demande) to authenticated;

revoke execute on all functions in schema prive from public, anon, authenticated;
grant execute on function prive.est_administrateur() to authenticated;

-- ───────────────────────── Publications sur les réseaux sociaux ─────────────────────────
create table if not exists public.publications_reseaux (
  id          uuid primary key default gen_random_uuid(),
  jour        date not null,
  plateforme  text not null check (plateforme in ('LinkedIn', 'Instagram', 'Facebook')),
  service     text not null check (service in ('CAFOC', 'DAVA', 'DABM', 'PMSG', 'PEI', 'CFA', 'GRETA', 'GIP FCIP')),
  cree_le     timestamptz not null default now(),
  unique (jour, plateforme)
);
comment on table public.publications_reseaux is 'Plages de publication réservées : tel jour, tel service publie sur telle plateforme. Lecture publique.';

alter table public.publications_reseaux enable row level security;
revoke all on public.publications_reseaux from anon, authenticated;
grant select on public.publications_reseaux to anon, authenticated;
grant insert (jour, plateforme, service), update (service), delete on public.publications_reseaux to authenticated;

create policy "Lecture publique des publications"
  on public.publications_reseaux for select to anon, authenticated using (true);
create policy "Ajout de publications par les administrateurs"
  on public.publications_reseaux for insert to authenticated
  with check ((select prive.est_administrateur()));
create policy "Modification des publications par les administrateurs"
  on public.publications_reseaux for update to authenticated
  using ((select prive.est_administrateur())) with check ((select prive.est_administrateur()));
create policy "Suppression des publications par les administrateurs"
  on public.publications_reseaux for delete to authenticated
  using ((select prive.est_administrateur()));
