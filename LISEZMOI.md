# Plateforme communication · GIP FCIP de l'académie de Reims

Site statique (HTML, CSS, JavaScript, sans étape de compilation) publié par
GitHub Pages, adossé à Supabase (authentification et base PostgreSQL).
Interface reprise de « L'atelier du formateur » : bloc-marque République
française en haut à gauche, logo GIP FCIP en haut à droite, police Marianne,
vague bleue, cartes à coins ronds.

## Pages

| Adresse | Rôle | Accès |
| --- | --- | --- |
| `/` | Accueil : entrées Utilisateur et Administrateur | public |
| `/outils/` | Outils de communication : vignettes étiquetées Formulaire, Atelier ou Outil ; un clic ouvre d'abord une fenêtre de présentation (voir « Page des outils ») | public |
| `/outils/demande/` | Formulaire « Demande de création de support », enregistré dans Supabase ; tutoriel « Besoin d'aide ? » | public |
| `/outils/mailing/` | Mailing (atelier, repris de l'artifact du 23/11/2026), enregistrement dans le navigateur | public |
| `/outils/reseaux/` | Créateur de visuels réseaux sociaux, LinkedIn / Instagram (repris de l'artifact « Tableau de bord communication »), enregistrement dans le navigateur | public |
| `/outils/supports/` | Créateur de supports de communication (ex-« Atelier supports imprimés »), enregistrement dans le navigateur | public |
| `/outils/synthesia/` | Demande de vidéo Synthesia : principe de Synthesia et du dispositif (réservé aux personnes formées), accès aux formulaires Syren (`Gestionnaire-Synthesia/v2/syren.html`) et Studio (`v2/index.html?formulaire`, ex-« classique »), hébergés par le dépôt Loymaster/Gestionnaire-Synthesia | public |
| `/outils/carte/` | Générateur de carte académique : sites GRETA, périmètre, villes et couleurs au choix, export PNG / SVG, enregistrement dans le navigateur | public |
| `/admin/` | Connexion administrateur (identifiant + mot de passe) | public |
| `/admin/tableau-de-bord.html` | Demandes : calendrier (mois, année), tableau, fiche avec avis et suivi ; publications réseaux | administrateurs |
| `/outils/publications/` | Calendrier de publications sur les réseaux sociaux (lecture seule) | public |
| `/outils/annuaire/` | Annuaire [EXPERIMENTATION] : filtres, sélection, QR code / .vcf / impression ; données dans Supabase, lues par la fonction `annuaire` | code d'accès |

## Fichiers

```
index.html                     accueil
outils/index.html              entrée utilisateur
outils/demande/index.html      formulaire « Demande de création de support »
outils/mailing/index.html      Mailing (fichier autonome ; polices du site)
outils/reseaux/                Créateur de visuels réseaux sociaux (composant dc, React 18.3.1 embarqué dans vendor/)
outils/supports/               Créateur de supports de communication (app.js, gabarits.js, generateur.js, fiches.js…)
outils/carte/                  Générateur de carte académique (index.html, app.js, donnees.js : contours et villes, apercu.svg)
admin/index.html               connexion
admin/tableau-de-bord.html     calendrier des demandes
assets/css/gip.css             charte et composants communs
assets/css/calendrier.css      calendrier et volet de détail
assets/css/fenetre.css         fenêtres intégrées (présentation des outils, tutoriels) et étiquettes Formulaire / Atelier / Outil
assets/css/aide.css            bouton « Besoin d'aide ? » et maquettes animées des tutoriels
assets/js/config.js            adresse du projet Supabase et clé publiable
assets/js/demande.js           envoi du formulaire de demande (client anonyme)
assets/js/session.js           connexion, contrôle administrateur, lecture des demandes
assets/js/calendrier.js        calendrier mensuel, tableau triable, filtres, export CSV, fiche de demande
assets/js/demo.js              données fictives du mode démonstration
assets/js/presentation-outils.js  fenêtre de présentation des vignettes de /outils/
assets/js/aide.js              moteur des tutoriels animés « Besoin d'aide ? »
assets/js/tutoriel-demande.js  étapes du tutoriel du formulaire de demande
assets/img/apercus/            captures d'aperçu des outils (960 × 600, WebP)
assets/fonts/                  Marianne (Light, Regular, Medium, Bold, ExtraBold)
assets/img/                    bloc-marque République française, logo GIP FCIP (SVG)
supabase/migrations/           schéma de la base, dans l'ordre d'application
```

## Supabase

- Organisation « Loy Organization », plan gratuit.
- Projet `gip-fcip-communication`, référence `cggkewyxjhghzabhlmmk`, région Paris (eu-west-3).
- Le plan gratuit met le projet en pause après 7 jours sans aucune requête ;
  il se relance depuis le tableau de bord Supabase.

### Sécurité

- RLS activée sur toutes les tables.
- `demandes` : lecture réservée aux comptes inscrits dans `administrateurs`.
  Le public (rôle `anon`) peut seulement **déposer** une demande (migration 3) :
  ni lecture, ni modification, ni suppression. Il ne renseigne que les champs du
  formulaire ; référence (COM-AAAA-NNN), statut (« avis du responsable
  attendu ») et dates sont fixés par la base. La règle de dépôt n'accepte que
  les listes prévues (services, supports, diffusion), borne la longueur des
  textes et l'échéance (d'aujourd'hui à deux ans). Un champ piège invisible
  écarte les robots les plus simples ; il n'y a pas de captcha.
- `administrateurs` : chaque compte ne lit que sa propre ligne ; ajout
  uniquement par SQL dans le tableau de bord Supabase.
- La clé publiable (`sb_publishable_…`) figure dans `config.js` : elle est
  conçue pour être publique. Ne jamais mettre la clé secrète (`sb_secret_…`)
  ni la clé `service_role` dans le site.

### Réglages à faire une fois dans le tableau de bord Supabase

1. **Authentication → Sign In / Providers → Email** : désactiver
   « Allow new users to sign up » (seuls les comptes créés par vous existent).
2. **Authentication → URL Configuration** : Site URL =
   `https://loymaster.github.io/GIP-FCIP-Communication/`.
3. **Authentication → Users → Add user → Create new user** : votre adresse,
   un mot de passe solide, cocher « Auto Confirm User ».
4. **SQL Editor** : déclarer le compte administrateur (remplacer l'adresse) :

   ```sql
   insert into public.administrateurs (user_id, nom, fonction)
   select id, 'Loïs KERROUCHE', 'Chargé de communication'
   from auth.users where email = 'prenom.nom@ac-reims.fr';
   ```

   Un compte Supabase qui n'est pas dans cette table est refusé à la connexion.

### Navigation de l'administrateur

Le tableau de bord propose un raccourci « Outils de communication ». Sur les
pages publiques (outils, demande, publications), `assets/js/lien-admin.js`
affiche « Tableau de bord administrateur » si une session est ouverte sur ce
navigateur (simple repère local, le tableau de bord revérifie l'accès).

### Ajouter un administrateur

Les adresses listées dans `prive.administrateurs_prevus` (nom, rôle) sont
rattachées automatiquement à `administrateurs` dès que le compte est créé
(étape 3 ci-dessus, mot de passe provisoire). La personne change ensuite son
mot de passe avec le bouton « Mot de passe » du tableau de bord. Prévu :
Anthony GRIMPLET, responsable.

**Consultation seule** (colonne `lecture_seule`, migration du 2026-12-11) : la personne
voit les demandes et leur suivi, mais la base refuse ses avis, arbitrages et changements
d'étape, et elle ne reçoit pas les mails du circuit. Pour la prévoir :
`insert into prive.administrateurs_prevus (email, nom, fonction, role, lecture_seule) values ('adresse@ac-reims.fr', 'Prénom NOM', 'Fonction', 'charge', true);`
puis créer le compte (Add user). Pour un compte déjà créé :
`update public.administrateurs set lecture_seule = true where user_id = (select id from auth.users where email = 'adresse@ac-reims.fr');`

## Mode démonstration

Si `SUPABASE_URL` est vide dans `assets/js/config.js`, le site fonctionne
sans réseau avec 14 demandes fictives datées autour du jour courant.
Identifiant `demo@gip-fcip.fr`, mot de passe `demonstration`.

## Calendrier : règles d'affichage

- Chaque demande est placée à son **échéance de réalisation souhaitée**.
- Couleur selon l'étape : orange = avis du responsable attendu, bleu = avis
  technique attendu, vert = validée, rouge = non retenue, gris = archivée.
- Pastille « ! » orange = demande urgente ; les urgentes passent en tête de la case.
- Au-delà de 3 demandes le même jour, « + N autres » ouvre la liste du jour.
- Les demandes sans échéance sont listées sous le calendrier.
- Filtres (service, étapes) et mois affiché conservés le temps de la session.
- Sous 760 px de large, la grille laisse place à une liste par jour.
- Flèches ← → du clavier : mois précédent / suivant.

## Atelier mailing

Outil autonome (`outils/mailing/index.html`), enregistrement dans le navigateur
(localStorage, clés `atelier-mailing-gipfcip.v1` et `.pdc`) : rien n'est
partagé ni stocké sur un serveur. Refonte du 10 décembre 2026 :

- Plus de Brevo : « Copier le mail » copie le mail mis en forme (HTML + texte)
  à coller dans un nouveau message. Menu ▾ : copier l'objet, le texte seul,
  brouillon .eml (X-Unsent, s'ouvre dans Outlook / Thunderbird), page .html,
  code HTML.
- Logos par défaut hébergés sur le site (`assets/img/mail/*.png`, rendus des
  SVG) : bloc RF à gauche, logo GIP à droite (charte de l'État).
- Blocs : texte (listes à puces, encadré, centré), rubrique, formation,
  événement, bouton, image (adresse en ligne ou import intégré), bandeau,
  chiffres clés, contact, séparation. 8 modèles (bouton « Nouveau »).
- Onglet « Préparer PDC » (`#pdc`) : saisie de la programmation du plan de
  développement des compétences (modèle de base CAFOC), collage depuis un
  tableur (Intitulé, Code, Public, Présentation, Lien, Date, Modalité, Début,
  Fin, Lieu ; une ligne par date), aperçu en direct, création ou mise à jour
  du mailing.
- Aide regroupée dans le bouton « ? ».

## Formulaire de demande

Six rubriques : vous, votre demande, supports, diffusion, échéance,
compléments. Champs obligatoires : nom, adresse, service, objet, au moins un
support, échéance. La demande apparaît aussitôt dans le calendrier
administrateur, à son échéance, en orange (avis du responsable attendu).
Aucun mail n'est envoyé pour l'instant : ni accusé de réception au demandeur,
ni alerte au service.

## Studio visuels réseaux sociaux et Créateur de support de communication

- Studio : repris de l'artifact « Tableau de bord communication GIP FCIP »
  (fichiers `StudioVisuels.dc.html`, `studio-engine.js`, `support.js`, icônes,
  logos, polices). Adaptations : React 18.3.1 servi par le site (empreintes
  identiques à celles attendues par `support.js`), bouton « ← Outils », choix
  LinkedIn / Instagram au démarrage.
- Supports imprimés : reprise de l'outil v8.1 (adaptations : icône d'onglet et
  bouton « ← »). Depuis le 8 décembre 2026, cette version en ligne est la
  seule de référence ; l'ancien dossier « Travail Claude » est abandonné.
- Supports imprimés, mode expert : barre de mise en forme pendant la saisie
  (double-clic dans un texte). Caractères : graisse, taille, gras, italique,
  souligné, barré, exposant, indice, couleur de la charte, mise en valeur,
  casse, effacer la mise en forme. Paragraphes : alignement, liste à puces ou
  numérotée sur les seuls paragraphes choisis, 5 niveaux (Tab / Maj + Tab),
  retrait, espace avant / après, interligne, saut de colonne. Chaque ligne est
  un paragraphe ; ses réglages sont gardés dans une balise vide en tête de
  ligne (`<span data-p="l:rond;n:2;a:c"></span>`), que le générateur ignore.
  Les passages mis en forme sont des `<span data-c|g|i|t|u|x|e>`.
- Supports imprimés, interface (9 décembre 2026) : barre du haut avec
  « Projets » (tous les projets enregistrés dans ce navigateur), « Supports »
  (documents du projet ouvert, visible seulement dans un projet), menu
  d'affichage (format, zoom, repères ; Ctrl/⌘ + molette = zoom) et « ? »
  (Aide, qui réunit toutes les explications : plus aucun texte d'aide dans les
  panneaux). Panneaux en accordéons (état gardé dans `atelier-accordeons`),
  boutons à icônes avec étiquette au survol (`data-tip`).
- Créateur de support de communication (15 décembre 2026) : nouveau nom de
  l'« Atelier supports imprimés » (titre, page des outils, indicateurs).
  - « Créer pas à pas » commence par deux boutons : « Un support unique » ou
    « Un projet (plusieurs supports) ». Support unique : Support, Objet (12
    cas d'usage qui pré-remplissent des textes d'exemple sans écraser la
    saisie), Identité, Contenu (adapté au type de support : recto / verso,
    volets du dépliant, livret page par page avec modèle et textes de chaque
    page dans `params.livretContenus[i]`, fiche produit, liste des formations
    d'un catalogue), Image, Propositions.
  - Formats « Fiche produit de formation (A4) » (`fiche-A4`, type `fiche`,
    mises en page `f-bandeau`, `f-colonne`, `f-claire`, `f-photo`, recto ou
    recto verso avec `params.ficheRV`) et « Catalogue de formation (A4) »
    (`catalogue-A4` : couverture, sommaire avec édito, une page par formation
    de `params.formations`, infos pratiques, notes jusqu'à un multiple de 4,
    dos). Programme d'une formation : « Intitulé | contenu ; contenu », une
    ligne par module.
  - Logos partenaires selon la charte de l'État (page « Opérateurs et
    entités servicielles ») : unité X = hauteur du drapeau Marianne du
    bloc-marque ; partenaires secondaires 2X de haut, X entre eux, alignés à
    droite ; partenaire principal 4X, aligné à gauche ; bande blanche de 4X
    (6X avec un principal). Choix à valider : marge basse d'au moins 5 mm,
    largeur des logos plafonnée (7X secondaires, 16X principal).
  - Ajustement des textes : les retraits et écarts des listes suivent la
    taille essayée (corrige des listes à puces qui débordaient d'un cadre).
- Créateur de supports, pages et style (22 décembre 2026) :
  - Barre sous la dernière page (`barreAjoutPage`, app.js) : verso ou pages
    supplémentaires pour `flyer-A5`, `flyer-DL`, `affiche-A4`,
    `affichette-A4-paysage` (8 pages au plus), `fiche-A4` (12), `carton-DL`
    (2), `ecran-16-9` (40) ; verso de la carte de vœux ; livret par
    4 pages, jusqu'à 32 ; une formation de plus pour un catalogue. Limites
    dans `PAGES_MAX` (generateur.js).
  - Pages ajoutées : `params.pagesPlus = [{ id, modele, contenu }]`, rendues
    après les pages propres au format (`pagesAjoutees`), modèles des livrets
    (`PL`) ou leur version paysage (`PLP`). Champs préfixés `pp0.` : leur
    contenu est indépendant de la couverture. `pg.cle` relie une page à sa
    version précédente quand on recompose (`reporterPages`).
  - Bouton « Style » (`fenetreStyle`) : mise en page, couleurs et dégradé du
    support affiché, seul ou dans un projet, avec aperçus du contenu réel.
    Un modèle à mise en page fixe est converti : seuls titre, sous-titre,
    texte principal, photo et coordonnées sont repris.
- Créateur de supports, fiches produits (22 décembre 2026) :
  - `fiches.js`, chargé avant `generateur.js` : rubriques, habillages, 12
    mises en page de plus (`f-officielle`, `f-dynamique`, `f-crochets`,
    `f-bandes`, `f-parcours`, `f-tableau`, `f-tuiles`, `f-magazine`,
    `f-resultats`, `f-certifiante`, `f-temoin`, `f-sessions`), soit 16, aussi
    proposées pour les pages d'un catalogue. Les quatre dernières demandent un
    contenu (`besoin`) ; sans lui, le catalogue prend `f-bandeau`.
  - `params.fichePages` : 1, 2 ou 4 pages (A3 plié en deux). `ficheRV` reste
    écrit et lu pour les fiches déjà enregistrées.
  - `generation.habillage` : forme des titres de rubrique et des cartes
    (`pastilles`, `soulignes`, `crochets`, `barres`, `filets`, `pictos`) ;
    absent, celui de la mise en page.
  - `params.ficheType` (`TYPES`) : étiquette, titres de rubriques et mises en
    page conseillées. Champs ajoutés : typeAction, effectif, delais,
    intervenants, moyens, suivi, certification, poursuites, chiffres, atouts,
    sessions, citation, auteur, cgv, mentions, maj.
  - Page chargée : `composer` (generateur.js) recommence en plus serré, six
    niveaux (`c.dense`), jamais sous 7 pt. Ce qui ne tient pas reste
    enregistré et figure dans les contrôles, avec le passage à 2 ou 4 pages.
  - Jauge Qualiopi : champs remplis parmi ceux de l'indicateur 1 (`ATTENDUS`).
    Elle ne juge pas le contenu.
  - Sources : fiche officielle du CAFOC (mars 2024), fiche ANFH v4 (mars
    2025), pages types du catalogue GRETA (juin 2026).
- Sélection multiple : Ctrl/⌘/Maj + clic (aussi dans les calques), cadre de
  sélection sur la page, ⌘A ; déplacer à la souris ou aux flèches, aligner,
  répartir, dupliquer (⌘D), supprimer, grouper / dégrouper (⌘G / ⌘⇧G ; champ
  `groupe` des éléments, un clic sur un membre sélectionne le groupe).
- Atelier mailing, « Mes mailings » (9 décembre 2026) : fenêtre de gestion
  (recherche, ouvrir, renommer, dupliquer, exporter un mailing en .json,
  supprimer avec confirmation, « Tout sauvegarder (.json) », « Importer… »).
  L'import n'écrase rien : un mailing déjà présent à l'identique est ignoré,
  une version différente arrive en copie « (importé) ».
- Studio réseaux, « Mes visuels » : bibliothèque dans IndexedDB (base
  `gipfcip-studio`, clé `lib` ; reprise automatique de l'ancienne clé
  localStorage `gipfcip-studio-lib`), sans limite de nombre (photos : 300).
  Un visuel enregistré ou rouvert reste lié à sa fiche (`libIds`, gardé avec le
  visuel en cours) et s'y enregistre tout seul 2,5 s après chaque modification ;
  « Enregistrer une copie » crée une nouvelle fiche. Recherche, filtre
  LinkedIn / Instagram, renommer, dupliquer, exporter, supprimer, « Nouveau
  visuel », « Tout sauvegarder (.json) » (visuels et photos), « Importer… ».
- Les deux outils enregistrent les travaux dans le navigateur de chaque
  utilisateur (localStorage, IndexedDB) : rien n'est partagé ni sauvegardé
  sur un serveur.

## Visuels : mots clés en relief, texte qui remplit la place, nouvelles mises en page (2026-12-14)

- `assets/js/mots-cles.js` (script classique, `window.MotsCles`), chargé par les deux outils.
  Balisage dans n'importe quel champ : `*mots*` = gras, `_mots_` = italique (un `*` ou `_`
  au milieu d'un mot, comme dans une adresse, n'est pas une balise). Détection automatique
  dans les titres et les citations : chiffres et leur nom, sigles, vocabulaire formation /
  emploi, noms propres, puis mots longs ; deux groupes au plus en gras, un en italique dans
  un texte d'au moins six mots. Un titre (graisse ≥ 700) qui porte des mots en gras passe en
  Medium, les mots clés en Extra-gras.
- Studio réseaux : style « Mots clés en relief » (Automatique pour les nouveaux visuels,
  « Seulement les mots balisés » pour les anciens, Aucun), « Mots clés en couleur d'accent »,
  « Texte agrandi pour remplir la place » (`style.remplir`, actif par défaut) : la composition
  est essayée de 150 % à 60 % ; au-dessus de 100 %, elle est gardée si tout tient et qu'aucun
  texte ajusté n'est réduit de plus de 14 %. Nouvelles mises en page : Annonce « Grand titre »
  (e), « Diagonale » (f), « Chiffres clés » (g, `valeur | libellé`), Offre « Photo en cercle »
  (d) ; 12 modèles de plus (36 au total).
- Supports imprimés : réglage « Mots clés en relief » (Automatique / Aucun, `generation.relief`) ;
  les mots détectés sont des `<b class="mc">` / `<i class="mc">`, recalculés à chaque
  recomposition ; une mise en forme posée par l'usager désactive la détection. Mots composés
  insécables dans les titres (`<span class="insec">`). Piles : quand un élément est vide ou
  que la pile ne porte qu'un ou deux textes, les textes peuvent grandir 1,45 fois plus et le
  titre gagner une ligne ; un contenu court dans une grande zone « haut » descend vers le
  centre optique. Nouvelles mises en page : Question, Vrai ou faux (le sous-titre sert de
  verdict), Étapes (une ligne du texte = une étape numérotée), Citation sans photo, Question
  en paysage ; l'assistant les propose quand le titre finit par « ? », que le sous-titre
  commence par Vrai / Faux, que le texte compte plusieurs lignes ou qu'une citation est saisie.
- Espaces insécables (`MotsCles.insecables` / `insecablesDom`, appliqués au rendu dans les deux
  outils, pas dans le texte saisi) : avant `! ? : ; » % €`, après `«`, entre un nombre et une
  unité courte ou un groupe de trois chiffres (« 14 h », « 93 % », « 1 200 »), avant un tiret
  d'incise ; un signe de ponctuation ne se retrouve donc jamais seul en début de ligne.

## Vue tableau (espace administrateur)

- Onglets « Calendrier » / « Tableau » ; la vue choisie, les filtres et le tri
  sont conservés le temps de la session.
- Filtres : recherche libre (référence, objet, demandeur, adresse, service,
  dispositif, description, public ; sans tenir compte des accents), service,
  support, urgence, période d'échéance, étapes (pastilles cliquables avec le
  nombre de demandes correspondant aux autres filtres).
- Tri : clic sur un en-tête de colonne (second clic = ordre inverse). Les
  demandes sans échéance restent en fin de liste.
- Échéance en rouge : date dépassée alors que la demande attend encore un avis.
- Clic (ou Entrée) sur une ligne : ouvre la fiche complète.
- « Exporter (CSV) » : les lignes affichées, toutes les colonnes, séparateur
  point-virgule, encodage UTF-8 avec BOM (ouverture directe dans Excel).

## Publication (GitHub Pages)

Chaque envoi sur `main` déclenche « pages build and deployment » (onglet
Actions). Si une publication reste bloquée « Queued » (panne GitHub du
7 décembre 2026, par exemple), elle ne peut être ni annulée ni relancée :
le commit suivant sur `main` lance une nouvelle publication, qui emporte
tout le contenu de la branche.

## Circuit de validation (migrations 4 à 6)

1. Dépôt du formulaire : mail au responsable et au chargé (comptes de
   `administrateurs`, colonne `role` = `responsable` ou `charge`).
2. Chacun donne son avis dans la fiche : favorable ou défavorable. Motif
   facultatif pour le responsable, obligatoire pour un avis défavorable du chargé.
   Un avis peut être modifié tant que la décision n'est pas prise.
3. Règles appliquées par la base (`prive.appliquer_regles`) :
   - responsable défavorable : refus immédiat, sans attendre le chargé ; mail au
     demandeur, avec le motif si le responsable a coché « communiquer » ;
   - responsable favorable et chargé défavorable : mail d'arbitrage au
     responsable, qui valide ou refuse et choisit d'afficher son motif et les
     commentaires du chargé ;
   - deux avis favorables, ou validation à l'arbitrage : « Demande en étude »,
     mail de validation au demandeur.
4. Étapes de production : Demande en étude, Conception, Révision, Diffusion,
   Archivé (une demande refusée peut seulement être archivée).

Toutes les écritures passent par `donner_avis`, `arbitrer` et `changer_statut`
(fonctions SECURITY DEFINER qui vérifient le rôle de l'appelant ; le conseiller
Supabase les signale, c'est voulu). Chaque étape est notée dans
`demandes_journal`. Les mails sont préparés dans `courriels` et envoyés par la
fonction Edge `envoyer-courriels` au moyen de l'API de Brevo : la base
l'appelle à chaque nouveau mail (pg_net) et toutes les 5 minutes (pg_cron,
tâche `envoyer-courriels`) pour les reprises ; 5 essais au plus par mail.
Secrets à saisir dans Supabase (Edge Functions → Secrets) : `BREVO_API_KEY`,
`EXPEDITEUR_EMAIL` (adresse validée dans Brevo), et au choix `EXPEDITEUR_NOM`,
`REPONSE_A`. Sans ces secrets, les mails restent en file sans erreur.

En démonstration, le bandeau permet d'essayer le rôle « Responsable » ou
« Chargé » ; les actions restent en mémoire jusqu'au rechargement de la page.

## Publications sur les réseaux sociaux

Vue mensuelle, colonnes lundi, mercredi et vendredi seulement (jours de
publication). Chaque plage porte le service, une pastille LinkedIn ou
Instagram et, le cas échéant, l'étiquette « Importante ». Couleurs (module
commun `assets/js/publications-commun.js`) : CAFOC orange, PEI bleu clair et
GIP FCIP bleu foncé de la charte ; DAVA / DABM rouge brique, PMSG vert sarcelle
et CFA violet, hors charte ; gris pour « Republication / plage mobilisable ».

Table `calendrier_publications` (jour, plateforme LinkedIn ou Instagram,
catégorie, importante), une plage par plateforme et par jour. Lecture publique ;
ajout, modification et suppression par les administrateurs (onglet
« Publications réseaux » du tableau de bord). Le 2e semestre 2026 LinkedIn du
calendrier PDF du service y a été saisi. L'ancienne table `publications_reseaux`
(vide) n'est plus utilisée.

Vue semestrielle (janvier-juin, juillet-décembre) sur la page publique et dans
le tableau de bord, en plus de la vue mensuelle. Une plage porte aussi un lien
vers la publication (https, visible du public) et un statut publié / non publié
(migration `20261208140000_suivi_des_publications`). Les relevés de performance
(table `publications_mesures`, réservée aux administrateurs) sont datés :
impressions, vues, clics, taux de clics (calculé si vide), réactions,
commentaires, partages, enregistrements, taux d'engagement, abonnés gagnés,
note. Indicateurs du tableau de bord, par année et plateforme : nombre de
publications et de publications importantes par service et par mois, et
performances par service (dernier relevé de chaque publication).

GitHub Pages fait garder les fichiers 10 minutes par les navigateurs : après une
modification de CSS ou de JS, changer le suffixe `?v=` des liens dans
`admin/tableau-de-bord.html` et `outils/publications/index.html`.

## Cartes de l'académie (`outils/carte/`)

- Contours des quatre départements repris de la carte vectorielle « Carte Académie de Reims - GIP FCIP uniquement v2.ai » (unités de la carte, 1 unité ≈ 0,38 km), dans `donnees.js`.
- Villes placées d'après leurs coordonnées géographiques : `geoVersCarte(lat, lon)` est un ajustement affine (longitude × cos 48,9°, latitude) calculé sur les 18 sites de la carte d'origine (écart moyen ≈ 3,5 km). Bar-sur-Aube était mal placée sur la carte d'origine (≈ 18 km trop à l'ouest) ; Wassy et Bar-sur-Seine sont ajoutées. Chaque ville est vérifiée dans son département (`depDuPoint`).
- GRETA : Ardennes = Ardennes ; Marne = Marne ; Sud Champagne = Aube + Haute-Marne.
- Noms en colonne : lignes au plus près de leur point (régression isotone avec écart minimal), puis échanges de voisins d'un même GRETA quand un trait passerait sur un autre point ou en croiserait un autre.
- Palettes : charte de la carte d'origine (dégradés relevés dans le fichier .ai), GIP FCIP claire, GIP FCIP bleus, neutre ; toutes les couleurs restent modifiables.
- Export SVG et PNG avec les polices Marianne Bold et ExtraBold embarquées. Cartes enregistrées dans `localStorage` (`gipfcip-cartes`, carte en cours `gipfcip-carte-courante`), sauvegarde .json de type `cartes-gipfcip`.

## Import de l'export LinkedIn (tableau de bord › Publications réseaux)

- Bouton « Importer l'export LinkedIn » : le fichier (.xls exporté de la page LinkedIn, onglet « Tous les posts ») est lu dans le navigateur par SheetJS 0.18.5 (`assets/vendor/`, chargé seulement à l'import ; version npm, la seule disponible sans le CDN de SheetJS : à n'utiliser qu'avec ses propres exports).
- En-têtes cherchés dans les premières lignes (export brut : note en ligne 1 ; fichier retouché : en-têtes en ligne 1) ; « Titre du post » ou « Contenu du Post ».
- Date de publication = instant codé dans l'identifiant d'activité du lien (`id >> 22` = millisecondes), en heure de Paris. « Date de création » n'est qu'un repli : pour les posts programmés de 2024-2025 c'est la date de rédaction (jusqu'à 3 semaines plus tôt).
- Rapprochement : par lien d'abord (clé de ré-import, index unique sur `lien`), puis plage LinkedIn non liée à ± 4 jours (au-delà d'un jour d'écart, seulement une plage du même service que celui deviné du texte). Le service du calendrier fait foi ; le service deviné (texte, puis « Publiée par » comme indice faible) est proposé pour les nouvelles plages.
- Écran de vérification avant tout enregistrement : plage (± 7 jours), nouvelle plage au jour réel, ou « Ne pas importer » ; service ; déplacement facultatif de la plage au jour réel. Enregistre `lien`, `statut = publie`, `publie_le`, `texte`, et un relevé `source = export_linkedin` daté (date tirée du nom du fichier exporté, sinon date du fichier), remplacé si le même relevé est réimporté.
- La grille du mois ajoute une colonne pour tout jour hors lundi/mercredi/vendredi qui porte une publication.

