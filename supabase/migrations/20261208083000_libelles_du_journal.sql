-- Plateforme communication · GIP FCIP de l'académie de Reims
-- Migration 6 : libellés accentués des avis dans le journal (« défavorable »).

create or replace function public.donner_avis(
  p_demande uuid,
  p_avis text,
  p_motif text default '',
  p_motif_visible boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := prive.role_courant();
  d public.demandes;
  v_motif text := btrim(coalesce(p_motif, ''));
begin
  if v_role is null then
    raise exception 'Accès réservé aux administrateurs.' using errcode = '42501';
  end if;
  if p_avis not in ('favorable', 'defavorable') then
    raise exception 'Avis inconnu.' using errcode = '22023';
  end if;
  if char_length(v_motif) > 2000 then
    raise exception 'Motif trop long (2 000 caractères au plus).' using errcode = '22023';
  end if;
  select * into d from public.demandes where id = p_demande for update;
  if not found then
    raise exception 'Demande introuvable.' using errcode = 'P0002';
  end if;
  if d.decision is not null then
    raise exception 'La décision est déjà prise pour cette demande.' using errcode = '55000';
  end if;

  if v_role = 'charge' then
    if p_avis = 'defavorable' and v_motif = '' then
      raise exception 'Un avis défavorable du chargé doit être motivé.' using errcode = '22023';
    end if;
    update public.demandes
       set avis_charge = p_avis, avis_charge_motif = v_motif, avis_charge_le = now()
     where id = p_demande;
    perform prive.journaliser(p_demande, 'Avis du chargé : ' || case p_avis when 'defavorable' then 'défavorable' else 'favorable' end);
  else
    update public.demandes
       set avis_resp = p_avis, avis_resp_motif = v_motif, avis_resp_le = now(),
           motif_visible = (p_avis = 'defavorable' and coalesce(p_motif_visible, false) and v_motif <> '')
     where id = p_demande;
    perform prive.journaliser(p_demande, 'Avis du responsable : ' || case p_avis when 'defavorable' then 'défavorable' else 'favorable' end);
  end if;

  perform prive.appliquer_regles(p_demande);
end;
$$;
