-- Plateforme communication · GIP FCIP de l'académie de Reims
-- Migration 4 : statuts de suivi demandés par le service (8 décembre 2026).
--   Avis en attente / Demande refusée / Demande en étude / Conception /
--   Révision / Diffusion / Archivé
-- Les valeurs existantes sont renommées (les demandes déjà déposées suivent).
-- « attente_tech » ne sert plus : l'avis du chargé est désormais une colonne
-- à part. Une valeur d'énumération ne peut pas être retirée sans recréer le
-- type ; une contrainte en interdit l'usage (migration 5).

alter type public.statut_demande rename value 'attente_resp' to 'avis_en_attente';
alter type public.statut_demande rename value 'validee' to 'en_etude';
alter type public.statut_demande add value if not exists 'conception' before 'archivee';
alter type public.statut_demande add value if not exists 'revision'   before 'archivee';
alter type public.statut_demande add value if not exists 'diffusion'  before 'archivee';
