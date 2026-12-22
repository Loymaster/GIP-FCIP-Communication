/* Fiches produits du Créateur de support de communication (GIP FCIP) : rubriques, habillages et mises en page.
 *
 * Chargé avant generateur.js, qui lui passe ses outils (couleurs, piles, fabriques d'éléments) : window.FICHES(outils)
 * rend les mises en page « f-… », les pages intérieures (verso, fiche de 4 pages) et les briques communes.
 *
 * Sources : fiche officielle du CAFOC (« Fiche Produit Charte Editoriale GIP FCIP », mars 2024) pour les rubriques,
 * fiche ANFH v4 (mars 2025) et pages types du catalogue GRETA (juin 2026) pour l'esprit des mises en page.
 * Les rubriques suivent l'indicateur 1 du référentiel national qualité (Qualiopi).
 *
 * Unités : celles du contexte du générateur (page de 148,5 × 210 unités, k = 1,414 pour un A4).
 */
(function () {
  'use strict';

  /* ----- Rubriques -----
     Informations courtes : libellé et pictogramme. L'ordre est celui de l'affichage. */
  const INFOS = {
    duree: ['Durée', 'Horloge'], date: ['Dates', 'Calendrier'], public: ['Public', 'Duo'], prerequis: ['Prérequis', 'Clé'],
    lieu: ['Lieu', 'Localisation'], modalite: ['Modalités', 'Ecran'], tarif: ['Tarif', 'Euro'], validation: ['Validation', 'Diplômé'],
    accessibilite: ['Accessibilité', 'Accessibilité'], effectif: ['Participants', 'Solo 3'], delais: ['Délai d’accès', 'Drapeau'], intervenants: ['Intervenants', 'Expert']
  };
  /* Textes : titre de la rubrique et pictogramme */
  const RUBRIQUES = {
    texte: ['Présentation', 'Document'], objectifs: ['Objectifs', 'Cible'], modules: ['Programme', 'Livre'], methodes: ['Méthodes pédagogiques', 'Ampoule'],
    moyens: ['Moyens pédagogiques', 'PC portable'], suivi: ['Accompagnement et suivi', 'Mains'], evaluation: ['Évaluation', 'Loupe'],
    certification: ['Certification', 'Médaille'], poursuites: ['Suites de parcours et débouchés', 'Boussole'], chiffres: ['Indicateurs de résultats', 'Histogrammes'],
    atouts: ['Les points forts', 'Etoile'], sessions: ['Prochaines sessions', 'Calendrier'], financement: ['Financement', 'Euro'], citation: ['Témoignage', 'Bulle texte'],
    inscription: ['Comment s’inscrire ?', 'Crayon'], cgv: ['Conditions générales de vente', 'Document'], infos: ['Informations pratiques', 'Exclamation']
  };
  const CHAMPS = ['titre', 'sousTitre', 'texte', 'objectifs', 'duree', 'date', 'public', 'prerequis', 'lieu', 'modalite', 'tarif', 'validation', 'accessibilite',
    'modules', 'methodes', 'evaluation', 'inscription', 'reference', 'domaine', 'financement',
    'typeAction', 'effectif', 'delais', 'intervenants', 'moyens', 'suivi', 'certification', 'poursuites', 'chiffres', 'atouts', 'sessions', 'citation', 'auteur', 'cgv', 'mentions', 'maj'];

  /* Types de fiche : étiquette au-dessus du titre, titres de rubriques adaptés, mises en page conseillées */
  const TYPES = {
    formation: { nom: 'Formation', detail: 'Stage ou module de formation continue.', etiquette: '', layouts: ['f-bandeau', 'f-dynamique', 'f-parcours', 'f-tuiles', 'f-magazine', 'f-tableau'] },
    certifiante: { nom: 'Formation certifiante', detail: 'Diplôme, titre ou certification : code RNCP, certificateur, débouchés.', etiquette: 'Formation certifiante', titres: { objectifs: 'Compétences visées' }, layouts: ['f-certifiante', 'f-tableau', 'f-officielle', 'f-resultats'] },
    journee: { nom: 'Journée d’information', detail: 'Format court : contenus, horaires, intervenants.', etiquette: 'Journée d’information', titres: { modules: 'Contenus' }, layouts: ['f-officielle', 'f-tuiles', 'f-sessions', 'f-claire'] },
    vae: { nom: 'Accompagnement VAE', detail: 'Les étapes de l’accompagnement, de l’information au jury.', etiquette: 'Validation des acquis de l’expérience', titres: { objectifs: 'Ce que l’accompagnement vous apporte', modules: 'Les étapes de l’accompagnement' }, layouts: ['f-parcours', 'f-temoin', 'f-crochets', 'f-colonne'] },
    entreprise: { nom: 'Prestation pour les entreprises', detail: 'Ingénierie, AFEST, conseil, formation sur mesure.', etiquette: 'Offre aux entreprises', titres: { objectifs: 'Ce que nous vous apportons', modules: 'Déroulé de la prestation' }, layouts: ['f-bandes', 'f-magazine', 'f-crochets', 'f-resultats'] },
    apprentissage: { nom: 'Formation en apprentissage', detail: 'Rythme d’alternance, résultats, suites de parcours.', etiquette: 'Formation en apprentissage', titres: { objectifs: 'Compétences visées' }, layouts: ['f-resultats', 'f-temoin', 'f-bandes', 'f-certifiante'] }
  };

  /* Rubriques attendues (référentiel national qualité, indicateur 1), avec les champs qui y répondent */
  const ATTENDUS = [['Objectifs', ['objectifs']], ['Prérequis', ['prerequis']], ['Durée', ['duree']], ['Modalités et méthodes', ['methodes', 'modalite']], ['Délai d’accès', ['delais']], ['Tarif', ['tarif']],
    ['Évaluation', ['evaluation']], ['Accessibilité', ['accessibilite']]];
  const ATTENDUS_CERTIF = [['Certification (libellé, code, certificateur)', ['certification']], ['Suites et débouchés', ['poursuites']], ['Taux d’obtention', ['chiffres']]];

  /* Habillages : forme des titres de rubrique et des cartes, indépendante de la mise en page et des couleurs */
  const HABILLAGES = {
    pastilles: { nom: 'Pastilles', description: 'Rubriques en pastilles de couleur, cartes pleines aux coins arrondis.' },
    soulignes: { nom: 'Soulignés', description: 'Rubriques en gras soulignées d’un trait d’accent, cartes au trait (fiche ANFH).' },
    crochets: { nom: 'Crochets', description: 'Rubriques entre les parenthèses du logo, cadres galbés (catalogue GRETA).' },
    barres: { nom: 'Barres', description: 'Rubriques en barres pleines, cartes à angles droits (fiche officielle du CAFOC).' },
    filets: { nom: 'Filets', description: 'Filets fins et petites capitales, sans fond : le plus sobre.' },
    pictos: { nom: 'Pictos', description: 'Un pictogramme devant chaque rubrique, cartes blanches à liseré d’accent.' }
  };

  const LAYOUTS = {
    'f-officielle': { f: 'fiche', hab: 'barres', nom: 'Officielle', description: 'La fiche du CAFOC : rubriques détaillées à gauche, informations dans une colonne à droite. Celle qui contient le plus de texte.' },
    'f-dynamique': { f: 'fiche', hab: 'soulignes', nom: 'Dynamique', description: 'Page en couleur, titre en flèche, cartes blanches et déroulement en chevrons (d’après la fiche ANFH).' },
    'f-crochets': { f: 'fiche', hab: 'crochets', nom: 'Crochets', description: 'Bandeau vertical sur le bord, rubriques entre parenthèses, cadres galbés (d’après le catalogue GRETA).' },
    'f-bandes': { f: 'fiche', hab: 'pastilles', nom: 'Bandes', description: 'Page en couleur, bandes blanches et d’accent superposées, points forts en pictogrammes (d’après le catalogue GRETA).' },
    'f-parcours': { f: 'fiche', hab: 'pictos', nom: 'Parcours', description: 'Le programme en étapes le long d’un fil, informations dans une colonne claire.' },
    'f-tableau': { f: 'fiche', hab: 'barres', nom: 'Tableau', description: 'Programme en tableau : module, durée, contenus. Terminez l’intitulé par « (30 h) » pour remplir la colonne Durée.' },
    'f-tuiles': { f: 'fiche', hab: 'pastilles', nom: 'Tuiles', description: 'Mosaïque de tuiles de couleur : titre, durée en grand, objectifs, informations.' },
    'f-magazine': { f: 'fiche', hab: 'filets', nom: 'Magazine', description: 'Grande photo, titre sur blanc, contenu sur deux colonnes comme un article.' },
    'f-resultats': { f: 'fiche', hab: 'soulignes', nom: 'Résultats', description: 'Les indicateurs de résultats en grand sous le titre.', besoin: 'chiffres' },
    'f-certifiante': { f: 'fiche', hab: 'pictos', nom: 'Certifiante', description: 'La certification dans un encadré en tête, compétences visées et débouchés.', besoin: 'certification' },
    'f-temoin': { f: 'fiche', hab: 'soulignes', nom: 'Témoin', description: 'Photo et témoignage d’un stagiaire sous le titre.', besoin: 'citation' },
    'f-sessions': { f: 'fiche', hab: 'pastilles', nom: 'Calendrier', description: 'Les prochaines sessions en cartes de calendrier.', besoin: 'sessions' }
  };

  window.FICHES = function (K) {
    const { G, F, IMG, ICO, QR, V, T, versHex, contraste, aplat, pale, surAccent, photoEl, medaillon, entete, texteNu, lignesHtml, coordonnees, lignesContact, liste, nb, dateDecoupee } = K;
    const plein = (h) => !!texteNu(h).trim(), r2 = (v) => Math.round(v * 100) / 100, serre = (v, a, b) => Math.max(a, Math.min(b, v));
    const ch = (c, k) => (c.pref || '') + k;
    const hab = (c) => (HABILLAGES[c.hab] ? c.hab : 'pastilles');
    const titreRub = (c, k) => { const t = TYPES[c.p.ficheType]; return (t && t.titres && t.titres[k]) || RUBRIQUES[k][0]; };

    /* Couleurs selon le fond : blanc ou pâle (« clair »), aplat principal, aplat sombre, accent */
    function ton(c, nom) {
      const S = c.S;
      if (nom === 'aplat') return { titre: S.M, texte: S.T, puce: S.M, fort: S.M, sombre: true };
      if (nom === 'sombre') return { titre: S.MD, texte: 'blanc', puce: S.MD, fort: S.MD, sombre: true };
      if (nom === 'accent') return { titre: S.TA, texte: S.TA, puce: S.TA, fort: S.TA, sombre: true };
      return { titre: S.E, texte: 'gris-texte', puce: S.A, fort: S.E, sombre: false };
    }
    const encre = (S) => (S.hc ? S.E : 'bleu-nuit');

    const petitT = (t) => Math.max(5, r2(t * 0.95));                 // contenus des modules : un peu plus petits que l'intitulé, jamais sous 7 points
    /* ----- Estimation des hauteurs (unités) ----- */
    const ptDe = (c, t) => Math.max(t * c.k, Math.min(t, 7)), mmDe = (c, t) => ptDe(c, t) * 0.3528 / c.k;      // corps réel (pt) et hauteur d'une ligne d'interligne 1
    /* Largeur d'un texte en Marianne, pour un corps de 1 : mesurée si la police est chargée, estimée sinon */
    const larg = (() => {
      let cx = null; const vus = new Map();
      return (mot) => {
        if (vus.has(mot)) return vus.get(mot);
        if (!cx) { try { cx = document.createElement('canvas').getContext('2d'); } catch (e) { cx = null; } }
        const prete = cx && document.fonts && document.fonts.check('500 100px Marianne'); if (!prete) return mot.length * 0.545;
        cx.font = '500 100px Marianne'; const v = cx.measureText(mot).width / 100; if (vus.size > 4000) vus.clear(); vus.set(mot, v); return v;
      };
    })();
    function nbLignes(txt, cap) {
      let n = 1, x = 0; const esp = larg(' ');
      for (const mot of txt.split(/\s+/)) { const w = larg(mot); if (x && x + esp + w > cap) { n++; x = w; } else x += (x ? esp : 0) + w; }
      return n;
    }
    function hTxt(c, html, l, t, inter, puces) {
      const u = mmDe(c, t), cap = Math.max(3, (l - (puces ? 1.9 * u : 0)) / u * 0.98), L = Array.isArray(html) ? html : lignesHtml(html);
      return L.reduce((s, x) => s + nbLignes(texteNu(x).trim(), cap), 0) * u * inter + (puces ? Math.max(0, L.length - 1) * 0.5 * u : 0) + 0.4;
    }

    /* ----- Titre de rubrique selon l'habillage : un ou deux éléments de pile ----- */
    const hRub = (c, mini) => ({ pastilles: 7, soulignes: 7.2, crochets: 6.6, barres: 6, filets: 6.4, pictos: 6.6 }[hab(c)] - (mini ? 1.6 : 0)), sousRub = (mini) => (mini ? 0.9 : 1.8);
    function rubrique(c, titre, picto, o) {
      o = o || {};
      const S = c.S, t = ton(c, o.ton), base = Object.assign({ graisse: 800, taille: o.taille || 8.5, valign: 'middle', html: titre, nom: 'Rubrique ' + titre.toLowerCase(), auto: true, h0: 6 }, o.sp || {});
      const l = Math.min(o.l || 200, texteNu(titre).length * 0.6 * mmDe(c, base.taille) + 2);
      switch (hab(c)) {
        case 'soulignes': return [Object.assign(base, { couleur: t.titre, h0: 4.6 }), { forme: 'rect', l, h: 0.9, fond: o.ton === 'accent' ? t.titre : S.A, nom: 'Soulignement', ecart: 0.4 }];
        case 'crochets': return [Object.assign(base, { graisse: 700, couleur: t.titre, accent: o.ton === 'accent' ? t.titre : S.A, html: '<mark>)</mark>&nbsp;' + titre + '&nbsp;<mark>)</mark>', h0: 5 })];
        case 'barres': return [Object.assign(base, { taille: base.taille * 0.86, majuscules: true, espacement: 0.03, couleur: 'blanc', fond: S.D, arrondi: 0, marge: 2, h0: 5 }, o.ton === 'sombre' || (o.ton === 'aplat' && S.D === S.P) ? { couleur: S.TA, fond: S.A } : {})];
        case 'filets': return [{ forme: 'rect', l: o.l || 200, h: 0.35, fond: t.titre, nom: 'Filet de rubrique' }, Object.assign(base, { graisse: 700, taille: base.taille * 0.82, majuscules: true, espacement: 0.06, couleur: t.titre, h0: 4.4, ecart: 1.2 })];
        case 'pictos': return [Object.assign(base, { couleur: t.titre, puces: picto || 'Etoile', couleurPuce: o.ton === 'accent' ? t.titre : S.A, h0: 5 })];
        default: return [Object.assign(base, { couleur: surAccent(S, false), fond: S.A, arrondi: 5, marge: 2, ajuste: true, h0: 7 }, o.ton === 'accent' ? { couleur: 'blanc', fond: S.D } : {})];
      }
    }

    /* ----- Cartes ----- */
    const dessin = (c, nom, x, y, l, h, corps) => V({ x: c.X(x), y: c.Y(y), l: c.m(l), h: c.m(h), vb: [0, 0, r2(l), r2(h)], svg: corps, nom });
    /* Cadre galbé du catalogue GRETA : les deux côtés suivent la courbe des parenthèses du logo */
    const cadreGalbe = (c, nom, x, y, l, h, trait, fond) => { const g = Math.min(2.6, l * 0.06), f = r2; return dessin(c, nom, x, y, l, h, `<path d="M1.6 .2H${f(l - g - .6)}C${f(l)} ${f(h * .3)} ${f(l)} ${f(h * .7)} ${f(l - g - .6)} ${f(h - .2)}H1.6C.2 ${f(h - .2)} 0 ${f(h - 1.4)} .5 ${f(h - 2.6)}C${f(g)} ${f(h * .7)} ${f(g)} ${f(h * .3)} .5 2.6C0 1.4 .2 .2 1.6 .2Z" fill="${versHex(fond || 'blanc')}" stroke="${versHex(trait)}" stroke-width=".35"/>`); };
    function carte(c, nom, x, y, l, h, o) {
      o = o || {};
      const S = c.S, blanc = !!o.surCouleur, fond = o.fond || (blanc ? 'blanc' : pale(S));
      switch (hab(c)) {
        case 'soulignes': return [c.f(x, y, l, h, { fond: 'blanc', arrondi: 3, bordure: blanc ? null : S.E, epaisseur: blanc ? 0 : 0.3, nom })];
        case 'crochets': return [cadreGalbe(c, nom, x, y, l, h, S.E, 'blanc')];
        case 'barres': return [c.f(x, y, l, h, { fond, arrondi: 0, nom })];
        case 'filets': return blanc ? [c.f(x, y, l, h, { fond: 'blanc', arrondi: 0, nom })] : [c.f(x, y, l, 0.5, { fond: S.A, nom: nom + ' (filet)' })];
        case 'pictos': return [c.f(x, y, l, h, { fond: 'blanc', arrondi: 2, bordure: blanc ? null : pale(S), epaisseur: blanc ? 0 : 0.5, nom }), c.f(x, y, 1, h, { fond: S.A, arrondi: 0.5, nom: nom + ' (liseré)' })];
        default: return [c.f(x, y, l, h, { fond, arrondi: 3, nom })];
      }
    }

    /* ----- Informations courtes ----- */
    const EX_INFOS = [['duree', '35 heures'], ['public', 'Public visé, à compléter'], ['lieu', 'Lieu, à compléter'], ['accessibilite', 'Référent handicap : nous contacter']];
    function infosDe(p, max, sauf) {
      const L = Object.keys(INFOS).filter(k => plein(p[k])).map(k => ({ k, v: p[k], ex: false })), D = L.length ? L : EX_INFOS.map(([k, v]) => ({ k, v, ex: true }));
      return D.filter(x => !(sauf || []).includes(x.k)).slice(0, max || 12);
    }
    const valeurInfo = (c, it, o) => Object.assign({ graisse: 600, interligne: 1.16, couleur: encre(c.S), html: it.v, champ: ch(c, it.k), nom: INFOS[it.k][0], auto: true, exemple: it.ex }, o);
    const colsInfos = (n, l) => { const m = l > 115 ? 4 : l > 80 ? 3 : l > 48 ? 2 : 1; return n <= m ? n : m === 4 && (n === 5 || n === 6 || n === 9) ? 3 : m; };
    /* Cartes d'informations : hauteur commune, calculée sur la plus longue valeur. Page chargée (c.dense) : pictogramme à
       gauche, libellé et valeur à côté, ce qui gagne un tiers de la hauteur. */
    const hCarteInfo = (c, L, lc, t) => (c.dense ? Math.max(8.4, ...L.map(it => 5.6 + hTxt(c, it.v, lc - 10.5, 5.8, 1.12))) : Math.max(11.5, ...L.map(it => 8.6 + hTxt(c, it.v, lc - 5, t, 1.16))));
    function cartesInfos(c, x, y, l, o) {
      o = o || {};
      const S = c.S, L = o.L || infosDe(c.p, Math.min(o.max || 8, [12, 12, 6, 6, 4, 4][c.dense || 0])), n = L.length, els = [], g = c.dense ? 2.2 : 3; els.bas = y; if (!n) return els;
      const t = o.t || 6.5, essai = (cols) => { const rows = Math.ceil(n / cols), lc = (l - g * (cols - 1)) / cols, hc = hCarteInfo(c, L, lc, t); return { cols, rows, lc, hc, h: rows * hc + (rows - 1) * g }; };
      const c0 = o.cols || colsInfos(n, l), { cols, rows, lc, hc } = (c.dense && l > 80 ? [3, 4].filter(k => k <= n).map(essai).sort((a, b) => a.h - b.h)[0] : null) || essai(c0);
      L.forEach((it, j) => {
        const r = Math.floor(j / cols), q = j % cols, xc = x + q * (lc + g), yc = y + r * (hc + g), [lib, ico] = INFOS[it.k], d = !!c.dense, pi = d ? 4.8 : Math.min(5, hc * 0.36), xt = d ? xc + 9 : xc + 2.8;
        els.push(...carte(c, 'Carte ' + lib, xc, yc, lc, hc, { fond: o.fond, surCouleur: o.surCouleur }),
          ICO({ x: c.X(xc + 2.8), y: c.Y(yc + (d ? (hc - pi) / 2 : 2)), l: c.m(pi), h: c.m(pi), icone: ico, couleur: o.ico || S.A, nom: 'Pictogramme ' + lib }),
          c.t(d ? xt : xc + 4.3 + pi, yc + (d ? 1.2 : 2), d ? lc - 10.5 : lc - 6.8 - pi, d ? 3 : pi, { graisse: 800, taille: d ? 5 : 5.6, couleur: S.E, majuscules: true, espacement: 0.03, valign: 'middle', html: lib, nom: 'Libellé ' + lib, auto: true }),
          c.t(xt, yc + (d ? 4.3 : 2.8 + pi), d ? lc - 10.5 : lc - 5.3, hc - (d ? 5 : 4 + pi), valeurInfo(c, it, d ? { taille: 5.8, interligne: 1.12, valign: 'top' } : { taille: t, valign: 'middle' })));
      });
      els.bas = y + rows * hc + (rows - 1) * g;
      return els;
    }
    const nbInfos = (c, o) => (o.recto ? 12 : [8, 8, 6, 6, 4, 4][c.dense || 0]);
    const hInfos = (c, l, o) => cartesInfos(c, 0, 0, l, o).bas;
    /* Informations en lignes, dans une colonne : pictogramme et libellé, valeur dessous */
    const hLignesInfos = (c, l, L, t) => L.reduce((s, it) => s + 5.6 + hTxt(c, it.v, l, t, 1.16), 0) + (L.length - 1) * 1.8;
    function lignesInfos(c, x, y, l, h, o) {
      o = o || {};
      const tn = ton(c, o.ton), els = []; let L = o.L || infosDe(c.p, 12), t = o.tMax || 7.4;
      const hl = (it, t) => 5.6 + hTxt(c, it.v, l, t, 1.16), tot = (t) => hLignesInfos(c, l, L, t);
      while (t > 5 && tot(t) > h) t = r2(t - 0.1);
      while (L.length > 1 && tot(t) > h) L = L.slice(0, -1);
      const g = 1.8 + serre((h - tot(t)) / Math.max(1, L.length - 1), 0, o.gMax ?? 3.5); let yy = y;
      for (const it of L) {
        const [lib, ico] = INFOS[it.k], hi = hl(it, t);
        els.push(ICO({ x: c.X(x), y: c.Y(yy + 0.2), l: c.m(4.4), h: c.m(4.4), icone: ico, couleur: tn.puce, nom: 'Pictogramme ' + lib }),
          c.t(x + 6, yy, l - 6, 4.8, { graisse: 800, taille: 5.8, couleur: tn.titre, majuscules: true, espacement: 0.03, valign: 'middle', html: lib, nom: 'Libellé ' + lib, auto: true }),
          c.t(x, yy + 5.4, l, hi - 5.4, valeurInfo(c, it, { taille: t, couleur: tn.sombre ? tn.texte : encre(c.S) })));
        yy += hi + g;
      }
      els.bas = yy - g;
      return els;
    }

    /* ----- Programme par modules : « Intitulé (30 h) | contenu ; contenu », un module par ligne ----- */
    function modulesDe(p) {
      const L = lignesHtml(p.modules).map(t => { const i = t.indexOf('|'), r = i >= 0 ? t.slice(i + 1) : ''; return { t: (i >= 0 ? t.slice(0, i) : t).trim(), pts: r.split(/\s*;\s*/).map(x => x.trim()).filter(plein) }; });
      if (L.length) return { L, ex: false };
      return { ex: true, L: [1, 2, 3, 4].map(i => ({ t: 'Module ' + i + ' : intitulé à compléter', pts: ['Premier contenu', 'Deuxième contenu'] })) };
    }
    const dureeDe = (t) => { const m = /^(.*\S)\s*\(\s*(\d[^()]*?)\s*\)\s*$/.exec(t); return m ? [m[1], m[2]] : [t, '']; };
    const maxModules = (c) => (c.dense > 4 ? 4 : 12);               // dernier recours : quatre modules, le reste est signalé dans les contrôles
    /* Géométrie d'un module : largeur utile des textes et hauteur souhaitée en corps t */
    function mesureModule(c, m, l, t, mode, ligne) {
      const d = !!c.dense, li = mode === 'liste' ? l - 9 : mode === 'chevrons' ? l - 13 : mode === 'frise' ? l - 14 : l - 6, tt = t * 1.06;
      const hT = Math.max(mode === 'cartes' ? (d ? 5 : 6) : d ? 3.6 : 4.6, hTxt(c, m.t, li, tt, 1.1) + (mode === 'cartes' ? (d ? 1 : 1.6) : 0.4)), hP = m.pts.length ? hTxt(c, ligne ? [m.pts.join(' ; ')] : m.pts, li, t * 0.95, 1.2, !ligne) : 0;
      return { li, hT, hP, h: hT + (hP ? hP + (d ? 0.9 : 1.2) : 0) + ((d ? { cartes: 1.2, chevrons: 3.4, frise: 2.8, liste: 0.4 } : { cartes: 1.8, chevrons: 4.6, frise: 3.6, liste: 0.8 })[mode] ?? 1) };
    }
    const colsModules = (n, l) => (n > 1 && l > 80 ? 2 : 1), ecartMod = (mode, d) => (d ? (mode === 'chevrons' ? 1.4 : 1.7) : mode === 'liste' ? 2.2 : mode === 'chevrons' ? 2 : 2.6);
    function rangees(c, L, l, t, o) {
      const mode = o.mode, cols = o.cols || colsModules(L.length, l), g = mode === 'chevrons' ? 1.5 : 3, lc = (l - g * (cols - 1)) / cols, R = [];
      for (let i = 0; i < L.length; i += cols) R.push(Math.max(...L.slice(i, i + cols).map(m => mesureModule(c, m, lc, t, mode, o.ligne).h)));
      return { R, cols, g, lc, tot: R.reduce((a, b) => a + b, 0) + ecartMod(mode, c.dense) * (R.length - 1) };
    }
    const modeModules = (c, o) => (o.mode || (o.liste ? 'liste' : 'cartes'));
    function hModules(c, l, t, o) {
      o = o || {}; const L = modulesDe(c.p).L.slice(0, maxModules(c)), mode = modeModules(c, o);
      return mode === 'tableau' ? tableau(c, 0, 0, l, 999, { t, ligne: o.ligne }).bas : rangees(c, L, l, t, Object.assign({}, o, { mode })).tot;
    }
    const txMod = (c, M, j, part, o) => Object.assign({ auto: true, liste: 'modules', rang: j, part, exemple: M.ex, fo: c.fo, nom: (part === 't' ? 'Module ' : part === 'd' ? 'Durée module ' : 'Contenus module ') + (j + 1) }, o);
    function cartesModules(c, x, y, l, h, o) {
      o = o || {};
      const S = c.S, M = modulesDe(c.p), L = M.L.slice(0, o.max || maxModules(c)), mode = modeModules(c, o), tn = ton(c, o.ton), els = [], hb = hab(c);
      if (mode === 'tableau') return tableau(c, x, y, l, h, o);
      // place insuffisante, même à 7 points : les contenus passent de la liste à la ligne (« a ; b ; c »)
      let t = o.tMax || 7.4, ligne = !!o.ligne; const mesurer = () => rangees(c, L, l, t, Object.assign({}, o, { mode, ligne })); let G0 = mesurer();
      while (G0.tot > h && (t > 5 || !ligne)) { if (t > 5) t = r2(t - 0.1); else { ligne = true; t = Math.min(6.2, o.tMax || 7.4); } G0 = mesurer(); }
      if (G0.tot > h + 0.5) c.manque = (c.manque || 0) + G0.tot - h; else if (ligne) c.manque = (c.manque || 0) + 0.01;
      const { R, cols, g, lc } = G0, nr = R.length, reste = h - G0.tot, comp = reste < 0 ? h / G0.tot : 1;
      const plus = mode === 'liste' ? 0 : serre(reste / nr, 0, R[0] * 0.3), ge = ecartMod(mode, c.dense) * comp + serre((reste - plus * nr) / Math.max(1, nr - 1), 0, mode === 'liste' ? 3.5 : 1.5);
      let yc = y;
      const Y = R.map(v => { const r = { y: yc, h: v * comp + plus }; yc += r.h + ge; return r; });
      if (mode === 'frise') els.push(c.f(x + 3.1, y + 3, 0.8, Math.max(2, Y[nr - 1].y - y + 1), { fond: S.A, nom: 'Fil du parcours' }));
      L.forEach((m, j) => {
        const q = j % cols, { y: ym, h: hm } = Y[Math.floor(j / cols)], xm = x + q * (lc + g), num = String(j + 1), mes = mesureModule(c, m, lc, t, mode, ligne), hT = mes.hT * comp;
        const contenus = (xx, yy, ll, hh, o2) => m.pts.length ? [c.t(xx, yy, ll, hh, txMod(c, M, j, 'p', Object.assign({ graisse: 400, taille: petitT(t), interligne: 1.2, couleur: 'gris-texte', puces: ligne ? null : 'Coche', couleurPuce: S.A, html: m.pts.join(ligne ? ' ; ' : '<br>') }, o2)))] : [];
        if (mode === 'liste' || mode === 'frise') {
          const xi = mode === 'liste' ? xm + 9 : xm + 10, carteF = mode === 'frise', yt = ym + (carteF ? 1.4 : 0), d = carteF ? 7 : 6;
          if (carteF) els.push(...carte(c, 'Carte module ' + num, xm + 9, ym, lc - 9, hm, { surCouleur: tn.sombre }));
          els.push(c.f(xm, yt - 0.4, d, d, { forme: 'ellipse', fond: S.A, bordure: carteF ? 'blanc' : null, epaisseur: carteF ? 0.7 : 0, nom: 'Pastille module ' + num }),
            c.t(xm, yt - 0.4, d, d, { graisse: 800, taille: 6.6, couleur: surAccent(S, false), align: 'center', valign: 'middle', html: num, nom: 'Numéro module ' + num }),
            c.t(xi + (carteF ? 2 : 0), yt, mes.li, hT, txMod(c, M, j, 't', { graisse: 800, taille: r2(t * 1.06), interligne: 1.1, couleur: carteF ? S.E : tn.titre, valign: 'middle', html: m.t })),
            ...contenus(xi + (carteF ? 2 : 0), yt + hT + 0.8, mes.li, ym + hm - yt - hT - (carteF ? 2 : 0.8), carteF ? {} : { couleur: tn.texte, couleurPuce: tn.puce }));
          return;
        }
        if (mode === 'chevrons') {   // cartes blanches et foncées alternées, pointe vers le module suivant (fiche ANFH)
          const v2 = c.dense ? 1.4 : 2, clair = (Math.floor(j / cols) % 2) === 0, fond = clair ? 'blanc' : S.D, pointe = Math.min(12, 300 / lc * 1.2);
          els.push(c.f(xm, ym, lc, hm, { forme: 'fleche', pente: pointe, fond, nom: 'Chevron module ' + num }),
            c.t(xm + 4, ym + v2, mes.li, hT, txMod(c, M, j, 't', { graisse: 800, taille: r2(t * 1.06), interligne: 1.1, couleur: clair ? S.E : S.MD, valign: 'middle', html: m.t })),
            ...contenus(xm + 4, ym + v2 + hT + 0.5, mes.li, hm - hT - 2 * v2 + 0.2, clair ? {} : { couleur: 'blanc', couleurPuce: S.MD }));
          return;
        }
        const plat = { pastilles: 1, barres: 1 }[hb];                                                        // intitulé sur bandeau plein, ou en couleur sur la carte
        els.push(...carte(c, 'Carte module ' + num, xm, ym, lc, hm, { surCouleur: tn.sombre, fond: o.fond }));
        if (plat && o.bord && hb === 'pastilles') { const k = els[els.length - 1]; k.bordure = o.bord; k.epaisseur = c.m(0.35); }
        if (plat) els.push(c.f(xm, ym, lc, hT, { fond: o.tete || (tn.sombre ? S.D : S.P), arrondi: hb === 'barres' ? 0 : 3, nom: 'Bandeau module ' + num }));
        else if (hb === 'soulignes' && !c.dense) els.push(c.f(xm + 3, ym + hT + 0.6, Math.min(mes.li, 24), 0.7, { fond: S.A, nom: 'Soulignement module ' + num }));
        els.push(c.t(xm + 3, ym + (plat ? 0.3 : 1), mes.li, hT - 0.6, txMod(c, M, j, 't', { graisse: 800, taille: r2(t * 1.06), interligne: 1.1, couleur: plat ? (o.teteTexte || (tn.sombre && !o.tete ? 'blanc' : S.T)) : S.E, valign: 'middle', html: m.t })),
          ...contenus(xm + 3, ym + hT + (c.dense ? 0.9 : 1.4), mes.li, hm - hT - (c.dense ? 1.4 : 2.2), {}));
      });
      els.bas = Y[nr - 1].y + Y[nr - 1].h;
      return els;
    }
    /* Programme en tableau : module, durée (si elle est donnée entre parenthèses), contenus */
    function tableau(c, x, y, l, h, o) {
      const S = c.S, M = modulesDe(c.p), L = M.L.slice(0, maxModules(c)).map(m => { const [t, d] = dureeDe(m.t); return { t, d, pts: m.pts }; }), els = [], avecD = L.some(m => m.d), hb = hab(c);
      const l1 = l * 0.34, l2 = avecD ? 17 : 0, l3 = l - l1 - l2, hE = 6.5;
      let ligne = !!o.ligne; const hl = (m, t) => Math.max(5.6, hTxt(c, m.t, l1 - 5, t * 1.04, 1.12) + 2.2, (m.pts.length ? hTxt(c, ligne ? [m.pts.join(' ; ')] : m.pts, l3 - 5, t * 0.95, 1.2, !ligne) : 0) + 2.2);
      let t = o.t || o.tMax || 7.4; const tot = (t) => hE + L.reduce((s, m) => s + hl(m, t), 0);
      if (!o.t) { while (tot(t) > h && (t > 5 || !ligne)) { if (t > 5) t = r2(t - 0.1); else { ligne = true; t = 6.2; } } if (tot(t) > h + 0.5) c.manque = (c.manque || 0) + tot(t) - h; else if (ligne) c.manque = (c.manque || 0) + 0.01; }
      const comp = Math.min(1, (h - hE) / (tot(t) - hE)), plus = o.t ? 0 : serre((h - tot(t)) / L.length, 0, 3), arr = hb === 'barres' || hb === 'filets' ? 0 : 2;
      els.push(c.f(x, y, l, hE, { fond: S.D, arrondi: arr, nom: 'En-tête du tableau' }));
      const tete = (xx, ll, txt, al) => c.t(xx, y, ll, hE, { graisse: 800, taille: 6, couleur: 'blanc', majuscules: true, espacement: 0.03, align: al || 'left', valign: 'middle', html: txt, nom: 'Colonne ' + txt.toLowerCase(), auto: true });
      els.push(tete(x + 2.5, l1 - 5, 'Module'), ...(avecD ? [tete(x + l1, l2, 'Durée', 'center')] : []), tete(x + l1 + l2 + 2.5, l3 - 5, 'Contenus'));
      let yy = y + hE;
      L.forEach((m, j) => {
        const hr = hl(m, t) * comp + plus;
        els.push(j % 2 ? c.f(x, yy, l, hr, { fond: 'blanc', nom: 'Ligne ' + (j + 1) }) : c.f(x, yy, l, hr, { fond: pale(S), nom: 'Ligne ' + (j + 1) }),
          c.t(x + 2.5, yy + 1, l1 - 5, hr - 2, txMod(c, M, j, 't', { graisse: 800, taille: r2(t * 1.04), interligne: 1.12, couleur: S.E, valign: 'middle', html: m.t })));
        if (avecD) els.push(c.t(x + l1, yy + 1, l2, hr - 2, txMod(c, M, j, 'd', { graisse: 700, taille: t, couleur: encre(S), align: 'center', valign: 'middle', html: m.d ? nb(m.d) : '' })));
        if (m.pts.length) els.push(c.t(x + l1 + l2 + 2.5, yy + 1, l3 - 5, hr - 2, txMod(c, M, j, 'p', { graisse: 400, taille: petitT(t), interligne: 1.2, couleur: 'gris-texte', puces: ligne ? null : 'Coche', couleurPuce: S.A, valign: 'middle', html: m.pts.join(ligne ? ' ; ' : '<br>') })));
        yy += hr;
      });
      els.push(c.f(x, yy, l, 0.5, { fond: S.A, nom: 'Fin du tableau' }));
      els.bas = yy + 0.5;
      return els;
    }

    /* ----- Listes à deux parties : points forts, sessions, résultats ----- */
    const PICTOS_ATOUTS = ['Diplômé', 'Drapeau', 'Puzzle', 'Etoile'];
    const txListe = (c, it, nomL, part, o) => Object.assign({ auto: true, liste: nomL, rang: it.i, part, exemple: it.ex, fo: c.fo }, o);
    /* Points forts : pictogramme dans un disque, intitulé, précision ; en ligne */
    function atouts(c, x, y, l, h, o) {
      o = o || {};
      const S = c.S, tn = ton(c, o.ton), L = liste(c.p, 'atouts', 4), n = L.length, g = 4, lc = (l - g * (n - 1)) / n, d = Math.min(13, h * 0.42), els = [];
      const fondD = o.ton === 'accent' ? S.D : S.A, icoD = o.ton === 'accent' ? 'blanc' : surAccent(S, true);
      L.forEach((it, j) => {
        const xc = x + j * (lc + g), xd = xc + (lc - d) / 2;
        els.push(c.f(xd, y, d, d, { forme: 'ellipse', fond: fondD, bordure: tn.sombre ? 'blanc' : null, epaisseur: tn.sombre ? 0.7 : 0, nom: 'Disque ' + (j + 1) }),
          ICO({ x: c.X(xd + d * 0.24), y: c.Y(y + d * 0.24), l: c.m(d * 0.52), h: c.m(d * 0.52), icone: PICTOS_ATOUTS[j % 4], couleur: icoD, nom: 'Pictogramme point fort ' + (j + 1) }),
          ...pileFixe(c, 'atout-' + (j + 1), xc, y + d + 1.5, lc, h - d - 1.5, 'haut', [
            txListe(c, it, 'atouts', 't', { graisse: 800, taille: 7.6, interligne: 1.1, couleur: tn.sombre ? tn.texte : S.E, align: 'center', html: it.a, nom: 'Point fort ' + (j + 1), h0: 4 }),
            txListe(c, it, 'atouts', 'd', { graisse: 400, taille: 6.6, interligne: 1.15, couleur: tn.sombre ? tn.texte : 'gris-texte', align: 'center', html: it.b, nom: 'Précision point fort ' + (j + 1), h0: 4, ecart: 0.8 })]));
      });
      return els;
    }
    const hAtouts = (c, l) => { const L = liste(c.p, 'atouts', 4), lc = (l - 4 * (L.length - 1)) / L.length; return 14.5 + Math.max(...L.map(i => hTxt(c, i.a, lc, 7.6, 1.1) + (i.b ? hTxt(c, i.b, lc, 6.6, 1.15) + 0.8 : 0))); };
    /* Résultats en ligne : grand chiffre, légende ; dans des cartes ou directement sur l'aplat */
    function resultats(c, x, y, l, h, o) {
      o = o || {};
      const S = c.S, tn = ton(c, o.ton), L = liste(c.p, 'chiffres', o.max || 4), n = L.length, cols = o.cols || n, rows = Math.ceil(n / cols), g = 3, lc = (l - g * (cols - 1)) / cols, hc = (h - g * (rows - 1)) / rows, els = [];
      const lMax = Math.max(2, ...L.map(i => texteNu(i.a).length)), tN = Math.min(o.taille || 24, hc * 1.05, lc / (0.66 * lMax) / 0.3528);
      L.forEach((it, j) => {
        const xc = x + (j % cols) * (lc + g), yc = y + Math.floor(j / cols) * (hc + g), nu = o.ton && o.nu;
        if (!nu) els.push(...carte(c, 'Carte résultat ' + (j + 1), xc, yc, lc, hc, { surCouleur: tn.sombre }));
        else if (j % cols) els.push(c.f(xc - g / 2 - 0.15, yc + 1, 0.3, hc - 2, { fond: tn.titre, opacite: 0.6, nom: 'Filet' }));
        els.push(c.t(xc + 1.5, yc + hc * 0.06, lc - 3, hc * 0.48, txListe(c, it, 'chiffres', 'n', { graisse: 800, taille: r2(tN), interligne: 1, couleur: nu ? tn.titre : S.E, align: 'center', valign: 'bottom', html: nb(it.a), nom: 'Résultat ' + (j + 1) })),
          c.t(xc + 1.5, yc + hc * 0.58, lc - 3, hc * 0.38, txListe(c, it, 'chiffres', 'l', { graisse: 500, taille: 6.6, interligne: 1.12, couleur: nu ? tn.texte : encre(S), align: 'center', html: it.b, nom: 'Légende résultat ' + (j + 1) })));
      });
      return els;
    }
    /* Sessions : date en carte de calendrier, lieu ou horaire à côté */
    function sessions(c, x, y, l, h, o) {
      o = o || {};
      const S = c.S, tn = ton(c, o.ton), L = liste(c.p, 'sessions', o.max || 8), n = L.length, cols = o.cols || (l > 80 && n > 1 ? 2 : 1), rows = Math.ceil(n / cols), g = 2.6, lc = (l - 3 * (cols - 1)) / cols, hc = serre((h - g * (rows - 1)) / rows, 6, o.hMax || 13), els = [];
      L.forEach((it, j) => {
        const xc = x + (j % cols) * (lc + 3), yc = y + Math.floor(j / cols) * (hc + g), pi = Math.min(6, hc * 0.5);
        els.push(...carte(c, 'Carte session ' + (j + 1), xc, yc, lc, hc, { surCouleur: tn.sombre }),
          ICO({ x: c.X(xc + 3), y: c.Y(yc + (hc - pi) / 2), l: c.m(pi), h: c.m(pi), icone: 'Calendrier', couleur: S.A, nom: 'Pictogramme session ' + (j + 1) }),
          ...pileFixe(c, 'session-' + (j + 1), xc + 5.5 + pi, yc + 0.8, lc - 8 - pi, hc - 1.6, 'milieu', [
            txListe(c, it, 'sessions', 'd', { graisse: 800, taille: 7.4, interligne: 1.1, couleur: S.E, html: it.a, nom: 'Session ' + (j + 1), h0: 4 }),
            txListe(c, it, 'sessions', 'l', { graisse: 500, taille: 6.4, interligne: 1.12, couleur: 'gris-texte', html: it.b, nom: 'Lieu session ' + (j + 1), h0: 3.5, ecart: 0.4 })]));
      });
      els.bas = y + rows * hc + (rows - 1) * g;
      return els;
    }
    /* Témoignage : texte entre guillemets, nom dessous */
    function temoignage(c, x, y, l, h, o) {
      o = o || {};
      const tn = ton(c, o.ton), p = c.p, ex = !plein(p.citation);
      return pileFixe(c, 'temoignage', x, y, l, h, o.ancre || 'milieu', [
        { graisse: 500, italique: true, taille: o.taille || 9, interligne: 1.25, couleur: tn.sombre ? tn.texte : encre(c.S), accent: tn.puce, html: ex ? (c.dense > 1 ? 'Une ou deux phrases, à la première personne.' : 'Une ou deux phrases, à la première personne, avec l’accord de la personne.') : p.citation, champ: ch(c, 'citation'), exemple: ex, nom: 'Citation', auto: true, grandir: 1.25, grandirLibre: true, h0: 12 },
        plein(p.auteur) || ex ? { graisse: 800, taille: 7, interligne: 1.2, couleur: tn.titre, html: plein(p.auteur) ? p.auteur : 'Prénom Nom, fonction', champ: ch(c, 'auteur'), exemple: !plein(p.auteur), nom: 'Auteur', auto: true, h0: 4, ecart: 2 } : null]);
    }

    /* Pile dont le contenu court reste en haut de sa zone (pas de recentrage optique) */
    function pileFixe(c, nom, x, y, l, h, ancre, specs) { const els = c.pile(nom, x, y, l, h, ancre, specs.flat().filter(Boolean)); c.piles[nom].fixe = true; return els; }

    /* ----- Inscription ----- */
    const EX_INSCRIPTION = 'Contactez-nous pour connaître les prochaines sessions et vous inscrire.';
    /* Assez large : le texte à gauche, les coordonnées à droite ; sinon l'un sous l'autre */
    function mesureInscription(c, l, o) {
      const d = c.dense > 1, q = c.qr && !(o || {}).sansQr ? 22 : 0, inter = ['soulignes', 'pictos'].includes(hab(c)) ? 9 : 0, li = l - 10 - inter - q, co = lignesContact(c.p), deux = l > 100 && co.length > 0, l1 = deux ? li * 0.46 : li, l2 = deux ? li - l1 - 5 : li;
      const h1 = 5.6 + 1.6 + hTxt(c, plein(c.p.inscription) ? c.p.inscription : EX_INSCRIPTION, l1, 6.8, 1.28), h2 = co.length ? hTxt(c, co, l2, 6.2, 1.28) : 0;
      return { inter, l1, l2, deux, h: serre((deux ? Math.max(h1, h2) : h1 + (h2 ? h2 + 2 : 0)) + (d ? 4 : 7), q ? (d ? 19 : 22) : d ? 14 : 16, 40) };
    }
    const hInscription = (c, l) => mesureInscription(c, l).h;
    function encadreInscription(c, x, y, l, h, o) {
      o = o || {};
      const S = c.S, p = c.p, q = c.qr && !o.sansQr ? serre(h - 5, 12, 24) : 0, els = [], cT = o.texte || S.T, hb = hab(c), arr = { barres: 0, filets: 0, pictos: 2 }[hb] ?? 4, { inter, l1, l2, deux } = mesureInscription(c, l + (22 - (q ? q : 22)), o);
      if (hb === 'crochets' && !o.fond) els.push(cadreGalbe(c, 'Encadré inscription', x, y, l, h, S.P, S.P));
      else els.push(c.f(x, y, l, h, o.fond ? { fond: o.fond, arrondi: arr, nom: 'Encadré inscription' } : aplat(c, 90, { arrondi: arr, nom: 'Encadré inscription', cyan: false })));
      const xt = x + 5 + inter, co = { graisse: 700, taille: deux ? 6.2 : 6.5, interligne: 1.28, couleur: cT, html: coordonnees(p), champ: 'contact', nom: 'Coordonnées', auto: true, h0: 9, ecart: 2 };
      if (inter) els.push(c.f(x + 4, y + h / 2 - 4, 8, 8, { forme: 'ellipse', fond: o.fond === S.A ? S.D : S.A, nom: 'Disque inscription' }), c.t(x + 4, y + h / 2 - 4, 8, 8, { graisse: 800, taille: 11, couleur: o.fond === S.A ? 'blanc' : surAccent(S, false), align: 'center', valign: 'middle', html: '?', nom: 'Point d’interrogation' }));
      els.push(...pileFixe(c, 'inscription', xt, y + 1.8, l1, h - 3.6, 'milieu', [
        { graisse: 800, taille: 9.5, couleur: cT, html: 'Comment s’inscrire ?', nom: 'Rubrique inscription', auto: true, h0: 5.4 },
        Object.assign({ graisse: 500, taille: 6.8, interligne: 1.28, couleur: cT, accent: o.accent || S.M, nom: 'Inscription', auto: true, champ: ch(c, 'inscription'), h0: 8, ecart: 1.6 }, plein(p.inscription) ? { html: p.inscription } : { html: EX_INSCRIPTION, exemple: true }),
        deux ? null : co]));
      if (deux) els.push(c.f(xt + l1 + 2.2, y + 4, 0.3, h - 8, { fond: cT, opacite: 0.45, nom: 'Filet des coordonnées' }), ...pileFixe(c, 'coordonnees', xt + l1 + 5, y + 1.8, l2, h - 3.6, 'milieu', [co]));
      if (q) els.push(QR({ x: c.X(x + l - 3 - q), y: c.Y(y + (h - q) / 2), l: c.m(q), h: c.m(q), texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }));
      return els;
    }

    /* ----- Flux : une suite de rubriques dans une colonne -----
       Le corps du texte est le plus grand qui fait tenir toutes les rubriques ; si même à 7 points tout ne tient pas,
       les dernières rubriques sont laissées de côté (elles passent au verso, ou sont signalées dans les contrôles). */
    const EXEMPLES = { objectifs: 'Premier objectif, formulé avec un verbe d’action<br>Deuxième objectif, à compléter<br>Troisième objectif, à compléter',
      texte: 'Deux ou trois phrases : à qui s’adresse la formation, ce qu’elle apporte.', methodes: 'Méthodes pédagogiques, à compléter', evaluation: 'Modalités d’évaluation, à compléter',
      certification: 'Libellé exact, code RNCP ou RS, certificateur, date d’enregistrement, niveau', poursuites: 'Suites de parcours, équivalences, métiers visés, à compléter', financement: 'Financements possibles, à compléter', suivi: 'Accompagnement et suivi, à compléter', moyens: 'Moyens pédagogiques, à compléter' };
    const estPlein = (p, k) => (k === 'infos' ? infosDe(p).some(x => !x.ex) : plein(p[k]));
    function bloc(c, q, o) {
      const k = q.k, p = c.p, rempli = estPlein(p, k); if (!rempli && !q.force) return null;
      const tn = ton(c, o.ton), titre = q.titre === '' ? null : q.titre || (RUBRIQUES[k] ? titreRub(c, k) : INFOS[k][0]), picto = (RUBRIQUES[k] || INFOS[k])[1], mini = !!o.mini, hR = titre ? hRub(c, mini) + sousRub(mini) : 0, tR = mini ? 7 : 8.5;
      const tete = (x, y, l) => (titre ? pileFixe(c, 'rubrique-' + k, x, y, l, hRub(c, mini), 'haut', rubrique(c, titre, picto, { ton: o.ton, l, taille: tR })) : []);
      const special = (h, rendre) => ({ k, h: (l, t) => hR + h(l, t), rendre: (x, y, l, hh, t) => [...tete(x, y, l), ...rendre(x, y + hR, l, hh - hR, t)] });
      if (k === 'modules') return Object.assign(special((l, t) => hModules(c, l, Math.min(t, 7.4), Object.assign({}, q, { ligne: o.ligne || q.ligne })), (x, y, l, h, t) => cartesModules(c, x, y, l, h, Object.assign({ ton: o.ton, tMax: Math.min(t, 7.4) }, q, { ligne: o.ligne || q.ligne }))), { etire: true, force: q.force });
      if (k === 'chiffres') { const n = liste(p, 'chiffres', 4).length, cols = (l) => (l > 80 ? n : Math.min(n, 2)); return special((l) => Math.ceil(n / cols(l)) * 18 - 3, (x, y, l, h) => resultats(c, x, y, l, h, { ton: o.ton, cols: cols(l), taille: 18 })); }
      if (k === 'atouts') return special((l) => hAtouts(c, l), (x, y, l, h) => atouts(c, x, y, l, h, { ton: o.ton }));
      if (k === 'sessions') { const L = liste(p, 'sessions', 8), cols = (l) => (l > 80 && L.length > 1 ? 2 : 1); return special((l) => Math.ceil(L.length / cols(l)) * 13.1 - 2.6, (x, y, l, h) => sessions(c, x, y, l, h, { ton: o.ton, cols: cols(l) })); }
      if (k === 'citation') return special((l) => hTxt(c, p.citation || 'x'.repeat(90), l, 8, 1.25) + (plein(p.auteur) ? hTxt(c, p.auteur, l, 7, 1.2) + 2 : 0) + 1, (x, y, l, h) => temoignage(c, x, y, l, h, { ton: o.ton, taille: 8, ancre: 'haut' }));
      if (k === 'infos') { const L = q.L || infosDe(p, 12, q.sauf); if (!L.length) return null; return special((l) => hInfos(c, l, { L }), (x, y, l) => cartesInfos(c, x, y, l, { L, surCouleur: tn.sombre })); }
      // texte : puces dès deux lignes (toujours pour les objectifs, jamais pour la présentation)
      const html = rempli ? p[k] : EXEMPLES[k] || 'À compléter', puces = k === 'objectifs' ? 'Flèche' : !['texte', 'certification', 'cgv'].includes(k) && lignesHtml(html).length > 1 ? 'Coche' : null, inter = puces ? 1.24 : 1.32;
      const special2 = k === 'certification' ? 1.0 : k === 'objectifs' ? 1.03 : 1;
      return { k, force: q.force, h: (l, t) => hR + hTxt(c, html, l, t * special2, inter, puces), rendre: (x, y, l, h, t) => pileFixe(c, 'rub-' + k, x, y, l, h, 'haut', [
        ...(titre ? rubrique(c, titre, picto, { ton: o.ton, l, taille: tR }) : []),
        Object.assign({ graisse: k === 'objectifs' ? 500 : 400, taille: r2(t * special2), interligne: inter, couleur: tn.sombre ? tn.texte : k === 'objectifs' ? encre(c.S) : tn.texte, accent: tn.fort, html, champ: ch(c, k), exemple: !rempli, nom: titre || RUBRIQUES[k][0], auto: true, h0: 6, ecart: titre ? sousRub(mini) : 0 }, puces ? { puces, couleurPuce: tn.puce } : {})]) };
    }
    function flux(c, x, y, l, h, cles, o) {
      o = o || {};
      const blocs = () => cles.filter(Boolean).map(q => bloc(c, typeof q === 'string' ? { k: q } : q, o)).filter(Boolean); let L = blocs(); const els = []; els.bas = y; if (!L.length) return els;
      if (h < 6) { c.manque = (c.manque || 0) + (L.some(b => b.force) ? 60 : 0.3); return els; }
      const g = o.g ?? (o.mini || c.dense ? 2.6 : 4), tot = (t) => L.reduce((s, b) => s + b.h(l, t), 0) + g * (L.length - 1); let t = o.tMax || 7.8;
      while (t > 5 && tot(t) > h) t = r2(t - 0.1);
      if (tot(t) > h && L.some(b => b.etire)) { o = Object.assign({}, o, { ligne: true }); L = blocs(); c.manque = (c.manque || 0) + 0.01; }
      while (tot(t) > h && L.some(b => !b.force) && L.length > 1) { const i = L.map(b => !b.force).lastIndexOf(true); L.splice(i, 1); c.manque = (c.manque || 0) + 0.3; }
      if (tot(t) > h + 0.5) c.manque = (c.manque || 0) + tot(t) - h;
      while (t < (o.tMax || 7.8) && tot(r2(t + 0.1)) <= h) t = r2(t + 0.1);
      const reste = h - tot(t), aEtirer = L.filter(b => b.etire).length, gp = g + serre(reste / Math.max(1, L.length - (aEtirer ? 0 : 1)) * (aEtirer ? 0.4 : 1), 0, o.gMax ?? 4), dispo = Math.max(0, h - tot(t) - (gp - g) * (L.length - 1));
      let yy = y;
      for (const b of L) { const hb = Math.min(b.h(l, t), h) + (b.etire ? dispo * 0.8 / aEtirer : 0); els.push(...b.rendre(x, yy, l, hb, t)); yy += hb + gp; }
      els.bas = yy - gp;
      return els;
    }
    /* Deux colonnes équilibrées, même corps de texte des deux côtés. Page chargée : rubriques plus serrées, puis les
       dernières de la liste sont écartées (et signalées dans les contrôles). */
    function fluxDouble(c, x, y, l, h, cles, o) {
      const lc = (l - 7) / 2, tMax = (o && o.tMax) || 7.8; let Q = cles.filter(Boolean).filter(q => bloc(c, typeof q === 'string' ? { k: q } : q, o || {}));
      const essai = (t, mini) => {      // chaque rubrique va dans la colonne la moins haute
        const A = [], B = [], g = mini ? 2.6 : 4; let a = 0, b = 0;
        for (const q of Q) { const hh = bloc(c, typeof q === 'string' ? { k: q } : q, Object.assign({}, o, { mini })).h(lc, t) + g; if (a <= b) { A.push(q); a += hh; } else { B.push(q); b += hh; } }
        return { A, B, t, mini, h: Math.max(a, b) - g };
      };
      let E = null;
      while (!E) {
        for (const mini of [false, true]) { let t = tMax; const bas = mini ? 5 : 5.8; while (t > bas && essai(t, mini).h > h) t = r2(t - 0.1); const e = essai(t, mini); if (e.h <= h) { E = e; break; } }
        if (!E) { if (Q.length < 2) E = essai(5, true); else { Q = Q.slice(0, -1); c.manque = (c.manque || 0) + 0.3; } }
      }
      const o2 = Object.assign({}, o, { tMax: E.t, mini: E.mini }), seul = !E.B.length, g1 = flux(c, x, y, seul ? l : lc, h, E.A, seul ? Object.assign({}, o, { mini: E.mini }) : o2), g2 = seul ? [] : flux(c, x + lc + 7, y, lc, h, E.B, o2), res = [...g1, ...g2];
      res.bas = Math.max(g1.bas, g2.bas || 0);
      return res;
    }
    /* Hauteur naturelle d'une suite de rubriques en corps t */
    const hFlux = (c, l, cles, t, o) => { const L = cles.filter(Boolean).map(q => bloc(c, typeof q === 'string' ? { k: q } : q, o || {})).filter(Boolean); return L.length ? L.reduce((s, b) => s + b.h(l, t), 0) + ((o && o.g) ?? 4) * (L.length - 1) : 0; };

    /* Partage d'une hauteur entre les textes de tête et le programme : chacun à sa taille normale si tout tient ;
       sinon le programme garde d'abord ses puces, puis passe en ligne, et les textes se réduisent jusqu'à 7 points. */
    function partage(c, dispo, tete, lm, o, plus) {
      const p0 = plus ?? hRub(c) + 1.8, nO = tete(7.8) + 0.5, mO = tete(5.2) + 0.5, hM = (t, ligne) => hModules(c, lm, t, Object.assign({}, o, { ligne })) + p0, nM = hM(6.6), pM = hM(5), lM = hM(5.2, true);
      let m; if (nO + nM <= dispo) m = Math.min(dispo - nO, nM * 1.25); else if (mO + pM <= dispo) m = Math.max(pM, Math.min(nM, dispo - nO, dispo - mO)); else m = Math.max(lM, dispo - mO);
      if (mO + lM > dispo + 0.5) { c.manque = (c.manque || 0) + mO + lM - dispo; m = dispo * lM / (mO + lM); } else m = Math.min(m, dispo - mO);
      return { hM: m, hO: dispo - m };
    }

    /* ----- Éléments de tête ----- */
    function haut(c) {
      if (!c.catalogue) return entete(c);
      const S = c.S, p = c.p, els = pileFixe(c, 'domaine', 9, 8, c.L * 0.66, 7, 'milieu', [Object.assign({ graisse: 800, taille: 7, couleur: surAccent(S, false), fond: S.A, arrondi: 5, marge: 2.2, majuscules: true, espacement: 0.04, valign: 'middle', nom: 'Domaine', ajuste: true, auto: true, champ: ch(c, 'domaine'), h0: 7 }, plein(p.domaine) ? { html: p.domaine } : { html: 'Domaine de formation', exemple: true })]);
      if (plein(p.reference)) els.push(c.t(9 + c.L * 0.66, 8, c.L * 0.34, 7, { graisse: 600, taille: 6.3, couleur: 'gris-texte', align: 'right', valign: 'middle', html: p.reference, champ: ch(c, 'reference'), nom: 'Référence', auto: true }));
      return els;
    }
    const etiquette = (c, o) => (plein(c.p.typeAction) ? Object.assign({ graisse: 700, taille: 6.6, couleur: c.S.M, majuscules: true, espacement: 0.08, html: c.p.typeAction, champ: ch(c, 'typeAction'), nom: 'Type d’action', auto: true, h0: 4 }, o) : null);
    const titre = (c, o) => Object.assign({ champ: ch(c, 'titre'), auto: true, graisse: 800, taille: 20, interligne: 1.05, couleur: c.S.T, nom: 'Titre', grandir: 1.25, equilibre: true, h0: 14, ecart: 1.6 }, plein(c.p.titre) ? { html: c.p.titre } : { html: 'Intitulé de la formation', exemple: true }, o);
    const accroche = (c, o) => (plein(c.p.sousTitre) ? Object.assign({ graisse: 600, italique: true, taille: 8.5, interligne: 1.2, couleur: c.S.M, html: c.p.sousTitre, champ: ch(c, 'sousTitre'), nom: 'Accroche', auto: true, h0: 6, ecart: 2.2 }, o) : null);
    const tClair = (c) => ({ e: { couleur: c.S.E }, a: { couleur: encre(c.S) } });
    const filet = (c, l) => ({ forme: 'rect', l: l || 20, h: 1.6, fond: c.S.A, nom: 'Filet', ecart: 3 });
    const texteRenvoi = (p) => (pagesDe(p) === 4 ? 'Programme, résultats et inscription à l’intérieur →' : 'Programme, modalités et inscription au verso →');
    /* Renvoi au verso, en bas du recto */
    const renvoi = (c, x, yB, l, couleur) => pileFixe(c, 'suite', x, yB - 6, l, 6, 'bas', [{ graisse: 700, taille: 8, couleur: couleur || c.S.E, align: 'right', html: texteRenvoi(c.p), nom: 'Renvoi au verso', auto: true, h0: 5 }]);
    /* Mentions de bas de page : référence, date de mise à jour, mentions légales */
    function mentions(c, y, couleur, x, l) {
      const p = c.p, L = [[c.catalogue ? '' : p.reference, 'reference'], [plein(p.maj) ? p.maj : '', 'maj'], [p.mentions, 'mentions']].filter(([h]) => plein(h)); if (!L.length) return [];
      x = x ?? 9; l = l ?? c.L; const t = 5, pos = L.length > 1 && L.some(([, k]) => k === 'mentions') ? 1 : 0, seul = L.length === 1, els = [];
      const long = L.find(([, k]) => k === 'mentions'), courts = L.filter(([, k]) => k !== 'mentions');
      courts.forEach(([h, k], i) => els.push(c.t(x + i * (l / Math.max(2, courts.length)), y, l / Math.max(2, courts.length), 3, { graisse: 500, taille: t, couleur, align: i ? 'right' : 'left', html: (k === 'maj' ? '' : '') + h, champ: ch(c, k), nom: k === 'maj' ? 'Mise à jour' : 'Référence', auto: true })));
      if (long) els.push(c.t(x, y + (pos ? 3.2 : 0), l, seul ? 3 : 3, { graisse: 400, taille: t, couleur, html: long[0], champ: ch(c, 'mentions'), nom: 'Mentions légales', auto: true }));
      return els;
    }
    const hMentions = (p, cat) => { const a = (!cat && plein(p.reference)) || plein(p.maj), b = plein(p.mentions); return (a ? 3.4 : 0) + (b ? 3.4 : 0); };

    /* Rubriques longues, dans l'ordre de la fiche officielle du CAFOC */
    const SUITE = ['methodes', 'moyens', 'suivi', 'evaluation', 'certification', 'poursuites'];
    const COMPLEMENTS = ['financement', 'sessions', 'chiffres', 'cgv', 'citation', 'atouts'];

    /* ================= Mises en page =================
       c : contexte ; o.haut, o.bas : zone utile ; o.recto : le programme et l'inscription passent aux pages suivantes */
    const COMPOS = {
      'f-officielle'(c, o) {
        const S = c.S, L = c.L, W = c.W, yH = o.haut, hm = hMentions(c.p, c.catalogue), hPied = o.recto ? 0 : 15, yB = o.bas - hm, els = [...haut(c)], e = tClair(c);
        els.push(...c.pile('titre', 9, yH + 1.5, L, 21, 'milieu', [etiquette(c, { couleur: 'blanc', fond: S.D, marge: 2, ajuste: true, valign: 'middle', h0: 5.5 }), titre(c, Object.assign({ taille: 17, grandir: 1.15 }, e.e)), accroche(c, Object.assign({ ecart: 1.4 }, e.a))]),
          c.f(9, yH + 24, L, 0.9, { fond: S.A, nom: 'Filet du titre' }));
        const y = yH + 27.5, lr = 45, lg = L - lr - 5, h = yB - hPied - y - (hPied ? 3 : 0), xg = c.inv ? 9 + lr + 5 : 9, xr = c.inv ? 9 : 9 + lg + 5;
        els.push(...flux(c, xg, y, lg, h - (o.recto ? 8 : 0), ['objectifs', o.recto ? null : { k: 'modules', mode: 'liste', cols: 1, force: true }, 'texte', ...(o.recto ? ['atouts', 'citation'] : [...SUITE, 'atouts', 'citation'])].map(k => (k === 'objectifs' ? { k, force: true } : k)), { g: 3.2 }),
          c.f(xr, y, lr, h, { fond: pale(S), nom: 'Colonne' }));
        const inf = infosDe(c.p), hInf = hLignesInfos(c, lr - 7, inf, 5.4); let extra = ['financement', 'chiffres', 'cgv'].filter(k => estPlein(c.p, k)); while (extra.length && hInf + 11 + hFlux(c, lr - 7, extra, 5.2) > h) extra = extra.slice(0, -1);
        const hE = extra.length ? Math.min(h * 0.4, hFlux(c, lr - 7, extra, 5.8)) : 0;
        els.push(...lignesInfos(c, xr + 3.5, y + 3.5, lr - 7, h - 7 - (hE ? hE + 4 : 0), { L: inf }), ...(hE ? flux(c, xr + 3.5, y + h - 3.5 - hE, lr - 7, hE, extra, { tMax: 6.6, gMax: 0 }) : []));
        if (hPied) {
          const yp = yB - hPied, q = c.qr ? hPied - 1.5 : 0;
          els.push(c.f(9, yp - 0.6, L, 0.6, { fond: S.A, nom: 'Filet du pied' }),
            c.t(9, yp + 1.5, L * 0.52, hPied - 2, { graisse: 500, taille: 6.4, interligne: 1.28, couleur: encre(S), accent: S.E, html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true }),
            c.t(9 + L * 0.54, yp + 1.5, L * 0.46 - (q ? q + 4 : 0), hPied - 2, Object.assign({ graisse: 700, taille: 6.8, interligne: 1.25, couleur: S.E, nom: 'Inscription', auto: true, champ: ch(c, 'inscription') }, plein(c.p.inscription) ? { html: c.p.inscription } : { html: 'Contactez-nous pour vous inscrire.', exemple: true })));
          if (q) els.push(QR({ x: c.X(W - 9 - q), y: c.Y(yp + 1), l: c.m(q), h: c.m(q), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }));
        } else els.push(...renvoi(c, xg, yB, lg));
        els.push(...mentions(c, yB + 0.6, 'gris-texte'));
        return els;
      },

      'f-dynamique'(c, o) {
        const S = c.S, L = c.L, W = c.W, p = c.p, yH = o.haut + (c.catalogue ? 0 : 1), yB = o.bas - 1, els = [F(c.zone(0, yH + 5, W, c.H - yH - 5, aplat(c, 165, { nom: 'Fond de page' }))), ...haut(c)], lt = W * 0.8, tA = ton(c, 'aplat');
        const hT = 21, ac = plein(p.sousTitre), hA = ac ? 9 : 0;
        els.push(F(Object.assign(c.zone(0, yH, lt, hT, { fond: S.A, nom: 'Flèche du titre' }), { forme: 'fleche', pente: 7 })),
          ...c.pile('titre', 9, yH + 2, lt - 21, hT - 4, 'milieu', [etiquette(c, { couleur: S.TA }), titre(c, { taille: 16, grandir: 1.2, couleur: S.TA, ecart: 0.8 })]));
        if (ac) els.push(F(c.zone(W * 0.22, yH + hT + 2, W * 0.78, hA, { fond: S.D, nom: 'Bandeau de l’accroche' })), ...pileFixe(c, 'accroche', W * 0.22 + 4, yH + hT + 3, W * 0.78 - 13, hA - 2, 'milieu', [accroche(c, { couleur: S.MD, taille: 8 })]));
        let y = yH + hT + (ac ? hA + 6 : 6);
        const hIns = o.recto ? 7 : hInscription(c, L), inf = infosDe(p, nbInfos(c, o)), hInf = hInfos(c, L, { L: inf }), fin = yB - hIns - 4;
        const cles = o.recto ? ['objectifs', 'texte', 'atouts', 'chiffres', 'citation'] : ['objectifs', 'texte'], deux = !o.recto && plein(p.texte), dispo = fin - y - hInf - 5 - (o.recto ? 0 : 5), obj = [{ k: 'objectifs', force: true }];
        const hO = o.recto ? dispo : partage(c, dispo, (t) => Math.max(hFlux(c, deux ? L * 0.52 : L, obj, t), deux ? hFlux(c, L * 0.48 - 6, ['texte'], t) : 0), L, { mode: 'chevrons' }).hO;
        if (deux) els.push(...flux(c, 9, y, L * 0.52, hO, [{ k: 'objectifs', force: true }], { ton: 'aplat' }), ...flux(c, 9 + L * 0.52 + 6, y, L * 0.48 - 6, hO, ['texte'], { ton: 'aplat' }));
        else els.push(...flux(c, 9, y, L, hO, cles.map(k => (k === 'objectifs' ? { k, force: true } : k)), { ton: 'aplat', gMax: 9 }));
        y += hO + 5;
        els.push(...cartesInfos(c, 9, y, L, { L: inf, surCouleur: true })); y += hInf + 5;
        if (!o.recto) { els.push(...flux(c, 9, y, L, fin - y, [{ k: 'modules', mode: 'chevrons', force: true }], { ton: 'aplat' }), ...encadreInscription(c, 9, yB - hIns, L, hIns, { fond: 'blanc', texte: encre(S), accent: S.E })); }
        else els.push(...renvoi(c, 9, yB, L, tA.texte));
        return els;
      },

      'f-crochets'(c, o) {
        const S = c.S, W = c.W, p = c.p, yH = o.haut, yB = o.bas, lb = 11, x = lb + 6, l = W - x - 9, els = [...haut(c)], e = tClair(c), y0 = yH - 1;
        els.push(F(c.zone(0, y0, lb, c.H - y0, aplat(c, 180, { nom: 'Bandeau vertical', cyan: false }))));
        // rappel du titre, à la verticale dans le bandeau
        const lv = Math.min(110, c.H - y0 - 20), tv = plein(p.titre) ? p.titre : 'Intitulé de la formation';
        els.push(c.t(lb / 2 - lv / 2, y0 + 8 + lv / 2 - 2.1, lv, 4.2, { graisse: 500, taille: 8, couleur: S.T, align: 'right', valign: 'middle', html: tv, nom: 'Titre vertical', derive: 'titre-vertical', auto: true, rotation: -90, exemple: !plein(p.titre) }));
        const photo = !c.catalogue || !!p.photo, lp = photo ? 38 : 0;
        if (photo) els.push(...(c.detouree ? [c.f(x, yH, lp, 25, { fond: pale(S), arrondi: 4, nom: 'Fond photo' })] : []), photoEl(c, { x: c.X(x), y: c.Y(yH), l: c.m(lp), h: c.m(25), ajustement: c.detouree ? 'contenir' : 'remplir', masque: 'arrondi', arrondi: c.m(4), champ: ch(c, 'photo') }));
        els.push(...c.pile('titre', x + (lp ? lp + 6 : 0), yH, l - (lp ? lp + 6 : 0), 25, 'milieu', [etiquette(c, { couleur: S.E }), titre(c, Object.assign({ taille: 17 }, e.e)), filet(c, 30), accroche(c, e.a)]));
        let y = yH + 30;
        const hIns = o.recto ? 7 : hInscription(c, l), fin = yB - hIns - 4, inf = infosDe(p, nbInfos(c, o)), hInf = hInfos(c, l, { L: inf });
        if (plein(p.texte)) { const hP = Math.min(26, hTxt(c, p.texte, l - 10, 7.2, 1.32) + 5); els.push(cadreGalbe(c, 'Cadre présentation', x, y, l, hP, S.E, 'blanc'), ...pileFixe(c, 'presentation', x + 5, y + 2, l - 10, hP - 4, 'milieu', [{ graisse: 400, taille: 7.2, interligne: 1.32, couleur: 'gris-texte', accent: S.E, html: p.texte, champ: ch(c, 'texte'), nom: 'Présentation', auto: true, h0: 8 }])); y += hP + 5; }
        els.push(...flux(c, x, y, l, fin - y - hInf - 6, ['objectifs', o.recto ? null : 'modules', ...(o.recto ? ['atouts', 'chiffres', 'citation'] : ['evaluation', 'atouts'])].map(k => (k === 'objectifs' || k === 'modules' ? { k, force: true } : k)), {}), ...cartesInfos(c, x, fin - hInf, l, { L: inf }));
        els.push(...(o.recto ? renvoi(c, x, yB, l) : encadreInscription(c, x, yB - hIns, l, hIns, {})));
        return els;
      },

      'f-bandes'(c, o) {
        const S = c.S, L = c.L, W = c.W, p = c.p, yH = o.haut, yB = o.bas - 1, els = [F(c.zone(0, yH + 2, W, c.H - yH - 2, aplat(c, 160, { nom: 'Fond de page' }))), ...haut(c)], e = tClair(c);
        const bande = (y, h, fond, nom) => F(c.bande(y, h, typeof fond === 'string' ? { fond, nom } : Object.assign({ nom }, fond)));
        const hT = 23; els.push(bande(yH + 7, hT, 'blanc', 'Bande du titre'), ...c.pile('titre', 9, yH + 9, L, hT - 4, 'milieu', [etiquette(c, { couleur: S.E, align: 'center' }), titre(c, Object.assign({ taille: 18, align: 'center' }, e.e)), accroche(c, Object.assign({ align: 'center', ecart: 1.4 }, e.a))]));
        let y = yH + 7 + hT;
        if (plein(p.texte)) { const hP = Math.min(28, hTxt(c, p.texte, L - 22, 7.6, 1.32) + 6); els.push(c.f(15, y, L - 12, hP, { fond: S.A, arrondi: 3, nom: 'Encadré présentation' }), ...pileFixe(c, 'presentation', 20, y + 2, L - 22, hP - 4, 'milieu', [{ graisse: 600, italique: true, taille: 7.6, interligne: 1.32, couleur: S.TA, accent: S.TA, align: 'center', html: p.texte, champ: ch(c, 'texte'), nom: 'Présentation', auto: true, h0: 8 }])); y += hP; }
        y += 5;
        const hIns = o.recto ? 8 : hInscription(c, L), fin = yB - hIns - 4, inf = infosDe(p, nbInfos(c, o)), hInf = hInfos(c, L, { L: inf }) + 8;
        if (plein(p.atouts) && !(c.dense > 2)) { const hA = hAtouts(c, L) + 1; els.push(...atouts(c, 9, y, L, hA, { ton: 'aplat' })); y += hA + 4; }
        const hO = o.recto ? fin - hInf - 4 - y : partage(c, fin - hInf - 8 - y, (t) => hFlux(c, L, [{ k: 'objectifs', force: true }], t), L, { mode: 'liste' }, hRub(c) + 9).hO;
        els.push(...flux(c, 9, y, L, hO, [{ k: 'objectifs', force: true }, ...(o.recto ? ['chiffres', 'citation'] : [])], { ton: 'aplat', gMax: 8 })); y += hO + 4;
        if (!o.recto) { const hM = fin - hInf - 4 - y; els.push(bande(y, hM, S.D === S.P ? S.P2 : S.D, 'Bande du programme'), ...flux(c, 9, y + 3.5, L, hM - 7, [{ k: 'modules', mode: 'liste', force: true }], { ton: 'sombre' })); }
        els.push(bande(fin - hInf, hInf, 'blanc', 'Bande des informations'), ...cartesInfos(c, 9, fin - hInf + 4, L, { L: inf }));
        els.push(...(o.recto ? renvoi(c, 9, yB, L, S.T) : encadreInscription(c, 9, yB - hIns, L, hIns, { fond: S.A, texte: S.TA, accent: S.TA })));
        return els;
      },

      'f-parcours'(c, o) {
        const S = c.S, W = c.W, L = c.L, p = c.p, yH = o.haut, yB = o.bas, els = [...haut(c)], e = tClair(c), lr = 44, lg = L - lr - 6, xg = c.inv ? 9 + lr + 6 : 9, xr = c.inv ? 9 : 9 + lg + 6;
        els.push(...c.pile('titre', 9, yH + 1, L, 24, 'milieu', [etiquette(c, { couleur: S.E }), titre(c, Object.assign({ taille: 19 }, e.e)), accroche(c, e.a), filet(c)]));
        let y = yH + 29; const hIns = o.recto ? 7 : hInscription(c, L), fin = yB - hIns - 4;
        const cx = c.zone(c.inv ? 0 : xr - 3.5, y, lr + 12.5, fin - y, { fond: pale(S), nom: 'Colonne des informations' }); els.push(F(cx), ...lignesInfos(c, xr + 0.5, y + 4.5, lr - 1, fin - y - 9, { gMax: 5 }));
        els.push(...flux(c, xg, y, lg, fin - y, ['texte', { k: 'objectifs', force: true }, o.recto ? null : { k: 'modules', mode: 'frise', cols: 1, force: true }, ...(o.recto ? ['atouts', 'chiffres', 'citation'] : ['evaluation', 'poursuites', 'atouts'])], { gMax: 5 }));
        els.push(...(o.recto ? renvoi(c, 9, yB, L) : encadreInscription(c, 9, yB - hIns, L, hIns, {})));
        return els;
      },

      'f-tableau'(c, o) {
        const S = c.S, L = c.L, p = c.p, yH = o.haut, yB = o.bas, els = [...haut(c)], hT = 23;
        els.push(c.f(9, yH, L, hT, aplat(c, 90, { arrondi: hab(c) === 'barres' ? 0 : 4, nom: 'Bloc du titre' })), c.f(9, yH, 2, hT, { fond: S.A, nom: 'Liseré du titre' }), ...c.pile('titre', 15, yH + 2.5, L - 11, hT - 5, 'milieu', [etiquette(c), titre(c, { taille: 17 }), accroche(c, { ecart: 1.4 })]));
        let y = yH + hT + 5; const hIns = o.recto ? 7 : hInscription(c, L), fin = yB - hIns - 4;
        // informations en tableau sur deux colonnes : libellé, valeur
        const inf = infosDe(p), n = inf.length, rows = Math.ceil(n / 2), lc = L / 2 - 1.5, ll = 22, t = 6.4, hi = Array.from({ length: rows }, (x, r) => Math.max(6.4, ...inf.slice(r * 2, r * 2 + 2).map(it => hTxt(c, it.v, lc - ll - 5, t, 1.14) + 2)));
        const poserInfos = (y1) => { let yy = y1; hi.forEach((h, r) => { inf.slice(r * 2, r * 2 + 2).forEach((it, q) => { const xc = 9 + q * (lc + 3); els.push(c.f(xc, yy, lc, h - 0.7, { fond: pale(S), nom: 'Ligne ' + INFOS[it.k][0] }), c.t(xc + 2, yy, ll - 2, h - 0.7, { graisse: 800, taille: 5.8, couleur: S.E, valign: 'middle', html: INFOS[it.k][0], nom: 'Libellé ' + INFOS[it.k][0], auto: true }), c.t(xc + ll + 1.5, yy, lc - ll - 3, h - 0.7, valeurInfo(c, it, { taille: t, interligne: 1.14, valign: 'middle' }))); }); yy += h; }); return yy; };
        const hI = hi.reduce((a, b) => a + b, 0), total = fin - y - hI - 4.5, hM = o.recto ? 0 : partage(c, total - 4.5, hTete(c, L), L, { mode: 'tableau' }).hM;
        const extra = o.recto ? ['atouts', 'chiffres', 'citation'] : [], dispo = total - (hM ? hM + 4.5 : 0), suite = fluxHaut(c, L, dispo, ['objectifs', 'texte'], extra);
        els.push(...suite.rendre(9, y)); y += suite.h + 4.5; y = poserInfos(y) + 4.5;
        if (!o.recto) {
          const compl = ['methodes', 'evaluation', 'moyens', 'suivi', 'certification', 'poursuites'].filter(k => plein(p[k])), hC = compl.length ? Math.min(fin - y - hM - 4, 34) : 0, ok = hC > 14;
          const g = flux(c, 9, y, L, fin - y - (ok ? hC + 4 : 0), [{ k: 'modules', mode: 'tableau', force: true }], {}); els.push(...g);
          if (ok) els.push(...fluxDouble(c, 9, g.bas + 4.5, L, fin - g.bas - 4.5, compl, { tMax: 7, gMax: 1 }));
          els.push(...encadreInscription(c, 9, yB - hIns, L, hIns, {}));
        } else els.push(...renvoi(c, 9, yB, L));
        return els;
      },

      'f-tuiles'(c, o) {
        const S = c.S, L = c.L, p = c.p, yH = o.haut, yB = o.bas, els = [...haut(c)], g = 3, lA = r2((L - g) * 0.68), lB = L - g - lA, xA = c.inv ? 9 + lB + g : 9, xB = c.inv ? 9 : 9 + lA + g, arr = { barres: 0, filets: 0, pictos: 2 }[hab(c)] ?? 4;
        const tuile = (x, y, l, h, fond, nom) => c.f(x, y, l, h, typeof fond === 'string' ? { fond, arrondi: arr, nom } : Object.assign({ arrondi: arr, nom }, fond));
        const hT = o.recto ? 46 : c.dense > 1 ? 31 : 36;
        els.push(tuile(xA, yH, lA, hT, aplat(c, 135, { cyan: false }), 'Tuile du titre'), ...c.pile('titre', xA + 5, yH + 4, lA - 10, hT - 8, 'milieu', [etiquette(c), titre(c, { taille: 18 }), accroche(c)]));
        // tuile d'accent : la durée en grand, à défaut la première information
        const inf = infosDe(p, nbInfos(c, o) + 1), v = inf.find(x => x.k === 'duree') || inf[0], reste = inf.filter(x => x !== v);
        els.push(tuile(xB, yH, lB, hT, S.A, 'Tuile ' + INFOS[v.k][0]), ICO({ x: c.X(xB + (lB - 11) / 2), y: c.Y(yH + 4), l: c.m(11), h: c.m(11), icone: INFOS[v.k][1], couleur: S.TA, nom: 'Pictogramme ' + INFOS[v.k][0] }),
          ...pileFixe(c, 'tuile-info', xB + 3, yH + 17, lB - 6, hT - 20, 'milieu', [{ graisse: 800, taille: 6, majuscules: true, espacement: 0.06, couleur: S.TA, align: 'center', html: INFOS[v.k][0], nom: 'Libellé ' + INFOS[v.k][0], auto: true, h0: 4 }, valeurInfo(c, v, { graisse: 800, taille: 11, interligne: 1.1, couleur: S.TA, align: 'center', h0: 8, ecart: 1.5, equilibre: true, grandir: 1.2 })]));
        let y = yH + hT + g; const hIns = o.recto ? 7 : hInscription(c, L), fin = yB - hIns - g;
        const hI = hInfos(c, L, { L: reste }), total = fin - y - (reste.length ? hI + g : 0);
        const cote = o.recto ? ['citation', 'atouts', 'chiffres'] : ['atouts', 'chiffres', 'citation'], second = plein(p.texte) ? 'texte' : c.dense > 1 ? null : cote.find(k => plein(p[k])), lO = second ? r2((L - g) * 0.56) : L, xO = c.inv && second ? 9 + L - lO : 9, x2 = c.inv ? 9 : 9 + lO + g;
        const hM = o.recto ? 0 : partage(c, total - g, (t) => 9 + Math.max(hFlux(c, lO - 10, [{ k: 'objectifs', force: true }], t), second ? hFlux(c, L - lO - g - 10, [second], t) : 0), L - 10, { mode: 'liste' }, hRub(c) + 10.8).hM, hO = total - (hM ? hM + g : 0);
        els.push(tuile(xO, y, lO, hO, pale(S), 'Tuile des objectifs'), ...flux(c, xO + 5, y + 4.5, lO - 10, hO - 9, [{ k: 'objectifs', force: true }], { tMax: o.recto ? 9.5 : 8.2 }));
        if (second) els.push(tuile(x2, y, L - lO - g, hO, S.D, 'Tuile ' + RUBRIQUES[second][0].toLowerCase()), ...flux(c, x2 + 5, y + 4.5, L - lO - g - 10, hO - 9, [second, ...(o.recto ? cote.filter(k => k !== second && k === 'citation') : [])], { ton: 'sombre', tMax: 8 }));
        y += hO + g;
        if (reste.length) { els.push(...cartesInfos(c, 9, y, L, { L: reste })); y += hI + g; }
        if (!o.recto) els.push(c.f(9, y, L, hM, { fond: 'blanc', bordure: S.P, epaisseur: 0.5, arrondi: arr, nom: 'Tuile du programme' }), ...flux(c, 14, y + 4.5, L - 10, hM - 9, [{ k: 'modules', mode: 'liste', force: true }], {}), ...encadreInscription(c, 9, yB - hIns, L, hIns, {}));
        else els.push(...renvoi(c, 9, yB, L));
        return els;
      },

      'f-magazine'(c, o) {
        const S = c.S, L = c.L, W = c.W, p = c.p, yH = o.haut, yB = o.bas, els = [...haut(c)], e = tClair(c), hp = o.recto ? 66 : 46, lp = W * 0.46, xp = c.inv ? 0 : W - lp, lt = W - lp - 15, xt = c.inv ? lp + 6 : 9;
        if (c.detouree) els.push(F(c.zone(xp, yH, lp, hp, aplat(c, 160, { nom: 'Fond photo', cyan: false }))), photoEl(c, { x: c.X(xp + 3), y: c.Y(yH + 2), l: c.m(lp - 6), h: c.m(hp - 2), ajustement: 'contenir', champ: ch(c, 'photo') }));
        else els.push(photoEl(c, Object.assign(c.zone(xp, yH, lp, hp, {}), { ajustement: 'remplir', champ: ch(c, 'photo') })));
        els.push(...c.pile('titre', xt, yH + 1, lt, hp - 2, 'milieu', [etiquette(c, { couleur: S.E }), titre(c, Object.assign({ taille: 19 }, e.e)), accroche(c, e.a), filet(c)]));
        let y = yH + hp + 5; const hIns = o.recto ? 7 : hInscription(c, L), fin = yB - hIns - 4, lb = 43, lg = L - lb - 7, xg = c.inv ? 9 + lb + 7 : 9, xb = c.inv ? 9 : 9 + lg + 7;
        els.push(...flux(c, xg, y, lg, fin - y, ['texte', { k: 'objectifs', force: true }, o.recto ? null : { k: 'modules', mode: 'liste', force: true }, ...(o.recto ? ['atouts', 'chiffres', 'citation'] : ['methodes', 'evaluation', 'poursuites'])], { gMax: 5 }),
          c.f(c.inv ? xb + lb + 3 : xb - 3.7, y, 0.35, fin - y, { fond: S.A, nom: 'Filet vertical' }), ...lignesInfos(c, xb, y, lb, fin - y, { gMax: 5 }));
        els.push(...(o.recto ? renvoi(c, 9, yB, L) : encadreInscription(c, 9, yB - hIns, L, hIns, {})));
        return els;
      },

      'f-resultats'(c, o) {
        const S = c.S, L = c.L, W = c.W, p = c.p, yH = o.haut, yB = o.bas, els = [...haut(c)], hT = c.dense > 1 ? 19 : 23, hR = c.dense > 1 ? 18 : 24;
        els.push(F(c.bande(yH, hT + hR + 7, aplat(c, 90, { nom: 'Bandeau du titre et des résultats' }))), ...c.pile('titre', 9, yH + 3, L, hT - 3, 'milieu', [etiquette(c), titre(c, { taille: 19 }), accroche(c)]),
          ...resultats(c, 9, yH + hT + 3, L, hR, { ton: 'aplat', nu: true, taille: 28 }));
        return corpsStandard(c, o, els, yH + hT + hR + 12, { sans: ['chiffres'], suite: ['poursuites', 'evaluation', 'methodes'] });
      },

      'f-certifiante'(c, o) {
        const S = c.S, L = c.L, p = c.p, yH = o.haut, yB = o.bas, els = [...haut(c)], e = tClair(c), lm = 21, ex = !plein(p.certification), lC = L - lm - 9;
        els.push(...c.pile('titre', 9, yH + 1, L, 24, 'milieu', [etiquette(c, { couleur: S.E }), titre(c, Object.assign({ taille: 19 }, e.e)), accroche(c, e.a)]));
        const html = ex ? EXEMPLES.certification : p.certification, hC = serre(hTxt(c, html, lC, 7.6, 1.3) + 14, 25, 40), y = yH + 28;
        els.push(c.f(9, y, L, hC, aplat(c, 90, { arrondi: hab(c) === 'barres' ? 0 : 4, nom: 'Encadré certification', cyan: false })), c.f(9 + 3.5, y + (hC - lm + 3) / 2, lm - 3, lm - 3, { forme: 'eclat', fond: S.A, nom: 'Sceau' }),
          ICO({ x: c.X(9 + 3.5 + (lm - 3) * 0.27), y: c.Y(y + (hC - lm + 3) / 2 + (lm - 3) * 0.27), l: c.m((lm - 3) * 0.46), h: c.m((lm - 3) * 0.46), icone: 'Diplômé', couleur: surAccent(S, true), nom: 'Pictogramme certification' }),
          ...pileFixe(c, 'certification', 9 + lm + 5, y + 3, lC, hC - 6, 'milieu', [{ graisse: 800, taille: 9, couleur: S.M, html: 'La certification', nom: 'Rubrique certification', auto: true, h0: 5 }, { graisse: 500, taille: 7.6, interligne: 1.3, couleur: S.T, accent: S.M, html, champ: ch(c, 'certification'), exemple: ex, nom: 'Certification', auto: true, h0: 10, ecart: 1.6 }]));
        return corpsStandard(c, o, els, y + hC + 5, { suite: ['poursuites', 'chiffres', 'evaluation', 'methodes'] });
      },

      'f-temoin'(c, o) {
        const S = c.S, L = c.L, W = c.W, p = c.p, yH = o.haut, els = [...haut(c)], e = tClair(c), serreE = c.dense > 1, hz = o.recto ? 50 : serreE ? 29 : 40, yz = yH + (serreE ? 22 : 27), d = hz - (c.detouree ? 2 : 5), xm = c.mx(9 + 2, d);
        els.push(...c.pile('titre', 9, yH + 1, L, serreE ? 18 : 22, 'milieu', [etiquette(c, { couleur: S.E }), titre(c, Object.assign({ taille: 19 }, e.e)), accroche(c, e.a)]),
          F(c.bande(yz, hz, aplat(c, 90, { nom: 'Bande du témoignage' }))));
        const med = medaillon(c, xm, yz + (hz - d) / 2, d - 2, S.A); med.forEach(m => { if (m.champ === 'photo') m.champ = ch(c, 'photo'); }); els.push(...med);
        const lt = L - d - 10, xt = c.mx(9 + d + 10, lt);
        if (!serreE) els.push(c.t(xt - 1, yz + 1.5, 14, 13, { graisse: 800, taille: 34, interligne: 0.9, couleur: S.A, html: '«', nom: 'Guillemet' }));
        els.push(...temoignage(c, xt, yz + (serreE ? 2 : 11), lt, hz - (serreE ? 4 : 14), { ton: 'aplat', taille: serreE ? 8 : 9.5 }));
        return corpsStandard(c, o, els, yz + hz + 5, { sans: ['citation'], suite: ['chiffres', 'poursuites', 'suivi'] });
      },

      'f-sessions'(c, o) {
        const S = c.S, L = c.L, p = c.p, yH = o.haut, els = [...haut(c)], hT = c.dense > 1 ? 20 : 25, Se = liste(p, 'sessions', 8), n = Se.length, cols = Math.min(4, n), rows = Math.ceil(n / cols), g = 3, lc = (L - g * (cols - 1)) / cols, hc = (rows > 1 ? 19 : 24) - (c.dense > 1 ? 7 : 0);
        const hB = 11 + rows * hc + (rows - 1) * g + 4;
        els.push(F(c.bande(yH, hT, aplat(c, 90, { nom: 'Bandeau du titre' }))), ...c.pile('titre', 9, yH + 3, L, hT - 6, 'milieu', [etiquette(c), titre(c, {}), accroche(c)]), F(c.bande(yH + hT, hB, { fond: pale(S), nom: 'Bande des sessions' })),
          ...pileFixe(c, 'rubrique-sessions', 9, yH + hT + 3, L, hRub(c), 'haut', rubrique(c, titreRub(c, 'sessions'), 'Calendrier', { l: L })));
        Se.forEach((it, j) => {
          const xc = 9 + (j % cols) * (lc + g), yc = yH + hT + 11 + Math.floor(j / cols) * (hc + g);
          els.push(c.f(xc, yc, lc, hc, { fond: 'blanc', arrondi: 3, nom: 'Carte session ' + (j + 1) }), c.f(xc, yc, lc, 3.2, { fond: S.A, arrondi: 1.2, nom: 'Tête de calendrier ' + (j + 1) }),
            ...pileFixe(c, 'session-' + (j + 1), xc + 2, yc + 4.2, lc - 4, hc - 5.4, 'milieu', [txListe(c, it, 'sessions', 'd', { graisse: 800, taille: 9.5, interligne: 1.05, couleur: S.E, align: 'center', html: it.a, nom: 'Session ' + (j + 1), h0: 6, equilibre: true }), txListe(c, it, 'sessions', 'l', { graisse: 500, taille: 6.4, interligne: 1.14, couleur: 'gris-texte', align: 'center', html: it.b, nom: 'Lieu session ' + (j + 1), h0: 4, ecart: 1.2 })]));
        });
        return corpsStandard(c, o, els, yH + hT + hB + 5, { sans: ['sessions'], suite: ['evaluation', 'methodes', 'poursuites'], sansDate: !!p.date && Se.some(s => !s.ex) && Se.some(s => texteNu(p.date).includes(texteNu(s.a).trim())) });
      }
    };
    /* Rubriques de tête : la première à gauche et la deuxième à droite si les deux sont remplies, les autres dessous */
    const hTete = (c, l) => (t) => { const deux = plein(c.p.texte); return Math.max(hFlux(c, deux ? l * 0.55 : l, [{ k: 'objectifs', force: true }], t), deux ? hFlux(c, l * 0.45 - 7, ['texte'], t) : 0); };
    function fluxHaut(c, l, dispo, duo, autres) {
      const p = c.p, deux = plein(p[duo[1]]), l1 = deux ? l * 0.55 : l, l2 = l - l1 - 7, q0 = { k: duo[0], force: true }, hD = (t) => Math.max(hFlux(c, l1, [q0], t), deux ? hFlux(c, l2, [duo[1]], t) : 0); let plus = (autres || []).filter(k => plein(p[k]));
      while (plus.length && hD(5.6) + 5 + hFlux(c, l, plus, 6) > dispo) plus = plus.slice(0, -1);
      const hN = hD(7.8), hP = plus.length ? hFlux(c, l, plus, 6) + 5 : 0, h1 = Math.max(12, Math.min(hN + 1, dispo - hP)), h = plus.length ? Math.max(dispo, h1) : h1;
      return { h, rendre: (x, y) => [...flux(c, x, y, l1, h1, [q0], {}), ...(deux ? flux(c, x + l1 + 7, y, l2, h1, [duo[1]], {}) : []), ...(plus.length ? flux(c, x, y + h1 + 5, l, h - h1 - 5, plus, { gMax: 8 }) : [])] };
    }
    /* Bas de page commun : objectifs et présentation, informations, programme, rubriques complémentaires, inscription */
    function corpsStandard(c, o, els, y, cfg) {
      const L = c.L, p = c.p, yB = o.bas, hIns = o.recto ? 7 : hInscription(c, L), fin = yB - hIns - 4, inf = infosDe(p, nbInfos(c, o), cfg.sansDate ? ['date'] : []), hI = hInfos(c, L, { L: inf });
      const mode = { crochets: 'cartes', pictos: 'liste', filets: 'liste' }[hab(c)] || 'cartes', total = fin - y - hI - 4.5, hM = o.recto ? 0 : partage(c, total - 4.5, hTete(c, L), L, { mode }).hM;
      const extra = o.recto ? ['chiffres', 'atouts', 'citation'].filter(k => !(cfg.sans || []).includes(k)) : [];
      const H1 = fluxHaut(c, L, total - (hM ? hM + 4.5 : 0), ['objectifs', 'texte'], extra);
      els.push(...H1.rendre(9, y)); y += H1.h + 4.5;
      els.push(...cartesInfos(c, 9, y, L, { L: inf })); y += hI + 4.5;
      if (o.recto) return [...els, ...renvoi(c, 9, yB, L)];
      const suite = (cfg.suite || []).filter(k => plein(p[k])), libre = fin - y - hM - 4.5, hS = suite.length && libre > 13 ? Math.min(libre, 40) : 0;
      const m = flux(c, 9, y, L, fin - y - (hS ? hS + 4.5 : 0), [{ k: 'modules', mode, force: true }], {}); els.push(...m);
      if (hS) els.push(...fluxDouble(c, 9, m.bas + 4.5, L, fin - m.bas - 4.5, suite, { tMax: 7, gMax: 1 }));
      return [...els, ...encadreInscription(c, 9, yB - hIns, L, hIns, {})];
    }

    /* ================= Pages suivantes : verso, ou pages 2 à 4 ================= */
    /* Champs montrés par une page : par leur nom, par une liste ou par un texte composé (cles) */
    function champsMontres(els, pref) {
      const s = new Set();
      for (const e of els) { if (e.exemple || e.cache) continue; for (const k of e.cles || []) s.add(k); if (e.liste) s.add(e.liste); if (e.champ) s.add(pref && e.champ.startsWith(pref) ? e.champ.slice(pref.length) : e.champ); }
      return s;
    }
    const TITRES_SEULS = ['titre', 'sousTitre', 'domaine', 'photo', 'auteur', 'typeAction'];
    /* Rubriques remplies que ces pages ne montrent pas */
    const nonMontres = (p, els, pref) => { const s = champsMontres(els, pref); return CHAMPS.filter(k => plein(p[k]) && !s.has(k) && !TITRES_SEULS.includes(k)); };
    const nomChamp = (k) => (INFOS[k] || RUBRIQUES[k] || [{ reference: 'Référence', maj: 'Mise à jour', mentions: 'Mentions légales' }[k] || k])[0];

    /* Bandeau de tête des pages intérieures ; selon l'habillage, en aplat ou sur blanc */
    function tetePage(c, sous) {
      const S = c.S, clair = ['filets', 'crochets'].includes(hab(c)), els = [], sp = { graisse: 800, taille: 14, couleur: clair ? S.E : S.T, nom: 'Rappel du titre', h0: 7, grandir: 1 };
      if (!clair) els.push(F(c.bande(0, 22, aplat(c, 90, { nom: 'Bandeau haut' }))));
      else els.push(c.f(9, 21, c.L, 0.6, { fond: S.A, nom: 'Filet de tête' }));
      els.push(...pileFixe(c, 'titre-verso', 9, 5, c.L, 14, 'milieu', [sous ? { graisse: 700, taille: 6.4, majuscules: true, espacement: 0.08, couleur: clair ? encre(S) : S.M, html: sous, nom: 'Partie', auto: true, h0: 4 } : null, titre(c, sp)]));
      return els;
    }
    function versoFiche(c, montres) {
      const p = c.p, L = c.L, H = c.H, hm = hMentions(p, false), yB = H - (c.sousBande ? 4 : 9) - hm, hIns = hInscription(c, L), fin = yB - hIns - 5, els = tetePage(c), reste = (k) => !montres.has(k) && plein(p[k]);
      const infos = infosDe(p).filter(x => !x.ex && !montres.has(x.k)), suite = ['texte', ...SUITE, ...COMPLEMENTS].filter(reste); if (infos.length) suite.splice(Math.min(2, suite.length), 0, { k: 'infos', L: infos });
      const y = 28, avecMod = !montres.has('modules'), lc = (L - 7) / 2, hS = suite.length ? serre(suite.reduce((s, q) => s + hFlux(c, lc, [q], 6.6) + 4, 0) / 2 + 8, 20, 200) : 0, mode = hab(c) === 'pictos' || hab(c) === 'filets' ? 'liste' : 'cartes', ligne = !!c.dense, hMn = avecMod ? hModules(c, L, 5.2, { mode, ligne }) + hRub(c) + 2.2 : 0;
      let ys = y;
      if (avecMod) { const hM = Math.max(Math.min(hMn, fin - y - 20), fin - y - (hS ? hS + 5 : 0)), g = flux(c, 9, y, L, suite.length ? hM : fin - y, [{ k: 'modules', mode, ligne, force: true, titre: titreRub(c, 'modules') === 'Programme' ? 'Programme détaillé' : undefined }], { tMax: 7.4 }); els.push(...g); ys = g.bas + 5; }
      if (suite.length) els.push(...fluxDouble(c, 9, ys, L, fin - ys, suite, { tMax: 7.6, gMax: 5 }));
      els.push(...encadreInscription(c, 9, yB - hIns, L, hIns, {}), ...mentions(c, yB + 1, 'gris-texte'));
      return els;
    }
    /* Fiche de 4 pages (A3 plié) : 2 programme et pédagogie, 3 résultats et débouchés, 4 sessions et inscription */
    function pageProgramme(c, montres) {
      const els = tetePage(c, titreRub(c, 'modules')), y = 28, fin = c.H - 12, suite = ['methodes', 'moyens', 'suivi', 'evaluation'].filter(k => !montres.has(k)).map(k => (['methodes', 'evaluation'].includes(k) ? { k, force: true } : k)), lc = (c.L - 7) / 2;
      const hS = serre(suite.reduce((s, q) => s + hFlux(c, lc, [q], 7.4) + 4, 0) / 2 + 8, 24, 80), g = flux(c, 9, y, c.L, fin - y - hS - 6, [{ k: 'modules', force: true, mode: c.modeProg }], { tMax: 7.8 });
      return [...els, ...g, ...fluxDouble(c, 9, g.bas + 6, c.L, fin - g.bas - 6, suite, { tMax: 8.2 })];
    }
    function pageResultats(c, montres) {
      const p = c.p, S = c.S, els = tetePage(c, 'Résultats et débouchés'), fin = c.H - 12, L = c.L; let y = 28;
      els.push(...pileFixe(c, 'rubrique-chiffres', 9, y, L, hRub(c), 'haut', rubrique(c, titreRub(c, 'chiffres'), 'Histogrammes', { l: L })), ...resultats(c, 9, y + hRub(c) + 2, L, 26, { taille: 26 })); y += hRub(c) + 34;
      const cit = plein(p.citation) && !montres.has('citation'), hZ = cit ? 36 : 0, infos = infosDe(p).filter(x => !x.ex && !montres.has(x.k));
      els.push(...fluxDouble(c, 9, y, L, fin - y - (hZ ? hZ + 6 : 0), [...['certification', 'poursuites'].filter(k => !montres.has(k)).map(k => ({ k, force: true })), infos.length ? { k: 'infos', L: infos } : null, { k: 'financement', force: true }, ...['atouts'].filter(k => !montres.has(k))], { tMax: 8.4, gMax: 7 }));
      if (cit) els.push(c.f(9, fin - hZ, L, hZ, aplat(c, 90, { arrondi: hab(c) === 'barres' ? 0 : 4, nom: 'Encadré témoignage', cyan: false })), c.t(14, fin - hZ + 3, 14, 13, { graisse: 800, taille: 34, interligne: 0.9, couleur: S.A, html: '«', nom: 'Guillemet' }), ...temoignage(c, 30, fin - hZ + 4, L - 28, hZ - 8, { ton: 'aplat', taille: 9.5 }));
      return els;
    }
    function pageInscription(c, montres) {
      const p = c.p, L = c.L, hm = hMentions(p, false), yB = c.H - (c.sousBande ? 4 : 9) - hm, els = tetePage(c, 'Sessions et inscription'), hIns = Math.max(38, hInscription(c, L) + 6), fin = yB - hIns - 6; let y = 28;
      const Se = liste(p, 'sessions', 8), rows = Math.ceil(Se.length / 2), hSe = rows * 16 + hRub(c);
      els.push(...pileFixe(c, 'rubrique-sessions', 9, y, L, hRub(c), 'haut', rubrique(c, titreRub(c, 'sessions'), 'Calendrier', { l: L })), ...sessions(c, 9, y + hRub(c) + 2.5, L, rows * 15, { hMax: 14, cols: Se.length > 1 ? 2 : 1 })); y += hSe + 7;
      const E = liste(p, 'etapes', 5), hE = 10 * E.length + hRub(c) + 2;
      if (y + hE < fin) {
        els.push(...pileFixe(c, 'rubrique-etapes', 9, y, L, hRub(c), 'haut', rubrique(c, 'Votre inscription, étape par étape', 'Drapeau', { l: L })));
        const y0 = y + hRub(c) + 3, pas = Math.min(15, (fin - y0 - (plein(p.cgv) ? 16 : 0)) / E.length);
        els.push(c.f(9 + 3.6, y0 + 3, 0.8, pas * (E.length - 1), { fond: c.S.A, nom: 'Fil des étapes' }));
        E.forEach((it, j) => { const ye = y0 + j * pas; els.push(c.f(9, ye, 8, 8, { forme: 'ellipse', fond: c.S.A, nom: 'Pastille étape ' + (j + 1) }), c.t(9, ye, 8, 8, { graisse: 800, taille: 8, couleur: surAccent(c.S, false), align: 'center', valign: 'middle', html: String(j + 1), nom: 'Numéro étape ' + (j + 1) }),
          ...pileFixe(c, 'etape-' + (j + 1), 21, ye - 0.5, L - 12, pas - 1, 'haut', [txListe(c, it, 'etapes', 't', { graisse: 800, taille: 8, interligne: 1.1, couleur: c.S.E, html: it.a, nom: 'Étape ' + (j + 1), h0: 4 }), txListe(c, it, 'etapes', 'd', { graisse: 400, taille: 7, interligne: 1.18, couleur: 'gris-texte', html: it.b, nom: 'Détail étape ' + (j + 1), h0: 4, ecart: 0.6 })])); });
        y = y0 + pas * E.length + 3;
      }
      const der = ['cgv'].filter(k => plein(p[k]) && !montres.has(k)); if (der.length && fin - y > 10) els.push(...flux(c, 9, y, L, fin - y, der, { gMax: 0 }));
      els.push(...encadreInscription(c, 9, yB - hIns, L, hIns, {}), ...mentions(c, yB + 1, 'gris-texte'));
      return els;
    }
    const pagesDe = (p) => ([1, 2, 4].includes(+p.fichePages) ? +p.fichePages : p.ficheRV ? 2 : 1);

    return { INFOS, RUBRIQUES, CHAMPS, COMPOS, LAYOUTS, hab, titreRub, ton, hTxt, rubrique, hRub, carte, infosDe, cartesInfos, lignesInfos, hInfos, modulesDe, hModules, cartesModules, partage, hFlux, pileFixe, encadreInscription, hInscription, flux, haut, etiquette, versoFiche, pageProgramme, pageResultats, pageInscription, champsMontres, nonMontres, nomChamp, pagesDe, texteRenvoi };
  };
  Object.assign(window.FICHES, { HABILLAGES, LAYOUTS, TYPES, ATTENDUS, ATTENDUS_CERTIF, INFOS, RUBRIQUES, CHAMPS });
})();
