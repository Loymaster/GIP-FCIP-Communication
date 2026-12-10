-- Import de l'export LinkedIn (« Tous les posts ») depuis le tableau de bord :
-- date réelle de publication, texte du post, lien unique (clé de ré-import),
-- vues hors site et origine des relevés (un relevé importé par publication et
-- par date de relevé, remplacé à chaque ré-import du même jour).

alter table public.calendrier_publications
  add column if not exists publie_le date,
  add column if not exists texte text check (texte is null or length(texte) <= 3000);
comment on column public.calendrier_publications.publie_le is 'Date réelle de publication (date du post LinkedIn, heure de Paris), qui peut différer du jour prévu.';
comment on column public.calendrier_publications.texte is 'Début du texte de la publication (repris de l''export LinkedIn).';

grant insert (publie_le, texte), update (jour, publie_le, texte) on public.calendrier_publications to authenticated;

create unique index if not exists calendrier_publications_lien_unique
  on public.calendrier_publications (lien) where lien is not null;

alter table public.publications_mesures
  add column if not exists vues_hors_site integer check (vues_hors_site >= 0),
  add column if not exists source text not null default 'saisie' check (source in ('saisie', 'export_linkedin'));
comment on column public.publications_mesures.source is 'saisie : relevé saisi à la main ; export_linkedin : relevé importé depuis l''export LinkedIn.';
