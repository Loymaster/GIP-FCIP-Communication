# Redirections des anciennes adresses du Gestionnaire Synthesia

Préparé le 19/12/2026, **pas encore appliqué**. Rien n'a été modifié dans le dépôt `Loymaster/Gestionnaire-Synthesia` ni dans sa base.

## Le problème

Des liens vers `https://loymaster.github.io/Gestionnaire-Synthesia/…` ont été diffusés et resteront en circulation : courriels déjà envoyés aux formateurs (suivi, validation, modification, mise à jour, attestation), intégrations Moodle, favoris de l'administrateur, vignettes des cartes du catalogue. Quand les pages Synthesia rejoindront la plateforme de communication, ces liens doivent continuer à fonctionner.

## Le principe

GitHub Pages ne sait pas faire de redirection côté serveur. On remplace donc chaque page de l'ancien site par une petite page qui charge `assets/js/synthesia/redirection.js` **depuis la plateforme**, calcule la nouvelle adresse et y envoie le visiteur avec `location.replace` (l'ancienne page ne reste pas dans l'historique). Le lien personnel (jeton) de la demande est conservé.

- Une seule table de correspondance, dans ce dépôt : on peut la corriger plus tard sans retoucher l'ancien dépôt.
- Si le script ne se charge pas, la page envoie vers l'accueil Synthesia de la plateforme ; sans JavaScript, elle affiche un lien « continuez vers la nouvelle adresse ».
- Fonctionne aussi dans une iframe Moodle : c'est le cadre qui change d'adresse, pas la page Moodle.
- Les pages portent `noindex`. Les jetons de connexion Supabase éventuellement présents dans l'adresse (`#access_token=…`) ne sont jamais recopiés.

## Table de correspondance

Ancien site : `A = https://loymaster.github.io/Gestionnaire-Synthesia` · plateforme : `N = https://loymaster.github.io/GIP-FCIP-Communication`

| Ancienne adresse | D'où vient-elle | Nouvelle adresse |
|---|---|---|
| `A/v2/suivi.html?suivi=<jeton>` (de même `valider`, `modifier`, `mise-a-jour`, `attestation`, avec `&v=<n>` éventuel) | courriels de la v2 | `N/outils/synthesia/suivi.html?<même paramètre>=<jeton>` |
| `A/?valider=<jeton>`, `A/?modifier=<jeton>`, `A/?id=<jeton>`, `A/#valider=<jeton>` | courriels de l'outil Google Sheets (jetons anciens) | `N/outils/synthesia/suivi.html?valider=…` ou `?modifier=…` (`id` devient `modifier`) |
| `A/?suivi=…`, `A/?attestation=…` (racine ou `v2/index.html`) | anciens liens | `N/outils/synthesia/suivi.html?suivi=…` / `?attestation=…` |
| `A/?formulaire`, `A/v2/index.html?formulaire` | iframe Moodle, page Outils | `N/outils/synthesia/studio.html?integre` |
| `A/?tableau`, `A/v2/index.html?tableau` | iframe Moodle | `N/outils/synthesia/avancement.html?integre` |
| `A/v2/index.html`, `A/v2/` | accès direct | `N/outils/synthesia/studio.html` |
| `A/v2/syren.html` (et `?admin`) | page Outils, espace admin | `N/outils/synthesia/syren.html` (et `?admin`) |
| `A/v2/index.html?admin`, `A/index.html?admin` | courriels d'alerte à l'administrateur, favoris | `N/admin/tableau-de-bord.html?vue=synthesia` |
| `A/v2/index.html?admin#admin/<onglet>` | favoris | idem `&sous=` : `ticket`→`demandes`, `mails`→`courriels`, `relances`, `tableau`→`avancement`, `catalogue`, `attestations`, `modeles`, `config`→`configuration` |
| `A/v2/index.html?admin#admin/ticket/<id>` | favoris, liens internes | idem `&sous=demandes&demande=<id>` (ouvre la fiche) |
| `A/v2/reprise.html`, `A/v2/cles.html`, `A/base.html` | outils de l'administrateur | `N/admin/tableau-de-bord.html?vue=synthesia&sous=configuration` |
| `A/v2/index.html#access_token=…` | lien de connexion Supabase (expiré de toute façon) | `N/admin/tableau-de-bord.html?vue=synthesia`, sans le jeton |
| toute autre page (404) | | `N/outils/synthesia/index.html` |