## Publications réseaux : prévisionnel, effectif et tableau de bord (2026-12-10)

- L'onglet « Publications réseaux » s'ouvre sur un **tableau de bord** (chiffres clés et graphiques de l'année : impressions par mois, plages prévues et publications par mois, impressions moyennes et taux d'engagement par service, 5 publications les plus vues). Sous-onglets « Calendrier » et « Tableau » (indicateurs chiffrés).
- Le calendrier distingue le **prévisionnel** (plages attribuées : `prevue`, `jour`, `categorie_prevue`) et l'**effectif** (publications publiées : `statut`, `publie_le`, `categorie`). Une publication sans plage est « hors prévision » (`prevue = false`, rangée à sa date de publication).
- Historique 2024-2026 chargé le 2026-12-10 depuis les calendriers Word de Loïs (371 plages ; 2e sem. 2025 : version v2 ; juillet-août 2024 : calendrier du 2e semestre). Sauvegarde avant chargement : `prive.sauvegarde_calendrier_20261210` ; rapprochement : `prive.rapprochement_20261210`.
- Graphiques : `assets/js/graphiques.js` (SVG, bulles au survol et au clavier).
- Page publique `outils/publications/` : bascule « Prévisionnel / Effectif » (sans indicateurs) ; en prévisionnel, bouton « Imprimer ou PDF » : calendrier du semestre en portrait A4 (avec règles de publication modifiables, gardées dans le navigateur) ou en paysage A4 / A3, et « Les publications de mon service » (échéancier avec jours restants). Code : `assets/js/impression-publications.js`, `assets/css/impression.css` (impression du navigateur, `@page` posé à la volée).

