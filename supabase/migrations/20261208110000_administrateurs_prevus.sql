-- Administrateurs prévus : quand un compte est créé dans Supabase Auth avec une
-- adresse de cette liste, il est rattaché automatiquement à public.administrateurs
-- avec le rôle indiqué. Aucun mot de passe n'est stocké ici.
create table if not exists prive.administrateurs_prevus (
  email text primary key check (email = lower(email)),
  nom text not null,
  role text not null check (role in ('responsable', 'charge')),
  fonction text not null default ''
);
revoke all on prive.administrateurs_prevus from public, anon, authenticated;

insert into prive.administrateurs_prevus (email, nom, role, fonction)
values ('anthony.grimplet@ac-reims.fr', 'Anthony GRIMPLET', 'responsable', 'Responsable')
on conflict (email) do update set nom = excluded.nom, role = excluded.role;

create or replace function prive.rattacher_administrateur_prevu()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare p prive.administrateurs_prevus;
begin
  select * into p from prive.administrateurs_prevus where email = lower(new.email);
  if found then
    insert into public.administrateurs (user_id, nom, fonction, role)
    values (new.id, p.nom, p.fonction, p.role)
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function prive.rattacher_administrateur_prevu() from public, anon, authenticated;

create or replace trigger rattacher_administrateur_prevu
  after insert on auth.users
  for each row execute function prive.rattacher_administrateur_prevu();