Ordre de priorité quand plusieurs paramètres sont présents : celui de l'ancien outil (racine et `v2/index.html` : valider, modifier ou id, suivi, attestation ; `v2/suivi.html` : valider, modifier, mise-a-jour, attestation, suivi). Un jeton illisible (caractères autres que lettres, chiffres, `_` et `-`, ou plus de 100 caractères) mène à la page de suivi sans jeton.

Si l'administrateur n'est pas connecté, le tableau de bord passe par la page de connexion puis revient à l'adresse demandée (paramètre `retour`, limité à une requête et une ancre simples sur `tableau-de-bord.html`).

## Ce dossier

- `depot/` : les pages à copier **telles quelles** dans le dépôt `Loymaster/Gestionnaire-Synthesia`, en écrasant les fichiers du même nom : `index.html`, `404.html`, `base.html`, `v2/index.html`, `v2/suivi.html`, `v2/syren.html`, `v2/reprise.html`, `v2/cles.html`. Toutes ont le même contenu.
- Correspondance : `assets/js/synthesia/redirection.js` (adresses cibles aussi dans `assets/js/synthesia/adresses.js`).
- Tests : `node --test` à la racine du dépôt (`tests/synthesia-redirections.test.mjs` : chaque forme d'adresse ci-dessus, cas piégés, contenu des pages de `depot/`).

## À ne pas supprimer dans l'ancien dépôt

- `vignettes/*.gif` : images des cartes déjà collées dans e-GRETA-CFA. Une image ne se redirige pas.
- `v2/logo-attestation.jpg` : lu par le script Google pour les attestations, tant qu'il tourne.
- Le dépôt lui-même et sa publication GitHub Pages : sans eux, plus aucune redirection. À garder tant que des courriels anciens peuvent être ouverts (aucun coût).

Les autres fichiers (scripts, styles, polices) ne sont plus appelés par personne une fois les pages remplacées ; on peut les laisser, ce qui simplifie un retour arrière.

## Prérequis avant d'appliquer

Les adresses cibles doivent exister et faire le même travail que les anciennes pages :

1. `outils/synthesia/studio.html` : formulaire Studio ; avec `?integre`, mode intégré sans en-tête **et envoi de la hauteur à Moodle** (`postMessage({ type: "synthesia-hauteur", hauteur }, "*")`, comme `v2/index.html`) ; avec `?admin`, saisie par l'administrateur.
2. `outils/synthesia/syren.html` : formulaire Syren, `?admin` compris.
3. `outils/synthesia/suivi.html` : vues suivi, valider, modifier, mise-a-jour, attestation (`&v=`), et **résolution des jetons de l'outil Google Sheets** (fonction `jeton_actuel` de la base actuelle, que `v2/index.html` appelle aujourd'hui avant de rediriger).
4. `outils/synthesia/avancement.html` : tableau public ; `?integre` pour Moodle.
5. Onglet « Gestionnaire de demandes Synthesia » relié à la base (aujourd'hui en démonstration).
6. Base : les demandes reprises dans le schéma `synthesia` **avec leurs jetons inchangés** (sinon les liens des courriels ne retrouvent plus rien), colonne `ancien_jeton` comprise : c'est elle que lit `jeton_actuel` pour retrouver une demande à partir d'un jeton Google Sheets.

## Le jour de la bascule

1. Vérifier les prérequis ci-dessus sur la plateforme.
2. Dans `Loymaster/Gestionnaire-Synthesia` : une branche, copie de `depot/` par-dessus, demande de fusion, fusion.
3. Attendre le déploiement GitHub Pages (une à deux minutes), plus jusqu'à 10 minutes de cache navigateur.
4. Ouvrir une adresse de chaque ligne de la table, avec un vrai jeton pour les liens de suivi, dont un ancien jeton Google Sheets.
5. Sur la plateforme, faire pointer `outils/synthesia/index.html` directement vers les nouvelles pages (aujourd'hui vers `v2/syren.html` et `v2/index.html?formulaire`), et mettre à jour à loisir les iframes Moodle (`?formulaire`, `?tableau`) : elles marchent sans, au prix d'une redirection.
6. Si le script Google reste actif pendant la transition, remplacer son réglage `SITE_V2` par la nouvelle adresse, sinon ses courriels continueront de passer par la redirection.

**Retour arrière** : annuler la demande de fusion dans l'ancien dépôt ; les pages d'origine reviennent en une ou deux minutes.
