-- Suivi des publications : lien vers la publication (public), statut publié /
-- non publié, et relevés de performance datés (administrateurs seulement).

alter table public.calendrier_publications
  add column if not exists lien text check (lien is null or (lien ~ '^https://' and length(lien) <= 500)),
  add column if not exists statut text not null default 'non_publie' check (statut in ('publie', 'non_publie'));

grant insert (lien, statut), update (lien, statut) on public.calendrier_publications to authenticated;

create table if not exists public.publications_mesures (
  id               uuid primary key default gen_random_uuid(),
  publication_id   uuid not null references public.calendrier_publications(id) on delete cascade,
  releve_le        date not null default current_date,
  impressions      integer check (impressions >= 0),
  vues             integer check (vues >= 0),
  clics            integer check (clics >= 0),
  taux_clics       numeric(6,2) check (taux_clics between 0 and 100),
  reactions        integer check (reactions >= 0),
  commentaires     integer check (commentaires >= 0),
  partages         integer check (partages >= 0),
  enregistrements  integer check (enregistrements >= 0),
  taux_engagement  numeric(6,2) check (taux_engagement between 0 and 100),
  abonnes_gagnes   integer check (abonnes_gagnes >= 0),
  note             text check (length(note) <= 500),
  cree_le          timestamptz not null default now()
);
comment on table public.publications_mesures is 'Relevés de performance d''une publication, datés du jour où ils sont saisis. Administrateurs seulement.';
create index if not exists publications_mesures_publication on public.publications_mesures (publication_id, releve_le);

alter table public.publications_mesures enable row level security;
revoke all on public.publications_mesures from anon, authenticated;
grant select, insert, delete on public.publications_mesures to authenticated;

create policy "Lecture des mesures par les administrateurs"
  on public.publications_mesures for select to authenticated using ((select prive.est_administrateur()));
create policy "Ajout de mesures par les administrateurs"
  on public.publications_mesures for insert to authenticated with check ((select prive.est_administrateur()));
create policy "Suppression de mesures par les administrateurs"
  on public.publications_mesures for delete to authenticated using ((select prive.est_administrateur()));
