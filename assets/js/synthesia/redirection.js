/*
 * Gestionnaire Synthesia → plateforme de communication : correspondance des anciennes adresses.
 *
 * Les courriels déjà envoyés, l'intégration Moodle (?formulaire, ?tableau), les favoris et les cartes
 * du catalogue pointent vers https://loymaster.github.io/Gestionnaire-Synthesia/…
 * Au moment de la bascule, chaque page de l'ancien site est remplacée par une page de redirection
 * qui charge ce script (copié à la racine de l'ancien dépôt) : il calcule la nouvelle adresse et y
 * envoie le visiteur, en gardant le jeton de sa demande.
 *
 * GitHub Pages ne sait pas faire de redirection côté serveur : la redirection se fait dans le
 * navigateur (location.replace), ce qui suffit pour un lien cliqué, un favori ou une iframe Moodle.
 * Les images (vignettes/*.gif des cartes du catalogue) ne peuvent pas être redirigées : elles restent
 * en place dans l'ancien dépôt.
 *
 * Le même fichier sert aux tests automatiques (Node) : il n'utilise le navigateur que dans lancer().
 * Aucun texte de la page n'est inséré dans le document : seule une adresse calculée est suivie.
 */
(function (global) {
  'use strict';

  var ANCIEN = 'https://loymaster.github.io/Gestionnaire-Synthesia';
  var NOUVEAU = 'https://loymaster.github.io/GIP-FCIP-Communication';

  /* Nouvelles adresses (à créer côté plateforme avant la bascule, voir LISEZMOI-redirections.md) */
  var PAGES = {
    accueil: NOUVEAU + '/outils/synthesia/index.html',          // page d'accès aux deux formulaires (existe déjà)
    studio: NOUVEAU + '/outils/synthesia/studio.html',          // formulaire Studio (ex « classique »)
    syren: NOUVEAU + '/outils/synthesia/syren.html',            // formulaire Syren
    suivi: NOUVEAU + '/outils/synthesia/suivi.html',            // suivi, validation, modification, mise à jour, attestation
    avancement: NOUVEAU + '/outils/synthesia/avancement.html',  // tableau d'avancement public (Moodle ?tableau)
    admin: NOUVEAU + '/admin/tableau-de-bord.html'              // onglet « Gestionnaire de demandes Synthesia »
  };

  /* Paramètres des liens de suivi, dans l'ordre de priorité où l'ancien outil les lisait :
     v2/index.html (et la racine, qui y renvoie) : valider, modifier ou id, suivi, attestation ;
     v2/suivi.html : valider, modifier, mise-a-jour, attestation, sinon suivi (« id » n'y est pas lu).
     « id » était l'ancien nom du lien de modification (outil Google Sheets). « mise-a-jour » est ajouté
     en dernier pour la page d'accueil : l'ancien outil l'ignorait, la nouvelle adresse le comprend. */
  var SUIVI_ACCUEIL = ['valider', 'modifier', 'id', 'suivi', 'attestation', 'mise-a-jour'];
  var SUIVI_PAGE = ['valider', 'modifier', 'mise-a-jour', 'attestation', 'suivi'];

  /* Onglets de l'ancien espace administrateur (#admin/<onglet>[/<id>]) → sous-onglets du nouvel onglet */
  var ONGLETS_ADMIN = {
    admin: 'demandes', ticket: 'demandes', mails: 'courriels', relances: 'relances', tableau: 'avancement',
    catalogue: 'catalogue', attestations: 'attestations', modeles: 'modeles', config: 'configuration'
  };

  var JETON = /^[\w-]{3,100}$/;   // UUID v2, ou jeton de l'ancien outil (retrouvé ensuite par jeton_actuel)

  function lireParametres(chaine) {
    var p = {};
    String(chaine || '').replace(/^[?#]/, '').split('&').forEach(function (morceau) {
      if (!morceau) return;
      var i = morceau.indexOf('=');
      var cle = decodeURIComponent((i < 0 ? morceau : morceau.slice(0, i)).replace(/\+/g, ' '));
      var val = i < 0 ? '' : decodeURIComponent(morceau.slice(i + 1).replace(/\+/g, ' '));
      if (cle && !(cle in p)) p[cle] = val;
    });
    return p;
  }

  function avec(base, params) {
    var q = Object.keys(params).filter(function (k) { return params[k] !== undefined && params[k] !== null; })
      .map(function (k) { return encodeURIComponent(k) + (params[k] === '' ? '' : '=' + encodeURIComponent(params[k])); });
    return base + (q.length ? '?' + q.join('&') : '');
  }

  /* Nom de la page d'origine, à partir du chemin (« /Gestionnaire-Synthesia/v2/suivi.html » → « v2/suivi ») */
  function pageDe(chemin) {
    var c = String(chemin || '/').replace(/^.*?\/gestionnaire-synthesia\/?/i, '').replace(/\/+$/, '');
    c = c.replace(/(^|\/)index\.html?$/i, '$1').replace(/\/+$/, '').replace(/\.html?$/i, '').toLowerCase();
    return c;   // '' (racine), 'v2', 'v2/suivi', 'v2/syren', 'v2/reprise', 'v2/cles', 'base', ou autre chose (404)
  }

  /*
   * Calcule la nouvelle adresse. url : adresse complète (ou objet { pathname, search, hash }).
   * Renvoie { adresse, motif } ; adresse vaut toujours une page de la plateforme.
   */
  function correspondance(url) {
    var u = typeof url === 'string' ? decouper(url) : url;
    var page = pageDe(u.pathname);
    var q = lireParametres(u.search), h = lireParametres(u.hash);
    var hash = String(u.hash || '');
    var val = function (k) { return k in q ? q[k] : (k in h ? h[k] : undefined); };

    /* 0. Retour d'un lien de connexion Supabase (#access_token=…, #error_description=…) : il visait l'ancienne
          base et n'a plus cours ; l'administrateur se reconnecte sur la plateforme. Le jeton n'est pas transmis. */
    if (/access_token=|error_description=/.test(hash)) return { adresse: avec(PAGES.admin, { vue: 'synthesia' }), motif: 'lien de connexion de l\'ancien outil' };

    /* 1. Liens de suivi (courriels) : sur toutes les pages, en requête ou en ancre (#valider=… de l'ancien outil) */
    var SUIVI = page === 'v2/suivi' ? SUIVI_PAGE : SUIVI_ACCUEIL;
    for (var i = 0; i < SUIVI.length; i++) {
      var k = SUIVI[i], v = val(k);
      if (v === undefined || v === '') continue;
      if (!JETON.test(v)) return { adresse: PAGES.suivi, motif: 'lien de suivi illisible' };
      var cle = k === 'id' ? 'modifier' : k;
      var p = {}; p[cle] = v;
      if (q.v && /^\d{1,3}$/.test(q.v)) p.v = q.v;   // attestation d'une version précise
      return { adresse: avec(PAGES.suivi, p), motif: 'lien de suivi (' + cle + ')' };
    }

    /* 2. Formulaire Syren (avec ?admin : saisie par l'administrateur) */
    if (page === 'v2/syren') return { adresse: avec(PAGES.syren, 'admin' in q ? { admin: '' } : {}), motif: 'formulaire Syren' };

    /* 3. Pages d'administration (espace admin, reprise, clés, vue technique) */
    var ra = hash.match(/#admin\/([a-z]+)(?:\/([\w-]+))?/);
    if ('admin' in q || /admin/.test(hash) || page === 'v2/reprise' || page === 'v2/cles' || page === 'base') {
      var pa = { vue: 'synthesia' };
      if (page === 'v2/reprise' || page === 'v2/cles' || page === 'base') pa.sous = 'configuration';
      else if (ra && ONGLETS_ADMIN[ra[1]]) {
        pa.sous = ONGLETS_ADMIN[ra[1]];
        if (ra[1] === 'ticket' && ra[2] && /^[0-9a-f-]{36}$/i.test(ra[2])) pa.demande = ra[2];
      }
      return { adresse: avec(PAGES.admin, pa), motif: 'espace administrateur' };
    }

    /* 4. Intégrations Moodle : tableau d'avancement et formulaire Studio (même test que l'ancien outil, ancre comprise) */
    if ('tableau' in q || /tableau/.test(hash)) return { adresse: avec(PAGES.avancement, { integre: '' }), motif: 'tableau d\'avancement (Moodle)' };
    if ('formulaire' in q || /formulaire/.test(hash)) return { adresse: avec(PAGES.studio, { integre: '' }), motif: 'formulaire Studio intégré (Moodle)' };

    /* 5. Pages sans paramètre */
    if (page === 'v2') return { adresse: PAGES.studio, motif: 'formulaire Studio' };
    if (page === 'v2/suivi') return { adresse: PAGES.suivi, motif: 'page de suivi sans jeton' };
    return { adresse: PAGES.accueil, motif: page ? 'page inconnue (' + page + ')' : 'accueil' };
  }

  function decouper(url) {
    var m = String(url).match(/^(?:[a-z]+:\/\/[^/?#]*)?([^?#]*)(\?[^#]*)?(#.*)?$/i) || [];
    return { pathname: m[1] || '/', search: m[2] || '', hash: m[3] || '' };
  }

  /* Dans le navigateur : redirige tout de suite, sans laisser l'ancienne page dans l'historique */
  function lancer() {
    var r = correspondance({ pathname: location.pathname, search: location.search, hash: location.hash });
    var lien = document.getElementById('nouvelle-adresse');
    if (lien) lien.href = r.adresse;
    location.replace(r.adresse);
  }

  var api = { correspondance: correspondance, PAGES: PAGES, ANCIEN: ANCIEN, NOUVEAU: NOUVEAU, lancer: lancer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    global.RedirectionSynthesia = api;
    if (global.document && global.document.currentScript && global.document.currentScript.hasAttribute('data-lancer')) lancer();
  }
})(typeof window !== 'undefined' ? window : globalThis);
