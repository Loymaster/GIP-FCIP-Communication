-- Plateforme communication · GIP FCIP de l'académie de Reims
-- Migration 3 : dépôt des demandes par le formulaire public (sans connexion).
--
-- Le rôle anon peut INSÉRER une demande, rien d'autre : ni lire, ni modifier,
-- ni supprimer. Il ne peut renseigner que les colonnes du formulaire ;
-- référence, statut et dates sont fixés par la base.
-- La politique vérifie les listes fermées (services, supports, diffusion)
-- et borne la longueur des textes, pour limiter les dépôts abusifs.
-- Aucun « drop » dans cette migration.

-- Statut toujours « avis du responsable attendu » au dépôt, quelle que soit la saisie.
create or replace function public.demandes_avant_insertion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.reference := 'COM-' || to_char(now() at time zone 'Europe/Paris', 'YYYY') || '-'
                   || lpad(nextval('public.demandes_numero_seq')::text, 3, '0');
  new.statut    := 'attente_resp';
  new.depose_le := now();
  new.maj_le    := now();
  return new;
end;
$$;

revoke execute on function public.demandes_avant_insertion() from public, anon, authenticated;

-- Droits par colonne : uniquement les champs du formulaire.
grant insert (
  demandeur_nom, demandeur_email, service, dispositif,
  objet, description, supports, autre_support, diffusion,
  public_cible, quantite, echeance, urgence, budget,
  mentions, elements, contraintes
) on public.demandes to anon;

create policy "Dépôt d'une demande par le formulaire public"
  on public.demandes
  for insert
  to anon
  with check (
    statut = 'attente_resp'
    and service = any (array['CAFOC','DAVA','DABM','PMSG','PEI','CFA','GRETA','GIP FCIP'])
    and supports <@ array['Affiche','Flyer / dépliant','Plaquette / brochure','Kakemono / roll-up',
                          'Visuel réseaux sociaux','Vidéo / motion design','Logo / identité visuelle',
                          'Signalétique','Objets promotionnels','Autre support']::text[]
    and diffusion <@ array['Impression interne','Impression externe (imprimeur)','Réseaux sociaux',
                           'Site web GIP FCIP','Moodle / intranet','Emailing','Affichage dans les locaux',
                           'Salon / événement','Presse locale','Diffusion partenaires']::text[]
    and cardinality(supports) between 1 and 10
    and char_length(demandeur_email) <= 200
    and char_length(dispositif)    <= 200
    and char_length(description)   <= 5000
    and char_length(autre_support) <= 200
    and char_length(public_cible)  <= 500
    and char_length(quantite)      <= 200
    and char_length(budget)        <= 200
    and char_length(mentions)      <= 2000
    and char_length(elements)      <= 2000
    and char_length(contraintes)   <= 2000
    and (echeance is null or echeance between current_date and current_date + 730)
  );
