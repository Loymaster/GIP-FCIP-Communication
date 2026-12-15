-- Devis joints aux demandes de production (2026-12-15) : depuis la fiche d'une demande,
-- l'espace administrateur joint un ou plusieurs devis (PDF, image, Word, Excel, OpenDocument),
-- 10 Mo au plus par fichier.
-- Fichiers : compartiment privé Supabase Storage « devis », chemin <id de la demande>/<uuid>.<ext>
-- (nom ASCII ; le nom d'origine est gardé dans la table et sert au téléchargement).
-- Droits : tout administrateur consulte et télécharge ; seuls le chargé et le responsable
-- joignent, modifient (fournisseur, montant) et retirent (prive.peut_gerer) : la consultation
-- seule ne fait que lire. Rien n'est ouvert aux visiteurs anonymes.
-- Écrite sans aucune suppression (ni drop).

-- ── Compartiment privé ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('devis', 'devis', false, 10485760, array[
  'application/pdf',
  'image/png', 'image/jpeg', 'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet'
])
on conflict (id) do nothing;

-- ── Table des devis ──
create table if not exists public.demandes_devis (
  id uuid primary key default gen_random_uuid(),
  demande_id uuid not null references public.demandes (id) on delete cascade,
  chemin text not null unique,
  nom_fichier text not null check (char_length(btrim(nom_fichier)) between 1 and 200),
  type_mime text not null check (char_length(type_mime) <= 120),
  taille bigint not null check (taille > 0 and taille <= 10485760),
  fournisseur text check (fournisseur is null or char_length(fournisseur) <= 120),
  montant numeric(12, 2) check (montant is null or (montant >= 0 and montant < 10000000)),
  ajoute_le timestamptz not null default now(),
  ajoute_par text,
  constraint demandes_devis_chemin_valide check (
    chemin ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{1,5}$'
    and split_part(chemin, '/', 1) = demande_id::text)
);
comment on table public.demandes_devis is 'Devis joints aux demandes de production (fichiers dans le compartiment Storage « devis »).';
create index if not exists demandes_devis_demande_idx on public.demandes_devis (demande_id, ajoute_le);
alter table public.demandes_devis enable row level security;

revoke all on public.demandes_devis from anon, authenticated;
grant select, delete on public.demandes_devis to authenticated;
grant insert (demande_id, chemin, nom_fichier, type_mime, taille, fournisseur, montant) on public.demandes_devis to authenticated;
grant update (fournisseur, montant) on public.demandes_devis to authenticated;

create policy "Lecture des devis par les administrateurs"
  on public.demandes_devis for select to authenticated
  using ((select prive.est_administrateur()));
create policy "Ajout de devis par le chargé et le responsable"
  on public.demandes_devis for insert to authenticated
  with check ((select prive.peut_gerer()));
create policy "Modification des devis par le chargé et le responsable"
  on public.demandes_devis for update to authenticated
  using ((select prive.peut_gerer())) with check ((select prive.peut_gerer()));
create policy "Suppression des devis par le chargé et le responsable"
  on public.demandes_devis for delete to authenticated
  using ((select prive.peut_gerer()));

-- Avant écriture : auteur et date posés par la base ; le fichier doit déjà être déposé ;
-- seuls le fournisseur et le montant changent ensuite.
create or replace function prive.devis_avant_ecriture()
 returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if tg_op = 'INSERT' then
    new.nom_fichier := btrim(new.nom_fichier);
    new.ajoute_le := now();
    new.ajoute_par := prive.nom_courant();
    if not exists (select 1 from storage.objects o where o.bucket_id = 'devis' and o.name = new.chemin) then
      raise exception 'Le fichier du devis est introuvable : déposez-le avant de l''enregistrer.' using errcode = '23503';
    end if;
  else
    new.id := old.id; new.demande_id := old.demande_id; new.chemin := old.chemin;
    new.nom_fichier := old.nom_fichier; new.type_mime := old.type_mime; new.taille := old.taille;
    new.ajoute_le := old.ajoute_le; new.ajoute_par := old.ajoute_par;
  end if;
  new.fournisseur := nullif(btrim(coalesce(new.fournisseur, '')), '');
  return new;
end;
$$;
revoke all on function prive.devis_avant_ecriture() from public, anon, authenticated;

create trigger devis_avant_ecriture
  before insert or update on public.demandes_devis
  for each row execute function prive.devis_avant_ecriture();

-- Journal de la demande (pas lors de la suppression de la demande elle-même).
create or replace function prive.devis_journal()
 returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if tg_op = 'INSERT' then
    perform prive.journaliser(new.demande_id, 'Devis joint : ' || new.nom_fichier);
  elsif exists (select 1 from public.demandes d where d.id = old.demande_id) then
    perform prive.journaliser(old.demande_id, 'Devis retiré : ' || old.nom_fichier);
  end if;
  return null;
end;
$$;
revoke all on function prive.devis_journal() from public, anon, authenticated;

create trigger devis_journal
  after insert or delete on public.demandes_devis
  for each row execute function prive.devis_journal();

-- ── Règles d'accès aux fichiers du compartiment « devis » ──
-- Dépôt : le premier dossier du chemin doit être une demande existante.
create policy "Devis : lecture par les administrateurs"
  on storage.objects for select to authenticated
  using (bucket_id = 'devis' and (select prive.est_administrateur()));
create policy "Devis : dépôt par le chargé et le responsable"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'devis' and (select prive.peut_gerer())
    and exists (select 1 from public.demandes d where d.id::text = (storage.foldername(name))[1]));
create policy "Devis : suppression par le chargé et le responsable"
  on storage.objects for delete to authenticated
  using (bucket_id = 'devis' and (select prive.peut_gerer()));
