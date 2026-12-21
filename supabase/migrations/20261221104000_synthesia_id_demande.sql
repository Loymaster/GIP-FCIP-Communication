-- Synthesia : identifiant interne d'une demande à partir de son jeton de suivi (page de suivi, comme id_demande du v2).
-- Il sert de dossier pour les fichiers joints à une modification ou à une mise à jour : il n'est rendu que pendant
-- que le dépôt de fichiers est possible (statuts nouvelle, modif, maj ; contrôlé aussi par prive.sy_piece_depot_autorise).
create or replace function public.sy_id_demande(p_token uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from synthesia.demandes where token = p_token and statut in ('nouvelle', 'modif', 'maj'); $$;
revoke all on function public.sy_id_demande(uuid) from public;
grant execute on function public.sy_id_demande(uuid) to anon, authenticated;
