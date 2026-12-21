/* Gabarits du Créateur de support de communication (GIP FCIP).
 *
 * Unités : millimètres depuis le coin haut gauche du FORMAT FINI (hors fonds perdus).
 * Une valeur négative ou dépassant le format déborde dans les fonds perdus (5 mm).
 * Tailles de texte en points (pt). Couleurs : noms de la palette (voir COULEURS dans app.js).
 *
 * Rôles verrouillés : « blocmarque » et « logo » sont placés par le gabarit
 * et protégés contre les déplacements accidentels (déverrouillables dans l'inspecteur).
 */
(function () {
  'use strict';

  /* ----- Pictogrammes ajoutés pour les fiches produits (dessinés pour l'outil, en masque comme ceux du kit) ----- */
  const PICTOS_PLUS = {
    'Horloge': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="41" fill="none" stroke="#000" stroke-width="10"/><path d="M45 23h10v26.5l17.5 11.2-5.4 8.4L45 55z"/></svg>',
    'Accessibilité': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#000" stroke-width="7"/><circle cx="50" cy="26" r="7.5"/><path d="M23 37.5l27 5.5 27-5.5 1.8 7.2L59 50v14.5l9.5 19.6-7.2 3.3L50 67.6 38.7 87.4l-7.2-3.3L41 64.5V50l-19.8-5.3z"/></svg>'
  };
  if (window.ASSETS && Array.isArray(window.ASSETS.icones)) for (const [nom, svg] of Object.entries(PICTOS_PLUS))
    if (!window.ASSETS.icones.some(i => i.nom === nom)) window.ASSETS.icones.push({ id: 'plus-' + nom, nom, couleur: 'nommee', src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), w: 100, h: 100 });

  /* ----- Formats ----- */
  /* k : échelle de composition (1 = corps de texte d'un A5) · type : 'simple' (une page), 'rv' (recto verso), 'depliant'
     fp : fonds perdus en mm (0 pour les supports d'écran) · px : largeur native en pixels (écran, mail)
     basLibre : hauteur en mm à laisser sans texte en bas (pied d'un kakémono) · dpiMin : résolution minimale des photos */
  const FORMATS = {
    'affiche-A3': { nom: 'Affiche A3', court: 'Affiche A3', detail: '297 × 420 mm · une page', groupe: 'Imprimés', l: 297, h: 420, k: 2, type: 'simple', pages: 1, pli: null, libellesPages: ['Affiche'] },
    'affiche-A4': { nom: 'Affiche A4', court: 'Affiche A4', detail: '210 × 297 mm · une page', groupe: 'Imprimés', l: 210, h: 297, k: 1.414, type: 'simple', pages: 1, pli: null, libellesPages: ['Affiche'] },
    'affiche-A2': { nom: 'Affiche A2', court: 'Affiche A2', detail: '420 × 594 mm · une page', groupe: 'Imprimés', l: 420, h: 594, k: 2.828, type: 'simple', pages: 1, pli: null, dpiMin: 110, libellesPages: ['Affiche'] },
    'flyer-A5': { nom: 'Flyer A5 recto-verso', court: 'Flyer A5', detail: '148 × 210 mm · recto verso', groupe: 'Imprimés', l: 148, h: 210, k: 1, type: 'rv', pages: 2, pli: null, libellesPages: ['Recto', 'Verso'] },
    'flyer-DL': { nom: 'Flyer DL recto-verso (10 × 21 cm)', court: 'Flyer DL', detail: '100 × 210 mm · recto verso', groupe: 'Imprimés', l: 100, h: 210, k: 0.88, type: 'rv', pages: 2, pli: null, libellesPages: ['Recto', 'Verso'] },
    'depliant-A5': { nom: 'Dépliant A5 (A4 plié en deux)', court: 'Dépliant A5', detail: 'A4 plié en deux · 4 pages', groupe: 'Imprimés', l: 297, h: 210, k: 1, type: 'depliant', pages: 2, pli: 148.5,
      libellesPages: ['Extérieur : dos à gauche, couverture à droite', 'Intérieur : pages 2 et 3'] },
    'livret-A5': { nom: 'Livret A5 (4 à 16 pages)', court: 'Livret A5', detail: '148 × 210 mm · 4, 8, 12 ou 16 pages', groupe: 'Imprimés', l: 148, h: 210, k: 1, type: 'livret', pages: 8, pli: null, libellesPages: ['Couverture'] },
    'livret-A4': { nom: 'Livret A4 (4 à 16 pages)', court: 'Livret A4', detail: '210 × 297 mm · 4, 8, 12 ou 16 pages', groupe: 'Imprimés', l: 210, h: 297, k: 1.414, type: 'livret', pages: 8, pli: null, libellesPages: ['Couverture'] },
    'affichette-A4-paysage': { nom: 'Affichette A4 paysage', court: 'A4 paysage', detail: '297 × 210 mm · une page', groupe: 'Imprimés', l: 297, h: 210, k: 1.5, type: 'simple', pages: 1, pli: null, libellesPages: ['Affichette'] },
    'carton-DL': { nom: 'Carton d’invitation (21 × 10 cm)', court: 'Carton d’invitation', detail: '210 × 100 mm · une page', groupe: 'Imprimés', l: 210, h: 100, k: 0.95, type: 'simple', pages: 1, pli: null, libellesPages: ['Carton'] },
    // d'après les cartes de vœux du GIP FCIP 2023 à 2026 : 210 × 100 mm, en-tête blanc de 37 mm et bande visuelle à fond perdu
    'carte-voeux': { nom: 'Carte de vœux (21 × 10 cm)', court: 'Carte de vœux', detail: '210 × 100 mm · recto, verso facultatif', groupe: 'Imprimés', l: 210, h: 100, k: 1, type: 'voeux', pages: 1, pli: null, libellesPages: ['Carte', 'Verso'] },
    'kakemono': { nom: 'Kakémono 85 × 200 cm', court: 'Kakémono', detail: '850 × 2000 mm · enrouleur', groupe: 'Imprimés', l: 850, h: 2000, k: 5.7, type: 'simple', pages: 1, pli: null, basLibre: 150, dpiMin: 60, libellesPages: ['Kakémono'] },
    'fiche-A4': { nom: 'Fiche produit de formation (A4)', court: 'Fiche produit', detail: '210 × 297 mm · recto, ou recto verso', groupe: 'Formations', l: 210, h: 297, k: 1.414, type: 'fiche', pages: 1, pli: null, libellesPages: ['Fiche', 'Verso'] },
    'catalogue-A4': { nom: 'Catalogue de formation (A4)', court: 'Catalogue de formation', detail: '210 × 297 mm · une page par formation', groupe: 'Formations', l: 210, h: 297, k: 1.414, type: 'catalogue', pages: 8, pli: null, libellesPages: ['Couverture'] },
    'ecran-16-9': { nom: 'Écran 16:9 (1920 × 1080 px)', court: 'Écran 16:9', detail: '1920 × 1080 px · diaporama, écran d’accueil', groupe: 'Écran et mail', l: 338.7, h: 190.52, k: 1.45, type: 'simple', pages: 1, pli: null, fp: 0, px: 1920, dpiMin: 72, libellesPages: ['Écran'] },
    'visuel-carre': { nom: 'Visuel carré (1080 × 1080 px)', court: 'Visuel carré', detail: '1080 × 1080 px · mail, intranet, écran', groupe: 'Écran et mail', l: 150, h: 150, k: 1, type: 'simple', pages: 1, pli: null, fp: 0, px: 1080, dpiMin: 72, libellesPages: ['Visuel'] },
    'banniere-mail': { nom: 'Bannière de mail (1200 × 400 px)', court: 'Bannière de mail', detail: '1200 × 400 px · en-tête de mail', groupe: 'Écran et mail', l: 210, h: 70, k: 0.84, type: 'simple', pages: 1, pli: null, fp: 0, px: 1200, dpiMin: 72, libellesPages: ['Bannière'] }
  };

  /* ----- Dispositifs : logo et coordonnées relevées dans les supports existants ----- */
  const DISPOSITIFS = {
    gip: { nom: 'GIP FCIP (général)', logo: 'gip-fcip',
      contact: 'GIP FCIP de l’académie de Reims\n17 boulevard de la Paix · CS 50033 · 51722 Reims Cedex\n03 26 61 20 74',
      site: 'www.gipfcip-reims.fr', qr: 'https://www.gipfcip-reims.fr' },
    cfa: { nom: 'CFA de l’académie de Reims', logo: 'gip-fcip-cfa',
      contact: 'GIP FCIP · CFA de l’académie de Reims\n17 boulevard de la Paix · CS 50033 · 51722 Reims Cedex\n03 26 61 20 74 · cfa@ac-reims.fr',
      site: 'cfa.gipfcip-reims.fr', qr: 'https://cfa.gipfcip-reims.fr' },
    dava: { nom: 'DAVA (VAE)', logo: 'gip-fcip-dava',
      contact: 'DAVA · 17 boulevard de la Paix · CS 50033 · 51722 Reims Cedex\n03 26 61 20 67 · dava@ac-reims.fr',
      site: 'dava.ac-reims.fr', qr: 'https://dava.ac-reims.fr' },
    cafoc: { nom: 'CAFOC', logo: 'gip-fcip-cafoc',
      contact: 'GIP FCIP · CAFOC de l’académie de Reims\n17 boulevard de la Paix · CS 50033 · 51722 Reims Cedex\n03 26 61 20 74',
      site: 'www.gipfcip-reims.fr', qr: 'https://www.gipfcip-reims.fr' },
    dabm: { nom: 'DABM', logo: 'gip-fcip-dabm',
      contact: 'GIP FCIP de l’académie de Reims\n17 boulevard de la Paix · CS 50033 · 51722 Reims Cedex\n03 26 61 20 74',
      site: 'www.gipfcip-reims.fr', qr: 'https://www.gipfcip-reims.fr' },
    pei: { nom: 'Pôle Europe et international', logo: 'gip-fcip',
      contact: 'GIP FCIP de l’académie de Reims\n17 boulevard de la Paix · CS 50033 · 51722 Reims Cedex\n03 26 61 20 74',
      site: 'www.gipfcip-reims.fr', qr: 'https://www.gipfcip-reims.fr' }
  };

  const BLOCS_MARQUE = {
    'bloc-marque-republique-francaise': 'République française',
    'bloc-marque-academie-de-reims': 'Académie de Reims (réservé au rectorat)',
    'bloc-marque-region-academique-grand-est': 'Région académique Grand Est (réservé au rectorat)'
  };
  // Proportions largeur / hauteur des fichiers du kit
  const RATIOS = {
    'gip-fcip-cafoc': 694 / 399, 'gip-fcip-dabm': 693 / 399, 'reseau-greta': 684 / 405,
    'bloc-marque-republique-francaise': 285.36 / 247.68,
    'bloc-marque-academie-de-reims': 481.54 / 478.04,
    'bloc-marque-region-academique-grand-est': 1.6,
    'gip-fcip': 160.68 / 67.15, 'gip-fcip-blanc': 160.68 / 67.15,
    'gip-fcip-cfa': 335.66 / 189.18, 'gip-fcip-dava': 228.68 / 130.1
  };

  /* ----- Petites fabriques d'éléments ----- */
  let n = 0;
  const id = () => 'e' + Date.now().toString(36) + (n++).toString(36);
  const T = (o) => Object.assign({ id: id(), type: 'texte', police: 'marianne', graisse: 400, taille: 12, interligne: 1.2,
    couleur: 'bleu', accent: 'orange', align: 'left', valign: 'top', majuscules: false, italique: false,
    fond: null, arrondi: 0, marge: 0, opacite: 1, rotation: 0 }, o);
  const F = (o) => Object.assign({ id: id(), type: 'forme', forme: 'rect', fond: 'bleu', fond2: null, angle: 90,
    arrondi: 0, bordure: null, epaisseur: 0, opacite: 1, rotation: 0 }, o);
  const IMG = (o) => Object.assign({ id: id(), type: 'image', src: null, photo: null, masque: 'rect', arrondi: 0,
    zoom: 1, dx: 0, dy: 0, bordure: null, epaisseur: 0, fond: null, opacite: 1, rotation: 0 }, o);
  const ICO = (o) => Object.assign({ id: id(), type: 'icone', icone: 'Coche', couleur: 'orange', opacite: 1, rotation: 0 }, o);
  const QR = (o) => Object.assign({ id: id(), type: 'qr', texte: 'https://www.gipfcip-reims.fr', couleur: 'bleu', fond: 'blanc', opacite: 1, rotation: 0 }, o);
  const LOGO = (o) => Object.assign({ id: id(), type: 'logo', role: 'logo', variante: 'couleur', verrou: true, opacite: 1, rotation: 0 }, o);
  const BLOC = (x, y, l) => LOGO({ role: 'blocmarque', x, y, l, h: null });
  const V = (o) => Object.assign({ id: id(), type: 'vecteur', opacite: 1, rotation: 0, couleurs: {} }, o);

  const lignes = (t) => String(t || '').split('\n').filter(Boolean).join('<br>');

  /* ----- Gabarits ----- */
  const GABARITS = [

    /* 1. Affiche A3 « Vague » : en-tête blanc, vague, corps bleu (bandeau GIP, dépliant CFA) */
    { id: 'affiche-vague', format: 'affiche-A3', nom: 'Affiche « Vague »',
      description: 'En-tête blanc avec bloc-marque et logo, vague, corps bleu, photo ronde, pied de contact.',
      inspire: 'Bandeau GIP FCIP v1.2, dépliant CFA',
      creer(p) {
        return [{ fond: 'bleu', elements: [
          F({ forme: 'vague-bas', x: -5, y: 92, l: 307, h: 46, fond: 'orange', nom: 'Liseré orange' }),
          F({ x: -5, y: -5, l: 307, h: 95, fond: 'blanc', nom: 'En-tête blanc' }),
          F({ forme: 'vague-bas', x: -5, y: 88, l: 307, h: 46, fond: 'blanc', nom: 'Vague' }),
          BLOC(16, 14, 40),
          LOGO({ x: 214, y: 18, l: 68 }),
          T({ x: 16, y: 62, l: 265, h: 22, police: 'roustel', taille: 44, couleur: 'bleu', html: p.accroche, nom: 'Accroche' }),
          T({ x: 16, y: 150, l: 265, h: 58, graisse: 800, taille: 66, interligne: 1.02, couleur: 'blanc', majuscules: true, html: p.titre, nom: 'Titre' }),
          T({ x: 16, y: 214, l: 190, h: 16, graisse: 700, taille: 26, couleur: 'blanc', fond: 'orange', arrondi: 8, marge: 3, valign: 'middle', html: p.sousTitre, nom: 'Sous-titre' }),
          T({ x: 16, y: 246, l: 140, h: 100, graisse: 400, taille: 17, interligne: 1.35, couleur: 'blanc', accent: 'orange-clair', html: p.texte, nom: 'Texte' }),
          F({ forme: 'ellipse', x: 166, y: 236, l: 118, h: 118, fond: 'bleu-pale', bordure: 'orange', epaisseur: 2.5, nom: 'Cercle photo' }),
          IMG({ x: 166, y: 216, l: 118, h: 138, masque: 'rect', photo: 'AdobeStock_686030122', zoom: 1, nom: 'Photo' }),
          F({ x: 10, y: 362, l: 277, h: 48, fond: 'blanc', arrondi: 6, nom: 'Pied' }),
          T({ x: 18, y: 368, l: 190, h: 36, graisse: 500, taille: 12.5, interligne: 1.35, couleur: 'bleu', valign: 'middle', html: lignes(p.contact), nom: 'Coordonnées' }),
          T({ x: 175, y: 367, l: 70, h: 12, police: 'roustel', taille: 22, couleur: 'orange', align: 'right', html: 'Nous rejoindre', nom: 'Appel' }),
          T({ x: 175, y: 382, l: 70, h: 18, graisse: 700, taille: 12, couleur: 'bleu', align: 'right', valign: 'top', html: p.site, nom: 'Site' }),
          QR({ x: 250, y: 366, l: 40, h: 40, texte: p.qr })
        ] }];
      } },

    /* 2. Affiche A3 « Portrait » : grand visage détouré sur aplat, titre massif (affiche CFP) */
    { id: 'affiche-portrait', format: 'affiche-A3', nom: 'Affiche « Portrait »',
      description: 'Grande photo détourée sur aplat, titre massif en bas, encadré d’infos et date.',
      inspire: 'Affiche A3 Devenez CFP 2024 et 2025',
      creer(p) {
        return [{ fond: 'indigo', fond2: 'lavande', angle: 160, elements: [
          IMG({ x: 18, y: 8, l: 279, h: 300, photo: 'AdobeStock_686481799', nom: 'Portrait' }),
          F({ x: -5, y: -5, l: 62, h: 64, fond: 'blanc', arrondi: 0, nom: 'Cartouche bloc-marque' }),
          BLOC(10, 9, 38),
          LOGO({ x: 222, y: 12, l: 62, variante: 'blanc' }),
          T({ x: 14, y: 258, l: 270, h: 60, graisse: 800, taille: 72, interligne: 1, couleur: 'blanc', majuscules: true, valign: 'bottom',
            accent: 'blanc', accentStyle: 'surligne', accentTexte: 'indigo', html: p.titre, nom: 'Titre' }),
          T({ x: 14, y: 320, l: 270, h: 26, graisse: 800, taille: 26, interligne: 1.05, couleur: 'blanc', majuscules: true, html: p.sousTitre, nom: 'Sous-titre' }),
          F({ x: -5, y: 352, l: 307, h: 73, fond: 'bleu-nuit', nom: 'Bandeau bas' }),
          T({ x: 14, y: 358, l: 150, h: 44, graisse: 400, taille: 12.5, interligne: 1.35, couleur: 'blanc', accent: 'orange-clair', valign: 'middle', html: p.texte, nom: 'Infos' }),
          T({ x: 172, y: 358, l: 70, h: 14, graisse: 800, taille: 16, couleur: 'blanc', fond: 'orange', arrondi: 7, marge: 2, align: 'center', valign: 'middle', html: p.date, nom: 'Date' }),
          T({ x: 172, y: 376, l: 70, h: 30, graisse: 500, taille: 9.5, interligne: 1.3, couleur: 'blanc', html: lignes(p.contact), nom: 'Coordonnées' }),
          QR({ x: 248, y: 360, l: 36, h: 36, texte: p.qr, couleur: 'bleu-nuit', fond: 'blanc' })
        ] }];
      } },

    /* 3. Flyer A5 recto-verso « Vague » */
    { id: 'flyer-vague', format: 'flyer-A5', nom: 'Flyer « Vague »',
      description: 'Recto : couverture avec vague, titre et photo. Verso : rubriques en cartouches, contacts et QR code.',
      inspire: 'Flyer VAE 2025, dépliant CFA',
      creer(p) {
        return [
          { fond: 'bleu', elements: [
            F({ x: -5, y: -5, l: 158, h: 42, fond: 'blanc', nom: 'En-tête blanc' }),
            F({ forme: 'vague-bas', x: -5, y: 35, l: 158, h: 24, fond: 'blanc', nom: 'Vague' }),
            BLOC(8, 7, 22),
            LOGO({ x: 104, y: 9, l: 36 }),
            T({ x: 8, y: 33, l: 132, h: 12, police: 'roustel', taille: 22, couleur: 'bleu', html: p.accroche, nom: 'Accroche' }),
            T({ x: 9, y: 66, l: 130, h: 30, graisse: 800, taille: 30, interligne: 1.02, couleur: 'blanc', majuscules: true, html: p.titre, nom: 'Titre' }),
            T({ x: 9, y: 99, l: 100, h: 10, graisse: 700, taille: 14, couleur: 'blanc', fond: 'orange', arrondi: 5, marge: 2, valign: 'middle', html: p.sousTitre, nom: 'Sous-titre' }),
            F({ forme: 'ellipse', x: 44, y: 120, l: 66, h: 66, fond: 'bleu-pale', bordure: 'orange', epaisseur: 1.6, nom: 'Cercle photo' }),
            IMG({ x: 44, y: 106, l: 66, h: 80, photo: 'AdobeStock_686051846', nom: 'Photo' }),
            T({ x: 8, y: 192, l: 132, h: 12, graisse: 500, taille: 8, interligne: 1.3, couleur: 'blanc', align: 'center', valign: 'middle', html: lignes(p.contact), nom: 'Coordonnées' })
          ] },
          { fond: 'blanc', elements: [
            F({ x: -5, y: -5, l: 158, h: 22, fond: 'bleu', nom: 'Bandeau haut' }),
            F({ forme: 'vague-haut', x: -5, y: 15, l: 158, h: 14, fond: 'bleu', nom: 'Vague' }),
            T({ x: 8, y: 30, l: 80, h: 10, graisse: 700, taille: 14, couleur: 'blanc', fond: 'orange', arrondi: 4.5, marge: 2, valign: 'middle', html: 'Qui sommes-nous ?', nom: 'Rubrique 1' }),
            T({ x: 8, y: 42, l: 132, h: 32, graisse: 400, taille: 9.5, interligne: 1.35, couleur: 'gris-texte', accent: 'bleu', html: p.texte, nom: 'Texte 1' }),
            T({ x: 8, y: 78, l: 80, h: 10, graisse: 700, taille: 14, couleur: 'blanc', fond: 'bleu', arrondi: 4.5, marge: 2, valign: 'middle', html: 'Les étapes', nom: 'Rubrique 2' }),
            ICO({ x: 8, y: 92, l: 10, h: 10, icone: 'Coche', couleur: 'orange' }),
            T({ x: 21, y: 92, l: 119, h: 10, graisse: 500, taille: 9.5, couleur: 'bleu', valign: 'middle', html: '<b>1.</b> Je prends contact avec un conseiller', nom: 'Étape 1' }),
            ICO({ x: 8, y: 106, l: 10, h: 10, icone: 'Document', couleur: 'orange' }),
            T({ x: 21, y: 106, l: 119, h: 10, graisse: 500, taille: 9.5, couleur: 'bleu', valign: 'middle', html: '<b>2.</b> Nous construisons mon parcours', nom: 'Étape 2' }),
            ICO({ x: 8, y: 120, l: 10, h: 10, icone: 'Diplômé', couleur: 'orange' }),
            T({ x: 21, y: 120, l: 119, h: 10, graisse: 500, taille: 9.5, couleur: 'bleu', valign: 'middle', html: '<b>3.</b> J’obtiens ma certification', nom: 'Étape 3' }),
            F({ x: 8, y: 140, l: 132, h: 44, fond: 'bleu-pale', arrondi: 4, nom: 'Encadré contact' }),
            T({ x: 13, y: 144, l: 88, h: 10, police: 'roustel', taille: 18, couleur: 'bleu', html: 'Contactez-nous !', nom: 'Appel' }),
            T({ x: 13, y: 156, l: 88, h: 25, graisse: 500, taille: 8.5, interligne: 1.35, couleur: 'bleu', html: lignes(p.contact), nom: 'Coordonnées' }),
            QR({ x: 106, y: 145, l: 30, h: 30, texte: p.qr }),
            T({ x: 100, y: 176, l: 42, h: 6, graisse: 700, taille: 7, couleur: 'bleu', align: 'center', html: p.site, nom: 'Site' }),
            BLOC(8, 184, 20),
            LOGO({ x: 112, y: 186, l: 28 })
          ] }
        ];
      } },

    /* 4. Dépliant A5 (A4 paysage plié) — extérieur + intérieur */
    { id: 'depliant-vague', format: 'depliant-A5', nom: 'Dépliant « Guide »',
      description: 'Couverture à droite, contacts au dos, intérieur en deux pages avec chiffres clés et rubriques.',
      inspire: 'Dépliant CFA « L’apprentissage, le guide »',
      creer(p) {
        const X = 148.5; // pli
        return [
          { fond: 'bleu', fond2: 'bleu-nuit', angle: 200, elements: [
            // Couverture (moitié droite)
            F({ x: X, y: -5, l: 153.5, h: 40, fond: 'blanc', nom: 'En-tête couverture' }),
            F({ forme: 'vague-bas', x: X, y: 33, l: 153.5, h: 22, fond: 'blanc', nom: 'Vague couverture' }),
            BLOC(X + 9, 7, 22),
            LOGO({ x: X + 104, y: 9, l: 36 }),
            T({ x: X + 9, y: 58, l: 130, h: 34, graisse: 800, taille: 34, interligne: 1, couleur: 'blanc', align: 'center', valign: 'bottom', html: p.titre, nom: 'Titre' }),
            T({ x: X + 9, y: 94, l: 130, h: 10, graisse: 300, taille: 15, couleur: 'blanc', align: 'center', html: p.sousTitre, nom: 'Sous-titre' }),
            T({ x: X + 9, y: 105, l: 130, h: 12, police: 'roustel', taille: 20, couleur: 'orange-clair', align: 'center', html: p.accroche, nom: 'Accroche' }),
            F({ x: X + 14, y: 128, l: 120, h: 48, fond: 'orange', arrondi: 24, nom: 'Pilule photo' }),
            IMG({ x: X + 14, y: 120, l: 120, h: 56, photo: 'AdobeStock_832322268', zoom: 1, nom: 'Photo' }),
            T({ x: X + 19, y: 185, l: 110, h: 10, graisse: 700, taille: 12, couleur: 'bleu', fond: 'blanc', arrondi: 5, marge: 2, align: 'center', valign: 'middle', html: p.public, nom: 'Publics' }),
            // Dos (moitié gauche)
            F({ x: -5, y: 22, l: 24, h: 16, fond: 'orange', nom: 'Départ cartouche' }),
            T({ x: 8, y: 22, l: 109, h: 16, graisse: 800, taille: 22, couleur: 'blanc', fond: 'orange', arrondi: 8, marge: 3, valign: 'middle', html: 'Une question ?', nom: 'Une question' }),
            ICO({ x: 101, y: 22, l: 15, h: 15, icone: 'Interrogation', couleur: 'blanc' }),
            T({ x: 8, y: 42, l: 128, h: 8, police: 'roustel', taille: 15, couleur: 'blanc', html: 'Contactez votre conseiller !', nom: 'Appel' }),
            F({ x: 8, y: 56, l: 92, h: 44, fond: 'blanc', arrondi: 4, nom: 'Encadré contacts' }),
            T({ x: 12, y: 59, l: 85, h: 38, graisse: 600, taille: 9.5, interligne: 1.45, couleur: 'bleu', valign: 'middle', html: lignes(p.contact), nom: 'Coordonnées' }),
            QR({ x: 106, y: 58, l: 32, h: 32, texte: p.qr, couleur: 'bleu', fond: 'blanc' }),
            T({ x: 102, y: 92, l: 40, h: 6, graisse: 600, taille: 7, couleur: 'blanc', align: 'center', html: 'Trouvez votre formation', nom: 'Légende QR' }),
            T({ x: 8, y: 112, l: 128, h: 12, graisse: 700, taille: 13, couleur: 'blanc', html: 'Rejoignez-nous sur <mark>LinkedIn</mark>', nom: 'Réseaux' }),
            ICO({ x: 8, y: 128, l: 12, h: 12, icone: 'LinkedIn', couleur: 'blanc' }),
            F({ x: -5, y: 166, l: 132, h: 24, fond: 'bleu-nuit', arrondi: 0, nom: 'Bandeau adresse' }),
            T({ x: 8, y: 168, l: 118, h: 20, graisse: 600, taille: 8.5, interligne: 1.3, couleur: 'blanc', valign: 'middle', html: lignes(p.contact), nom: 'Adresse' }),
            T({ x: 8, y: 196, l: 128, h: 6, graisse: 400, taille: 7, couleur: 'blanc', html: 'Ne pas jeter sur la voie publique', nom: 'Mention' })
          ] },
          { fond: 'bleu', elements: [
            // Page 2 (gauche)
            T({ x: 10, y: 10, l: 110, h: 13, graisse: 800, taille: 18, couleur: 'blanc', fond: 'orange', arrondi: 6.5, marge: 3, align: 'center', valign: 'middle', html: 'Qui sommes-nous ?', nom: 'Rubrique 1' }),
            T({ x: 10, y: 28, l: 128, h: 40, graisse: 400, taille: 10.5, interligne: 1.4, couleur: 'blanc', accent: 'orange-clair', html: p.texte, nom: 'Texte 1' }),
            T({ x: 10, y: 74, l: 128, h: 8, graisse: 700, taille: 11, couleur: 'blanc', html: 'Quelques chiffres :', nom: 'Chiffres titre' }),
            F({ x: 10, y: 84, l: 128, h: 32, fond: 'blanc', arrondi: 4, nom: 'Encadré chiffres' }),
            T({ x: 12, y: 86, l: 40, h: 16, graisse: 800, taille: 26, couleur: 'orange', align: 'center', html: '+400', nom: 'Chiffre 1' }),
            T({ x: 12, y: 103, l: 40, h: 11, graisse: 500, taille: 8, couleur: 'bleu', align: 'center', html: 'apprentis<br>en 2024', nom: 'Légende 1' }),
            T({ x: 54, y: 86, l: 40, h: 16, graisse: 800, taille: 26, couleur: 'orange', align: 'center', html: '93 %', nom: 'Chiffre 2' }),
            T({ x: 54, y: 103, l: 40, h: 11, graisse: 500, taille: 8, couleur: 'bleu', align: 'center', html: 'de satisfaction<br>en 2024', nom: 'Légende 2' }),
            T({ x: 96, y: 86, l: 40, h: 16, graisse: 800, taille: 26, couleur: 'orange', align: 'center', html: '86,7 %', nom: 'Chiffre 3' }),
            T({ x: 96, y: 103, l: 40, h: 11, graisse: 500, taille: 8, couleur: 'bleu', align: 'center', html: 'de réussite<br>en 2024', nom: 'Légende 3' }),
            IMG({ x: 6, y: 122, l: 60, h: 83, photo: 'AdobeStock_584165597', nom: 'Photo' }),
            T({ x: 70, y: 132, l: 70, h: 12, graisse: 700, taille: 14, couleur: 'blanc', fond: 'orange', arrondi: 6, marge: 2, align: 'center', valign: 'middle', html: 'Tous les secteurs', nom: 'Cartouche' }),
            T({ x: 70, y: 148, l: 70, h: 40, graisse: 600, taille: 9, interligne: 1.45, couleur: 'blanc', html: 'Bâtiment · Industrie · Tertiaire · Hôtellerie · Restauration · Sanitaire et social · Logistique · Numérique', nom: 'Secteurs' }),
            // Page 3 (droite)
            T({ x: X + 10, y: 10, l: 128, h: 13, graisse: 800, taille: 18, couleur: 'blanc', align: 'center', valign: 'middle', html: 'Pour qui ?', nom: 'Rubrique 2' }),
            ICO({ x: X + 10, y: 32, l: 9, h: 9, icone: 'Flèche', couleur: 'orange' }),
            T({ x: X + 22, y: 31, l: 116, h: 22, graisse: 400, taille: 10, interligne: 1.35, couleur: 'blanc', html: '<b>Jeunes de 16 à 29 ans</b><br>Se former en alternance et obtenir un diplôme du CAP au BTS.', nom: 'Public 1' }),
            ICO({ x: X + 10, y: 60, l: 9, h: 9, icone: 'Flèche', couleur: 'orange' }),
            T({ x: X + 22, y: 59, l: 116, h: 22, graisse: 400, taille: 10, interligne: 1.35, couleur: 'blanc', html: '<b>Entreprises</b><br>Recruter et former un salarié en apprentissage.', nom: 'Public 2' }),
            ICO({ x: X + 10, y: 88, l: 9, h: 9, icone: 'Flèche', couleur: 'orange' }),
            T({ x: X + 22, y: 87, l: 116, h: 22, graisse: 400, taille: 10, interligne: 1.35, couleur: 'blanc', html: '<b>Lycées</b><br>Proposer des parcours mixés et sécurisés.', nom: 'Public 3' }),
            F({ x: X + 10, y: 150, l: 128, h: 46, fond: 'blanc', arrondi: 4, nom: 'Encadré' }),
            T({ x: X + 15, y: 153, l: 82, h: 11, police: 'roustel', taille: 18, couleur: 'orange', html: 'Pour plus de détails', nom: 'Appel' }),
            T({ x: X + 15, y: 166, l: 82, h: 26, graisse: 500, taille: 9, interligne: 1.35, couleur: 'bleu', html: 'Flashez le QR code ou consultez<br><b>' + p.site + '</b>', nom: 'Renvoi' }),
            QR({ x: X + 104, y: 155, l: 30, h: 30, texte: p.qr })
          ] }
        ];
      } }
  ];

  /* Gabarits « reproduction de l'original » (fichier originaux.js) */
  if (window.ORIGINAUX) for (const g of window.ORIGINAUX.gabarits) {
    GABARITS.push({ id: g.id, format: g.format, nom: g.nom, description: g.description, inspire: g.inspire, blocMarque: g.blocMarque, dispositif: g.dispositif, original: true,
      creer() { return JSON.parse(JSON.stringify(g.pages)).map(pg => (pg.elements.forEach(e => { e.id = id(); }), pg)); } });
  }

  window.GABARITS = { FORMATS, DISPOSITIFS, BLOCS_MARQUE, RATIOS, GABARITS, fabriques: { T, F, IMG, ICO, QR, LOGO, BLOC, V, lignes } };
})();
