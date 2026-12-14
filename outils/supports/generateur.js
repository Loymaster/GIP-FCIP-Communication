/* Générateur de mises en page de l'Atelier visuels GIP FCIP (version 7).
 *
 * Compose un visuel conforme à la charte à partir d'un contenu (titre, texte, photo…), d'un format et d'une
 * « variante » : { layout, schema, inv, degrade }. Les compositions sont écrites pour une page de W × H unités
 * (1 unité = k mm, k étant fixé par le format) : elles s'étirent donc de l'A5 au kakémono, et trois familles
 * couvrent les proportions : portrait, paysage, bannière.
 *
 * Règles tenues par construction :
 *  - bloc-marque de l'État en haut à gauche, sur fond blanc, zone de protection libre, 20 mm de large au moins ;
 *  - logo GIP (ou du dispositif) en couleur sur fond blanc, jamais la version blanche ;
 *  - textes, logos et QR codes à 9 unités du bord, donc dans la zone de sécurité ;
 *  - aplats prolongés dans les 5 mm de fonds perdus ;
 *  - couples texte / fond choisis pour un contraste d'au moins 4,5:1 (3:1 pour les gros titres) ;
 *  - couleurs de la palette uniquement, sauf jeux « hors charte » demandés par l'usager ;
 *  - vagues symétriques (une période complète de sinusoïde) ;
 *  - textes rangés en piles : tailles, cartouches et espacements s'adaptent au contenu réel (adapter() dans app.js).
 */
