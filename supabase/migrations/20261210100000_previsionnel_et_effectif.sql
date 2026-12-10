-- Calendrier des publications : distinguer le prévisionnel (plage attribuée)
-- et l'effectif (publication réellement publiée), demande de Loïs du 2026-12-10.
--   jour             : date de la plage prévue ; pour une publication hors prévision, date de publication.
--   prevue           : la ligne correspond à une plage du calendrier prévisionnel.
--   categorie_prevue : service à qui la plage était attribuée (prévisionnel).
--   categorie        : service qui a réellement publié (effectif) ; avant publication, égal au service prévu.
--   publie_le        : date réelle de publication (peut différer de jour).
alter table public.calendrier_publications
  add column if not exists prevue boolean not null default true,
  add column if not exists categorie_prevue text
    check (categorie_prevue is null or categorie_prevue in ('DAVA/DABM','PMSG','CAFOC','PEI','CFA-A','GIP FCIP','Republication'));

update public.calendrier_publications set categorie_prevue = categorie where prevue and categorie_prevue is null;

alter table public.calendrier_publications
  add constraint calendrier_publications_prevue_ou_publiee check (prevue or statut = 'publie'),
  add constraint calendrier_publications_service_prevu check (not prevue or categorie_prevue is not null);

grant insert (prevue, categorie_prevue), update (prevue, categorie_prevue) on public.calendrier_publications to authenticated;

comment on column public.calendrier_publications.prevue is 'Vrai si la ligne est une plage du calendrier prévisionnel ; faux pour une publication hors prévision.';
comment on column public.calendrier_publications.categorie_prevue is 'Service à qui la plage était attribuée dans le calendrier prévisionnel.';
comment on column public.calendrier_publications.categorie is 'Service qui publie réellement (calendrier effectif) ; égal au service prévu tant que rien n''est publié.';
