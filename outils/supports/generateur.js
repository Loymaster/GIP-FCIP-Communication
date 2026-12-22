/* Générateur de mises en page du Créateur de support de communication (GIP FCIP).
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
  /* Jeux propres aux cartes de vœux : l'or des cartes 2025 et 2026 de Loïs (hors palette du GIP, proposé seulement pour ce support) */
  SCHEMAS['or-nuit'] = { nom: 'Bleu nuit et or', voeux: true, or: true, P: 'bleu-nuit', P2: 'bleu', D: 'bleu-nuit', A: '#D4B25A', pale: 'bleu-pale', T: 'blanc', TA: 'bleu-nuit', TAg: 'bleu-nuit', M: '#F2DE94', MD: '#F2DE94', E: 'bleu-nuit', or3: '#BF9A45' };
  SCHEMAS['or-bleu'] = { nom: 'Bleu et or', voeux: true, or: true, P: 'bleu', P2: 'bleu-nuit', D: 'bleu-nuit', A: '#D4B25A', pale: 'bleu-pale', T: 'blanc', TA: 'bleu-nuit', TAg: 'bleu-nuit', M: '#F2DE94', MD: '#F2DE94', E: 'bleu', or3: '#BF9A45' };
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
    'f-bandeau': { f: 'fiche', nom: 'Bandeau', description: 'Titre sur un bandeau coloré, objectifs, cartes d’informations, modules en cartes (d’après la fiche ANFH).' },
    'f-colonne': { f: 'fiche', nom: 'Colonne', description: 'Colonne colorée pour les informations et l’inscription, contenu sur blanc, programme en liste numérotée.' },
    'f-claire': { f: 'fiche', nom: 'Claire', description: 'Fond blanc aéré, bande d’informations, programme en liste sur deux colonnes.' },
    'f-photo': { f: 'fiche', nom: 'Photo', description: 'Bandeau photo, titre en cartouche, cartes d’informations, modules en cartes.' },
    'b-aplat': { f: 'banniere', nom: 'Aplat', description: 'Logos sur blanc à gauche, titre sur aplat coloré, photo à droite.' },
    'b-clair': { f: 'banniere', nom: 'Clair', description: 'Fond blanc, titre en couleur, photo sur un panneau coloré.' },
    'b-date': { f: 'banniere', nom: 'Date', description: 'Sans photo : date en carte de calendrier et titre sur aplat coloré.', sansPhoto: true, besoin: 'date' },
    'b-chiffre': { f: 'banniere', nom: 'Grand chiffre', description: 'Sans photo : un grand chiffre, sa légende et le titre sur aplat coloré.', sansPhoto: true, besoin: 'chiffres' },
    'b-diagonale': { f: 'banniere', nom: 'Diagonale', description: 'Logos sur blanc, aplat coloré coupé en biais, photo à droite.' },
    'b-cercle': { f: 'banniere', nom: 'Cercle', description: 'Fond blanc, titre en couleur, photo dans un grand disque coloré.' },
    /* Cartes de vœux (210 × 100 mm) : les cinq premières reprennent les cartes 2024 à 2026, les autres des mises en page courantes */
    'v-millesime': { f: 'voeux', nom: 'Millésime', description: 'Message à gauche, grande année dorée à droite, ciel étoilé et feu d’artifice (carte 2026).' },
    'v-cadre': { f: 'voeux', nom: 'Cadre doré', description: 'Filets en haut et en bas de la bande, message dans un cadre fin à double trait, année à droite (carte 2026, première version).' },
    'v-colonne': { f: 'voeux', nom: 'Colonne', description: 'Colonne d’accent avec la formule et l’année sur deux lignes, message à gauche, citation à droite, guirlande (carte 2025).' },
    'v-etoile': { f: 'voeux', nom: 'Nuit étoilée', description: 'Grande année lumineuse à gauche, message et citation manuscrite à droite, adresse en pied (carte 2024).' },
    'v-sommet': { f: 'voeux', nom: 'Sommet', description: 'Message dans l’en-tête entre les logos, pente et trace, année sur deux lignes, citation (carte 2026 « Ski »).' },
    'v-souvenirs': { f: 'voeux', nom: 'Souvenirs', description: 'Message à gauche, quatre photos de l’année en polaroïds inclinés (carte du pôle Europe 2024).' },
    'v-typo': { f: 'voeux', nom: 'Grande typo', description: 'La formule en très grand occupe la bande, l’année et le message dessous.' },
    'v-geante': { f: 'voeux', nom: 'Année géante', description: 'L’année surdimensionnée sort de la carte en filigrane, le message passe devant.' },
    'v-sobre': { f: 'voeux', nom: 'Sobre', description: 'Un seul ornement, formule fine, année espacée, tout est centré.' },
    'v-confettis': { f: 'voeux', nom: 'Confettis', description: 'Année au centre, formule au-dessus, confettis aux couleurs du jeu.' },
    'v-flocons': { f: 'voeux', nom: 'Flocons', description: 'Flocons de neige, message à gauche, année au trait à droite.' },
    'v-vague': { f: 'voeux', nom: 'Vague', description: 'Bande à bord ondulé et liseré d’accent, comme les supports GIP.' },
    'v-photo': { f: 'voeux', nom: 'Photo', description: 'Photo sur toute la bande, voile coloré du côté du texte.' },
    'v-medaillon': { f: 'voeux', nom: 'Médaillon', description: 'L’année dans un grand disque cerclé, message à côté.' },
    'v-diagonale': { f: 'voeux', nom: 'Diagonale', description: 'Bande coupée en biais, l’année sur le pan d’accent.' },
    'v-blanc': { f: 'voeux', nom: 'Tout blanc', description: 'Sans bande pleine : année en dégradé de couleur, filet et liseré d’accent.' },
    'v-feux': { f: 'voeux', nom: 'Feu d’artifice', description: 'Gerbes de part et d’autre, formule, année et message centrés.' }
  };
  const familleDe = (format) => {
    const f = G.FORMATS[format]; if (!f || f.type === 'depliant' || f.type === 'catalogue') return 'portrait';
    if (f.type === 'fiche') return 'fiche';
    if (f.type === 'voeux') return 'voeux';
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
  /* Mise en page « Étapes » : si le texte n'est pas déjà une liste de lignes courtes et que des étapes ont été saisies
     (« Étape | précision »), on affiche l'intitulé de chaque étape. */
  const etapesSaisies = (p) => {
    const lt = lignesHtml(p.texte), et = lignesHtml(p.etapes);
    if (et.length < 2 || (lt.length >= 2 && lt.every(t => texteNu(t).length <= 90))) return {};
    return { html: et.slice(0, 6).map(t => t.split('|')[0].trim()).join('<br>'), champ: null, derive: 'etapes', exemple: false };
  };
  const LISTES = {
    chiffres: { parts: ['n', 'l'], couper: (t) => { const m = t.match(/^(\S*\d\S*(?:\s%)?)\s+(.+)$/); return m ? [m[1], m[2]] : [t, '']; },
      exemples: [['00', 'indicateur à compléter'], ['00 %', 'indicateur à compléter'], ['00', 'indicateur à compléter']] },
    programme: { parts: ['h', 't'], couper: (t) => { const m = t.match(/^(\d{1,2}\s?(?:h|:)\s?\d{0,2})\s*[-–—:·]?\s*(.+)$/i); return m ? [m[1].trim(), m[2]] : ['', t]; },
      exemples: [['9 h 00', 'Accueil des participants'], ['9 h 30', 'Première intervention, à compléter'], ['11 h 00', 'Ateliers, à compléter'], ['12 h 30', 'Clôture']] },
    // modules d'une fiche produit : « Intitulé | contenu ; contenu » (voir modulesDe)
    modules: { parts: ['t', 'p'], couper: (t) => [t, ''], exemples: [] }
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
    const tM = o.tMax || 10.5, th = Math.max(Math.min(tM + 0.5, hr * 1.15), 7.2 / c.k), tt = Math.max(Math.min(tM, hr * 1.0), 7.2 / c.k);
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
          Object.assign(c.r.texte({ taille: 13, graisse: 600, interligne: 1.3, couleur: S.hc ? S.E : 'bleu-nuit', grandir: 1.6, nom: 'Étapes', ecart: 4 }) || {}, { puceType: 'numero', couleurPuce: S.A, espaceLignes: 4 }, etapesSaisies(c.p))]),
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
        Object.assign({ graisse: 500, taille: 10, interligne: 1.3, couleur: S.E, puces: 'Coche', couleurPuce: S.A, nom: 'Étapes', auto: true, ecart: 4.5 },
          lignesHtml(p.etapes).length ? { html: lignesHtml(p.etapes).slice(0, 6).map((t, i) => '<b>' + (i + 1) + '.</b> ' + t).join('<br>'), derive: 'etapes' } : { html: '<b>1.</b> Je prends contact avec un conseiller<br><b>2.</b> Nous construisons mon parcours<br><b>3.</b> J’obtiens ma certification', exemple: true })]),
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
    // contenus saisis dans « Créer pas à pas » (chiffres, publics, secteurs) ; à défaut, ceux du dépliant CFA ou des exemples
    const coupe = (t) => { const i = t.indexOf('|'); return i >= 0 ? [t.slice(0, i).trim(), t.slice(i + 1).trim()] : [t, '']; };
    const chP = lignesHtml(p.chiffres).slice(0, 3).map(coupe), puP = lignesHtml(p.publics).slice(0, 3).map(coupe), seP = texteNu(p.secteurs).trim();
    const chiffres = chP.length ? chP : cfa ? [['+400', 'apprentis<br>en 2024'], ['93 %', 'de satisfaction<br>en 2024'], ['86,7 %', 'de réussite<br>en 2024']] : [['00', 'indicateur<br>à compléter'], ['00 %', 'indicateur<br>à compléter'], ['00 %', 'indicateur<br>à compléter']];
    const publics = puP.length ? puP : cfa ? [['Jeunes de 16 à 29 ans', 'Se former en alternance et obtenir un diplôme du CAP au BTS.'], ['Entreprises', 'Recruter et former un salarié en apprentissage.'], ['Lycées', 'Proposer des parcours mixés et sécurisés.']] : [['Premier public', 'Ce que le dispositif lui apporte, en une phrase.'], ['Deuxième public', 'Ce que le dispositif lui apporte, en une phrase.'], ['Troisième public', 'Ce que le dispositif lui apporte, en une phrase.']];
    const secteurs = seP ? p.secteurs : cfa ? 'Bâtiment · Industrie · Tertiaire · Hôtellerie · Restauration · Sanitaire et social · Logistique · Numérique' : 'Vos domaines, vos secteurs ou vos prestations, séparés par des points médians.';
    const exC = !chP.length && !cfa, exP = !puP.length && !cfa, exS = !seP && !cfa;
    return { fond: S.P, fond2: S.P2, angle: 200, elements: [
      T({ x: 10, y: 10, l: 110, h: 13, graisse: 800, taille: 18, couleur: gr, fond: S.A, arrondi: 6.5, marge: 3, align: 'center', valign: 'middle', html: 'Qui sommes-nous ?', nom: 'Rubrique 1' }),
      T({ x: 10, y: 28, l: 128, h: 40, graisse: 400, taille: 10.5, interligne: 1.4, couleur: S.T, accent: S.M, html: p.texte, champ: 'texte', nom: 'Texte', auto: true }),
      T({ x: 10, y: 74, l: 128, h: 8, graisse: 700, taille: 11, couleur: S.T, html: 'Quelques chiffres :', nom: 'Chiffres titre' }),
      F({ x: 10, y: 84, l: 128, h: 32, fond: 'blanc', arrondi: 4, nom: 'Encadré chiffres' }),
      ...chiffres.flatMap(([n, l], i) => [
        T({ x: 12 + 42 * i, y: 86, l: 40, h: 16, graisse: 800, taille: 26, couleur: S.E, align: 'center', html: nb(n), nom: 'Chiffre ' + (i + 1), exemple: exC }),
        T({ x: 12 + 42 * i, y: 103, l: 40, h: 11, graisse: 500, taille: 8, couleur: S.E, align: 'center', html: l, nom: 'Légende ' + (i + 1), exemple: exC })]),
      T({ x: 10, y: 126, l: 90, h: 12, graisse: 700, taille: 14, couleur: gr, fond: S.A, arrondi: 6, marge: 2, align: 'center', valign: 'middle', html: 'Tous les secteurs', nom: 'Cartouche' }),
      T({ x: 10, y: 143, l: 128, h: 40, graisse: 600, taille: 10, interligne: 1.5, couleur: S.T, html: secteurs, nom: 'Secteurs', exemple: exS }),
      T({ x: X + 10, y: 10, l: 128, h: 13, graisse: 800, taille: 18, couleur: S.T, align: 'center', valign: 'middle', html: 'Pour qui ?', nom: 'Rubrique 2' }),
      ...publics.flatMap(([a, b], i) => [
        ICO({ x: X + 10, y: 32 + 28 * i, l: 9, h: 9, icone: 'Flèche', couleur: S.A }),
        T({ x: X + 22, y: 31 + 28 * i, l: 116, h: 22, graisse: 400, taille: 10, interligne: 1.35, couleur: S.T, html: '<b>' + a + '</b>' + (b ? '<br>' + b : ''), nom: 'Public ' + (i + 1), exemple: exP })]),
      F({ x: X + 10, y: 150, l: 128, h: 46, fond: 'blanc', arrondi: 4, nom: 'Encadré' }),
      T({ x: X + 15, y: 153, l: 82, h: 11, police: 'roustel', taille: 18, couleur: S.E, html: 'Pour plus de détails', nom: 'Appel' }),
      T({ x: X + 15, y: 166, l: avecQr(p) ? 82 : 118, h: 26, graisse: 500, taille: 9, interligne: 1.35, couleur: S.E, html: (avecQr(p) ? 'Flashez le QR code ou consultez' : 'Consultez') + '<br><b>' + (p.site || '') + '</b>', nom: 'Renvoi' }),
      ...(avecQr(p) ? [QR({ x: X + 104, y: 155, l: 30, h: 30, texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : [])
    ] };
  }

  /* ================= Livret : couverture, pages intérieures au choix, dos =================
     Pages simples, dans l'ordre de lecture (l'imprimeur fait l'imposition). De 4 à 32 pages : un livret piqué
     compte toujours un multiple de 4 pages. Chaque page intérieure suit un modèle ; ses textes d'exemple se
     remplacent sur le visuel et sont conservés quand on change de couleurs ou de couverture. */
  const PAGES_LIVRET = { edito: 'Édito', texte: 'Texte sur deux colonnes', 'texte-photo': 'Texte et photo', chiffres: 'Chiffres clés', programme: 'Programme',
    photos: 'Photos', temoignage: 'Témoignage', points: 'Points clés', ouverture: 'Ouverture de partie', etapes: 'Étapes d’un parcours', faq: 'Questions-réponses', infos: 'Infos pratiques' };
  const PLANS_LIVRET = {
    4: ['texte-photo', 'chiffres'],
    8: ['edito', 'texte', 'chiffres', 'points', 'photos', 'temoignage'],
    12: ['edito', 'ouverture', 'texte', 'texte-photo', 'chiffres', 'points', 'ouverture', 'programme', 'photos', 'temoignage'],
    16: ['edito', 'ouverture', 'texte', 'texte-photo', 'chiffres', 'points', 'ouverture', 'texte', 'programme', 'photos', 'ouverture', 'texte-photo', 'temoignage', 'texte']
  };
  const LIVRET_MAX = 32;
  const pagesLivret = (p) => { const n = +p.livretPages; return n >= 4 && n <= LIVRET_MAX && n % 4 === 0 ? n : 8; };
  /* Au-delà de 16 pages : le plan de 16 pages, complété par des pages de texte et de photo */
  const planType = (n) => PLANS_LIVRET[n] || [...PLANS_LIVRET[16], ...Array.from({ length: n - 16 }, (x, i) => (i % 2 ? 'texte' : 'texte-photo'))];
  function planLivret(p) {
    const base = planType(pagesLivret(p)), pl = Array.isArray(p.livretPlan) ? p.livretPlan : [];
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
  const rubrique = (c, titre, fixe, couleur) => { const lp = c.lp || {}, propre = !!texteNu(lp.rubrique).trim();
    return [c.r.filet({ l: 18, h: 1.8 }),
      Object.assign({ graisse: 800, taille: 22, interligne: 1.05, couleur: couleur || c.S.E, html: propre ? lp.rubrique : titre, nom: 'Rubrique', auto: true, equilibre: true, exemple: !fixe && !propre, h0: 10, ecart: 3 }, c.lpp ? { champ: c.lpp + 'rubrique' } : {})]; };
  /* Texte d'une page de livret : celui saisi pour cette page (p.livretContenus[i][k]) ou le texte d'exemple */
  const lpv = (c, k, ex, sp) => Object.assign({ auto: true }, sp, c.lpp ? { champ: c.lpp + k } : {}, texteNu((c.lp || {})[k]).trim() ? { html: c.lp[k], exemple: false } : { html: ex, exemple: true });
  const courant = (c, o) => Object.assign({ graisse: 400, taille: 10, interligne: 1.38, couleur: 'gris-texte', accent: c.S.E, html: FAUX, nom: 'Texte de la page', auto: true, exemple: true, grandir: 1.6, grandirLibre: true, h0: 24, ecart: 4.5 }, o);
  const PL = {
    edito(c, n) {
      const S = c.S, L = c.L, H = c.H, d = 32, yM = H - 19 - d;
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, yM - d * 0.2 - 6 - 14, 'haut', [...rubrique(c, 'Édito', true), c.r.accroche({ taille: 17, ecart: 4 }), c.r.texte(Object.assign({ taille: 10.5, interligne: 1.4, grandir: 1.7 }, texteNu((c.lp || {}).texte).trim() && c.lpp ? { html: c.lp.texte, champ: c.lpp + 'texte' } : {}))]),
        ...rondN(c, 0, 9, yM, d, S.A),
        c.t(9 + d + 6, yM + d * 0.2, L - d - 6, d * 0.6, lpv(c, 'signature', 'Prénom Nom<br><span data-g="400">Fonction</span>', { graisse: 700, taille: 10.5, interligne: 1.25, couleur: S.E, valign: 'middle', nom: 'Signature' })),
        ...folio(c, n)] };
    },
    texte(c, n) {
      const S = c.S, L = c.L, H = c.H, hE = 40, yE = H - 19 - hE;
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, yE - 6 - 14, 'haut', [...rubrique(c, 'Titre de la rubrique'),
          lpv(c, 'chapo', 'Un chapô de deux lignes résume l’essentiel de la page et donne envie de lire la suite.', { graisse: 700, taille: 12, interligne: 1.25, couleur: S.hc ? S.E : 'bleu-nuit', nom: 'Chapô', h0: 10, ecart: 3.5 }),
          courant(c, lpv(c, 'texte', FAUX_LONG, { taille: 9.5, colonnes: 2, gouttiere: c.m(6), ecart: 5 }))]),
        c.f(9, yE, L, hE, { fond: pale(S), arrondi: 5, nom: 'Encadré' }),
        ...c.pile('enc', 15, yE + 4, L - 12, hE - 8, 'milieu', [
          { graisse: 800, taille: 12, couleur: S.E, html: 'À retenir', nom: 'Titre de l’encadré', auto: true, h0: 6 },
          lpv(c, 'points', 'Un premier point à retenir<br>Un deuxième point à retenir<br>Un troisième point à retenir', { graisse: 500, taille: 9.5, interligne: 1.3, couleur: S.hc ? S.E : 'bleu-nuit', puces: 'Coche', couleurPuce: S.A, nom: 'Points de l’encadré', h0: 16, ecart: 2.5 })]),
        ...folio(c, n)] };
    },
    'texte-photo'(c, n, E) {
      const S = c.S, W = c.W, L = c.L, H = c.H, hp = Math.round(H * 0.38), i = E.photo(), e = [];
      if (detN(c, i)) e.push(F(c.bande(0, hp, aplat(c, 160, { nom: 'Aplat', cyan: false }))), photoN(c, i, { x: c.X(W * 0.2), y: c.Y(6), l: c.m(W * 0.6), h: c.m(hp - 6), ajustement: 'contenir' }));
      else e.push(photoN(c, i, Object.assign(c.bande(0, hp, {}), { ajustement: 'remplir' })));
      e.push(...c.pile('p', 9, hp + 9, L, H - 19 - hp - 9, 'haut', [...rubrique(c, 'Titre de la rubrique'), courant(c, lpv(c, 'texte', FAUX + '<br><br>Ce texte d’exemple montre la place disponible : il est à remplacer par le vôtre.', {}))]),
        ...folio(c, n));
      return { fond: 'blanc', elements: e };
    },
    chiffres(c, n) {
      const L = c.L, H = c.H, Gc = grilleChiffres(c, 9, 44, L, H * 0.5, { alterne: true, max: 6, hMax: 44, taille: 32 });
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, 26, 'haut', rubrique(c, 'En chiffres', true)), ...Gc,
        ...c.pile('bas', 9, Gc.bas + 8, L, H - 19 - Gc.bas - 8, 'haut', [courant(c, lpv(c, 'texte', 'Commentez ici vos chiffres : la période, la source, l’évolution par rapport à l’année précédente.', { nom: 'Commentaire' }))]),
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
        ...c.pile('bas', 9, 42 + hm + 6, L, H - 19 - 48 - hm, 'haut', [courant(c, lpv(c, 'texte', 'Légende : précisez le lieu, l’action et les personnes photographiées.', { taille: 9, nom: 'Légende' }))]),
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
          lpv(c, 'points', 'Un premier atout, en une ligne<br>Un deuxième atout, en une ligne<br>Un troisième atout, en une ligne<br>Un quatrième atout, en une ligne<br>Un cinquième atout, en une ligne', { graisse: 500, taille: 12, interligne: 1.3, couleur: S.hc ? S.E : 'bleu-nuit', puces: 'Coche', couleurPuce: S.A, nom: 'Points clés', grandir: 1.6, grandirLibre: true, h0: 40, ecart: 6 })]),
        c.f(9, yE, L, hE, aplat(c, 90, { arrondi: 5, nom: 'Encadré', cyan: false })),
        ...c.pile('enc', 15, yE + 3, L - 12, hE - 6, 'milieu', [lpv(c, 'message', 'Un message à retenir', { police: 'roustel', taille: 19, interligne: 1.1, couleur: S.T, align: 'center', nom: 'Message', h0: 10 })]),
        ...folio(c, n)] };
    },
    /* Étapes d'un parcours : une ligne = une étape, « intitulé | précision » */
    etapes(c, n) {
      const S = c.S, L = c.L, H = c.H, lp = c.lp || {}, propre = !!texteNu(lp.etapes).trim();
      const E = (propre ? lignesHtml(lp.etapes) : ['Je prends contact | Un conseiller répond à mes questions', 'Je construis mon projet | Nous définissons ensemble mon parcours', 'Je me forme | Je suis la formation, en centre ou en entreprise', 'J’obtiens ma certification | Je valorise mes compétences']).slice(0, 7)
        .map(t => { const i = t.indexOf('|'); return i >= 0 ? [t.slice(0, i).trim(), t.slice(i + 1).trim()] : [t, '']; });
      const y0 = 42, hE = Math.min(30, (H - 19 - y0) / E.length), els = [...c.pile('p', 9, 14, L, 26, 'haut', rubrique(c, 'Les étapes', true))];
      if (E.length > 1) els.push(c.f(15.5, y0 + hE / 2, 0.8, hE * (E.length - 1), { fond: pale(S), nom: 'Fil des étapes' }));
      E.forEach(([a, b], i) => {
        const y = y0 + i * hE, d = Math.min(13, hE * 0.62);
        els.push(c.f(9 + (13 - d) / 2, y + (hE - d) / 2, d, d, { forme: 'ellipse', fond: i % 2 ? S.P : S.A, nom: 'Pastille étape ' + (i + 1) }),
          c.t(9 + (13 - d) / 2, y + (hE - d) / 2, d, d, { graisse: 800, taille: d * 1.4, couleur: i % 2 ? S.T : surAccent(S, false), align: 'center', valign: 'middle', html: String(i + 1), nom: 'Numéro étape ' + (i + 1) }),
          c.t(27, y + 1, L - 18, hE - 2, { graisse: 400, taille: 10, interligne: 1.3, couleur: 'gris-texte', accent: S.E, valign: 'middle', html: '<b>' + a + '</b>' + (b ? '<br>' + b : ''), nom: 'Étape ' + (i + 1), auto: true, exemple: !propre, derive: 'etapes', ligne: c.lpp ? { k: c.lpp + 'etapes', rang: i } : null }));
      });
      return { fond: 'blanc', elements: [...els, ...folio(c, n)] };
    },
    /* Questions-réponses : une ligne = « question | réponse » */
    faq(c, n) {
      const S = c.S, L = c.L, H = c.H, lp = c.lp || {}, propre = !!texteNu(lp.faq).trim();
      const Q = (propre ? lignesHtml(lp.faq) : ['Qui peut en bénéficier ? | Précisez le public concerné et les conditions d’accès.', 'Combien de temps dure le parcours ? | Indiquez la durée moyenne et le rythme.', 'Combien cela coûte-t-il ? | Expliquez les prises en charge possibles.', 'Qui contacter ? | Donnez le nom du service ou de la personne à joindre.'])
        .slice(0, 8).map(t => { const i = t.indexOf('|'); return i >= 0 ? [t.slice(0, i).trim(), t.slice(i + 1).trim()] : [t, '']; });
      return { fond: 'blanc', elements: [...c.pile('p', 9, 14, L, H - 19 - 14, 'haut', [...rubrique(c, 'Questions fréquentes', true),
        ...Q.flatMap(([q, r], i) => [{ graisse: 800, taille: 11, interligne: 1.2, couleur: S.E, puces: 'Interrogation', couleurPuce: S.A, html: q, nom: 'Question ' + (i + 1), auto: true, exemple: !propre, derive: 'faq', ligne: c.lpp ? { k: c.lpp + 'faq', rang: i, part: 0 } : null, h0: 6, ecart: i ? 6 : 5 },
          { graisse: 400, taille: 9.5, interligne: 1.35, couleur: 'gris-texte', accent: S.E, html: r, nom: 'Réponse ' + (i + 1), auto: true, exemple: !propre, derive: 'faq', ligne: c.lpp ? { k: c.lpp + 'faq', rang: i, part: 1 } : null, h0: 8, ecart: 1.5 }])]), ...folio(c, n)] };
    },
    /* Infos pratiques : texte libre et coordonnées */
    infos(c, n) {
      const S = c.S, L = c.L, H = c.H, q = c.qr ? 30 : 0, hK = 46;
      return { fond: 'blanc', elements: [
        ...c.pile('p', 9, 14, L, H - 19 - hK - 8 - 14, 'haut', [...rubrique(c, 'Infos pratiques', true),
          courant(c, lpv(c, 'texte', 'Horaires, accès, accessibilité, inscription, financement : tout ce qu’il faut savoir pour venir ou s’inscrire.', {}))]),
        c.f(9, H - 19 - hK, L, hK, aplat(c, 90, { arrondi: 5, nom: 'Encadré contacts', cyan: false })),
        ...c.pile('contacts', 15, H - 19 - hK + 5, L - 12 - (q ? q + 6 : 0), hK - 10, 'milieu', [{ graisse: 800, taille: 14, couleur: S.T, html: 'Nous contacter', nom: 'Appel', auto: true, h0: 7 },
          { graisse: 600, taille: 9, interligne: 1.35, couleur: S.T, html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true, h0: 14, ecart: 2.5 }]),
        ...(q ? [QR({ x: c.X(9 + L - 6 - q), y: c.Y(H - 19 - hK + (hK - q) / 2), l: c.m(q), h: c.m(q), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : []),
        ...folio(c, n)] };
    },
    ouverture(c, n, E) {
      const S = c.S, L = c.L, H = c.H, k = E.partie();
      return { fond: 'blanc', elements: [F(c.bande(0, H, aplat(c, 160, { nom: 'Fond' }))),
        c.t(9, H * 0.2, L, 50, { graisse: 800, taille: 120, interligne: 1, couleur: S.M, valign: 'bottom', html: String(k).padStart(2, '0'), nom: 'Numéro de partie', auto: true }),
        ...c.pile('p', 9, H * 0.2 + 56, L, H * 0.8 - 56 - 22, 'haut', [c.r.filet({ l: 30, h: 2.2, fond: S.M }),
          lpv(c, 'titre', 'Titre de la partie', { graisse: 800, taille: 30, interligne: 1.05, couleur: S.T, nom: 'Titre de la partie', equilibre: true, h0: 14, ecart: 4 }),
          lpv(c, 'texte', 'Une phrase pour annoncer ce que le lecteur va trouver dans cette partie.', { graisse: 500, taille: 12, interligne: 1.35, couleur: S.T, nom: 'Introduction', h0: 12, ecart: 5 })]),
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
    plan.forEach((type, i) => { const ci = contexte(Object.assign({ k, W, H, Hp: H, lp: (p.livretContenus || [])[i] || {}, lpp: 'lp' + i + '.' }, base)), pg = PL[type](ci, i + 2, E); pg.piles = ci.piles; res.push(marquer(pg, PAGES_LIVRET[type], type)); });
    const cd = contexte(Object.assign({ k, W, H: H - (M && !surCouv ? M.hB : 0), Hp: H, sousBande: !!M && !surCouv }, base)), pd = dosLivret(cd);
    if (M && !surCouv) pd.elements.push(...bandePartenaires(cd, M));
    res.push(marquer(pd, 'Dos (quatrième de couverture)', 'dos'));
    return res;
  }

  /* ================= Fiche produit de formation et catalogue de formation =================
     D'après la fiche produit ANFH Grand Est (kit-marque/references/fiche-produit-ANFH-1.jpg) : titre sur bandeau,
     objectifs en puces, informations clés en cartes à pictogramme, déroulement en modules, encadré « Comment s'inscrire ? ».
     Une fiche tient sur une page A4 ; en recto verso, le programme détaillé et les modalités passent au verso.
     Le catalogue réunit plusieurs fiches dans un livret A4 : couverture, édito et sommaire, une page par formation,
     informations pratiques, dos. Dans le catalogue, les champs d'une formation s'appellent « fo<rang>.<champ> ». */
  const INFOS_FICHE = { duree: ['Durée', 'Horloge'], date: ['Dates', 'Calendrier'], public: ['Public', 'Duo'], prerequis: ['Prérequis', 'Clé'],
    lieu: ['Lieu', 'Localisation'], modalite: ['Modalités', 'Ecran'], tarif: ['Tarif', 'Euro'], validation: ['Validation', 'Diplômé'], accessibilite: ['Accessibilité', 'Accessibilité'] };
  const CHAMPS_FICHE = ['titre', 'sousTitre', 'texte', 'objectifs', 'duree', 'date', 'public', 'prerequis', 'lieu', 'modalite', 'tarif', 'validation', 'accessibilite',
    'modules', 'methodes', 'evaluation', 'inscription', 'reference', 'domaine', 'financement'];
  const EX_INFOS = [['duree', '35 heures'], ['public', 'Public visé, à compléter'], ['lieu', 'Lieu, à compléter'], ['accessibilite', 'Référent handicap : nous contacter']];
  const plein = (h) => !!texteNu(h).trim();
  function infosFiche(p, max) {
    const L = Object.keys(INFOS_FICHE).filter(k => plein(p[k])).map(k => ({ k, v: p[k], ex: false }));
    return (L.length ? L : EX_INFOS.map(([k, v]) => ({ k, v, ex: true }))).slice(0, max || 9);
  }
  /* Modules : « Titre du module | point ; point ; point », un module par ligne */
  function modulesDe(p) {
    const L = lignesHtml(p.modules).map(t => { const i = t.indexOf('|'), r = i >= 0 ? t.slice(i + 1) : ''; return { t: (i >= 0 ? t.slice(0, i) : t).trim(), pts: r.split(/\s*;\s*/).map(x => x.trim()).filter(plein) }; });
    if (L.length) return { L, ex: false };
    return { ex: true, L: [1, 2, 3, 4].map(i => ({ t: 'Module ' + i + ' : intitulé à compléter', pts: ['Premier contenu', 'Deuxième contenu'] })) };
  }
  const objectifsEx = 'Premier objectif, formulé avec un verbe d’action<br>Deuxième objectif, à compléter<br>Troisième objectif, à compléter';
  /* Champs d'une page de fiche : c.pref vaut « fo3. » dans le catalogue */
  const chF = (c, k) => (c.pref || '') + k;
  const trF = (c, k, o) => Object.assign({ champ: chF(c, k), auto: true }, plein(c.p[k]) ? { html: c.p[k] } : { html: o.ex, exemple: true }, o.sp || {});
  function cartesInfos(c, x, y, l, o) {
    const S = c.S, L = infosFiche(c.p, o.max || 8), n = L.length, els = [], g = 3;
    const cols = o.cols || (n <= 4 ? n : n <= 6 ? 3 : 4), rows = Math.ceil(n / cols), hc = o.h || 13, lc = (l - g * (cols - 1)) / cols;
    L.forEach((it, j) => {
      const r = Math.floor(j / cols), q = j % cols, xc = x + q * (lc + g), yc = y + r * (hc + g), [lib, ico] = INFOS_FICHE[it.k], pi = Math.min(5, hc * 0.36);
      els.push(c.f(xc, yc, lc, hc, { fond: o.fond || pale(S), arrondi: 3, nom: 'Carte ' + lib }),
        ICO({ x: c.X(xc + 2.5), y: c.Y(yc + 2), l: c.m(pi), h: c.m(pi), icone: ico, couleur: o.ico || S.A, nom: 'Pictogramme ' + lib }),
        c.t(xc + 4 + pi, yc + 2, lc - 6.5 - pi, pi, { graisse: 800, taille: 5.6, couleur: o.lib || S.E, majuscules: true, espacement: 0.03, valign: 'middle', html: lib, nom: 'Libellé ' + lib }),
        c.t(xc + 2.5, yc + 2.8 + pi, lc - 5, hc - 4 - pi, { graisse: 600, taille: 6.5, interligne: 1.15, couleur: o.val || (S.hc ? S.E : 'bleu-nuit'), valign: 'middle', html: it.v, champ: chF(c, it.k), nom: lib, auto: true, exemple: it.ex }));
    });
    els.bas = y + rows * hc + (rows - 1) * g;
    return els;
  }
  const hInfos = (p, o) => { const n = infosFiche(p, o.max || 8).length, cols = o.cols || (n <= 4 ? n : n <= 6 ? 3 : 4), r = Math.ceil(n / cols); return r * (o.h || 13) + (r - 1) * 3; };
  /* Modules en cartes (deux colonnes) ou en liste numérotée (une colonne) */
  function cartesModules(c, x, y, l, h, o) {
    const S = c.S, M = modulesDe(c.p), L = M.L.slice(0, o.max || 8), n = L.length, els = [], g = 3;
    const cols = o.cols || (n === 1 ? 1 : 2), rows = Math.ceil(n / cols), hc = Math.max(6, (h - g * (rows - 1)) / rows), lc = (l - g * (cols - 1)) / cols;
    L.forEach((m, j) => {
      const r = Math.floor(j / cols), q = j % cols, xc = x + q * (lc + g), yc = y + r * (hc + g), num = String(j + 1);
      if (o.liste) {     // liste numérotée : pastille, intitulé, contenus
        els.push(c.f(xc, yc + 0.5, 6, 6, { forme: 'ellipse', fond: S.A, nom: 'Pastille module ' + num }),
          c.t(xc, yc + 0.5, 6, 6, { graisse: 800, taille: 6.5, couleur: surAccent(S, false), align: 'center', valign: 'middle', html: num, nom: 'Numéro module ' + num }),
          c.t(xc + 8.5, yc, lc - 8.5, Math.min(8, hc * 0.38), { graisse: 800, taille: 7.2, interligne: 1.1, couleur: S.E, valign: 'middle', html: m.t, nom: 'Module ' + num, auto: true, liste: 'modules', rang: j, part: 't', exemple: M.ex, fo: c.fo }),
          c.t(xc + 8.5, yc + Math.min(8, hc * 0.38) + 0.5, lc - 8.5, hc - Math.min(8, hc * 0.38) - 1, { graisse: 400, taille: 6, interligne: 1.2, couleur: 'gris-texte', puces: 'Coche', couleurPuce: S.A, html: m.pts.join('<br>'), nom: 'Contenus module ' + num, auto: true, liste: 'modules', rang: j, part: 'p', exemple: M.ex, fo: c.fo }));
        return;
      }
      const ht = Math.min(6, hc * 0.3);
      els.push(c.f(xc, yc, lc, hc, { fond: o.fond || 'blanc', arrondi: 3, bordure: o.bord || null, epaisseur: o.bord ? 0.35 : 0, nom: 'Carte module ' + num }),
        c.f(xc, yc, lc, ht, { fond: o.tete || S.P, arrondi: 3, nom: 'Bandeau module ' + num }),
        c.t(xc + 2.5, yc + 0.3, lc - 5, ht - 0.6, { graisse: 800, taille: 6.4, interligne: 1.05, couleur: o.teteTexte || S.T, valign: 'middle', html: m.t, nom: 'Module ' + num, auto: true, liste: 'modules', rang: j, part: 't', exemple: M.ex, fo: c.fo }),
        c.t(xc + 2.5, yc + ht + 1.2, lc - 5, hc - ht - 2.2, { graisse: 400, taille: 6, interligne: 1.22, couleur: 'gris-texte', puces: 'Coche', couleurPuce: S.A, html: m.pts.join('<br>'), nom: 'Contenus module ' + num, auto: true, liste: 'modules', rang: j, part: 'p', exemple: M.ex, fo: c.fo }));
    });
    return els;
  }
  /* Encadré « Comment s'inscrire ? » : texte, coordonnées, QR code */
  function encadreInscription(c, x, y, l, h, o) {
    o = o || {};
    const S = c.S, p = c.p, q = c.qr && !o.sansQr ? Math.min(h - 8, 26) : 0, els = [], cT = o.texte || S.T;
    els.push(c.f(x, y, l, h, o.fond ? { fond: o.fond, arrondi: 4, nom: 'Encadré inscription' } : aplat(c, 90, { arrondi: 4, nom: 'Encadré inscription', cyan: false })));
    els.push(...c.pile('inscription', x + 5, y + 3.5, l - 10 - (q ? q + 5 : 0), h - 7, 'milieu', [
      { graisse: 800, taille: 10.5, couleur: cT, html: 'Comment s’inscrire ?', nom: 'Rubrique inscription', auto: true, h0: 7 },
      trF(c, 'inscription', { ex: 'Contactez-nous pour connaître les prochaines sessions et vous inscrire.', sp: { graisse: 500, taille: 7, interligne: 1.3, couleur: cT, accent: o.accent || S.M, nom: 'Inscription', h0: 8, ecart: 1.8 } }),
      o.sansContact ? null : { graisse: 700, taille: 6.5, interligne: 1.3, couleur: cT, html: coordonnees(p), champ: 'contact', nom: 'Coordonnées', auto: true, h0: 9, ecart: 2.2 }]));
    if (q) els.push(QR({ x: c.X(x + l - 5 - q), y: c.Y(y + (h - q) / 2), l: c.m(q), h: c.m(q), texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }));
    return els;
  }
  /* Méthodes, évaluation, financement : une ligne de texte, s'il y a quelque chose à dire */
  const modalitesHtml = (p) => [['methodes', 'Méthodes'], ['evaluation', 'Évaluation'], ['financement', 'Financement']].filter(([k]) => plein(p[k])).map(([k, n]) => '<b>' + n + ' :</b> ' + p[k]).join('<br>');
  /* Haut de page : en-tête de l'État (fiche seule) ou domaine et référence (page de catalogue) */
  function hautFiche(c) {
    if (!c.catalogue) return entete(c);
    const S = c.S, els = [];
    els.push(...c.pile('domaine', 9, 8, c.L * 0.66, 7, 'milieu', [trF(c, 'domaine', { ex: 'Domaine de formation', sp: { graisse: 800, taille: 7, couleur: surAccent(S, false), fond: S.A, arrondi: 5, marge: 2.2, majuscules: true, espacement: 0.04, valign: 'middle', nom: 'Domaine', ajuste: true, h0: 7 } })]));
    if (plein(c.p.reference)) els.push(c.t(9 + c.L * 0.66, 8, c.L * 0.34, 7, { graisse: 600, taille: 6.3, couleur: 'gris-texte', align: 'right', valign: 'middle', html: c.p.reference, champ: chF(c, 'reference'), nom: 'Référence', auto: true }));
    return els;
  }
  const titreFiche = (c, o) => trF(c, 'titre', { ex: 'Intitulé de la formation', sp: Object.assign({ graisse: 800, taille: 20, interligne: 1.05, couleur: c.S.T, nom: 'Titre', grandir: 1.25, equilibre: true, h0: 14 }, o) });
  const accrocheFiche = (c, o) => (plein(c.p.sousTitre) ? Object.assign({ graisse: 600, italique: true, taille: 8.5, interligne: 1.2, couleur: c.S.M, html: c.p.sousTitre, champ: chF(c, 'sousTitre'), nom: 'Accroche', auto: true, h0: 6, ecart: 2.2 }, o) : null);
  const objectifsFiche = (c, o) => trF(c, 'objectifs', { ex: objectifsEx, sp: Object.assign({ graisse: 500, taille: 7, interligne: 1.28, couleur: c.S.hc ? c.S.E : 'bleu-nuit', puces: 'Flèche', couleurPuce: c.S.A, nom: 'Objectifs', grandir: 1.3, grandirLibre: true, h0: 18, ecart: 3 }, o) });
  const presentationFiche = (c, o) => (plein(c.p.texte) ? Object.assign({ graisse: 400, taille: 7.5, interligne: 1.35, couleur: 'gris-texte', accent: c.S.E, html: c.p.texte, champ: chF(c, 'texte'), nom: 'Présentation', auto: true, grandir: 1.3, grandirLibre: true, h0: 14, ecart: 3 }, o) : null);
  const rubriqueFiche = (c, t, o) => Object.assign({ graisse: 800, taille: 8.5, couleur: surAccent(c.S, false), fond: c.S.A, arrondi: 5, marge: 2, valign: 'middle', html: t, nom: 'Rubrique ' + t.toLowerCase(), auto: true, ajuste: true, h0: 7 }, o);
  /* Hauteur des objectifs : selon le nombre de lignes */
  const hObjectifs = (p) => { const n = Math.max(3, lignesHtml(p.objectifs).length); return Math.min(40, 10 + n * 3.7); };

  /* Hauteur estimée d'un texte de présentation de largeur l (unités) en corps t */
  const hPres = (p, l, t) => { const pt = t * 1.414, cpl = Math.max(10, l * 1.414 / (0.5 * pt * 0.3528)), n = Math.ceil(texteNu(p.texte).length / cpl); return Math.min(40, n * pt * 0.3528 * 1.35 / 1.414 + 2); };
  /* Hauteur souhaitée des modules : par rangée, le bandeau d'intitulé et une ligne par contenu (le plus long de la rangée) */
  function besoinModules(p, cols, liste) {
    const L = modulesDe(p).L.slice(0, 8), n = L.length, rows = Math.ceil(n / cols); let h = 0;
    for (let r = 0; r < rows; r++) { const R = L.slice(r * cols, r * cols + cols), np = Math.max(1, ...R.map(m => m.pts.length)); h += (liste ? 6.5 : 7) + np * 3.1 + 2.5; }
    return h + 3 * (rows - 1);
  }
  /* Partage de la hauteur d'une fiche : les objectifs prennent ce qu'il faut, les modules le reste, sans descendre sous 60 % de leur besoin */
  function partage(p, dispo, cols, liste) {
    const bM = besoinModules(p, cols, liste), bO = hObjectifs(p);
    // les modules d'abord (ils ne se réduisent pas sous 7 points) ; les objectifs gardent au moins 22 unités, réduits s'il le faut
    const hM = Math.min(bM, Math.max(dispo * 0.4, dispo - 22)), hO = Math.min(bO + 6, dispo - hM);
    return { hO: Math.max(hO, dispo - hM), hM };
  }
  const COMPOS_FICHE = {
    /* Bandeau coloré pour le titre, objectifs et présentation, cartes d'informations, modules en cartes (fiche ANFH) */
    'f-bandeau'(c, o) {
      const S = c.S, L = c.L, p = c.p, yH = o.haut, yB = o.bas, els = [...hautFiche(c)], hT = 25;
      els.push(F(c.bande(yH, hT, aplat(c, c.inv ? 270 : 90, { nom: 'Bandeau du titre' }))),
        ...c.pile('titre', 9, yH + 3, L, hT - 6, 'milieu', [titreFiche(c), accrocheFiche(c)]));
      let y = yH + hT + 5;
      const pres = presentationFiche(c, { grandir: 1, taille: 7 }), lo = pres ? L * 0.58 : L, hInf = hInfos(p, { h: o.recto ? 18 : 13 });
      const mh = modalitesHtml(p), hm = !o.recto && mh ? 8 : 0, hI = o.recto ? 0 : 21;
      const P = o.recto ? { hO: Math.min(95, yB - y - hInf - 20), hM: 0 } : partage(p, yB - y - hInf - 4 - 5 - 10 - hm - 3 - hI, 2);
      els.push(...c.pile('objectifs', 9, y, lo, P.hO, 'haut', [rubriqueFiche(c, 'Vous apprendrez à'), objectifsFiche(c)]));
      if (pres) els.push(...c.pile('presentation', 9 + lo + 6, y, L - lo - 6, P.hO, 'haut', [{ forme: 'rect', l: 14, h: 1.6, fond: S.A, nom: 'Filet' }, Object.assign(pres, { ecart: 3 })]));
      y += P.hO + 4;
      const ci = cartesInfos(c, 9, y, L, { h: o.recto ? 18 : 13 }); els.push(...ci); y = ci.bas + 5;
      if (!o.recto) {
        els.push(...c.pile('rubrique-programme', 9, y, L, 7, 'haut', [rubriqueFiche(c, 'Programme')]));
        els.push(...cartesModules(c, 9, y + 10, L, yB - hI - 3 - hm - y - 10, { fond: pale(S), tete: S.P }));
        if (mh) els.push(c.t(9, yB - hI - 2 - hm, L, hm - 1, { graisse: 400, taille: 6.3, interligne: 1.25, couleur: 'gris-texte', accent: S.E, html: mh, nom: 'Modalités', auto: true, derive: 'modalites' }));
        els.push(...encadreInscription(c, 9, yB - hI, L, hI, {}));
      } else els.push(...c.pile('suite', 9, y, L, yB - y, 'bas', [{ graisse: 700, taille: 9, couleur: S.E, align: 'right', html: 'Programme, modalités et inscription au verso →', nom: 'Renvoi au verso', auto: true, h0: 6 }]));
      return els;
    },
    /* Colonne colorée à gauche (informations, inscription), contenu sur blanc à droite, modules en liste numérotée */
    'f-colonne'(c, o) {
      const S = c.S, W = c.W, p = c.p, yH = o.haut, yB = o.bas, lc = 50, xr = c.inv ? 9 : lc + 7, lr = W - lc - 16, xcol = c.inv ? W - lc : 0, els = [...hautFiche(c)];
      els.push(F(c.zone(xcol, yH - 2, lc, c.H - yH + 2, aplat(c, 180, { nom: 'Colonne' }))));
      // colonne : informations en liste, puis inscription
      const L = infosFiche(p, 9), xi = xcol + (c.inv ? 6 : 9), li = lc - 15, q = c.qr && !o.recto ? 22 : 0;
      const hIns = o.recto ? 0 : 36 + q, hInf = yB - (yH + 4) - hIns - 4, hu = Math.min(20, hInf / Math.max(1, L.length));
      L.forEach((it, j) => {
        const [lib, ico] = INFOS_FICHE[it.k], yi = yH + 4 + j * hu, pi = Math.min(5, hu * 0.4);
        els.push(ICO({ x: c.X(xi), y: c.Y(yi + 0.3), l: c.m(pi), h: c.m(pi), icone: ico, couleur: S.M, nom: 'Pictogramme ' + lib }),
          c.t(xi + pi + 2, yi, li - pi - 2, pi + 0.6, { graisse: 800, taille: 5.8, couleur: S.M, majuscules: true, espacement: 0.03, valign: 'middle', html: lib, nom: 'Libellé ' + lib }),
          c.t(xi, yi + pi + 1.2, li, hu - pi - 2.4, { graisse: 600, taille: 6.8, interligne: 1.16, couleur: S.T, html: it.v, champ: chF(c, it.k), nom: lib, auto: true, exemple: it.ex }));
      });
      if (!o.recto) {
        const yI = yB - hIns;
        els.push(c.f(xi, yI - 3, li, 0.4, { fond: S.M, nom: 'Filet colonne' }),
          ...c.pile('inscription', xi, yI, li, hIns - q - 3, 'haut', [{ graisse: 800, taille: 9, couleur: S.T, html: 'Comment s’inscrire ?', nom: 'Rubrique inscription', auto: true, h0: 6 },
            trF(c, 'inscription', { ex: 'Contactez-nous pour connaître les prochaines sessions.', sp: { graisse: 500, taille: 6.6, interligne: 1.25, couleur: S.T, accent: S.M, nom: 'Inscription', h0: 8, ecart: 1.5 } }),
            { graisse: 700, taille: 6.2, interligne: 1.25, couleur: S.T, html: coordonnees(p), champ: 'contact', nom: 'Coordonnées', auto: true, h0: 9, ecart: 2 }]));
        if (q) els.push(QR({ x: c.X(xi), y: c.Y(yB - q), l: c.m(q), h: c.m(q), texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }));
      }
      // contenu : titre, présentation, objectifs, programme
      els.push(...c.pile('titre', xr, yH + 1, lr, 32, 'haut', [titreFiche(c, { couleur: S.E, taille: 18 }), accrocheFiche(c, { couleur: S.hc ? S.E : 'bleu-nuit' }), { forme: 'rect', l: 16, h: 1.6, fond: S.A, nom: 'Filet', ecart: 3 }]));
      let y = yH + 36;
      const pres = presentationFiche(c, { grandir: 1, taille: 7 }), hp = pres ? hPres(p, lr, 7) : 0;
      if (pres) { els.push(...c.pile('presentation', xr, y, lr, hp, 'haut', [pres])); y += hp + 4; }
      const mh = modalitesHtml(p), hm = !o.recto && mh ? 8 : 0;
      const cm = modulesDe(p).L.length > 4 ? 2 : 1, P = o.recto ? { hO: Math.min(90, yB - y - 12), hM: 0 } : partage(p, yB - y - 4 - 10 - hm - 2, cm, true);
      els.push(...c.pile('objectifs', xr, y, lr, P.hO, 'haut', [rubriqueFiche(c, 'Objectifs'), objectifsFiche(c)]));
      y += P.hO + 4;
      if (!o.recto) {
        els.push(...c.pile('rubrique-programme', xr, y, lr, 7, 'haut', [rubriqueFiche(c, 'Programme')]));
        els.push(...cartesModules(c, xr, y + 10, lr, yB - hm - (hm ? 2 : 0) - y - 10, { cols: cm, liste: true }));
        if (mh) els.push(c.t(xr, yB - hm, lr, hm, { graisse: 400, taille: 6.3, interligne: 1.25, couleur: 'gris-texte', accent: S.E, html: mh, nom: 'Modalités', auto: true, derive: 'modalites' }));
      } else els.push(...c.pile('suite', xr, y, lr, yB - y, 'bas', [{ graisse: 700, taille: 8, couleur: S.E, align: 'right', html: 'Programme et inscription au verso →', nom: 'Renvoi au verso', auto: true, h0: 6 }]));
      return els;
    },
    /* Fond blanc aéré : titre en couleur, bande d'informations, programme en liste sur deux colonnes, inscription en pied */
    'f-claire'(c, o) {
      const S = c.S, L = c.L, p = c.p, yH = o.haut, yB = o.bas, els = [...hautFiche(c)];
      els.push(...c.pile('titre', 9, yH + 1, L, 27, 'bas', [titreFiche(c, { couleur: S.E, taille: 21 }), accrocheFiche(c, { couleur: S.hc ? S.E : 'bleu-nuit' }), { forme: 'rect', l: 22, h: 1.8, fond: S.A, nom: 'Filet', ecart: 3 }]));
      let y = yH + 31;
      const n = infosFiche(p, 8).length, cols = n <= 4 ? n : 4, hI = hInfos(p, { cols, h: o.recto ? 17 : 13 }) + 7;
      els.push(F(c.bande(y, hI, { fond: pale(S), nom: 'Bande des informations' })), ...cartesInfos(c, 9, y + 3.5, L, { cols, h: o.recto ? 17 : 13, fond: 'blanc' }));
      y += hI + 5;
      const pres = presentationFiche(c, { grandir: 1, taille: 7 }), lo = pres ? L * 0.55 : L, hIns = 21, mh = modalitesHtml(p), hm = !o.recto && mh ? 8 : 0;
      const P = o.recto ? { hO: Math.min(95, yB - y - 12), hM: 0 } : partage(p, yB - y - 4 - 10 - hm - 3 - hIns, 2, true);
      els.push(...c.pile('objectifs', 9, y, lo, P.hO, 'haut', [rubriqueFiche(c, 'Objectifs'), objectifsFiche(c)]));
      if (pres) els.push(...c.pile('presentation', 9 + lo + 7, y, L - lo - 7, P.hO, 'haut', [Object.assign(pres, { ecart: 0 })]));
      y += P.hO + 4;
      if (!o.recto) {
        els.push(...c.pile('rubrique-programme', 9, y, L, 7, 'haut', [rubriqueFiche(c, 'Programme')]));
        els.push(...cartesModules(c, 9, y + 10, L, yB - hIns - 3 - hm - y - 10, { liste: true }));
        if (mh) els.push(c.t(9, yB - hIns - 2 - hm, L, hm - 1, { graisse: 400, taille: 6.3, interligne: 1.25, couleur: 'gris-texte', accent: S.E, html: mh, nom: 'Modalités', auto: true, derive: 'modalites' }));
        els.push(...encadreInscription(c, 9, yB - hIns, L, hIns, {}));
      } else els.push(...c.pile('suite', 9, y, L, yB - y, 'bas', [{ graisse: 700, taille: 8, couleur: S.E, align: 'right', html: 'Programme et inscription au verso →', nom: 'Renvoi au verso', auto: true, h0: 6 }]));
      return els;
    },
    /* Bandeau photo sous l'en-tête, titre en cartouche à cheval, cartes d'informations, modules en cartes */
    'f-photo'(c, o) {
      const S = c.S, L = c.L, W = c.W, p = c.p, yH = o.haut, yB = o.bas, hp = o.recto ? 60 : 38, els = [...hautFiche(c)], lt = c.detouree ? W * 0.52 - 9 : L * 0.86;
      if (c.detouree) els.push(F(c.bande(yH, hp, aplat(c, 160, { nom: 'Aplat photo', cyan: false }))), photoEl(c, { x: c.X(c.mx(W * 0.54, W * 0.42)), y: c.Y(yH + 2), l: c.m(W * 0.42), h: c.m(hp - 2), ajustement: 'contenir', champ: chF(c, 'photo') }));
      else els.push(photoEl(c, Object.assign(c.bande(yH, hp, {}), { ajustement: 'remplir', champ: chF(c, 'photo') })));
      els.push(...c.pile('titre', c.mx(9, lt), yH + 4, lt, hp + 4, 'bas', [
        titreFiche(c, { taille: 16, fond: S.D, couleur: 'blanc', arrondi: 4, marge: 2.6, ajuste: true, alignPile: c.al, equilibre: false, grandir: 1.15 }),
        accrocheFiche(c, { fond: 'blanc', couleur: S.E, arrondi: 3, marge: 1.8, ajuste: true, alignPile: c.al, italique: true, ecart: 1.5 })]));
      let y = yH + hp + 12;
      const ci = cartesInfos(c, 9, y, L, { h: o.recto ? 18 : 13 }); els.push(...ci); y = ci.bas + 5;
      const pres = presentationFiche(c, { grandir: 1, taille: 7 }), lo = pres ? L * 0.56 : L, hIns = 21, mh = modalitesHtml(p), hm = !o.recto && mh ? 8 : 0;
      const P = o.recto ? { hO: Math.min(90, yB - y - 12), hM: 0 } : partage(p, yB - y - 4 - 10 - hm - 3 - hIns, 2);
      els.push(...c.pile('objectifs', 9, y, lo, P.hO, 'haut', [rubriqueFiche(c, 'Vous apprendrez à'), objectifsFiche(c)]));
      if (pres) els.push(...c.pile('presentation', 9 + lo + 6, y, L - lo - 6, P.hO, 'haut', [Object.assign(pres, { ecart: 0 })]));
      y += P.hO + 4;
      if (!o.recto) {
        els.push(...c.pile('rubrique-programme', 9, y, L, 7, 'haut', [rubriqueFiche(c, 'Programme')]));
        els.push(...cartesModules(c, 9, y + 10, L, yB - hIns - 3 - hm - y - 10, { fond: 'blanc', bord: S.P, tete: S.A, teteTexte: surAccent(S, false) }));
        if (mh) els.push(c.t(9, yB - hIns - 2 - hm, L, hm - 1, { graisse: 400, taille: 6.3, interligne: 1.25, couleur: 'gris-texte', accent: S.E, html: mh, nom: 'Modalités', auto: true, derive: 'modalites' }));
        els.push(...encadreInscription(c, 9, yB - hIns, L, hIns, {}));
      } else els.push(...c.pile('suite', 9, y, L, yB - y, 'bas', [{ graisse: 700, taille: 8, couleur: S.E, align: 'right', html: 'Programme et inscription au verso →', nom: 'Renvoi au verso', auto: true, h0: 6 }]));
      return els;
    }
  };
  /* Verso de la fiche : programme détaillé, modalités, accessibilité, inscription */
  function versoFiche(c) {
    const S = c.S, L = c.L, p = c.p, H = c.H, els = [], hIns = 34;
    els.push(F(c.bande(0, 24, aplat(c, 90, { nom: 'Bandeau haut' }))),
      ...c.pile('titre-verso', 9, 6, L, 14, 'milieu', [trF(c, 'titre', { ex: 'Intitulé de la formation', sp: { graisse: 800, taille: 15, couleur: S.T, nom: 'Rappel du titre', h0: 8 } })]));
    const mh = [['methodes', 'Méthodes pédagogiques'], ['evaluation', 'Évaluation'], ['validation', 'Validation'], ['financement', 'Financement'], ['accessibilite', 'Accessibilité']].filter(([k]) => plein(p[k]));
    const hMod = (H - 9 - hIns - 6 - 30) * (mh.length ? 0.66 : 1);
    els.push(...c.pile('rubrique-programme', 9, 30, L, 8, 'haut', [rubriqueFiche(c, 'Programme détaillé')]));
    els.push(...cartesModules(c, 9, 41, L, hMod - 11, { fond: pale(S), tete: S.P }));
    if (mh.length) {
      const y = 30 + hMod + 4, hz = H - 9 - hIns - 6 - y;
      els.push(...c.pile('modalites', 9, y, L, hz, 'haut', [rubriqueFiche(c, 'Modalités'),
        ...mh.map(([k, n], i) => ({ graisse: 400, taille: 8.5, interligne: 1.3, couleur: 'gris-texte', accent: S.E, html: '<b>' + n + ' :</b> ' + p[k], nom: n, auto: true, derive: 'modalites', h0: 7, ecart: i ? 2 : 3 }))]));
    }
    els.push(...encadreInscription(c, 9, H - 9 - hIns, L, hIns, {}));
    return { fond: 'blanc', piles: c.piles, elements: els };
  }
  function ficheProduit(f, p, v, base) {
    const k = f.k, W = f.l / k, H = f.h / k, rv = !!p.ficheRV, auVerso = rv && p.partenairesPage === 'verso';
    const M = mesurerPartenaires(p, W, k, H), ici = !!M && !auVerso;
    const compo = COMPOS_FICHE[v.layout] || COMPOS_FICHE['f-bandeau'];
    const c = contexte(Object.assign({ k, W, H: H - (ici ? M.hB : 0), Hc: H, Hp: H, sousBande: ici }, base));
    const marquer = (pg, lib, modele) => { pg.elements.forEach(e => { e.gen = true; }); pg.libelle = lib; pg.modele = modele; return pg; };
    const res = [marquer({ fond: 'blanc', piles: c.piles, elements: [...compo(c, { haut: 31, bas: c.H - (ici ? 4 : 9), recto: rv }), ...(ici ? bandePartenaires(c, M) : [])] }, rv ? 'Recto' : 'Fiche', 'fiche')];
    if (rv) {
      const cv = contexte(Object.assign({ k, W, H: H - (M && auVerso ? M.hB : 0), Hp: H, sousBande: !!M && auVerso }, base)), pv = versoFiche(cv);
      if (M && auVerso) pv.elements.push(...bandePartenaires(cv, M));
      res.push(marquer(pv, 'Verso', 'verso-fiche'));
    }
    return res;
  }

  /* ----- Catalogue de formation ----- */
  const formationsDe = (p) => (Array.isArray(p.formations) ? p.formations : []).filter(F => F && typeof F === 'object');
  const FORMATION_EX = {};
  /* Pages : couverture, sommaire (avec l'édito), une page par formation, informations pratiques, pages de notes pour
     arriver à un multiple de quatre, dos. */
  function planCatalogue(p) {
    const n = Math.max(1, formationsDe(p).length), base = 1 + 1 + n + 1 + 1, total = Math.ceil(base / 4) * 4;
    return ['sommaire', ...Array.from({ length: n }, (x, i) => 'fiche:' + i), 'infos', ...Array(total - base).fill('notes')];
  }
  function sommaire(c, n) {
    const S = c.S, L = c.L, H = c.H, p = c.p, Fo = formationsDe(p), els = [];
    let y = 14;
    if (plein(p.edito)) {
      const hE = Math.min(78, 30 + texteNu(p.edito).length / 9);
      els.push(...c.pile('edito', 9, y, L, hE, 'haut', [...rubrique(c, 'Édito', true), c.r.texte({ taille: 9.5, interligne: 1.38, grandir: 1.3, ecart: 3.5, html: p.edito, champ: 'edito', nom: 'Édito' })]));
      y += hE + 6;
    }
    els.push(...c.pile('titre-sommaire', 9, y, L, 18, 'haut', rubrique(c, 'Sommaire', true)));
    y += 20;
    // formations groupées par domaine, dans l'ordre d'apparition ; numéro de page de chaque fiche
    const groupes = []; Fo.forEach((F, i) => { const d = texteNu(F.domaine).trim() || 'Nos formations'; let g = groupes.find(x => x.d === d); if (!g) groupes.push(g = { d, L: [] }); g.L.push({ F, i }); });
    const lignesN = Fo.length + groupes.length, hl = Math.max(5.5, Math.min(11, (H - 19 - y) / Math.max(1, lignesN))), ex = !Fo.length;
    if (ex) groupes.push({ d: 'Domaine', L: [{ F: FORMATION_EX, i: 0 }] });
    for (const g of groupes) {
      els.push(c.t(9, y, L, hl, { graisse: 800, taille: Math.min(10, hl * 1.2), couleur: S.E, majuscules: true, espacement: 0.04, valign: 'middle', html: g.d, nom: 'Domaine', derive: 'sommaire', exemple: ex })); y += hl;
      for (const { F, i } of g.L) {
        els.push(c.f(9, y + hl / 2 - 0.9, 1.8, 1.8, { forme: 'ellipse', fond: S.A, nom: 'Puce sommaire' }),
          c.t(14, y, L - 24, hl, { graisse: 500, taille: Math.min(9.5, hl * 1.15), couleur: S.hc ? S.E : 'bleu-nuit', valign: 'middle', html: F.titre || 'Formation ' + (i + 1), nom: 'Entrée du sommaire', derive: 'sommaire', auto: true, exemple: ex }),
          c.t(c.W - 9 - 10, y, 10, hl, { graisse: 800, taille: Math.min(9.5, hl * 1.15), couleur: S.E, align: 'right', valign: 'middle', html: String(i + 3), nom: 'Page', derive: 'sommaire' }));
        y += hl;
      }
      y += hl * 0.4;
    }
    return { fond: 'blanc', elements: [...els, ...folio(c, n)] };
  }
  function infosPratiques(c, n) {
    const S = c.S, L = c.L, H = c.H, p = c.p, ex = (k, t) => (plein(p[k]) ? { html: p[k], champ: k } : { html: t, exemple: true, champ: k });
    const bloc = (titre, k, t, ico) => [{ graisse: 800, taille: 12, couleur: S.E, html: titre, nom: 'Rubrique ' + titre, auto: true, puces: ico, couleurPuce: S.A, h0: 7, ecart: 6 },
      Object.assign({ graisse: 400, taille: 9.5, interligne: 1.35, couleur: 'gris-texte', accent: S.E, nom: titre, auto: true, h0: 12, ecart: 2 }, ex(k, t))];
    const q = c.qr ? 30 : 0, hK = 44;
    return { fond: 'blanc', elements: [
      ...c.pile('infos', 9, 14, L, H - 19 - hK - 8 - 14, 'haut', [...rubrique(c, 'Infos pratiques', true),
        ...bloc('S’inscrire', 'inscription', 'Comment s’inscrire : contact, formulaire, réunion d’information, délais d’accès.', 'Crayon'),
        ...bloc('Financer sa formation', 'financement', 'Plan de développement des compétences, CPF, Transitions Pro, France Travail, Région : nous vous aidons à trouver le financement.', 'Euro'),
        ...bloc('Accessibilité et handicap', 'accessibilite', 'Nos formations sont accessibles aux personnes en situation de handicap. Contactez notre référent handicap pour étudier les adaptations possibles.', 'Accessibilité')]),
      c.f(9, H - 19 - hK, L, hK, aplat(c, 90, { arrondi: 5, nom: 'Encadré contacts', cyan: false })),
      ...c.pile('contacts', 15, H - 19 - hK + 5, L - 12 - (q ? q + 6 : 0), hK - 10, 'milieu', [{ graisse: 800, taille: 14, couleur: S.T, html: 'Nous contacter', nom: 'Appel', auto: true, h0: 7 },
        { graisse: 600, taille: 9, interligne: 1.35, couleur: S.T, html: coordonnees(p), champ: 'contact', nom: 'Coordonnées', auto: true, h0: 14, ecart: 2.5 }]),
      ...(q ? [QR({ x: c.X(9 + L - 6 - q), y: c.Y(H - 19 - hK + (hK - q) / 2), l: c.m(q), h: c.m(q), texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : []),
      ...folio(c, n)] };
  }
  function notes(c, n) {
    const S = c.S, L = c.L, H = c.H, els = [...c.pile('p', 9, 14, L, 24, 'haut', rubrique(c, 'Notes', true))];
    for (let y = 44; y < H - 24; y += 9) els.push(c.f(9, y, L, 0.25, { fond: 'bleu-pale', nom: 'Ligne' }));
    return { fond: 'blanc', elements: [...els, ...folio(c, n)] };
  }
  function catalogueFormation(f, p, v, base, compo) {
    const k = f.k, W = f.l / k, H = f.h / k, M = mesurerPartenaires(p, W, k, H), surCouv = !!M && p.partenairesPage === 'couverture', plan = planCatalogue(p), Fo = formationsDe(p);
    const marquer = (pg, libelle, modele) => { pg.elements.forEach(e => { e.gen = true; }); pg.libelle = libelle; pg.modele = modele; return pg; };
    const c0 = contexte(Object.assign({ k, W, H: H - (surCouv ? M.hB : 0), Hc: H, Hp: H, pied: 'public', sousBande: surCouv }, base));
    const res = [marquer({ fond: 'blanc', piles: c0.piles, elements: [...compo(c0), ...(surCouv ? bandePartenaires(c0, M) : [])] }, 'Couverture', 'couverture')];
    const cf = COMPOS_FICHE[v.fiche] || COMPOS_FICHE['f-bandeau'];
    plan.forEach((t, i) => {
      const n = i + 2;
      if (t.startsWith('fiche:')) {
        const j = +t.slice(6), F = Fo[j] || FORMATION_EX, pf = Object.assign({}, p, F);
        if (!F.photo) pf.photo = { photo: photoParDefaut(p.dispositif, (j + 1) * 7919), detouree: true };
        const ci = contexte(Object.assign({ k, W, H, Hp: H, pref: Fo[j] ? 'fo' + j + '.' : 'fo0.', fo: j, catalogue: true }, base, { p: pf, detouree: !pf.photo || pf.photo.detouree !== false }));
        const pg = { fond: 'blanc', elements: [...cf(ci, { haut: 19, bas: H - 20 }), ...folio(ci, n)] }; pg.piles = ci.piles;
        res.push(marquer(pg, texteNu(F.titre).trim() ? 'Fiche · ' + texteNu(F.titre).trim().slice(0, 40) : 'Fiche formation ' + (j + 1), 'fiche-catalogue'));
        return;
      }
      const ci = contexte(Object.assign({ k, W, H, Hp: H }, base)), pg = t === 'sommaire' ? sommaire(ci, n) : t === 'infos' ? infosPratiques(ci, n) : notes(ci, n);
      pg.piles = ci.piles; res.push(marquer(pg, { sommaire: 'Édito et sommaire', infos: 'Infos pratiques', notes: 'Notes' }[t], t));
    });
    const cd = contexte(Object.assign({ k, W, H: H - (M && !surCouv ? M.hB : 0), Hp: H, sousBande: !!M && !surCouv }, base)), pd = dosLivret(cd);
    if (M && !surCouv) pd.elements.push(...bandePartenaires(cd, M));
    res.push(marquer(pd, 'Dos (quatrième de couverture)', 'dos'));
    return res;
  }

  /* ================= Logos partenaires =================
     Charte graphique de l'État, page « Opérateurs et entités servicielles » (info.gouv.fr, gabarits Flyer, Affiche et
     Annonce presse, cas « partenaire principal + partenaires secondaires »). Unité X : hauteur du drapeau Marianne
     du bloc-marque (3 mm pour un bloc de 17,5 mm sur un flyer A5 ; 0,1716 fois la hauteur de notre bloc-marque).
       - partenaires secondaires : hauteur 2X, écart X entre deux logos, ferrés à droite (bord droit de la zone logotype) ;
       - partenaire principal (ou co-émetteur) : hauteur 4X, ferré à gauche (aligné sur le bloc-marque) ;
       - zone basse blanche : X au-dessus et au-dessous des logos, soit 4X de haut sans partenaire principal et 6X avec ;
         les logos secondaires sont centrés sur la hauteur du principal.
     Choix de l'outil (À CONFIRMER) : marge du bas jamais sous 5 mm réels (zone de sécurité de l'imprimeur) ; logos très
     larges plafonnés à 7X (secondaires) et 16X (principal) de large ; au-delà d'une rangée, les secondaires passent sur
     plusieurs rangées espacées de X ; mention (« Avec le soutien de ») au-dessus des logos. */
  const XBLOC = 42.5 / 247.7;     // hauteur du drapeau / hauteur du bloc-marque « République Française » (fichier du kit)
  /* Disposition pure des logos dans une zone de largeur larg (mêmes unités que X). Renvoie les logos placés
     (x, y relatifs au coin haut gauche de la zone de contenu) et la hauteur de contenu hC. */
  function dispositionPartenaires(L, o) {
    const X = o.X, al = o.al || 'charte', larg = o.larg, hS0 = Math.min(2 * X, o.hMaxS || Infinity), hP0 = Math.min(4 * X, o.hMaxP || Infinity);
    const dims = (x, pr) => { const a = x.nw / x.nh, h0 = pr ? hP0 : hS0, lMax = (pr ? 16 : 7) * X; let l = h0 * a, h = h0; if (l > lMax) { l = lMax; h = l / a; } return { x, l, h, pr, a }; };
    const P = al === 'charte' ? L.filter(x => x.principal).map(x => dims(x, true)) : [], S = L.filter(x => !(al === 'charte' && x.principal)).map(x => dims(x, false));
    const lg = (R, g) => R.reduce((t, i) => t + i.l, 0) + g * Math.max(0, R.length - 1);
    const lP = lg(P, X), dispo = Math.max(10 * X, larg - (lP ? lP + 2 * X : 0));
    // rangées des secondaires : remplies dans l'ordre, sans dépasser la place qui reste à droite du principal
    let rangs = [];
    if (o.uneRangee) rangs = [S];
    else for (const i of S) { const R = rangs[rangs.length - 1]; if (R && lg(R.concat(i), X) <= dispo) R.push(i); else rangs.push([i]); }
    rangs = rangs.filter(R => R.length);
    const lS = rangs.length ? Math.max(...rangs.map(R => lg(R, X))) : 0, tout = lP + (lP && lS ? 2 * X : 0) + lS;
    const s = Math.min(1, larg / Math.max(1e-6, rangs.length > 1 ? Math.max(lP + (lP ? 2 * X : 0) + lS, lP) : tout));
    const g = X * s, hS = hS0 * s, hSec = rangs.length ? rangs.length * hS + (rangs.length - 1) * g : 0, hC = Math.max(P.length ? hP0 * s : 0, hSec);
    const res = [];
    const poser = (R, x0, y0, hR) => { let x = x0; for (const i of R) { const l = i.l * s, h = i.h * s; res.push({ x: i.x, pr: i.pr, x0: x, y0: y0 + (hR - h) / 2, l, h }); x += l + g; } };
    if (al === 'charte') {
      poser(P, 0, (hC - hP0 * s) / 2, hP0 * s);
      rangs.forEach((R, j) => poser(R, larg - lg(R, X) * s, (hC - hSec) / 2 + j * (hS + g), hS));
    } else rangs.forEach((R, j) => { const lr = lg(R, X) * s; poser(R, al === 'gauche' ? 0 : al === 'centre' ? (larg - lr) / 2 : larg - lr, (hC - hSec) / 2 + j * (hS + g), hS); });
    return { logos: res, hC, s, g, largeur: rangs.length > 1 ? larg : tout * s };
  }
  function mesurerPartenaires(p, W, k, Hdispo, o) {
    const L = listePartenaires(p); if (!L.length) return null;
    o = o || {};
    const lbm = Math.max(22, 20.2 / k), hbm = lbm / (G.RATIOS[p.blocMarque] || 1.15), X = XBLOC * hbm;
    const al = o.commun ? 'droite' : ['gauche', 'centre', 'droite'].includes(p.partenairesAlign) ? p.partenairesAlign : 'charte';
    const larg = (W - 18) * (o.part || 1);
    const oD = { X, al: o.commun ? 'charte' : al, larg, uneRangee: !!(o.fin || o.commun), hMaxS: o.fin ? Hdispo * 0.1 : null, hMaxP: o.fin ? Hdispo * 0.16 : null };
    let D = dispositionPartenaires(L, oD);
    if (o.commun && D.largeur < larg - 0.01) D = dispositionPartenaires(L, Object.assign(oD, { larg: D.largeur }));   // bloc de logos resserré à droite des coordonnées
    const lD = o.commun ? oD.larg : larg;
    const mention = texteNu(p.partenairesMention).trim(), hM = mention ? Math.max(4.5, 3.6 / k) : 0;
    const haut = X, bas = Math.max(X, 5 / k), hLogos = (hM ? hM + 0.5 * X : 0) + D.hC;
    const M = { X, D, hM, mention, al, haut, bas, hLogos, lLogos: lD, hI: hLogos, larg: lD };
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
    els.push(F({ x: r2(c.x0 - (c.bg ? 5 : 0)), y: c.Y(y0), l: r2(W * c.k + (c.bg ? 5 : 0) + (c.bd ? 5 : 0)), h: r2((c.Hp - y0) * c.k + 5), fond: 'blanc', verrou: true, nom: 'Bande des partenaires', hBande: M.hB }),
      c.f(9, y0, W - 18, 0.3, { fond: 'bleu-pale', verrou: true, nom: 'Filet des partenaires' }));
    let xL = 9, lL = M.larg;
    if (M.commun) {
      const xT = 9 + (M.q ? M.q + 4 : 0);
      if (M.q) els.push(QR({ x: c.X(9), y: c.Y(haut + (M.hI - M.q) / 2), l: c.m(M.q), h: c.m(M.q), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' }));
      if (M.hT) els.push(c.t(xT, haut + (M.hI - M.hT) / 2, M.lT, M.hT, { graisse: 500, taille: 7.4, interligne: 1.25, couleur: c.S.hc ? 'bleu-nuit' : c.S.E, valign: 'middle', html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true }));
      xL = W - 9 - M.lLogos; lL = M.lLogos;
    }
    const alM = M.commun ? 'right' : M.al === 'gauche' ? 'left' : M.al === 'centre' ? 'center' : 'right';
    let y = haut + (M.hI - M.hLogos) / 2;
    if (M.mention) { els.push(c.t(xL, y, lL, M.hM, { graisse: 500, taille: 7, couleur: 'gris-texte', align: alM, valign: 'middle', html: c.p.partenairesMention, champ: 'partenairesMention', nom: 'Mention partenaires', auto: true })); y += M.hM + 0.5 * M.X; }
    M.D.logos.forEach((i, n) => els.push(LOGO({ role: 'partenaire', verrou: false, pid: i.x.id, principal: !!i.pr, x: c.X(xL + i.x0), y: c.Y(y + i.y0), l: c.m(i.l), h: null, src: i.x.src, nw: i.x.nw, nh: i.x.nh, nom: i.x.nom || (i.pr ? 'Partenaire principal' : 'Logo partenaire ' + (n + 1)) })));
    return els;
  }

  /* ================= Cartes de vœux =================
     D'après les cartes de vœux du GIP FCIP 2023 à 2026 (dossier « Carte de voeux » de Loïs) : format 210 × 100 mm
     (fonds perdus 5 mm), recto seul. En-tête blanc de 37 mm : bloc-marque en haut à gauche (x 10 mm, y 10 mm, 26,3 mm
     de large), logo du GIP en haut à droite (29,6 mm de large, centré sur la hauteur du bloc, marge droite 10 mm).
     Dessous, une bande visuelle de 63 mm à fond perdu porte l'année, la formule, le message et le décor.
     Les compositions sont écrites directement en millimètres (k = 1). */
  const OR = { clair: '#F2DE94', moyen: '#D4B25A', fonce: '#BF9A45' };   // l'or foncé est éclairci pour garder 3:1 sur le bleu (gros chiffres)    // or relevé sur les cartes 2025 et 2026
  const anneeDe = (p) => { const t = texteNu(p.annee).replace(/\s+/g, '').trim(); if (t) return t; const d = new Date(); return String(d.getFullYear() + (d.getMonth() >= 8 ? 1 : 0)); };
  const HV = 37;                                                            // haut de la bande visuelle
  /* Dégradé de l'année : or sur les jeux « or », sinon des tons de l'accent */
  const tonsAnnee = (S) => (S.or ? [OR.clair, OR.moyen, OR.fonce] : S.T === 'blanc' ? [S.M, S.A, S.A] : [S.E, S.D, S.D]);
  const degradeAnnee = (S, angle) => { const t = tonsAnnee(S); return { type: 'lineaire', angle: angle ?? 180, arrets: [{ p: 0, c: t[0], o: 1 }, { p: 0.55, c: t[1], o: 1 }, { p: 1, c: t[2], o: 1 }] }; };
  /* Année en un bloc. La taille est calculée pour tenir dans le cadre (chiffres Marianne Extra-gras : environ 0,6 em de large). */
  function anneeEl(c, x, y, l, h, o) {
    o = o || {};
    const t = anneeDe(c.p), n = Math.max(2, t.length), taille = Math.round(Math.min(h / (0.92 * 0.3528), l / (n * 0.62 * 0.3528)) * 10) / 10;
    return c.t(x, y, l, h, Object.assign({ graisse: 800, taille, interligne: 0.92, couleur: tonsAnnee(c.S)[1], degrade: o.plat ? null : degradeAnnee(c.S), align: o.align || 'center', valign: 'middle',
      html: t, champ: 'annee', nom: 'Année', auto: true, espacement: -0.02 }, o.plat ? { couleur: o.couleur || tonsAnnee(c.S)[1] } : {}, o.extra || {}));
  }
  /* Année sur deux lignes (« 20 » au-dessus de « 27 »), comme les cartes 2025 et 2026. Champ structurel : la saisie recompose. */
  function anneeEmpilee(c, x, y, l, h, o) {
    o = o || {};
    const t = anneeDe(c.p), a = t.slice(0, Math.ceil(t.length / 2)), b = t.slice(Math.ceil(t.length / 2)), hh = h / 2;
    const taille = Math.round(Math.min(hh / (0.86 * 0.3528), l / (Math.max(a.length, b.length) * 0.62 * 0.3528)) * 10) / 10;
    const base = { graisse: 800, taille, interligne: 0.86, align: o.align || 'center', valign: 'middle', derive: 'annee', auto: true, couleur: o.couleur || tonsAnnee(c.S)[1] };
    if (!o.plat) base.degrade = degradeAnnee(c.S);
    return [c.t(x, y, l, hh, Object.assign({}, base, { html: a, part: 'haut', nom: 'Année (haut)', valign: 'bottom' })),
      c.t(x + (o.decale || 0), y + hh, l, hh, Object.assign({}, base, { html: b, part: 'bas', nom: 'Année (bas)', valign: 'top' }))];
  }
  /* Rôles de texte d'une carte de vœux */
  const guillemets = (h) => { const t = texteNu(h).trim(); if (!t) return ''; return /^[«"“]/.test(t) ? h : '«&nbsp;' + h + '&nbsp;»'; };
  const VR = {
    formule: (c, o) => Object.assign({ graisse: 800, taille: 19, interligne: 1.04, couleur: c.S.T, html: c.p.titre, champ: 'titre', nom: 'Formule', auto: true, grandir: 1.35, equilibre: true, h0: 9 }, o),
    message: (c, o) => Object.assign({ graisse: 400, taille: 10, interligne: 1.3, couleur: c.S.T, accent: c.S.M, html: c.p.texte, champ: 'texte', nom: 'Message', auto: true, grandir: 1.3, grandirLibre: true, equilibre: true, h0: 14, ecart: 2.5 }, o),
    signature: (c, o) => Object.assign({ graisse: 500, italique: true, taille: 8.5, interligne: 1.25, couleur: c.S.T, html: c.p.sousTitre, champ: 'sousTitre', nom: 'Signature', auto: true, h0: 6, ecart: 3 }, o),
    citation: (c, o) => Object.assign({ graisse: 400, italique: true, taille: 8.5, interligne: 1.3, couleur: c.S.T, html: guillemets(c.p.citation), champ: 'citation', nom: 'Citation', auto: true, equilibre: true, h0: 12, ecart: 3 }, o),
    auteur: (c, o) => Object.assign({ graisse: 700, taille: 8, interligne: 1.2, couleur: c.S.M, html: c.p.auteur, champ: 'auteur', nom: 'Auteur de la citation', auto: true, h0: 5, ecart: 1.5 }, o),
    accroche: (c, o) => Object.assign({ police: 'roustel', taille: 15, interligne: 1.05, couleur: c.S.M, html: c.p.accroche, champ: 'accroche', nom: 'Accroche', auto: true, h0: 7, ecart: 2 }, o)
  };
  const aCitation = (c) => !!texteNu(c.p.citation).trim();

  /* ----- Décors vectoriels : tracés en millimètres dans le cadre de l'élément, couleurs passées en hexadécimal ----- */
  const f2 = (v) => Math.round(v * 100) / 100;
  const decor = (c, nom, x, y, l, h, corps, o) => G.fabriques.V(Object.assign({ x: f2(x), y: f2(y), l: f2(l), h: f2(h), vb: [0, 0, f2(l), f2(h)], svg: corps, nom, decor: true }, o || {}));
  const scintille = (x, y, r, col, op) => `<path d="M${f2(x)} ${f2(y - r)}Q${f2(x)} ${f2(y)} ${f2(x + r)} ${f2(y)}Q${f2(x)} ${f2(y)} ${f2(x)} ${f2(y + r)}Q${f2(x)} ${f2(y)} ${f2(x - r)} ${f2(y)}Q${f2(x)} ${f2(y)} ${f2(x)} ${f2(y - r)}Z" fill="${col}" opacity="${op ?? 1}"/>`;
  const point = (x, y, r, col, op) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${col}" opacity="${op ?? 1}"/>`;
  /* Ciel étoilé : scintillements et points semés, hors des zones réservées au texte (o.libres : rectangles relatifs) */
  function ciel(c, x, y, l, h, graine, o) {
    o = o || {};
    const r = alea(graine), col = versHex(o.couleur || (c.S.or ? OR.clair : c.S.T === 'blanc' ? 'blanc' : c.S.A)), n = o.n || Math.round(l * h / 60), libres = o.libres || [];
    let s = '';
    for (let i = 0; i < n; i++) {
      const px = r() * l, py = 2.6 + r() * (h - 5.2), t = r();   // rien ne déborde sur l'en-tête blanc
      if (libres.some(z => px > z[0] - 1 && px < z[0] + z[2] + 1 && py > z[1] - 1 && py < z[1] + z[3] + 1)) continue;
      s += t < 0.32 ? scintille(px, py, 0.9 + r() * 1.7, col, 0.55 + r() * 0.45) : point(px, py, 0.15 + r() * 0.35, col, 0.35 + r() * 0.5);
    }
    return decor(c, o.nom || 'Étoiles', x, y, l, h, s);
  }
  /* Feu d'artifice : gerbes de rayons et d'étincelles */
  function gerbe(cx, cy, R, col, n, r) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r ? r() * 0.12 : 0), r0 = R * 0.28, r1 = R * (0.78 + (r ? r() * 0.22 : 0.2));
      s += `<line x1="${f2(cx + r0 * Math.cos(a))}" y1="${f2(cy + r0 * Math.sin(a))}" x2="${f2(cx + r1 * Math.cos(a))}" y2="${f2(cy + r1 * Math.sin(a))}" stroke="${col}" stroke-width="${f2(Math.max(0.18, R * 0.028))}" stroke-linecap="round" opacity="0.85"/>`;
      s += point(cx + (r1 + R * 0.08) * Math.cos(a), cy + (r1 + R * 0.08) * Math.sin(a), Math.max(0.2, R * 0.035), col, 0.9);
    }
    return s;
  }
  function feux(c, x, y, l, h, gerbes, graine, col) {
    const r = alea(graine), cc = versHex(col || (c.S.or ? OR.clair : c.S.M));
    return decor(c, 'Feu d’artifice', x, y, l, h, gerbes.map(([gx, gy, R, n]) => gerbe(gx, gy, R, cc, n || 18, r)).join(''));
  }
  /* Flocons à six branches */
  function flocon(cx, cy, R, col, op) {
    let s = `<g stroke="${col}" stroke-width="${f2(Math.max(0.16, R * 0.09))}" stroke-linecap="round" fill="none" opacity="${op ?? 1}">`;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, ex = cx + R * Math.cos(a), ey = cy + R * Math.sin(a), bx = cx + R * 0.58 * Math.cos(a), by = cy + R * 0.58 * Math.sin(a);
      s += `<line x1="${f2(cx)}" y1="${f2(cy)}" x2="${f2(ex)}" y2="${f2(ey)}"/>`;
      for (const d of [-1, 1]) s += `<line x1="${f2(bx)}" y1="${f2(by)}" x2="${f2(bx + R * 0.3 * Math.cos(a + d * 0.8))}" y2="${f2(by + R * 0.3 * Math.sin(a + d * 0.8))}"/>`;
    }
    return s + '</g>';
  }
  function neige(c, x, y, l, h, graine, o) {
    o = o || {};
    const r = alea(graine), col = versHex(o.couleur || (c.S.T === 'blanc' ? 'blanc' : c.S.E)), libres = o.libres || [];
    let s = '';
    for (let i = 0; i < (o.n || Math.round(l * h / 120)); i++) {
      const R = 1 + r() * (o.max || 3.2), px = r() * l, py = R + 0.3 + r() * (h - 2 * R - 0.6);
      if (libres.some(z => px > z[0] - R && px < z[0] + z[2] + R && py > z[1] - R && py < z[1] + z[3] + R)) continue;
      s += r() < 0.7 ? flocon(px, py, R, col, 0.35 + r() * 0.5) : point(px, py, 0.3 + r() * 0.4, col, 0.5);
    }
    return decor(c, 'Flocons', x, y, l, h, s);
  }
  /* Confettis : rectangles, ronds et serpentins dans les couleurs du jeu */
  function confettis(c, x, y, l, h, graine, o) {
    o = o || {};
    const r = alea(graine), cols = (o.couleurs || [c.S.A, c.S.M, 'blanc', c.S.or ? OR.clair : 'cyan']).map(versHex), libres = o.libres || [];
    let s = '';
    for (let i = 0; i < (o.n || Math.round(l * h / 55)); i++) {
      const px = r() * l, py = r() * h, col = cols[Math.floor(r() * cols.length)], a = Math.round(r() * 180), t = r();
      if (libres.some(z => px > z[0] - 2 && px < z[0] + z[2] + 2 && py > z[1] - 2 && py < z[1] + z[3] + 2)) continue;
      if (t < 0.5) s += `<rect x="${f2(px - 0.9)}" y="${f2(py - 0.45)}" width="1.8" height="0.9" fill="${col}" transform="rotate(${a} ${f2(px)} ${f2(py)})"/>`;
      else if (t < 0.8) s += point(px, py, 0.55, col, 1);
      else s += `<path d="M${f2(px - 1.6)} ${f2(py)}q0.8 -1.2 1.6 0t1.6 0" stroke="${col}" stroke-width="0.4" fill="none" stroke-linecap="round" transform="rotate(${a} ${f2(px)} ${f2(py)})"/>`;
    }
    return decor(c, 'Confettis', x, y, l, h, s);
  }
  /* Guirlande lumineuse : fil en chaînette et ampoules aux couleurs du jeu */
  function guirlande(c, x, y, l, h, o) {
    o = o || {};
    const cols = (o.couleurs || [c.S.A, c.S.or ? OR.clair : c.S.M, 'blanc', 'cyan']).map(versHex), arcs = o.arcs || 4, fil = versHex(c.S.T === 'blanc' ? 'blanc' : c.S.E);
    let d = `M0 1.2`, s = '', k = 0;
    for (let i = 0; i < arcs; i++) d += `Q${f2((i + 0.5) * l / arcs)} ${f2(h * 0.9)} ${f2((i + 1) * l / arcs)} 1.2`;
    s += `<path d="${d}" stroke="${fil}" stroke-width="0.25" fill="none" opacity="0.7"/>`;
    for (let i = 0; i < arcs; i++) for (let j = 1; j < 6; j++) {
      const t = j / 6, x0 = i * l / arcs, x1 = (i + 1) * l / arcs, px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + x1) / 2 + t * t * x1, py = (1 - t) * (1 - t) * 1.2 + 2 * (1 - t) * t * h * 0.9 + t * t * 1.2;
      const col = cols[k++ % cols.length];
      s += point(px, py + 1.1, 1.5, col, 0.22) + `<ellipse cx="${f2(px)}" cy="${f2(py + 1.1)}" rx="0.62" ry="0.95" fill="${col}"/>` + `<rect x="${f2(px - 0.35)}" y="${f2(py - 0.1)}" width="0.7" height="0.5" fill="${fil}" opacity="0.8"/>`;
    }
    return decor(c, 'Guirlande lumineuse', x, y, l, h + 3, s);
  }
  const grandeEtoile = (c, cx, cy, R, col) => decor(c, 'Étoile', cx - R * 1.6, cy - R * 1.6, R * 3.2, R * 3.2,
    point(R * 1.6, R * 1.6, R * 0.9, col, 0.16) + point(R * 1.6, R * 1.6, R * 0.45, col, 0.3) + scintille(R * 1.6, R * 1.6, R * 1.55, col, 1) + scintille(R * 1.6, R * 1.6, R * 0.8, col, 0.9).replace(/<path /, `<path transform="rotate(45 ${f2(R * 1.6)} ${f2(R * 1.6)})" `));

  /* ----- En-tête des cartes : bloc-marque, logo, et logos partenaires accolés à gauche du logo (comme la carte PEI 2024,
     où le logo « Cofinancé par l'Union européenne » est dans l'en-tête). Renvoie aussi .xLibre : abscisse où ils commencent. */
  function enteteVoeux(c) {
    const lb = 26.3, hb = lb / (G.RATIOS[c.p.blocMarque] || 1.15), rl = G.RATIOS[(G.DISPOSITIFS[c.p.dispositif] || G.DISPOSITIFS.gip).logo] || 2;
    const ll = Math.min(29.6, 15 * rl), xl = c.W - 10 - ll, yc = 10 + hb / 2;
    const r = [BLOC(10, 10, lb), LOGO({ x: f2(xl), y: f2(yc - ll / rl / 2), l: f2(ll) })];
    r.xLibre = xl - 5; r.hb = hb;
    const L = listePartenaires(c.p);
    if (L.length) {
      const X = XBLOC * hb, x0 = 10 + lb + 0.15 * lb + 4, larg = Math.max(10, xl - 6 - x0);
      const D = dispositionPartenaires(L, { X, al: 'droite', larg, uneRangee: true, hMaxS: Math.min(2 * X, 9) });
      // alignement « droite » : les logos sont déjà ferrés à droite de la zone [x0, x0 + larg]
      D.logos.forEach((i, n) => r.push(LOGO({ role: 'partenaire', verrou: false, pid: i.x.id, principal: !!i.pr, x: f2(x0 + i.x0), y: f2(yc - D.hC / 2 + i.y0), l: f2(i.l), h: null, src: i.x.src, nw: i.x.nw, nh: i.x.nh, nom: i.x.nom || 'Logo partenaire ' + (n + 1) })));
      r.xLibre = x0 + larg - D.largeur - 5;
    }
    return r;
  }
  /* Bande visuelle à fond perdu (de HV jusqu'au bas de la carte) */
  const bandeV = (c, angle, o) => F(c.zone(0, HV, c.W, c.H - HV, aplat(c, angle ?? 160, Object.assign({ nom: 'Bande visuelle', cyan: false }, o || {}))));
  const mxV = (c, x, l) => (c.inv ? c.W - x - l : x);

  const COMPOS_VOEUX = {
    /* Carte 2026 (v2 et finale) : message à gauche, grande année dorée à droite, ciel étoilé et feu d'artifice */
    'v-millesime'(c) {
      const W = c.W, H = c.H, xa = mxV(c, 128, 72), xt = mxV(c, 12, 108);
      return [bandeV(c, 165), ciel(c, 0, HV, W, H - HV, 2026, { libres: [[xt - 2, 6, 112, 44]] }),
        feux(c, xa, HV, 72, H - HV, [[52, 14, 13, 22], [16, 46, 8, 16]], 7),
        ...enteteVoeux(c),
        ...c.pile('t', xt, HV + 7, 108, H - HV - 14, 'milieu', [VR.formule(c, { taille: 17 }), VR.message(c), VR.signature(c, { couleur: c.S.M })]),
        anneeEl(c, xa, HV + 5, 72, H - HV - 10)];
    },
    /* Carte 2026 (v1) : filets dorés en haut et en bas de la bande, message dans un cadre fin à double trait */
    'v-cadre'(c) {
      const W = c.W, H = c.H, col = c.S.or ? OR.moyen : c.S.A, xa = mxV(c, 132, 68), xk = mxV(c, 12, 112);
      return [bandeV(c, 180), ciel(c, 0, HV, W, H - HV, 31, { n: 40, libres: [[xk, 6, 112, 46]] }),
        F(c.zone(0, HV + 1.6, W, 0.9, { fond: col, nom: 'Filet haut' })), F(c.zone(0, H - 4.6, W, 0.5, { fond: col, nom: 'Filet bas' })), F(c.zone(0, H - 3.4, W, 1.4, { fond: col, nom: 'Filet bas épais' })),
        c.f(xk, HV + 8, 112, H - HV - 17, { fond: null, bordure: col, epaisseur: 0.3, nom: 'Cadre' }),
        c.f(xk + 1.4, HV + 9.4, 112 - 2.8, H - HV - 19.8, { fond: null, bordure: col, epaisseur: 0.15, opacite: 0.7, nom: 'Cadre intérieur' }),
        ...enteteVoeux(c),
        ...c.pile('t', xk + 7, HV + 13, 98, H - HV - 27, 'milieu', [VR.formule(c, { taille: 16 }), VR.message(c), VR.signature(c, { couleur: c.S.M })]),
        anneeEl(c, xa, HV + 6, 68, H - HV - 13)];
    },
    /* Carte 2025 : colonne dorée « Bonne année » et année sur deux lignes, message à gauche, citation à droite, guirlande */
    'v-colonne'(c) {
      const W = c.W, H = c.H, xc = mxV(c, 112, 25), xg = mxV(c, 10, 96), xd = mxV(c, 142, 58), col = c.S.or ? OR.moyen : c.S.A, cit = aCitation(c);
      const surCol = c.S.or ? 'bleu-nuit' : surAccent(c.S, false);
      return [bandeV(c, 170), guirlande(c, -5, HV + 0.5, W + 10, 6, { arcs: 6 }), ciel(c, xd, HV + 8, 58, H - HV - 10, 25, { n: 14, libres: [[0, 0, 58, 52]] }),
        F(Object.assign(c.zone(xc, HV, 25, H - HV, {}), { fond: col, degrade: c.S.or ? { type: 'lineaire', angle: 90, arrets: [{ p: 0, c: OR.fonce, o: 1 }, { p: 0.5, c: OR.clair, o: 1 }, { p: 1, c: OR.moyen, o: 1 }] } : null, nom: 'Colonne' })),
        ...enteteVoeux(c),
        c.t(xc + 1, HV + 2.5, 23, 11, { graisse: 800, taille: 11, interligne: 1, couleur: surCol, align: 'center', valign: 'middle', majuscules: true, html: c.p.titre, champ: 'titre', nom: 'Formule', auto: true }),
        ...anneeEmpilee(c, xc, HV + 15, 25, 36, { plat: true, couleur: surCol }),
        ...c.pile('t', xg + 4, HV + 9, 88, H - HV - 16, 'milieu', [VR.accroche(c, { taille: 13 }), VR.message(c, { taille: 10.5 }), VR.signature(c, { couleur: c.S.M })]),
        ...(cit ? c.pile('c', xd, HV + 8, 56, H - HV - 14, 'milieu', [VR.citation(c, { graisse: 700, italique: false, taille: 8, align: 'center', alignPile: 'center' }), { forme: 'rect', l: 18, h: 0.4, fond: c.S.T === 'blanc' ? 'blanc' : c.S.E, nom: 'Trait', ecart: 3, alignPile: 'center' }, VR.auteur(c, { align: 'center', alignPile: 'center', italique: true, graisse: 500, couleur: c.S.T })])
          : c.pile('c', xd, HV + 8, 56, H - HV - 14, 'milieu', [VR.formule(c, { taille: 14, align: 'center', alignPile: 'center' })]))];
    },
    /* Carte 2024 : nuit étoilée, grande année lumineuse à gauche, message à droite, citation manuscrite, adresse en pied */
    'v-etoile'(c) {
      const W = c.W, H = c.H, xa = mxV(c, 10, 86), xt = mxV(c, 102, 98), col = versHex(c.S.or ? OR.clair : c.S.T === 'blanc' ? 'blanc' : c.S.A);
      const els = [bandeV(c, 200, {}), ciel(c, 0, HV, W, H - HV, 2024, { n: 70, libres: [[xa, 4, 86, 36], [xt, 3, 98, 44], [mxV(c, 8, 88), 40, 88, 23]] }), grandeEtoile(c, mxV(c, 196, 0), HV + 9, 3.2, col),
        ...enteteVoeux(c),
        anneeEl(c, xa, HV + 8, 86, 31, { extra: { ombre: { dx: 0, dy: 0, flou: 2.2, couleur: c.S.or ? OR.moyen : c.S.M, opacite: 0.55 } } }),
        ...c.pile('t', xt, HV + 5, 92, 26, 'milieu', [VR.formule(c, { taille: 12 }), VR.message(c, { taille: 9.5, ecart: 1.5 })]),
        ...c.pile('c', xt, HV + 34, 92, 22, 'milieu', [VR.citation(c, { police: 'roustel', italique: false, taille: 12, couleur: c.S.T, align: 'right', alignPile: 'right' }), VR.auteur(c, { police: 'roustel', graisse: 400, taille: 11, align: 'right', alignPile: 'right', couleur: c.S.M })])];
      const co = lignesContact(c.p);
      if (co.length) els.push(c.t(mxV(c, 10, 84), H - 5 - 13, 84, 13, { graisse: 500, taille: 7, interligne: 1.25, couleur: c.S.T, valign: 'bottom', align: c.inv ? 'right' : 'left', html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true }));
      return els;
    },
    /* Carte 2026 « Ski » : message dans l'en-tête, entre les logos ; bande coupée par une pente, année sur deux lignes, citation, trace */
    'v-sommet'(c) {
      const W = c.W, H = c.H, ent = enteteVoeux(c), x0 = 10 + 26.3 + 6, l0 = ent.xLibre - x0, nuit = c.S.T === 'blanc' ? c.S.P : c.S.D, pente = c.S.A;
      const sx = (x) => (c.inv ? W - x : x), pk = 92;
      // pente blanche : sommet à 92 mm, versant droit qui descend vers le coin bas droit (le ciel reste libre pour la citation)
      const mont = `<path d="M${f2(sx(-5))} 68 L${f2(sx(30))} 50 C${f2(sx(55))} 38 ${f2(sx(78))} 18 ${f2(sx(pk))} 0 L${f2(sx(pk + 3))} 1.5 C${f2(sx(120))} 22 ${f2(sx(170))} 38 ${f2(sx(215))} 47 L${f2(sx(215))} 68 Z" fill="#FFFFFF"/>`
        + `<path d="M${f2(sx(-5))} 68 L${f2(sx(-5))} 50 C${f2(sx(25))} 44 ${f2(sx(50))} 34 ${f2(sx(64))} 26 C${f2(sx(76))} 18 ${f2(sx(84))} 8 ${f2(sx(pk))} 0 C${f2(sx(70))} 30 ${f2(sx(40))} 50 ${f2(sx(-5))} 68Z" fill="${versHex(pente)}"/>`
        + `<path d="M${f2(sx(pk + 2))} 2.5 C${f2(sx(110))} 22 ${f2(sx(100))} 30 ${f2(sx(130))} 38 S${f2(sx(170))} 46 ${f2(sx(186))} 52" stroke="${versHex(pente)}" stroke-width="0.35" stroke-dasharray="1.2 1" fill="none"/>`
        + scintille(sx(188), 52.5, 1.6, versHex(pente), 1);
      return [F(c.zone(0, HV, W, H - HV, { fond: nuit, nom: 'Bande visuelle' })), decor(c, 'Pente et trace', -5, HV, W + 10, H - HV + 5, mont, { vb: [-5, 0, W + 10, H - HV + 5] }),
        ...ent,
        ...c.pile('e', x0, 9, l0, 25, 'milieu', [VR.message(c, { couleur: c.S.E, accent: c.S.A, italique: true, taille: 9.5, align: 'center', alignPile: 'center', grandir: 1.15 })]),
        ...anneeEmpilee(c, mxV(c, 10, 40), HV + 5, 40, 28, { plat: true, couleur: 'blanc', align: c.inv ? 'right' : 'left' }),
        ...c.pile('c', mxV(c, 140, 60), HV + 4, 60, 22, 'haut', [VR.citation(c, { taille: 8, couleur: 'blanc', align: c.inv ? 'left' : 'right', alignPile: c.inv ? 'left' : 'right' }), VR.auteur(c, { align: c.inv ? 'left' : 'right', alignPile: c.inv ? 'left' : 'right', couleur: 'blanc' })]),
        ...c.pile('s', mxV(c, 40, 110), H - 14, 110, 8, 'bas', [VR.signature(c, { couleur: c.S.E, italique: false, graisse: 400, taille: 8.5, align: 'left' })])];
    },
    /* Carte PEI 2024 : message à gauche, photos en polaroïds inclinés à droite */
    'v-souvenirs'(c) {
      const W = c.W, H = c.H, xt = mxV(c, 10, 70), els = [bandeV(c, 170), ...enteteVoeux(c)];
      const pos = [[92, 46, 40, 34, -7], [128, 42, 40, 34, 5], [164, 47, 36, 31, -4], [138, 66, 36, 30, 7]];
      pos.forEach(([x, y, l, h, a], i) => {
        const xx = mxV(c, x, l), rot = c.inv ? -a : a;
        els.push(c.f(xx, y, l, h, { fond: 'blanc', rotation: rot, nom: 'Cadre photo ' + (i + 1), ombre: { dx: 0.4, dy: 0.8, flou: 1.2, couleur: 'noir-texte', opacite: 0.35 } }),
          photoN(c, i, { x: c.X(xx + 1.6), y: c.Y(y + 1.6), l: c.m(l - 3.2), h: c.m(h - 7), masque: 'rect', ajustement: 'remplir', rotation: rot, fond: 'bleu-pale' }));
      });
      const al = c.inv ? 'right' : 'left';
      els.push(...c.pile('t', xt, HV + 6, 70, H - HV - 12, 'milieu', [VR.accroche(c, { taille: 13, align: al }), VR.formule(c, { taille: 15, align: al }),
        { graisse: 800, taille: 15, interligne: 1, couleur: tonsAnnee(c.S)[1], degrade: degradeAnnee(c.S, 90), html: anneeDe(c.p), champ: 'annee', nom: 'Année', auto: true, h0: 7, ecart: 0.5, align: al, alignPile: al },
        VR.message(c, { taille: 9, align: al }), VR.signature(c, { couleur: c.S.M, align: al })]));
      return els;
    },
    /* Tendance « grande typo » : la formule occupe la bande, le message en une ligne dessous */
    'v-typo'(c) {
      const W = c.W, H = c.H;
      return [bandeV(c, 150), ...enteteVoeux(c),
        ...c.pile('t', 12, HV + 5, W - 24, H - HV - 10, 'milieu', [
          VR.formule(c, { taille: 34, interligne: 0.98, align: 'center', alignPile: 'center', majuscules: true, grandir: 1.6, h0: 18 }),
          { graisse: 800, taille: 30, interligne: 1, couleur: tonsAnnee(c.S)[1], degrade: degradeAnnee(c.S, 90), align: 'center', alignPile: 'center', html: anneeDe(c.p), champ: 'annee', nom: 'Année', auto: true, espacement: 0.12, h0: 12, ecart: 1 },
          VR.message(c, { taille: 9, align: 'center', alignPile: 'center', l: 150, grandir: 1.1, ecart: 2.5 })])];
    },
    /* Tendance « visuel surdimensionné » : l'année géante sort de la bande, le message passe devant */
    'v-geante'(c) {
      const W = c.W, H = c.H, xt = mxV(c, 12, 96);
      return [bandeV(c, 180), ...enteteVoeux(c),
        // année géante en tracé : elle sort volontairement de la carte (fonds perdus), ce que la zone de sécurité interdit à un texte
        decor(c, 'Année géante', -5, HV, W + 10, H - HV + 5, `<text x="${c.inv ? 2 : W + 8}" y="${H - HV + 13}" text-anchor="${c.inv ? 'start' : 'end'}" font-family="Marianne, sans-serif" font-weight="800" font-size="78" letter-spacing="-2" fill="${versHex(c.S.T === 'blanc' ? 'blanc' : c.S.E)}" opacity="0.14">${anneeDe(c.p).replace(/[<&>]/g, '')}</text>`),
        ...c.pile('t', xt, HV + 6, 96, H - HV - 12, 'milieu', [
          { graisse: 800, taille: 30, interligne: 1, couleur: tonsAnnee(c.S)[1], degrade: degradeAnnee(c.S), html: anneeDe(c.p), champ: 'annee', nom: 'Année', auto: true, h0: 12, align: c.inv ? 'right' : 'left', alignPile: c.inv ? 'right' : 'left' },
          VR.formule(c, { taille: 15, ecart: 1.5, align: c.inv ? 'right' : 'left' }), VR.message(c, { taille: 9.5, align: c.inv ? 'right' : 'left' }), VR.signature(c, { couleur: c.S.M, align: c.inv ? 'right' : 'left' })])];
    },
    /* Tendance « sobre » : un seul élément graphique, tout est centré */
    'v-sobre'(c) {
      const W = c.W, H = c.H, col = c.S.or ? OR.moyen : c.S.T === 'blanc' ? c.S.M : c.S.E;
      return [bandeV(c, 180, {}), ...enteteVoeux(c),
        decor(c, 'Étoile', W / 2 - 3, HV + 4, 6, 6, scintille(3, 3, 3, versHex(col), 1)),
        ...c.pile('t', 25, HV + 11, W - 50, H - HV - 16, 'milieu', [
          VR.formule(c, { taille: 18, align: 'center', alignPile: 'center', graisse: 300, espacement: 0.04 }),
          { graisse: 700, taille: 14, couleur: col, align: 'center', alignPile: 'center', html: anneeDe(c.p), champ: 'annee', nom: 'Année', auto: true, espacement: 0.5, h0: 6, ecart: 1.5 },
          { forme: 'rect', l: 24, h: 0.35, fond: col, nom: 'Filet', ecart: 2.5, alignPile: 'center' },
          VR.message(c, { taille: 9, align: 'center', alignPile: 'center', l: 140, ecart: 2.5 }), VR.signature(c, { align: 'center', alignPile: 'center', couleur: c.S.M })])];
    },
    /* Confettis autour d'une année centrée, formule au-dessus, message dessous */
    'v-confettis'(c) {
      const W = c.W, H = c.H;
      return [bandeV(c, 135), confettis(c, 0, HV, W, H - HV, 77, { libres: [[50, 3, 110, 57]] }), ...enteteVoeux(c),
        ...c.pile('t', 55, HV + 4, 100, H - HV - 9, 'milieu', [
          VR.formule(c, { taille: 13, align: 'center', alignPile: 'center', majuscules: true, espacement: 0.06 }),
          { graisse: 800, taille: 54, interligne: 0.95, couleur: tonsAnnee(c.S)[1], degrade: degradeAnnee(c.S), align: 'center', alignPile: 'center', html: anneeDe(c.p), champ: 'annee', nom: 'Année', auto: true, h0: 20, ecart: 0.5 },
          VR.message(c, { taille: 8.5, align: 'center', alignPile: 'center', ecart: 1 })])];
    },
    /* Flocons : message à gauche, année au trait à droite */
    'v-flocons'(c) {
      const W = c.W, H = c.H, xa = mxV(c, 128, 72), xt = mxV(c, 12, 108);
      return [bandeV(c, 190), neige(c, 0, HV, W, H - HV, 12, { libres: [[xt - 2, 5, 112, 48], [xa, 8, 72, 44]] }), ...enteteVoeux(c),
        ...c.pile('t', xt, HV + 7, 108, H - HV - 14, 'milieu', [VR.formule(c, { taille: 17 }), VR.message(c), VR.signature(c, { couleur: c.S.M })]),
        anneeEl(c, xa, HV + 5, 72, H - HV - 10, { plat: true, couleur: c.S.M, extra: { graisse: 300 } })];
    },
    /* Vague de la charte : bord haut ondulé, liseré d'accent, année en accent */
    'v-vague'(c) {
      const W = c.W, H = c.H, xa = mxV(c, 130, 70), xt = mxV(c, 12, 110);
      return [F(c.zone(0, HV - 2.6, W, H - HV + 2.6, { forme: 'vague-pied', amplitude: 7, fond: c.S.or ? OR.moyen : c.S.A, nom: 'Liseré de la vague' })),
        F(c.zone(0, HV - 1, W, H - HV + 1, aplat(c, 180, { forme: 'vague-pied', amplitude: 7, nom: 'Vague', cyan: false }))), ...enteteVoeux(c),
        ...c.pile('t', xt, HV + 9, 110, H - HV - 15, 'milieu', [VR.formule(c, { taille: 17 }), VR.message(c), VR.signature(c, { couleur: c.S.M })]),
        anneeEl(c, xa, HV + 8, 70, H - HV - 13)];
    },
    /* Photo pleine sur la bande, voile coloré côté texte */
    'v-photo'(c) {
      const W = c.W, H = c.H, xt = mxV(c, 12, 92), P = c.S.P;
      return [F(c.zone(0, HV, W, H - HV, { fond: P, nom: 'Bande visuelle' })),
        photoEl(c, Object.assign(c.zone(0, HV, W, H - HV, {}), { ajustement: 'remplir', masque: 'rect' })),
        F(Object.assign(c.zone(0, HV, W, H - HV, {}), { fond: P, degrade: { type: 'lineaire', angle: c.inv ? 270 : 90, arrets: [{ p: 0, c: P, o: 0.96 }, { p: 0.48, c: P, o: 0.88 }, { p: 0.75, c: P, o: 0.15 }, { p: 1, c: P, o: 0 }] }, nom: 'Voile' })),
        ...enteteVoeux(c),
        ...c.pile('t', xt, HV + 5, 92, H - HV - 10, 'milieu', [
          { graisse: 800, taille: 34, interligne: 0.95, couleur: tonsAnnee(c.S)[1], degrade: degradeAnnee(c.S), html: anneeDe(c.p), champ: 'annee', nom: 'Année', auto: true, h0: 13, align: c.inv ? 'right' : 'left', alignPile: c.inv ? 'right' : 'left' },
          VR.formule(c, { taille: 15, ecart: 1.5, align: c.inv ? 'right' : 'left' }), VR.message(c, { taille: 9, align: c.inv ? 'right' : 'left' })])];
    },
    /* Médaillon : l'année dans un grand disque, anneau fin, message à côté */
    'v-medaillon'(c) {
      const W = c.W, H = c.H, d = 54, xd = mxV(c, 138, d), xt = mxV(c, 12, 116), col = c.S.or ? OR.moyen : c.S.A;
      return [bandeV(c, 160), ciel(c, 0, HV, W, H - HV, 9, { n: 50, libres: [[xt, 4, 116, 52], [xd - 4, 0, d + 8, 63]] }), ...enteteVoeux(c),
        c.f(xd - 3, HV + 4.5 - 3, d + 6, d + 6, { forme: 'ellipse', fond: null, bordure: col, epaisseur: 0.3, nom: 'Anneau' }),
        F({ x: f2(xd), y: f2(HV + 4.5), l: d, h: d, forme: 'ellipse', fond: col, degrade: c.S.or ? { type: 'radial', arrets: [{ p: 0, c: OR.clair, o: 1 }, { p: 1, c: OR.moyen, o: 1 }] } : null, nom: 'Médaillon' }),
        c.t(xd + 4, HV + 4.5 + d / 2 - 6, d - 8, 7, { graisse: 700, taille: 9, couleur: c.S.or ? 'bleu-nuit' : surAccent(c.S, false), align: 'center', valign: 'middle', majuscules: true, espacement: 0.12, html: 'Bonne année', nom: 'Mot du médaillon' }),
        anneeEl(c, xd + 6, HV + 4.5 + d / 2 - 1, d - 12, 16, { plat: true, couleur: c.S.or ? 'bleu-nuit' : surAccent(c.S, false) }),
        ...c.pile('t', xt, HV + 7, 116, H - HV - 14, 'milieu', [VR.formule(c, { taille: 17 }), VR.message(c), VR.signature(c, { couleur: c.S.M })])];
    },
    /* Diagonale : la bande est coupée en biais ; l'année est sur la partie d'accent */
    'v-diagonale'(c) {
      const W = c.W, H = c.H, xt = mxV(c, 12, 104), col = c.S.or ? OR.moyen : c.S.A, xp = c.inv ? -5 : 118;
      return [bandeV(c, 170), F({ x: xp, y: HV, l: 97, h: H - HV + 5, forme: 'biais-cote', pente: 32, miroir: !c.inv, fond: col, degrade: c.S.or ? { type: 'lineaire', angle: 135, arrets: [{ p: 0, c: OR.clair, o: 1 }, { p: 1, c: OR.fonce, o: 1 }] } : null, nom: 'Pan d’accent' }),
        ...enteteVoeux(c),
        ...c.pile('t', xt, HV + 7, 104, H - HV - 14, 'milieu', [VR.formule(c, { taille: 17 }), VR.message(c), VR.signature(c, { couleur: c.S.M })]),
        anneeEl(c, mxV(c, 152, 48), HV + 8, 48, H - HV - 16, { plat: true, couleur: c.S.or ? 'bleu-nuit' : surAccent(c.S, false) })];
    },
    /* Tout blanc : pas de bande pleine, année en dégradé de la couleur principale, filet et liseré d'accent */
    'v-blanc'(c) {
      const W = c.W, H = c.H, xt = mxV(c, 12, 104), xa = mxV(c, 126, 74), col = c.S.hc ? c.S.E : c.S.T === 'blanc' ? c.S.P : c.S.E;
      return [c.f(12, HV - 1, W - 24, 0.3, { fond: 'bleu-pale', nom: 'Filet' }), F(c.zone(0, H - 3.5, W, 3.5, { fond: c.S.or ? OR.moyen : c.S.A, nom: 'Liseré' })),
        ...enteteVoeux(c),
        ...c.pile('t', xt, HV + 5, 104, H - HV - 14, 'milieu', [VR.formule(c, { taille: 17, couleur: col }), VR.message(c, { couleur: 'gris-texte', accent: col }), VR.signature(c, { couleur: col })]),
        c.t(xa, HV + 5, 74, H - HV - 14, { graisse: 800, taille: 80, interligne: 0.92, couleur: col, degrade: { type: 'lineaire', angle: 160, arrets: [{ p: 0, c: col, o: 1 }, { p: 1, c: c.S.D === col ? 'bleu' : c.S.D, o: 1 }] }, align: 'center', valign: 'middle', html: anneeDe(c.p), champ: 'annee', nom: 'Année', auto: true })];
    },
    /* Feu d'artifice : gerbes de part et d'autre, tout est centré */
    'v-feux'(c) {
      const W = c.W, H = c.H;
      return [bandeV(c, 180), feux(c, 0, HV, W, H - HV, [[22, 18, 14, 22], [44, 44, 9, 16], [188, 20, 15, 22], [166, 46, 8, 14], [12, 52, 5, 12], [200, 54, 5, 12]], 4),
        ciel(c, 0, HV, W, H - HV, 5, { n: 35, libres: [[52, 3, 106, 57]] }), ...enteteVoeux(c),
        ...c.pile('t', 56, HV + 4, 98, H - HV - 9, 'milieu', [
          VR.formule(c, { taille: 14, align: 'center', alignPile: 'center' }),
          { graisse: 800, taille: 46, interligne: 0.95, couleur: tonsAnnee(c.S)[1], degrade: degradeAnnee(c.S), align: 'center', alignPile: 'center', html: anneeDe(c.p), champ: 'annee', nom: 'Année', auto: true, h0: 18, ecart: 0.5 },
          VR.message(c, { taille: 8.5, align: 'center', alignPile: 'center', ecart: 1 })])];
    }
  };
  /* Verso facultatif : vierge pour un mot manuscrit, coordonnées et liseré en pied */
  function versoVoeux(c) {
    const W = c.W, H = c.H, els = [F(c.zone(0, H - 3, W, 3, { fond: c.S.or ? OR.moyen : c.S.A, nom: 'Liseré' }))];
    const co = lignesContact(c.p);
    if (co.length) els.push(c.t(10, H - 9 - 14, 120, 14, { graisse: 500, taille: 7, interligne: 1.25, couleur: c.S.hc ? 'bleu-nuit' : c.S.E, valign: 'bottom', html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true }));
    const rl = G.RATIOS[(G.DISPOSITIFS[c.p.dispositif] || G.DISPOSITIFS.gip).logo] || 2, ll = Math.min(22, 10 * rl);
    els.push(LOGO({ x: f2(W - 10 - ll), y: f2(H - 9 - ll / rl), l: f2(ll), verrou: false }));
    return { fond: 'blanc', elements: els };
  }
  function carteVoeux(f, p, v, base) {
    const c = contexte(Object.assign({ k: 1, W: f.l, H: f.h, Hp: f.h, pied: 'bande' }, base));
    const compo = COMPOS_VOEUX[v.layout] || COMPOS_VOEUX['v-millesime'];
    const marquer = (pg, lib, modele) => { pg.elements.forEach(e => { e.gen = true; }); pg.libelle = lib; pg.modele = modele; return pg; };
    const res = [marquer({ fond: 'blanc', piles: c.piles, elements: compo(c) }, p.voeuxVerso ? 'Recto' : 'Carte', 'voeux')];
    if (p.voeuxVerso) res.push(marquer(versoVoeux(contexte(Object.assign({ k: 1, W: f.l, H: f.h, Hp: f.h, pied: 'bande' }, base))), 'Verso', 'verso-voeux'));
    return res;
  }

  /* ================= Pages ajoutées =================
     Un support qui a un verso ou plusieurs pages peut recevoir des pages supplémentaires, après ses pages propres :
     p.pagesPlus = [{ id, modele, contenu }]. Les modèles sont ceux des livrets, avec une version paysage. Tout le contenu
     d'une page ajoutée lui est propre (champs « pp0.texte », « pp0.photo »…) : il n'écrase jamais celui de la couverture.
     pg.cle suit la page quand on la déplace ou quand le nombre de pages propres au format change. */
  const PAGES_MAX = { 'flyer-A5': 8, 'flyer-DL': 8, 'affiche-A4': 8, 'affichette-A4-paysage': 8, 'fiche-A4': 12, 'carton-DL': 2, 'ecran-16-9': 40 };   // nombre total de pages
  const PAGES_AJOUT = Object.assign({}, PAGES_LIVRET, { vierge: 'Page vierge' });
  const pagesMax = (format) => PAGES_MAX[format] || 0;
  const pagesPlusDe = (format, p) => (pagesMax(format) && Array.isArray(p.pagesPlus) ? p.pagesPlus : []).filter(x => x && PAGES_AJOUT[x.modele]);
  /* Paysage : panneau coloré à gauche pour le titre de la page, contenu sur blanc à droite */
  function cadreP(c, titre, corpsPage, o) {
    o = o || {};
    const S = c.S, W = c.W, H = c.H, lp = Math.round(W * 0.3), x = lp + 10, l = W - x - 9, y = 12, h = H - 17 - y;
    const tete = o.tete || [c.r.filet({ l: 16, h: 1.8, fond: S.M }), Object.assign({}, rubrique(c, titre, o.fixe, S.T)[1], { taille: 20 }), ...(o.suite || [])];
    return { fond: 'blanc', elements: [F(c.zone(0, 0, lp, H, aplat(c, 180, { nom: 'Panneau', cyan: false }))),
      ...c.pile('p', 9, y, lp - 15, h, 'milieu', tete), ...corpsPage(x, y, l, h), ...folioP(c)] };
  }
  const folioP = (c, couleur) => [c.t(c.W - 23, c.H - 13, 14, 5, { graisse: 800, taille: 9, couleur: couleur || c.S.E, align: 'right', valign: 'middle', html: String(c.n), nom: 'Numéro de page', derive: 'folio' })];
  const listeP = (c, ex) => lpv(c, 'points', ex, { graisse: 500, taille: 12, interligne: 1.3, couleur: c.S.hc ? c.S.E : 'bleu-nuit', puces: 'Coche', couleurPuce: c.S.A, nom: 'Points clés', grandir: 1.5, grandirLibre: true, h0: 40 });
  const PLP = {
    edito: (c) => cadreP(c, 'Édito', (x, y, l, h) => c.pile('t', x, y, l, h, 'milieu', [courant(c, lpv(c, 'texte', FAUX, { ecart: 0 })),
      lpv(c, 'signature', 'Prénom Nom<br><span data-g="400">Fonction</span>', { graisse: 700, taille: 10.5, interligne: 1.25, couleur: c.S.E, nom: 'Signature', h0: 10, ecart: 5 })]), { fixe: true }),
    texte: (c) => cadreP(c, 'Titre de la rubrique', (x, y, l, h) => c.pile('t', x, y, l, h, 'milieu', [
      lpv(c, 'chapo', 'Un chapô résume l’essentiel de la page.', { graisse: 700, taille: 12.5, interligne: 1.25, couleur: c.S.hc ? c.S.E : 'bleu-nuit', nom: 'Chapô', h0: 10 }), courant(c, lpv(c, 'texte', FAUX, {}))])),
    'texte-photo': (c, n, E) => cadreP(c, 'Titre de la rubrique', (x, y, l, h) => { const i = E.photo(), lp = l * 0.42; return [
      ...c.pile('t', x, y, l - lp - 7, h, 'milieu', [courant(c, lpv(c, 'texte', FAUX, { ecart: 0 }))]), tuile(c, i, x + l - lp, y, lp, h)]; }),
    chiffres: (c) => cadreP(c, 'En chiffres', (x, y, l, h) => grilleChiffres(c, x, y, l, h, { alterne: true, max: 6, hMax: 46, ancre: 'milieu' }), { fixe: true,
      suite: [lpv(c, 'texte', 'Période, source, évolution.', { graisse: 400, taille: 9.5, interligne: 1.35, couleur: c.S.T, nom: 'Commentaire', h0: 10, ecart: 4 })] }),
    programme: (c) => cadreP(c, 'Programme', (x, y, l, h) => frise(c, x, y, l, h, { hMax: 20, ancre: 'milieu', tMax: 13 }), { fixe: true }),
    photos: (c) => cadreP(c, 'En images', (x, y, l, h) => mosaique(c, x, y, l, h, 3, false), { fixe: true,
      suite: [lpv(c, 'texte', 'Lieu, action, personnes photographiées.', { graisse: 400, taille: 9.5, interligne: 1.35, couleur: c.S.T, nom: 'Légende', h0: 10, ecart: 4 })] }),
    temoignage(c, n, E) {
      const S = c.S, W = c.W, H = c.H, i = E.photo(), d = Math.min(52, H * 0.46), ci = specsCitation(c, { couleur: S.T, taille: 17 }), yR = (H - d) / 2 + (detN(c, i) ? d * 0.1 : 0);
      return { fond: 'blanc', elements: [F(c.bande(0, H, aplat(c, 160, { nom: 'Fond', cyan: false }))), ...rondN(c, i, 14, yR, d, S.A),
        ...c.pile('citation', 14 + d + 14, 12, W - d - 28 - 12, H - 29, 'milieu', [ci.texte, c.r.filet({ fond: S.M, ecart: 5 }), ci.auteur]), ...folioP(c, S.T)] };
    },
    points: (c) => cadreP(c, 'Les points clés', (x, y, l, h) => c.pile('t', x, y, l, h, 'milieu', [listeP(c, 'Un premier atout, en une ligne<br>Un deuxième atout, en une ligne<br>Un troisième atout, en une ligne<br>Un quatrième atout, en une ligne')]), { fixe: true,
      suite: [lpv(c, 'message', 'Un message à retenir', { police: 'roustel', taille: 15, interligne: 1.1, couleur: c.S.T, nom: 'Message', h0: 9, ecart: 5 })] }),
    etapes: (c) => cadreP(c, 'Les étapes', (x, y, l, h) => {
      const S = c.S, { L, propre } = lignesPage(c, 'etapes', EX_ETAPES, 6), hE = Math.min(24, h / L.length), y0 = y + (h - hE * L.length) / 2, d = Math.min(12, hE * 0.66);
      return [...(L.length > 1 ? [c.f(x + d / 2 - 0.4, y0 + hE / 2, 0.8, hE * (L.length - 1), { fond: pale(S), nom: 'Fil des étapes' })] : []), ...L.flatMap(([a, b], i) => [
        c.f(x, y0 + i * hE + (hE - d) / 2, d, d, { forme: 'ellipse', fond: i % 2 ? S.P : S.A, nom: 'Pastille étape ' + (i + 1) }),
        c.t(x, y0 + i * hE + (hE - d) / 2, d, d, { graisse: 800, taille: d * 1.4, couleur: i % 2 ? S.T : surAccent(S, false), align: 'center', valign: 'middle', html: String(i + 1), nom: 'Numéro étape ' + (i + 1) }),
        c.t(x + d + 5, y0 + i * hE + 0.5, l - d - 5, hE - 1, { graisse: 400, taille: 12.5, interligne: 1.25, couleur: 'gris-texte', accent: S.E, valign: 'middle', html: '<b>' + a + '</b>' + (b ? '<br>' + b : ''), nom: 'Étape ' + (i + 1), auto: true, exemple: !propre, derive: 'etapes', ligne: { k: c.lpp + 'etapes', rang: i } })])];
    }, { fixe: true }),
    faq: (c) => cadreP(c, 'Questions fréquentes', (x, y, l, h) => { const S = c.S, { L, propre } = lignesPage(c, 'faq', EX_FAQ, 5);
      return c.pile('t', x, y, l, h, 'milieu', L.flatMap(([q, r], i) => [{ graisse: 800, taille: 12, interligne: 1.2, couleur: S.E, html: q, nom: 'Question ' + (i + 1), auto: true, grandir: 1.25, grandirLibre: true, exemple: !propre, derive: 'faq', ligne: { k: c.lpp + 'faq', rang: i, part: 0 }, h0: 6, ecart: i ? 4.5 : 0 },
        { graisse: 400, taille: 11, interligne: 1.3, couleur: 'gris-texte', accent: S.E, grandir: 1.25, grandirLibre: true, html: r, nom: 'Réponse ' + (i + 1), auto: true, exemple: !propre, derive: 'faq', ligne: { k: c.lpp + 'faq', rang: i, part: 1 }, h0: 7, ecart: 1 }])); }, { fixe: true }),
    infos: (c) => cadreP(c, 'Infos pratiques', (x, y, l, h) => { const S = c.S, q = c.qr ? 24 : 0, hK = Math.min(38, h * 0.42);
      return [...c.pile('t', x, y, l, h - hK - 5, 'milieu', [courant(c, lpv(c, 'texte', 'Horaires, accès, accessibilité, inscription, financement.', { ecart: 0 }))]),
        c.f(x, y + h - hK, l, hK, { fond: pale(S), arrondi: 5, nom: 'Encadré contacts' }),
        ...c.pile('contacts', x + 6, y + h - hK + 3, l - 12 - (q ? q + 5 : 0), hK - 6, 'milieu', [{ graisse: 800, taille: 12, couleur: S.E, html: 'Nous contacter', nom: 'Appel', auto: true, h0: 6 },
          { graisse: 600, taille: 8.5, interligne: 1.3, couleur: S.E, html: coordonnees(c.p), champ: 'contact', nom: 'Coordonnées', auto: true, h0: 12, ecart: 2 }]),
        ...(q ? [QR({ x: c.X(x + l - 6 - q), y: c.Y(y + h - hK + (hK - q) / 2), l: c.m(q), h: c.m(q), texte: c.p.qr, couleur: 'bleu-nuit', fond: 'blanc', champ: 'qr' })] : [])]; }, { fixe: true }),
    ouverture(c, n, E) {
      const S = c.S, W = c.W, H = c.H, k = E.partie(), ln = W * 0.36;
      return { fond: 'blanc', elements: [F(c.bande(0, H, aplat(c, 160, { nom: 'Fond' }))),
        c.t(12, H * 0.5 - 28, ln, 56, { graisse: 800, taille: 120, interligne: 1, couleur: S.M, valign: 'middle', html: String(k).padStart(2, '0'), nom: 'Numéro de partie', auto: true }),
        ...c.pile('p', 12 + ln + 6, 14, W - ln - 30, H - 32, 'milieu', [c.r.filet({ l: 30, h: 2.2, fond: S.M }),
          lpv(c, 'titre', 'Titre de la partie', { graisse: 800, taille: 28, interligne: 1.05, couleur: S.T, nom: 'Titre de la partie', equilibre: true, h0: 14, ecart: 4 }),
          lpv(c, 'texte', 'Une phrase pour annoncer la suite.', { graisse: 500, taille: 12, interligne: 1.35, couleur: S.T, nom: 'Introduction', h0: 12, ecart: 4 })]), ...folioP(c, S.T)] };
    },
    vierge: (c) => ({ fond: 'blanc', elements: folioP(c) })
  };
  const EX_ETAPES = ['Je prends contact | Un conseiller répond à mes questions', 'Je construis mon projet | Nous définissons ensemble mon parcours', 'Je me forme | Je suis la formation, en centre ou en entreprise', 'J’obtiens ma certification | Je valorise mes compétences'];
  const EX_FAQ = ['Qui peut en bénéficier ? | Précisez le public concerné et les conditions d’accès.', 'Combien de temps dure le parcours ? | Indiquez la durée moyenne et le rythme.', 'Qui contacter ? | Donnez le nom du service ou de la personne à joindre.'];
  function lignesPage(c, k, ex, max) {
    const lp = c.lp || {}, propre = !!texteNu(lp[k]).trim();
    return { propre, L: (propre ? lignesHtml(lp[k]) : ex).slice(0, max).map(t => { const i = t.indexOf('|'); return i >= 0 ? [t.slice(0, i).trim(), t.slice(i + 1).trim()] : [t, '']; }) };
  }
  const CHAMPS_PROPRES = /^(texte|accroche|citation|auteur|date|lieu|photo\d?)$/;   // champs partagés dans un livret, propres à la page ici
  /* Une page ajoutée. x : { id, modele, contenu } · i : rang dans p.pagesPlus · n : numéro de page · total : nombre de pages du support */
  function pageAjoutee(format, p, v, x, i, n, total, partie) {
    const f = G.FORMATS[format], k = f.k, W = f.l / k, H = f.h / k, C = x.contenu || {}, pref = 'pp' + i + '.', paysage = f.l > f.h;
    const B = [...new Set((PHOTOS[p.dispositif] || []).concat(PHOTOS.defaut))].filter(y => y !== (p.photo || {}).photo), ph = (j) => C['photo' + (j ? j + 1 : '')] || { photo: B[(i + j) % B.length], detouree: true };
    const q = Object.assign({}, p, { photo: ph(0), photos: [ph(1), ph(2), ph(3)] });
    for (const y of ['chiffres', 'programme', 'citation', 'auteur', 'accroche', 'date', 'lieu']) q[y] = C[y] || '';
    const c = contexte(Object.assign({ k, W, H, Hp: H, lp: C, lpp: pref, n }, baseDe(q, v), { inv: false }));
    const E = { photo: () => 0, partie: () => partie || 1 };
    const pg = x.modele === 'vierge' && !paysage ? { fond: 'blanc', elements: folio(c, n) } : (paysage ? PLP : PL)[x.modele](c, n, E);
    pg.piles = c.piles; pg.modele = x.modele; pg.cle = 'pp:' + x.id; pg.plus = i;
    pg.libelle = (n === 2 && total === 2 ? 'Verso · ' : '') + PAGES_AJOUT[x.modele];
    if (total <= 2) pg.elements = pg.elements.filter(e => e.derive !== 'folio' && e.nom !== 'Titre courant');   // un simple recto verso n'est pas numéroté
    for (const e of pg.elements) {
      e.gen = true;
      if (e.liste) e.pref = pref;
      if (e.champ === 'texte') Object.assign(e, { html: FAUX, exemple: true });   // jamais le texte de la couverture
      if (CHAMPS_PROPRES.test(e.champ || '')) e.champ = pref + e.champ;
      if (e.champ === pref + 'accroche' && !texteNu(e.html).trim()) e.html = '';
    }
    return pg;
  }
  function pagesAjoutees(format, p, v, propres) {
    const L = pagesPlusDe(format, p), total = propres + L.length; let partie = 0;
    return L.map((x, j) => pageAjoutee(format, p, v, x, p.pagesPlus.indexOf(x), propres + j + 1, total, x.modele === 'ouverture' ? ++partie : 0));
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
  function pages(format, p, v) { const L = pagesBrutes(format, p, v); return relief(L.concat(pagesAjoutees(format, p, v, L.length)), v); }
  /* Réglages communs à toutes les compositions d'une variante */
  function baseDe(p, v) {
    const O = window.ORIGINAUX, tex = O && O.medias && O.medias.some(m => m.id === 'kit-2026/lignes') ? 'kit-2026/lignes' : null;
    return { p, S: schemaDe(v), g: DEGRADES[v.degrade] ? v.degrade : 'doux', texture: tex, inv: !!v.inv, detouree: !p.photo || p.photo.detouree !== false };
  }
  function pagesBrutes(format, p, v) {
    const f = G.FORMATS[format] || G.FORMATS['affiche-A3'], S = schemaDe(v), dispo = layoutsDe(format);
    const compo = COMPOS[dispo[v.layout] ? v.layout : Object.keys(dispo)[0]];
    const base = baseDe(p, v);
    const marquer = (pg) => { pg.elements.forEach(e => { e.gen = true; }); return pg; };
    if (f.type === 'livret') return livret(f, p, v, base, compo);
    if (f.type === 'fiche') return ficheProduit(f, p, v, base);
    if (f.type === 'voeux') return carteVoeux(f, p, v, base);
    if (f.type === 'catalogue') return catalogueFormation(f, p, v, base, compo);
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
    const r = alea(graine), tout = [], hors = !!(o && o.hors), voeux = familleDe(o && o.format) === 'voeux';
    // cartes de vœux : jeux bleus et or d'abord (ceux des cartes existantes), pas d'aplat orange ni clair en bande pleine
    const schemas = Object.keys(SCHEMAS).filter(k => !SCHEMAS[k].libre && (hors || !SCHEMAS[k].hc) && (voeux ? !['orange', 'cyan'].includes(k) : !SCHEMAS[k].voeux));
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
    // catalogue : la mise en page des fiches intérieures varie aussi d'une proposition à l'autre
    const fiches = Object.keys(COMPOS_FICHE), cat = o && G.FORMATS[o.format] && G.FORMATS[o.format].type === 'catalogue', f0 = Math.floor(r() * fiches.length);
    return choix.map((v, i) => { const S = SCHEMAS[v.schema], L = S.cyan ? styles.concat('cyan', 'cyan') : styles; return Object.assign({ degrade: L[Math.floor(r() * L.length)] }, cat ? { fiche: fiches[(f0 + i) % fiches.length] } : {}, v); });
  }
  function photoParDefaut(dispositif, graine) {
    const L = PHOTOS[dispositif] || PHOTOS.defaut; return L[Math.floor(alea(graine)() * L.length)];
  }

  window.GENERATEUR = { PAGES_AJOUT, pagesMax, pagesPlusDe, pageAjoutee, LIVRET_MAX, COMPOS_VOEUX, anneeDe, PAGES_LIVRET, planLivret, pagesLivret, LISTES, liste, lignesHtml, dateDecoupee, texteNu, SCHEMAS, LAYOUTS, DEGRADES, PHOTOS, pages, proposer, photoParDefaut, alea, schemaDe, schemaLibre, couleursDe, contraste, familleDe, layoutsDe, signaturePied, listePartenaires, mesurerPartenaires, dispositionPartenaires, XBLOC, CHAMPS_FICHE, INFOS_FICHE, modulesDe, formationsDe, planCatalogue, COMPOS_FICHE };
})();
