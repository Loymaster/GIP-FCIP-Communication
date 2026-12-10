-- Une plage prévue créée sans service prévu reprend le service indiqué.
create or replace function prive.calendrier_service_prevu_par_defaut()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.prevue and new.categorie_prevue is null then new.categorie_prevue := new.categorie; end if;
  return new;
end $$;
create trigger calendrier_service_prevu_par_defaut
  before insert or update on public.calendrier_publications
  for each row execute function prive.calendrier_service_prevu_par_defaut();
