-- Plateforme communication · GIP FCIP de l'académie de Reims
-- Mesure d'usage des outils de communication (onglet admin « Indicateurs outils »).
--
-- Mesure ANONYME : aucune donnée personnelle, ni adresse IP, ni cookie, ni
-- identifiant persistant. « visite » est un numéro tiré au hasard par l'onglet
-- du navigateur (sessionStorage), oublié à la fermeture de l'onglet : il sert
-- seulement à compter les visites et le temps passé. « detail » ne reçoit que
-- des valeurs choisies par le code des outils (modèle, format, service…),
-- jamais un texte saisi par l'usager.
--
-- Écriture : le public peut seulement AJOUTER une ligne (insertion anonyme,
-- colonnes et valeurs bornées par la règle RLS et les contraintes) ; un
-- déclencheur écarte les rafales (plus de 120 lignes par minute pour une même
-- visite, plus de 6 000 en 10 minutes au total). Lecture : administrateurs
-- seulement. Conservation : 25 mois (recommandation CNIL), purge quotidienne.
-- Écrite sans aucune suppression (ni drop).

create table if not exists public.usages_outils (
  id bigint generated always as identity primary key,
  cree_le timestamptz not null default now(),
  outil text not null check (outil in ('accueil', 'portail', 'demande', 'mailing', 'reseaux', 'supports',
                                       'annuaire', 'carte', 'publications', 'synthesia')),
  evenement text not null check (evenement ~ '^[a-z][a-z0-9_]{1,39}$'),
  detail text check (detail is null or length(detail) <= 80),
  valeur integer check (valeur is null or valeur between 0 and 86400),
  visite uuid not null,
  appareil text not null default 'ordinateur' check (appareil in ('ordinateur', 'tablette', 'mobile')),
  admin boolean not null default false
);

create index if not exists usages_outils_cree_le on public.usages_outils (cree_le);
create index if not exists usages_outils_visite on public.usages_outils (visite, cree_le);

-- Rafales écartées sans erreur (la page de l'usager n'en sait rien) ; date imposée par la base.
create or replace function prive.usages_outils_avant_insertion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.cree_le := now();
  if (select count(*) from public.usages_outils u
        where u.visite = new.visite and u.cree_le > now() - interval '1 minute') >= 120
     or (select count(*) from public.usages_outils u
        where u.cree_le > now() - interval '10 minutes') >= 6000 then
    return null;
  end if;
  return new;
end $$;
revoke all on function prive.usages_outils_avant_insertion() from public, anon, authenticated;

create trigger usages_outils_avant_insertion
  before insert on public.usages_outils
  for each row execute function prive.usages_outils_avant_insertion();

alter table public.usages_outils enable row level security;
revoke all on public.usages_outils from anon, authenticated;
grant insert (outil, evenement, detail, valeur, visite, appareil, admin) on public.usages_outils to anon, authenticated;
grant select on public.usages_outils to authenticated;

create policy "Ajout anonyme d'une mesure d'usage"
  on public.usages_outils for insert to anon, authenticated
  with check (length(evenement) <= 40 and (detail is null or length(detail) <= 80));

create policy "Lecture des mesures d'usage par les administrateurs"
  on public.usages_outils for select to authenticated
  using ((select prive.est_administrateur()));

-- Conservation limitée à 25 mois.
create or replace function prive.purger_usages_outils()
returns void language sql security definer set search_path = '' as $$
  delete from public.usages_outils where cree_le < now() - interval '25 months';
$$;
revoke all on function prive.purger_usages_outils() from public, anon, authenticated;
select cron.schedule('purger-usages-outils', '17 3 * * *', $$select prive.purger_usages_outils()$$);
