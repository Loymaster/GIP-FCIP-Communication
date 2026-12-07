-- Plateforme communication · GIP FCIP de l'académie de Reims
-- Migration 2 : aucune fonction SECURITY DEFINER appelable par l'API
-- (alertes 0028 et 0029 du conseiller de sécurité Supabase).
-- Écrite sans aucune suppression (ni drop) : la règle RLS est modifiée en
-- place et l'ancienne fonction publique n'est plus exécutable par personne.
-- Le site vérifie le statut d'administrateur en lisant sa propre ligne de
-- public.administrateurs ; la fonction ne sert qu'aux règles RLS.

create schema if not exists prive;
revoke all on schema prive from public, anon;
grant usage on schema prive to authenticated;

create or replace function prive.est_administrateur()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.administrateurs a where a.user_id = (select auth.uid()));
$$;
revoke all on function prive.est_administrateur() from public, anon;
grant execute on function prive.est_administrateur() to authenticated;

alter policy "Lecture des demandes par les administrateurs" on public.demandes
  using ((select prive.est_administrateur()));

revoke all on function public.est_administrateur() from public, anon, authenticated;
revoke all on function public.demandes_avant_insertion() from public, anon, authenticated;
revoke all on function public.demandes_avant_maj() from public, anon, authenticated;
