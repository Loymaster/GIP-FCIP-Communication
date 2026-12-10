-- Plateforme communication · GIP FCIP de l'académie de Reims
-- Annuaire : personnes et standards des services, à mettre dans un téléphone
-- (QR code, fichier .vcf) depuis la page publique outils/annuaire/.
--
-- Aucune lecture anonyme : la page publique passe par la fonction Edge
-- « annuaire », qui ne renvoie les contacts qu'avec le code d'accès (table
-- annuaire_reglages, modifiable par les administrateurs). Le public ne voit le
-- portable que par « portable_public », rempli par la base seulement si la
-- fiche est marquée « portable diffusable ». Les administrateurs voient et
-- modifient tout.

create table if not exists public.annuaire_contacts (
  id uuid primary key default gen_random_uuid(),
  numero integer generated always as identity unique,
  type text not null default 'personne' check (type in ('personne', 'standard')),
  civilite text check (civilite is null or civilite in ('M.', 'Mme')),
  prenom text,
  nom text not null check (length(trim(nom)) > 0),
  service text,
  fonction text,
  site text,
  email text,
  email2 text,
  fixe text,
  portable text,
  fax text,
  portable_diffusable boolean not null default false,
  portable_public text,
  fictif boolean not null default false,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);

create or replace function prive.annuaire_avant_ecriture()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.portable_public := case when new.portable_diffusable then nullif(trim(new.portable), '') end;
  new.modifie_le := now();
  return new;
end $$;
revoke all on function prive.annuaire_avant_ecriture() from public, anon, authenticated;

create trigger annuaire_avant_ecriture
  before insert or update on public.annuaire_contacts
  for each row execute function prive.annuaire_avant_ecriture();

alter table public.annuaire_contacts enable row level security;
revoke all on public.annuaire_contacts from anon, authenticated;
grant select, insert, update, delete on public.annuaire_contacts to authenticated;

create policy "Lecture de l'annuaire par les administrateurs"
  on public.annuaire_contacts for select to authenticated
  using ((select prive.est_administrateur()));
create policy "Ajout dans l'annuaire par les administrateurs"
  on public.annuaire_contacts for insert to authenticated
  with check ((select prive.est_administrateur()));
create policy "Modification de l'annuaire par les administrateurs"
  on public.annuaire_contacts for update to authenticated
  using ((select prive.est_administrateur())) with check ((select prive.est_administrateur()));
create policy "Suppression dans l'annuaire par les administrateurs"
  on public.annuaire_contacts for delete to authenticated
  using ((select prive.est_administrateur()));

-- Code d'accès à la page publique (une seule ligne).
create table if not exists public.annuaire_reglages (
  id boolean primary key default true check (id),
  code_acces text not null check (length(code_acces) between 4 and 32),
  modifie_le timestamptz not null default now()
);
alter table public.annuaire_reglages enable row level security;
revoke all on public.annuaire_reglages from anon, authenticated;
grant select, update (code_acces, modifie_le) on public.annuaire_reglages to authenticated;
create policy "Lecture du code par les administrateurs"
  on public.annuaire_reglages for select to authenticated
  using ((select prive.est_administrateur()));
create policy "Modification du code par les administrateurs"
  on public.annuaire_reglages for update to authenticated
  using ((select prive.est_administrateur())) with check ((select prive.est_administrateur()));
insert into public.annuaire_reglages (id, code_acces) values (true, 'GIPREIMS') on conflict (id) do nothing;
