-- Statut des devis d'une demande (2026-12-15, demande de Loïs) : colonne « Devis » du tableau
-- avec l'évolution Non demandé → En attente → Reçu, ou NC (non concerné).
-- Modifiable par le chargé et le responsable seulement (fonction changer_statut_devis) ;
-- joindre un devis passe automatiquement la demande à « Reçu ». Le formulaire public ne
-- peut pas renseigner la colonne (ses droits d'insertion sont limités à ses champs).

alter table public.demandes add column if not exists devis_statut text not null default 'non_demande';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'demandes_devis_statut_valide') then
    alter table public.demandes add constraint demandes_devis_statut_valide
      check (devis_statut in ('non_demande', 'en_attente', 'recu', 'nc'));
  end if;
end $$;

create or replace function prive.libelle_devis(p text)
 returns text language sql immutable set search_path to ''
as $$ select case p when 'non_demande' then 'Non demandé' when 'en_attente' then 'En attente'
                    when 'recu' then 'Reçu' when 'nc' then 'NC (non concerné)' else p end; $$;
revoke all on function prive.libelle_devis(text) from public, anon, authenticated;

create or replace function public.changer_statut_devis(p_demande uuid, p_statut text)
 returns void language plpgsql security definer set search_path to ''
as $$
declare v_ancien text;
begin
  if not coalesce(prive.peut_gerer(), false) then
    raise exception 'Votre accès permet de consulter les demandes, pas de changer le statut des devis.' using errcode = '42501';
  end if;
  if p_statut is null or p_statut not in ('non_demande', 'en_attente', 'recu', 'nc') then
    raise exception 'Statut de devis inconnu.' using errcode = '22023';
  end if;
  select devis_statut into v_ancien from public.demandes where id = p_demande for update;
  if not found then raise exception 'Demande introuvable.' using errcode = 'P0002'; end if;
  if v_ancien = p_statut then return; end if;
  update public.demandes set devis_statut = p_statut where id = p_demande;
  perform prive.journaliser(p_demande, 'Devis : ' || prive.libelle_devis(p_statut));
end;
$$;
revoke execute on function public.changer_statut_devis(uuid, text) from public, anon;
grant execute on function public.changer_statut_devis(uuid, text) to authenticated;

-- Joindre un devis : statut « Reçu » (journalisé) s'il ne l'était pas.
create or replace function prive.devis_journal()
 returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if tg_op = 'INSERT' then
    perform prive.journaliser(new.demande_id, 'Devis joint : ' || new.nom_fichier);
    update public.demandes set devis_statut = 'recu' where id = new.demande_id and devis_statut <> 'recu';
    if found then perform prive.journaliser(new.demande_id, 'Devis : Reçu'); end if;
  elsif exists (select 1 from public.demandes d where d.id = old.demande_id) then
    perform prive.journaliser(old.demande_id, 'Devis retiré : ' || old.nom_fichier);
  end if;
  return null;
end;
$$;