## Saisie rapide du prévisionnel (2026-12-10)

Calendrier administrateur › bouton « Saisie rapide » (passe en mode Prévisionnel).
- Palette : un pinceau par service (compteur des plages de la période affichée, mois ou semestre, pour la plateforme choisie), « Importante » (bascule) et « Effacer ».
- Clic ou glisser sur les jours : la plage prend le service du pinceau. Recliquer avec le même service sur une plage déjà à ce service la retire.
- « Effacer » retire la plage prévue ; une publication déjà publiée reste, en « hors prévision ».
- Clavier : 1 à 7 = services, I = importante, E = effacer, Échap = terminer.
- Affichage immédiat, enregistrements en file (`enregistrerPlage`), état « Enregistré » / erreur dans la barre.

## Export des publications par service (2026-12-17)

Tableau de bord › Publications réseaux › bouton « Exporter par service » (barre des filtres du tableau de bord, du tableau et de la comparaison, et barre du calendrier). Code : `assets/js/export-publications.js`.
- Choix : un service ou tous, une période (dates libres ou raccourcis année / semestres / depuis 2024, sur l'année affichée), une plateforme ; aperçu du nombre de publications, de relevés et de plages avant l'export.
- Excel (.xlsx, SheetJS 0.18.5 de `assets/vendor/`) : feuilles « Synthèse » (indicateurs par service, colonne « Ensemble » pour tous les services, règles de calcul), « Publications » (une ligne par publication : date, plateforme, situation par rapport à la plage, texte, lien cliquable, dernier relevé), « Plages prévues » (utilisée / non utilisée / à venir), « Par mois », « Relevés » (historique complet). Dates et nombres typés, taux en pourcentage, filtres automatiques.
- CSV : la liste des publications seule (« ; », UTF-8 avec BOM, protection contre les formules).
- PDF (2026-12-17) : rapport A4 portrait mis en page (`assets/js/rapport-publications.js`, `assets/css/rapport.css`), imprimé par le navigateur (« Enregistrer au format PDF ») : page 1 = titre du service et période, 6 chiffres clés, impressions et plages/publications par mois (par trimestre au-delà de 18 mois) ; puis comparaison des services (tous) ou respect du calendrier (un service), 5 publications les plus vues, liste de toutes les publications avec lien cliquable, méthode. Graphiques de `graphiques.js` (option `entiers` pour les comptages), dessinés hors écran à la largeur de la page avant l'impression.
- Règles, identiques au tableau de bord : publication comptée pour le service qui a publié, à sa date réelle (`publie_le`, sinon `jour`) ; plage comptée pour le service prévu (`categorie_prevue`), à sa date ; republications non comptées dans les plages ; dernier relevé (`releve_le`, puis `cree_le`) ; taux = moyennes simples des publications mesurées. Chargement de la période ± 92 jours pour les publications sorties loin de leur plage.

## Annuaire [EXPERIMENTATION] (`outils/annuaire/`, 2026-12-10)

- Données : table `public.annuaire_contacts` (personnes et standards ; deux mails possibles ; `fictif` = contacts de test) et `public.annuaire_reglages` (code d'accès, `GIPREIMS` au départ). Migration `20261210120000_annuaire.sql`.
- **Aucun accès anonyme à ces tables.** Les usagers passent par la fonction Edge `annuaire` (`verify_jwt` désactivé), qui vérifie le code côté serveur (casse indifférente, 700 ms d'attente après un code faux) et ne renvoie que les portables marqués « diffusables » (`portable_public`, rempli par trigger). Rien n'est enregistré dans le navigateur, hormis le code pour la session de l'onglet.
- QR code : lien signé (HMAC, clé = clé service + code d'accès) vers la fonction, qui renvoie un fichier `.vcf` (vCard 3.0, téléphones en +33). **Changer le code rend inutilisables les QR codes déjà imprimés.** Impression : liste avec un QR commun, ou une carte (QR vCard) par contact.
- Administrateurs (connectés au tableau de bord) : lecture et écriture directes (RLS `prive.est_administrateur()`), ajout / modification / suppression de fiches, import d'un tableur (collage ou .xlsx, colonnes reconnues par leur titre : Prénom, Nom, Service, Fonction, Site, Mail, Mail 2, Fixe, Portable, Fax, Diffusable…), changement du code, option « inclure aussi les portables non diffusables ».
- Contacts de test : 50 personnes + 5 standards fictifs (domaines `.test`, numéros réservés à la fiction par l'ARCEP). Pour les retirer : `delete from public.annuaire_contacts where fictif;`

## Production de communication (espace administrateur, 2026-12-11)

- Onglets principaux : **Production de communication** (sous-onglets Tableau de bord, Calendrier, Tableau, Configuration) et **Publications réseaux**. Liste `VUES_PRINCIPALES` dans `calendrier.js` pour ajouter un onglet principal.
- Tableau de bord (`assets/js/production.js`) : chiffres clés et graphiques par année de dépôt (mois, service, étape, supports), calculés à partir des demandes lues.
- Configuration (table `public.configuration`, migration `20261211100000_configuration_demandes.sql`) :
  - `formulaire` (lisible par tous) : texte d'introduction, services, supports, option « Autre support », canaux de diffusion, délai conseillé, message après l'envoi. Le formulaire public le lit ; la base contrôle le dépôt avec ces mêmes listes (`prive.liste_formulaire`).
  - `courriels` (administrateurs) : signature, adresses en copie des nouvelles demandes, modèles (actif, objet, texte) des mails nouvelle demande, accusé de réception (désactivé au départ), arbitrage, validation, refus. Variables entre accolades remplacées par `prive.remplir_modele` ; aperçu dans la page.
  - Modification par le chargé et le responsable seulement (`prive.peut_gerer`), refusée à la consultation seule.

## Indicateurs outils (espace administrateur, 2026-12-11)

Onglet principal « Indicateurs outils » du tableau de bord (`assets/js/indicateurs-outils.js`, `assets/css/indicateurs-outils.css`) : usage des outils de communication sur une période (7 jours à « depuis le début »), pour tous les outils ou un seul : ouvertures, visites, temps actif, actions clés (avec l'évolution par rapport à la période précédente de même durée), graphique par jour / semaine / mois, ouvertures par outil, appareils, provenance, moments d'utilisation (jour × heure de Paris), synthèse par outil et détail de chaque action (modèles, formats, services…). Export CSV agrégé par jour. Les usages faits depuis un navigateur où un administrateur est connecté sont exclus par défaut (case à cocher).

Mesure : `assets/js/mesure.js`, inclus dans chaque page publique avec `data-outil="…"` (accueil, portail, demande, synthesia, mailing, reseaux, supports, carte, publications, annuaire). Automatique : ouverture (avec la page précédente), temps actif (onglet affiché et geste dans les 2 dernières minutes), téléchargements (`<a download>`), impressions, clics sur `[data-mesure="evenement:detail"]` et sur les liens vers un autre outil. Les outils notent leurs actions avec `window.gipMesure(evenement, detail, valeur, { attente, unique })` ; une action notée ainsi remplace pendant 3 s la mesure automatique du même nom (pas de double compte). Rien n'est envoyé hors de loymaster.github.io : en local, les mesures restent dans `window.gipMesures`.

Base (migration `20261211100000_usages_des_outils.sql`) : table `usages_outils`, insertion anonyme seule (colonnes et valeurs bornées), lecture par les administrateurs (consultation seule comprise), déclencheur qui écarte les rafales (120 lignes par minute et par visite, 6 000 en 10 minutes au total), purge quotidienne des lignes de plus de 25 mois (pg_cron `purger-usages-outils`). Aucune donnée personnelle : ni nom, ni IP, ni cookie ; la « visite » est un numéro tiré au hasard par onglet (sessionStorage), jamais un texte saisi dans `detail`.

## Devis et fichiers des demandes (2026-12-15)

**Devis (espace administrateur).** Dans la fiche d'une demande, bloc « Devis » : joindre un ou plusieurs
fichiers (PDF, image PNG/JPEG/WebP, Word, Excel, OpenDocument ; 10 Mo au plus chacun), avec fournisseur
et montant TTC facultatifs, ouvrir, télécharger, modifier, retirer. Statut des devis : Non demandé,
En attente, Reçu, NC (non concerné), modifiable dans la fiche ou directement dans la colonne « Devis »
du tableau (filtre et export CSV aussi). Joindre un devis passe la demande à « Reçu ».
Tout administrateur lit et télécharge ; seuls le chargé et le responsable modifient (la consultation
seule ne fait que lire). Base : compartiment Storage privé `devis`, table `demandes_devis`, colonne
`demandes.devis_statut`, fonction `changer_statut_devis` (migrations 20261215090000 et 20261215091000).

**Fichiers du demandeur (formulaire public).** Section « 7 Fichiers » du formulaire : 5 Mo au plus par
fichier, 20 Mo et 10 fichiers au plus par demande (PDF, images, Word, Excel, PowerPoint, OpenDocument).
Le navigateur tire l'identifiant de la demande, l'enregistre, puis dépose les fichiers dans le
compartiment privé `pieces-jointes` (dépôt ouvert 30 minutes après l'enregistrement de la demande ;
le visiteur ne peut ni lire, ni lister, ni supprimer). La base relève elle-même taille et type et
refuse au-delà des limites (table `demandes_pieces`, migration 20261215100000). Si un envoi échoue,
la demande reste enregistrée et la page de confirmation dit quels fichiers transmettre par mail.
Dans la fiche : bloc « Fichiers du demandeur » (ouvrir, télécharger ; retrait par chargé et responsable)
avec la date de suppression automatique.

**Suppression à 60 jours.** Fonction Edge `purger-pieces-jointes` (sans JWT, sans risque : la liste
vient de la base), lancée chaque nuit à 3 h 15 UTC par pg_cron : efface les fichiers du demandeur
de plus de 60 jours (une ligne « Suppression automatique » dans le suivi) et les fichiers sans fiche
depuis plus d'un jour dans `pieces-jointes` et `devis` (dépôt interrompu, demande supprimée).
La suppression directe dans `storage.objects` est refusée par Supabase : tout effacement de fichier
passe par l'API Storage.

## Page des outils et aide (2026-12-17)

- Noms des vignettes : Demande de création de support, Demande de vidéo Synthesia,
  Mailing, Créateur de visuels réseaux sociaux, Créateur de supports de communication,
  Générateur de carte académique, Calendrier de publications. L'Annuaire n'est pas modifié.
- Étiquette de nature sur l'illustration de chaque vignette (classe `nature`) :
  **Formulaire** = la demande est transmise à quelqu'un (demande de support, vidéo
  Synthesia) ; **Atelier** = on y réalise soi-même un support complet, enregistré
  dans le navigateur (Mailing, visuels réseaux sociaux, supports de communication) ;
  **Outil** = une fonction précise, rapide (carte académique, calendrier de publications).
- Plus de description sous les vignettes : le nom, puis l'action avec la flèche.
- Un clic ouvre une fenêtre intégrée (`<dialog id="presentation">`) : aperçu, résumé,
  bouton « ? En savoir plus » qui déplie le détail, puis le bouton qui mène à l'outil.
  Le texte de chaque fenêtre est dans un `<template id="presentation-…">` de
  `outils/index.html` (attributs `data-apercu` et `data-action`). Ctrl/Cmd + clic ouvre
  l'outil directement. Les aperçus sont refaits par capture des pages (960 × 600).
- « Besoin d'aide ? » : bouton fixe en bas à droite, tutoriel animé étape par étape
  (maquette simplifiée, pointeur, saisie). Prototype sur le formulaire de demande
  seulement (`assets/js/tutoriel-demande.js`). Pour un autre outil : un fichier
  d'étapes qui appelle `GipAide.installer({ … })` (format décrit en tête de
  `assets/js/aide.js`). « Voir dans le formulaire » ferme le tutoriel et signale la
  partie de la page correspondante. Animations coupées si le système le demande
  (`prefers-reduced-motion`).
- Mesure d'usage : nouveaux événements `presentation`, `en_savoir_plus`,
  `aide_ouverte`, `aide_voir` (libellés dans `assets/js/indicateurs-outils.js`).
