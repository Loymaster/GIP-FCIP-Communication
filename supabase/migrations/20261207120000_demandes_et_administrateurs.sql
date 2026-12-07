-- Plateforme communication · GIP FCIP de l'académie de Reims
-- Migration 1 : demandes de production de communication et administrateurs.
--
-- Champs repris du formulaire « Demande de production de communication »
-- (document Word du service et version web de septembre 2026).
-- Circuit : avis du responsable de la communication (attente_resp), puis avis
-- technique du chargé de communication (attente_tech), puis décision.
--
-- Sécurité : RLS activée partout. Seuls les comptes inscrits dans
-- public.administrateurs lisent les demandes. Aucun accès anonyme pour
-- l'instant : le dépôt public de demandes viendra avec le formulaire.

-- ─────────────────────────── Statuts ───────────────────────────
create type public.statut_demande as enum (
  'attente_resp',   -- Avis du responsable attendu
  'attente_tech',   -- Avis technique attendu
  'validee',        -- Validée
  'refusee',        -- Non retenue
  'archivee'        -- Archivée
);

-- ─────────────────────────── Demandes ──────────────────────────
create sequence public.demandes_numero_seq;

create table public.demandes (
  id               uuid primary key default gen_random_uuid(),
  reference        text not null unique,

  -- Le demandeur
  demandeur_nom    text not null check (char_length(demandeur_nom) between 2 and 120),
  demandeur_email  text not null check (demandeur_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  service          text not null,          -- CAFOC, DAVA, DABM, PMSG, PEI, CFA, GRETA, GIP FCIP
  dispositif       text not null default '',

  -- La demande
  objet            text not null check (char_length(objet) between 3 and 300),
  description      text not null default '',
  supports         text[] not null default '{}',
  autre_support    text not null default '',
  diffusion        text[] not null default '{}',
  public_cible     text not null default '',
  quantite         text not null default '',
  echeance         date,                   -- échéance de réalisation souhaitée
  urgence          text not null default 'Normale' check (urgence in ('Normale', 'Urgente')),
  budget           text not null default '',
  mentions         text not null default '',
  elements         text not null default '',
  contraintes      text not null default '',

  -- Suivi
  statut           public.statut_demande not null default 'attente_resp',
  depose_le        timestamptz not null default now(),
  maj_le           timestamptz not null default now()
);

create index demandes_echeance_idx on public.demandes (echeance);
create index demandes_statut_idx   on public.demandes (statut);
create index demandes_service_idx  on public.demandes (service);

comment on table public.demandes is 'Demandes de production de communication (formulaire du service communication).';
comment on column public.demandes.echeance is 'Échéance de réalisation souhaitée : date affichée dans le calendrier administrateur.';

-- Référence lisible COM-AAAA-NNN, attribuée par la base (jamais par le client).
create or replace function public.demandes_avant_insertion()
returns trigger
language plpgsql
security definer  -- utilise la séquence sans en donner l'accès aux clients
set search_path = ''
as $$
begin
  new.reference := 'COM-' || to_char(now() at time zone 'Europe/Paris', 'YYYY') || '-'
                   || lpad(nextval('public.demandes_numero_seq')::text, 3, '0');
  new.depose_le := now();
  new.maj_le    := now();
  return new;
end;
$$;

create trigger demandes_avant_insertion
  before insert on public.demandes
  for each row execute function public.demandes_avant_insertion();

create or replace function public.demandes_avant_maj()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.reference := old.reference;
  new.depose_le := old.depose_le;
  new.maj_le    := now();
  return new;
end;
$$;

create trigger demandes_avant_maj
  before update on public.demandes
  for each row execute function public.demandes_avant_maj();

-- ──────────────────────── Administrateurs ──────────────────────
-- Un compte Supabase Auth n'est administrateur que s'il figure ici.
-- Ajout : par le tableau de bord Supabase (SQL), jamais depuis le site.
create table public.administrateurs (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  nom       text not null default '',
  fonction  text not null default '',
  ajoute_le timestamptz not null default now()
);

comment on table public.administrateurs is 'Comptes autorisés à ouvrir l''espace administrateur.';

-- Vrai si l'utilisateur connecté est administrateur.
-- security definer : lit administrateurs sans dépendre de ses propres règles.
create or replace function public.est_administrateur()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.administrateurs a where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.est_administrateur() from public, anon;
grant execute on function public.est_administrateur() to authenticated;

-- ───────────────────────────── RLS ─────────────────────────────
alter table public.demandes        enable row level security;
alter table public.administrateurs enable row level security;

-- Aucun droit pour les visiteurs anonymes à ce stade.
revoke all on public.demandes        from anon;
revoke all on public.administrateurs from anon;
revoke all on sequence public.demandes_numero_seq from anon, authenticated;

-- Les administrateurs lisent les demandes (calendrier). Pas d'écriture depuis
-- le site pour l'instant : les avis et changements de statut viendront ensuite.
revoke insert, update, delete, truncate on public.demandes from authenticated;
grant select on public.demandes to authenticated;

create policy "Lecture des demandes par les administrateurs"
  on public.demandes
  for select
  to authenticated
  using ((select public.est_administrateur()));

-- Chacun ne voit que sa propre ligne d'administrateur (nom affiché).
revoke insert, update, delete, truncate on public.administrateurs from authenticated;
grant select on public.administrateurs to authenticated;

create policy "Lecture de sa propre fiche administrateur"
  on public.administrateurs
  for select
  to authenticated
  using (user_id = (select auth.uid()));