(function () {
  'use strict';
  const G = window.GABARITS;
  const { T, F, IMG, ICO, QR, LOGO, BLOC, lignes } = G.fabriques;

  /* ----- Harmonies de couleurs -----
     P, P2 : couleur principale et fin de son dégradé · D : couleur sombre (bandeaux, étiquettes)
     A : accent (cartouches, liserés) · pale : fond clair
     T : texte sur P · TA / TAg : texte sur A (courant / gros titres) · M / MD : mot mis en valeur sur P / sur D
     E : « encre », couleur des titres et textes posés sur blanc.
     hc : jeu hors charte, proposé seulement si l'usager le demande. */
  const HEX = { blanc: '#FFFFFF', bleu: '#164194', 'bleu-nuit': '#253573', indigo: '#3D3F91', orange: '#F39200', 'orange-clair': '#FBAE40', cyan: '#5BC1DC', 'bleu-pale': '#E3E5F1', 'gris-texte': '#4D545F' };
  const versHex = (c) => HEX[c] || c;
  const rvb = (c) => { const n = parseInt(versHex(c).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const lum = (c) => { const [r, g, b] = rvb(c).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const melange = (a, b, t) => { const x = rvb(a), y = rvb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase(); };

  const SCHEMAS = {
    bleu: { nom: 'Bleu GIP', P: 'bleu', P2: 'bleu-nuit', D: 'bleu-nuit', A: 'orange', pale: 'bleu-pale', T: 'blanc', TA: 'bleu-nuit', TAg: 'blanc', M: 'orange-clair', MD: 'orange-clair', E: 'bleu', cyan: true },
    indigo: { nom: 'Indigo', P: 'indigo', P2: 'bleu-nuit', D: 'bleu-nuit', A: 'orange', pale: 'bleu-pale', T: 'blanc', TA: 'bleu-nuit', TAg: 'blanc', M: 'orange-clair', MD: 'orange-clair', E: 'indigo' },
    nuit: { nom: 'Bleu nuit', P: 'bleu-nuit', P2: 'bleu', D: 'bleu', A: 'orange-clair', pale: 'bleu-pale', T: 'blanc', TA: 'bleu-nuit', TAg: 'bleu-nuit', M: 'orange-clair', MD: 'orange-clair', E: 'bleu-nuit' },
    cyan: { nom: 'Bleu et cyan', P: 'bleu', P2: 'bleu-nuit', D: 'bleu-nuit', A: 'cyan', pale: 'bleu-pale', T: 'blanc', TA: 'bleu-nuit', TAg: 'bleu-nuit', M: 'cyan', MD: 'cyan', E: 'bleu', cyan: true },
    orange: { nom: 'Orange', P: 'orange', P2: 'orange-clair', D: 'bleu-nuit', A: 'bleu', pale: 'bleu-pale', T: 'bleu-nuit', TA: 'blanc', TAg: 'blanc', M: 'bleu-nuit', MD: 'orange-clair', E: 'bleu' },
    pale: { nom: 'Clair', P: 'bleu-pale', P2: 'bleu-pale', D: 'bleu', A: 'orange', pale: 'blanc', T: 'bleu', TA: 'bleu-nuit', TAg: 'blanc', M: 'bleu-nuit', MD: 'orange-clair', E: 'bleu' }
  };
  /* Jeu complet dérivé d'une couleur libre : les couples texte / fond sont choisis pour tenir 4,5:1. */
  function schemaLibre(base, accent, nom) {
    let P = String(versHex(base || '#0F6B5C')).toUpperCase(); const ACC = versHex(accent || 'orange');
    if (!/^#[0-9A-F]{6}$/.test(P)) P = '#0F6B5C';
    // ton moyen : ni le blanc ni un texte sombre ne seraient lisibles, on fonce la couleur
    for (let i = 0; i < 20 && contraste('#FFFFFF', P) < 4.9 && lum(P) < 0.3; i++) P = melange(P, '#000000', 0.06);
    const clair = contraste('#FFFFFF', P) < 4.9;
    let D = melange(P, '#000000', clair ? 0.72 : 0.45);
    for (let i = 0; i < 20 && contraste('#FFFFFF', D) < (clair ? 13 : 9); i++) D = melange(D, '#000000', 0.1);
    const T = clair ? D : 'blanc', P2 = clair ? melange(P, '#FFFFFF', 0.3) : melange(P, '#000000', 0.28);
    const A = contraste(ACC, P) < 1.7 ? D : ACC, A2 = melange(A, '#FFFFFF', 0.35);
    const pire = (x, fonds) => Math.min(...fonds.map(f => contraste(x, f)));
    const lisible = (L, fonds, seuil) => L.find(x => pire(x, fonds) >= seuil) || L.slice().sort((x, y) => pire(y, fonds) - pire(x, fonds))[0];
    const TA = lisible([D, 'blanc'], [A], 4.5), TAg = contraste('#FFFFFF', A) >= 3 || A === '#F39200' ? 'blanc' : TA;
    const fondsP = clair ? [P, P2] : [P];   // les dégradés d'un jeu foncé vont vers plus sombre : P est le cas le plus difficile
    return { nom: nom || 'Couleur libre', hc: true, P, P2, D, A, pale: melange(P, '#FFFFFF', 0.88), T, TA, TAg,
      M: lisible([A2, A, T], fondsP, 4.5), MD: lisible([A2, A, 'blanc'], [D], 4.5), E: contraste(P, melange(P, '#FFFFFF', 0.88)) >= 4.6 ? P : D };
  }
  const HORS_CHARTE = { emeraude: ['Émeraude', '#0F6B5C'], petrole: ['Pétrole', '#00626B'], violet: ['Violet', '#5B2A86'], bordeaux: ['Bordeaux', '#8C1D40'], anthracite: ['Anthracite', '#2B2F36'], soleil: ['Soleil', '#F5B700', 'bleu'] };
  for (const [k, [nom, base, acc]] of Object.entries(HORS_CHARTE)) SCHEMAS[k] = schemaLibre(base, acc, nom);
  SCHEMAS.libre = Object.assign(schemaLibre('#0F6B5C'), { nom: 'Couleur libre', libre: true });
  const schemaDe = (v) => (v && v.schema === 'libre' ? Object.assign(schemaLibre(v.base), { libre: true }) : SCHEMAS[v && v.schema] || SCHEMAS.bleu);
  /* Couleurs (hors palette) utilisées par une variante : pour les signaler une seule fois dans les contrôles */
  const couleursDe = (v) => { const S = schemaDe(v); return [...new Set(Object.values(S).filter(x => typeof x === 'string' && /^#[0-9A-F]{6}$/i.test(x)).map(x => x.toUpperCase()))]; };
  const surAccent = (S, grand) => (grand ? S.TAg : S.TA);

  /* ----- Styles de dégradé des aplats ----- */
  const DEGRADES = {
    doux: { nom: 'Doux' }, uni: { nom: 'Uni' }, diagonal: { nom: 'Diagonal' }, profond: { nom: 'Profond' }, radial: { nom: 'Halo' },
    cyan: { nom: 'Bleu → cyan', description: 'Dégradé de la charte des réseaux sociaux (#154194 vers #5BC1DC).', si: (S) => !!S.cyan }
  };
  const degrade = (a, b, angle) => ({ type: 'lineaire', angle, arrets: [{ p: 0, c: a, o: 1 }, { p: 1, c: b, o: 1 }] });
  /* Dégradé de la charte des réseaux sociaux : le bleu occupe la part « depart », le cyan arrive du côté opposé au texte */
  const bleuCyan = (c, depart) => ({ type: 'lineaire', angle: c.inv ? 270 : 90, arrets: [{ p: 0, c: 'bleu', o: 1 }, { p: depart, c: 'bleu', o: 1 }, { p: 1, c: 'cyan', o: 1 }] });
  function aplat(c, angle, o) {
    const S = c.S, fin = S.T === 'blanc' ? S.D : S.P2, r = Object.assign({ fond: S.P }, o);
    if (c.g === 'uni') { delete r.cyan; return r; }
    if (c.g === 'diagonal') r.degrade = degrade(S.P, S.P2, c.inv ? 225 : 135);
    else if (c.g === 'profond') r.degrade = degrade(S.P, fin, angle);
    else if (c.g === 'radial') r.degrade = { type: 'radial', arrets: [{ p: 0, c: S.P, o: 1 }, { p: 1, c: fin, o: 1 }] };
    else if (c.g === 'cyan' && S.cyan && r.cyan !== false) r.degrade = bleuCyan(r.cyan === 'miroir' ? c : { inv: false }, 0.72);
    else if (c.g === 'cyan' && S.cyan) r.degrade = degrade(S.P, S.P2, angle);
    else if (S.P !== S.P2) r.degrade = degrade(S.P, S.P2, angle);
    delete r.cyan;
    return r;
  }

  /* Mises en page. f : famille de formats (portrait, paysage, bannière). */
  const LAYOUTS = {
    vague: { f: 'portrait', nom: 'Vague', description: 'En-tête blanc, grande vague colorée, photo en médaillon.' },
    portrait: { f: 'portrait', nom: 'Portrait', description: 'Grande photo sur aplat, titre en étiquettes, bandeau d’informations.' },
    clair: { f: 'portrait', nom: 'Clair', description: 'Fond blanc aéré, titre en couleur, vague en pied de page.' },
    bloc: { f: 'portrait', nom: 'Bloc', description: 'Bloc coloré à bord ondulé en haut, texte sur fond blanc dessous.' },
    bandeau: { f: 'portrait', nom: 'Bandeau', description: 'Fond blanc, bandeau horizontal en dégradé, comme vos modèles PowerPoint 2026.' },
    carte: { f: 'portrait', nom: 'Carte', description: 'Aplat coloré à fines lignes, contenu dans une carte blanche arrondie.' },
    evenement: { f: 'portrait', nom: 'Événement', description: 'Date en pastille et titre sur un bandeau, informations pratiques dessous.' },
    colonne: { f: 'portrait', minW: 140, nom: 'Colonne', description: 'Colonne colorée sur le côté pour l’accroche et le contact, contenu sur blanc.' },
    arche: { f: 'portrait', nom: 'Arche', description: 'Photo dans une arche colorée, titre à côté, texte dessous.' },
    pleine: { f: 'portrait', nom: 'Photo pleine', description: 'Grande photo en haut, fondue dans un aplat coloré qui porte le titre.' },
    points: { f: 'portrait', nom: 'Points clés', description: 'Sans photo : titre sur bandeau, puis une ligne du texte = un point coché.', sansPhoto: true },
    typo: { f: 'portrait', nom: 'Typo', description: 'Sans photo : grand titre typographique sur aplat coloré.', sansPhoto: true },
    chiffres: { f: 'portrait', nom: 'Chiffres clés', description: 'Sans photo : titre sur bandeau, deux à six chiffres clés en cartes.', sansPhoto: true, besoin: 'chiffres' },
    chiffre: { f: 'portrait', nom: 'Grand chiffre', description: 'Sans photo : un très grand chiffre sur aplat, les autres en ligne dessous.', sansPhoto: true, besoin: 'chiffres' },
    fiche: { f: 'portrait', minW: 140, nom: 'Fiche', description: 'Sans photo : texte à gauche, encadré coloré « En bref » avec les chiffres clés.', sansPhoto: true, besoin: 'chiffres' },
    date: { f: 'portrait', nom: 'Date', description: 'Sans photo : la date en très grand sur aplat, titre, lieu et informations dessous.', sansPhoto: true, besoin: 'date' },
    rendezvous: { f: 'portrait', nom: 'Rendez-vous', description: 'Grande photo, date en carte de calendrier à cheval sur la photo, titre à côté.', besoin: 'date' },
    programme: { f: 'portrait', nom: 'Programme', description: 'Sans photo : titre et date sur bandeau, déroulé heure par heure.', sansPhoto: true, besoin: 'programme' },
    mosaique: { f: 'portrait', nom: 'Mosaïque', description: 'Trois photos en mosaïque, titre et texte dessous.' },
    trio: { f: 'portrait', nom: 'Trio', description: 'Titre en tête, trois photos en médaillons sur un bandeau, texte dessous.' },
    editorial: { f: 'portrait', nom: 'Éditorial', description: 'Beaucoup de texte : titre, chapô, texte sur deux colonnes, encadré avec photo.' },
    temoignage: { f: 'portrait', nom: 'Témoignage', description: 'Citation dans une carte, photo et nom de la personne.', besoin: 'citation' },
    diagonale: { f: 'portrait', nom: 'Diagonale', description: 'Aplat coloré coupé en biais, liseré d’accent, photo en médaillon dans l’angle.' },
    cercles: { f: 'portrait', nom: 'Cercles', description: 'Photo dans un grand disque coloré, anneau et pastilles, titre à côté.' },
    cadre: { f: 'portrait', nom: 'Cadre', description: 'Contenu dans un cadre au trait, sous-titre en étiquette à cheval sur le cadre.' },
    pastille: { f: 'portrait', nom: 'Pastille', description: 'Grande photo, pastille en éclat pour la date ou le mot d’appel, titre dessous.' },
    question: { f: 'portrait', nom: 'Question', description: 'Sans photo : étiquette et question sur aplat, grand point d’interrogation, réponse dans une carte (repris des visuels réseaux).', sansPhoto: true, besoin: 'question' },
    vraifaux: { f: 'portrait', nom: 'Vrai ou faux', description: 'Sans photo : affirmation sur aplat, verdict en grand cartouche (le sous-titre), explication dans une carte.', sansPhoto: true, besoin: 'vraifaux' },
    etapes: { f: 'portrait', nom: 'Étapes', description: 'Sans photo : titre sur aplat, une ligne du texte = une étape numérotée, dans une carte.', sansPhoto: true, besoin: 'etapes' },
    citation: { f: 'portrait', nom: 'Citation', description: 'Sans photo : grande citation centrée sur aplat, guillemet d’accent, nom de la personne dessous (repris des visuels réseaux).', sansPhoto: true, besoin: 'citation' },
    'p-question': { f: 'paysage', nom: 'Question', description: 'Sans photo : question sur un panneau coloré, réponse sur blanc.', sansPhoto: true, besoin: 'question' },
    duo: { f: 'portrait', nom: 'Duo', description: 'Deux photos dans deux arches décalées, titre au-dessus, texte dessous.' },
    'p-bloc': { f: 'paysage', nom: 'Panneau', description: 'Panneau coloré portant le titre, photo en médaillon sur blanc.' },
    'p-clair': { f: 'paysage', nom: 'Clair', description: 'Fond blanc, titre en couleur, vague en pied.' },
    'p-photo': { f: 'paysage', nom: 'Photo', description: 'Moitié texte sur blanc, moitié photo sur toute la hauteur.' },
    'p-carte': { f: 'paysage', nom: 'Carte', description: 'Aplat coloré, contenu dans une carte blanche arrondie.' },
    'p-chiffres': { f: 'paysage', nom: 'Chiffres clés', description: 'Sans photo : panneau coloré portant le titre, chiffres clés en cartes.', sansPhoto: true, besoin: 'chiffres' },
    'p-date': { f: 'paysage', nom: 'Date', description: 'Sans photo : la date en grand sur un panneau coloré, titre et lieu sur blanc.', sansPhoto: true, besoin: 'date' },
    'p-programme': { f: 'paysage', nom: 'Programme', description: 'Sans photo : panneau coloré portant le titre, déroulé heure par heure.', sansPhoto: true, besoin: 'programme' },
    'p-mosaique': { f: 'paysage', nom: 'Mosaïque', description: 'Texte sur blanc, trois photos en mosaïque.' },
    'p-temoignage': { f: 'paysage', nom: 'Témoignage', description: 'Citation sur blanc, photo et nom de la personne sur un panneau coloré.', besoin: 'citation' },
    'p-diagonale': { f: 'paysage', nom: 'Diagonale', description: 'Panneau coloré coupé en biais portant le titre, photo en médaillon.' },
    'p-cercle': { f: 'paysage', nom: 'Cercle', description: 'Texte sur blanc, photo dans un grand disque coloré qui sort de la page.' },
    'b-aplat': { f: 'banniere', nom: 'Aplat', description: 'Logos sur blanc à gauche, titre sur aplat coloré, photo à droite.' },
    'b-clair': { f: 'banniere', nom: 'Clair', description: 'Fond blanc, titre en couleur, photo sur un panneau coloré.' },
    'b-date': { f: 'banniere', nom: 'Date', description: 'Sans photo : date en carte de calendrier et titre sur aplat coloré.', sansPhoto: true, besoin: 'date' },
    'b-chiffre': { f: 'banniere', nom: 'Grand chiffre', description: 'Sans photo : un grand chiffre, sa légende et le titre sur aplat coloré.', sansPhoto: true, besoin: 'chiffres' },
    'b-diagonale': { f: 'banniere', nom: 'Diagonale', description: 'Logos sur blanc, aplat coloré coupé en biais, photo à droite.' },
    'b-cercle': { f: 'banniere', nom: 'Cercle', description: 'Fond blanc, titre en couleur, photo dans un grand disque coloré.' }
  };
  const familleDe = (format) => {
    const f = G.FORMATS[format]; if (!f || f.type === 'depliant') return 'portrait';
    const r = (f.h - (f.basLibre || 0)) / f.l; return r >= 1.15 ? 'portrait' : r >= 0.42 ? 'paysage' : 'banniere';
  };
  const layoutsDe = (format) => { const fa = familleDe(format), f = G.FORMATS[format], W = f && f.type !== 'depliant' ? f.l / f.k : 148.5; return Object.fromEntries(Object.entries(LAYOUTS).filter(([, o]) => o.f === fa && (!o.minW || W >= o.minW))); };

  /* Photos proposées par défaut selon le dispositif (identifiants du kit et des supports d'origine) */
  const PHOTOS = {
    cfa: ['cfa-1/CFA apprenti 3', 'cfa-1/CFA apprentie 5', 'cfa-1/CFA apprenti 6', 'cfa-1/CFA apprentie 7', 'cfa-2/CFA apprentie casque', 'cfa-1/CFA apprentie 4'],
    dava: ['vae-1/VAE cuisinière', 'vae-1/VAE ouvrier', 'vae-1/VAE peintre', 'vae-1/VAE assistante'],
    defaut: ['AdobeStock_686030122', 'AdobeStock_686051846', 'AdobeStock_686481799', 'AdobeStock_584165597', 'AdobeStock_631429312', 'cfp-1/CFP portrait']
  };

  /* Générateur pseudo-aléatoire reproductible */
  function alea(graine) { let a = graine >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ----- Bas de page : ce qu'il contient ----- */
  const texteNu = (h) => String(h || '').replace(/<br\s*\/?>|<\/(div|p)>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  const coordonnees = (p) => (p.contactHtml != null ? p.contactHtml : lignes(p.contact) + (p.site ? '<br><b>' + p.site + '</b>' : ''));
  const lignesContact = (p) => texteNu(coordonnees(p)).split('\n').map(t => t.trim()).filter(Boolean);
  const avecQr = (p) => !!String(p.qr || '').trim();
  const listePartenaires = (p) => (p.partenaires || []).filter(x => x && x.src && x.nw > 0 && x.nh > 0);
  /* Change dès que le pied doit être recomposé (l'atelier s'en sert pendant la saisie) */
  const signaturePied = (p) => lignesContact(p).map(t => Math.ceil(t.length / 5)).join(',') + '|' + (avecQr(p) ? 1 : 0) + '|' + listePartenaires(p).length;

  /* ----- Contenus en liste : chiffres clés (« 93 % | de satisfaction ») et programme (« 9 h 30 | Accueil ») -----
     Une ligne = un élément ; la barre verticale sépare la valeur de son libellé. Sans barre, la coupe est devinée. */
  const lignesHtml = (h) => String(h || '').split(/<br\s*\/?>|\n/i).map(t => t.trim()).filter(t => texteNu(t).trim());
  const LISTES = {
    chiffres: { parts: ['n', 'l'], couper: (t) => { const m = t.match(/^(\S*\d\S*(?:\s%)?)\s+(.+)$/); return m ? [m[1], m[2]] : [t, '']; },
      exemples: [['00', 'indicateur à compléter'], ['00 %', 'indicateur à compléter'], ['00', 'indicateur à compléter']] },
    programme: { parts: ['h', 't'], couper: (t) => { const m = t.match(/^(\d{1,2}\s?(?:h|:)\s?\d{0,2})\s*[-–—:·]?\s*(.+)$/i); return m ? [m[1].trim(), m[2]] : ['', t]; },
      exemples: [['9 h 00', 'Accueil des participants'], ['9 h 30', 'Première intervention, à compléter'], ['11 h 00', 'Ateliers, à compléter'], ['12 h 30', 'Clôture']] }
  };
  function liste(p, nom, max) {
    const D = LISTES[nom], L = lignesHtml(p[nom]).map(t => { const i = t.indexOf('|'); return i >= 0 ? [t.slice(0, i).trim(), t.slice(i + 1).trim()] : D.couper(t); });
    const ex = !L.length;
    return (ex ? D.exemples : L).slice(0, max || 8).map((x, i) => ({ a: x[0], b: x[1], i, ex }));
  }
  const nb = (t) => String(t || '').replace(/ (?![^<]*>)/g, '&nbsp;');     // une valeur ne se coupe pas : espaces insécables

  /* ----- Date découpée : « jeudi 12 mars 2026 · 14 h » donne le jour, le mois, l'année et le reste ----- */
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  function dateDecoupee(h) {
    const t = texteNu(h).replace(/\s+/g, ' ').trim(), net = (s) => s.replace(/\s+/g, ' ').replace(/^[\s·,\-–—|]+|[\s·,\-–—|]+$/g, '');
    const m = t.match(/(?:(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+)?(\d{1,2})(?:er)?(?:\s*(?:et|au|-|–|&)\s*(\d{1,2})(?:er)?)?\s+(janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)(?:\s+(\d{4}))?/i);
    if (m) return { sem: (m[1] || '').toLowerCase(), jour: m[2] + (m[3] ? '–⁠' + m[3] : ''), mois: m[4].toLowerCase(), an: m[5] || '', reste: net(t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)) };
    const n = t.match(/(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?/);
    if (n && +n[2] >= 1 && +n[2] <= 12 && +n[1] >= 1 && +n[1] <= 31) return { sem: '', jour: String(+n[1]), mois: MOIS[+n[2] - 1], an: n[3] ? (n[3].length === 2 ? '20' + n[3] : n[3]) : '', reste: net(t.slice(0, n.index) + ' ' + t.slice(n.index + n[0].length)) };
    return null;
  }

  /* ----- Contexte de composition : conversions d'unités, zones, piles de textes -----
     Une composition est écrite pour une page de W × H unités (1 unité = k mm). Tout y est exprimé à partir de W et H :
     elle s'étire donc d'un format à l'autre. Les textes sont rangés dans des « piles » : une zone, un ancrage (haut,
     milieu, bas) et une suite d'éléments. L'atelier mesure ensuite les textes réels, les agrandit ou les réduit pour
     occuper la zone, ajuste les cartouches à leur texte et retire les éléments vides (voir adapter() dans app.js). */
  function contexte(o) {
    const c = Object.assign({ W: 148.5, H: 210, x0: 0, y0: 0, k: 1, bg: true, bd: true, pied: 'contact', piles: {} }, o);
    if (!c.Hp) c.Hp = c.H;                                   // hauteur réelle de la page ; H : hauteur utile
    const r2 = (v) => Math.round(v * 100) / 100, S = c.S, p = c.p;
    c.X = (v) => r2(c.x0 + v * c.k); c.Y = (v) => r2(c.y0 + v * c.k); c.m = (v) => r2(v * c.k);
    c.mx = (x, l) => (c.inv ? c.W - x - l : x);            // miroir horizontal de la composition
    c.L = c.W - 18; c.al = c.inv ? 'right' : 'left'; c.haut = c.H / c.W > 1.75; c.compact = (c.Hc || c.H) < 125;   // compact : pas de texte courant (jugé sur la hauteur du format, bande des partenaires comprise)
    /* Pied adaptatif : sa hauteur suit le nombre de lignes de coordonnées (retours à la ligne compris) et la présence du QR code. */
    const LCo = c.pied === 'bande' ? [] : lignesContact(p); c.qr = avecQr(p) && c.pied === 'contact';   // pied « bande » : coordonnées logées dans la bande des partenaires
    c.hTexte = (l, taille, inter, mini) => { const pt = mini ? 7 : Math.max(taille * c.k, Math.min(taille, 7)), cpl = Math.max(6, l * c.k / (0.52 * pt * 0.3528)); let n = 0; for (const t of LCo) n += Math.max(1, Math.ceil(t.length / cpl)); return n ? r2(n * pt * 0.3528 * inter / c.k + 1) : 0; };
    c.hT = c.hTexte(c.W - 26 - (c.qr ? 22 : 0), 8, 1.3); c.qS = c.qr ? r2(Math.max(16, 15.5 / c.k, Math.min(22, c.hT))) : 0;   // QR code : jamais sous 15 mm réels
    c.hp = c.pied === 'public' ? 24 : (c.hT || c.qS ? r2(Math.max(c.hT, c.qS) + 4) : 0);   // hauteur de la carte de contact
    c.bas = c.sousBande ? 4 : 9;                                                             // marge basse : la bande des partenaires en tient lieu
    c.yF = r2(c.H - (c.sousBande ? 3 : 6) - c.hp);                                                              // haut du pied
    c.hcMax = r2((c.H - 40) * 0.22);                                                          // au-delà, les coordonnées sont réduites plutôt que d'écraser le contenu
    c.hCo = (l, taille, inter) => Math.max(Math.min(c.hcMax, c.hTexte(l, taille, inter)), c.hTexte(l, taille, inter, true));   // coordonnées plafonnées, mais jamais sous ce qu'il faut à 7 pt
    c.hcP = (lt) => Math.max(c.hCo(c.qr ? lt - 22 : lt, 7.6, 1.3), c.qr ? 13 : 0);       // réserve des formats paysage
    // rectangle prolongé dans les fonds perdus sur chaque bord extérieur qu'il touche
    c.zone = (x, y, l, h, o2) => {
      let x1 = c.X(x), y1 = c.Y(y), x2 = c.X(x + l), y2 = c.Y(y + h);
      if (x <= 0.01 && c.bg) x1 = c.x0 - 5;
      if (x + l >= c.W - 0.01 && c.bd) x2 = c.x0 + c.W * c.k + 5;
      if (y <= 0.01) y1 = c.y0 - 5;
      if (y + h >= c.H - 0.01) y2 = c.y0 + c.Hp * c.k + 5;
      return Object.assign({ x: r2(x1), y: r2(y1), l: r2(x2 - x1), h: r2(y2 - y1) }, o2);
    };
    c.bande = (y, h, o2) => c.zone(0, y, c.W, h, o2);
    c.t = (x, y, l, h, o2) => T(Object.assign({ x: c.X(x), y: c.Y(y), l: c.m(l), h: c.m(h) }, o2, {
      taille: r2(Math.max(o2.taille * c.k, Math.min(o2.taille, 7))), arrondi: c.m(o2.arrondi || 0), marge: c.m(o2.marge || 0) }));   // jamais sous 7 pt
    c.f = (x, y, l, h, o2) => F(Object.assign({ x: c.X(x), y: c.Y(y), l: c.m(l), h: c.m(h) }, o2, { arrondi: c.m((o2 && o2.arrondi) || 0), epaisseur: c.m((o2 && o2.epaisseur) || 0) }));
    /* Pile : zone (x, y, l, h), ancrage vertical et éléments. Chaque élément peut préciser l (largeur maximale),
       alignPile (left, center, right), ecart (espace au-dessus), grandir (agrandissement maximal), ajuste (cartouche à la largeur du texte). */
    c.pile = (nom, x, y, l, h, ancre, specs) => {
      c.piles[nom] = { x: c.X(x), y: c.Y(y), l: c.m(l), h: c.m(Math.max(4, h)), ancre };
      const els = []; let yy = y, n = 0;
      for (const s of specs) {
        if (!s) continue;
        const li = Math.min(s.l || l, l), ap = s.alignPile || 'left', xi = ap === 'right' ? x + l - li : ap === 'center' ? x + (l - li) / 2 : x;
        const ec = n++ ? (s.ecart === undefined ? 3 : s.ecart) : 0; yy += ec;
        const h0 = s.h0 || 8, sp = Object.assign({}, s); delete sp.l; delete sp.h0;
        const e = s.forme ? c.f(xi, yy, li, s.h, sp) : c.t(xi, yy, li, h0, sp);
        e.pile = nom; e.ecart = c.m(ec); e.alignPile = ap; if (s.l) e.lPile = c.m(li);
        els.push(e); yy += s.forme ? s.h : h0;
      }
      return els;
    };
    /* Rôles de texte : réglages communs, à préciser par composition */
    const dateTxt = c.pied === 'public' ? (p.public || p.date) : p.date, dateChamp = c.pied === 'public' && p.public ? 'public' : 'date';
    c.r = {
      titre: (o2) => Object.assign({ graisse: 800, taille: 34, interligne: 1.05, couleur: S.T, html: p.titre, champ: 'titre', nom: 'Titre', auto: true, grandir: c.haut ? 1.9 : 1.45, equilibre: true, h0: 28 }, o2),
      pill: (o2) => Object.assign({ graisse: 700, taille: 13, couleur: surAccent(S, c.k >= 2), fond: S.A, arrondi: 6, marge: 3.2, align: 'center', valign: 'middle', html: p.sousTitre, champ: 'sousTitre', nom: 'Sous-titre', auto: true, ajuste: true, h0: 9, ecart: 3.5 }, o2),
      sous: (o2) => Object.assign({ graisse: 600, taille: 13.5, interligne: 1.15, couleur: S.hc ? S.E : 'bleu-nuit', html: p.sousTitre, champ: 'sousTitre', nom: 'Sous-titre', auto: true, equilibre: true, h0: 7, ecart: 2.5 }, o2),
      accroche: (o2) => Object.assign({ police: 'roustel', taille: 17, interligne: 1.1, couleur: S.E, html: p.accroche, champ: 'accroche', nom: 'Accroche', auto: true, h0: 9, ecart: 4 }, o2),
      texte: (o2) => (c.compact ? null : Object.assign({ graisse: 400, taille: 10, interligne: 1.34, couleur: 'gris-texte', accent: S.E, html: p.texte, champ: 'texte', nom: 'Texte', auto: true, grandir: c.haut ? 1.45 : 1.2, grandirLibre: true, h0: 24, ecart: 4.5 }, o2)),
      date: (o2) => (dateTxt ? Object.assign({ graisse: 800, taille: 11.5, couleur: surAccent(S, false), fond: S.A, arrondi: 6, marge: 3.2, align: 'center', valign: 'middle', html: dateTxt, champ: dateChamp, nom: 'Date', auto: true, ajuste: true, h0: 9, ecart: 3.5 }, o2) : null),
      filet: (o2) => Object.assign({ forme: 'rect', l: 22, h: 1.8, fond: S.A, nom: 'Filet d’accent', ecart: 3.5 }, o2)
    };
    return c;
  }

  /* En-tête (charte de l'État, juin 2021, p. 36 et 37) : bloc-marque en haut à gauche, logo de l'opérateur en haut à droite,
     jamais plus haut que le bloc-marque ; le logo est centré sur la hauteur du bloc. */
  const entete = (c) => {
    const lb = Math.max(22, 20.2 / c.k), yb = lb > 22 ? 6.5 : 8, hb = lb / (G.RATIOS[c.p.blocMarque] || 1.15);
    const rl = G.RATIOS[(G.DISPOSITIFS[c.p.dispositif] || G.DISPOSITIFS.gip).logo] || 2, ll = Math.min(36, hb * 0.96 * rl);
    return [BLOC(c.X(9), c.Y(yb), c.m(lb)), LOGO({ x: c.X(c.W - 9 - ll), y: c.Y(yb + (hb - ll / rl) / 2), l: c.m(ll) })];
  };
  function photoEl(c, o) {
    const p = c.p.photo || {};
    return IMG(Object.assign({ champ: 'photo', nom: 'Photo', photo: p.photo || null, src: p.src || null, nw: p.nw, nh: p.nh, zoom: 1 }, p.fondu ? { fondu: p.fondu } : {}, o));   // le fondu choisi suit la photo d'une mise en page à l'autre
  }
  /* Médaillon : photo détourée dont la tête dépasse du cercle, ou photo pleine dans un rond */
  function medaillon(c, x, y, d, bord) {
    const S = c.S, ep = 1.2;
    if (c.detouree) return [
      c.f(x, y, d, d, { forme: 'ellipse', fond: S.pale, bordure: bord, epaisseur: ep, nom: 'Cercle photo' }),
      photoEl(c, { x: c.X(x + ep), y: c.Y(y - d * 0.2), l: c.m(d - 2 * ep), h: c.m(d * 1.2 - ep), masque: 'cuvette', ajustement: 'contenir' })];
    return [photoEl(c, { x: c.X(x), y: c.Y(y), l: c.m(d), h: c.m(d), masque: 'rond', ajustement: 'remplir', bordure: bord, epaisseur: c.m(ep) })];
  }
  /* Corps : une pile de textes et la photo, côte à côte, ou l'une sous l'autre dans les formats très hauts.
     o.items : éléments de la pile · o.monte : hauteur dont la photo peut dépasser au-dessus de y0 · o.basTexte : limite basse des textes */
  function corps(c, x, y0, y1, l, o) {
    const S = c.S, nom = o.nom || 'corps', tete = c.detouree ? 1.2 : 1, yt = Math.min(y1, o.basTexte || y1), hp = y1 - y0 + (o.monte || 0);
    if (c.haut) {
      const d = Math.min(l * 0.74, (y1 - y0) * 0.56 / tete);
      return [...c.pile(nom, x, y0, l, Math.min(yt, y1 - d * tete - 5) - y0, 'haut', o.items), ...medaillon(c, x + (l - d) / 2, y1 - d, d, o.bord)];
    }
    if (o.arrondie && !c.detouree) {
      const lp = l * 0.42, hh = Math.min(hp - 4, lp * 1.25), lc = l - lp - 8, xp = x + l - lp - 3;
      return [...c.pile(nom, c.mx(x, lc), y0, lc, yt - y0, 'haut', o.items),
        c.f(c.mx(xp + 3, lp), y1 - hh, lp, hh, { fond: S.A, arrondi: 8, nom: 'Forme décalée' }),
        photoEl(c, { x: c.X(c.mx(xp, lp)), y: c.Y(y1 - hh - 4), l: c.m(lp), h: c.m(hh), masque: 'arrondi', arrondi: c.m(8), ajustement: 'remplir' })];
    }
    const d = Math.min(l * 0.42, hp / tete), lc = l - d - 6;
    return [...c.pile(nom, c.mx(x, lc), y0, lc, yt - y0, o.ancre || 'haut', o.items), ...medaillon(c, c.mx(x + l - d, d), y1 - d, d, o.bord)];
  }
  const pale = (S) => (S.pale === 'blanc' ? 'bleu-pale' : S.pale);
  const texture = (c) => (c.texture && c.S.T === 'blanc' && contraste(c.S.M, c.S.P) >= 5
    ? [IMG(Object.assign(c.bande(34, c.H - 34, {}), { photo: c.texture, texture: true, ajustement: 'remplir', opacite: 0.32, verrou: true, nom: 'Lignes' }))] : []);

  /* Pied de couverture : carte de contact avec QR code, ou pastille « publics » (dépliant).
     La carte prend la hauteur de son contenu (c.hp) ; sans coordonnées ni QR code, elle disparaît. */
  function pied(c, y, o) {
    const S = c.S, W = c.W, h = c.hp, q = c.qS, els = [];
    if (c.pied === 'public') return c.pile('pied', 9, y + 3, c.L, 18, 'milieu', [c.r.date({ taille: 11, graisse: 700, alignPile: 'center', nom: 'Publics' })]);
    if (!h) return els;
    if (o.carte && c.hT) els.push(c.f(9, y, W - 18, h, { fond: o.carte, arrondi: 4, nom: 'Pied' }));
    if (c.hT) els.push(c.t(13, y + 2, W - 26 - (q ? q + 4 : 0), h - 4, { graisse: 500, taille: 8, interligne: 1.3, couleur: o.texte, valign: 'middle', html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true }));
    if (q) els.push(QR({ x: c.X(W - 9 - 2 - q), y: c.Y(y + (h - q) / 2), l: c.m(q), h: c.m(q), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }));
    return els;
  }
  /* Pied des formats paysage : coordonnées et QR code. Sans QR code, le texte prend toute la largeur. */
  function piedP(c, o) {
    const H = c.H, l = c.qr ? o.l : o.l + 22, hT = c.hCo(l, 7.6, 1.3), els = [];
    if (hT) els.push(c.t(o.x, H - c.bas - hT, l, hT, { graisse: 500, taille: 7.6, interligne: 1.3, couleur: o.texte, valign: 'bottom', align: o.align || 'left', html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true }));
    if (c.qr) els.push(QR({ x: c.X(o.qx), y: c.Y(H - c.bas - 18), l: c.m(18), h: c.m(18), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }));
    return els;
  }

  /* Bannières (charte de l'État, juin 2021, p. 36 à 38) : le logo de l'opérateur ne se place jamais sous le bloc-marque.
     Il est accolé à sa droite, hors de sa zone de protection, séparé par un filet fin, centré sur sa hauteur et moins haut que lui.
     Le résultat porte .xw : abscisse où finit la zone blanche des logos. */
  function logosBanniere(c) {
    const lbm = Math.max(24, 20.4 / c.k), hbm = lbm / (G.RATIOS[c.p.blocMarque] || 1.15), zp = 0.15 * lbm, yB = 7;
    const rl = G.RATIOS[(G.DISPOSITIFS[c.p.dispositif] || G.DISPOSITIFS.gip).logo] || 2, ll = Math.min(32, hbm * 0.9 * rl), hl = ll / rl;
    const xF = 8 + lbm + zp + 0.6, xL = xF + zp + 0.6;
    const r = [BLOC(c.X(8), c.Y(yB), c.m(lbm)),
      c.f(xF - 0.11, yB + hbm * 0.08, 0.22, hbm * 0.84, { fond: 'bleu-nuit', opacite: 0.55, nom: 'Filet de séparation' }),
      LOGO({ x: c.X(xL), y: c.Y(yB + (hbm - hl) / 2), l: c.m(ll) })];
    r.xw = Math.round(xL + ll + 5);
    return r;
  }

  /* ================= Briques des mises en page spécialisées ================= */
  /* Chiffres clés en cartes. o : max, debut, cols, hMax, taille, ancre, alterne (une carte sur deux en couleur), fond.
     Le tableau rendu porte .bas : bas réel de la grille. */
  function grilleChiffres(c, x, y, l, h, o) {
    o = o || {};
    const S = c.S, L = liste(c.p, 'chiffres', o.max || 6).slice(o.debut || 0), n = L.length, els = [], g = o.g || 4;
    els.bas = y; if (!n) return els;
    const cols = Math.min(n, o.cols || (n === 3 && l / h > 2.2 ? 3 : n <= 4 ? 2 : l >= 120 ? 3 : 2)), rows = Math.ceil(n / cols);
    const hc = Math.max(12, Math.min(o.hMax || 40, (h - g * (rows - 1)) / rows)), lc = (l - g * (cols - 1)) / cols, ht = rows * hc + g * (rows - 1), y0 = y + (o.ancre === 'milieu' ? Math.max(0, (h - ht) / 2) : 0);
    const tn = Math.min(o.taille || 30, hc * 1.25), tl = Math.max(Math.min(9, hc * 0.42), 7.2 / c.k);
    L.forEach((it, j) => {
      const r = Math.floor(j / cols), q = j % cols, dans = r === rows - 1 ? n - cols * (rows - 1) : cols, dx = (cols - dans) * (lc + g) / 2;   // dernière rangée centrée
      const xc = x + dx + q * (lc + g), yc = y0 + r * (hc + g), fort = !!o.alterne && (r + q) % 2 === 1;
      const fond = fort ? S.P : (o.fond || pale(S)), cn = fort ? S.T : S.E, cl = fort ? S.T : (S.hc ? S.E : 'bleu-nuit');
      els.push(c.f(xc, yc, lc, hc, { fond, arrondi: 4, nom: 'Carte chiffre ' + (it.i + 1) }),
        c.t(xc + 2, yc + hc * 0.07, lc - 4, hc * 0.5, { graisse: 800, taille: tn, interligne: 1, couleur: cn, align: 'center', valign: 'bottom', html: nb(it.a), nom: 'Chiffre ' + (it.i + 1), auto: true, liste: 'chiffres', rang: it.i, part: 'n', exemple: it.ex }),
        c.t(xc + 3, yc + hc * 0.6, lc - 6, hc * 0.36, { graisse: 500, taille: tl, interligne: 1.15, couleur: cl, align: 'center', valign: 'top', html: it.b, nom: 'Légende ' + (it.i + 1), auto: true, liste: 'chiffres', rang: it.i, part: 'l', exemple: it.ex }));
    });
    els.bas = y0 + ht;
    return els;
  }
  /* Programme : une ligne par étape, heure à gauche, point sur un fil, intitulé à droite */
  function frise(c, x, y, l, h, o) {
    o = o || {};
    const S = c.S, L = liste(c.p, 'programme', o.max || 8), n = L.length, hr = Math.min(o.hMax || 17, h / n), lh = Math.min(21, l * 0.22), els = [];
    const cT = o.couleur || (S.hc ? S.E : 'bleu-nuit'), cH = o.heure || S.E, y0 = y + (o.ancre === 'milieu' ? Math.max(0, (h - hr * n) / 2) : 0);
    const th = Math.max(Math.min(11, hr * 1.15), 7.2 / c.k), tt = Math.max(Math.min(10.5, hr * 1.0), 7.2 / c.k);
    if (n > 1) els.push(c.f(x + lh + 3.4, y0 + hr / 2, 0.6, hr * (n - 1), { fond: o.ligne || pale(S), nom: 'Fil du programme' }));
    L.forEach((it) => {
      const yy = y0 + it.i * hr;
      els.push(c.t(x, yy, lh, hr, { graisse: 800, taille: th, couleur: cH, align: 'right', valign: 'middle', html: nb(it.a), nom: 'Heure ' + (it.i + 1), auto: true, liste: 'programme', rang: it.i, part: 'h', exemple: it.ex }),
        c.f(x + lh + 2.2, yy + hr / 2 - 1.5, 3, 3, { forme: 'ellipse', fond: o.point || S.A, nom: 'Point ' + (it.i + 1) }),
        c.t(x + lh + 9, yy + 0.4, l - lh - 9, hr - 0.8, { graisse: 500, taille: tt, interligne: 1.18, couleur: cT, valign: 'middle', html: it.b, nom: 'Étape ' + (it.i + 1), auto: true, liste: 'programme', rang: it.i, part: 't', exemple: it.ex }));
    });
    els.bas = y0 + hr * n;
    return els;
  }
  /* Photos : i = 0 pour la photo principale, 1 à 3 pour les photos supplémentaires (p.photos), tirées du kit par défaut */
  function photoN(c, i, o) {
    if (!i) return photoEl(c, o);
    const B = (PHOTOS[c.p.dispositif] || []).concat(PHOTOS.defaut), pr = (c.p.photo || {}).photo, libres = B.filter((x, j) => x !== pr && B.indexOf(x) === j);
    const x = (c.p.photos || [])[i - 1] || { photo: libres[(i - 1) % libres.length] };
    return IMG(Object.assign({ champ: 'photo' + (i + 1), nom: 'Photo ' + (i + 1), photo: x.photo || null, src: x.src || null, nw: x.nw, nh: x.nh, zoom: 1 }, x.fondu ? { fondu: x.fondu } : {}, o));
  }
  const detN = (c, i) => (!i ? c.detouree : ((c.p.photos || [])[i - 1] || {}).detouree !== false);
  /* Médaillon de la photo i (voir medaillon) */
  function rondN(c, i, x, y, d, bord) {
    const S = c.S, ep = 1.2;
    if (detN(c, i)) return [
      c.f(x, y, d, d, { forme: 'ellipse', fond: S.pale, bordure: bord, epaisseur: ep, nom: 'Cercle photo' + (i ? ' ' + (i + 1) : '') }),
      photoN(c, i, { x: c.X(x + ep), y: c.Y(y - d * 0.2), l: c.m(d - 2 * ep), h: c.m(d * 1.2 - ep), masque: 'cuvette', ajustement: 'contenir' })];
    return [photoN(c, i, { x: c.X(x), y: c.Y(y), l: c.m(d), h: c.m(d), masque: 'rond', ajustement: 'remplir', bordure: bord, epaisseur: c.m(ep) })];
  }
  /* Tuile : photo pleine rognée en rectangle arrondi, ou photo détourée posée sur une tuile de couleur */
  function tuile(c, i, x, y, l, h) {
    const S = c.S, fonds = [pale(S), S.P, S.A, pale(S)], det = detN(c, i);
    return photoN(c, i, Object.assign({ x: c.X(x), y: c.Y(y), l: c.m(l), h: c.m(h), masque: 'arrondi', arrondi: c.m(5), ajustement: det ? 'contenir' : 'remplir' }, det ? { fond: fonds[i % 4] } : {}));
  }
  /* Mosaïque de n photos (2 à 4) dans la zone ; miroir : suit l'inversion de la composition */
  function mosaique(c, x, y, l, h, n, miroir) {
    const g = 3, mx = (xt, lt) => (miroir && c.inv ? 2 * x + l - xt - lt : xt), T2 = (i, xt, yt, lt, ht) => tuile(c, i, mx(xt, lt), yt, lt, ht);
    if (n <= 2) { const l1 = (l - g) * 0.58; return [T2(0, x, y, l1, h), T2(1, x + l1 + g, y, l - l1 - g, h)]; }
    if (n === 3) { const l1 = (l - g) * 0.6, h1 = (h - g) / 2; return [T2(0, x, y, l1, h), T2(1, x + l1 + g, y, l - l1 - g, h1), T2(2, x + l1 + g, y + h1 + g, l - l1 - g, h1)]; }
    const l1 = (l - g) / 2, h1 = (h - g) * 0.6;
    return [T2(0, x, y, l1, h1), T2(1, x + l1 + g, y, l1, h - h1 - g), T2(2, x, y + h1 + g, l1, h - h1 - g), T2(3, x + l1 + g, y + h - h1, l1, h1)];
  }
  /* Date : les éléments « derive: date » sont tirés du champ date ; modifiés sur le visuel, ils le mettent à jour. */
  function partsDate(c) {
    const d = dateDecoupee(c.p.date);
    if (d) return Object.assign(d, { ex: false });
    if (texteNu(c.p.date).trim()) return null;                    // date non reconnue : affichée telle quelle
    return { sem: 'jeudi', jour: '12', mois: 'mars', an: '', reste: '', ex: true };
  }
  const tD = (part, d, o) => Object.assign({ derive: 'date', part, auto: true, exemple: d.ex }, o);
  /* Date typographique en pile : jour de la semaine, grand quantième, mois, précision en cartouche. o : taille, align, couleur, accent, suite */
  function pileDate(c, nom, x, y, l, h, ancre, o) {
    const S = c.S, d = partsDate(c), al = o.align || 'left', cT = o.couleur || S.T, cM = o.accent || S.M, suite = o.suite || [];
    if (!d) return c.pile(nom, x, y, l, h, ancre, [{ graisse: 800, taille: o.taille * 0.4, interligne: 1.04, couleur: cT, align: al, html: c.p.date, champ: 'date', nom: 'Date', auto: true, equilibre: true, grandir: 1.3, h0: 20 }, ...suite]);
    return c.pile(nom, x, y, l, h, ancre, [
      d.sem ? tD('sem', d, { graisse: 700, taille: Math.max(9, o.taille * 0.17), couleur: cM, majuscules: true, espacement: 0.08, align: al, html: d.sem, nom: 'Jour de la semaine', h0: 6 }) : null,
      tD('jour', d, { graisse: 800, taille: o.taille, interligne: 0.92, couleur: cT, align: al, html: d.jour, nom: 'Jour', grandir: o.grandir || 1.3, ecart: 0.5, h0: 30 }),
      tD('mois', d, { graisse: 800, taille: Math.max(12, o.taille * 0.3), interligne: 1, couleur: cT, majuscules: true, align: al, html: d.mois + (d.an ? ' ' + d.an : ''), nom: 'Mois', ecart: 1, h0: 10 }),
      d.reste ? tD('reste', d, { graisse: 700, taille: Math.max(9.5, o.taille * 0.13), couleur: surAccent(S, false), fond: S.A, arrondi: 6, marge: 3, align: 'center', valign: 'middle', html: d.reste, nom: 'Précision de date', ajuste: true, alignPile: al, ecart: 4, h0: 8 }) : null,
      ...suite]);
  }
  /* Date en carte de calendrier : mois sur cartouche, grand quantième, jour de la semaine */
  function carteDate(c, x, y, l, h, bord) {
    const S = c.S, d = partsDate(c), hm = h * 0.24, els = [c.f(x, y, l, h, { fond: 'blanc', arrondi: 4, bordure: bord || null, epaisseur: bord ? 0.5 : 0, nom: 'Carte de la date' })];
    if (!d) { els.push(c.t(x + 2, y + 2, l - 4, h - 4, { graisse: 800, taille: h * 0.36, interligne: 1.05, couleur: S.E, align: 'center', valign: 'middle', html: c.p.date, champ: 'date', nom: 'Date', auto: true })); return els; }
    const bas = d.sem ? ['sem', d.sem] : d.reste ? ['reste', d.reste] : null;
    els.push(c.t(x + 2, y + 2, l - 4, hm, tD('mois', d, { graisse: 800, taille: hm * 1.3, couleur: surAccent(S, false), fond: S.A, arrondi: 3, majuscules: true, align: 'center', valign: 'middle', html: d.mois + (d.an ? ' ' + d.an : ''), nom: 'Mois' })),
      c.t(x + 1, y + hm + 2.5, l - 2, h * (bas ? 0.53 : 0.7) - 2, tD('jour', d, { graisse: 800, taille: h * (bas ? 1.3 : 1.6), interligne: 1, couleur: S.E, align: 'center', valign: 'middle', html: d.jour, nom: 'Jour' })));
    if (bas) els.push(c.t(x + 2, y + h * 0.79, l - 4, h * 0.17, tD(bas[0], d, { graisse: 600, taille: Math.max(h * 0.3, 7.2 / c.k), couleur: 'gris-texte', majuscules: true, align: 'center', valign: 'middle', html: bas[1], nom: bas[0] === 'sem' ? 'Jour de la semaine' : 'Précision de date' })));
    return els;
  }
  /* Lieu : précédé d'un repère de localisation ; absent s'il est vide */
  const lieu = (c, o) => Object.assign({ graisse: 700, taille: 12, interligne: 1.2, couleur: c.S.E, html: c.p.lieu || '', champ: 'lieu', nom: 'Lieu', auto: true, puces: 'Localisation', couleurPuce: c.S.A, h0: 7, ecart: 4 }, o);
  /* Témoignage : citation et auteur (textes d'exemple tant que les champs sont vides) */
  function specsCitation(c, o) {
    o = o || {};
    const S = c.S, p = c.p, exC = !texteNu(p.citation).trim(), exA = !texteNu(p.auteur).trim();
    return {
      texte: { graisse: 600, taille: o.taille || 17, interligne: 1.28, couleur: o.couleur || S.E, html: exC ? 'Votre témoignage ici : une ou deux phrases, à la première personne.' : p.citation, champ: 'citation', nom: 'Citation', auto: true, grandir: 1.5, grandirLibre: true, equilibre: true, exemple: exC, h0: 30 },
      auteur: { graisse: 800, taille: o.tailleAuteur || 11, interligne: 1.2, couleur: o.couleur || S.E, html: exA ? 'Prénom Nom<br>Fonction ou formation suivie' : p.auteur, champ: 'auteur', nom: 'Auteur', auto: true, exemple: exA, h0: 9, ecart: 3 } };
  }
  const aDuTexte = (c, ...cles) => cles.some(k => texteNu(c.p[k]).trim());

  /* ================= Compositions ================= */
  const COMPOS = {

    /* En-tête blanc, vague symétrique (liseré d'accent), titre sur l'aplat, médaillon */
    vague(c) {
      const S = c.S, H = c.H, L = c.L, yF = c.yF, yT = 72, yC = Math.round(yT + (yF - 4 - yT) * (c.haut ? 0.27 : 0.38));
      return [F(c.bande(55.6, H - 55.6, { forme: 'vague-pied', amplitude: c.m(13), fond: S.A, nom: 'Liseré de la vague' })),
        F(c.bande(58, H - 58, aplat(c, 180, { forme: 'vague-pied', amplitude: c.m(13), nom: 'Vague', cyan: c.haut ? false : 'miroir' }))),
        ...entete(c),
        ...c.pile('accroche', 9, 35, L, 17, 'milieu', [c.r.accroche({ taille: 21 })]),
        ...c.pile('titre', 9, yT, L, yC - yT - 3, 'bas', [c.r.titre({ taille: 36, majuscules: true, align: c.al })]),
        ...corps(c, 9, yC, yF - 4, L, { bord: S.A, items: [c.r.pill({ alignPile: c.al }), c.r.texte({ couleur: S.T, accent: S.M })] }),
        ...pied(c, yF, { carte: 'blanc', texte: S.E })];
    },

    /* Grande photo sur aplat dégradé, titre en étiquettes, bandeau d'informations (affiche CFP) */
    portrait(c) {
      const S = c.S, W = c.W, H = c.H, L = c.L, e = [], qr = c.qr;
      // le bandeau d'informations prend de la hauteur quand le texte est long
      const nb = String(c.p.texte || '').replace(/<[^>]*>/g, '').length, hb = 36 + Math.max(0, Math.min(26, (nb * Math.pow(148.5 / W, 1.6) - 110) / 8)), yb = H - hb;
      e.push(F(c.bande(34, H - 34, aplat(c, 160, { nom: 'Aplat' }))), ...entete(c));
      if (c.detouree) e.push(photoEl(c, { x: c.X(c.mx(12, W - 12)), y: c.Y(37), l: c.m(W - 12), h: c.m(yb - 37), ajustement: 'contenir', nom: 'Portrait' }));
      else e.push(photoEl(c, Object.assign(c.bande(34, yb - 34, {}), { ajustement: 'remplir', nom: 'Portrait' })));
      const hz = Math.min(84, (yb - 37) * 0.52);
      e.push(...c.pile('titre', 9, yb - 3 - hz, L, hz, 'bas', [
          c.r.titre({ taille: 34, interligne: 1.2, couleur: 'blanc', majuscules: true, accentStyle: 'surligne', accent: S.D, accentTexte: 'blanc', html: '<mark>' + c.p.titre + '</mark>', enveloppe: 'mark', grandir: 1.3, equilibre: false }),
          { graisse: 800, taille: 13, interligne: 1.25, couleur: S.D, majuscules: true, accentStyle: 'surligne', accent: 'blanc', accentTexte: S.D, html: '<mark>' + c.p.sousTitre + '</mark>', enveloppe: 'mark', champ: 'sousTitre', nom: 'Sous-titre', auto: true, ecart: 2 }]),
        F(c.bande(yb, hb, { fond: S.D, nom: 'Bandeau bas' })),
        ...c.pile('infos', 9, yb + 3, qr ? L - 25 : L, hb - 12, 'milieu', [c.r.date({ taille: 10, marge: 2.4 }),
          c.r.texte({ taille: 8.5, interligne: 1.3, couleur: 'blanc', accent: S.MD, nom: 'Infos', ecart: 2.2 })]));
      if (qr) e.push(QR({ x: c.X(W - 9 - 19), y: c.Y(yb + 4), l: c.m(19), h: c.m(19), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }),
        c.t(W - 9 - 30, yb + 24, 30, 4.4, { graisse: 700, taille: 7, couleur: 'blanc', align: 'right', html: c.p.site, champ: 'site', nom: 'Site', auto: true }));
      return e;
    },

    /* Fond blanc, titre en couleur, filet d'accent, médaillon, vague symétrique en pied */
    clair(c) {
      const S = c.S, H = c.H, L = c.L, yF = c.yF, hv = H - yF + 20, yC = Math.round(38 + (yF - 54) * (c.haut ? 0.36 : 0.55));
      return [...entete(c),
        ...c.pile('titre', 9, 38, L, yC - 42, 'bas', [c.r.titre({ taille: 33, couleur: S.E }), c.r.sous(), c.r.filet(), c.r.accroche({ taille: 16 })]),
        F(c.bande(H - hv - 2.4, hv + 2.4, { forme: 'vague-pied', amplitude: c.m(10), fond: S.A, nom: 'Liseré de la vague' })),
        F(c.bande(H - hv, hv, aplat(c, 180, { forme: 'vague-pied', amplitude: c.m(10), nom: 'Vague' }))),
        ...corps(c, 9, yC, yF - 11, L, { bord: S.A, basTexte: yF - 26, items: [c.r.texte()] }),
        ...(c.pied === 'public' ? pied(c, yF + 1, {}) : pied(c, yF, { texte: S.T }))];
    },

    /* Bloc coloré à bord inférieur ondulé, photo à cheval, texte sur blanc */
    bloc(c) {
      const S = c.S, H = c.H, L = c.L, yF = c.yF, yb = Math.round(34 + (yF - 34) * (c.haut ? 0.46 : 0.62));
      return [...entete(c),
        F(c.bande(34, yb - 31.6, { forme: 'vague-bas', amplitude: c.m(9), fond: S.A, nom: 'Liseré du bloc' })),
        F(c.bande(34, yb - 34, aplat(c, 180, { forme: 'vague-bas', amplitude: c.m(9), nom: 'Bloc coloré', cyan: c.inv ? false : 'fixe' }))),
        ...c.pile('titre', 9, 39, L, yb - 39 - 17, 'bas', [c.r.titre({ taille: 36, majuscules: true }), c.r.pill(), c.r.accroche({ taille: 16, couleur: S.M })]),
        ...corps(c, 9, yb + 5, yF - 4, L, { bord: S.A, monte: c.haut ? 0 : 13, items: [c.r.texte()] }),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Fond blanc, bandeau horizontal en dégradé (modèles PowerPoint 2026), photo doublée d'une forme décalée */
    bandeau(c) {
      const S = c.S, H = c.H, L = c.L, yF = c.yF, yB = Math.round(38 + (yF - 38) * (c.haut ? 0.24 : 0.3));
      const bande = S.cyan && c.g !== 'uni' ? { fond: 'bleu', degrade: bleuCyan(c, 0.6), nom: 'Bandeau' } : aplat(c, c.inv ? 270 : 90, { nom: 'Bandeau' });
      return [...entete(c),
        ...c.pile('titre', 9, 38, L, yB - 42, 'bas', [c.r.titre({ taille: 33, couleur: S.E })]),
        F(c.bande(yB, 16, bande)),
        c.t(c.mx(9, L * 0.66), yB, L * 0.66, 16, { graisse: 700, taille: 12.5, couleur: S.T, valign: 'middle', align: c.al, html: c.p.sousTitre, champ: 'sousTitre', nom: 'Sous-titre', auto: true }),
        ...corps(c, 9, yB + 22, yF - 5, L, { bord: S.A, arrondie: true, items: [c.r.accroche({ taille: 16 }), c.r.texte()] }),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Aplat coloré à fines lignes, contenu dans une carte blanche arrondie */
    carte(c) {
      const S = c.S, W = c.W, H = c.H, L = c.L, yF = c.yF, yK = 60, hK = yF - 7 - yK, yC = Math.round(yK + 6 + (hK - 12) * (c.haut ? 0.34 : 0.44));
      return [F(c.bande(34, H - 34, aplat(c, 160, { nom: 'Aplat' }))), ...texture(c), ...entete(c),
        ...c.pile('accroche', 9, 36, L, 22, 'milieu', [c.r.accroche({ taille: 20, couleur: S.T })]),
        c.f(9, yK, L, hK, { fond: 'blanc', arrondi: 7, nom: 'Carte' }),
        ...c.pile('titre', 16, yK + 6, W - 32, yC - yK - 9, 'haut', [c.r.titre({ taille: 30, couleur: S.E }), c.r.filet(), c.r.sous({ ecart: 3.5 })]),
        ...corps(c, 16, yC, yK + hK - 6, W - 32, { bord: S.A, items: [c.r.texte({ taille: 9.5 })] }),
        ...pied(c, yF, { texte: S.T })];
    },

    /* Date en pastille et titre sur un bandeau coloré, photo à côté, informations pratiques sur blanc */
    evenement(c) {
      const S = c.S, W = c.W, H = c.H, L = c.L, yF = c.yF, e = [], yb = Math.round(34 + (yF - 34) * (c.haut ? 0.42 : 0.5)), lp = Math.min(L * 0.44, 58), lt = L - lp - 4;
      const date = c.p.date || (c.pied === 'public' ? '' : c.p.public);
      e.push(...entete(c), F(c.bande(34, yb - 34, aplat(c, 160, { nom: 'Bandeau', cyan: 'miroir' }))));
      if (c.detouree) e.push(photoEl(c, { x: c.X(c.mx(W - 9 - lp, lp)), y: c.Y(37), l: c.m(lp), h: c.m(yb - 37), ajustement: 'contenir' }));
      else e.push(photoEl(c, { x: c.X(c.mx(W - 9 - lp, lp)), y: c.Y(41), l: c.m(lp), h: c.m(yb - 48), masque: 'arrondi', arrondi: c.m(8), ajustement: 'remplir' }));
      e.push(...c.pile('titre', c.mx(9, lt), 40, lt, yb - 46, 'bas', [
          date ? c.r.pill({ taille: 12, graisse: 800, couleur: surAccent(S, false), html: date, champ: c.p.date ? 'date' : 'public', nom: 'Date', alignPile: c.al }) : null,
          c.r.titre({ taille: 27, majuscules: true, align: c.al, ecart: 4 })]),
        ...c.pile('bas', 9, yb + 7, L, yF - 11 - yb, 'haut', [c.r.sous({ graisse: 700, taille: 15, couleur: S.E }), c.r.filet(), c.r.texte(), c.r.accroche()]),
        ...pied(c, yF, { carte: pale(S), texte: S.E }));
      return e;
    },

    /* Colonne colorée sur le côté (accroche, date, contact, QR code), titre, texte et photo sur blanc */
    colonne(c) {
      const S = c.S, W = c.W, H = c.H, e = [], LC = Math.round(W * 0.4), xc = c.inv ? W - LC : 0, xb = c.inv ? 9 : LC + 8, lb = W - LC - 17;
      const d = Math.min(lb, 50, (H - 49) * 0.31), pub = c.pied === 'public', q = c.qr ? 26 : 0, hT = pub ? 0 : c.hTexte(LC - 14, 8, 1.35), yQ = H - 12 - q, yT = (q ? yQ - 6 : H - 12) - hT;
      e.push(F(c.zone(xc, 34, LC, H - 34, aplat(c, 180, { nom: 'Colonne', cyan: false }))), ...entete(c),
        ...c.pile('col', xc + 7, 42, LC - 14, pub ? H - 60 : yT - 50, 'haut', [c.r.accroche({ couleur: S.T }), c.r.filet({ l: 18 }), c.r.date({ taille: 10.5 })]));
      if (hT) e.push(c.t(xc + 7, yT, LC - 14, hT, { graisse: 500, taille: 8, interligne: 1.35, couleur: S.T, valign: 'bottom', html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true }));
      if (q) e.push(QR({ x: c.X(xc + 7), y: c.Y(yQ), l: c.m(q), h: c.m(q), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }));
      e.push(...c.pile('droite', xb, 40, lb, H - 9 - d * (c.detouree ? 1.2 : 1) - 45, 'haut', [c.r.titre({ taille: 27, couleur: S.E }), c.r.sous({ taille: 12.5 }), c.r.texte({ taille: 9.5 })]),
        ...medaillon(c, xb + (lb - d) / 2, H - 9 - d, d, S.A));
      return e;
    },

    /* Photo dans une arche colorée, titre à côté, texte dessous */
    arche(c) {
      const S = c.S, W = c.W, H = c.H, L = c.L, yF = c.yF, e = [], la = Math.round(L * 0.46), ha = Math.round((yF - 44) * (c.haut ? 0.5 : 0.6)), xa = c.mx(W - 9 - la, la), lt = L - la - 7;
      e.push(...entete(c));
      if (c.detouree) e.push(c.f(xa, 40, la, ha, aplat(c, 180, { forme: 'arche', nom: 'Arche', cyan: false })),
        photoEl(c, { x: c.X(xa + 1.5), y: c.Y(40 + ha * 0.1), l: c.m(la - 3), h: c.m(ha * 0.9), ajustement: 'contenir' }));
      else e.push(c.f(c.mx(W - 9 - la - 3, la), 44, la, ha, { forme: 'arche', fond: S.A, nom: 'Forme décalée' }),
        photoEl(c, { x: c.X(xa), y: c.Y(40), l: c.m(la), h: c.m(ha), masque: 'arche', ajustement: 'remplir' }));
      e.push(...c.pile('titre', c.mx(9, lt), 42, lt, ha - 2, 'milieu', [c.r.accroche({ taille: 15 }), c.r.titre({ taille: 27, couleur: S.E, ecart: 3 }), c.r.filet(), c.r.sous()]),
        ...c.pile('bas', 9, 40 + ha + 8, L, yF - 4 - (48 + ha), 'haut', [c.r.texte()]),
        ...pied(c, yF, { carte: pale(S), texte: S.E }));
      return e;
    },

    /* Grande photo en haut, fondue dans un aplat coloré qui porte le titre */
    pleine(c) {
      const S = c.S, W = c.W, H = c.H, L = c.L, yF = c.yF, e = [], ys = Math.round(34 + (yF - 34) * (c.haut ? 0.5 : 0.5)), fin = S.T === 'blanc' ? S.D : S.P2;
      if (c.detouree) { const lp = Math.min(W * 0.86, (ys - 30) * 0.95);
        e.push(F(c.bande(34, ys - 30, { fond: pale(S), nom: 'Fond de la photo' })), photoEl(c, { x: c.X(c.mx((W - lp) / 2 + W * 0.06, lp)), y: c.Y(37), l: c.m(lp), h: c.m(ys - 30), ajustement: 'contenir' })); }
      else e.push(photoEl(c, Object.assign(c.bande(34, ys - 26, {}), { ajustement: 'remplir' })));
      const y0 = ys - 30, p1 = 30 / (c.Hp - y0 + 5 / c.k);
      e.push(F(c.bande(y0, H - y0, { fond: S.P, degrade: { type: 'lineaire', angle: 180, arrets: [{ p: 0, c: S.P, o: 0 }, { p: Math.round(p1 * 1000) / 1000, c: S.P, o: 1 }, { p: 1, c: c.g === 'uni' ? S.P : fin, o: 1 }] }, nom: 'Aplat fondu' })),
        ...entete(c),
        ...c.pile('t', 9, ys + 3, L, yF - 8 - ys, 'haut', [c.r.titre({ taille: 32, majuscules: true }), c.r.pill(), c.r.texte({ couleur: S.T, accent: S.M }), c.r.accroche({ couleur: S.M })]),
        ...pied(c, yF, { carte: 'blanc', texte: S.E }));
      return e;
    },

    /* Sans photo : titre sur bandeau, puis une ligne du texte = un point coché */
    points(c) {
      const S = c.S, H = c.H, L = c.L, yF = c.yF, yb = Math.round(34 + (yF - 34) * 0.36);
      return [...entete(c), F(c.bande(34, yb - 34, aplat(c, 160, { nom: 'Bandeau', cyan: false }))),
        ...c.pile('titre', 9, 39, L, yb - 44, 'milieu', [c.r.titre({ taille: 30, majuscules: true, align: c.al, alignPile: c.al }), c.r.pill({ alignPile: c.al })]),
        ...c.pile('liste', 9, yb + 8, L, yF - 12 - yb, 'haut', [c.r.accroche({ taille: 16 }),
          c.r.texte({ taille: 12, graisse: 500, interligne: 1.25, couleur: S.hc ? S.E : 'bleu-nuit', puces: 'Coche', couleurPuce: S.A, nom: 'Points clés', ecart: 5 })]),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* ----- Repris des visuels réseaux sociaux : question, vrai ou faux, étapes, citation ----- */
    /* Sans photo : étiquette et question sur aplat, grand « ? » en filigrane, réponse dans une carte blanche */
    question(c) {
      const S = c.S, W = c.W, H = c.H, L = c.L, yF = c.yF, rep = !c.compact && aDuTexte(c, 'texte'), yR = rep ? Math.round(44 + (yF - 50) * 0.52) : yF - 6;
      return [F(c.bande(34, H - 34, aplat(c, 165, { nom: 'Aplat' }))), ...texture(c), ...entete(c),
        c.t(c.mx(W - 9 - L * 0.62, L * 0.62), 36, L * 0.62, (yR - 36) * 0.9, { graisse: 800, taille: 230, interligne: 0.9, couleur: S.T, opacite: 0.13, align: c.inv ? 'left' : 'right', html: '?', nom: 'Point d’interrogation', verrou: true }),
        ...c.pile('q', 9, 44, L, yR - 50, rep ? 'bas' : 'milieu', [c.r.pill({ alignPile: c.al }), c.r.titre({ taille: 36, align: c.al, ecart: 5 }), c.r.accroche({ taille: 18, couleur: S.M })]),
        ...(rep ? [c.f(9, yR, L, yF - 6 - yR, { fond: 'blanc', arrondi: 5, nom: 'Carte réponse' }),
          ...c.pile('r', 15, yR + 6, L - 12, yF - 18 - yR, 'milieu', [c.r.texte({ taille: 12, graisse: 500, couleur: S.E, accent: S.A, grandir: 1.6 })])] : []),
        ...pied(c, yF, { carte: 'blanc', texte: S.E })];
    },

    /* Sans photo : affirmation sur aplat, verdict en grand cartouche (champ sous-titre), explication dans une carte */
    vraifaux(c) {
      const S = c.S, H = c.H, L = c.L, yF = c.yF, exp = !c.compact && aDuTexte(c, 'texte'), yV = Math.round(44 + (yF - 50) * (exp ? 0.5 : 0.66));
      return [F(c.bande(34, H - 34, aplat(c, 165, { nom: 'Aplat' }))), ...texture(c), ...entete(c),
        ...c.pile('a', 9, 44, L, yV - 50, 'bas', [c.r.accroche({ taille: 19, couleur: S.M, align: c.al }), c.r.titre({ taille: 34, align: c.al, ecart: 4 })]),
        ...c.pile('v', 9, yV, L, 24, 'milieu', [c.r.pill({ taille: 26, graisse: 800, majuscules: true, alignPile: c.al, marge: 5, nom: 'Verdict' })]),
        ...(exp ? [c.f(9, yV + 30, L, yF - 6 - yV - 30, { fond: 'blanc', arrondi: 5, nom: 'Carte explication' }),
          ...c.pile('e', 15, yV + 36, L - 12, yF - 18 - yV - 30, 'milieu', [c.r.texte({ taille: 12, graisse: 500, couleur: S.E, accent: S.A, grandir: 1.6 })])] : []),
        ...pied(c, yF, { carte: 'blanc', texte: S.E })];
    },

    /* Sans photo : titre sur aplat, une ligne du texte = une étape numérotée, dans une carte blanche */
    etapes(c) {
      const S = c.S, H = c.H, L = c.L, yF = c.yF, yC = Math.round(44 + (yF - 50) * 0.36);
      return [F(c.bande(34, H - 34, aplat(c, 165, { nom: 'Aplat' }))), ...texture(c), ...entete(c),
        ...c.pile('t', 9, 44, L, yC - 50, 'bas', [c.r.filet({ l: 26, h: 2.2, alignPile: c.al }), c.r.titre({ taille: 32, align: c.al, ecart: 4 }), c.r.pill({ alignPile: c.al })]),
        c.f(9, yC, L, yF - 6 - yC, { fond: 'blanc', arrondi: 5, nom: 'Carte des étapes' }),
        ...c.pile('e', 15, yC + 7, L - 12, yF - 20 - yC, 'milieu', [c.r.accroche({ taille: 16, couleur: S.E }),
          Object.assign(c.r.texte({ taille: 13, graisse: 600, interligne: 1.3, couleur: S.hc ? S.E : 'bleu-nuit', grandir: 1.6, nom: 'Étapes', ecart: 4 }) || {}, { puceType: 'numero', couleurPuce: S.A, espaceLignes: 4 })]),
        ...pied(c, yF, { carte: 'blanc', texte: S.E })];
    },

    /* Sans photo : grande citation centrée sur aplat, guillemet d'accent, auteur dessous */
    citation(c) {
      const S = c.S, H = c.H, L = c.L, yF = c.yF, ci = specsCitation(c, { taille: 22, couleur: S.T, tailleAuteur: 12 });
      return [F(c.bande(34, H - 34, aplat(c, 165, { nom: 'Aplat' }))), ...texture(c), ...entete(c),
        ...c.pile('c', 9, 44, L, yF - 52, 'milieu', [c.r.pill({ alignPile: 'center' }),
          { graisse: 800, taille: 120, interligne: 0.8, couleur: S.A, align: 'center', html: '“', nom: 'Guillemet', h0: 26, ecart: 4, police: 'spectral' },
          Object.assign(ci.texte, { align: 'center', grandir: 1.7, ecart: 2 }), c.r.filet({ l: 16, h: 1.6, alignPile: 'center', ecart: 6 }),
          Object.assign(ci.auteur, { align: 'center', couleur: S.T, ecart: 4 })]),
        ...pied(c, yF, { carte: 'blanc', texte: S.E })];
    },

    /* Sans photo : grand titre typographique sur aplat coloré */
    typo(c) {
      const S = c.S, H = c.H, L = c.L, yF = c.yF;
      return [F(c.bande(34, H - 34, aplat(c, 170, { nom: 'Aplat' }))), ...texture(c), ...entete(c),
        ...c.pile('t', 9, 44, L, yF - 50, 'haut', [c.r.filet({ l: 30, h: 2.4 }), c.r.titre({ taille: 44, interligne: 1, majuscules: true, ecart: 4.5 }), c.r.pill({ taille: 14, ecart: 5 }),
          c.r.accroche({ taille: 18, couleur: S.M, ecart: 5 }), c.r.texte({ couleur: S.T, accent: S.M, l: L * 0.78 })]),
        ...pied(c, yF, { carte: 'blanc', texte: S.E })];
    },

    /* ----- Mises en page spécialisées : chiffres, dates, programme, plusieurs photos, texte long, témoignage ----- */
    /* Sans photo : titre sur bandeau, chiffres clés en cartes, texte dessous s'il reste de la place */
    chiffres(c) {
      const S = c.S, L = c.L, yF = c.yF, yb = Math.round(34 + (yF - 34) * 0.3), n = liste(c.p, 'chiffres', 6).length;
      const yG = yb + 8, hz = yF - 6 - yG, suite = n <= 4 && aDuTexte(c, 'texte', 'accroche');
      const Gc = grilleChiffres(c, 9, yG, L, suite ? hz * (c.haut ? 0.56 : 0.62) : hz, { alterne: true, hMax: c.haut ? 50 : 42, taille: 34, ancre: suite ? 'haut' : 'milieu' });
      return [...entete(c), F(c.bande(34, yb - 34, aplat(c, 160, { nom: 'Bandeau', cyan: false }))),
        ...c.pile('titre', 9, 39, L, yb - 44, 'milieu', [c.r.titre({ taille: 30, majuscules: true, align: c.al, alignPile: c.al }), c.r.pill({ alignPile: c.al })]),
        ...Gc,
        ...(suite ? c.pile('bas', 9, Gc.bas + 6, L, yF - 12 - Gc.bas, 'haut', [c.r.accroche({ taille: 15 }), c.r.texte()]) : []),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Sans photo : un très grand chiffre sur aplat, sa légende, le titre et les autres chiffres dessous */
    chiffre(c) {
      const S = c.S, L = c.L, yF = c.yF, Lc = liste(c.p, 'chiffres', 4), it = Lc[0], reste = Lc.length - 1, ya = Math.round(34 + (yF - 34) * (reste ? 0.45 : 0.52));
      const hG = reste ? Math.min(30, (yF - ya) * 0.34) : 0, yG = yF - 6 - hG;
      return [F(c.bande(34, ya - 34, aplat(c, 170, { nom: 'Aplat' }))), ...entete(c),
        ...c.pile('chiffre', 9, 45, L, ya - 51, 'milieu', [
          { graisse: 800, taille: 88, interligne: 0.95, couleur: S.T, align: 'center', html: nb(it.a), nom: 'Chiffre 1', auto: true, grandir: 1.5, liste: 'chiffres', rang: 0, part: 'n', exemple: it.ex, h0: 34 },
          { graisse: 700, taille: 16, interligne: 1.15, couleur: S.M, align: 'center', equilibre: true, html: it.b, nom: 'Légende 1', auto: true, liste: 'chiffres', rang: 0, part: 'l', exemple: it.ex, ecart: 2, h0: 8 }]),
        ...c.pile('titre', 9, ya + 7, L, (reste ? yG - 5 : yF - 6) - ya - 7, 'haut', [c.r.titre({ taille: 26, couleur: S.E, align: 'center' }), c.r.filet({ alignPile: 'center' }), c.r.sous({ align: 'center' }), reste ? null : c.r.texte({ align: 'center' })]),
        ...(reste ? grilleChiffres(c, 9, yG, L, hG, { debut: 1, max: 4, cols: reste, hMax: 32, taille: 22 }) : []),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Sans photo : la date en très grand sur aplat, titre, lieu et informations sur blanc */
    date(c) {
      const S = c.S, W = c.W, L = c.L, yF = c.yF, yb = Math.round(34 + (yF - 34) * (c.haut ? 0.48 : 0.52)), dp = Math.min((yb - 34) * 0.78, W * 0.5);
      return [F(c.bande(34, yb - 34, aplat(c, 160, { nom: 'Aplat', cyan: 'miroir' }))),
        ICO({ x: c.X(c.mx(W - 10 - dp, dp)), y: c.Y(34 + (yb - 34 - dp) / 2), l: c.m(dp), h: c.m(dp), icone: 'Calendrier', couleur: S.T, opacite: 0.13, nom: 'Pictogramme de fond' }),
        ...entete(c),
        ...pileDate(c, 'date', 9, 46, L, yb - 51, 'milieu', { taille: 104, align: c.al }),
        ...c.pile('bas', 9, yb + 7, L, yF - 12 - yb, 'haut', [c.r.titre({ taille: 28, couleur: S.E }), c.r.sous(), c.r.filet(), lieu(c), c.r.texte(), c.r.accroche()]),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Grande photo en haut, date en carte de calendrier à cheval sur la photo, titre à côté */
    rendezvous(c) {
      const S = c.S, W = c.W, L = c.L, yF = c.yF, e = [], ys = Math.round(34 + (yF - 34) * (c.haut ? 0.42 : 0.46)), lc = 40, hc = 46, lt = L - lc - 7, y1 = ys + hc * 0.48 + 7;
      if (c.detouree) e.push(F(c.bande(34, ys - 34, aplat(c, 160, { nom: 'Aplat', cyan: false }))), photoEl(c, { x: c.X(c.mx(W * 0.36, W * 0.6)), y: c.Y(37), l: c.m(W * 0.6), h: c.m(ys - 37), ajustement: 'contenir' }));
      else e.push(photoEl(c, Object.assign(c.bande(34, ys - 34, {}), { ajustement: 'remplir' })));
      e.push(...entete(c), ...carteDate(c, c.mx(9, lc), ys - hc * 0.52, lc, hc, pale(S)),
        ...c.pile('titre', c.mx(9 + lc + 7, lt), ys + 4, lt, y1 - ys - 7, 'milieu', [c.r.titre({ taille: 23, couleur: S.E, grandir: 1.2 })]),
        ...c.pile('bas', 9, y1, L, yF - 5 - y1, 'haut', [c.r.sous({ ecart: 0 }), c.r.filet(), lieu(c), c.r.texte(), c.r.accroche()]),
        ...pied(c, yF, { carte: pale(S), texte: S.E }));
      return e;
    },

    /* Sans photo : titre et date sur bandeau, déroulé heure par heure */
    programme(c) {
      const S = c.S, L = c.L, yF = c.yF, yb = Math.round(34 + (yF - 34) * 0.3), hI = (aDuTexte(c, 'sousTitre') ? 10 : 0) + (aDuTexte(c, 'lieu') ? 10 : 0), yP = yb + 8 + hI + (hI ? 3 : 0);
      return [...entete(c), F(c.bande(34, yb - 34, aplat(c, 160, { nom: 'Bandeau', cyan: false }))),
        ...c.pile('titre', 9, 39, L, yb - 44, 'milieu', [c.r.date({ alignPile: c.al }), c.r.titre({ taille: 29, majuscules: true, align: c.al, alignPile: c.al, ecart: 4 })]),
        ...(hI ? c.pile('intro', 9, yb + 8, L, hI, 'haut', [c.r.sous({ graisse: 700, taille: 13.5, couleur: S.E }), lieu(c, { ecart: 2.5 })]) : []),
        ...frise(c, 9, yP, L, yF - 6 - yP, { hMax: c.haut ? 24 : 18 }),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Trois photos en mosaïque, titre et texte dessous */
    mosaique(c) {
      const S = c.S, L = c.L, yF = c.yF, ys = Math.round(36 + (yF - 36) * (c.haut ? 0.4 : 0.46));
      return [...entete(c), ...mosaique(c, 9, 36, L, ys - 36, 3, true),
        ...c.pile('t', 9, ys + 6, L, yF - 11 - ys, 'haut', [c.r.titre({ taille: 28, couleur: S.E }), c.r.sous(), c.r.filet(), c.r.texte(), c.r.accroche()]),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Titre en tête, trois photos en médaillons sur un bandeau, texte dessous */
    trio(c) {
      const S = c.S, L = c.L, yF = c.yF, d = Math.min((L - 10) / 3, (yF - 38) * 0.26), g = (L - 3 * d) / 2, yB = Math.round(38 + (yF - 38) * (c.haut ? 0.3 : 0.34)), yR = yB - d * 0.2, e = [...entete(c)];
      e.push(...c.pile('titre', 9, 38, L, yR - d * 0.22 - 41, 'bas', [c.r.accroche({ taille: 15, align: 'center' }), c.r.titre({ taille: 30, couleur: S.E, align: 'center', ecart: 2 })]),
        F(c.bande(yB, d * 0.68, aplat(c, c.inv ? 270 : 90, { nom: 'Bandeau', cyan: 'miroir' }))));
      for (let i = 0; i < 3; i++) e.push(...rondN(c, i, 9 + i * (d + g), yR, d, S.A));
      e.push(...c.pile('bas', 9, yR + d + 7, L, yF - 12 - yR - d, 'haut', [c.r.pill({ alignPile: 'center' }), c.r.texte({ align: 'center' })]),
        ...pied(c, yF, { carte: pale(S), texte: S.E }));
      return e;
    },

    /* Beaucoup de texte : titre, chapô, texte sur deux colonnes, encadré avec photo en médaillon */
    editorial(c) {
      const S = c.S, W = c.W, L = c.L, yF = c.yF, hE = 34, yE = yF - 5 - hE, d = 29, yM = yE + hE - 2.5 - d, cols = L >= 120 ? 2 : 1;
      return [...entete(c),
        ...c.pile('edito', 9, 39, L, yE - (c.detouree ? 7 : 5) - 39, 'haut', [c.r.filet({ l: 30, h: 2.2 }), c.r.titre({ taille: 29, couleur: S.E, ecart: 3.5, grandir: 1.2 }),
          c.r.sous({ graisse: 700, taille: 13, ecart: 3.5 }), c.r.texte({ taille: 9.6, interligne: 1.4, colonnes: cols, gouttiere: c.m(6), grandir: 1.35, ecart: 5 })]),
        c.f(9, yE, L, hE, { fond: pale(S), arrondi: 5, nom: 'Encadré' }),
        ...c.pile('encadre', c.mx(15, L - d - 22), yE + 3, L - d - 22, hE - 6, 'milieu', [c.r.accroche({ taille: 16 }), c.r.date({ ecart: 3 })]),
        ...rondN(c, 0, c.mx(W - 15 - d, d), yM, d, S.A),
        ...pied(c, yF, { texte: S.E })];
    },

    /* Témoignage : citation dans une carte, photo et nom de la personne, texte dessous */
    temoignage(c) {
      const S = c.S, W = c.W, L = c.L, yF = c.yF, yb = Math.round(34 + (yF - 34) * 0.2), yK = yb + 7, suite = aDuTexte(c, 'texte');
      const hK = Math.round((yF - 6 - yK) * (suite ? 0.64 : 1)), d = Math.min(L * 0.34, hK * 0.3), ci = specsCitation(c, { taille: 15 }), tete = c.detouree ? 1.2 : 1;
      return [...entete(c), F(c.bande(34, yb - 34, aplat(c, 160, { nom: 'Bandeau', cyan: false }))),
        ...c.pile('titre', 9, 37, L, yb - 40, 'milieu', [c.r.titre({ taille: 22, majuscules: true, align: c.al, grandir: 1.25 })]),
        c.f(9, yK, L, hK, { fond: pale(S), arrondi: 7, nom: 'Carte du témoignage' }),
        ICO({ x: c.X(16), y: c.Y(yK + 6), l: c.m(13), h: c.m(13), icone: 'Bulle texte', couleur: S.A, nom: 'Pictogramme' }),
        ...c.pile('citation', 34, yK + 7, L - 32, hK - 18 - d * tete, 'milieu', [ci.texte]),
        ...rondN(c, 0, c.mx(W - 16 - d, d), yK + hK - 6 - d, d, S.A),
        ...c.pile('auteur', c.mx(16, L - 20 - d), yK + hK - 6 - d * 0.75, L - 20 - d, d * 0.75, 'bas', [c.r.filet(), ci.auteur]),
        ...(suite ? c.pile('bas', 9, yK + hK + 6, L, yF - 11 - yK - hK, 'haut', [c.r.pill({ couleur: surAccent(S, false) }), c.r.texte()]) : []),
        ...pied(c, yF, { texte: S.E })];
    },

    /* Fiche : texte à gauche, encadré coloré « En bref » avec les chiffres clés à droite */
    fiche(c) {
      const S = c.S, W = c.W, L = c.L, yF = c.yF, LS = Math.round(L * 0.37), lt = L - LS - 7, xs = c.mx(W - 9 - LS, LS), xt = c.mx(9, lt), yC = Math.round(38 + (yF - 38) * 0.27), hS = yF - 10 - yC;
      return [...entete(c),
        ...c.pile('titre', 9, 38, L, yC - 42, 'bas', [c.r.titre({ taille: 30, couleur: S.E }), c.r.sous(), c.r.filet()]),
        ...c.pile('texte', xt, yC + 4, lt, hS, 'haut', [c.r.accroche({ taille: 15 }), c.r.texte({ grandir: 1.3 }), c.r.date({ ecart: 5 })]),
        c.f(xs, yC + 4, LS, hS, aplat(c, 180, { arrondi: 6, nom: 'Encadré', cyan: false })),
        ...c.pile('bref', xs + 5, yC + 9, LS - 10, 12, 'milieu', [{ graisse: 800, taille: 13, couleur: S.T, majuscules: true, align: 'center', html: 'En bref', nom: 'Titre de l’encadré', auto: true, h0: 7 }]),
        ...grilleChiffres(c, xs + 4, yC + 25, LS - 8, hS - 25, { cols: 1, max: 3, fond: 'blanc', hMax: 44, taille: 26 }),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Diagonale : aplat à bord bas en biais doublé d'un liseré, titre dessus ; la photo monte dans l'angle laissé blanc */
    diagonale(c) {
      const S = c.S, L = c.L, yF = c.yF, yb = Math.round(34 + (yF - 34) * (c.haut ? 0.46 : 0.58)), hA = yb - 34, pe = c.haut ? 18 : 26, bas = hA * (1 - pe / 100);
      return [...entete(c),
        F(c.bande(34, hA + 2.6, { forme: 'biais-bas', pente: pe, miroir: c.inv, fond: S.A, nom: 'Liseré en biais' })),
        F(c.bande(34, hA, aplat(c, 180, { forme: 'biais-bas', pente: pe, miroir: c.inv, nom: 'Aplat en biais', cyan: false }))),
        ...c.pile('titre', 9, 39, L, bas - 11, 'milieu', [c.r.accroche({ taille: 15, couleur: S.M, align: c.al }), c.r.titre({ taille: 35, majuscules: true, align: c.al, ecart: 2.5 }), c.r.pill({ alignPile: c.al })]),
        ...corps(c, 9, yb + 6, yF - 4, L, { bord: S.A, monte: c.haut ? 0 : hA * pe / 100 - 8, items: [c.r.texte(), c.r.date()] }),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Cercles : photo dans un grand disque coloré, anneau d'accent et pastilles ; titre à côté, texte dessous */
    cercles(c) {
      const S = c.S, W = c.W, L = c.L, yF = c.yF, D = Math.min(L * 0.56, (yF - 44) * (c.haut ? 0.34 : 0.44)), tete = c.detouree ? D * 0.14 : 0, yD = 42 + tete, xD = c.mx(W - 9 - D, D), lt = L - D - 8, e = [...entete(c)];
      e.push(c.f(c.mx(W - 9 - D * 1.03, D * 1.1), yD - D * 0.03, D * 1.1, D * 1.1, { forme: 'ellipse', fond: null, bordure: S.A, epaisseur: 0.9, nom: 'Anneau' }));
      if (c.detouree) e.push(c.f(xD, yD, D, D, aplat(c, 160, { forme: 'ellipse', nom: 'Disque', cyan: false })),
        photoEl(c, { x: c.X(xD + 1), y: c.Y(yD - tete), l: c.m(D - 2), h: c.m(D + tete - 1), masque: 'cuvette', ajustement: 'contenir' }));
      else e.push(photoEl(c, { x: c.X(xD), y: c.Y(yD), l: c.m(D), h: c.m(D), masque: 'rond', ajustement: 'remplir' }));
      e.push(c.f(c.mx(W - 9 - D * 1.06, D * 0.22), yD + D * 0.74, D * 0.22, D * 0.22, { forme: 'ellipse', fond: S.A, nom: 'Pastille' }),
        c.f(c.mx(W - 9 - D * 1.12, D * 0.1), yD + D * 0.1, D * 0.1, D * 0.1, { forme: 'ellipse', fond: pale(S) === 'blanc' ? S.P : S.P, nom: 'Petite pastille' }),
        ...c.pile('cote', c.mx(9, lt), 42, lt, D + tete - 2, 'milieu', [c.r.accroche({ taille: 19, align: c.al }), c.r.filet({ alignPile: c.al }), c.r.sous({ graisse: 700, taille: 14, couleur: S.E, align: c.al })]),
        ...c.pile('bas', 9, yD + D + 8, L, yF - 4 - (yD + D + 8), 'haut', [c.r.titre({ taille: 31, couleur: S.E }), c.r.texte(), c.r.date()]),
        ...pied(c, yF, { carte: pale(S), texte: S.E }));
      return e;
    },

    /* Cadre : contenu dans un cadre au trait sur un fond décalé, sous-titre en étiquette à cheval sur le cadre */
    cadre(c) {
      const S = c.S, L = c.L, yF = c.yF, y0 = 45, hC = yF - 8 - y0, yM = Math.round(y0 + hC * (c.haut ? 0.36 : 0.42));
      return [...entete(c),
        c.f(12, y0 + 3, L, hC, { fond: pale(S), arrondi: 6, nom: 'Fond décalé' }),
        c.f(9, y0, L, hC, { fond: 'blanc', bordure: S.P, epaisseur: 1.1, arrondi: 6, nom: 'Cadre' }),
        ...c.pile('etiquette', 16, y0 - 4.5, L - 14, 9, 'milieu', [c.r.pill({ taille: 12, alignPile: c.al, ecart: 0 })]),
        ...c.pile('titre', 16, y0 + 9, L - 14, yM - y0 - 11, 'milieu', [c.r.titre({ taille: 31, couleur: S.E, align: c.al }), c.r.filet({ alignPile: c.al }), c.r.accroche({ taille: 15, align: c.al })]),
        ...corps(c, 16, yM + 2, y0 + hC - 6, L - 14, { bord: S.A, items: [c.r.texte(), c.r.date()] }),
        ...pied(c, yF, { carte: pale(S), texte: S.E })];
    },

    /* Pastille : grande photo, pastille en éclat (date ou sous-titre) à cheval sur le bas de la photo, titre dessous */
    pastille(c) {
      const S = c.S, W = c.W, L = c.L, yF = c.yF, yb = Math.round(34 + (yF - 34) * (c.haut ? 0.42 : 0.45)), dB = Math.min(L * 0.36, 50), parDate = !!texteNu(c.p.date).trim(), mot = parDate ? c.p.date : c.p.sousTitre, e = [...entete(c)];
      const avec = !!texteNu(mot).trim(), lt = avec ? L - dB - 5 : L, hT = Math.round((yF - yb - 12) * 0.38), xB = c.mx(W - 9 - dB, dB), yB = yb - dB * 0.6;
      if (c.detouree) { const lp = Math.min(W * 0.8, (yb - 37) * 0.95);
        e.push(F(c.bande(34, yb - 34, aplat(c, 160, { nom: 'Aplat', cyan: false }))), photoEl(c, { x: c.X(c.mx((W - lp) / 2 - W * 0.07, lp)), y: c.Y(37), l: c.m(lp), h: c.m(yb - 37), ajustement: 'contenir' })); }
      else e.push(photoEl(c, Object.assign(c.bande(34, yb - 34, {}), { ajustement: 'remplir' })));
      if (avec) e.push(c.f(xB - dB * 0.03, yB - dB * 0.03, dB * 1.06, dB * 1.06, { forme: 'eclat', fond: 'blanc', nom: 'Contour de la pastille' }), c.f(xB, yB, dB, dB, { forme: 'eclat', fond: S.A, nom: 'Pastille' }),
        c.t(xB + dB * 0.17, yB + dB * 0.2, dB * 0.66, dB * 0.6, { graisse: 800, taille: 12.5, interligne: 1.06, couleur: surAccent(S, false), align: 'center', valign: 'middle', html: mot, champ: parDate ? 'date' : 'sousTitre', nom: parDate ? 'Date' : 'Sous-titre', auto: true, equilibre: true }));
      e.push(...c.pile('titre', c.mx(9, lt), yb + 6, lt, hT, 'haut', [c.r.titre({ taille: 30, couleur: S.E, align: c.al }), c.r.filet({ alignPile: c.al })]),
        ...c.pile('bas', 9, yb + 6 + hT + 4, L, yF - 4 - (yb + 10 + hT), 'haut', [parDate || !avec ? c.r.sous({ graisse: 700, taille: 14, couleur: S.E }) : null, c.r.texte()]),
        ...pied(c, yF, { carte: pale(S), texte: S.E }));
      return e;
    },

    /* Duo : deux photos dans deux arches décalées, titre au-dessus, texte dessous */
    duo(c) {
      const S = c.S, L = c.L, yF = c.yF, g = 5, la = (L - g) / 2, hT = Math.round((yF - 40) * (c.haut ? 0.2 : 0.23)), yA = 40 + hT + 5, ha = Math.round((yF - yA) * (c.haut ? 0.48 : 0.47)), e = [...entete(c)];
      e.push(...c.pile('titre', 9, 40, L, hT, 'bas', [c.r.accroche({ taille: 15 }), c.r.titre({ taille: 30, couleur: S.E, ecart: 2 })]));
      for (const i of [0, 1]) {
        const x = 9 + (c.inv ? 1 - i : i) * (la + g), y = yA + (i ? ha * 0.1 : 0), h = ha * 0.9;
        if (detN(c, i)) e.push(c.f(x, y, la, h, i ? { forme: 'arche', fond: S.A, nom: 'Arche 2' } : aplat(c, 180, { forme: 'arche', nom: 'Arche 1', cyan: false })),
          photoN(c, i, { x: c.X(x + 1.5), y: c.Y(y + h * 0.1), l: c.m(la - 3), h: c.m(h * 0.9), ajustement: 'contenir' }));
        else e.push(photoN(c, i, { x: c.X(x), y: c.Y(y), l: c.m(la), h: c.m(h), masque: 'arche', ajustement: 'remplir' }));
      }
      e.push(...c.pile('bas', 9, yA + ha + 7, L, yF - 4 - (yA + ha + 7), 'haut', [c.r.pill(), c.r.texte(), c.r.date()]),
        ...pied(c, yF, { carte: pale(S), texte: S.E }));
      return e;
    },


    /* ----- Formats paysage ----- */
    /* Panneau coloré portant le titre, photo en médaillon sur blanc */
    'p-bloc'(c) {
      const S = c.S, W = c.W, H = c.H, xs = Math.round(W * 0.57), xa = c.inv ? W - xs : 0, xt = xa + 9, lt = xs - 18, tete = c.detouree ? 1.2 : 1;
      const xp = c.inv ? 9 : xs + 7, lp = W - xs - 16, d = Math.min(lp, (H - 40 - c.bas) / tete);
      return [F(c.zone(xa, 34, xs, H - 34, aplat(c, 180, { nom: 'Panneau', cyan: false }))), ...entete(c),
        ...c.pile('t', xt, 40, lt, H - 46 - c.bas - c.hcP(lt), 'milieu', [c.r.date(), c.r.titre({ taille: 28, majuscules: true }), c.r.pill(), c.r.texte({ couleur: S.T, accent: S.M })]),
        ...medaillon(c, xp + (lp - d) / 2, H - c.bas - d, d, S.A),
        ...piedP(c, { texte: S.T, x: xt, l: lt - 22, qx: xt + lt - 18 })];
    },
    /* Fond blanc, titre en couleur, vague en pied */
    'p-clair'(c) {
      const S = c.S, W = c.W, H = c.H, L = c.L, lt = Math.round(L * 0.6), lp = L - lt - 8, tete = c.detouree ? 1.2 : 1, d = Math.min(lp, (H - 52) / tete), lc = c.qr ? lt - 20 : lt, hT = c.hCo(lc, 7.4, 1.25), hv = c.pied === 'bande' ? 9 : Math.max(26, hT + 14);
      return [...entete(c),
        F(c.bande(H - hv - 1.4, hv + 1.4, { forme: 'vague-pied', amplitude: c.m(6), fond: S.A, nom: 'Liseré de la vague' })),
        F(c.bande(H - hv, hv, aplat(c, 180, { forme: 'vague-pied', amplitude: c.m(6), nom: 'Vague', cyan: 'miroir' }))),
        ...c.pile('t', c.mx(9, lt), 37, lt, H - 42 - hv, 'milieu', [c.r.accroche({ taille: 15 }), c.r.titre({ taille: 28, couleur: S.E, ecart: 3 }), c.r.filet(), c.r.sous(), c.r.texte()]),
        ...medaillon(c, c.mx(W - 9 - lp + (lp - d) / 2, d), H - 11 - d, d, S.A),
        ...(hT ? [c.t(c.mx(c.qr ? 29 : 9, lc), H - 8 - hT, lc, hT, { graisse: 500, taille: 7.4, interligne: 1.25, couleur: S.T, valign: 'bottom', align: c.al, html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true })] : []),
        ...(c.qr ? [QR({ x: c.X(c.mx(9, 17)), y: c.Y(H - 8 - 17), l: c.m(17), h: c.m(17), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : [])];
    },
    /* Moitié texte sur blanc, moitié photo sur toute la hauteur */
    'p-photo'(c) {
      const S = c.S, W = c.W, H = c.H, xs = Math.round(W * 0.52), lpn = W - xs, xp = c.inv ? 0 : xs, xt = c.inv ? lpn + 9 : 9, lt = xs - 18, e = [];
      if (c.detouree) e.push(F(c.zone(xp, 34, lpn, H - 34, aplat(c, 160, { nom: 'Panneau', cyan: false }))),
        photoEl(c, { x: c.X(xp + 5), y: c.Y(38), l: c.m(lpn - 10), h: c.m(H - 38), ajustement: 'contenir' }));
      else e.push(photoEl(c, Object.assign(c.zone(xp, 34, lpn, H - 34, {}), { ajustement: 'remplir' })));
      e.push(...entete(c),
        ...c.pile('t', xt, 39, lt, H - 45 - c.bas - c.hcP(lt), 'milieu', [c.r.date(), c.r.titre({ taille: 27, couleur: S.E }), c.r.filet(), c.r.sous(), c.r.texte()]),
        ...piedP(c, { texte: S.E, x: xt, l: lt - 22, qx: xt + lt - 18 }));
      return e;
    },
    /* Aplat coloré, contenu dans une carte blanche arrondie */
    'p-carte'(c) {
      const S = c.S, W = c.W, H = c.H, L = c.L, lk = Math.round(L * 0.6), xk = c.mx(9, lk), hK = H - 48 - c.bas - c.hcP(lk), lp = L - lk - 6, xp = c.mx(W - 9 - lp, lp), e = [], sb = c.pied === 'bande' ? 2 : 0;   // sb : carte resserrée quand la place manque
      e.push(F(c.bande(34, H - 34, aplat(c, 160, { nom: 'Aplat' }))), ...texture(c), ...entete(c), c.f(xk, 40 - sb, lk, hK + sb, { fond: 'blanc', arrondi: 6, nom: 'Carte' }),
        ...c.pile('t', xk + 7, 44 - sb * 1.5, lk - 14, hK - 8 + sb * 2.5, 'milieu', [c.r.titre({ taille: 26, couleur: S.E }), c.r.filet(), c.r.sous(), c.r.texte({ taille: 9.5 })]));
      if (c.detouree) e.push(photoEl(c, { x: c.X(xp), y: c.Y(38), l: c.m(lp), h: c.m(H - 38), ajustement: 'contenir' }));
      else e.push(photoEl(c, { x: c.X(xp), y: c.Y(40), l: c.m(lp), h: c.m(H - 40 - c.bas), masque: 'arrondi', arrondi: c.m(6), ajustement: 'remplir' }));
      e.push(...piedP(c, { texte: S.T, x: xk, l: lk - 22, qx: xk + lk - 18 }));
      return e;
    },

    /* Panneau coloré portant le titre, chiffres clés en cartes sur blanc */
    'p-chiffres'(c) {
      const S = c.S, W = c.W, H = c.H, xs = Math.round(W * 0.45), xa = c.inv ? W - xs : 0, xt = xa + 9, lt = xs - 18, xg = c.inv ? 9 : xs + 8, lg = W - xs - 17;
      // panneau étroit : le QR code passe sur la partie blanche, les coordonnées prennent toute la largeur du panneau
      const etroit = c.qr && lt < 95, res = etroit ? c.hCo(lt, 7.6, 1.3) : c.hcP(lt), hz = H - 40 - c.bas - (etroit ? 21 : 0), n = Math.min(4, liste(c.p, 'chiffres', 4).length), long = texteNu(c.p.titre).length > 45;
      return [F(c.zone(xa, 34, xs, H - 34, aplat(c, 180, { nom: 'Panneau', cyan: false }))), ...entete(c),
        ...c.pile('t', xt, 40, lt, H - 46 - c.bas - res, 'milieu', [c.r.date(), c.r.titre({ taille: 26, majuscules: !long }), c.r.pill(), long ? null : c.r.texte({ couleur: S.T, accent: S.M })]),
        ...grilleChiffres(c, xg, 40, lg, hz, { max: 4, cols: n <= 2 ? (hz < 60 ? n : 1) : hz < 48 ? n : 2, alterne: true, ancre: 'milieu', hMax: 46, taille: 30 }),
        ...(etroit ? [QR({ x: c.X(xg + lg - 18), y: c.Y(H - c.bas - 18), l: c.m(18), h: c.m(18), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : []),
        ...piedP(etroit ? Object.assign(Object.create(c), { qr: false }) : c, { texte: S.T, x: xt, l: lt - 22, qx: xt + lt - 18 })];
    },
    /* La date en grand sur un panneau coloré, titre, lieu et informations sur blanc */
    'p-date'(c) {
      const S = c.S, W = c.W, H = c.H, xs = Math.round(W * 0.36), xa = c.inv ? W - xs : 0, xt = c.inv ? 9 : xs + 9, lt = W - xs - 18;
      return [F(c.zone(xa, 34, xs, H - 34, aplat(c, 180, { nom: 'Panneau', cyan: false }))), ...entete(c),
        ...pileDate(c, 'date', xa + 8, 38, xs - 16, H - 38 - c.bas, 'milieu', { taille: Math.min(78, (H - 38 - c.bas) * 0.9), align: 'center', grandir: 1.15 }),
        ...c.pile('t', xt, 39, lt, H - 45 - c.bas - c.hcP(lt), 'milieu', [c.r.titre({ taille: 27, couleur: S.E }), c.r.filet(), c.r.sous(), lieu(c), c.r.texte()]),
        ...piedP(c, { texte: S.E, x: xt, l: lt - 22, qx: xt + lt - 18 })];
    },
    /* Texte sur blanc, trois photos en mosaïque */
    /* Sans photo : question sur un panneau coloré à gauche, réponse sur blanc à droite */
    'p-question'(c) {
      const S = c.S, W = c.W, H = c.H, lp = Math.round(W * 0.5), xt = c.mx(lp + 8, W - lp - 17), lt = W - lp - 17;
      return [F(c.zone(c.mx(0, lp), 34, lp, H - 34, aplat(c, 160, { nom: 'Panneau', cyan: false }))), ...entete(c),
        c.t(c.mx(lp - 9 - lp * 0.55, lp * 0.55), 34, lp * 0.55, H - 44, { graisse: 800, taille: 200, interligne: 0.9, couleur: S.T, opacite: 0.13, align: 'right', html: '?', nom: 'Point d’interrogation', verrou: true }),
        ...c.pile('q', c.mx(9, lp - 18), 40, lp - 18, H - 46 - c.bas, 'milieu', [c.r.pill(), c.r.titre({ taille: 28, ecart: 4 })]),
        ...c.pile('r', xt, 40, lt, H - 46 - c.bas - c.hcP(lt), 'milieu', [c.r.accroche({ taille: 15 }), c.r.texte({ taille: 11, couleur: S.E, grandir: 1.5 })]),
        ...piedP(c, { x: xt, l: lt - 22, qx: c.mx(W - 9 - 18, 18), texte: S.E })];
    },
    'p-mosaique'(c) {
      const S = c.S, W = c.W, H = c.H, xs = Math.round(W * (c.compact ? 0.6 : 0.5)), lpn = W - xs - 9, xp = c.inv ? 9 : xs, xt = c.inv ? lpn + 18 : 9, lt = xs - 18;
      return [...entete(c), ...mosaique(c, xp, 38, lpn, H - 38 - c.bas, 3, false),
        ...c.pile('t', xt, 39, lt, H - 45 - c.bas - c.hcP(lt), 'milieu', [c.r.date(), c.r.titre({ taille: 27, couleur: S.E }), c.r.filet(), c.r.sous(), c.r.texte()]),
        ...piedP(c, { texte: S.E, x: xt, l: lt - 22, qx: xt + lt - 18 })];
    },
    /* Témoignage : citation sur blanc, photo et nom de la personne sur un panneau coloré */
    'p-temoignage'(c) {
      const S = c.S, W = c.W, H = c.H, xs = Math.round(W * 0.62), lpn = W - xs, xp = c.inv ? 0 : xs, xt = c.inv ? lpn + 9 : 9, lt = xs - 18, tete = c.detouree ? 1.2 : 1;
      const ci = specsCitation(c, { taille: 15, couleur: S.E }), ca = specsCitation(c, { couleur: S.T }), hA = c.compact ? 15 : 19, d = Math.min(lpn - 20, (H - 40 - c.bas - hA - 3) / tete), yA = H - c.bas - hA;
      return [F(c.zone(xp, 34, lpn, H - 34, aplat(c, 180, { nom: 'Panneau', cyan: false }))), ...entete(c),
        ICO({ x: c.X(xt), y: c.Y(39), l: c.m(11), h: c.m(11), icone: 'Bulle texte', couleur: S.A, nom: 'Pictogramme' }),
        ...c.pile('t', xt, 53, lt, H - 58 - c.bas - c.hcP(lt), 'milieu', [c.r.titre({ taille: 14, couleur: S.E, grandir: 1.15, majuscules: true }), Object.assign(ci.texte, { ecart: 3 })]),
        ...rondN(c, 0, xp + (lpn - d) / 2, yA - 3 - d, d, S.A),
        ...c.pile('auteur', xp + 8, yA, lpn - 16, hA, 'milieu', [Object.assign(ca.auteur, { align: 'center', ecart: 0 })]),
        ...piedP(c, { texte: S.E, x: xt, l: lt - 22, qx: xt + lt - 18 })];
    },
    /* Panneau coloré portant le titre et la date, déroulé heure par heure sur blanc */
    'p-programme'(c) {
      const S = c.S, W = c.W, H = c.H, xs = Math.round(W * 0.43), xa = c.inv ? W - xs : 0, xt = xa + 9, lt = xs - 18, xg = c.inv ? 9 : xs + 6, lg = W - xs - 15;
      const etroit = c.qr && lt < 95, res = etroit ? c.hCo(lt, 7.6, 1.3) : c.hcP(lt), hz = H - 39 - c.bas - (etroit ? 21 : 0), long = texteNu(c.p.titre).length > 45;
      return [F(c.zone(xa, 34, xs, H - 34, aplat(c, 180, { nom: 'Panneau', cyan: false }))), ...entete(c),
        ...c.pile('t', xt, 40, lt, H - 46 - c.bas - res, 'milieu', [c.r.date(), c.r.titre({ taille: 26, majuscules: !long }), c.r.pill(), lieu(c, { couleur: S.T, couleurPuce: S.M })]),
        ...frise(c, xg, 39, lg, hz, { max: Math.max(2, Math.min(7, Math.floor(hz / 10.5))), ancre: 'milieu', hMax: 19 }),
        ...(etroit ? [QR({ x: c.X(xg + lg - 18), y: c.Y(H - c.bas - 18), l: c.m(18), h: c.m(18), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : []),
        ...piedP(etroit ? Object.assign(Object.create(c), { qr: false }) : c, { texte: S.T, x: xt, l: lt - 22, qx: xt + lt - 18 })];
    },

    /* Diagonale (paysage) : panneau coloré coupé en biais portant le titre, photo en médaillon dans l'angle blanc */
    'p-diagonale'(c) {
      const S = c.S, W = c.W, H = c.H, xs = Math.round(W * 0.68), pe = 18, xa = c.inv ? W - xs : 0, etroit = xs * (1 - pe / 100), lt = Math.round(etroit) - 17, xt = c.inv ? W - 9 - lt : 9, tete = c.detouree ? 1.2 : 1;
      const d = Math.min((W - etroit - 15) * 0.82, (H - 42 - c.bas) / tete), xp = c.inv ? 9 : W - 9 - d;
      return [F(c.zone(c.inv ? xa - 2.4 : xa, 34, xs + 2.4, H - 34, { forme: 'biais-cote', pente: pe, miroir: c.inv, fond: S.A, nom: 'Liseré en biais' })),
        F(c.zone(xa, 34, xs, H - 34, aplat(c, 180, { forme: 'biais-cote', pente: pe, miroir: c.inv, nom: 'Panneau en biais', cyan: false }))), ...entete(c),
        ...c.pile('t', xt, 40, lt, H - 46 - c.bas - c.hcP(lt), 'milieu', [c.r.date(), c.r.titre({ taille: 27, majuscules: true }), c.r.pill(), c.r.texte({ couleur: S.T, accent: S.M })]),
        ...medaillon(c, xp, H - c.bas - d, d, S.A),
        ...piedP(c, { texte: S.T, x: xt, l: lt - 22, qx: xt + lt - 18 })];
    },
    /* Cercle (paysage) : texte sur blanc, grand disque coloré qui sort de la page, photo dedans */
    'p-cercle'(c) {
      const S = c.S, W = c.W, H = c.H, D = Math.min((H - 38) * 1.3, W * 0.46 / 0.7), vis = D * 0.7, yD = Math.max(38, H - D * 0.77), xD = c.mx(W - vis, D), lt = Math.round(W - vis - 22), xt = c.inv ? W - 9 - lt : 9, e = [];
      e.push(c.f(c.mx(W - vis - D * 0.045, D), yD + D * 0.03, D, D, { forme: 'ellipse', fond: null, bordure: S.A, epaisseur: 0.9, nom: 'Anneau' }),
        c.f(xD, yD, D, D, aplat(c, 160, { forme: 'ellipse', nom: 'Disque', cyan: false })));
      if (c.detouree) { const lp = vis * 0.84; e.push(photoEl(c, { x: c.X(c.inv ? 5 : W - 5 - lp), y: c.Y(yD + 3), l: c.m(lp), h: c.m(H - yD - 3), ajustement: 'contenir' })); }
      else { const dp = Math.min(vis * 0.8, H - yD - 8 - c.bas); e.push(photoEl(c, { x: c.X(c.inv ? 9 : W - 9 - dp), y: c.Y(H - c.bas - dp), l: c.m(dp), h: c.m(dp), masque: 'rond', ajustement: 'remplir', bordure: 'blanc', epaisseur: c.m(1.2) })); }
      e.push(...entete(c),
        ...c.pile('t', xt, 39, lt, H - 45 - c.bas - c.hcP(lt), 'milieu', [c.r.date(), c.r.titre({ taille: 27, couleur: S.E }), c.r.filet(), c.r.sous(), c.r.texte()]),
        ...piedP(c, { texte: S.E, x: xt, l: lt - 22, qx: xt + lt - 18 }));
      return e;
    },


    /* ----- Bannières ----- */
    /* Logos sur blanc à gauche, titre sur aplat coloré, photo à droite */
    'b-aplat'(c) {
      const S = c.S, W = c.W, H = c.H, lo = logosBanniere(c), xw = lo.xw, lp = Math.min(70, H * 0.86), e = [];
      e.push(F(c.zone(xw, 0, W - xw, H, aplat(c, 90, { nom: 'Aplat', cyan: 'fixe' }))),
        ...lo);
      if (c.detouree) e.push(photoEl(c, { x: c.X(W - 6 - lp), y: c.Y(5), l: c.m(lp), h: c.m(H - 5), ajustement: 'contenir' }));
      else e.push(photoEl(c, Object.assign(c.zone(W - lp - 4, 0, lp + 4, H, {}), { ajustement: 'remplir' })));
      e.push(...c.pile('t', xw + 10, 9, W - xw - lp - 22, H - 18, 'milieu', [c.r.date({ taille: 10 }), c.r.titre({ taille: 22, majuscules: true, grandir: 1.35 }), c.r.pill({ taille: 10.5 }), c.r.accroche({ taille: 13, couleur: S.M })]));
      return e;
    },
    /* Fond blanc, titre en couleur, photo sur un panneau coloré */
    'b-clair'(c) {
      const S = c.S, W = c.W, H = c.H, lo = logosBanniere(c), xw = lo.xw, lp = Math.min(70, H * 0.86), e = [];
      e.push(...lo, c.f(xw - 4, 11, 1.4, H - 22, { fond: S.A, nom: 'Filet d’accent' }));
      if (c.detouree) e.push(F(c.zone(W - lp - 8, 0, lp + 8, H, aplat(c, 160, { nom: 'Panneau', cyan: false }))), photoEl(c, { x: c.X(W - 6 - lp), y: c.Y(5), l: c.m(lp), h: c.m(H - 5), ajustement: 'contenir' }));
      else e.push(photoEl(c, Object.assign(c.zone(W - lp - 8, 0, lp + 8, H, {}), { ajustement: 'remplir' })));
      e.push(...c.pile('t', xw + 6, 9, W - xw - lp - 22, H - 18, 'milieu', [c.r.date({ taille: 10 }), c.r.titre({ taille: 22, couleur: S.E, grandir: 1.35 }), c.r.sous({ taille: 11 }), c.r.accroche({ taille: 13 })]));
      return e;
    },
    /* Diagonale (bannière) : aplat coupé en biais du côté des logos, liseré d'accent, photo à droite */
    'b-diagonale'(c) {
      const S = c.S, W = c.W, H = c.H, lo = logosBanniere(c), x0 = lo.xw - 3, pe = 13, lp = Math.min(70, H * 0.86), xt = x0 + (W - x0) * pe / 100 + 8, e = [];
      e.push(F(c.zone(x0 - 2.2, 0, W - x0 + 2.2, H, { forme: 'biais-cote', pente: pe, miroir: true, fond: S.A, nom: 'Liseré en biais' })),
        F(c.zone(x0, 0, W - x0, H, aplat(c, 90, { forme: 'biais-cote', pente: pe, miroir: true, nom: 'Aplat en biais', cyan: 'fixe' }))), ...lo);
      if (c.detouree) e.push(photoEl(c, { x: c.X(W - 6 - lp), y: c.Y(5), l: c.m(lp), h: c.m(H - 5), ajustement: 'contenir' }));
      else e.push(photoEl(c, Object.assign(c.zone(W - lp - 4, 0, lp + 4, H, {}), { ajustement: 'remplir', masque: 'biais', nom: 'Photo' })));
      e.push(...c.pile('t', xt, 9, W - xt - lp - 12, H - 18, 'milieu', [c.r.date({ taille: 10 }), c.r.titre({ taille: 22, majuscules: true, grandir: 1.35 }), c.r.pill({ taille: 10.5 }), c.r.accroche({ taille: 13, couleur: S.T })]));
      return e;
    },
    /* Cercle (bannière) : fond blanc, titre en couleur, photo dans un grand disque coloré qui sort par la droite */
    'b-cercle'(c) {
      const S = c.S, W = c.W, H = c.H, lo = logosBanniere(c), xw = lo.xw, D = H * 1.5, vis = D * 0.7, lp = Math.min(vis * 0.84, H * 0.86), e = [];
      e.push(...lo, c.f(xw - 4, 11, 1.4, H - 22, { fond: S.A, nom: 'Filet d’accent' }),
        c.f(W - vis - D * 0.045, (H - D) / 2 + D * 0.02, D, D, { forme: 'ellipse', fond: null, bordure: S.A, epaisseur: 0.9, nom: 'Anneau' }),
        c.f(W - vis, (H - D) / 2, D, D, aplat(c, 160, { forme: 'ellipse', nom: 'Disque', cyan: false })));
      if (c.detouree) e.push(photoEl(c, { x: c.X(W - 6 - lp), y: c.Y(5), l: c.m(lp), h: c.m(H - 5), ajustement: 'contenir' }));
      else { const dp = H - 14; e.push(photoEl(c, { x: c.X(W - 9 - dp), y: c.Y(7), l: c.m(dp), h: c.m(dp), masque: 'rond', ajustement: 'remplir', bordure: 'blanc', epaisseur: c.m(1.1) })); }
      e.push(...c.pile('t', xw + 6, 9, W - xw - vis - 14, H - 18, 'milieu', [c.r.date({ taille: 10 }), c.r.titre({ taille: 22, couleur: S.E, grandir: 1.35 }), c.r.sous({ taille: 11 }), c.r.accroche({ taille: 13 })]));
      return e;
    },
    /* Logos sur blanc à gauche, date en carte de calendrier et titre sur aplat coloré */
    'b-date'(c) {
      const S = c.S, W = c.W, H = c.H, lo = logosBanniere(c), xw = lo.xw, hc = H - 18, lc = Math.min(44, hc * 0.8), xt = xw + 10 + lc + 9;
      return [F(c.zone(xw, 0, W - xw, H, aplat(c, 90, { nom: 'Aplat', cyan: 'fixe' }))), ...lo,
        ...carteDate(c, xw + 10, 9, lc, hc),
        ...c.pile('t', xt, 9, W - xt - 10, H - 18, 'milieu', [c.r.titre({ taille: 22, majuscules: true, grandir: 1.35 }), c.r.pill({ taille: 10.5 }), lieu(c, { taille: 10.5, couleur: S.T, couleurPuce: S.M, ecart: 3 }), c.r.accroche({ taille: 13, couleur: S.T })])];
    },
    /* Logos sur blanc à gauche, un grand chiffre et sa légende, titre sur aplat coloré */
    'b-chiffre'(c) {
      const S = c.S, W = c.W, H = c.H, lo = logosBanniere(c), xw = lo.xw, it = liste(c.p, 'chiffres', 1)[0], lc = Math.min(78, (W - xw) * 0.4), xt = xw + 10 + lc + 9;
      return [F(c.zone(xw, 0, W - xw, H, aplat(c, 90, { nom: 'Aplat', cyan: 'fixe' }))), ...lo,
        ...c.pile('chiffre', xw + 10, 8, lc, H - 16, 'milieu', [
          { graisse: 800, taille: 56, interligne: 0.95, couleur: S.T, align: 'center', html: nb(it.a), nom: 'Chiffre 1', auto: true, grandir: 1.25, liste: 'chiffres', rang: 0, part: 'n', exemple: it.ex, h0: 22 },
          { graisse: 700, taille: 11, interligne: 1.15, couleur: S.M, align: 'center', equilibre: true, html: it.b, nom: 'Légende 1', auto: true, liste: 'chiffres', rang: 0, part: 'l', exemple: it.ex, ecart: 1.5, h0: 6 }]),
        c.f(xt - 5, 13, 0.7, H - 26, { fond: S.M, nom: 'Filet' }),
        ...c.pile('t', xt, 9, W - xt - 10, H - 18, 'milieu', [c.r.date({ taille: 10 }), c.r.titre({ taille: 21, majuscules: true, grandir: 1.3 }), c.r.pill({ taille: 10.5 }), c.r.accroche({ taille: 13, couleur: S.T })])];
    }
  };

  /* ================= Pages complémentaires ================= */
  /* Verso des flyers : rubriques en pile (elles se décalent selon la longueur des textes), encadré de contact en pied */
  function verso(c) {
    const p = c.p, S = c.S, W = c.W, H = c.H, l = W - 16, lb = Math.max(20, 20.2 / c.k);
    // encadré de contact : à la hauteur de son contenu
    const lq = c.qr ? l - 42 : l - 10, hT = c.hTexte(lq, 8, 1.35), hK = hT || c.qr ? Math.max(hT + 17, c.qr ? 36 : 0) : 0, yK = H - 35 - hK;
    const hPile = (hK ? yK - 5 : H - 40) - 31, gr = surAccent(S, c.k >= 1 && hPile >= 110);   // pile serrée : textes plus petits, donc couleur la plus contrastée
    return { fond: 'blanc', piles: c.piles, elements: [
      F(c.zone(0, 0, W, 27, { forme: 'vague-bas', amplitude: c.m(8), fond: S.P, degrade: degrade(S.P, S.P2, 180), nom: 'Bandeau haut' })),
      ...c.pile('verso', 8, 31, l, hPile, 'haut', [
        { graisse: 700, taille: 14, couleur: gr, fond: S.A, arrondi: 6, marge: 3.2, align: 'center', html: 'Qui sommes-nous ?', nom: 'Rubrique 1', auto: true, ajuste: true },
        c.r.texte({ taille: 9.5, ecart: 4 }),
        { graisse: 700, taille: 14, couleur: S.T, fond: S.P, arrondi: 6, marge: 3.2, align: 'center', html: 'Les étapes', nom: 'Rubrique 2', auto: true, ajuste: true, ecart: 6 },
        { graisse: 500, taille: 10, interligne: 1.3, couleur: S.E, puces: 'Coche', couleurPuce: S.A, html: '<b>1.</b> Je prends contact avec un conseiller<br><b>2.</b> Nous construisons mon parcours<br><b>3.</b> J’obtiens ma certification', nom: 'Étapes', auto: true, exemple: true, ecart: 4.5 }]),
      ...(hK ? [c.f(8, yK, l, hK, { fond: pale(S), arrondi: 4, nom: 'Encadré contact' }),
        c.t(13, yK + 3, lq, 10, { police: 'roustel', taille: 18, couleur: S.E, html: 'Contactez-nous !', nom: 'Appel', auto: true })] : []),
      ...(hT ? [c.t(13, yK + 14, lq, hT + 1, { graisse: 500, taille: 8, interligne: 1.35, couleur: S.E, html: coordonnees(p), champ: 'contact', nom: 'Coordonnées', auto: true })] : []),
      ...(c.qr ? [QR({ x: c.X(W - 8 - 4 - 28), y: c.Y(yK + (hK - 28) / 2), l: c.m(28), h: c.m(28), texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : []),
      BLOC(c.X(8), c.Y(H - 7 - lb), c.m(lb)),
      LOGO({ x: c.X(W - 8 - 28), y: c.Y(H - 24), l: c.m(28) })
    ] };
  }
  /* Dos du dépliant (moitié gauche de l'extérieur) */
  function dos(p, S, c) {
    // encadré de contacts à la hauteur de son contenu : la suite se décale d'autant
    const hT = c.hTexte(85, 9, 1.45), hK = hT ? Math.max(24, hT + 8) : 0, dy = Math.max(0, hK - 44);
    return [
      F({ x: -5, y: -5, l: 153.5, h: 220, fond: S.P, degrade: degrade(S.P, S.P2, 200), nom: 'Fond du dos' }),
      F({ x: -5, y: 22, l: 24, h: 16, fond: S.A, nom: 'Départ cartouche' }),
      T({ x: 8, y: 22, l: 109, h: 16, graisse: 800, taille: 22, couleur: surAccent(S, true), fond: S.A, arrondi: 8, marge: 3, valign: 'middle', html: 'Une question ?', nom: 'Une question' }),
      T({ x: 8, y: 42, l: 128, h: 9, police: 'roustel', taille: 15, couleur: S.T, html: 'Contactez votre conseiller !', nom: 'Appel' }),
      ...(hK ? [F({ x: 8, y: 56, l: 92, h: hK, fond: 'blanc', arrondi: 4, nom: 'Encadré contacts' }),
        T({ x: 12, y: 59, l: 85, h: hK - 6, graisse: 600, taille: 9, interligne: 1.45, couleur: S.E, valign: 'middle', html: coordonnees(p), champ: 'contact', nom: 'Coordonnées', auto: true })] : []),
      ...(c.qr ? [QR({ x: 106, y: 58, l: 32, h: 32, texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }),
        T({ x: 102, y: 92, l: 40, h: 6, graisse: 600, taille: 7, couleur: S.T, align: 'center', html: 'Trouvez votre formation', nom: 'Légende QR' })] : []),
      T({ x: 8, y: 112 + dy, l: 128, h: 12, graisse: 700, taille: 13, couleur: S.T, accent: S.M, html: 'Rejoignez-nous sur <mark>LinkedIn</mark>', nom: 'Réseaux' }),
      ICO({ x: 8, y: 126 + dy, l: 12, h: 12, icone: 'LinkedIn', couleur: S.T }),
      T({ x: 24, y: 126 + dy, l: 110, h: 12, graisse: 500, taille: 10, couleur: S.T, valign: 'middle', html: p.site || '', champ: 'site', nom: 'Site', auto: true }),
      T({ x: 8, y: c.H - 14, l: 128, h: 6, graisse: 400, taille: 7, couleur: S.T, html: 'Ne pas jeter sur la voie publique', nom: 'Mention' })
    ];
  }
  /* Intérieur du dépliant (pages 2 et 3) */
  function interieur(p, S) {
    const X = 148.5, gr = surAccent(S, true);
    const cfa = p.dispositif === 'cfa';
    const chiffres = cfa ? [['+400', 'apprentis<br>en 2024'], ['93 %', 'de satisfaction<br>en 2024'], ['86,7 %', 'de réussite<br>en 2024']] : [['00', 'indicateur<br>à compléter'], ['00 %', 'indicateur<br>à compléter'], ['00 %', 'indicateur<br>à compléter']];
    const publics = cfa ? [['Jeunes de 16 à 29 ans', 'Se former en alternance et obtenir un diplôme du CAP au BTS.'], ['Entreprises', 'Recruter et former un salarié en apprentissage.'], ['Lycées', 'Proposer des parcours mixés et sécurisés.']] : [['Premier public', 'Ce que le dispositif lui apporte, en une phrase.'], ['Deuxième public', 'Ce que le dispositif lui apporte, en une phrase.'], ['Troisième public', 'Ce que le dispositif lui apporte, en une phrase.']];
    const secteurs = cfa ? 'Bâtiment · Industrie · Tertiaire · Hôtellerie · Restauration · Sanitaire et social · Logistique · Numérique' : 'Vos domaines, vos secteurs ou vos prestations, séparés par des points médians.';
    return { fond: S.P, fond2: S.P2, angle: 200, elements: [
      T({ x: 10, y: 10, l: 110, h: 13, graisse: 800, taille: 18, couleur: gr, fond: S.A, arrondi: 6.5, marge: 3, align: 'center', valign: 'middle', html: 'Qui sommes-nous ?', nom: 'Rubrique 1' }),
      T({ x: 10, y: 28, l: 128, h: 40, graisse: 400, taille: 10.5, interligne: 1.4, couleur: S.T, accent: S.M, html: p.texte, champ: 'texte', nom: 'Texte', auto: true }),
      T({ x: 10, y: 74, l: 128, h: 8, graisse: 700, taille: 11, couleur: S.T, html: 'Quelques chiffres :', nom: 'Chiffres titre' }),
      F({ x: 10, y: 84, l: 128, h: 32, fond: 'blanc', arrondi: 4, nom: 'Encadré chiffres' }),
      ...chiffres.flatMap(([n, l], i) => [
        T({ x: 12 + 42 * i, y: 86, l: 40, h: 16, graisse: 800, taille: 26, couleur: S.E, align: 'center', html: n, nom: 'Chiffre ' + (i + 1), exemple: !cfa }),
        T({ x: 12 + 42 * i, y: 103, l: 40, h: 11, graisse: 500, taille: 8, couleur: S.E, align: 'center', html: l, nom: 'Légende ' + (i + 1), exemple: !cfa })]),
      T({ x: 10, y: 126, l: 90, h: 12, graisse: 700, taille: 14, couleur: gr, fond: S.A, arrondi: 6, marge: 2, align: 'center', valign: 'middle', html: 'Tous les secteurs', nom: 'Cartouche' }),
      T({ x: 10, y: 143, l: 128, h: 40, graisse: 600, taille: 10, interligne: 1.5, couleur: S.T, html: secteurs, nom: 'Secteurs', exemple: !cfa }),
      T({ x: X + 10, y: 10, l: 128, h: 13, graisse: 800, taille: 18, couleur: S.T, align: 'center', valign: 'middle', html: 'Pour qui ?', nom: 'Rubrique 2' }),
      ...publics.flatMap(([a, b], i) => [
        ICO({ x: X + 10, y: 32 + 28 * i, l: 9, h: 9, icone: 'Flèche', couleur: S.A }),
        T({ x: X + 22, y: 31 + 28 * i, l: 116, h: 22, graisse: 400, taille: 10, interligne: 1.35, couleur: S.T, html: '<b>' + a + '</b><br>' + b, nom: 'Public ' + (i + 1), exemple: !cfa })]),
      F({ x: X + 10, y: 150, l: 128, h: 46, fond: 'blanc', arrondi: 4, nom: 'Encadré' }),
      T({ x: X + 15, y: 153, l: 82, h: 11, police: 'roustel', taille: 18, couleur: S.E, html: 'Pour plus de détails', nom: 'Appel' }),
      T({ x: X + 15, y: 166, l: avecQr(p) ? 82 : 118, h: 26, graisse: 500, taille: 9, interligne: 1.35, couleur: S.E, html: (avecQr(p) ? 'Flashez le QR code ou consultez' : 'Consultez') + '<br><b>' + (p.site || '') + '</b>', nom: 'Renvoi' }),
      ...(avecQr(p) ? [QR({ x: X + 104, y: 155, l: 30, h: 30, texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : [])
    ] };
  }

  /* ================= Livret : couverture, pages intérieures au choix, dos =================
     Pages simples, dans l'ordre de lecture (l'imprimeur fait l'imposition). 4, 8, 12 ou 16 pages : un livret piqué
     compte toujours un multiple de 4 pages. Chaque page intérieure suit un modèle ; ses textes d'exemple se
     remplacent sur le visuel et sont conservés quand on change de couleurs ou de couverture. */
  const PAGES_LIVRET = { edito: 'Édito', texte: 'Texte sur deux colonnes', 'texte-photo': 'Texte et photo', chiffres: 'Chiffres clés', programme: 'Programme',
    photos: 'Photos', temoignage: 'Témoignage', points: 'Points clés', ouverture: 'Ouverture de partie' };
  const PLANS_LIVRET = {
    4: ['texte-photo', 'chiffres'],
    8: ['edito', 'texte', 'chiffres', 'points', 'photos', 'temoignage'],
    12: ['edito', 'ouverture', 'texte', 'texte-photo', 'chiffres', 'points', 'ouverture', 'programme', 'photos', 'temoignage'],
    16: ['edito', 'ouverture', 'texte', 'texte-photo', 'chiffres', 'points', 'ouverture', 'texte', 'programme', 'photos', 'ouverture', 'texte-photo', 'temoignage', 'texte']
  };
  const pagesLivret = (p) => ([4, 8, 12, 16].includes(+p.livretPages) ? +p.livretPages : 8);
  function planLivret(p) {
    const base = PLANS_LIVRET[pagesLivret(p)], pl = Array.isArray(p.livretPlan) ? p.livretPlan : [];
    return base.map((t, i) => (PAGES_LIVRET[pl[i]] ? pl[i] : t));
  }
  const FAUX = 'Présentez ici votre dispositif, votre action ou votre projet. Écrivez des phrases courtes, une idée par paragraphe, et commencez par l’information la plus utile au lecteur.';
  const FAUX_LONG = FAUX + '<br><br>Ce texte d’exemple montre la place disponible sur la page : il est à remplacer par le vôtre. Si votre texte est plus court, il sera composé un peu plus gros ; s’il est plus long, il sera réduit, sans jamais descendre sous sept points.'
    + '<br><br>Pensez aux intertitres, aux mots mis en valeur et aux listes : un livret se feuillette, il se lit rarement d’une traite. Une photo, un chiffre ou un témoignage sur la page voisine donnent envie de lire la suite.<br><br>Terminez par ce que le lecteur peut faire : prendre contact, s’inscrire, venir à une réunion d’information. Les coordonnées complètes figurent au dos du livret.';
  /* Pied de page intérieure : numéro du côté extérieur (pages paires à gauche), titre courant en face */
  function folio(c, n, couleur) {
    const pair = n % 2 === 0, W = c.W, H = c.H;
    return [c.t(pair ? 9 : W - 9 - 14, H - 14.5, 14, 5, { graisse: 800, taille: 9, couleur: couleur || c.S.E, align: pair ? 'left' : 'right', valign: 'middle', html: String(n), nom: 'Numéro de page', derive: 'folio' }),
      c.t(pair ? 26 : 9, H - 14.5, W - 35, 5, { graisse: 500, taille: 7, couleur: couleur || 'gris-texte', align: pair ? 'left' : 'right', valign: 'middle', html: texteNu(c.p.titre).replace(/\s+/g, ' '), nom: 'Titre courant', derive: 'titre' })];
  }
  const rubrique = (c, titre, fixe, couleur) => [c.r.filet({ l: 18, h: 1.8 }),
    { graisse: 800, taille: 22, interligne: 1.05, couleur: couleur || c.S.E, html: titre, nom: 'Rubrique', auto: true, equilibre: true, exemple: !fixe, h0: 10, ecart: 3 }];
  const courant = (c, o) => Object.assign({ graisse: 400, taille: 10, interligne: 1.38, couleur: 'gris-texte', accent: c.S.E, html: FAUX, nom: 'Texte de la page', auto: true, exemple: true, grandir: 1.6, grandirLibre: true, h0: 24, ecart: 4.5 }, o);
  const PL = {
    edito(c, n) {
      const S = c.S, L = c.L, H = c.H, d = 32, yM = H - 19 - d;
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, yM - d * 0.2 - 6 - 14, 'haut', [...rubrique(c, 'Édito', true), c.r.accroche({ taille: 17, ecart: 4 }), c.r.texte({ taille: 10.5, interligne: 1.4, grandir: 1.7 })]),
        ...rondN(c, 0, 9, yM, d, S.A),
        c.t(9 + d + 6, yM + d * 0.2, L - d - 6, d * 0.6, { graisse: 700, taille: 10.5, interligne: 1.25, couleur: S.E, valign: 'middle', html: 'Prénom Nom<br><span data-g="400">Fonction</span>', nom: 'Signature', auto: true, exemple: true }),
        ...folio(c, n)] };
    },
    texte(c, n) {
      const S = c.S, L = c.L, H = c.H, hE = 40, yE = H - 19 - hE;
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, yE - 6 - 14, 'haut', [...rubrique(c, 'Titre de la rubrique'),
          { graisse: 700, taille: 12, interligne: 1.25, couleur: S.hc ? S.E : 'bleu-nuit', html: 'Un chapô de deux lignes résume l’essentiel de la page et donne envie de lire la suite.', nom: 'Chapô', auto: true, exemple: true, h0: 10, ecart: 3.5 },
          courant(c, { taille: 9.5, colonnes: 2, gouttiere: c.m(6), html: FAUX_LONG, ecart: 5 })]),
        c.f(9, yE, L, hE, { fond: pale(S), arrondi: 5, nom: 'Encadré' }),
        ...c.pile('enc', 15, yE + 4, L - 12, hE - 8, 'milieu', [
          { graisse: 800, taille: 12, couleur: S.E, html: 'À retenir', nom: 'Titre de l’encadré', auto: true, h0: 6 },
          { graisse: 500, taille: 9.5, interligne: 1.3, couleur: S.hc ? S.E : 'bleu-nuit', puces: 'Coche', couleurPuce: S.A, html: 'Un premier point à retenir<br>Un deuxième point à retenir<br>Un troisième point à retenir', nom: 'Points de l’encadré', auto: true, exemple: true, h0: 16, ecart: 2.5 }]),
        ...folio(c, n)] };
    },
    'texte-photo'(c, n, E) {
      const S = c.S, W = c.W, L = c.L, H = c.H, hp = Math.round(H * 0.38), i = E.photo(), e = [];
      if (detN(c, i)) e.push(F(c.bande(0, hp, aplat(c, 160, { nom: 'Aplat', cyan: false }))), photoN(c, i, { x: c.X(W * 0.2), y: c.Y(6), l: c.m(W * 0.6), h: c.m(hp - 6), ajustement: 'contenir' }));
      else e.push(photoN(c, i, Object.assign(c.bande(0, hp, {}), { ajustement: 'remplir' })));
      e.push(...c.pile('p', 9, hp + 9, L, H - 19 - hp - 9, 'haut', [...rubrique(c, 'Titre de la rubrique'), courant(c, { html: FAUX + '<br><br>Ce texte d’exemple montre la place disponible : il est à remplacer par le vôtre.' })]),
        ...folio(c, n));
      return { fond: 'blanc', elements: e };
    },
    chiffres(c, n) {
      const L = c.L, H = c.H, Gc = grilleChiffres(c, 9, 44, L, H * 0.5, { alterne: true, max: 6, hMax: 44, taille: 32 });
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, 26, 'haut', rubrique(c, 'En chiffres', true)), ...Gc,
        ...c.pile('bas', 9, Gc.bas + 8, L, H - 19 - Gc.bas - 8, 'haut', [courant(c, { html: 'Commentez ici vos chiffres : la période, la source, l’évolution par rapport à l’année précédente.', nom: 'Commentaire' })]),
        ...folio(c, n)] };
    },
    programme(c, n) {
      const L = c.L, H = c.H;
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, 40, 'haut', [...rubrique(c, 'Programme', true), c.r.date({ ecart: 4 }), lieu(c, { ecart: 3 })]),
        ...frise(c, 9, 58, L, H - 19 - 58, { hMax: 20 }), ...folio(c, n)] };
    },
    photos(c, n) {
      const L = c.L, H = c.H, hm = Math.round(H * 0.56);
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, 24, 'haut', rubrique(c, 'En images', true)), ...mosaique(c, 9, 42, L, hm, 4, false),
        ...c.pile('bas', 9, 42 + hm + 6, L, H - 19 - 48 - hm, 'haut', [courant(c, { taille: 9, html: 'Légende : précisez le lieu, l’action et les personnes photographiées.', nom: 'Légende' })]),
        ...folio(c, n)] };
    },
    temoignage(c, n, E) {
      const S = c.S, L = c.L, H = c.H, d = 38, i = E.photo(), ci = specsCitation(c, { couleur: S.T, taille: 18 }), yM = H - 20 - d, tete = detN(c, i) ? 1.2 : 1;
      return { fond: 'blanc', elements: [F(c.bande(0, H, aplat(c, 160, { nom: 'Fond', cyan: false }))),
        ICO({ x: c.X(9), y: c.Y(16), l: c.m(15), h: c.m(15), icone: 'Bulle texte', couleur: S.M, nom: 'Pictogramme' }),
        ...c.pile('citation', 9, 38, L, yM - d * (tete - 1) - 8 - 38, 'milieu', [ci.texte]),
        ...rondN(c, i, 9, yM, d, S.A),
        ...c.pile('auteur', 9 + d + 7, yM, L - d - 7, d, 'milieu', [c.r.filet({ fond: S.M }), ci.auteur]),
        ...folio(c, n, S.T)] };
    },
    points(c, n) {
      const S = c.S, L = c.L, H = c.H, hE = 30, yE = H - 19 - hE;
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, yE - 7 - 14, 'haut', [...rubrique(c, 'Les points clés', true),
          { graisse: 500, taille: 12, interligne: 1.3, couleur: S.hc ? S.E : 'bleu-nuit', puces: 'Coche', couleurPuce: S.A, html: 'Un premier atout, en une ligne<br>Un deuxième atout, en une ligne<br>Un troisième atout, en une ligne<br>Un quatrième atout, en une ligne<br>Un cinquième atout, en une ligne', nom: 'Points clés', auto: true, exemple: true, grandir: 1.6, grandirLibre: true, h0: 40, ecart: 6 }]),
        c.f(9, yE, L, hE, aplat(c, 90, { arrondi: 5, nom: 'Encadré', cyan: false })),
        ...c.pile('enc', 15, yE + 3, L - 12, hE - 6, 'milieu', [{ police: 'roustel', taille: 19, interligne: 1.1, couleur: S.T, align: 'center', html: 'Un message à retenir', nom: 'Message', auto: true, exemple: true, h0: 10 }]),
        ...folio(c, n)] };
    },
    ouverture(c, n, E) {
      const S = c.S, L = c.L, H = c.H, k = E.partie();
      return { fond: 'blanc', elements: [F(c.bande(0, H, aplat(c, 160, { nom: 'Fond' }))),
        c.t(9, H * 0.2, L, 50, { graisse: 800, taille: 120, interligne: 1, couleur: S.M, valign: 'bottom', html: String(k).padStart(2, '0'), nom: 'Numéro de partie', auto: true }),
        ...c.pile('p', 9, H * 0.2 + 56, L, H * 0.8 - 56 - 22, 'haut', [c.r.filet({ l: 30, h: 2.2, fond: S.M }),
          { graisse: 800, taille: 30, interligne: 1.05, couleur: S.T, html: 'Titre de la partie', nom: 'Titre de la partie', auto: true, equilibre: true, exemple: true, h0: 14, ecart: 4 },
          { graisse: 500, taille: 12, interligne: 1.35, couleur: S.T, html: 'Une phrase pour annoncer ce que le lecteur va trouver dans cette partie.', nom: 'Introduction', auto: true, exemple: true, h0: 12, ecart: 5 }]),
        ...folio(c, n, S.T)] };
    }
  };
  /* Dos du livret : coordonnées, QR code, site ; bloc-marque et logo sur une bande blanche en bas */
  function dosLivret(c) {
    const p = c.p, S = c.S, W = c.W, H = c.H, L = c.L, lb = Math.max(22, 20.2 / c.k), hbm = lb / (G.RATIOS[p.blocMarque] || 1.15), hW = hbm + 13, yW = H - hW;
    const rl = G.RATIOS[(G.DISPOSITIFS[p.dispositif] || G.DISPOSITIFS.gip).logo] || 2, ll = Math.min(34, hbm * 0.96 * rl);
    const lq = c.qr ? L - 46 : L - 10, hT = c.hTexte(lq, 9, 1.4), hK = hT || c.qr ? Math.max(hT + 8, c.qr ? 38 : 0) : 0, yK = 66;
    return { fond: 'blanc', piles: c.piles, elements: [
      F(c.bande(0, yW, aplat(c, 200, { nom: 'Fond du dos' }))),
      ...c.pile('dos', 9, 20, L, yK - 26, 'bas', [
        { graisse: 800, taille: 20, couleur: surAccent(S, true), fond: S.A, arrondi: 7, marge: 3, align: 'center', valign: 'middle', html: 'Une question ?', nom: 'Une question', auto: true, ajuste: true, h0: 12 },
        { police: 'roustel', taille: 16, interligne: 1.1, couleur: S.T, html: 'Contactez-nous !', nom: 'Appel', auto: true, h0: 9, ecart: 4 }]),
      ...(hK ? [c.f(9, yK, L, hK, { fond: 'blanc', arrondi: 4, nom: 'Encadré contacts' })] : []),
      ...(hT ? [c.t(14, yK + 4, lq, hK - 8, { graisse: 600, taille: 9, interligne: 1.4, couleur: S.E, valign: 'middle', html: coordonnees(p), champ: 'contact', nom: 'Coordonnées', auto: true })] : []),
      ...(c.qr ? [QR({ x: c.X(W - 9 - 4 - 30), y: c.Y(yK + (hK - 30) / 2), l: c.m(30), h: c.m(30), texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : []),
      ...c.pile('bas', 9, yW - 16, L, 10, 'bas', [{ graisse: 400, taille: 7, couleur: S.T, html: 'Ne pas jeter sur la voie publique', nom: 'Mention', auto: true, h0: 4 }]),
      BLOC(c.X(9), c.Y(yW + 6.5), c.m(lb)),
      LOGO({ x: c.X(W - 9 - ll), y: c.Y(yW + 6.5 + (hbm - ll / rl) / 2), l: c.m(ll) })
    ] };
  }
  function livret(f, p, v, base, compo) {
    const k = f.k, W = f.l / k, H = f.h / k, M = mesurerPartenaires(p, W, k, H), surCouv = !!M && p.partenairesPage === 'couverture', plan = planLivret(p);
    const marquer = (pg, libelle, modele) => { pg.elements.forEach(e => { e.gen = true; }); pg.libelle = libelle; pg.modele = modele; return pg; };
    const c = contexte(Object.assign({ k, W, H: H - (surCouv ? M.hB : 0), Hc: H, Hp: H, pied: 'public', sousBande: surCouv }, base));
    const res = [marquer({ fond: 'blanc', piles: c.piles, elements: [...compo(c), ...(surCouv ? bandePartenaires(c, M) : [])] }, 'Couverture', 'couverture')];
    let ph = 0, partie = 0; const E = { photo: () => (++ph) % 4, partie: () => ++partie };
    plan.forEach((type, i) => { const ci = contexte(Object.assign({ k, W, H, Hp: H }, base)), pg = PL[type](ci, i + 2, E); pg.piles = ci.piles; res.push(marquer(pg, PAGES_LIVRET[type], type)); });
    const cd = contexte(Object.assign({ k, W, H: H - (M && !surCouv ? M.hB : 0), Hp: H, sousBande: !!M && !surCouv }, base)), pd = dosLivret(cd);
    if (M && !surCouv) pd.elements.push(...bandePartenaires(cd, M));
    res.push(marquer(pd, 'Dos (quatrième de couverture)', 'dos'));
    return res;
  }

  /* ================= Logos partenaires =================
     Charte graphique de l'État (juin 2021, p. 36 à 39) : le bloc-marque reste seul en haut à gauche ; les « parties
     prenantes » se placent en zone inférieure, partenaires principaux ou co-émetteurs en bas à gauche, autres
     partenaires en bas à droite ; la zone basse s'adapte au nombre de partenaires.
     La charte ne chiffre ni la taille ni l'écart des logos partenaires. Règles de l'outil (À CONFIRMER) :
       - hauteur d'un logo : au plus 55 % de la hauteur du bloc-marque, donc toujours plus petit que lui ;
       - logos très larges réduits pour un poids visuel comparable (hauteur × racine de 2 / rapport largeur-hauteur) ;
       - écart entre deux logos : deux fois la zone de protection du bloc-marque (au moins 0,6 fois leur hauteur) ;
       - bande blanche sur toute la largeur, logos dans les marges de sécurité, deux rangées au-delà de la largeur utile. */
  function mesurerPartenaires(p, W, k, Hdispo, o) {
    const L = listePartenaires(p); if (!L.length) return null;
    o = o || {};
    const lbm = Math.max(22, 20.2 / k), hbm = lbm / (G.RATIOS[p.blocMarque] || 1.15), zp = 0.15 * lbm;
    const hL = Math.min(0.55 * hbm, 11, Hdispo * (o.fin ? 0.1 : 0.12)), g0 = Math.max(2 * zp, 0.6 * hL), larg = (W - 18) * (o.part || 1);
    const al = o.commun ? 'droite' : ['gauche', 'centre', 'droite'].includes(p.partenairesAlign) ? p.partenairesAlign : 'charte';
    const it = L.map(x => { const a = x.nw / x.nh, h = hL * Math.min(1, Math.sqrt(2 / a)); return { x, h, l: h * a, pr: al === 'charte' && !!x.principal }; });
    it.sort((a, b) => (b.pr ? 1 : 0) - (a.pr ? 1 : 0));
    const total = (R) => R.reduce((t, i) => t + i.l, 0) + g0 * (R.length - 1) + (R.some(i => i.pr) && R.some(i => !i.pr) ? g0 : 0);
    let rangs = [it];
    if (it.length >= 4 && total(it) > larg * 1.25 && !o.fin && !o.commun) {       // deux rangées, coupées au plus équilibré
      let mieux = null;
      for (let i = 1; i < it.length; i++) { const m = Math.max(total(it.slice(0, i)), total(it.slice(i))); if (!mieux || m < mieux.m) mieux = { m, i }; }
      rangs = [it.slice(0, mieux.i), it.slice(mieux.i)];
    }
    const s = Math.min(1, larg / Math.max(...rangs.map(total)));
    const mention = texteNu(p.partenairesMention).trim(), hM = mention ? Math.max(4.5, 3.6 / k) : 0;
    const haut = o.fin ? 3 : o.commun ? 2.5 : 4, bas = o.commun ? 5 / k + 1 : Math.max(6, 5 / k + 1.5), hR = hL * s, entre = 3, hLogos = hM + rangs.length * hR + (rangs.length - 1) * entre;
    const M = { rangs, s, g: g0 * s, hR, hM, mention, al, haut, entre, hLogos, lLogos: Math.max(...rangs.map(total)) * s, hI: hLogos };
    if (o.commun) {       // petits formats paysage : coordonnées et QR code dans la même bande, à gauche des logos
      const cm = o.commun; M.q = cm.qr ? Math.round(Math.max(15.2 / k, 14) * 10) / 10 : 0;
      M.lT = W - 18 - (M.q ? M.q + 4 : 0) - M.lLogos - 8; M.hT = cm.hTexte(M.lT, 7.4, 1.25); M.commun = true;
      M.hI = Math.max(hLogos, M.q, M.hT);
    }
    M.hB = Math.round((haut + M.hI + bas) * 10) / 10;
    return M;
  }
  /* Bande des partenaires : c.H est le haut de la bande (la composition s'arrête là), c.Hp le bas de la page */
  function bandePartenaires(c, M) {
    const W = c.W, y0 = c.H, r2 = (v) => Math.round(v * 100) / 100, els = [], haut = y0 + M.haut;
    els.push(F({ x: r2(c.x0 - (c.bg ? 5 : 0)), y: c.Y(y0), l: r2(W * c.k + (c.bg ? 5 : 0) + (c.bd ? 5 : 0)), h: r2((c.Hp - y0) * c.k + 5), fond: 'blanc', verrou: true, nom: 'Bande des partenaires' }),
      c.f(9, y0, W - 18, 0.3, { fond: 'bleu-pale', verrou: true, nom: 'Filet des partenaires' }));
    if (M.commun) {
      const xT = 9 + (M.q ? M.q + 4 : 0);
      if (M.q) els.push(QR({ x: c.X(9), y: c.Y(haut + (M.hI - M.q) / 2), l: c.m(M.q), h: c.m(M.q), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }));
      if (M.hT) els.push(c.t(xT, haut + (M.hI - M.hT) / 2, M.lT, M.hT, { graisse: 500, taille: 7.4, interligne: 1.25, couleur: c.S.hc ? 'bleu-nuit' : c.S.E, valign: 'middle', html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true }));
    }
    const alM = M.al === 'gauche' ? 'left' : M.al === 'centre' ? 'center' : 'right';
    let y = haut + (M.hI - M.hLogos) / 2, n = 0;
    if (M.mention) els.push(c.t(9, y - 0.5, W - 18, M.hM, { graisse: 500, taille: 7, couleur: 'gris-texte', align: alM, valign: 'middle', html: c.p.partenairesMention, champ: 'partenairesMention', nom: 'Mention partenaires', auto: true }));
    y += M.hM;
    for (const R of M.rangs) {
      const poser = (L, x) => { for (const i of L) { const l = i.l * M.s, h = i.h * M.s;
        els.push(LOGO({ role: 'partenaire', verrou: false, pid: i.x.id, x: c.X(x), y: c.Y(y + (M.hR - h) / 2), l: c.m(l), h: null, src: i.x.src, nw: i.x.nw, nh: i.x.nh, nom: i.x.nom || 'Logo partenaire ' + (n + 1) })); n++; x += l + M.g; } };
      const larg = (L) => L.reduce((t, i) => t + i.l * M.s, 0) + M.g * Math.max(0, L.length - 1);
      const P = R.filter(i => i.pr), A = R.filter(i => !i.pr);
      if (M.al === 'gauche') poser(R, 9);
      else if (M.al === 'centre') poser(R, (W - larg(R)) / 2);
      else { poser(P, 9); poser(A, W - 9 - larg(A)); }     // charte : principaux à gauche, autres à droite
      y += M.hR + M.entre;
    }
    return els;
  }

  /* ================= Assemblage ================= */
  /* Mots clés en relief (assets/js/mots-cles.js) dans les titres et les citations : détectés en mode « auto » (par défaut),
     retirés en mode « aucun ». Un titre qui porte des mots en gras passe en Medium : les mots clés ressortent en Extra-gras. */
  function relief(res, v) {
    const M = window.MotsCles, mode = (v && v.relief) || 'auto'; if (!M) return res;
    for (const pg of res) for (const e of pg.elements) {
      if (e.type !== 'texte' || !/^(titre|citation)$/.test(e.champ || '') || e.exemple || e.enveloppe) continue;
      e.html = mode === 'aucun' ? M.retirer(e.html) : M.html(e.html);
      // les mots composés (« Qu’est-ce ») ne se coupent pas au trait d'union quand le titre grandit
      e.html = e.html.replace(/<span class="insec">([\s\S]*?)<\/span>/g, '$1').replace(/(^|>)([^<]+)/g, (m, a, t) => a + t.replace(/[\p{L}’']+(?:-[\p{L}’']+)+/gu, (w) => '<span class="insec">' + w + '</span>'));
      if (/<(b|strong)[\s>]/i.test(e.html)) { e.relief = true; if ((+e.graisse || 400) >= 700) e.graisse = 500; }
    }
    return res;
  }
  function pages(format, p, v) { return relief(pagesBrutes(format, p, v), v); }
  function pagesBrutes(format, p, v) {
    const f = G.FORMATS[format] || G.FORMATS['affiche-A3'], S = schemaDe(v), dispo = layoutsDe(format);
    const compo = COMPOS[dispo[v.layout] ? v.layout : Object.keys(dispo)[0]];
    const O = window.ORIGINAUX, tex = O && O.medias && O.medias.some(m => m.id === 'kit-2026/lignes') ? 'kit-2026/lignes' : null;
    const base = { p, S, g: DEGRADES[v.degrade] ? v.degrade : 'doux', texture: tex, inv: !!v.inv, detouree: !p.photo || p.photo.detouree !== false };
    const marquer = (pg) => { pg.elements.forEach(e => { e.gen = true; }); return pg; };
    if (f.type === 'livret') return livret(f, p, v, base, compo);
    if (f.type === 'depliant') {
      // la couverture occupe la moitié droite de l'extérieur ; les partenaires vont au dos, ou sur la couverture si demandé
      const X = 148.5, M = mesurerPartenaires(p, X, 1, 210), surCouv = !!M && p.partenairesPage === 'couverture';
      const c = contexte(Object.assign({ k: 1, x0: X, bg: false, pied: 'public', H: 210 - (surCouv ? M.hB : 0), Hp: 210, sousBande: surCouv }, base));
      const cd = contexte(Object.assign({ k: 1, bd: false, H: 210 - (M && !surCouv ? M.hB : 0), Hp: 210 }, base));
      return [marquer({ fond: 'blanc', piles: c.piles, elements: [...dos(p, S, cd), ...(M && !surCouv ? bandePartenaires(cd, M) : []),
        F({ x: X, y: -5, l: 153.5, h: 220, fond: 'blanc', nom: 'Fond de couverture' }), ...compo(c), ...(surCouv ? bandePartenaires(c, M) : [])] }), marquer(interieur(p, S))];
    }
    const k = f.k, W = f.l / k, Hu = (f.h - (f.basLibre || 0)) / k, fam = familleDe(format), auVerso = f.type === 'rv' && p.partenairesPage === 'verso';
    // petits formats paysage (carton d'invitation) : une seule bande pour les coordonnées, le QR code et les logos
    const commun = fam === 'paysage' && Hu < 125 && listePartenaires(p).length ? contexte(Object.assign({ k, W, H: Hu, pied: 'contact' }, base)) : null;
    const M = mesurerPartenaires(p, W, k, Hu, { fin: fam === 'banniere', commun, part: commun ? 0.55 : 1 }), ici = !!M && !auVerso;
    const c = contexte(Object.assign({ k, W, H: Hu - (ici ? M.hB : 0), Hc: Hu, Hp: f.h / k, pied: commun ? 'bande' : 'contact', sousBande: ici }, base));
    const res = [marquer({ fond: 'blanc', piles: c.piles, elements: [...compo(c), ...(ici ? bandePartenaires(c, M) : [])] })];
    if (f.type === 'rv') {
      const cv = contexte(Object.assign({ k, W, H: f.h / k - (M && auVerso ? M.hB : 0), Hp: f.h / k, sousBande: !!M && auVerso }, base)), pv = verso(cv);
      if (M && auVerso) pv.elements.push(...bandePartenaires(cv, M));
      res.push(marquer(pv));
    }
    return res;
  }

  /* n variantes distinctes, tirées au sort. o.hors : inclure les jeux hors charte. o.format : format visé. */
  function proposer(n, graine, exclure, o) {
    const r = alea(graine), tout = [], hors = !!(o && o.hors);
    const schemas = Object.keys(SCHEMAS).filter(k => !SCHEMAS[k].libre && (hors || !SCHEMAS[k].hc));
    // les mises en page bâties sur un contenu (chiffres, programme, témoignage, date) ne sont proposées que s'il est fourni, et alors en premier
    const fournis = new Set((o && o.contenu) || []), dispoL = Object.entries(layoutsDe(o && o.format)).filter(([, d]) => !d.besoin || fournis.has(d.besoin)).map(([k]) => k);
    for (const layout of dispoL) for (const schema of schemas) for (const inv of [false, true]) tout.push({ layout, schema, inv });
    for (let i = tout.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [tout[i], tout[j]] = [tout[j], tout[i]]; }
    const cle = (v) => v.layout + '|' + v.schema + '|' + (v.inv ? 1 : 0), ex = new Set((exclure || []).map(cle));
    // des propositions vraiment différentes : mise en page ET couleurs nouvelles à chaque fois, tant que c'est possible
    const res = [], vusL = new Set(), vusS = new Set(), reste = [];
    for (const v of tout) { if (ex.has(cle(v))) continue; if (!vusL.has(v.layout) && !vusS.has(v.schema)) { vusL.add(v.layout); vusS.add(v.schema); res.push(v); } else reste.push(v); }
    for (const v of reste) { if (!vusL.has(v.layout)) { vusL.add(v.layout); res.push(v); } }
    const vusS2 = new Set(res.map(v => v.schema));
    for (const v of reste) { if (!res.includes(v) && !vusS2.has(v.schema)) { vusS2.add(v.schema); res.push(v); } }
    for (const v of reste) { if (!res.includes(v)) res.push(v); }
    const tete = dispoL.filter(k => LAYOUTS[k].besoin).map(k => res.find(x => x.layout === k)).filter(Boolean).slice(0, Math.max(1, Math.ceil(n / 2)));
    if (tete.length) { const suite = res.filter(x => !tete.includes(x)); res.length = 0; res.push(...tete, ...suite); }
    // avec les jeux hors charte, on garde une moitié de propositions dans la charte
    let choix = res.slice(0, n);
    if (hors && !tete.length) { const dans = res.filter(v => !SCHEMAS[v.schema].hc), dehors = res.filter(v => SCHEMAS[v.schema].hc); choix = []; for (let i = 0; choix.length < n && (dans.length || dehors.length); i++) { const L = i % 2 ? dehors : dans; const v = (L.length ? L : (i % 2 ? dans : dehors)).shift(); if (v) choix.push(v); } }
    const styles = ['doux', 'doux', 'uni', 'diagonal', 'profond', 'radial'];
    return choix.map(v => { const S = SCHEMAS[v.schema], L = S.cyan ? styles.concat('cyan', 'cyan') : styles; return Object.assign({ degrade: L[Math.floor(r() * L.length)] }, v); });
  }
  function photoParDefaut(dispositif, graine) {
    const L = PHOTOS[dispositif] || PHOTOS.defaut; return L[Math.floor(alea(graine)() * L.length)];
  }

  window.GENERATEUR = { PAGES_LIVRET, planLivret, pagesLivret, LISTES, liste, lignesHtml, dateDecoupee, texteNu, SCHEMAS, LAYOUTS, DEGRADES, PHOTOS, pages, proposer, photoParDefaut, alea, schemaDe, schemaLibre, couleursDe, contraste, familleDe, layoutsDe, signaturePied, listePartenaires, mesurerPartenaires };
})();
