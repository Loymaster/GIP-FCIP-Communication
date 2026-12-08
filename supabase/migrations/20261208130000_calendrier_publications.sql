-- Calendrier des publications au format du service communication (PDF
-- « Calendrier de Publications », 2e semestre 2026) : chaque jour de
-- publication porte une catégorie de la légende (DAVA/DABM, PMSG, CAFOC, PEI,
-- CFA-A, GIP FCIP ou Republication / plage mobilisable), une plateforme
-- (LinkedIn ou Instagram) et un repère « publication importante ».
-- Remplace public.publications_reseaux (vide, laissée en place : aucune
-- suppression dans les migrations).

create table if not exists public.calendrier_publications (
  id          uuid primary key default gen_random_uuid(),
  jour        date not null,
  plateforme  text not null check (plateforme in ('LinkedIn', 'Instagram')),
  categorie   text not null check (categorie in ('DAVA/DABM', 'PMSG', 'CAFOC', 'PEI', 'CFA-A', 'GIP FCIP', 'Republication')),
  importante  boolean not null default false,
  cree_le     timestamptz not null default now(),
  unique (jour, plateforme)
);
comment on table public.calendrier_publications is 'Calendrier des publications réseaux sociaux : catégorie de la légende par jour et par plateforme. Lecture publique.';

alter table public.calendrier_publications enable row level security;
revoke all on public.calendrier_publications from anon, authenticated;
grant select on public.calendrier_publications to anon, authenticated;
grant insert (jour, plateforme, categorie, importante), update (categorie, importante), delete
  on public.calendrier_publications to authenticated;

create policy "Lecture publique du calendrier des publications"
  on public.calendrier_publications for select to anon, authenticated using (true);
create policy "Ajout au calendrier des publications par les administrateurs"
  on public.calendrier_publications for insert to authenticated
  with check ((select prive.est_administrateur()));
create policy "Modification du calendrier des publications par les administrateurs"
  on public.calendrier_publications for update to authenticated
  using ((select prive.est_administrateur())) with check ((select prive.est_administrateur()));
create policy "Suppression dans le calendrier des publications par les administrateurs"
  on public.calendrier_publications for delete to authenticated
  using ((select prive.est_administrateur()));
