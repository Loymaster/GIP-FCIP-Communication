-- Le GIP FCIP publie uniquement sur LinkedIn et Instagram (dit par Loïs le 2026-12-08).
-- La contrainte d'origine (qui acceptait aussi Facebook) est laissée en place :
-- celle-ci, plus stricte, s'y ajoute (pas de suppression dans les migrations).
alter table public.publications_reseaux
  add constraint publications_reseaux_plateformes_gip
  check (plateforme in ('LinkedIn', 'Instagram'));
