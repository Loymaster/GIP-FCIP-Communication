/* Créateur de support de communication (GIP FCIP) : moteur d'édition, contrôles de charte et exports. */
(function () {
  'use strict';

  const A = window.ASSETS, G = window.GABARITS;
  const PX = 96 / 25.4;                 // pixels CSS par millimètre
  const PT = 25.4 / 72;                 // millimètres par point
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, attrs = {}, ...enfants) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'html') e.innerHTML = v;
      else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of enfants.flat()) if (c !== null && c !== undefined) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  };

  /* ================= Charte ================= */
  const CH = A.charte;
  const COULEURS = { blanc: { hex: '#FFFFFF', nom: 'Blanc' } };
  for (const [k, v] of Object.entries(CH.couleurs.gip)) COULEURS[k] = { hex: v.hex, nom: k };
  for (const [k, v] of Object.entries(CH.couleurs.etat)) COULEURS[k] = { hex: v.hex, nom: k, etat: true };
  const REGLES = Object.assign({
    margeSecurite: 5,          // mm entre le texte et le bord fini (pratique d'imprimeur courante)
    blocLargeurMin: 20,        // mm : À CONFIRMER avec la charte officielle de l'État
    zoneProtection: 0.15,      // fraction de la largeur du bloc-marque : À CONFIRMER
    resolutionMin: 150,        // dpi effectifs pour l'impression
    tailleTexteMin: 7          // pt
  }, CH.regles || {});
  /* ----- Rognage des images -----
     Forme : rayons CSS, polygone (clip, en % du cadre) ou tracé (svg, dans un carré 100 × 100 étiré au cadre).
     Fondu : e.fondu = { haut, bas, gauche, droite, autour } en % du cadre ; l'image devient transparente vers le bord. */
  const FORMES_ROGNAGE = {
    rect: { nom: 'Rectangle' }, arrondi: { nom: 'Coins arrondis' }, rond: { nom: 'Rond ou ovale' }, cuvette: { nom: 'Médaillon (la tête dépasse)' },
    arche: { nom: 'Arche' }, 'arche-bas': { nom: 'Arche inversée' }, goutte: { nom: 'Goutte' }, feuille: { nom: 'Feuille' },
    hexagone: { nom: 'Hexagone', clip: 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)' },
    losange: { nom: 'Losange', clip: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)' },
    chevron: { nom: 'Chevron', clip: 'polygon(0 0, 72% 0, 100% 50%, 72% 100%, 0 100%, 28% 50%)' },
    fleche: { nom: 'Flèche', clip: 'polygon(0 0, 75% 0, 100% 50%, 75% 100%, 0 100%)' },
    biais: { nom: 'Biais', clip: 'polygon(18% 0, 100% 0, 82% 100%, 0 100%)' },
    'vague-bas': { nom: 'Bord bas en vague', svg: 'M0 0H100V84C82 98 62 78 42 87C26 94 12 96 0 87Z' },
    'vague-haut': { nom: 'Bord haut en vague', svg: 'M0 100H100V16C82 2 62 22 42 13C26 6 12 4 0 13Z' },
    galet: { nom: 'Galet', svg: 'M50 2C78 0 98 20 98 48C98 78 80 99 50 98C22 97 2 80 2 52C2 24 20 4 50 2Z' },
    pilule: { nom: 'Pilule' }, petale: { nom: 'Pétale' }, coin: { nom: 'Deux coins arrondis' },
    octogone: { nom: 'Octogone', clip: 'polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%)' },
    trapeze: { nom: 'Trapèze', clip: 'polygon(13% 0, 87% 0, 100% 100%, 0 100%)' },
    'biais-bas': { nom: 'Bord bas en biais', clip: 'polygon(0 0, 100% 0, 100% 78%, 0 100%)' },
    'demi-cercle': { nom: 'Demi-cercle', svg: 'M0 100A50 100 0 0 1 100 100Z' },
    bouclier: { nom: 'Bouclier', svg: 'M0 0H100V55C100 80 75 94 50 100C25 94 0 80 0 55Z' },
    bulle: { nom: 'Bulle', svg: 'M8 0H92Q100 0 100 8V70Q100 78 92 78H38L20 100V78H8Q0 78 0 70V8Q0 0 8 0Z' },
    eclat: { nom: 'Éclat', clip: 'polygon(' + Array.from({ length: 28 }, (x, i) => { const a = Math.PI * i / 14 - Math.PI / 2, r = i % 2 ? 43 : 50; return (50 + r * Math.cos(a)).toFixed(1) + '% ' + (50 + r * Math.sin(a)).toFixed(1) + '%'; }).join(', ') + ')' }
  };
  /* Formes d'aplat supplémentaires : tracés dans un carré de 100 × 100, étirés à la taille de la forme.
     pente : part de la hauteur (ou de la largeur) prise par le biais, en % ; miroir : retournement gauche-droite. */
  const TRACE = (pts) => 'M' + pts.map(q => q.map(v => Math.round(v * 10) / 10).join(' ')).join('L') + 'Z';
  const FORMES_PLUS = {
    'biais-bas': { nom: 'Bord bas en biais', pente: true, d: (p) => TRACE([[0, 0], [100, 0], [100, 100 - p], [0, 100]]) },
    'biais-haut': { nom: 'Bord haut en biais', pente: true, d: (p) => TRACE([[0, p], [100, 0], [100, 100], [0, 100]]) },
    'biais-cote': { nom: 'Côté en biais', pente: true, d: (p) => TRACE([[0, 0], [100, 0], [100 - p, 100], [0, 100]]) },
    parallelogramme: { nom: 'Parallélogramme', pente: true, d: (p) => TRACE([[p, 0], [100, 0], [100 - p, 100], [0, 100]]) },
    'pointe-bas': { nom: 'Pointe vers le bas', pente: true, d: (p) => TRACE([[0, 0], [100, 0], [100, 100 - p], [50, 100], [0, 100 - p]]) },
    fleche: { nom: 'Flèche', pente: true, d: (p) => TRACE([[0, 0], [100 - p, 0], [100, 50], [100 - p, 100], [0, 100]]) },
    triangle: { nom: 'Triangle d’angle', d: () => TRACE([[0, 100], [100, 0], [100, 100]]) },
    losange: { nom: 'Losange', d: () => TRACE([[50, 0], [100, 50], [50, 100], [0, 50]]) },
    hexagone: { nom: 'Hexagone', d: () => TRACE([[25, 0], [75, 0], [100, 50], [75, 100], [25, 100], [0, 50]]) },
    eclat: { nom: 'Éclat (pastille)', d: () => TRACE(Array.from({ length: 28 }, (x, i) => { const a = Math.PI * i / 14 - Math.PI / 2, r = i % 2 ? 43 : 50; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; })) },
    'demi-cercle': { nom: 'Demi-cercle', d: () => 'M0 100A50 100 0 0 1 100 100Z' },
    quart: { nom: 'Quart de cercle', d: () => 'M0 0H100A100 100 0 0 1 0 100Z' },
    petale: { nom: 'Pétale', d: () => 'M0 100C0 45 45 0 100 0C100 55 55 100 0 100Z' },
    bulle: { nom: 'Bulle', d: () => 'M8 0H92Q100 0 100 8V70Q100 78 92 78H38L20 100V78H8Q0 78 0 70V8Q0 0 8 0Z' }
  };
  const svgMasque = (d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path d='${d}'/></svg>`)}")`;
  const rayonRognage = (e) => {
    switch (e.masque) {
      case 'rond': return '50%';
      case 'arche': return `${e.l / 2}mm ${e.l / 2}mm 0 0`;
      case 'cuvette': case 'arche-bas': return `0 0 ${e.l / 2}mm ${e.l / 2}mm`;
      case 'goutte': return '50% 50% 50% 0';
      case 'pilule': return (Math.min(e.l, e.h || e.l) / 2) + 'mm';
      case 'petale': return '50% 0 50% 0';
      case 'coin': { const r = Math.min(e.l, e.h || e.l) * 0.38; return `${r}mm 0 ${r}mm 0`; }
      case 'feuille': return '0 50% 0 50%';
      default: return (e.arrondi || 0) + 'mm';
    }
  };
  // pente douce (pas de marche visible au début ni à la fin du fondu)
  const pente = (dir, p) => `linear-gradient(${dir}, rgba(0,0,0,0) 0, rgba(0,0,0,.12) ${p * 0.25}%, rgba(0,0,0,.5) ${p * 0.5}%, rgba(0,0,0,.88) ${p * 0.75}%, #000 ${p}%)`;
  function couchesMasque(e) {
    const L = [], F = FORMES_ROGNAGE[e.masque] || {}, f = e.fondu || {};
    if (F.svg) L.push(svgMasque(F.svg));
    for (const [cote, dir] of [['haut', 'to bottom'], ['bas', 'to top'], ['gauche', 'to right'], ['droite', 'to left']]) if (f[cote] > 0) L.push(pente(dir, Math.min(100, f[cote])));
    if (f.autour > 0) { const a = Math.min(100, f.autour); L.push(`radial-gradient(ellipse 50% 50% at 50% 50%, #000 ${100 - a}%, rgba(0,0,0,.5) ${100 - a / 2}%, rgba(0,0,0,0) 100%)`); }
    return L;
  }
  function appliquerRognage(d, e) {
    const F = FORMES_ROGNAGE[e.masque] || {};
    d.style.borderRadius = F.clip || F.svg ? '0' : rayonRognage(e);
    if (F.clip) d.style.clipPath = F.clip;
    const L = couchesMasque(e);
    if (L.length) {
      const v = L.join(',');
      d.style.webkitMaskImage = v; d.style.maskImage = v; d.style.webkitMaskSize = '100% 100%'; d.style.maskSize = '100% 100%';
      d.style.webkitMaskRepeat = 'no-repeat'; d.style.maskRepeat = 'no-repeat'; d.style.webkitMaskComposite = 'source-in'; d.style.maskComposite = 'intersect';
    }
  }
  const aFondu = (e) => !!e.fondu && Object.values(e.fondu).some(v => v > 0);

  const ajouterA = (p, ...c) => p.append(...c.flat().filter(x => x !== null && x !== undefined && x !== false));
  const hex = (c) => (c && COULEURS[c] ? COULEURS[c].hex : c);
  const estJeton = (c) => !c || !!COULEURS[c];

  /* ================= Polices ================= */
  const STYLES_MARIANNE = { Thin: 100, Light: 300, Regular: 400, Medium: 500, Bold: 700, ExtraBold: 800 };
  let roustelEmbarquee = false, thinLocale = false;
  (function chargerPolices() {
    const r = [];
    for (const [cle, url] of Object.entries(A.polices)) {
      const m = cle.match(/^Marianne-(Thin|Light|Regular|Medium|Bold|ExtraBold)(_?Italic)?$/);
      if (m) r.push(`@font-face{font-family:Marianne;src:url(${url});font-weight:${STYLES_MARIANNE[m[1]]};font-style:${m[2] ? 'italic' : 'normal'};font-display:block}`);
      const s = cle.match(/^Spectral-(Regular|ExtraBold)$/);
      if (s) r.push(`@font-face{font-family:Spectral;src:url(${url});font-weight:${s[1] === 'Regular' ? 400 : 800}}`);
      if (/roustel/i.test(cle)) { r.push(`@font-face{font-family:Roustel;src:url(${url})}`); roustelEmbarquee = true; }
    }
    if (!Object.keys(A.polices).some(k => /^Marianne-Thin/.test(k))) {
      // Marianne Thin : utilisée si installée sur le Mac (sinon Light la remplace)
      // famille séparée : si Marianne Thin n'est pas installée, le navigateur retombe sur Marianne Light
      r.push('@font-face{font-family:"Marianne Fin";src:local("Marianne Thin"),local("Marianne-Thin");font-weight:300;font-style:normal}');
      r.push('@font-face{font-family:"Marianne Fin";src:local("Marianne Thin Italic"),local("Marianne-ThinItalic");font-weight:300;font-style:italic}');
      thinLocale = true;
    }
    if (!roustelEmbarquee) r.push(`@font-face{font-family:Roustel;src:local("Roustel"),local("Roustel Regular"),local("Roustel-Regular")}`);
    $('#polices').textContent = r.join('\n');
  })();
  function roustelDisponible() {
    if (roustelEmbarquee) return true;
    const c = document.createElement('canvas').getContext('2d');
    c.font = '40px monospace'; const a = c.measureText('Des solutions pour votre avenir').width;
    c.font = '40px Roustel, monospace'; const b = c.measureText('Des solutions pour votre avenir').width;
    return Math.abs(a - b) > 1;
  }
  const FAMILLES = { marianne: 'Marianne, sans-serif', roustel: 'Roustel, "Bradley Hand", "Segoe Script", cursive', spectral: 'Spectral, serif' };

  /* ================= Données ================= */
  const nfc = (t) => String(t || '').normalize('NFC');
  const ICONES = A.icones.filter(i => i.couleur === 'nommee').map(i => Object.assign({}, i, { nom: nfc(i.nom) }));
  const MARQUES_LISTE = { rond: '•', carre: '■', tiret: '–', fleche: '›' };
  const typeListe = (e) => e.puceType || (e.puces ? 'picto' : '');
  const icone = (nom) => ICONES.find(i => i.nom === nfc(nom)) || ICONES.find(i => i.nom === 'Etoile') || ICONES[0];
  const ORIG = window.ORIGINAUX || { formes: {}, medias: [] };
  const FORMES = ORIG.formes || {}, MEDIAS = ORIG.medias || [];
  const photo = (id) => A.photos.find(p => nfc(p.nom) === nfc(id) || nfc(p.id) === nfc(id)) || MEDIAS.find(p => p.id === id)
    || (etat && etat.doc && (etat.doc.images || []).find(p => p.id === id)) || null;

  const GEN = window.GENERATEUR;
  let modeInitial = 'simple';
  try { modeInitial = localStorage.getItem('atelier-gip-mode') || 'simple'; } catch (e) { /* stockage indisponible */ }
  let etat = { doc: null, page: 0, selection: null, zoom: 0.5, edition: false, mode: modeInitial === 'expert' ? 'expert' : 'simple' };
  /* Exécute fn avec un autre document courant (miniatures, mesures hors écran) */
  function avecDoc(doc, fn) { const d = etat.doc; etat.doc = doc; try { return fn(); } finally { etat.doc = d; } }
  const historique = [], refaire = [];

  /* Charte de l'État (juin 2021, p. 22) : un opérateur signe avec le bloc-marque « République Française ».
     Les blocs « Académie de Reims » et « Région académique » sont réservés au rectorat. */
  const BLOC_RF = 'bloc-marque-republique-francaise';
  /* Visuels enregistrés avant cette règle : le bloc-marque est remplacé une fois (un choix fait ensuite à la main est respecté, et signalé). */
  function corrigerBloc(d) {
    if (!d || d.blocRF) return false;
    const change = !!d.blocMarque && d.blocMarque !== BLOC_RF;
    d.blocMarque = BLOC_RF; d.blocRF = 1; if (d.params) d.params.blocMarque = BLOC_RF;
    return change;
  }
  function nouveauDoc(gabaritId, params) {
    const g = G.GABARITS.find(x => x.id === gabaritId);
    const disp = G.DISPOSITIFS[params.dispositif] || G.DISPOSITIFS.gip;
    const p = Object.assign({ contact: disp.contact, site: disp.site, qr: disp.qr }, params);
    const doc = {
      version: 1, cree: new Date().toISOString(), gabarit: g.id, format: g.format,
      dispositif: params.dispositif, blocMarque: params.blocMarque || (g.original && g.blocMarque) || BLOC_RF, blocRF: 1,
      fondsPerdus: 5, params: p, pages: g.creer(p)
    };
    // gabarits à mise en page fixe : le logo du dispositif est ramené sous la hauteur du bloc-marque (charte de l'État, p. 36)
    avecDoc(doc, () => doc.pages.forEach(pg => { const bm = pg.elements.find(e => e.type === 'logo' && e.role === 'blocmarque'); if (!bm) return; const bb = boite(bm);
      for (const e of pg.elements) if (e.type === 'logo' && e.role === 'logo') { const h = dimsLogo(e).h; if (h > bb.y2 - bb.y + 0.05) logoSousBloc(e, bb, h); } }));
    return doc;
  }
  /* Réduit un logo à 96 % de la hauteur du bloc-marque, en gardant son centre vertical et son bord extérieur */
  function logoSousBloc(e, bb, h) {
    const r2 = (v) => Math.round(v * 100) / 100, k = (bb.y2 - bb.y) * 0.96 / h, l2 = r2(e.l * k), droite = e.x + e.l / 2 > bb.x2;
    e.x = r2(droite ? e.x + e.l - l2 : e.x); e.y = r2(e.y + (h - h * k) / 2); e.l = l2; if (e.h) e.h = r2(e.h * k);
  }
  const fmt = () => G.FORMATS[etat.doc.format];
  const pageCourante = () => etat.doc.pages[etat.page];
  const trouver = (id) => { for (const [i, pg] of etat.doc.pages.entries()) { const e = pg.elements.find(x => x.id === id); if (e) return { e, page: pg, index: i }; } return null; };

  function memoriser() {
    historique.push(JSON.stringify(etat.doc)); if (historique.length > 80) historique.shift();
    refaire.length = 0;
  }
  function annuler() { if (!historique.length) return; refaire.push(JSON.stringify(etat.doc)); etat.doc = JSON.parse(historique.pop()); toutRendre(); }
  function retablir() { if (!refaire.length) return; historique.push(JSON.stringify(etat.doc)); etat.doc = JSON.parse(refaire.pop()); toutRendre(); }
  let sauvegardeAutoOk = true;
  function sauverLocal() {
    if (etat.projet) {   // visuel d'un projet : c'est le projet qui est enregistré (base du navigateur)
      if (etat.support) { etat.support.doc = etat.doc; etat.support.format = etat.doc.format; }
      etat.projet.modifie = new Date().toISOString(); planifierProjet(); pointerProjet(); return;
    }
    pointerProjet();
    try { localStorage.setItem('atelier-gip-projet', JSON.stringify(etat.doc)); sauvegardeAutoOk = true; }
    catch (e) { if (sauvegardeAutoOk) toast('Projet trop lourd pour la sauvegarde automatique : pensez à cliquer sur « Enregistrer ».'); sauvegardeAutoOk = false; }
  }

  /* ================= Rendu ================= */
  /* Dégradé : { type: 'lineaire' | 'radial', angle (°, CSS), arrets: [{ p: 0..1, c: couleur, o: opacité }] } */
  const rgba = (c, o = 1) => { const h = hex(c) || '#000000'; const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${o})`; };
  function degradeCss(dg) {
    const st = dg.arrets.map(a => `${rgba(a.c, a.o ?? 1)} ${Math.round(a.p * 1000) / 10}%`).join(', ');
    return dg.type === 'radial' ? `radial-gradient(circle at 50% 50%, ${st})` : `linear-gradient(${dg.angle ?? 90}deg, ${st})`;
  }
  /* Identifiants SVG uniques à chaque rendu : à l'impression, la page de l'écran est masquée, et un dégradé ou un masque
     qui porterait le même identifiant qu'elle ne serait pas dessiné dans le PDF (la forme disparaît). */
  let nRendu = 0;
  function degradeSvg(dg, id) {
    const st = dg.arrets.map(a => `<stop offset="${a.p}" stop-color="${hex(a.c)}" stop-opacity="${a.o ?? 1}"/>`).join('');
    if (dg.type === 'radial') return `<radialGradient id="${id}" cx=".5" cy=".5" r=".5">${st}</radialGradient>`;
    const a = ((dg.angle ?? 90) - 90) * Math.PI / 180, x = Math.cos(a) / 2, y = Math.sin(a) / 2;
    return `<linearGradient id="${id}" x1="${.5 - x}" y1="${.5 - y}" x2="${.5 + x}" y2="${.5 + y}">${st}</linearGradient>`;
  }
  const degradeDe = (e) => e.degrade || (e.fond2 ? { type: 'lineaire', angle: e.angle || 90, arrets: [{ p: 0, c: e.fond }, { p: 1, c: e.fond2 }] } : null);
  const ombreCss = (o) => o ? `drop-shadow(${o.dx || 0}mm ${o.dy || 0}mm ${o.flou || 0}mm ${rgba(o.couleur || 'noir-texte', o.opacite ?? 0.4)})` : '';
  /* Forme vectorielle : identifiants préfixés par élément, couleurs remplaçables */
  const COULEUR_SVG = /(fill|stroke|stop-color)="(#[0-9A-Fa-f]{6})"/g;
  function couleursForme(svg) { const c = new Set(); for (const m of svg.matchAll(COULEUR_SVG)) c.add(m[2].toUpperCase()); return [...c]; }
  function svgVecteur(e) {
    const f = e.forme ? FORMES[e.forme] : null;
    const src = f ? f.svg : (e.svg || ''), vb = f ? f.vb : (e.vb || [0, 0, 100, 100]);
    const p = 'v' + String(e.id).replace(/[^\w-]/g, '') + '-' + (++nRendu) + '-';
    let s = src.replace(/\bid="([^"]+)"/g, (m, i) => `id="${p}${i}"`).replace(/url\(#([^)]+)\)/g, (m, i) => `url(#${p}${i})`).replace(/href="#([^"]+)"/g, (m, i) => `href="#${p}${i}"`);
    const R = e.couleurs || {};
    if (Object.keys(R).length) s = s.replace(COULEUR_SVG, (m, a, c) => R[c.toUpperCase()] ? `${a}="${hex(R[c.toUpperCase()])}"` : m);
    const sx = e.miroirH ? -1 : 1, sy = e.miroirV ? -1 : 1;
    const tr = (sx < 0 || sy < 0) ? ` transform="translate(${sx < 0 ? 2 * vb[0] + vb[2] : 0} ${sy < 0 ? 2 * vb[1] + vb[3] : 0}) scale(${sx} ${sy})"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${vb.join(' ')}" preserveAspectRatio="none" overflow="visible"><g${tr}>${s}</g></svg>`;
  }
  function fondCss(c1, c2, angle) { return c2 ? `linear-gradient(${angle || 90}deg, ${hex(c1)}, ${hex(c2)})` : (c1 ? hex(c1) : 'transparent'); }
  /* Vagues : sinusoïdes exactes (approximation de Bézier par quart de période), donc équilibrées.
     - « vague » : une période complète ; le bord part et arrive à la même hauteur, crête et creux de même ampleur ;
     - « arche » / « creux » : symétrie gauche-droite autour du centre.
     remplissage 'bas' : la forme est pleine sous le bord ondulé ; 'haut' : pleine au-dessus.
     niveaux : hauteur du bord à chaque quart de période (0 = haut de la bande ondulée, 1 = bas). */
  const VAGUES = {
    'vague-bas': { plein: 'haut', niveaux: [0.5, 0, 0.5, 1, 0.5], nom: 'Vague · bord bas ondulé' },
    'vague-haut': { plein: 'haut', niveaux: [0.5, 1, 0.5, 0, 0.5], nom: 'Vague · bord bas ondulé (inversée)' },
    'vague-pied': { plein: 'bas', niveaux: [0.5, 0, 0.5, 1, 0.5], nom: 'Vague · bord haut ondulé' },
    'vague-pied-inv': { plein: 'bas', niveaux: [0.5, 1, 0.5, 0, 0.5], nom: 'Vague · bord haut ondulé (inversée)' },
    'arche-pied': { plein: 'bas', niveaux: [1, 0.5, 0, 0.5, 1], nom: 'Arche symétrique · bord haut' },
    'creux-pied': { plein: 'bas', niveaux: [0, 0.5, 1, 0.5, 0], nom: 'Creux symétrique · bord haut' },
    'arche-bas': { plein: 'haut', niveaux: [0, 0.5, 1, 0.5, 0], nom: 'Arche symétrique · bord bas' },
    'creux-bas': { plein: 'haut', niveaux: [1, 0.5, 0, 0.5, 1], nom: 'Creux symétrique · bord bas' }
  };
  const COURBE = 'M0 100C20 30 60 0 100 0V100Z';
  const amplitudeVague = (e) => Math.max(0.5, Math.min(e.h, e.amplitude || e.h / 2));
  function cheminVague(e) {
    const v = VAGUES[e.forme], l = e.l, h = e.h, amp = amplitudeVague(e), n = Math.max(1, Math.round(e.periodes || 1));
    const y0 = v.plein === 'bas' ? 0 : h - amp, q = l / (4 * n), r = (x) => Math.round(x * 1000) / 1000;
    const Y = (t) => y0 + t * amp;
    let d = `M0 ${r(Y(v.niveaux[0]))}`;
    for (let k = 0; k < 4 * n; k++) {
      const a = v.niveaux[k % 4], b = v.niveaux[k % 4 + 1], x = k * q;
      // du milieu vers un sommet, puis du sommet vers le milieu (tangente horizontale au sommet)
      if (a === 0.5) d += `C${r(x + 0.326 * q)} ${r(Y(a + 0.512 * (b - a)))} ${r(x + 0.638 * q)} ${r(Y(b))} ${r(x + q)} ${r(Y(b))}`;
      else d += `C${r(x + 0.362 * q)} ${r(Y(a))} ${r(x + 0.674 * q)} ${r(Y(a + 0.488 * (b - a)))} ${r(x + q)} ${r(Y(b))}`;
    }
    return d + (v.plein === 'bas' ? `V${r(h)}H0Z` : 'V0H0Z');
  }

  function dimsLogo(e) {
    const cle = cleLogo(e);
    let r = G.RATIOS[cle];
    if (!r && e.nw && e.nh) r = e.nw / e.nh;
    return { l: e.l, h: e.h || (e.l / (r || 2)) };
  }
  function cleLogo(e) {
    if (e.role === 'blocmarque') return etat.doc.blocMarque;
    if (e.role === 'logo' && e.cle && A.logos[e.cle]) return e.variante === 'blanc' && e.cle === 'gip-fcip' ? 'gip-fcip-blanc' : e.cle;
    if (e.role === 'logo') {
      const base = (G.DISPOSITIFS[etat.doc.dispositif] || G.DISPOSITIFS.gip).logo;
      return e.variante === 'blanc' && base === 'gip-fcip' ? 'gip-fcip-blanc' : base;
    }
    return null;
  }
  function srcLogo(e) { const c = cleLogo(e); return c ? A.logos[c] : e.src; }

  function qrSvg(texte, couleur, fond, m = 2) {
    try {
      const q = qrcode(0, 'M'); q.addData(texte || ' '); q.make();
      const n = q.getModuleCount(), t = n + 2 * m; let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges"><rect width="${t}" height="${t}" fill="${fond ? hex(fond) : 'none'}"/><path d="${d}" fill="${hex(couleur)}"/></svg>`;
    } catch (err) { return '<svg viewBox="0 0 10 10"><text x="0" y="6" font-size="3">QR trop long</text></svg>'; }
  }

  function cadrageImage(e) {
    const p = e.photo ? photo(e.photo) : null;
    const nw = p ? p.w : e.nw, nh = p ? p.h : e.nh;
    if (!nw || !nh) return null;
    const r = nw / nh, contenir = (e.ajustement || 'contenir') === 'contenir';
    let iw, ih;
    if ((r > e.l / e.h) === contenir) { iw = e.l; ih = e.l / r; } else { ih = e.h; iw = e.h * r; }
    iw *= e.zoom || 1; ih *= e.zoom || 1;
    const left = (e.l - iw) / 2 + (e.dx || 0);
    const top = (contenir ? e.h - ih : (e.h - ih) / 2) + (e.dy || 0);
    return { iw, ih, left, top, nw, nh, dpi: nw / (iw / 25.4) };
  }

  function rendreElement(e, b, interactif) {
    const d = el('div', { class: 'el ' + e.type + (e.verrou ? ' verrou' : ''), 'data-id': e.id });
    let h = e.h;
    if (e.type === 'logo') h = dimsLogo(e).h;
    Object.assign(d.style, {
      left: (b + e.x) + 'mm', top: (b + e.y) + 'mm', width: e.l + 'mm',
      height: h ? h + 'mm' : 'auto', opacity: e.opacite ?? 1,
      transform: e.rotation ? `rotate(${e.rotation}deg)` : '',
      filter: ombreCss(e.ombre)
    });
    switch (e.type) {
      case 'texte': {
        const fin = (g) => thinLocale && +g === 100;
        Object.assign(d.style, {
          fontFamily: fin(e.graisse) ? '"Marianne Fin", ' + FAMILLES.marianne : (FAMILLES[e.police] || FAMILLES.marianne), fontWeight: fin(e.graisse) ? 300 : e.graisse, fontSize: e.taille + 'pt',
          lineHeight: e.interligne, color: hex(e.couleur), textAlign: e.align, fontStyle: e.italique ? 'italic' : 'normal',
          textTransform: e.majuscules ? 'uppercase' : 'none', background: fondCss(e.fond, e.fond2, e.angle),
          borderRadius: (e.arrondi || 0) + 'mm', padding: e.marge ? `${e.marge * 0.5}mm ${e.marge}mm` : 0,
          justifyContent: { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[e.valign || 'top']
        });
        d.style.letterSpacing = e.espacement ? e.espacement + 'em' : '';
        if (e.contour && e.contour.epaisseur) d.style.webkitTextStroke = `${e.contour.epaisseur}mm ${hex(e.contour.couleur)}`;
        const c = el('div', { class: 'contenu', html: e.html || '' });
        if (e.equilibre) c.style.textWrap = 'balance';
        if (e.colonnes > 1) { c.style.columnCount = e.colonnes; c.style.columnGap = (e.gouttiere || 5) + 'mm'; }
        // Paragraphes : listes, niveaux, alignement et espacements propres à chaque ligne (voir « Paragraphes »)
        if (avecLignes(e) || (interactif && etat.edition === e.id)) { c.innerHTML = htmlLignes(e); rafraichirLignes(c, e); }
        if (e.degrade) Object.assign(c.style, { backgroundImage: degradeCss(Array.isArray(e.degrade) ? { type: 'lineaire', angle: 90, arrets: [{ p: 0, c: e.degrade[0] }, { p: 1, c: e.degrade[1] }] } : e.degrade), webkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' });
        c.querySelectorAll('span').forEach(stylerSpan);
        if (!(interactif && etat.edition === e.id) && window.MotsCles) window.MotsCles.insecablesDom(c);   // espaces insécables : pas de « ! » ou de « : » seul en début de ligne
        if (e.relief) c.querySelectorAll('b, strong').forEach(x => { x.style.fontWeight = 800; });   // mots clés en relief : Extra-gras sur un titre en Medium
        c.querySelectorAll('mark').forEach(m => {
          if (e.accentStyle === 'surligne') Object.assign(m.style, { background: hex(e.accent || 'blanc'), color: hex(e.accentTexte || 'bleu'), padding: '0 .12em', webkitBoxDecorationBreak: 'clone', boxDecorationBreak: 'clone' });
          else Object.assign(m.style, { background: 'none', color: hex(e.accent || 'orange') });
        });
        d.append(c);
        break;
      }
      case 'forme': {
        const dg = degradeDe(e);
        const plus = FORMES_PLUS[e.forme];
        if (VAGUES[e.forme] || e.forme === 'courbe' || plus) {
          const idg = 'g' + e.id + '-' + (++nRendu), f = dg ? `url(#${idg})` : hex(e.fond);
          const grad = dg ? `<defs>${degradeSvg(dg, idg)}</defs>` : '';
          const tr = e.bordure && e.epaisseur ? ` stroke="${hex(e.bordure)}" stroke-width="${e.epaisseur}" vector-effect="non-scaling-stroke"` : '';
          const vague = VAGUES[e.forme];
          d.innerHTML = `<svg viewBox="${vague ? `0 0 ${e.l} ${e.h}` : '0 0 100 100'}" preserveAspectRatio="none" overflow="visible">${grad}<path d="${vague ? cheminVague(e) : plus ? plus.d(Math.max(0, Math.min(100, e.pente ?? 24))) : COURBE}" fill="${f}"${tr}${plus && e.miroir ? ' transform="translate(100 0) scale(-1 1)"' : ''}/></svg>`;
        } else {
          Object.assign(d.style, {
            background: dg ? degradeCss(dg) : fondCss(e.fond),
            borderRadius: e.forme === 'ellipse' ? '50%' : e.forme === 'arche' ? `${e.l / 2}mm ${e.l / 2}mm 0 0` : (e.arrondi || 0) + 'mm',
            border: e.bordure && e.epaisseur ? `${e.epaisseur}mm solid ${hex(e.bordure)}` : 'none'
          });
        }
        break;
      }
      case 'image': {
        appliquerRognage(d, e);
        if (interactif && etat.recadrage === e.id) d.classList.add('recadrage');
        Object.assign(d.style, {
          background: e.fond ? hex(e.fond) : 'transparent',
          border: e.bordure && e.epaisseur ? `${e.epaisseur}mm solid ${hex(e.bordure)}` : 'none'
        });
        const p = e.photo ? photo(e.photo) : null;
        const src = p ? p.src : e.src;
        const k = cadrageImage(e);
        if (src && k) {
          d.append(el('img', { src, alt: '', draggable: 'false', style: { width: k.iw + 'mm', height: k.ih + 'mm', left: k.left + 'mm', top: k.top + 'mm' } }));
        } else if (interactif) {
          d.append(el('div', { class: 'vide-photo' }, 'Double-cliquez pour choisir une photo'));
        }
        break;
      }
      case 'icone': {
        const i = icone(e.icone);
        Object.assign(d.style, { backgroundColor: hex(e.couleur), webkitMaskImage: `url(${i.src})`, maskImage: `url(${i.src})` });
        break;
      }
      case 'vecteur': d.innerHTML = svgVecteur(e); break;
      case 'logo': d.append(el('img', { src: srcLogo(e) || '', alt: '', draggable: 'false' })); break;
      case 'qr': d.style.height = e.l + 'mm'; d.innerHTML = qrSvg(e.texte, e.couleur, e.fond, e.marge ?? 2); break;
    }
    const multi = interactif && selectionMultiple();
    if (multi && multi.includes(e.id)) d.classList.add('multi');
    else if (interactif && etat.selection === e.id) {
      d.classList.add('selection');
      if (!e.verrou) d.append(el('div', { class: 'poignee', 'data-poignee': '1' }));
    }
    return d;
  }

  function rendrePage(pg, opts = {}) {
    const f = fmt(), b = etat.doc.fondsPerdus;
    const W = f.l + 2 * b, H = f.h + 2 * b;
    const page = el('div', { class: 'page', style: { width: W + 'mm', height: H + 'mm', background: fondCss(pg.fond, pg.fond2, pg.angle) } });
    for (const e of pg.elements) { if (e.cache) continue; page.append(rendreElement(e, b, !!opts.interactif)); }
    if (opts.reperes) {
      const r = el('div', { class: 'reperes' });
      const m = REGLES.margeSecurite;
      // voile sur les fonds perdus
      r.append(el('div', { class: 'voile', style: { left: 0, top: 0, width: '100%', height: b + 'mm' } }),
        el('div', { class: 'voile', style: { left: 0, bottom: 0, width: '100%', height: b + 'mm' } }),
        el('div', { class: 'voile', style: { left: 0, top: b + 'mm', width: b + 'mm', height: f.h + 'mm' } }),
        el('div', { class: 'voile', style: { right: 0, top: b + 'mm', width: b + 'mm', height: f.h + 'mm' } }),
        el('div', { class: 'fini', style: { left: b + 'mm', top: b + 'mm', width: f.l + 'mm', height: f.h + 'mm' } }),
        el('div', { class: 'securite', style: { left: (b + m) + 'mm', top: (b + m) + 'mm', width: (f.l - 2 * m) + 'mm', height: (f.h - 2 * m) + 'mm' } }));
      if (f.pli) r.append(el('div', { class: 'pli', style: { left: (b + f.pli) + 'mm' } }));
      page.append(r);
    }
    return page;
  }

  function rendrePlan() {
    // la vue ne bouge pas : nouveau contenu construit à part, posé d'un coup, défilement conservé
    const zone = $('#zone-travail'), haut = zone.scrollTop, gauche = zone.scrollLeft;
    const vrai = $('#plan'), plan = document.createDocumentFragment();
    const f = fmt(), b = etat.doc.fondsPerdus, z = etat.zoom;
    etat.doc.pages.forEach((pg, i) => {
      plan.append(el('div', { class: 'etiquette-page' }, el('span', {}, `Page ${i + 1} · ${pg.libelle || f.libellesPages[i] || ''}`), outilsPage(pg, i)));
      const page = rendrePage(pg, { interactif: true, reperes: true });
      page.style.transform = `scale(${z})`;
      page.dataset.page = i;
      const feuille = el('div', { class: 'feuille-ecran', style: { width: (f.l + 2 * b) * PX * z + 'px', height: (f.h + 2 * b) * PX * z + 'px' } }, page);
      plan.append(feuille);
    });
    const ajout = barreAjoutPage(); if (ajout) plan.append(ajout);
    // le bouton utilisé au clavier garde le focus après le nouvel affichage
    const actif = vrai.contains(document.activeElement) ? document.activeElement.dataset.cle : null;
    vrai.replaceChildren(plan);
    if (actif) { const n = [...vrai.querySelectorAll('[data-cle]')].find(x => x.dataset.cle === actif && !x.disabled); if (n) n.focus({ preventScroll: true }); }
    if (zone.scrollTop !== haut) zone.scrollTop = haut;
    if (zone.scrollLeft !== gauche) zone.scrollLeft = gauche;
    $('#niveau-zoom').textContent = Math.round(z * 100) + ' %';
    $('#vue-lib').textContent = `${f.court || f.nom} · ${Math.round(z * 100)} %`;
    $('#b-vue').title = (etat.projet ? `Projet « ${etat.projet.nom} » : changer de support. ` : '') + 'Zoom et repères.';
    $('#info-format').textContent = `${f.nom} · format fini ${f.l} × ${f.h} mm · fonds perdus ${b} mm` + (f.pli ? ` · pli à ${f.pli} mm` : '');
  }

  function toutRendre() {
    document.body.classList.toggle('mode-simple', etat.mode === 'simple');
    document.body.classList.toggle('mode-expert', etat.mode === 'expert');
    document.querySelectorAll('#bascule-mode button').forEach(b => b.classList.toggle('actif', b.dataset.mode === etat.mode));
    rendrePlan(); rendreInspecteur(); rendreProjet(); accordeons($('#panneau-projet'), 'gauche'); rendreCalques(); rendreBarreProjet(); montrerBarre(!!etat.edition);
    clearTimeout(toutRendre.t); toutRendre.t = setTimeout(controler, 150);
    sauverLocal();
  }
  /* Contrôles : d'abord l'analyse des fonds (pixels sous les textes et logos), puis la liste */
  let controleEnCours = false, controleDemande = false;
  async function controler() {
    if (controleEnCours) { controleDemande = true; return; }
    controleEnCours = true;
    try { await analyserFonds(); rendreControles(); } catch (err) { console.error(err); try { rendreControles(); } catch (e2) { console.error(e2); } }
    controleEnCours = false;
    if (controleDemande) { controleDemande = false; controler(); }
  }

  /* ================= Interaction sur le plan ================= */
  /* Opacité d'une image sous le pointeur : une zone transparente laisse passer le clic vers l'élément du dessous */
  const alphas = new Map();
  function opaqueSous(img, x, y) {
    const r = img.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
    if (!img.complete || !img.naturalWidth) return true;
    let a = alphas.get(img.src);
    if (!a) {
      const w = 160, h = Math.max(1, Math.round(160 * img.naturalHeight / img.naturalWidth)), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      try { const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, w, h); a = { w, h, d: c.getImageData(0, 0, w, h).data }; } catch (err) { a = { plein: true }; }
      if (alphas.size > 60) alphas.clear();
      alphas.set(img.src, a);
    }
    if (a.plein) return true;
    const px = Math.min(a.w - 1, Math.floor((x - r.left) / r.width * a.w)), py = Math.min(a.h - 1, Math.floor((y - r.top) / r.height * a.h));
    return a.d[(py * a.w + px) * 4 + 3] > 24;
  }
  /* En recadrage, tout le cadre de la photo répond, même là où la forme ou le fondu la rendent transparente */
  function sousRecadrage(ev) {
    const sel = ev.altKey && etat.selection ? trouver(etat.selection) : null, id = etat.recadrage || (sel && sel.e.type === 'image' ? sel.e.id : null);   // Alt + glisser : photo sélectionnée
    if (!id) return null;
    const n = document.querySelector(`#plan .el[data-id="${id}"]`); if (!n) return null;
    const r = n.getBoundingClientRect();
    return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom ? n : null;
  }
  function cibleSous(ev) {
    if (ev.target.closest && ev.target.closest('[data-poignee]')) return ev.target.closest('.el');
    const rc = sousRecadrage(ev); if (rc) return rc;
    for (const n of document.elementsFromPoint(ev.clientX, ev.clientY)) {
      if (!n.closest) continue;
      const d = n.closest('.el'); if (!d || !d.closest('#plan')) continue;
      if (d.classList.contains('image')) {
        const img = d.querySelector('img'), t = trouver(d.dataset.id);
        if (img && !(t && t.e.fond) && !opaqueSous(img, ev.clientX, ev.clientY)) continue;
      }
      return d;
    }
    return null;
  }
  // Redessine un seul élément du plan (sélection, poignées) sans toucher au reste ni à la vue
  function redessiner(id) {
    const t = trouver(id); if (!t) return;
    document.querySelectorAll(`#plan .el[data-id="${id}"]`).forEach(n => n.replaceWith(rendreElement(t.e, etat.doc.fondsPerdus, true)));
  }
  let geste = null, clicEntree = null;
  $('#plan').addEventListener('pointerdown', (ev) => {
    if (etat.edition) {
      if (ev.target.closest('.contenu[contenteditable]')) return;
      // clic dans le cadre du texte en cours, hors des lignes : le curseur va au plus près, on reste dans le texte
      const cadre = ev.target.closest('.el');
      if (cadre && cadre.dataset.id === etat.edition && !ev.target.closest('[data-poignee]')) { ev.preventDefault(); curseurAuPlusPres(ev); return; }
      terminerEdition();
    }
    const pageEl = ev.target.closest('.page');
    if (!pageEl) {   // clic sur le fond gris : tout désélectionner
      if (!(ev.metaKey || ev.ctrlKey || ev.shiftKey)) { const avant = idsSelection(); if (avant.length) { etat.selection = null; etat.multi = []; avant.forEach(redessiner); rendreInspecteur(); rendreCalques(); } }
      return;
    }
    etat.page = +pageEl.dataset.page;
    const eEl = cibleSous(ev);
    const ajout = ev.metaKey || ev.ctrlKey || ev.shiftKey;
    if (!eEl) {
      // clic dans le vide : on désélectionne et on peut tracer un cadre de sélection (lasso)
      const avant = idsSelection(); if (!ajout) { etat.selection = null; etat.multi = []; if (avant.length) { avant.forEach(redessiner); rendreInspecteur(); rendreCalques(); } }
      geste = { mode: 'lasso', x0: ev.clientX, y0: ev.clientY, pageEl, base: ajout ? avant : [], memo: false };
      ev.preventDefault(); return;
    }
    const t = trouver(eEl.dataset.id); if (!t) return;
    if (ajout) {   // ⌘ / Ctrl / Maj + clic : ajoute ou retire l'élément (ou son groupe) de la sélection
      const ids = membresGroupe(t.e), avant = idsSelection(), dedans = ids.every(i => avant.includes(i));
      const nouv = dedans ? avant.filter(i => !ids.includes(i)) : avant.concat(ids);
      choisirSelection(nouv, dedans ? nouv[nouv.length - 1] : t.e.id);
      new Set(avant.concat(nouv)).forEach(redessiner); rendreInspecteur(); rendreCalques();
      ev.preventDefault(); return;
    }
    const multi = selectionMultiple();
    if (multi && multi.includes(t.e.id)) {   // glisser un élément de la sélection déplace tout l'ensemble
      if (etat.recadrage) { const r0 = etat.recadrage; etat.recadrage = null; redessiner(r0); }
      geste = { mode: 'deplacer', x0: ev.clientX, y0: ev.clientY, e: t.e, ex: t.e.x, ey: t.e.y, memo: false, autres: multi.map(trouver).filter(x => x && x.e !== t.e && !x.e.verrou).map(x => ({ e: x.e, x: x.e.x, y: x.e.y })) };
      if (t.e.verrou) { geste.e = null; }
      ev.preventDefault(); return;
    }
    if (t.e.groupe) {   // un clic sur un membre d'un groupe sélectionne tout le groupe
      const avant = idsSelection(), ids = membresGroupe(t.e);
      choisirSelection(ids, t.e.id); new Set(avant.concat(ids)).forEach(redessiner); rendreInspecteur(); rendreCalques();
      geste = { mode: 'deplacer', x0: ev.clientX, y0: ev.clientY, e: t.e.verrou ? null : t.e, ex: t.e.x, ey: t.e.y, memo: false, autres: ids.map(trouver).filter(x => x && x.e !== t.e && !x.e.verrou).map(x => ({ e: x.e, x: x.e.x, y: x.e.y })) };
      ev.preventDefault(); return;
    }
    const deja = etat.selection === t.e.id && !multi, avant = etat.selection;
    if (multi) { etat.multi = []; multi.forEach(redessiner); }
    etat.selection = t.e.id;
    if (etat.recadrage && etat.recadrage !== t.e.id) { const r0 = etat.recadrage; etat.recadrage = null; redessiner(r0); }
    if (!deja) { if (avant) redessiner(avant); redessiner(t.e.id); rendreInspecteur(); rendreCalques(); }
    clicEntree = deja && t.e.type === 'texte' && !ev.target.closest('[data-poignee]') ? t.e.id : null;   // clic sur un texte déjà sélectionné : on écrit
    if (t.e.type === 'image' && (ev.altKey || etat.recadrage === t.e.id)) {      // la photo glisse dans son cadre
      geste = { mode: 'cadrer', x0: ev.clientX, y0: ev.clientY, e: t.e, dx0: t.e.dx || 0, dy0: t.e.dy || 0, memo: false };
      ev.preventDefault(); return;
    }
    if (t.e.verrou) return;
    const poignee = ev.target.closest('[data-poignee]') || (deja ? null : null);
    geste = { mode: ev.target.dataset.poignee ? 'taille' : 'deplacer', x0: ev.clientX, y0: ev.clientY, e: t.e,
      ex: t.e.x, ey: t.e.y, el: t.e.l, eh: t.e.h || dimsLogo(t.e).h, memo: false, poignee };
    ev.preventDefault();
  });
  window.addEventListener('pointermove', (ev) => {
    if (!geste) return;
    const k = 1 / (PX * etat.zoom);
    let dx = (ev.clientX - geste.x0) * k, dy = (ev.clientY - geste.y0) * k;
    if (!geste.memo && Math.abs(dx) + Math.abs(dy) < 0.5) return;
    if (geste.mode === 'lasso') { if (!geste.memo && Math.abs(dx) + Math.abs(dy) < 1) return; geste.memo = true; dessinerLasso(ev); return; }
    if (!geste.memo) { clicEntree = null; memoriser(); geste.memo = true; if (geste.mode !== 'cadrer') { delete geste.e.pile; geste.e.touche = true; } }
    const e = geste.e, pas = ev.altKey ? 0.1 : 0.5, arr = (v) => Math.round(v / pas) * pas;
    let guides = null;
    if (geste.mode === 'cadrer') { e.dx = Math.round((geste.dx0 + dx) * 10) / 10; e.dy = Math.round((geste.dy0 + dy) * 10) / 10; }
    else if (geste.mode === 'deplacer') {
      if (e) { e.x = arr(geste.ex + dx); e.y = arr(geste.ey + dy); if (!ev.altKey && !geste.autres) guides = aimanter(e); }
      if (geste.autres) {   // l'ensemble suit le même déplacement
        const ddx = e ? e.x - geste.ex : arr(dx), ddy = e ? e.y - geste.ey : arr(dy);
        for (const o of geste.autres) { o.e.x = Math.round((o.x + ddx) * 100) / 100; o.e.y = Math.round((o.y + ddy) * 100) / 100; delete o.e.pile; o.e.touche = true; const n = document.querySelector(`.page[data-page="${etat.page}"] .el[data-id="${o.e.id}"]`); if (n) n.replaceWith(rendreElement(o.e, etat.doc.fondsPerdus, true)); }
      }
    }
    else {
      const garder = e.type === 'logo' || e.type === 'qr' || e.type === 'icone' || ev.shiftKey;
      e.l = Math.max(2, arr(geste.el + dx));
      if (e.type === 'logo') e.h = null;
      else if (garder) e.h = Math.max(2, arr(geste.eh * e.l / geste.el));
      else e.h = Math.max(2, arr(geste.eh + dy));
    }
    const node = e && document.querySelector(`.page[data-page="${etat.page}"] .el[data-id="${e.id}"]`);
    if (node) { node.replaceWith(rendreElement(e, etat.doc.fondsPerdus, true)); }
    const pageEl = document.querySelector(`.page[data-page="${etat.page}"]`);
    if (pageEl) {
      pageEl.querySelectorAll('.guide').forEach(g => g.remove());
      const b = etat.doc.fondsPerdus;
      if (guides) { for (const x of guides.x) pageEl.append(el('div', { class: 'guide v', style: { left: (b + x) + 'mm' } })); for (const y of guides.y) pageEl.append(el('div', { class: 'guide h', style: { top: (b + y) + 'mm' } })); }
    }
  });
  /* Aimante l'élément déplacé sur les marges de sécurité, les axes de la page et les autres éléments (Alt : libre) */
  function aimanter(e) {
    const f = fmt(), m = REGLES.margeSecurite, seuil = 5 / (PX * etat.zoom), bx = boite(e), l = bx.x2 - bx.x, h = bx.y2 - bx.y;
    const X = [0, m, f.l / 2, f.l - m, f.l], Y = [0, m, f.h / 2, f.h - m, f.h];
    if (f.pli) X.push(f.pli, f.pli / 2, f.pli + (f.l - f.pli) / 2, f.pli - m, f.pli + m);
    for (const o of pageCourante().elements) { if (o === e || o.cache) continue; const q = boite(o); X.push(q.x, (q.x + q.x2) / 2, q.x2); Y.push(q.y, (q.y + q.y2) / 2, q.y2); }
    const proche = (cibles, pts) => { let best = null; for (const c of cibles) for (const [i, p] of pts.entries()) { const d = c - p; if (Math.abs(d) <= seuil && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, c, i }; } return best; };
    const sx = proche(X, [bx.x, bx.x + l / 2, bx.x2]), sy = proche(Y, [bx.y, bx.y + h / 2, bx.y2]);
    if (sx) e.x = Math.round((e.x + sx.d) * 100) / 100;
    if (sy) e.y = Math.round((e.y + sy.d) * 100) / 100;
    return { x: sx ? [sx.c] : [], y: sy ? [sy.c] : [] };
  }
  window.addEventListener('pointerup', (ev) => {
    if (!geste) return;
    const g = geste; geste = null;
    if (g.mode === 'lasso') { if (g.memo) finirLasso(g, ev); return; }
    if (g.memo) toutRendre();
  });
  /* ----- Sélection multiple ----- */
  function selectionMultiple() { return etat.multi && etat.multi.length > 1 ? etat.multi : null; }
  function idsSelection() { return selectionMultiple() ? etat.multi.slice() : (etat.selection ? [etat.selection] : []); }
  function membresGroupe(e) { return e.groupe ? pageCourante().elements.filter(x => x.groupe === e.groupe).map(x => x.id) : [e.id]; }
  function choisirSelection(ids, principal) {
    ids = [...new Set(ids)]; etat.multi = ids.length > 1 ? ids : [];
    etat.selection = ids.includes(principal) ? principal : (ids[ids.length - 1] || null);
  }
  function rectLasso(g, ev) { return { x: Math.min(g.x0, ev.clientX), y: Math.min(g.y0, ev.clientY), x2: Math.max(g.x0, ev.clientX), y2: Math.max(g.y0, ev.clientY) }; }
  function dessinerLasso(ev) {
    let c = document.getElementById('lasso'); if (!c) { c = el('div', { id: 'lasso' }); document.body.append(c); }
    const r = rectLasso(geste, ev); Object.assign(c.style, { left: r.x + 'px', top: r.y + 'px', width: (r.x2 - r.x) + 'px', height: (r.y2 - r.y) + 'px' });
  }
  function finirLasso(g, ev) {
    const c = document.getElementById('lasso'); if (c) c.remove();
    const r = rectLasso(g, ev), pageEl = g.pageEl; if (!pageEl) return;
    const ip = +pageEl.dataset.page, pg = etat.doc.pages[ip]; etat.page = ip;
    // les éléments touchés par le cadre (sauf verrouillés et masqués), groupes complets
    const ids = [];
    pageEl.querySelectorAll('.el[data-id]').forEach(n => {
      const e = pg.elements.find(x => x.id === n.dataset.id); if (!e || e.verrou || e.cache) return;
      const q = n.getBoundingClientRect();
      if (q.right >= r.x && q.left <= r.x2 && q.bottom >= r.y && q.top <= r.y2) ids.push(...membresGroupe(e));
    });
    choisirSelection(g.base.concat(ids)); toutRendre();
  }
  // Aligne ou répartit les éléments sélectionnés les uns par rapport aux autres
  function alignerSelection(mode) {
    const L = idsSelection().map(trouver).filter(x => x && !x.e.verrou).map(x => x.e); if (L.length < 2) return;
    memoriser();
    const B = L.map(boite), X = Math.min(...B.map(b => b.x)), Y = Math.min(...B.map(b => b.y)), X2 = Math.max(...B.map(b => b.x2)), Y2 = Math.max(...B.map(b => b.y2));
    const r2 = (v) => Math.round(v * 100) / 100;
    L.forEach((e, i) => {
      const b = B[i], l = b.x2 - b.x, h = b.y2 - b.y;
      if (mode === 'g') e.x = r2(X); if (mode === 'd') e.x = r2(X2 - l); if (mode === 'c') e.x = r2((X + X2) / 2 - l / 2);
      if (mode === 'h') e.y = r2(Y); if (mode === 'b') e.y = r2(Y2 - h); if (mode === 'm') e.y = r2((Y + Y2) / 2 - h / 2);
      delete e.pile; e.touche = true;
    });
    if (mode === 'rh' || mode === 'rv') {   // répartir : espaces égaux entre les éléments
      const hz = mode === 'rh', o = L.map((e, i) => ({ e, b: B[i] })).sort((a, b) => hz ? a.b.x - b.b.x : a.b.y - b.b.y);
      const total = o.reduce((s, x) => s + (hz ? x.b.x2 - x.b.x : x.b.y2 - x.b.y), 0), ecart = ((hz ? X2 - X : Y2 - Y) - total) / (o.length - 1);
      let pos = hz ? X : Y;
      o.forEach(x => { if (hz) x.e.x = r2(pos); else x.e.y = r2(pos); pos += (hz ? x.b.x2 - x.b.x : x.b.y2 - x.b.y) + ecart; });
    }
    toutRendre();
  }
  function grouperSelection(oui) {
    const L = idsSelection().map(trouver).filter(Boolean); if (!L.length) return;
    memoriser(); const g = 'g' + Math.random().toString(36).slice(2, 8);
    L.forEach(x => { if (oui) x.e.groupe = g; else delete x.e.groupe; });
    toast(oui ? `${L.length} éléments groupés : un clic sur l’un sélectionne le groupe, ⌘ / Ctrl + clic pour l’ajouter à une sélection.` : 'Groupe défait.');
    toutRendre();
  }
  function inspecteurMultiple(z) {
    const L = idsSelection().map(trouver).filter(Boolean), groupe = L.length && L[0].e.groupe && L.every(x => x.e.groupe === L[0].e.groupe);
    const ic = (symbole, tip, fn, cls = '') => el('button', { class: 'btn icone-action ' + cls, 'data-tip': tip, 'aria-label': tip, onclick: fn }, symbole);
    ajouterA(z, el('h2', { class: 'fixe' }, `${L.length} éléments sélectionnés` + (groupe ? ' · groupe' : '')),
      el('div', { class: 'actions-element' },
        ic(groupe ? '⊟' : '⊞', groupe ? 'Dégrouper' : 'Grouper (⌘G)', () => grouperSelection(!groupe)),
        ic('⧉', 'Dupliquer (⌘D)', () => dupliquerSelection()),
        ic('⎘', 'Copier (⌘C), puis coller ici ou dans un autre support (⌘V)', () => copierSelection()),
        ic('⤒', 'Premier plan', () => ordreSelection(1)), ic('⤓', 'Arrière-plan', () => ordreSelection(-1)),
        ic('🔒', 'Verrouiller', () => { memoriser(); L.forEach(x => x.e.verrou = true); toutRendre(); }),
        ic('🗑', 'Supprimer (Suppr)', () => supprimerSelection(), 'danger')),
      el('div', { class: 'champ' }, el('span', { class: 'note' }, 'Aligner les éléments entre eux'),
        el('div', { class: 'barre-outils' }, [['g', '⇤', 'Bords gauches'], ['c', '↔', 'Centres (horizontal)'], ['d', '⇥', 'Bords droits'], ['h', '⤒', 'Hauts'], ['m', '↕', 'Milieux (vertical)'], ['b', '⤓', 'Bas']]
          .map(([k, sy, tip]) => el('button', { class: 'btn', 'data-tip': tip, 'aria-label': tip, onclick: () => alignerSelection(k) }, sy)))),
      L.length > 2 ? el('div', { class: 'champ' }, el('span', { class: 'note' }, 'Répartir avec des espaces égaux'),
        el('div', { class: 'barre-outils' }, el('button', { class: 'btn', onclick: () => alignerSelection('rh') }, '⟷ Horizontalement'), el('button', { class: 'btn', onclick: () => alignerSelection('rv') }, '↕ Verticalement'))) : null,
      el('div', { class: 'champ' }, el('span', { class: 'note' }, 'Aligner l’ensemble sur la zone de sécurité'), barreAlignementEnsemble()));
  }
  function barreAlignementEnsemble() {
    const f = fmt(), m = REGLES.margeSecurite;
    const deplacer = (k) => {
      const L = idsSelection().map(trouver).filter(x => x && !x.e.verrou).map(x => x.e); if (!L.length) return;
      memoriser(); const B = L.map(boite), X = Math.min(...B.map(b => b.x)), Y = Math.min(...B.map(b => b.y)), X2 = Math.max(...B.map(b => b.x2)), Y2 = Math.max(...B.map(b => b.y2));
      const dx = { g: m - X, c: (f.l - (X2 - X)) / 2 - X, d: f.l - m - X2 }[k] ?? 0, dy = { h: m - Y, m: (f.h - (Y2 - Y)) / 2 - Y, b: f.h - m - Y2 }[k] ?? 0;
      L.forEach(e => { e.x = Math.round((e.x + dx) * 100) / 100; e.y = Math.round((e.y + dy) * 100) / 100; delete e.pile; e.touche = true; });
      toutRendre();
    };
    return el('div', { class: 'barre-outils' }, [['g', '⇤', 'À gauche'], ['c', '↔', 'Centrer horizontalement'], ['d', '⇥', 'À droite'], ['h', '⤒', 'En haut'], ['m', '↕', 'Centrer verticalement'], ['b', '⤓', 'En bas']]
      .map(([k, sy, tip]) => el('button', { class: 'btn', 'data-tip': tip, 'aria-label': tip, onclick: () => deplacer(k) }, sy)));
  }
  function dupliquerSelection() {
    const L = idsSelection().map(trouver).filter(Boolean); if (!L.length) return;
    memoriser(); const gs = {}, ids = [];
    L.forEach(x => { const c = JSON.parse(JSON.stringify(x.e)); c.id = 'e' + Math.random().toString(36).slice(2, 9); c.x += 5; c.y += 5; c.verrou = false;
      if (c.groupe) c.groupe = gs[c.groupe] = gs[c.groupe] || 'g' + Math.random().toString(36).slice(2, 8); x.page.elements.push(c); ids.push(c.id); });
    choisirSelection(ids); toutRendre();
  }
  /* Presse-papiers de l'atelier : copier / couper / coller des éléments, y compris d'un support ou d'un projet à l'autre.
     Gardé en mémoire (et dans sessionStorage pour survivre à un rechargement de l'onglet), avec les photos du document qu'il utilise. */
  let presse = null;
  try { presse = JSON.parse(sessionStorage.getItem('atelier-presse-papiers') || 'null'); } catch (e) { presse = null; }
  const cleSource = () => (etat.support ? etat.support.id : 'visuel') + ':' + etat.page;
  function copierSelection(couper) {
    const L = idsSelection().map(trouver).filter(Boolean); if (!L.length) return false;
    const elements = JSON.parse(JSON.stringify(L.map(x => x.e)));
    const ids = new Set(elements.filter(e => e.photo).map(e => e.photo)), images = (etat.doc.images || []).filter(im => ids.has(im.id));
    presse = { elements, images: JSON.parse(JSON.stringify(images)), source: cleSource(), collages: 0 };
    try { sessionStorage.setItem('atelier-presse-papiers', JSON.stringify(presse)); } catch (e) { /* trop lourd : reste en mémoire */ }
    if (couper) { const V = L.filter(x => !x.e.verrou); memoriser(); V.forEach(x => x.page.elements.splice(x.page.elements.indexOf(x.e), 1)); etat.selection = null; etat.multi = []; if (!oublierPartenaires(V.map(x => x.e))) toutRendre(); }
    toast(`${L.length > 1 ? L.length + ' éléments copiés' : 'Élément copié'}${couper ? ' (coupé)' : ''} : ⌘ / Ctrl + V pour coller, ici ou dans un autre support.`);
    return true;
  }
  function collerSelection() {
    if (!presse || !presse.elements || !presse.elements.length) return false;
    memoriser();
    const f = fmt(), pg = pageCourante(), gs = {}, ids = [];
    // photos du document d'origine qui manquent ici
    const imgs = etat.doc.images = etat.doc.images || [];
    for (const im of presse.images || []) if (!imgs.some(x => x.id === im.id)) imgs.push(JSON.parse(JSON.stringify(im)));
    const memePage = presse.source === cleSource(); presse.collages = (presse.collages || 0) + 1;
    const dec = memePage ? 5 * presse.collages : 0;
    const L = JSON.parse(JSON.stringify(presse.elements));
    L.forEach(c => {
      c.id = 'e' + Math.random().toString(36).slice(2, 9); c.verrou = false; delete c.cache;
      ['gen', 'champ', 'liste', 'rang', 'part', 'derive', 'pile', 'exemple', 'tailleBase', 'lPile', 'autoPart', 'pid'].forEach(k => delete c[k]);
      c.touche = true; c.x += dec; c.y += dec;
      if (c.groupe) c.groupe = gs[c.groupe] = gs[c.groupe] || 'g' + Math.random().toString(36).slice(2, 8);
    });
    // l'ensemble reste dans la page (format plus petit, par exemple)
    const B = L.map(boite), X = Math.min(...B.map(b => b.x)), Y = Math.min(...B.map(b => b.y)), X2 = Math.max(...B.map(b => b.x2)), Y2 = Math.max(...B.map(b => b.y2));
    const dx = X2 > f.l ? Math.max(f.l - X2, -X) : (X < 0 ? -X : 0), dy = Y2 > f.h ? Math.max(f.h - Y2, -Y) : (Y < 0 ? -Y : 0);
    L.forEach(c => { c.x = Math.round((c.x + dx) * 100) / 100; c.y = Math.round((c.y + dy) * 100) / 100; pg.elements.push(c); ids.push(c.id); });
    try { sessionStorage.setItem('atelier-presse-papiers', JSON.stringify(presse)); } catch (e) { /* reste en mémoire */ }
    choisirSelection(ids); toutRendre();
    return true;
  }
  function supprimerSelection() {
    const L = idsSelection().map(trouver).filter(x => x && !x.e.verrou); if (!L.length) return;
    memoriser(); L.forEach(x => x.page.elements.splice(x.page.elements.indexOf(x.e), 1)); etat.selection = null; etat.multi = []; if (!oublierPartenaires(L.map(x => x.e))) toutRendre();
  }
  function ordreSelection(sens) {
    const L = idsSelection().map(trouver).filter(Boolean); if (!L.length) return;
    memoriser(); const E = L[0].page.elements, garde = E.filter(e => L.some(x => x.e === e)), autres = E.filter(e => !garde.includes(e));
    E.length = 0; E.push(...(sens > 0 ? autres.concat(garde) : garde.concat(autres))); toutRendre();
  }

  $('#plan').addEventListener('wheel', (ev) => {
    if (!etat.recadrage) return;
    const t = trouver(etat.recadrage), node = sousRecadrage(ev); if (!t || !node) return;
    ev.preventDefault();
    t.e.zoom = Math.round(Math.max(0.2, Math.min(8, (t.e.zoom || 1) * (ev.deltaY < 0 ? 1.04 : 1 / 1.04))) * 1000) / 1000;
    node.replaceWith(rendreElement(t.e, etat.doc.fondsPerdus, true));
  }, { passive: false });
  function basculerRecadrage(e) {
    if (etat.recadrage === e.id) { etat.recadrage = null; toutRendre(); return; }
    memoriser(); etat.recadrage = e.id; toutRendre();
    toast('Faites glisser la photo dans son cadre, molette pour zoomer. Échap pour terminer. (Raccourci : Alt + glisser, à tout moment.)', 6000);
  }
  // Un clic (sans glisser) sur un texte déjà sélectionné place le curseur ; deux clics sélectionnent le mot
  $('#plan').addEventListener('click', (ev) => {
    const id = clicEntree; clicEntree = null;
    if (!id || etat.edition || ev.button !== 0) return;
    const node = document.querySelector(`#plan .el[data-id="${id}"]`), t = trouver(id);
    if (node && t) commencerEdition(t.e, node, ev);
  });
  $('#plan').addEventListener('dblclick', (ev) => {
    if (etat.edition) { const n = ev.target.closest && ev.target.closest('.el'); if (n && n.dataset.id === etat.edition) return; }   // le navigateur sélectionne le mot
    const eEl = cibleSous(ev); if (!eEl) return;
    const t = trouver(eEl.dataset.id); if (!t) return;
    if (t.e.type === 'texte') commencerEdition(t.e, eEl, ev);
    else if (t.e.type === 'image') choisirPhoto(t.e);
    else if (t.e.type === 'icone') choisirIcone(t.e);
  });

  function commencerEdition(e, node, ev) {
    etat.edition = e.id; etat.plage = null;
    const n2 = rendreElement(e, etat.doc.fondsPerdus, true); node.replaceWith(n2);   // texte en lignes de paragraphe
    const c = n2.querySelector('.contenu');
    c.setAttribute('contenteditable', 'true'); normaliser(c); rafraichirLignes(c, e); c.focus({ preventScroll: true });
    // comme dans un traitement de texte : le double-clic sélectionne le mot visé
    const pt = ev && document.caretRangeFromPoint ? document.caretRangeFromPoint(ev.clientX, ev.clientY) : null, s = getSelection();
    if (pt && c.contains(pt.startContainer)) {
      s.removeAllRanges(); s.addRange(pt);
      if (ev.detail !== 1 && pt.startContainer.nodeType === 3 && s.modify) { s.modify('move', 'backward', 'word'); s.modify('extend', 'forward', 'word'); }
    } else { const r = document.createRange(); r.selectNodeContents(c); s.removeAllRanges(); s.addRange(r); }
    if (s.rangeCount) etat.plage = s.getRangeAt(0).cloneRange();
    const sortie = (evt) => {
      const r = evt.relatedTarget; if (r && (c.contains(r) || barreTexte.contains(r))) return;
      setTimeout(() => { const a = document.activeElement; if (etat.edition === e.id && !(a && (c.contains(a) || barreTexte.contains(a)))) terminerEdition(); }, 0);
    };
    c.addEventListener('focusout', sortie); barreTexte.onfocusout = sortie;
    c.addEventListener('keydown', clavierTexte);
    c.addEventListener('paste', collerTexte);
    c.addEventListener('beforeinput', avantSaisie);
    c.addEventListener('mousedown', clicsTexte);
    c.addEventListener('input', () => { normaliser(c); rafraichirLignes(c, e); });
    montrerBarre(true);
  }
  function nettoyerHtml(h) {
    const t = document.createElement('div'); t.innerHTML = h;
    t.querySelectorAll('.pico, .marq').forEach(n => n.remove());
    // réglages d'un paragraphe : balise vide en tête de ligne
    t.querySelectorAll('[data-p]').forEach(n => { const v = ecrireP(lireP(n.dataset.p)); if (v && n.nodeName !== 'SPAN') { const sp = document.createElement('span'); sp.dataset.p = v; n.prepend(sp); } });
    t.querySelectorAll('strike').forEach(n => { const x = document.createElement('s'); x.append(...n.childNodes); n.replaceWith(x); });
    // Blocs créés à l'écriture (Entrée crée un <div> ou un <p>) ou au rendu (points de liste,
    // paragraphes) : on les remplace par des retours à la ligne, du plus profond au premier,
    // sinon les lignes se recollent en sortant du cadre.
    [...t.querySelectorAll('div, p, li')].reverse().forEach(n => {
      if (n.lastChild && n.lastChild.nodeName === 'BR') n.lastChild.remove();   // <br> final ou ligne vide (<div><br></div>) : simple marque de place
      const avant = n.previousSibling;
      const contenuAvant = avant && !(avant.nodeType === 3 && !avant.textContent.trim() && !avant.previousSibling);
      if (contenuAvant) {
        n.before(document.createElement('br'));
        if (n.nodeName === 'P') n.before(document.createElement('br'));   // fin de paragraphe = ligne vide
      }
      n.replaceWith(...n.childNodes);
    });
    t.querySelectorAll('*').forEach(n => {
      const tag = n.tagName.toLowerCase();
      if (!['b', 'strong', 'i', 'em', 'u', 's', 'sup', 'sub', 'br', 'mark', 'span'].includes(tag)) { n.replaceWith(...n.childNodes); return; }
      const garde = { 'data-c': /^([a-z-]+|#[0-9A-Fa-f]{6})$/, 'data-g': /^[1-9]00$/, 'data-i': /^[01]$/, 'data-t': /^\d+(\.\d+)?$/, 'data-d': /^[#\w-]+,[#\w-]+$/, 'data-v': /^-?\d+(\.\d+)?$/,
        'data-u': /^1$/, 'data-x': /^1$/, 'data-e': /^(sup|sub)$/, 'data-p': /^[a-z]+:[\w.]+(;[a-z]+:[\w.]+)*$/ };
      [...n.attributes].forEach(a => { if (!(tag === 'span' && garde[a.name] && garde[a.name].test(a.value))) n.removeAttribute(a.name); });
      if (tag === 'span' && !n.attributes.length) n.replaceWith(...n.childNodes);
      else if (tag !== 'br' && !(tag === 'span' && n.dataset.p) && !n.textContent && !n.querySelector('br')) n.remove();   // balise vide
    });
    // deux passages voisins mis en forme de la même façon n'en font qu'un
    let fusion = true;
    while (fusion) {
      fusion = false;
      t.querySelectorAll('span, b, strong, i, em, u, s, sup, sub, mark').forEach(n => {
        const v = n.nextSibling;
        if (n.dataset.p || !v || !n.parentNode || v.nodeType !== 1 || v.nodeName !== n.nodeName || v.cloneNode(false).outerHTML !== n.cloneNode(false).outerHTML) return;
        n.append(...v.childNodes); v.remove(); fusion = true;
      });
    }
    let html = t.innerHTML.replace(/&nbsp;/g, ' ');
    const finVide = /(<br>\s*(<span data-p="[^"]*"><\/span>)?\s*)$/;
    while (finVide.test(html) && !/^\s*(<span data-p="[^"]*"><\/span>)?\s*<br>\s*$/.test(html)) html = html.replace(finVide, '');   // pas de ligne vide finale
    if (/^\s*(<span data-p="[^"]*"><\/span>)?\s*$/.test(html)) html = '';
    return html;
  }
  function terminerEdition() {
    if (!etat.edition) return;
    const t = trouver(etat.edition), node = editeur(); etat.edition = false; etat.plage = null; montrerBarre(false); barreTexte.onfocusout = null;
    if (!t) return;
    if (node) { const h = nettoyerHtml(node.innerHTML); if (h !== t.e.html) { memoriser(); t.e.html = h; t.e.modifie = true; delete t.e.exemple; if (!((t.e.champ === 'contact' || t.e.champ === 'partenairesMention') && verifierPied()) && (t.e.pile || t.e.auto)) ajusterTextes(etat.doc, (e) => e === t.e); } }
    toutRendre();
  }

  document.addEventListener('keydown', (ev) => {
    const cmd = ev.metaKey || ev.ctrlKey;
    if (etat.edition) { if (ev.key === 'Escape') document.activeElement.blur(); return; }
    if (ev.key === 'Escape' && etat.recadrage) { etat.recadrage = null; toutRendre(); return; }
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (cmd && ev.key.toLowerCase() === 'z') { ev.preventDefault(); ev.shiftKey ? retablir() : annuler(); return; }
    if (cmd && ev.key.toLowerCase() === 'a' && !ev.shiftKey) {   // tout sélectionner sur la page (sauf verrouillés et masqués)
      ev.preventDefault(); choisirSelection(pageCourante().elements.filter(e => !e.verrou && !e.cache).map(e => e.id)); toutRendre(); return;
    }
    if (cmd && !ev.shiftKey && !ev.altKey && ['c', 'x', 'v'].includes(ev.key.toLowerCase())) {
      const k = ev.key.toLowerCase();
      if (window.getSelection && String(window.getSelection()).trim() && k !== 'v') return;   // texte sélectionné dans l'interface : copie normale
      if (k === 'v' ? collerSelection() : copierSelection(k === 'x')) ev.preventDefault();
      return;
    }
    if (selectionMultiple()) {
      if (ev.key === 'Escape') { etat.multi = []; etat.selection = null; toutRendre(); return; }
      if (cmd && ev.key.toLowerCase() === 'd') { ev.preventDefault(); dupliquerSelection(); return; }
      if (cmd && ev.key.toLowerCase() === 'g') { ev.preventDefault(); grouperSelection(!ev.shiftKey); return; }
      if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); supprimerSelection(); return; }
      const pas = ev.shiftKey ? 5 : 0.5, d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[ev.key];
      if (d) { ev.preventDefault(); memoriser(); idsSelection().map(trouver).forEach(x => { if (x && !x.e.verrou) { delete x.e.pile; x.e.touche = true; x.e.x += d[0]; x.e.y += d[1]; } }); toutRendre(); }
      return;
    }
    const t = etat.selection && trouver(etat.selection); if (!t) return;
    if (cmd && ev.key.toLowerCase() === 'g' && t.e.groupe && ev.shiftKey) { ev.preventDefault(); grouperSelection(false); return; }
    if (cmd && ev.key.toLowerCase() === 'd') { ev.preventDefault(); dupliquer(t); return; }
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && !t.e.verrou) { ev.preventDefault(); supprimer(t); return; }
    const pas = ev.shiftKey ? 5 : 0.5;
    const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[ev.key];
    if (d && !t.e.verrou) { ev.preventDefault(); memoriser(); delete t.e.pile; t.e.touche = true; t.e.x += d[0]; t.e.y += d[1]; toutRendre(); }
  });

  function dupliquer(t) { memoriser(); const c = JSON.parse(JSON.stringify(t.e)); c.id = 'e' + Math.random().toString(36).slice(2, 9); c.x += 5; c.y += 5; c.verrou = false; if (c.role) c.role = c.role === 'partenaire' ? 'partenaire' : c.role; t.page.elements.push(c); etat.selection = c.id; toutRendre(); }
  function supprimer(t) { memoriser(); t.page.elements.splice(t.page.elements.indexOf(t.e), 1); etat.selection = null; if (!oublierPartenaires([t.e])) toutRendre(); }

  /* ================= Paragraphes et mise en forme fine (façon traitement de texte) ================= */
  // Une ligne du texte (séparée par <br>) est un paragraphe. Ses réglages propres sont gardés dans une
  // balise vide en tête de ligne, <span data-p="l:rond;n:2;a:c"></span>, que le générateur et les
  // contrôles ignorent. Clés : l liste (rond, carre, tiret, fleche, numero, picto ; non = sans liste
  // malgré la liste du bloc), n niveau 1 à 5, a alignement (g, c, d, j), r retrait (mm), av / ap espace
  // avant / après (mm), h interligne, s suite du point précédent (Maj + Entrée), k saut de colonne.
  const NB = /^\d{1,3}(\.\d{1,2})?$/;
  const CLES_P = { l: /^(rond|carre|tiret|fleche|numero|picto|non)$/, n: /^[1-5]$/, a: /^[gcdj]$/, r: NB, av: NB, ap: NB, h: /^[0-3](\.\d{1,2})?$/, s: /^1$/, k: /^1$/ };
  const ALIGN_P = { g: 'left', c: 'center', d: 'right', j: 'justify' };
  const lireP = (s) => { const o = {}; String(s || '').split(';').forEach(x => { const i = x.indexOf(':'), k = x.slice(0, i), v = x.slice(i + 1); if (CLES_P[k] && CLES_P[k].test(v)) o[k] = v; }); return o; };
  const ecrireP = (o) => Object.keys(CLES_P).filter(k => o[k] != null && o[k] !== '' && !(k === 'n' && +o[k] === 1) && CLES_P[k].test(String(o[k]))).map(k => k + ':' + o[k]).join(';');
  const RE_P = /^\s*<span data-p="([^"]*)"><\/span>/;
  const decouperLignes = (html) => String(html || '').split(/<br\s*\/?>/i).map(x => { const m = x.match(RE_P); return { p: m ? lireP(m[1]) : {}, html: m ? x.slice(m[0].length) : x }; });
  const avecLignes = (e) => !!typeListe(e) || e.espacePara > 0 || /data-p=/.test(e.html || '');
  const sansTexte = (h) => !String(h || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  function htmlLignes(e) {
    return decouperLignes(e.html).map(({ p, html }) => {
      const s = ecrireP(p);
      return `<div class="lp"${s ? ` data-p="${s}"` : ''}>${html}${sansTexte(html) ? '<br>' : ''}</div>`;
    }).join('');
  }
  // Réglages de liste du bloc : retrait de la puce et décalage par niveau, en mm
  const retraitPuce = (e) => e.retrait ?? Math.round(e.taille * 0.3528 * 1.6 * 10) / 10;
  const pasNiveau = (e) => e.pasNiveau ?? retraitPuce(e);
  const PUCES_NIVEAUX = ['•', '◦', '▪', '•', '◦'];
  const romain = (n) => ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv'][n] || String(n);
  const lettre = (n) => n <= 26 ? String.fromCharCode(96 + n) : String(n);
  const numero = (k, n) => [(x) => x + '.', (x) => lettre(x) + '.', (x) => romain(x) + '.', (x) => x + ')', (x) => lettre(x) + ')'][n - 1](k);
  const estMarque = (x) => x && x.nodeType === 1 && (x.classList.contains('marq') || x.classList.contains('pico'));
  const texteLigne = (d) => [...d.childNodes].filter(x => !estMarque(x)).map(x => x.textContent).join('');
  // Applique à chaque ligne ses retraits, alignement, espacements et sa puce (au rendu et pendant la saisie)
  function rafraichirLignes(c, e) {
    const edit = c.isContentEditable, defaut = typeListe(e), coulP = hex(e.couleurPuce || e.accent || e.couleur);
    const rp = retraitPuce(e), pas = pasNiveau(e), ecart = e.espaceLignes ?? Math.round(e.taille * 0.3528 * 0.5 * 10) / 10;
    const ic = icone(e.puces || 'Coche'), cpt = [0, 0, 0, 0, 0, 0];
    const lignes = [...c.children].filter(d => d.classList.contains('lp'));
    let prec = null;
    lignes.forEach((d, i) => {
      const p = lireP(d.dataset.p), n = +(p.n || 1), vide = !texteLigne(d).trim() && !d.querySelector('img');
      const tp = p.l === 'non' ? '' : (p.l || defaut), suite = !!(p.s && prec);
      const avecMarque = tp && !suite && (edit || !vide);
      if (avecMarque && tp === 'numero') { cpt[n]++; for (let k = n + 1; k < 6; k++) cpt[k] = 0; }
      else if (avecMarque) { for (let k = n; k < 6; k++) cpt[k] = 0; }
      else if (!tp && !vide && !suite) cpt.fill(0);
      const base = (+p.r || 0) + (n - 1) * pas;
      d.style.paddingLeft = (tp ? base + rp : base) ? (tp ? base + rp : base) + 'mm' : '';
      d.style.textAlign = ALIGN_P[p.a] || '';
      d.style.lineHeight = p.h || '';
      const sep = vide && e.espacePara > 0 && !tp;
      d.classList.toggle('sep', sep);
      d.style.height = sep ? e.espacePara + 'mm' : '';
      let mt = 0;
      if (p.av != null && !suite) mt = +p.av;
      else if (tp && !suite && prec && prec.liste && !sep) mt = ecart;
      d.style.marginTop = mt ? mt + 'mm' : '';
      const suivante = lignes[i + 1], suiteApres = suivante && lireP(suivante.dataset.p).s;
      d.style.marginBottom = p.ap && !suiteApres ? p.ap + 'mm' : '';
      d.style.breakBefore = p.k ? 'column' : '';
      // puce : toujours en tête de ligne ; les puces égarées (lignes fusionnées) sont retirées
      [...d.querySelectorAll('.marq, .pico')].forEach(m => { if (!(avecMarque && m === d.firstChild)) m.remove(); });
      if (avecMarque) {
        let m = d.firstChild;
        const veut = tp === 'picto' ? 'pico' : 'marq';
        if (!estMarque(m) || !m.classList.contains(veut)) { m = el('i', { class: veut, contenteditable: 'false' }); d.prepend(m); }
        m.style.left = base + 'mm';
        if (veut === 'pico') Object.assign(m.style, { backgroundColor: coulP, webkitMaskImage: `url(${ic.src})`, maskImage: `url(${ic.src})` });
        else {
          m.style.color = coulP;
          const t = tp === 'numero' ? numero(cpt[n], n) : tp === 'rond' ? PUCES_NIVEAUX[n - 1] : MARQUES_LISTE[tp];
          if (m.textContent !== t) m.textContent = t;
        }
      }
      prec = { liste: !!tp };
    });
  }
  // Styles d'un passage mis en forme (span data-…) : couleur, graisse, italique, taille, soulignement, barré, exposant
  function stylerSpan(sp) {
    const D = sp.dataset, fin = (g) => thinLocale && +g === 100;
    sp.removeAttribute('style');
    if (sp.classList.contains('insec')) sp.style.whiteSpace = 'nowrap';   // mot composé insécable (titres)
    if (D.c) sp.style.color = hex(D.c);
    if (D.g) { sp.style.fontWeight = fin(D.g) ? 300 : D.g; if (fin(D.g)) sp.style.fontFamily = '"Marianne Fin", ' + FAMILLES.marianne; }
    if (D.i) sp.style.fontStyle = D.i === '1' ? 'italic' : 'normal';
    if (D.t) sp.style.fontSize = D.t + 'pt';
    if (D.v) Object.assign(sp.style, { position: 'relative', top: (-D.v) + 'em' });
    const deco = [D.u === '1' && 'underline', D.x === '1' && 'line-through'].filter(Boolean).join(' ');
    if (deco) sp.style.textDecoration = deco;
    if (D.e) Object.assign(sp.style, { verticalAlign: D.e === 'sup' ? 'super' : 'sub', fontSize: D.t ? D.t + 'pt' : '0.68em', lineHeight: 0 });
    if (D.d) { const [a, b] = D.d.split(','); Object.assign(sp.style, { backgroundImage: `linear-gradient(90deg, ${hex(a)}, ${hex(b)})`, webkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }); }
  }

  /* ---- Édition ---- */
  const barreTexte = $('#barre-texte');
  const editeur = () => etat.edition ? document.querySelector(`#plan .el[data-id="${etat.edition}"] .contenu[contenteditable]`) : null;
  const elementEdite = () => { const t = etat.edition && trouver(etat.edition); return t ? t.e : null; };
  function plageEdition() {
    const c = editeur(); if (!c) return null;
    const s = getSelection();
    if (s.rangeCount && c.contains(s.getRangeAt(0).commonAncestorContainer)) return s.getRangeAt(0);
    if (etat.plage && c.contains(etat.plage.commonAncestorContainer)) return etat.plage;
    return null;
  }
  function choisirPlage(r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); etat.plage = r.cloneRange(); }
  const ligneDe = (n, c) => { let x = n && (n.nodeType === 1 ? n : n.parentNode); while (x && x.parentNode !== c) x = x.parentNode; return x && x.classList && x.classList.contains('lp') ? x : null; };
  function lignesDe(c, r) {
    const L = [...c.children].filter(d => d.classList.contains('lp'));
    if (r.collapsed) { const d = ligneDe(r.startContainer, c); return d ? [d] : L.slice(0, 1); }
    const res = L.filter(d => r.intersectsNode(d));
    // une sélection qui s'arrête au tout début d'une ligne ne la prend pas
    if (res.length > 1) { const der = res[res.length - 1], t = document.createRange(); t.selectNodeContents(der); t.setEnd(r.endContainer, r.endOffset); if (!t.toString()) res.pop(); }
    return res;
  }
  // S'assure que le contenu édité n'est fait que de lignes (le navigateur peut en laisser hors ligne)
  function normaliser(c) {
    let courante = null;
    for (const n of [...c.childNodes]) {
      if (n.nodeType === 1 && n.classList.contains('lp')) { courante = null; continue; }
      if (n.nodeType === 1 && /^(DIV|P)$/.test(n.nodeName)) { n.classList.add('lp'); n.removeAttribute('style'); courante = null; continue; }
      if (n.nodeType === 3 && !n.textContent.trim() && !courante) { n.remove(); continue; }
      if (!courante) { courante = el('div', { class: 'lp' }); n.before(courante); }
      courante.append(n);
    }
    if (!c.querySelector(':scope > .lp')) c.append(el('div', { class: 'lp' }, el('br')));
    c.querySelectorAll(':scope > .lp').forEach(d => { if (!texteLigne(d) && !d.querySelector('br, img')) d.append(el('br')); });
  }
  function debutContenu(d) { const m = d.firstChild; const r = document.createRange(); if (estMarque(m)) r.setStartAfter(m); else r.setStart(d, 0); r.collapse(true); return r; }
  function placerDebut(d) {
    const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT, { acceptNode: (x) => x.parentNode.closest('.marq') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const t = w.nextNode(), r = document.createRange();
    if (t) r.setStart(t, 0); else { const p = debutContenu(d); r.setStart(p.startContainer, p.startOffset); }
    r.collapse(true); choisirPlage(r);
  }
  function auDebut(d, r) { const t = debutContenu(d); t.setEnd(r.startContainer, r.startOffset); return !t.toString(); }
  // Coupe la ligne au curseur : la suite part sur une nouvelle ligne qui reprend les réglages donnés
  function couperLigne(c, e, d, r, p) {
    r.deleteContents();
    const fin = document.createRange(); fin.setStart(r.startContainer, r.startOffset); fin.setEnd(d, d.childNodes.length);
    if (estMarque(d.firstChild) && fin.comparePoint(d.firstChild, 0) >= 0) fin.setStartAfter(d.firstChild);
    const reste = fin.extractContents();
    reste.querySelectorAll('.marq, .pico').forEach(x => x.remove());
    const n = el('div', { class: 'lp' }); const s = ecrireP(p); if (s) n.dataset.p = s;
    n.append(reste);
    // les balises vides laissées par la coupure ne gardent pas le curseur : on les enlève
    [...n.querySelectorAll('span, b, i, u, s, sup, sub, mark, strong, em')].reverse().forEach(x => { if (!x.textContent && !x.querySelector('br')) x.remove(); });
    [...d.querySelectorAll('span, b, i, u, s, sup, sub, mark, strong, em')].reverse().forEach(x => { if (!x.textContent && !x.querySelector('br')) x.remove(); });
    d.after(n);
    normaliser(c); rafraichirLignes(c, e);
    placerDebut(n);
    return n;
  }
  // Efface une sélection, même à cheval sur plusieurs lignes : la première ligne garde ses réglages et reçoit la fin de la dernière
  function effacerSelection(c, e, r) {
    const L = lignesDe(c, r); if (!L.length) { r.deleteContents(); return r; }
    const d1 = L[0], dn = ligneDe(r.endContainer, c) || L[L.length - 1];
    if (estMarque(d1.firstChild) && r.comparePoint(d1.firstChild, 0) >= 0) r.setStartAfter(d1.firstChild);
    r.deleteContents();
    if (dn !== d1 && dn.parentNode) { [...dn.childNodes].forEach(x => { if (!estMarque(x)) d1.append(x); }); dn.remove(); }
    [...c.children].forEach(x => { if (x !== d1 && x.classList.contains('lp') && r.intersectsNode(x) && !texteLigne(x)) x.remove(); });
    normaliser(c); rafraichirLignes(c, e);
    const nr = document.createRange(); nr.setStart(r.startContainer.isConnected ? r.startContainer : d1, r.startContainer.isConnected ? r.startOffset : 0); nr.collapse(true);
    if (nr.startContainer === d1 && nr.startOffset === 0 && estMarque(d1.firstChild)) nr.setStartAfter(d1.firstChild);
    choisirPlage(nr); return nr;
  }
  function avantSaisie(ev) {
    const c = ev.currentTarget, e = elementEdite(), r = plageEdition(); if (!e || !r || r.collapsed) return;
    if (!/^(delete|insertText|insertReplacementText)/.test(ev.inputType) || lignesDe(c, r).length < 2) return;
    effacerSelection(c, e, r);
    if (ev.inputType.startsWith('delete')) ev.preventDefault();
  }
  // Triple clic : tout le paragraphe (sans la puce, sans déborder sur la ligne suivante), comme dans Word
  function clicsTexte(ev) {
    if (ev.detail < 3 || ev.button !== 0) return;
    const c = ev.currentTarget, d = ligneDe(ev.target, c) || ligneDe(document.caretRangeFromPoint?.(ev.clientX, ev.clientY)?.startContainer, c);
    if (!d) return;
    ev.preventDefault();
    const r = debutContenu(d); r.setEnd(d, d.childNodes.length);
    if (d.lastChild && d.lastChild.nodeName === 'BR') r.setEndBefore(d.lastChild);
    choisirPlage(r); majBarre();
  }
  function curseurAuPlusPres(ev) {
    const c = editeur(); if (!c) return;
    let r = document.caretRangeFromPoint ? document.caretRangeFromPoint(ev.clientX, ev.clientY) : null;
    if (!r || !c.contains(r.startContainer)) {
      const L = c.querySelectorAll(':scope > .lp'), b = c.getBoundingClientRect(); if (!L.length) return;
      // au-dessus du texte : début ; sinon fin de la ligne la plus proche verticalement
      let d = L[L.length - 1];
      if (ev.clientY < b.top) d = L[0];
      else for (const x of L) { const q = x.getBoundingClientRect(); if (ev.clientY <= q.bottom) { d = x; break; } }
      r = ev.clientY < b.top ? debutContenu(d) : document.createRange();
      if (ev.clientY >= b.top) { r.selectNodeContents(d); if (d.lastChild && d.lastChild.nodeName === 'BR') r.setEndBefore(d.lastChild); r.collapse(false); }
    }
    c.focus({ preventScroll: true }); choisirPlage(r); majBarre();
  }
  function clavierTexte(ev) {
    const c = ev.currentTarget, e = elementEdite(); if (!e) return;
    const cmd = ev.metaKey || ev.ctrlKey, k = ev.key.toLowerCase();
    if (cmd && !ev.altKey) {
      const raccourcis = {
        b: () => basculer('g'), i: () => basculer('i'), u: () => basculer('u'),
        e: () => alignerParagraphes('c'), l: () => ev.shiftKey ? basculerListe('puces') : alignerParagraphes('g'), r: () => alignerParagraphes('d'), j: () => alignerParagraphes('j'),
        ' ': () => effacerMiseEnForme(),
        a: () => { const L = c.querySelectorAll(':scope > .lp'); if (!L.length) return; const r = debutContenu(L[0]); r.setEnd(L[L.length - 1], L[L.length - 1].childNodes.length); choisirPlage(r); }
      };
      let f = raccourcis[k];
      if (k === '>' || (ev.shiftKey && ev.code === 'Period')) f = () => changerTaille(1);
      if (k === '<' || (ev.shiftKey && ev.code === 'Comma')) f = () => changerTaille(-1);
      if (k === '=') f = () => basculer('e', 'sub');
      if (k === '+') f = () => basculer('e', 'sup');
      if (f) { ev.preventDefault(); f(); majBarre(); return; }
      return;
    }
    if (ev.key === 'F3' && ev.shiftKey) { ev.preventDefault(); changerCasse(); return; }
    const r = plageEdition(); if (!r) return;
    const d = ligneDe(r.startContainer, c);
    if (ev.key === 'Tab') { ev.preventDefault(); niveau(ev.shiftKey ? -1 : 1); return; }
    if (!d) return;
    const p = lireP(d.dataset.p), liste = p.l === 'non' ? '' : (p.l || typeListe(e));
    if (ev.key === 'Enter') {
      ev.preventDefault();
      // Entrée sur un point vide : on remonte d'un niveau, puis on sort de la liste (comme Word)
      if (liste && !p.s && r.collapsed && !texteLigne(d).trim()) {
        if (+(p.n || 1) > 1) p.n = String(+p.n - 1); else { if (typeListe(e)) p.l = 'non'; else delete p.l; delete p.n; }
        const s = ecrireP(p); if (s) d.dataset.p = s; else delete d.dataset.p;
        rafraichirLignes(c, e); placerDebut(d); return;
      }
      const q = Object.assign({}, p); delete q.k;
      if (ev.shiftKey) q.s = '1'; else delete q.s;
      const r2 = r.collapsed ? r : effacerSelection(c, e, r);
      couperLigne(c, e, ligneDe(r2.startContainer, c) || d, r2, q); majBarre(); return;
    }
    // Retour arrière au début d'un point : la puce part d'abord, puis le retrait
    if (ev.key === 'Backspace' && r.collapsed && auDebut(d, r)) {
      if (liste && !p.s) { ev.preventDefault(); if (typeListe(e)) p.l = 'non'; else delete p.l; }
      else if (+(p.n || 1) > 1) { ev.preventDefault(); p.n = String(+p.n - 1); }
      else if (p.s) { ev.preventDefault(); delete p.s; }
      else return;
      const s = ecrireP(p); if (s) d.dataset.p = s; else delete d.dataset.p;
      rafraichirLignes(c, e); placerDebut(d); majBarre();
    }
  }
  // Coller : texte seul (la mise en forme d'origine ne suit pas la charte) ; chaque ligne collée devient une ligne
  function collerTexte(ev) {
    ev.preventDefault();
    const c = ev.currentTarget, e = elementEdite(); if (!e) return;
    const lignes = (ev.clipboardData.getData('text/plain') || '').replace(/\r/g, '').split('\n');
    let r = plageEdition(); if (!r) return;
    if (!r.collapsed) r = effacerSelection(c, e, r);
    lignes.forEach((t, i) => {
      if (i > 0) { const d = ligneDe(r.startContainer, c); if (!d) return; const q = lireP(d.dataset.p); delete q.k; delete q.s; couperLigne(c, e, d, r, q); r = plageEdition(); }
      if (!t) return;
      r.deleteContents(); const n = document.createTextNode(t); r.insertNode(n);
      r = document.createRange(); r.setStartAfter(n); r.collapse(true); choisirPlage(r);
    });
    normaliser(c); rafraichirLignes(c, e);
  }

  /* ---- Mise en forme d'un passage ---- */
  // Clés : c couleur, g graisse, i italique, t taille (pt), u souligné, x barré, e exposant / indice, m mise en valeur
  const BALISES = { g: ['B', 'STRONG'], i: ['I', 'EM'], u: ['U'], x: ['S', 'STRIKE'], e: ['SUP', 'SUB'], m: ['MARK'], c: [], t: [] };
  const TOUTES = ['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SUP', 'SUB', 'MARK'];
  function oter(n, cle) {   // retire un réglage (ou tous, '*') d'un nœud
    if (n.nodeType !== 1 || estMarque(n) || n.classList.contains('lp')) return;
    const tags = cle === '*' ? TOUTES : BALISES[cle];
    if (tags.includes(n.nodeName)) { n.replaceWith(...n.childNodes); return; }
    if (n.nodeName === 'SPAN') {
      if (cle === '*') ['c', 'g', 'i', 't', 'u', 'x', 'e', 'v', 'd'].forEach(k => delete n.dataset[k]); else delete n.dataset[cle];
      stylerSpan(n);
    }
  }
  // Fait remonter n juste sous la ligne d en coupant ses ancêtres ; renvoie les copies d'ancêtres qui l'entourent
  function separer(n, d) {
    const chaine = [];
    while (n.parentNode && n.parentNode !== d) {
      const A = n.parentNode, avant = A.cloneNode(false), apres = A.cloneNode(false), milieu = A.cloneNode(false);
      while (A.firstChild && A.firstChild !== n) avant.append(A.firstChild);
      while (n.nextSibling) apres.append(n.nextSibling);
      milieu.append(n);
      const garder = (x) => x.textContent || x.querySelector('br, img');
      A.replaceWith(...[garder(avant) ? avant : null, milieu, garder(apres) ? apres : null].filter(Boolean));
      chaine.push(milieu); n = milieu;
    }
    return chaine;
  }
  function morceaux(c, r) {   // la sélection découpée ligne par ligne, sans les puces
    return lignesDe(c, r).map(d => {
      const sr = document.createRange(); sr.selectNodeContents(d);
      if (estMarque(d.firstChild)) sr.setStartAfter(d.firstChild);
      if (r.compareBoundaryPoints(Range.START_TO_START, sr) > 0) sr.setStart(r.startContainer, r.startOffset);
      if (r.compareBoundaryPoints(Range.END_TO_END, sr) < 0) sr.setEnd(r.endContainer, r.endOffset);
      return { d, sr };
    }).filter(x => x.sr.toString());
  }
  // Applique un réglage au passage sélectionné (val null = retire ce réglage)
  function appliquer(cle, val) {
    const c = editeur(), r = plageEdition(); if (!c || !r) return false;
    if (r.collapsed) { toast('Sélectionnez d’abord les mots ou les caractères à modifier.'); return false; }
    const faits = [];
    for (const { d, sr } of morceaux(c, r)) {
      const frag = sr.extractContents();
      [...frag.querySelectorAll('*')].reverse().forEach(x => oter(x, cle));
      const sp = document.createElement(cle === 'm' && val ? 'mark' : 'span');
      if (val != null && cle !== 'm') sp.dataset[cle] = val;
      sp.append(frag); sr.insertNode(sp);
      separer(sp, d).forEach(a => oter(a, cle));
      if (sp.nodeName === 'SPAN') stylerSpan(sp);
      if (cle === '*' || (cle === 'm' && val)) styler(c);
      faits.push(sp);
    }
    if (!faits.length) return false;
    const nr = document.createRange(); nr.setStartBefore(faits[0]); nr.setEndAfter(faits[faits.length - 1]); choisirPlage(nr);
    return true;
  }
  function styler(c) { const e = elementEdite(); c.querySelectorAll('span').forEach(stylerSpan); if (e) c.querySelectorAll('mark').forEach(m => { m.removeAttribute('style'); if (e.accentStyle === 'surligne') Object.assign(m.style, { background: hex(e.accent || 'blanc'), color: hex(e.accentTexte || 'bleu'), padding: '0 .12em', webkitBoxDecorationBreak: 'clone', boxDecorationBreak: 'clone' }); else Object.assign(m.style, { background: 'none', color: hex(e.accent || 'orange') }); }); }
  // Les nœuds de texte de la sélection (hors puces)
  function textesDe(r) {
    const racine = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentNode, res = [];
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) if (r.intersectsNode(t) && t.textContent.trim() && !t.parentNode.closest('.marq')) res.push(t);
    return res;
  }
  function aEtat(cle, t) {   // ce passage a-t-il déjà ce réglage ?
    const s = getComputedStyle(t.parentNode);
    if (cle === 'g') return +s.fontWeight >= 600;
    if (cle === 'i') return s.fontStyle === 'italic';
    if (cle === 'm') return !!t.parentNode.closest('mark');
    if (cle === 'e') return !!t.parentNode.closest('[data-e], sup, sub');
    const deco = cle === 'u' ? 'underline' : 'line-through';
    for (let x = t.parentNode; x && !x.classList?.contains('contenu'); x = x.parentNode) if (getComputedStyle(x).textDecorationLine.includes(deco)) return true;
    return false;
  }
  function basculer(cle, val) {
    const r = plageEdition(); if (!r) return;
    const T = textesDe(r), deja = T.length && T.every(t => aEtat(cle, t));
    const oui = { g: '700', i: '1', u: '1', x: '1', m: '1', e: val || 'sup' }[cle], non = { g: '400', i: '0' }[cle];
    if (cle === 'e' && deja && T.every(t => (t.parentNode.closest('[data-e]')?.dataset.e || (t.parentNode.closest('sup') ? 'sup' : 'sub')) === oui)) return appliquer('e', null);
    if (cle === 'e') return appliquer('e', oui);
    appliquer(cle, deja ? (non ?? null) : oui);
  }
  function tailleSelection() { const r = plageEdition(); const T = r && textesDe(r); const n = T && T[0] ? T[0].parentNode : (r && (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentNode)); return n ? Math.round(parseFloat(getComputedStyle(n).fontSize) * 0.75 * 2) / 2 : null; }
  function changerTaille(sens) { const t = tailleSelection(); if (t) appliquer('t', String(Math.max(4, Math.round((t + sens) * 2) / 2))); }
  function changerCasse() {
    const r = plageEdition(); if (!r || r.collapsed) return;
    const texte = r.toString(), maj = texte === texte.toLocaleUpperCase('fr'), min = texte === texte.toLocaleLowerCase('fr');
    const mode = maj ? 'min' : min ? 'mot' : 'maj';
    let prec = ' ';
    for (const t of textesDe(r)) {
      const a = t === r.startContainer ? r.startOffset : 0, b = t === r.endContainer ? r.endOffset : t.length;
      const v = t.textContent, mid = [...v.slice(a, b)].map(ch => {
        const u = mode === 'maj' || (mode === 'mot' && !/[\p{L}\p{N}’']/u.test(prec)) ? ch.toLocaleUpperCase('fr') : ch.toLocaleLowerCase('fr');
        prec = ch; return u.length === ch.length ? u : ch;
      }).join('');
      t.textContent = v.slice(0, a) + mid + v.slice(b);
    }
    // la sélection suit les nœuds modifiés
    const T = textesDe(r); if (T.length) { const nr = document.createRange(); nr.setStart(r.startContainer, Math.min(r.startOffset, r.startContainer.length || 0)); nr.setEnd(r.endContainer, Math.min(r.endOffset, r.endContainer.length || 0)); choisirPlage(nr); }
  }
  function effacerMiseEnForme() {
    const c = editeur(), r = plageEdition(); if (!c || !r || r.collapsed) return;
    const faits = [];
    for (const { d, sr } of morceaux(c, r)) {
      const t = document.createTextNode(sr.toString()); sr.deleteContents(); sr.insertNode(t);
      separer(t, d).forEach(a => oter(a, '*'));
      faits.push(t);
    }
    if (faits.length) { const nr = document.createRange(); nr.setStartBefore(faits[0]); nr.setEndAfter(faits[faits.length - 1]); choisirPlage(nr); }
  }

  /* ---- Réglages des paragraphes sélectionnés ---- */
  function majLignes(fn) {
    const c = editeur(), e = elementEdite(), r = plageEdition(); if (!c || !e || !r) return;
    const garde = r.cloneRange();
    lignesDe(c, r).forEach(d => { const p = lireP(d.dataset.p); fn(p, d); const s = ecrireP(p); if (s) d.dataset.p = s; else delete d.dataset.p; });
    rafraichirLignes(c, e); choisirPlage(garde); majBarre();
  }
  const listeDe = (p, e) => p.l === 'non' ? '' : (p.l || typeListe(e));
  function alignerParagraphes(a) { const e = elementEdite(); const defaut = { left: 'g', center: 'c', right: 'd', justify: 'j' }[e.align || 'left']; majLignes(p => { if (a === defaut) delete p.a; else p.a = a; }); }
  function basculerListe(genre, type) {
    const c = editeur(), e = elementEdite(), r = plageEdition(); if (!c || !e || !r) return;
    const L = lignesDe(c, r), choix = type || (genre === 'numeros' ? 'numero' : (barreTexte.querySelector('[data-r="typePuce"]')?.value || 'rond'));
    const dans = (p) => { const t = listeDe(p, e); return genre === 'numeros' ? t === 'numero' : t && t !== 'numero'; };
    const toutes = !type && L.every(d => dans(lireP(d.dataset.p)));
    majLignes(p => { delete p.s; if (toutes) { if (typeListe(e)) p.l = 'non'; else delete p.l; } else p.l = choix; if (p.l && p.l === typeListe(e)) delete p.l; });
  }
  function niveau(sens) { majLignes(p => { const n = Math.max(1, Math.min(5, +(p.n || 1) + sens)); if (n > 1) p.n = String(n); else delete p.n; }); }

  /* ---- Barre de mise en forme ---- */
  const ICONES_ALIGN = { g: 'M3 5h18M3 9h12M3 13h18M3 17h12', c: 'M3 5h18M6 9h12M3 13h18M6 17h12', d: 'M3 5h18M9 9h12M3 13h18M9 17h12', j: 'M3 5h18M3 9h18M3 13h18M3 17h18' };
  const svgAlign = (a) => `<svg viewBox="0 0 24 22" width="16" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="${ICONES_ALIGN[a]}"/></svg>`;
  function construireBarre() {
    if (barreTexte.dataset.pret) return;
    barreTexte.dataset.pret = '1';
    const b = (r, html, titre, fn) => { const x = el('button', { class: 'bt', type: 'button', 'data-r': r, title: titre, onclick: () => { fn(); majBarre(); } }); x.innerHTML = html; return x; };
    const sel = (r, titre, opts, fn) => el('select', { 'data-r': r, title: titre, onchange: (ev) => { const v = ev.target.value; retourEditeur(); fn(v); majBarre(); } }, (Array.isArray(opts) ? opts : Object.entries(opts)).map(([k, v]) => el('option', { value: k }, v)));   // tableau : l'ordre est garanti
    const num = (r, titre, lib, fn, pas = 0.5) => el('label', { class: 'bn', title: titre }, lib, el('input', { type: 'number', 'data-r': r, step: pas, min: 0, onchange: (ev) => { const v = ev.target.value; retourEditeur(); fn(v); majBarre(); } }));
    const graisses = [['', 'Graisse…'], ['100', 'Fin'], ['300', 'Léger'], ['400', 'Normal'], ['500', 'Moyen'], ['700', 'Gras'], ['800', 'Extra-gras'], ['900', 'Noir']];
    const couleurs = Object.assign({ '': 'Couleur…' }, Object.fromEntries(Object.entries(COULEURS).map(([k, v]) => [k, k + (v.etat ? ' (État)' : '')])));
    const groupe = (titre, ...enfants) => el('div', { class: 'groupe' }, el('span', { class: 'gt' }, titre), el('div', { class: 'gc' }, ...enfants));
    barreTexte.append(
      groupe('Caractères',
        sel('graisse', 'Graisse des caractères sélectionnés', graisses, v => v && appliquer('g', v)),
        num('taille', 'Taille des caractères sélectionnés (pt) — Ctrl + Maj + > ou <', 'pt', v => v > 0 && appliquer('t', String(Math.round(v * 2) / 2))),
        b('plus', 'A<sup>+</sup>', 'Agrandir (Ctrl + Maj + >)', () => changerTaille(1)),
        b('moins', 'A<sup>−</sup>', 'Réduire (Ctrl + Maj + <)', () => changerTaille(-1)),
        b('g', '<b>G</b>', 'Gras (Ctrl + B)', () => basculer('g')),
        b('i', '<i>I</i>', 'Italique (Ctrl + I)', () => basculer('i')),
        b('u', '<u>S</u>', 'Souligné (Ctrl + U)', () => basculer('u')),
        b('x', '<s>ab</s>', 'Barré', () => basculer('x')),
        b('sup', 'x²', 'Exposant (Ctrl + Maj + =)', () => basculer('e', 'sup')),
        b('sub', 'x₂', 'Indice (Ctrl + =)', () => basculer('e', 'sub')),
        el('span', { class: 'pastille-c', 'data-r': 'pastille' }),
        sel('couleur', 'Couleur des caractères sélectionnés', couleurs, v => v && appliquer('c', v)),
        b('m', '<span style="background:#FFE3B8;padding:0 3px">ab</span>', 'Mise en valeur (couleur d’accent ou surlignage du bloc)', () => basculer('m')),
        b('casse', 'Aa', 'Changer la casse : MAJUSCULES, minuscules, Majuscule à Chaque Mot (Maj + F3)', changerCasse),
        b('effacer', '<span style="text-decoration:line-through">T</span>ₓ', 'Effacer la mise en forme des caractères (Ctrl + Espace)', effacerMiseEnForme)),
      groupe('Paragraphe',
        ...['g', 'c', 'd', 'j'].map(a => b('a' + a, svgAlign(a), { g: 'Aligner à gauche (Ctrl + L)', c: 'Centrer (Ctrl + E)', d: 'Aligner à droite (Ctrl + R)', j: 'Justifier (Ctrl + J)' }[a], () => alignerParagraphes(a))),
        b('puces', '•☰', 'Liste à puces sur les paragraphes sélectionnés (Ctrl + Maj + L)', () => basculerListe('puces')),
        sel('typePuce', 'Style de puce', { rond: '• Ronde', carre: '■ Carrée', tiret: '– Tiret', fleche: '› Flèche', picto: 'Pictogramme' }, v => basculerListe('puces', v)),
        b('numeros', '1.☰', 'Liste numérotée sur les paragraphes sélectionnés', () => basculerListe('numeros')),
        b('niv-', '⇤', 'Diminuer le niveau (Maj + Tab)', () => niveau(-1)),
        b('niv+', '⇥', 'Augmenter le niveau (Tab)', () => niveau(1)),
        num('retrait', 'Retrait à gauche du paragraphe (mm)', 'Retrait', v => majLignes(p => { if (+v > 0) p.r = String(Math.round(v * 10) / 10); else delete p.r; })),
        num('av', 'Espace avant le paragraphe (mm)', 'Avant', v => majLignes(p => { if (v !== '' && +v >= 0) p.av = String(Math.round(v * 10) / 10); else delete p.av; })),
        num('ap', 'Espace après le paragraphe (mm)', 'Après', v => majLignes(p => { if (+v > 0) p.ap = String(Math.round(v * 10) / 10); else delete p.ap; })),
        sel('interligne', 'Interligne du paragraphe', [['', 'Interligne…'], ['1', '1'], ['1.1', '1,1'], ['1.2', '1,2'], ['1.3', '1,3'], ['1.5', '1,5'], ['2', '2']], v => majLignes(p => { if (v) p.h = v; else delete p.h; })),
        b('colonne', '⫼', 'Saut de colonne : ce paragraphe commence la colonne suivante (bloc en plusieurs colonnes)', () => majLignes(p => { if (p.k) delete p.k; else p.k = '1'; }))));
    // les boutons ne prennent pas le focus : la sélection reste dans le texte
    barreTexte.addEventListener('mousedown', (ev) => { if (ev.target.closest('button')) ev.preventDefault(); });
  }
  function retourEditeur() { const c = editeur(); if (!c) return; c.focus({ preventScroll: true }); if (etat.plage) choisirPlage(etat.plage); }
  function majBarre() {
    const c = editeur(), e = elementEdite(); if (!c || !e || barreTexte.hidden) return;
    const r = plageEdition(); if (!r) return;
    const q = (k) => barreTexte.querySelector(`[data-r="${k}"]`), T = textesDe(r);
    const tous = (cle) => T.length ? T.every(t => aEtat(cle, t)) : false;
    for (const k of ['g', 'i', 'u', 'x', 'm']) q(k).classList.toggle('actif', tous(k));
    const ex = T[0] && T[0].parentNode.closest('[data-e], sup, sub');
    q('sup').classList.toggle('actif', !!ex && (ex.dataset?.e || ex.nodeName.toLowerCase()) === 'sup');
    q('sub').classList.toggle('actif', !!ex && (ex.dataset?.e || ex.nodeName.toLowerCase()) === 'sub');
    const n0 = T[0] ? T[0].parentNode : (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentNode);
    if (document.activeElement !== q('taille')) q('taille').value = tailleSelection() || '';
    const cs = getComputedStyle(n0), g = String(Math.round(+cs.fontWeight / 100) * 100);
    q('graisse').value = graisses_(g); q('pastille').style.background = cs.color;
    const coulData = n0.closest && n0.closest('[data-c]'); q('couleur').value = coulData && c.contains(coulData) ? coulData.dataset.c : '';
    const L = lignesDe(c, r), p = L[0] ? lireP(L[0].dataset.p) : {};
    const a = p.a || { left: 'g', center: 'c', right: 'd', justify: 'j' }[e.align || 'left'];
    for (const x of ['g', 'c', 'd', 'j']) q('a' + x).classList.toggle('actif', x === a);
    const tl = listeDe(p, e);
    q('puces').classList.toggle('actif', !!tl && tl !== 'numero'); q('numeros').classList.toggle('actif', tl === 'numero');
    if (tl && tl !== 'numero') q('typePuce').value = tl;
    for (const k of ['retrait', 'av', 'ap']) if (document.activeElement !== q(k)) q(k).value = p[k === 'retrait' ? 'r' : k] || '';
    q('interligne').value = p.h || '';
    q('colonne').classList.toggle('actif', !!p.k);
    q('niv-').disabled = +(p.n || 1) <= 1;
  }
  const graisses_ = (g) => ['100', '300', '400', '500', '700', '800', '900'].includes(g) ? g : (g === '600' ? '700' : g === '200' ? '100' : '');
  function montrerBarre(oui) {
    // Comme un ruban : toujours à sa place en mode expert (rien ne se décale), active seulement pendant la saisie
    if (etat.mode === 'expert') {
      construireBarre(); barreTexte.hidden = false; barreTexte.style.top = '0px';
      barreTexte.classList.toggle('inactif', !oui);
      if (oui) majBarre();
      else {   // hors saisie : rien n'est affiché comme actif
        barreTexte.querySelectorAll('select').forEach(x => { if (x.querySelector('option[value=""]')) x.value = ''; });
        barreTexte.querySelectorAll('input').forEach(x => { x.value = ''; });
        barreTexte.querySelectorAll('.actif').forEach(x => x.classList.remove('actif'));
      }
    } else barreTexte.hidden = true;
  }
  document.addEventListener('selectionchange', () => {
    const c = editeur(); if (!c) return;
    const s = getSelection(); if (!s.rangeCount) return;
    const r = s.getRangeAt(0); if (!c.contains(r.commonAncestorContainer)) return;
    // le curseur ne se place jamais avant la puce
    if (r.collapsed && r.startContainer.nodeType === 1 && r.startContainer.classList?.contains('lp') && r.startOffset === 0 && estMarque(r.startContainer.firstChild)) { const d = r.startContainer; placerDebut(d); return; }
    etat.plage = r.cloneRange();
    if (!majBarre.attente) { majBarre.attente = true; requestAnimationFrame(() => { majBarre.attente = false; majBarre(); }); }
  });

  /* ================= Panneau de gauche : contenu, style (simple) ou projet (expert) ================= */
  const echapper = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const versHtml = (t) => { const h = echapper(t).replace(/\n/g, '<br>'); return window.MotsCles ? window.MotsCles.versHtml(h) : h; };   // *gras* et _italique_ tapés dans la fiche
  const CHAMPS = { titre: ['Titre', false], sousTitre: ['Sous-titre', false], accroche: ['Accroche manuscrite', false], texte: ['Texte', true],
    date: ['Date ou échéance', false, 'jeudi 12 mars 2026 · 14 h'], lieu: ['Lieu', false, 'Lycée, salle, ville'], public: ['Publics', false],
    chiffres: ['Chiffres clés (un par ligne)', true, '93 % | de satisfaction'], programme: ['Programme (une étape par ligne)', true, '9 h 30 | Accueil'],
    citation: ['Témoignage', true, 'Une ou deux phrases, à la première personne.'], auteur: ['Auteur du témoignage', true, 'Prénom Nom, fonction'],
    edito: ['Édito (page 2 du catalogue)', true, 'Le mot du directeur ou de la directrice, en quelques phrases.'],
    inscription: ['S’inscrire (infos pratiques)', true], financement: ['Financer sa formation (infos pratiques)', true], accessibilite: ['Accessibilité et handicap (infos pratiques)', true],
    contact: ['Coordonnées', true], site: ['Site web', false], annee: ['Année', false, '2027'] };
  /* Libellés propres à la carte de vœux (mêmes champs, autre rôle) */
  const CHAMPS_VOEUX = { titre: 'Formule (Meilleurs vœux, Bonne année…)', texte: 'Message de vœux', sousTitre: 'Signature ou phrase de fin', citation: 'Citation', auteur: 'Auteur de la citation', accroche: 'Accroche manuscrite' };
  /* Contenus qui ouvrent des mises en page dédiées (chiffres clés, programme, témoignage, date) */
  /* Mises en page conseillées pour le type de fiche choisi */
  const layoutsDuType = (d) => (G.FORMATS[d.format].type === 'fiche' ? (GEN.FICHE.TYPES[(d.params || {}).ficheType] || {}).layouts : null);
  const contenuDe = (p) => {
    const r = ['chiffres', 'programme', 'citation', 'date', 'certification', 'sessions'].filter(k => texteBrut((p && p[k]) || '').trim()), tb = (k) => texteBrut((p && p[k]) || '').trim();
    // contenus reconnus pour les mises en page reprises des visuels réseaux
    if (/\?\s*$/.test(tb('titre'))) r.push('question');
    if (/^(vrai|faux)\b/i.test(tb('sousTitre'))) r.push('vraifaux');
    const lt = GEN.lignesHtml(p && p.texte).map(h => texteBrut(h).trim()); if ((lt.length >= 2 && lt.length <= 6 && lt.every(t => t.length <= 90)) || GEN.lignesHtml(p && p.etapes).length >= 2) r.push('etapes');   // lignes courtes : des étapes
    return r;
  };
  const CHAMP_PAR_NOM = { 'Titre': 'titre', 'Sous-titre': 'sousTitre', 'Accroche': 'accroche', 'Texte': 'texte', 'Texte 1': 'texte', 'Infos': 'texte', 'Date': 'date', 'Publics': 'public', 'Coordonnées': 'contact', 'Site': 'site' };
  const champDe = (e) => e.champ || (e.type === 'texte' && !etat.doc.generation ? CHAMP_PAR_NOM[e.nom] : null) || null;
  const elementsDuChamp = (ch) => etat.doc.pages.flatMap(pg => pg.elements.filter(e => champDe(e) === ch));
  const sansEnveloppe = (e) => (e.enveloppe === 'mark' ? (e.html || '').replace(/^<mark>/, '').replace(/<\/mark>$/, '') : (e.html || ''));
  const avecEnveloppe = (e, h) => (e.enveloppe === 'mark' ? '<mark>' + h + '</mark>' : h);

  /* ----- Fiche produit et catalogue : champs d'une formation, rangés par thème ----- */
  const CHAMPS_FORMATION = [
    ['L’essentiel', [
      ['titre', 'Intitulé de la formation', false, 'Construire son projet d’évolution professionnelle', 70],
      ['sousTitre', 'Accroche : une question ou une promesse', false, 'Vous souhaitez évoluer ou vous reconvertir ?', 90],
      ['texte', 'Présentation', true, 'Deux ou trois phrases : à qui s’adresse la formation, ce qu’elle apporte.', 320],
      ['objectifs', 'Objectifs : un par ligne, avec un verbe d’action', true, 'Identifier ses compétences et ses atouts\nDéfinir un plan d’action réaliste'],
      ['domaine', 'Domaine (rubrique du catalogue)', false, 'Accompagnement, Numérique, Langues…', 40],
      ['typeAction', 'Étiquette au-dessus du titre (facultatif)', false, 'Formation certifiante, Journée d’information…', 45]]],
    ['Informations clés', [
      ['duree', 'Durée', false, '35 heures en collectif + 3 heures d’entretien', 60],
      ['date', 'Dates ou calendrier', false, 'Du 12 mars au 9 avril 2026, les jeudis', 70],
      ['public', 'Public visé', false, 'Salariés souhaitant évoluer ou se reconvertir', 80],
      ['prerequis', 'Prérequis', false, 'Aucun prérequis', 80],
      ['lieu', 'Lieu', false, 'Reims, ou à distance', 60],
      ['modalite', 'Modalités : présentiel, distanciel, hybride', false, 'Présentiel, une journée par semaine', 80],
      ['effectif', 'Nombre de participants', false, '8 à 12 personnes', 40],
      ['delais', 'Délai d’accès', false, 'Inscription possible jusqu’à 15 jours avant le début', 80],
      ['intervenants', 'Intervenants', false, 'Formateurs du CAFOC, professionnels du secteur', 80],
      ['tarif', 'Tarif et prise en charge', false, '1 200 € · éligible au CPF', 60],
      ['validation', 'Validation : diplôme, certificat, attestation', false, 'Attestation de fin de formation', 80],
      ['accessibilite', 'Accessibilité et handicap', true, 'Un référent handicap pour toute question et toute adaptation', 140]]],
    ['Programme', [
      ['modules', 'Programme : un module par ligne', true, 'Semaine 1 · jour 1 | Comprendre les enjeux ; Identifier ses motivations\nSemaine 1 · jour 2 | Faire le bilan de son parcours ; Repérer ses compétences'],
      ['methodes', 'Méthodes pédagogiques', true, 'Apports théoriques, ateliers, mises en situation', 200],
      ['moyens', 'Moyens pédagogiques', true, 'Plateau technique, plateforme en ligne, supports remis', 200],
      ['suivi', 'Accompagnement et suivi', true, 'Entretien de positionnement, bilans intermédiaires', 200],
      ['evaluation', 'Évaluation', true, 'Évaluation des acquis en fin de formation', 160]]],
    ['Certification, débouchés et résultats', [
      ['certification', 'Certification : libellé exact, code, certificateur, date d’enregistrement', true, 'Libellé exact, code RNCP ou RS, niveau, certificateur, date d’enregistrement', 260],
      ['poursuites', 'Suites de parcours et débouchés : un par ligne', true, 'Métiers visés\nFormations possibles ensuite'],
      ['chiffres', 'Indicateurs de résultats : un par ligne, avec l’année', true, '00 % | d’obtention en 2026\n00 % | de satisfaction en 2026']]],
    ['Mise en valeur', [
      ['atouts', 'Points forts : un par ligne (4 au plus)', true, 'Petits groupes | 12 personnes au plus\nSur mesure | Un parcours adapté à vos acquis'],
      ['sessions', 'Prochaines sessions : une par ligne', true, '12 mars 2026 | Reims\n17 septembre 2026 | Troyes'],
      ['citation', 'Témoignage', true, 'Une ou deux phrases, à la première personne, avec l’accord de la personne.', 220],
      ['auteur', 'Auteur du témoignage', false, 'Prénom Nom, fonction', 60]]],
    ['Inscription', [
      ['inscription', 'Comment s’inscrire ?', true, 'Contactez-nous pour connaître les prochaines sessions.', 200],
      ['financement', 'Financement (facultatif)', true, 'CPF, plan de développement des compétences, Transitions Pro…', 200],
      ['cgv', 'Conditions générales de vente (facultatif)', true, 'Annulation, report, règlement, ou l’adresse de la page qui les présente', 300]]],
    ['Références et mentions', [
      ['reference', 'Référence : code interne, RNCP, CPF', false, 'Réf. CAF-000 · Code CPF 000', 60],
      ['maj', 'Version et date de mise à jour', false, 'Mise à jour : mars 2026', 40],
      ['mentions', 'Mentions légales de l’organisme', false, 'SIRET … · Déclaration d’activité n° … Cet enregistrement ne vaut pas agrément de l’État.', 170]]]
  ];
  const AIDE_CHAMPS = { atouts: 'L’intitulé, une barre « | », puis une précision courte.', sessions: 'La date, une barre « | », puis le lieu ou l’horaire.', chiffres: 'La valeur, une barre « | », puis ce qu’elle mesure et l’année.' };
  const nbLignesDe = (h) => GEN.lignesHtml(h || '').filter(x => texteBrut(x).trim()).length;
  /* Nombre de pages conseillé : recto verso dès que le programme ou les rubriques longues ne tiennent plus au recto */
  const pagesConseillees = (F) => (nbLignesDe(F.modules) > 4 || ['methodes', 'moyens', 'suivi', 'evaluation', 'certification', 'poursuites', 'chiffres', 'sessions', 'atouts', 'cgv'].filter(k => texteBrut(F[k] || '').trim()).length > 3 ? 2 : 1);
  const PAGES_FICHE = { 1: 'Une page', 2: 'Recto verso', 4: '4 pages (A3 plié en deux)' };
  /* Rubriques attendues par le référentiel national qualité (indicateur 1) : ce qui est rempli, ce qui manque */
  function completude(F) {
    const L = GEN.FICHE.ATTENDUS.concat(F.ficheType === 'certifiante' || texteBrut(F.certification || '').trim() ? GEN.FICHE.ATTENDUS_CERTIF : []);
    return { total: L.length, manque: L.filter(([, ks]) => !ks.some(k => texteBrut(F[k] || '').trim())) };
  }
  const AIDE_MODULES = 'Une ligne par module : l’intitulé, une barre verticale « | », puis les contenus séparés par des points-virgules. Exemple : « Jour 1 | Comprendre les enjeux ; Identifier ses motivations ».';
  /* Formulaire d'une formation. F : objet des valeurs (HTML) ; changer(cle, html) à chaque saisie. o.ouverts : thèmes ouverts. */
  function formulaireFormation(F, changer, o) {
    o = o || {};
    const V = Object.assign({}, F), saisies = {}, TY = GEN.FICHE.TYPES, jauge = el('div', { class: 'completude', role: 'status' });
    const voirChamp = (k) => { const i = saisies[k]; if (!i) return; const D = i.closest('details'); if (D) D.open = true; i.focus(); i.scrollIntoView({ block: 'center' }); };
    const majJauge = () => {
      const { total, manque } = completude(V), n = total - manque.length;
      jauge.replaceChildren(el('div', {}, el('b', {}, `Qualiopi : ${n} rubrique${n > 1 ? 's' : ''} attendue${n > 1 ? 's' : ''} sur ${total}`)), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: { width: Math.round(n / total * 100) + '%' } })),
        ...(manque.length ? [el('small', { class: 'note' }, 'À compléter :'), el('div', { class: 'puces' }, manque.map(([nom, ks]) => el('button', { type: 'button', class: 'puce', title: 'Aller à ce champ', onclick: () => voirChamp(ks[0]) }, nom)))] : [el('small', { class: 'note' }, 'Toutes les rubriques attendues sont remplies. Vérifiez leur exactitude avant diffusion.')]));
    };
    const poser = (k, h) => { V[k] = h; changer(k, h); majJauge(); };
    const detailType = el('small', { class: 'note' }, (TY[V.ficheType] || TY.formation).detail);
    const type = champSelect('Type de fiche', Object.fromEntries(Object.entries(TY).map(([k, t]) => [k, t.nom])), TY[V.ficheType] ? V.ficheType : 'formation', (k) => {
      // l'étiquette suit le type, sauf si elle a été écrite à la main
      const avant = texteBrut(V.typeAction || '').trim(), auto = !avant || Object.values(TY).some(t => t.etiquette === avant);
      poser('ficheType', k); detailType.textContent = TY[k].detail;
      if (auto) { poser('typeAction', TY[k].etiquette); if (saisies.typeAction) saisies.typeAction.value = TY[k].etiquette; }
      if (o.type) o.type(k);
    });
    const themes = CHAMPS_FORMATION.filter(([, L]) => L.some(([k]) => !(o.sans || []).includes(k))).map(([theme, L], it) => el('details', { class: 'theme-formation', open: (o.ouverts ? o.ouverts.includes(it) : it < 2) || null },
      el('summary', {}, theme),
      L.filter(([k]) => !(o.sans || []).includes(k)).map(([k, lib, multi, ex, max]) => {
        const idc = 'ff-' + k + '-' + Math.random().toString(36).slice(2, 7), aide = k === 'modules' ? AIDE_MODULES : AIDE_CHAMPS[k];
        const i = saisies[k] = el(multi ? 'textarea' : 'input', Object.assign({ id: idc, placeholder: ex }, aide ? { 'aria-describedby': idc + '-aide' } : {}, multi ? { rows: k === 'modules' || k === 'objectifs' ? 5 : 3 } : { type: 'text' }));
        i.value = texteBrut(F[k] || '');
        const cpt = max ? el('small', { class: 'compteur', 'aria-live': 'polite' }) : null;
        const maj = () => { if (!cpt) return; const n = i.value.length; cpt.textContent = `${n} / ${max} caractères conseillés`; cpt.classList.toggle('trop', n > max); }; maj();
        i.addEventListener('input', () => { maj(); poser(k, i.value.trim() ? versHtml(i.value) : ''); });
        return el('div', { class: 'champ' }, el('label', { for: idc }, lib), i, aide ? el('small', { class: 'note', id: idc + '-aide' }, aide) : null, cpt);
      })));
    majJauge();
    return el('div', { class: 'form-formation' }, type, detailType, jauge, themes);
  }
  /* Panneau de gauche d'une fiche produit : tous les champs, la page se recompose à la saisie */
  function panneauFiche(d) {
    const actuel = recolter(d), n = GEN.FICHE.pagesDe(d.params), conseil = pagesConseillees(actuel); let memo = false, t = 0, attente = {};
    const changer = (k, h) => {
      if (!memo) { memoriser(); memo = true; } attente[k] = h; clearTimeout(t);
      t = setTimeout(() => { const a = attente; attente = {}; recomposer(a); sauverLocal(); clearTimeout(toutRendre.t); toutRendre.t = setTimeout(controler, 400); }, 380);
    };
    return [champSelect('Nombre de pages', PAGES_FICHE, String(n), (v) => { memoriser(); recomposer({ fichePages: +v, ficheRV: +v > 1 }); etat.page = Math.min(etat.page, etat.doc.pages.length - 1); toutRendre(); }),
      n < conseil ? el('p', { class: 'note', role: 'note' }, 'Contenu long pour une seule page : le recto verso est conseillé, pour garder toutes les rubriques et un texte lisible.') : null,
      formulaireFormation(actuel, changer, { sans: ['domaine'] })].filter(Boolean);
  }
  /* Panneau de gauche d'un catalogue : la liste des formations ; chacune s'ouvre dans une fenêtre */
  function panneauCatalogue(d) {
    const Fo = () => (d.params.formations = d.params.formations || []);
    const majCat = (fn, page) => { memoriser(); const p = recolter(d); fn(p.formations = p.formations || []); recomposer({ formations: p.formations }); if (page !== undefined) etat.page = page; toutRendre(); };
    const pageDe = (i) => 2 + i;   // couverture, sommaire, puis une page par formation
    const lignes = Fo().map((F, i) => el('div', { class: 'ligne-partenaire ligne-formation' },
      el('span', { class: 'nom', title: texteBrut(F.titre || '') }, (i + 1) + '. ' + (texteBrut(F.titre || '').trim() || 'Formation sans titre')),
      el('button', { class: 'mini', title: 'Modifier cette formation', 'aria-label': 'Modifier la formation ' + (i + 1), onclick: () => fenetreFormation(i) }, '✎'),
      el('button', { class: 'mini', title: 'Voir sa page', 'aria-label': 'Voir la page de la formation ' + (i + 1), onclick: () => { etat.page = pageDe(i); toutRendre(); const n = document.querySelectorAll('.feuille-ecran')[etat.page]; if (n) n.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, '👁'),
      el('button', { class: 'mini', title: 'Monter dans le catalogue', 'aria-label': 'Monter la formation ' + (i + 1), disabled: i === 0, onclick: () => majCat(L => { [L[i - 1], L[i]] = [L[i], L[i - 1]]; }) }, '↑'),
      el('button', { class: 'mini', title: 'Dupliquer', 'aria-label': 'Dupliquer la formation ' + (i + 1), onclick: () => majCat(L => { L.splice(i + 1, 0, JSON.parse(JSON.stringify(L[i]))); }) }, '⧉'),
      el('button', { class: 'mini', title: 'Retirer du catalogue', 'aria-label': 'Retirer la formation ' + (i + 1), onclick: () => { if (window.confirm('Retirer « ' + (texteBrut(F.titre || '').trim() || 'cette formation') + ' » du catalogue ?')) majCat(L => { L.splice(i, 1); }); } }, '✕')));
    return [el('h2', { style: { marginTop: '14px' } }, 'Formations du catalogue'),
      el('p', { class: 'note' }, `${Fo().length} formation${Fo().length > 1 ? 's' : ''}, une page chacune. Le sommaire, les numéros de page et les pages de notes (pour arriver à un multiple de 4 pages) suivent automatiquement.`),
      el('div', { class: 'liste-partenaires' }, lignes),
      el('div', { class: 'ligne-boutons' }, el('button', { class: 'btn plein', onclick: () => { majCat(L => { L.push({ domaine: (L[L.length - 1] || {}).domaine || '' }); }); fenetreFormation(Fo().length - 1); } }, '＋ Ajouter une formation'))];
  }
  function fenetreFormation(i) {
    const d = etat.doc, F = (d.params.formations || [])[i]; if (!F) return;
    let memo = false, t = 0, attente = {};
    const changer = (k, h) => { if (!memo) { memoriser(); memo = true; } F[k] = attente[k] = h; clearTimeout(t); t = setTimeout(() => { const p = recolter(d); p.formations[i] = Object.assign({}, p.formations[i], attente); attente = {}; recomposer({ formations: p.formations }); etat.page = 2 + i; sauverLocal(); rendrePlan(); }, 450); };
    const corps = el('div', {}, el('p', { class: 'note' }, 'Les modifications s’affichent sur la page de la formation au fur et à mesure. Les champs vides ne sont pas imprimés.'),
      formulaireFormation(F, changer, { ouverts: [0, 1, 2] }),
      el('div', { class: 'pied-assistant' }, el('span'), el('button', { class: 'btn plein', onclick: () => { fen.close(); toutRendre(); } }, 'Terminé')));
    ouvrirFenetre('Formation ' + (i + 1) + (texteBrut(F.titre || '').trim() ? ' · ' + texteBrut(F.titre).trim() : ''), corps);
  }
  /* ----- Accordéons : chaque titre h2 (sauf .fixe) ouvre ou ferme sa partie ; l'état est retenu ----- */
  const ETAT_ACC = (() => { try { return JSON.parse(localStorage.getItem('atelier-accordeons') || '{}'); } catch (e) { return {}; } })();
  function accordeons(z, cle, defaut = () => true) {
    const titre = (n) => n && n.nodeName === 'H2' && !n.classList.contains('fixe');
    [...z.children].filter(titre).forEach((h, i) => {
      const nom = h.textContent.trim(), k = cle + ':' + nom;
      const d = el('details', { class: 'acc' }, el('summary', {}, nom));
      d.open = k in ETAT_ACC ? ETAT_ACC[k] : defaut(nom, i);
      let n = h.nextSibling;
      while (n && !titre(n)) { const x = n.nextSibling; d.append(n); n = x; }
      h.replaceWith(d);
      d.addEventListener('toggle', () => { ETAT_ACC[k] = d.open; try { localStorage.setItem('atelier-accordeons', JSON.stringify(ETAT_ACC)); } catch (e) { /* stockage indisponible */ } });
    });
  }
  function rendreProjet() {
    const d = etat.doc, p = $('#panneau-projet'); p.innerHTML = '';
    const g = G.GABARITS.find(x => x.id === d.gabarit);
    const identite = [
      champSelect('Dispositif (logo)', Object.fromEntries(Object.entries(G.DISPOSITIFS).map(([k, v]) => [k, v.nom])), d.dispositif, (v) => { memoriser(); d.dispositif = v; toutRendre(); }),
      champSelect('Bloc-marque de l’État', G.BLOCS_MARQUE, d.blocMarque, (v) => { memoriser(); d.blocMarque = v; d.blocRF = 1; if (d.params) d.params.blocMarque = v; toutRendre(); }),
      d.blocMarque !== BLOC_RF ? el('p', { class: 'note avert-hc' }, 'Le GIP FCIP et ses services signent avec « République Française ». Ce bloc est réservé au rectorat.') : null];
    if (etat.mode === 'expert') {
      p.append(el('h2', {}, 'Projet'),
        el('div', { class: 'note', style: { marginBottom: '8px' } }, `${g ? g.nom : 'Création guidée'} · ${fmt().nom}`), ...identite.filter(Boolean),
        el('h2', {}, 'Logos partenaires'), ...blocPartenaires(partenairesDe(d), { format: d.format, avant: memoriser, apres: appliquerPartenaires }));
      return;
    }
    /* ----- Mode simple : contenu ----- */
    p.append(el('h2', {}, 'Contenu'));
    const tf = G.FORMATS[d.format].type, exclus = new Set(d.generation && tf === 'fiche' ? GEN.CHAMPS_FICHE : []);
    if (d.generation && tf === 'fiche') p.append(...panneauFiche(d));
    if (d.generation && tf === 'voeux') p.append(champCase('Verso pour un mot manuscrit (coordonnées en pied)', !!d.params.voeuxVerso, (on) => { memoriser(); recomposer({ voeuxVerso: on }); toutRendre(); }));
    // champs « structurels » : listes (chiffres, programme) et date découpée ; leur saisie recompose la page
    const structurel = (ch) => !!d.generation && d.pages.some(pg => pg.elements.some(e => e.gen && !e.pref && (e.liste === ch || e.derive === ch)));
    const champs = Object.keys(CHAMPS).filter(ch => !exclus.has(ch) && (elementsDuChamp(ch).some(e => e.type === 'texte') || structurel(ch) || (ch === 'contact' && piedPossible(d))));
    const actuel = d.generation ? recolter(d) : (d.params || {});
    for (const ch of champs) {
      const els = elementsDuChamp(ch).filter(e => e.type === 'texte'), [lib0, multi, aide] = CHAMPS[ch], st = structurel(ch), lib = (tf === 'voeux' && CHAMPS_VOEUX[ch]) || lib0;
      const i = el(multi ? 'textarea' : 'input', multi ? { rows: ch === 'texte' || st ? 4 : 3 } : { type: 'text' });
      i.value = texteBrut(st ? (actuel[ch] || '') : els[0] ? (els[0].exemple ? '' : sansEnveloppe(els[0])) : (d.params.contactHtml || ''));
      if (aide) i.placeholder = aide;
      let memo = false;
      i.addEventListener('input', () => {
        if (!memo) { memoriser(); memo = true; }
        const h = versHtml(i.value);
        if (st) { clearTimeout(i.t); i.t = setTimeout(() => { recomposer({ [ch]: h }); sauverLocal(); clearTimeout(toutRendre.t); toutRendre.t = setTimeout(controler, 400); }, 350); return; }
        elementsDuChamp(ch).filter(e => e.type === 'texte').forEach(e => { e.html = avecEnveloppe(e, h); delete e.exemple; });
        if (ch === 'contact') d.params.contactHtml = h; else d.params[ch] = h;
        clearTimeout(i.t); i.t = setTimeout(() => { if (ch !== 'contact' || !verifierPied()) ajusterTextes(etat.doc, (e) => champDe(e) === ch); rendrePlan(); sauverLocal(); clearTimeout(toutRendre.t); toutRendre.t = setTimeout(controler, 400); }, 120);
      });
      p.append(el('label', { class: 'champ' }, el('span', {}, lib), i));
    }
    const qrs = d.pages.flatMap(pg => pg.elements.filter(e => e.type === 'qr'));
    if ((qrs.length && (d.generation || qrs.length === 1)) || piedPossible(d)) {
      p.append(champTexte(d.generation ? 'Adresse du QR code (vide : pas de QR code)' : 'Adresse du QR code', qrs[0] ? qrs[0].texte : (d.params.qr || ''), modif(v => { etat.doc.pages.forEach(pg => pg.elements.forEach(q => { if (q.type === 'qr' && (d.generation ? q.champ === 'qr' : true)) q.texte = v; })); d.params.qr = v; verifierPied(); })));
    }
    if (!champs.length) {
      // gabarit sans champs repérés (reproductions) : accès direct aux textes de la page
      const textes = pageCourante().elements.filter(e => e.type === 'texte' && !e.cache && texteBrut(e.html).trim().length > 1).slice(0, 40);
      p.append(el('div', { class: 'liste-textes' }, textes.map(e => el('button', { class: 'ligne-texte' + (etat.selection === e.id ? ' actif' : ''), onclick: () => selectionner(e.id, etat.page) }, texteBrut(e.html).replace(/\s+/g, ' ').slice(0, 46)))));
    }

    if (d.generation && tf === 'catalogue') p.append(...panneauCatalogue(d));
    /* ----- Logos partenaires ----- */
    p.append(el('h2', { style: { marginTop: '14px' } }, 'Logos partenaires'),
      ...blocPartenaires(partenairesDe(d), { format: d.format, avant: memoriser, apres: appliquerPartenaires }));

    /* ----- Photo ----- */
    const photos = d.pages.flatMap((pg, ip) => pg.elements.filter(e => e.type === 'image' && !e.texture && !e.cache).map(e => ({ e, ip })));
    const principale = photos.find(x => x.e.champ === 'photo') || (photos.length === 1 ? photos[0] : null);
    if (principale) {
      const ph = principale.e.photo ? photo(principale.e.photo) : null, src = ph ? ph.src : principale.e.src;
      p.append(el('h2', { style: { marginTop: '14px' } }, 'Photo'),
        el('div', { class: 'carte-photo' }, src ? el('img', { src, alt: '' }) : el('div', { class: 'note' }, 'Aucune photo'),
          el('div', {}, el('button', { class: 'btn plein', onclick: () => choisirPhoto(principale.e) }, 'Changer la photo…'))));
    }
    const autres = photos.filter(x => /^photo\d$/.test(x.e.champ || '')).filter((x, i, L) => L.findIndex(y => y.e.champ === x.e.champ) === i).sort((a, b) => a.e.champ.localeCompare(b.e.champ));
    if (autres.length) p.append(el('div', { class: 'ligne-boutons' }, autres.map(x => el('button', { class: 'btn', onclick: () => choisirPhoto(x.e) }, 'Photo ' + x.e.champ.slice(5) + '…'))));
    /* ----- Livret : nombre de pages et modèle de chaque page ----- */
    if (d.generation && G.FORMATS[d.format].type === 'livret') {
      const plan = GEN.planLivret(d.params);
      p.append(el('h2', { style: { marginTop: '14px' } }, 'Pages du livret'),
        champSelect('Nombre de pages', choixPagesLivret(), String(GEN.pagesLivret(d.params)), (v) => { memoriser(); recomposer({ livretPages: +v, livretPlan: null }); toutRendre(); }),
        el('div', { class: 'plan-livret' }, plan.map((t, i) => champSelect('Page ' + (i + 2), GEN.PAGES_LIVRET, t, (v) => changerModelePage(i + 1, v)))));
    }

    /* ----- Style ----- */
    p.append(el('h2', { style: { marginTop: '14px' } }, 'Style'));
    if (d.generation) {
      const v = d.generation;
      const puces = (titre, options, courant, cb, pastille) => el('div', { class: 'champ' }, el('span', { class: 'note' }, titre),
        el('div', { class: 'puces' }, Object.entries(options).map(([k, o]) => el('button', { class: 'puce' + (k === courant ? ' actif' : ''), title: o.description || '', onclick: () => cb(k) }, pastille ? pastille(o) : null, o.nom))));
      const S = GEN.schemaDe(v), hors = horsCharte() || !!S.hc;
      const duo = (o) => el('i', { class: 'duo', style: { background: hex(o.A), borderColor: hex(o.P) } });
      const voeux = G.FORMATS[d.format].type === 'voeux', charte = Object.fromEntries(Object.entries(GEN.SCHEMAS).filter(([, o]) => !o.hc && (voeux || !o.voeux))), dehors = Object.fromEntries(Object.entries(GEN.SCHEMAS).filter(([, o]) => o.hc && !o.libre));
      const styles = Object.fromEntries(Object.entries(GEN.DEGRADES).filter(([, o]) => !o.si || o.si(S)));
      p.append(
        el('button', { class: 'btn large', onclick: fenetreStyle }, '🎨 Voir tous les styles en aperçu…'),
        el('button', { class: 'btn plein large', title: 'Propose une autre mise en page, d’autres couleurs et un autre dégradé, en gardant votre contenu', onclick: () => { const n = GEN.proposer(1, Date.now() % 100000, [v], { hors: horsCharte(), format: d.format, contenu: contenuDe(recolter(d)), prefere: layoutsDuType(d) })[0]; regenerer(Object.assign(n, v.relief ? { relief: v.relief } : {})); } }, '🎲 Autre proposition'),
        puces(G.FORMATS[d.format].type === 'catalogue' ? 'Mise en page de la couverture' : 'Mise en page', GEN.layoutsDe(d.format), v.layout, (k) => regenerer(Object.assign({}, v, { layout: k }))),
        ...(G.FORMATS[d.format].type === 'catalogue' ? [puces('Mise en page des fiches', Object.fromEntries(Object.keys(GEN.COMPOS_FICHE).map(k => [k, GEN.LAYOUTS[k]])), v.fiche || 'f-bandeau', (k) => regenerer(Object.assign({}, v, { fiche: k })))] : []),
        ...(['fiche', 'catalogue'].includes(G.FORMATS[d.format].type) ? [puces('Habillage des rubriques', OPTIONS_HABILLAGE(), v.habillage || 'auto', (k) => regenerer(Object.assign({}, v, avecHabillage(k))))] : []),
        puces('Couleurs de la charte', charte, v.schema, (k) => regenerer(Object.assign({}, v, { schema: k })), duo),
        puces('Dégradé', styles, styles[v.degrade] ? v.degrade : 'doux', (k) => regenerer(Object.assign({}, v, { degrade: k }))),
        puces('Mots clés en relief', { auto: { nom: 'Automatique', description: 'Les mots porteurs du titre et de la citation passent en gras ou en italique. Vos propres mises en gras (bouton G) sont respectées.' }, aucun: { nom: 'Aucun', description: 'Titre d’une seule graisse' } }, v.relief || 'auto', (k) => regenerer(Object.assign({}, v, { relief: k }))),
        champCase('Proposer aussi des couleurs hors charte', hors, (on) => { definirHorsCharte(on); if (!on && S.hc) regenerer(Object.assign({}, v, { schema: 'bleu' })); else { rendreProjet(); accordeons($('#panneau-projet'), 'gauche'); } }),
        hors ? el('div', { class: 'hors-charte' },
          puces('Couleurs hors charte', dehors, v.schema, (k) => regenerer(Object.assign({}, v, { schema: k })), duo),
          el('label', { class: 'champ ligne-couleur' }, el('span', { class: 'note' }, 'Couleur libre'),
            el('input', { type: 'color', value: v.schema === 'libre' && v.base ? v.base : '#0F6B5C', onchange: (ev) => regenerer(Object.assign({}, v, { schema: 'libre', base: ev.target.value.toUpperCase() })) }),
            el('span', { class: 'note' }, v.schema === 'libre' ? 'Les textes et l’accent sont ajustés pour rester lisibles.' : 'Choisissez une teinte : l’outil en déduit un jeu lisible.')),
          el('p', { class: 'note avert-hc' }, 'Hors charte : à réserver aux supports qui le justifient (partenaire, événement). Le bloc-marque, les logos, les marges et les contrastes restent contrôlés.')) : null,
        el('button', { class: 'btn', onclick: () => regenerer(Object.assign({}, v, { inv: !v.inv })) }, '⇄ Inverser photo et texte'),
        G.FORMATS[d.format].type === 'catalogue' ? null : champSelect('Décliner dans un autre format', Object.assign({ '': 'Choisir un format…' }, Object.fromEntries(Object.entries(G.FORMATS).filter(([k, f]) => k !== d.format && f.type !== 'catalogue' && f.type !== 'voeux').map(([k, f]) => [k, f.nom]))), '', (nf) => { if (nf) decliner(nf); }),
        el('details', { class: 'note', style: { marginTop: '8px' } }, el('summary', {}, 'Logo et bloc-marque'), el('div', { style: { marginTop: '6px' } }, ...identite.filter(Boolean))));
    } else {
      p.append(el('button', { class: 'btn plein large', onclick: fenetreStyle }, '🎨 Changer de style…'), el('button', { class: 'btn large', onclick: () => assistant() }, '✨ Créer pas à pas'),
        el('details', { class: 'note', style: { marginTop: '8px' } }, el('summary', {}, 'Logo et bloc-marque'), el('div', { style: { marginTop: '6px' } }, ...identite.filter(Boolean))));
    }
  }
  const horsCharte = () => { try { return localStorage.getItem('atelier-gip-hors-charte') === '1'; } catch (e) { return false; } };
  const definirHorsCharte = (on) => { try { localStorage.setItem('atelier-gip-hors-charte', on ? '1' : '0'); } catch (e) { /* stockage indisponible */ } };
  /* Habillage des fiches : forme des titres de rubrique et des cartes, indépendante de la mise en page */
  const OPTIONS_HABILLAGE = () => Object.assign({ auto: { nom: 'Selon la mise en page', description: 'Chaque mise en page garde son habillage d’origine.' } }, GEN.FICHE.HABILLAGES);
  const avecHabillage = (k) => ({ habillage: k === 'auto' ? undefined : k });
  const nomVariante = (v) => { const S = GEN.schemaDe(v), D = GEN.DEGRADES[v.degrade]; return (GEN.LAYOUTS[v.layout] || { nom: 'Mise en page' }).nom + ' · ' + S.nom + (D && v.degrade !== 'doux' ? ' · ' + D.nom.toLowerCase() : '') + (v.habillage && GEN.FICHE.HABILLAGES[v.habillage] ? ' · ' + GEN.FICHE.HABILLAGES[v.habillage].nom.toLowerCase() : ''); };
  function selectionner(id, page) {
    etat.selection = id; if (page !== undefined && page !== null) etat.page = page; toutRendre();
    const n = document.querySelector(`.el[data-id="${id}"]`); if (n) n.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  /* ----- Création guidée : document, ajustement des textes, variantes ----- */
  function docGenere(format, params, v, images) {
    const disp = G.DISPOSITIFS[params.dispositif] || G.DISPOSITIFS.gip;
    const p = Object.assign({ contact: disp.contact, site: disp.site, qr: disp.qr }, params);
    const doc = { version: 2, cree: new Date().toISOString(), gabarit: 'genere', format, dispositif: p.dispositif || 'gip',
      blocMarque: p.blocMarque || BLOC_RF, blocRF: 1, fondsPerdus: (G.FORMATS[format].fp ?? 5), params: p, generation: Object.assign({}, v), images: images || [], pages: null };
    doc.pages = GEN.pages(format, p, v); doc.sigPied = GEN.signaturePied(p);
    ajusterTextes(doc);
    return doc;
  }
  /* Adapte les textes à l'espace disponible.
     1. Piles (pages créées par le générateur) : dans chaque zone, les textes prennent leur hauteur réelle ; l'ensemble est
        réduit s'il déborde, les titres sont agrandis s'il reste de la place (sans ajouter de ligne ni couper de mot), les
        cartouches « ajuste » prennent la largeur de leur texte, les éléments vides sont retirés et les suivants remontent.
     2. Autres textes « auto » : réduits jusqu'à tenir dans leur cadre (repart toujours de la taille prévue). */
  const r2 = (v) => Math.round(v * 100) / 100;
  function adapterPile(z, items, noeud) {
    const actifs = items.filter(e => !e.cache).map(e => ({ e, n: noeud(e) })).filter(x => x.n);
    if (!actifs.length) return;
    for (const x of actifs) {
      const e = x.e; if (e.type !== 'texte') continue;
      if (!e.tailleBase) e.tailleBase = e.taille;
      x.min = Math.min(e.tailleBase, Math.max(e.tailleBase * 0.5, REGLES.tailleTexteMin)); x.g = 1; x.lmax = Math.min(e.lPile || z.l, z.l);
    }
    const poser = (s) => {
      let tot = 0, coupe = false;
      for (const [i, x] of actifs.entries()) {
        const e = x.e, n = x.n; if (i) tot += e.ecart || 0;
        if (e.type !== 'texte') { x.h = e.h; x.l = e.l; tot += e.h; continue; }
        x.t = Math.max(x.min, Math.floor(e.tailleBase * (e.grandirLibre ? Math.sqrt(s) : s) * x.g * 10) / 10);   // le texte courant est réduit moins vite que les titres
        n.style.fontSize = x.t + 'pt'; n.style.height = 'auto';
        { const ct = n.querySelector('.contenu'); if (ct && ct.querySelector('.lp')) rafraichirLignes(ct, Object.assign({}, e, { taille: x.t })); }   // retraits et écarts des listes suivent la taille essayée
        if (e.ajuste) {
          n.style.width = 'max-content'; let w = n.getBoundingClientRect().width / PX + 0.4;
          // un cartouche un peu trop long est réduit pour rester sur une ligne, avant de passer sur deux
          if (w > x.lmax) { const t2 = Math.max(x.min, Math.floor(x.t * x.lmax / w * 0.98 * 10) / 10); if (t2 >= x.t * 0.76) { x.t = t2; n.style.fontSize = t2 + 'pt'; w = n.getBoundingClientRect().width / PX + 0.4; } }
          x.l = Math.min(x.lmax, w);
        } else x.l = x.lmax;
        n.style.width = x.l + 'mm';
        x.h = n.getBoundingClientRect().height / PX; x.lignes = Math.round(n.querySelector('.contenu').offsetHeight / (x.t * PT * PX * (e.interligne || 1.2)));
        coupe = coupe || motCoupe(n); tot += x.h;
      }
      return { tot, coupe };
    };
    let s = 1, r = poser(1), n = 0;
    let aCoupe = r.coupe;
    while ((r.tot > z.h + 0.2 || r.coupe) && s > 0.5 && n++ < 40) { s *= 0.96; r = poser(s); aCoupe = aCoupe || r.coupe; }
    if (aCoupe && !r.coupe && s > 0.5) { s *= 0.95; r = poser(s); }          // marge : le rendu final peut différer d'un pixel
    /* Place libre : un élément de la pile est vide (sous-titre, texte…) ou la pile ne porte qu'un ou deux textes.
       Les textes peuvent alors grandir davantage (×1,45) et le titre gagner une ligne, tant que tout tient dans la zone. */
    const libre = items.some(e => e.cache) || actifs.filter(x => x.e.type === 'texte').length <= 2;
    if (s === 1) for (const x of actifs) {
      const base = x.e.type === 'texte' ? (x.e.grandir || 1) : 1; if (base <= 1) continue;
      const max = libre ? base * 1.45 : base, l0 = x.lignes; let ok = 1;
      while (x.g * 1.04 <= max + 1e-6) { x.g *= 1.04; const q = poser(1); if (q.tot > z.h || q.coupe || (x.lignes > l0 + (libre ? 1 : 0) && !x.e.grandirLibre)) break; ok = x.g; }
      x.g = ok; r = poser(1);
    }
    let y = z.ancre === 'bas' ? z.y + z.h - r.tot : z.ancre === 'milieu' ? z.y + Math.max(0, (z.h - r.tot) / 2) : z.y;
    if (z.ancre === 'haut' && !z.fixe && libre && z.h - r.tot > z.h * 0.4) y = z.y + (z.h - r.tot) * 0.3;   // contenu court dans une grande zone : descendu vers le centre optique
    for (const [i, x] of actifs.entries()) {
      const e = x.e; if (i) y += e.ecart || 0;
      e.y = r2(y); e.h = r2(x.h); e.l = r2(x.l); if (e.type === 'texte') e.taille = x.t;
      e.x = r2(e.alignPile === 'right' ? z.x + z.l - e.l : e.alignPile === 'center' ? z.x + (z.l - e.l) / 2 : z.x);
      y += x.h;
    }
  }
  function ajusterTextes(doc, filtre) {
    avecDoc(doc, () => {
      const hote = el('div', { style: { position: 'fixed', left: '-100000px', top: 0, visibility: 'hidden' } }); document.body.append(hote);
      for (const pg of doc.pages) {
        // un texte vide ne laisse ni trou ni cartouche vide ; il revient dès qu'il est rempli
        for (const e of pg.elements) {
          if (!e.pile || e.type !== 'texte') continue;
          const vide = !texteBrut(e.html).trim();
          if (vide && !e.cache) { e.cache = true; e.videAuto = true; } else if (!vide && e.videAuto) { e.cache = false; delete e.videAuto; }
        }
        const page = rendrePage(pg, {}); hote.append(page);
        const noeud = (e) => page.querySelector(`.el[data-id="${e.id}"]`);
        for (const [nom, z] of Object.entries(pg.piles || {})) {
          const items = pg.elements.filter(e => e.pile === nom);
          if (items.length && (!filtre || items.some(filtre))) adapterPile(z, items, noeud);
        }
        for (const e of pg.elements) {
          if (e.type !== 'texte' || !e.auto || e.pile || !e.h || e.cache || (filtre && !filtre(e))) continue;
          const node = noeud(e); if (!node) continue;
          if (!e.tailleBase) e.tailleBase = e.taille;
          let t = e.tailleBase, n = 0; const min = Math.min(e.tailleBase, Math.max(e.tailleBase * 0.5, REGLES.tailleTexteMin));
          node.style.fontSize = t + 'pt';
          let coupe = false;
          while (t > min && n++ < 60) {
            const mc = motCoupe(node); if (!mc && !debordeTexte(node)) break;
            coupe = coupe || mc; t = Math.max(min, Math.floor(t * 0.96 * 10) / 10); node.style.fontSize = t + 'pt';
          }
          if (coupe && t > min) t = Math.max(min, Math.floor(t * 0.96 * 10) / 10);   // marge : le rendu final peut différer d'un pixel
          e.taille = t;
        }
        page.remove();
      }
      hote.remove();
    });
  }
  /* Relit le contenu actuel du visuel (textes, photo, QR) pour le reporter dans une autre mise en page */
  function recolter(doc) {
    const p = Object.assign({}, doc.params), vus = new Set(), listes = {}, dd = {}, lignesPage = {};
    doc.pages.forEach((pg, ip) => { for (const e of pg.elements) {
      // listes (chiffres clés, programme) : relues ligne par ligne, sur la première page qui les affiche
      if (e.gen && e.type === 'texte' && e.liste) { const cle = (e.fo !== undefined && e.fo !== null ? 'fo' + e.fo + '.' : e.pref || '') + e.liste, L = listes[cle] = listes[cle] || { ip, rangs: [], nom: e.liste }; if (L.ip === ip) { (L.rangs[e.rang] = L.rangs[e.rang] || {})[e.part] = e.html || ''; if (!e.exemple) L.reel = true; } continue; }
      // étapes et questions d'une page (livret, page ajoutée) : la liste est relue dès qu'une de ses lignes a été modifiée sur le visuel
      if (e.gen && e.type === 'texte' && e.ligne) { const L = lignesPage[e.ligne.k] = lignesPage[e.ligne.k] || { rangs: [] }, r = L.rangs[e.ligne.rang] = L.rangs[e.ligne.rang] || []; r[e.ligne.part || 0] = e.html || ''; if (e.modifie) L.reel = true; continue; }
      // date découpée : un morceau corrigé sur le visuel met à jour le champ date
      if (e.gen && e.type === 'texte' && e.derive) { if (e.derive === 'date' && e.modifie && dd[e.part] === undefined) dd[e.part] = texteBrut(e.html).replace(/\s+/g, ' ').trim(); continue; }
      const ch = e.champ; if (!ch || vus.has(ch)) continue; vus.add(ch);
      if (e.type === 'texte') { if (e.exemple) continue; if (ch === 'contact') p.contactHtml = e.html; else p[ch] = sansEnveloppe(e); }
      else if (e.type === 'qr') p.qr = e.texte;
      else if (e.type === 'image') {
        const x = Object.assign({ photo: e.photo || null, src: e.src || null, nw: e.nw, nh: e.nh, detouree: imageDetouree(e) }, aFondu(e) ? { fondu: e.fondu } : {}), m = /^photo(\d)$/.exec(ch);
        if (/^(fo|lp|pp)\d+\./.test(ch)) p[ch] = x;
        else if (m) { p.photos = (p.photos || []).slice(); p.photos[+m[1] - 2] = x; } else p.photo = x;
      }
    } });
    // champs préfixés : « fo3.titre » (formation 3 d'un catalogue), « lp2.texte » (page intérieure 2 d'un livret), « pp0.texte » (première page ajoutée)
    const tab = { fo: (p.formations || []).map(F => Object.assign({}, F)), lp: (p.livretContenus || []).map(x => Object.assign({}, x || {})), pp: (p.pagesPlus || []).map(x => Object.assign({}, x.contenu)) }, PREF_CH = /^(fo|lp|pp)(\d+)\.(.+)$/;
    const lire = (k) => { const m = PREF_CH.exec(k); return m ? (tab[m[1]][+m[2]] || {})[m[3]] : p[k]; };
    const ecrire = (k, v) => { const m = PREF_CH.exec(k); if (!m) { p[k] = v; return; } if (m[1] !== 'lp' && !tab[m[1]][+m[2]]) return; (tab[m[1]][+m[2]] = tab[m[1]][+m[2]] || {})[m[3]] = v; };
    for (const [k, L] of Object.entries(listes)) {
      if (!L.reel) continue;               // encore les exemples : rien à retenir
      // modules d'une fiche : les contenus, un par ligne sur le visuel, sont séparés par des points-virgules
      const P = GEN.LISTES[L.nom].parts, sep = L.nom === 'modules' ? ' ; ' : ' ', un = (h, j) => String(h || '').replace(/<br\s*\/?>/gi, j ? sep : ' ').replace(/\|/g, '/').replace(/^( ; )+|( ; )+$/g, '').trim(), anciennes = GEN.lignesHtml(lire(k)), lignes = [];
      for (let i = 0; i < L.rangs.length; i++) { const r = L.rangs[i]; if (!r) { if (anciennes[i]) lignes.push(anciennes[i]); continue; } const a = un(r[P[0]], 0) + (r.d && L.nom === 'modules' ? ' (' + texteBrut(r.d).replace(/\s+/g, ' ').trim() + ')' : ''), b = un(r[P[1]], 1); if (a || b) lignes.push(a + ' | ' + b); }
      ecrire(k, lignes.concat(anciennes.slice(L.rangs.length)).join('<br>'));   // les lignes que la mise en page n'affiche pas sont gardées
    }
    for (const [k, L] of Object.entries(lignesPage)) {
      if (!L.reel) continue;
      const anciennes = GEN.lignesHtml(lire(k)), net = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/\|/g, '/').trim();
      const lignes = Array.from(L.rangs, r => { let [a, b] = r || []; if (b === undefined) { const m = /^([\s\S]*?)<br\s*\/?>([\s\S]*)$/i.exec(a || ''); [a, b] = m ? [m[1], m[2]] : [a, '']; a = String(a || '').replace(/<\/?(b|strong)>/gi, ''); } return net(a) + (net(b) ? ' | ' + net(b) : ''); }).filter(Boolean);
      ecrire(k, lignes.concat(anciennes.slice(L.rangs.length)).join('<br>'));
    }
    // champs des formations d'un catalogue (« fo3.titre ») : rangés dans p.formations
    for (const k of Object.keys(p)) { if (!PREF_CH.test(k)) continue; ecrire(k, p[k]); delete p[k]; }
    if (p.formations) p.formations = tab.fo;
    if (tab.lp.length) p.livretContenus = Array.from(tab.lp, x => x || {});
    if (p.pagesPlus) p.pagesPlus = p.pagesPlus.map((x, i) => Object.assign({}, x, { contenu: tab.pp[i] }));
    if (Object.keys(dd).length) {
      const d0 = GEN.dateDecoupee(p.date) || { sem: '', jour: '', mois: '', an: '', reste: '' };
      if (dd.mois !== undefined) { d0.mois = dd.mois; d0.an = ''; }
      for (const k of ['sem', 'jour', 'reste']) if (dd[k] !== undefined) d0[k] = dd[k];
      p.date = echapper([d0.sem, d0.jour, d0.mois, d0.an].filter(Boolean).join(' ') + (d0.reste ? ' · ' + d0.reste : ''));
    }
    return p;
  }
  function imageDetouree(e) {
    const ph = e.photo ? photo(e.photo) : null;
    if (ph && ph.detouree !== undefined) return ph.detouree;
    if (ph) return true;                 // photos du kit et des supports : détourées
    return e.detouree !== false && !!e.detouree;
  }
  /* Même contenu, mêmes couleurs, autre format : la mise en page est reprise si elle existe dans la famille du nouveau format */
  function decliner(nf) {
    const d = etat.doc; if (!d.generation || !G.FORMATS[nf]) return;
    memoriser();
    const p = recolter(d), v = Object.assign({}, d.generation), dispo = GEN.layoutsDe(nf);
    p.dispositif = d.dispositif; p.blocMarque = d.blocMarque;
    if (!dispo[v.layout]) v.layout = Object.keys(dispo)[0];
    const manuels = d.pages.some(pg => pg.elements.some(e => !e.gen));
    etat.doc = docGenere(nf, p, v, d.images); if (window.gipMesure) window.gipMesure('format_change', nf); etat.page = 0; etat.selection = null; ajusterZoom(); toutRendre();
    const perdues = (p.pagesPlus || []).length && !GEN.pagesMax(nf);
    toast(`Visuel décliné en « ${G.FORMATS[nf].court || G.FORMATS[nf].nom} ».` + (perdues ? ' Les pages ajoutées n’existent pas dans ce format.' : '') + (manuels ? ' Les éléments ajoutés à la main n’ont pas été repris : « Annuler » pour revenir en arrière.' : ''));
  }
  function pictoFormat(f) {
    const k = 50 / Math.max(f.l, f.h), w = Math.max(14, Math.round(f.l * k)), h = Math.max(14, Math.round(f.h * k));
    return el('span', { class: 'boite-picto' }, el('i', { class: 'picto-format' + (f.type === 'depliant' ? ' depliant' : ''), style: { width: w + 'px', height: h + 'px' } }));
  }
  /* Textes sans champ (rubriques, textes d'exemple des pages de livret, du verso, du dépliant) réécrits sur le visuel :
     repris dans la nouvelle composition, page par page, tant que le modèle de la page est le même. */
  /* Page d'avant qui correspond à une nouvelle page : par sa clé (pages ajoutées), sinon par son rang parmi les pages propres au format */
  function pageAvant(anciennes, nouvelles, i) {
    const pg = nouvelles[i]; if (pg.cle) return anciennes.find(a => a && a.cle === pg.cle) || null;
    return anciennes.filter(a => !a || !a.cle)[nouvelles.slice(0, i).filter(x => !x.cle).length] || null;
  }
  /* Reporte sur les nouvelles pages ce que la composition ne connaît pas : textes réécrits et éléments ajoutés à la main */
  function reporterPages(anciennes, nouvelles) {
    reporterTextes(anciennes, nouvelles);
    nouvelles.forEach((pg, i) => { const a = pageAvant(anciennes, nouvelles, i); if (a) pg.elements.push(...a.elements.filter(e => !e.gen)); });
  }
  function reporterTextes(anciennes, nouvelles) {
    const libre = (e) => e.gen && e.type === 'texte' && !e.champ && !e.liste && !e.derive;
    nouvelles.forEach((pg, i) => {
      const a = pageAvant(anciennes, nouvelles, i); if (!a || a.modele !== pg.modele) return;
      for (const e of pg.elements) { if (!libre(e)) continue; const o = a.elements.find(x => libre(x) && x.modifie && x.nom === e.nom); if (o) { e.html = o.html; e.modifie = true; delete e.exemple; } }
    });
  }
  function regenerer(v) {
    const d = etat.doc; if (!d.generation) return;
    memoriser();
    const p = recolter(d), nouvelles = GEN.pages(d.format, p, v);
    reporterPages(d.pages, nouvelles);
    d.pages = nouvelles; d.params = p; d.generation = Object.assign({}, v); d.sigPied = GEN.signaturePied(p); etat.selection = null;
    ajusterTextes(d); toutRendre();
  }
  /* Le bas de page se recompose quand son contenu change de volume : lignes de coordonnées, QR code, logos partenaires.
     Sans effet si un élément de la mise en page a été déplacé à la main (la recomposition le remettrait en place). */
  function recomposer(surcharge) {
    const d = etat.doc; if (!d || !d.generation) return;
    const p = Object.assign(recolter(d), surcharge || {}), nouvelles = GEN.pages(d.format, p, d.generation);
    reporterPages(d.pages, nouvelles);
    etat.page = Math.min(etat.page, nouvelles.length - 1);
    d.pages = nouvelles; d.params = Object.assign(d.params || {}, p); d.sigPied = GEN.signaturePied(p); etat.selection = null;   // même objet : les panneaux ouverts restent branchés dessus
    ajusterTextes(d); rendrePlan();
  }
  function verifierPied() {
    const d = etat.doc; if (!d || !d.generation) return false;
    if (GEN.signaturePied(recolter(d)) === d.sigPied) return false;
    if (d.pages.some(pg => pg.elements.some(e => e.gen && e.touche))) return false;
    recomposer(); return true;
  }
  /* Le visuel porte-t-il des coordonnées en pied ? (ni les bannières ni la mise en page « Portrait ») */
  const piedPossible = (d) => !!d.generation && G.FORMATS[d.format].type !== 'voeux' && (G.FORMATS[d.format].type !== 'simple' || (GEN.familleDe(d.format) !== 'banniere' && d.generation.layout !== 'portrait'));

  /* ================= Pages : ajouter, déplacer, dupliquer, retirer =================
     Sous la dernière page, une barre propose ce que le format permet : verso, pages supplémentaires, quatre pages de plus
     (livret), formation de plus (catalogue). Chaque page ajoutée ou intérieure porte ses réglages dans son étiquette. */
  const choixPagesLivret = () => Object.fromEntries(Array.from({ length: GEN.LIVRET_MAX / 4 }, (x, i) => [(i + 1) * 4, (i + 1) * 4 + ' pages' + (i ? '' : ' (une feuille pliée)')]));
  const typeDoc = () => G.FORMATS[etat.doc.format].type;
  const voirPage = (i) => { const n = document.querySelectorAll('#plan .feuille-ecran')[i]; if (n) (n.previousElementSibling || n).scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const clonePropre = (e) => Object.assign(JSON.parse(JSON.stringify(e)), { id: 'e' + Math.random().toString(36).slice(2, 11) });
  /* fn(p, anciennes) modifie le contenu et, si l'ordre des pages change, le tableau des pages d'avant. Rend les nouvelles pages. */
  function modifierPages(fn, page) {
    terminerEdition(); const d = etat.doc; memoriser();
    const p = recolter(d), anciennes = d.pages.slice(); fn(p, anciennes);
    const nouvelles = GEN.pages(d.format, p, d.generation); reporterPages(anciennes, nouvelles);
    d.pages = nouvelles; d.params = Object.assign(d.params || {}, p); d.sigPied = GEN.signaturePied(p); etat.selection = null; etat.multi = [];
    etat.page = Math.max(0, Math.min(page ?? etat.page, nouvelles.length - 1));
    ajusterTextes(d); toutRendre(); voirPage(etat.page);
  }
  /* Contenu de départ d'une page ajoutée : ce que la fiche du support contient déjà et que ce modèle sait afficher */
  function contenuDepart(modele, p) {
    const cles = { chiffres: ['chiffres'], programme: ['programme', 'date', 'lieu'], temoignage: ['citation', 'auteur'], etapes: ['etapes'] }[modele] || [];
    return Object.fromEntries(cles.filter(k => texteBrut(p[k] || '').trim()).map(k => [k, p[k]]));
  }
  const pageNeuve = (modele, p) => ({ id: Math.random().toString(36).slice(2, 9), modele, contenu: contenuDepart(modele, p) });
  function ajouterPage(modele) {
    const d = etat.doc;
    if (window.gipMesure) window.gipMesure('page_ajoutee', d.format + ' · ' + modele);
    if (!d.generation) {   // gabarit à mise en page fixe : la page devient une suite d'éléments libres
      memoriser(); const p = Object.assign({}, d.params, { dispositif: d.dispositif, blocMarque: d.blocMarque }), n = d.pages.length + 1;
      const pg = GEN.pageAjoutee(d.format, p, { schema: 'bleu', degrade: 'doux' }, pageNeuve(modele, p), d.pages.filter(x => x.plus !== undefined).length, n, n, 1);
      const seule = Object.assign({}, d, { pages: [pg] }); ajusterTextes(seule);
      for (const e of pg.elements) { delete e.gen; delete e.champ; delete e.liste; delete e.ligne; delete e.derive; delete e.pref; }
      d.pages.push(pg); etat.page = n - 1; etat.selection = null; toutRendre(); voirPage(n - 1); return;
    }
    modifierPages((p) => { p.pagesPlus = (p.pagesPlus || []).concat(pageNeuve(modele, p)); }, d.pages.length);
  }
  /* Quatre pages de plus dans un livret : avant le dos, sans toucher aux pages déjà composées */
  function ajouterPagesLivret(modele) {
    const n = GEN.pagesLivret(etat.doc.params), suite = [modele, 'texte', 'texte-photo', 'points'];
    if (window.gipMesure) window.gipMesure('page_ajoutee', etat.doc.format + ' · ' + modele);
    modifierPages((p, anc) => { p.livretPlan = GEN.planLivret(p).concat(suite); p.livretPages = n + 4; anc.splice(anc.length - 1, 0, null, null, null, null); }, n - 1);
    toast(`Livret de ${n + 4} pages : quatre pages ajoutées avant le dos. Leur modèle se change au-dessus de chaque page.`);
  }
  function retirerPagesLivret() {
    const n = GEN.pagesLivret(etat.doc.params); if (n <= 4) return;
    modifierPages((p, anc) => { p.livretPlan = GEN.planLivret(p).slice(0, n - 6); p.livretContenus = (p.livretContenus || []).slice(0, n - 6); p.livretPages = n - 4; anc.splice(anc.length - 5, 4); }, n - 6);
    toast(`Livret de ${n - 4} pages : les quatre dernières pages intérieures sont retirées. « Annuler » pour les retrouver.`);
  }
  function changerModelePage(ip, modele) {
    const pg = etat.doc.pages[ip];
    modifierPages((p) => {
      if (pg.cle) { const x = p.pagesPlus[pg.plus]; p.pagesPlus[pg.plus] = Object.assign({}, x, { modele, contenu: Object.assign(contenuDepart(modele, p), x.contenu) }); }
      else { const pl = GEN.planLivret(p); pl[ip - 1] = modele; p.livretPlan = pl; }
    }, ip);
  }
  function deplacerPage(ip, sens) {
    const d = etat.doc, pg = d.pages[ip], jp = ip + sens;
    if (!d.generation) { memoriser(); [d.pages[ip], d.pages[jp]] = [d.pages[jp], d.pages[ip]]; etat.page = jp; toutRendre(); voirPage(jp); return; }
    modifierPages((p, anc) => {
      if (pg.cle) { const L = p.pagesPlus, a = pg.plus, b = d.pages[jp].plus; [L[a], L[b]] = [L[b], L[a]]; return; }
      const pl = GEN.planLivret(p), C = Array.from({ length: pl.length }, (x, i) => (p.livretContenus || [])[i] || {}), a = ip - 1, b = jp - 1;
      [pl[a], pl[b]] = [pl[b], pl[a]]; [C[a], C[b]] = [C[b], C[a]]; [anc[ip], anc[jp]] = [anc[jp], anc[ip]]; p.livretPlan = pl; p.livretContenus = C;
    }, jp);
  }
  function dupliquerPage(ip) {
    const d = etat.doc, pg = d.pages[ip];
    if (!d.generation) { memoriser(); const c = JSON.parse(JSON.stringify(pg)); c.elements = c.elements.map(clonePropre); d.pages.splice(ip + 1, 0, c); etat.page = ip + 1; toutRendre(); voirPage(ip + 1); return; }
    modifierPages((p, anc) => {
      const x = JSON.parse(JSON.stringify(p.pagesPlus[pg.plus])); x.id = Math.random().toString(36).slice(2, 9); p.pagesPlus.splice(pg.plus + 1, 0, x);
      const c = JSON.parse(JSON.stringify(pg)); c.cle = 'pp:' + x.id; c.elements = c.elements.map(clonePropre); anc.push(c);   // éléments ajoutés à la main : copiés aussi
    }, ip + 1);
  }
  function retirerPage(ip) {
    const d = etat.doc, pg = d.pages[ip];
    if (!d.generation) { memoriser(); d.pages.splice(ip, 1); etat.page = Math.min(ip, d.pages.length - 1); etat.selection = null; toutRendre(); }
    else modifierPages((p) => {
      if (pg.cle) p.pagesPlus.splice(pg.plus, 1);
      else if (pg.modele === 'verso-fiche') Object.assign(p, { fichePages: 1, ficheRV: false }); else if (pg.modele === 'fiche-inscription') Object.assign(p, { fichePages: 2, ficheRV: true }); else if (pg.modele === 'verso-voeux') p.voeuxVerso = false;
    }, ip - 1);
    toast('Page retirée. « Annuler » pour la retrouver.');
  }
  /* Réglages d'une page, à droite de son étiquette */
  function outilsPage(pg, i) {
    const d = etat.doc, gen = !!d.generation, livret = gen && typeDoc() === 'livret' && i > 0 && i < d.pages.length - 1, plus = pg.plus !== undefined, verso = gen && /^(verso-(fiche|voeux)|fiche-inscription)$/.test(pg.modele || '');
    if (!livret && !plus && !verso) return null;
    const memeType = (j) => { const x = d.pages[j]; return !!x && (livret ? j > 0 && j < d.pages.length - 1 : x.plus !== undefined); };
    const id = pg.cle || 'p' + i, b = (nom, signe, action, inactif) => el('button', { class: 'mini', title: nom, 'aria-label': `${nom} (page ${i + 1})`, 'data-cle': id + ':' + nom, disabled: inactif || null, onclick: action }, signe);
    const choix = !gen || verso ? null : el('select', { 'aria-label': 'Modèle de la page ' + (i + 1), title: 'Modèle de la page', 'data-cle': id + ':modele', onchange: (ev) => changerModelePage(i, ev.target.value) },
      Object.entries(livret ? GEN.PAGES_LIVRET : GEN.PAGES_AJOUT).map(([k, n]) => el('option', { value: k, selected: k === pg.modele || null }, n)));
    const textes = gen && !verso && champsPage(pg.modele, plus).length ? el('button', { class: 'mini large', title: 'Écrire les textes de cette page dans une fenêtre', 'aria-label': 'Textes de la page ' + (i + 1), 'data-cle': id + ':textes', onclick: () => fenetreTextesPage(i) }, '✎ Textes') : null;
    return el('span', { class: 'outils-page' }, choix, textes,
      verso ? null : b('Monter', '↑', () => deplacerPage(i, -1), !memeType(i - 1)), verso ? null : b('Descendre', '↓', () => deplacerPage(i, 1), !memeType(i + 1)),
      plus ? b('Dupliquer', '⧉', () => dupliquerPage(i), d.pages.length >= GEN.pagesMax(d.format)) : null,
      plus || verso ? b(pg.modele === 'fiche-inscription' ? 'Revenir au recto verso' : verso ? 'Retirer le verso' : 'Retirer la page', '✕', () => retirerPage(i)) : null);
  }
  /* Verso propre au format, quand il existe et n'est pas encore là : [libellé, détail, action] */
  function versoPropre() {
    const d = etat.doc, t = typeDoc(); if (!d.generation) return null;
    const nf = t === 'fiche' ? GEN.FICHE.pagesDe(d.params) : 0;
    if (nf === 1) return ['Verso de la fiche', 'Programme détaillé, modalités et inscription', () => modifierPages(p => { Object.assign(p, { fichePages: 2, ficheRV: true }); }, 1)];
    if (nf === 2) return ['Fiche de 4 pages', 'Programme, résultats et débouchés, sessions et inscription, sur un A3 plié en deux', () => modifierPages(p => { Object.assign(p, { fichePages: 4, ficheRV: true }); }, 1)];
    if (t === 'voeux' && !d.params.voeuxVerso) return ['Verso', 'Vierge pour un mot manuscrit, coordonnées en pied', () => modifierPages(p => { p.voeuxVerso = true; }, 1)];
    return null;
  }
  function barreAjoutPage() {
    const d = etat.doc, f = fmt(), t = f.type, n = d.pages.length, max = GEN.pagesMax(d.format), v = versoPropre();
    const bouton = (lib, action, o) => el('button', Object.assign({ class: 'btn-ajout-page', 'data-cle': 'ajout-page', onclick: action }, o), lib), note = (x) => el('small', { class: 'note' }, x);
    const boite = (...x) => el('div', { class: 'ajout-page', role: 'group', 'aria-label': 'Ajouter des pages' }, x);
    if (t === 'livret' && d.generation) {
      const plein = n >= GEN.LIVRET_MAX;
      return boite(bouton('＋ Ajouter 4 pages', () => choisirModelePage(ajouterPagesLivret, 'Quatre pages de plus : quelle première page ?', 'Les trois suivantes sont des pages de texte et de points clés, à changer ensuite.'), plein ? { disabled: true } : {}),
        n > 4 ? el('button', { class: 'btn', 'data-cle': 'retrait-pages', onclick: retirerPagesLivret }, '− Retirer les 4 dernières') : null,
        note(plein ? `${GEN.LIVRET_MAX} pages au plus.` : 'Un livret agrafé compte toujours un multiple de 4 pages. Les nouvelles pages se placent avant le dos.'));
    }
    if (t === 'catalogue' && d.generation) return boite(bouton('＋ Ajouter une formation', ajouterFormation), note('Une page par formation. Le sommaire et les numéros de page suivent automatiquement.'));
    if (t === 'depliant') return boite(note('Un dépliant A4 plié en deux compte toujours 4 pages : dos et couverture, puis les deux pages intérieures.'), d.generation ? el('button', { class: 'btn', 'data-cle': 'en-livret', onclick: () => decliner('livret-A5') }, 'En faire un livret A5 de 8 pages') : null);
    if (t === 'voeux') return v ? boite(bouton('＋ Ajouter un verso', v[2]), note(v[1] + '.')) : null;
    if (!max) return null;
    if (n >= max) return max > 2 ? boite(note(`${max} pages au plus dans ce format.` + (f.fp === 0 ? '' : ' Au-delà, choisissez un livret.'))) : null;
    return boite(bouton(n === 1 && f.fp !== 0 ? '＋ Ajouter un verso' : '＋ Ajouter une page', () => choisirModelePage(ajouterPage)),
      n > 1 && n % 2 && f.fp !== 0 ? note(`${n} pages : à l’impression recto verso, le dernier verso restera blanc.`) : null);
  }
  function ajouterFormation() {
    let i = 0; modifierPages((p, anc) => { const L = p.formations = p.formations || []; i = L.length; L.push({ domaine: (L[L.length - 1] || {}).domaine || '' }); if (i) anc.splice(2 + i, 0, null); }, 2 + etat.doc.pages.filter(x => x.modele === 'fiche-catalogue').length);
    etat.page = 2 + i; toutRendre(); voirPage(2 + i); fenetreFormation(i);
  }
  /* Choix du modèle : un aperçu par modèle, aux couleurs du support */
  function choisirModelePage(cb, titre, detail) {
    terminerEdition(); const d = etat.doc, f = fmt(), livret = typeDoc() === 'livret', n = d.pages.length, vg = versoPropre(), L = f.l > f.h ? 200 : f.l / f.h < 0.55 ? 110 : 140;
    const p = d.generation ? recolter(d) : Object.assign({}, d.params, { dispositif: d.dispositif }), v = d.generation || { schema: 'bleu', degrade: 'doux' };
    const choisir = (fn) => { fen.close(); fn(); };
    const cartes = Object.entries(livret ? GEN.PAGES_LIVRET : GEN.PAGES_AJOUT).map(([k, nom]) => {
      const vue = el('span', { class: 'vue-modele', 'aria-hidden': 'true', style: { width: L + 'px', height: Math.round(L * f.h / f.l) + 'px' } });
      return { b: el('button', { class: 'carte carte-modele', 'data-modele': k, onclick: () => choisir(() => cb(k)) }, vue, el('b', {}, nom)), k, vue };
    });
    ouvrirFenetre(titre || (n === 1 && f.fp !== 0 ? 'Ajouter un verso' : 'Ajouter une page'), el('div', {},
      el('p', { class: 'note' }, detail || 'Choisissez un modèle. La page prend les couleurs du support ; ses textes, sa photo et son modèle se changent ensuite.'),
      vg ? el('button', { class: 'btn plein large', onclick: () => choisir(vg[2]) }, `${vg[0]} : ${vg[1].charAt(0).toLowerCase() + vg[1].slice(1)}`) : null,
      el('div', { class: 'grille-modeles' }, cartes.map(x => x.b))));
    fen.classList.add('grand');
    // aperçus dessinés l'un après l'autre : la fenêtre s'ouvre tout de suite
    enSerie(cartes, (x) => {
      const pg = pageApercu(d, p, v, x.k, livret, n), doc = Object.assign({}, d, { pages: [pg] });
      ajusterTextes(doc); x.vue.replaceChildren(miniature(doc, 0, L));
    }, () => fen.open && cartes[0].b.isConnected);
  }
  function pageApercu(d, p, v, modele, livret, n) {
    if (!livret) return GEN.pageAjoutee(d.format, p, v, pageNeuve(modele, p), 0, n + 1, Math.max(3, n + 1), 1);
    return GEN.pages(d.format, Object.assign({}, p, { livretPages: 4, livretPlan: [modele, 'texte'], livretContenus: [] }), v)[1];
  }
  /* Traite une liste par petits lots, sans figer la page ; s'arrête dès que continuer() est faux */
  function enSerie(L, fn, continuer) {
    let i = 0; const suite = () => { const t = performance.now(); while (i < L.length && performance.now() - t < 40) { if (!continuer()) return; try { fn(L[i]); } catch (e) { console.error(e); } i++; } if (i < L.length) setTimeout(suite, 0); };
    setTimeout(suite, 0);
  }
  /* Champs d'une page : ceux du modèle, plus, pour une page ajoutée, les contenus qui viennent ailleurs du support */
  function champsPage(modele, plus) {
    const L = (CHAMPS_PAGE_LIVRET[modele] || []).slice(); if (!plus) return L;
    if (modele === 'edito') L.unshift(['accroche', 'Accroche manuscrite (facultatif)', false, '']);
    if (modele === 'chiffres') L.push(['chiffres', 'Chiffres clés : un par ligne, « valeur | libellé »', true, '93 % | de satisfaction']);
    if (modele === 'programme') L.push(['programme', 'Programme : une étape par ligne, « heure | intitulé »', true, '9 h 30 | Accueil'], ['date', 'Date', false, 'jeudi 12 mars 2026 · 14 h'], ['lieu', 'Lieu', false, 'Lycée, salle, ville']);
    if (modele === 'temoignage') L.push(['citation', 'Témoignage', true, 'Une ou deux phrases, à la première personne.'], ['auteur', 'Auteur du témoignage', true, 'Prénom Nom, fonction']);
    return L;
  }
  function fenetreTextesPage(ip) {
    terminerEdition(); const d = etat.doc, pg = d.pages[ip], plus = pg.plus !== undefined, i = plus ? pg.plus : ip - 1; let memo = false, t = 0; const saisi = {};
    const p0 = recolter(d), C0 = (plus ? p0.pagesPlus[i].contenu : (p0.livretContenus || [])[i]) || {};
    const appliquer = () => { clearTimeout(t); t = 0; if (!Object.keys(saisi).length) return;
      const p = recolter(d); if (plus) p.pagesPlus[i] = Object.assign({}, p.pagesPlus[i], { contenu: Object.assign({}, p.pagesPlus[i].contenu, saisi) }); else { p.livretContenus = Array.from({ length: Math.max(i + 1, (p.livretContenus || []).length) }, (x, j) => (p.livretContenus || [])[j] || {}); p.livretContenus[i] = Object.assign({}, p.livretContenus[i], saisi); }
      for (const k of Object.keys(saisi)) delete saisi[k];
      recomposer(plus ? { pagesPlus: p.pagesPlus } : { livretContenus: p.livretContenus }); etat.page = ip; sauverLocal(); };
    const enHtml = (k, v) => { const h = versHtml(v); if (k !== 'signature') return h; const [a, ...r] = h.split('<br>'); return a + (r.length ? '<br><span data-g="400">' + r.join('<br>') + '</span>' : ''); };
    const defs = champsPage(pg.modele, plus), note = !plus && NOTE_PAGE_LIVRET[pg.modele];
    ouvrirFenetre(`Textes de la page ${ip + 1} · ${(plus ? GEN.PAGES_AJOUT : GEN.PAGES_LIVRET)[pg.modele]}`, el('div', {},
      el('p', { class: 'note' }, 'La page se met à jour pendant la saisie. Un champ laissé vide garde son texte d’exemple. *mot* met en gras, _mot_ en italique.' + (note ? ' ' + note.replace('plus bas', 'du support') : '')),
      defs.map(([k, lib, multi, ex]) => {
        const c = el(multi ? 'textarea' : 'input', Object.assign({ placeholder: ex }, multi ? { rows: k === 'texte' || k === 'etapes' || k === 'faq' ? 6 : 4 } : { type: 'text' })); c.value = texteBrut(C0[k] || '');
        c.addEventListener('input', () => { if (!memo) { memoriser(); memo = true; } saisi[k] = c.value.trim() ? enHtml(k, c.value) : ''; clearTimeout(t); t = setTimeout(appliquer, 350); });
        return el('label', { class: 'champ' }, el('span', {}, lib), c);
      }),
      el('div', { class: 'pied-assistant' }, el('span'), el('button', { class: 'btn plein', onclick: () => fen.close() }, 'Terminé'))));
    fen.addEventListener('close', () => { appliquer(); toutRendre(); }, { once: true });
  }

  /* ================= Style : changer la mise en page et les couleurs du support affiché =================
     Même principe que le tableau d'un projet, pour un support unique : toutes les mises en page du format sont dessinées
     avec le contenu réel, dans les couleurs choisies. Rien ne change sur le support avant « Appliquer ». */
  /* Contenu d'un support à mise en page fixe : champs reconnus, sinon les textes les plus grands et le plus long */
  function contenuFixe(d) {
    const disp = G.DISPOSITIFS[d.dispositif] || G.DISPOSITIFS.gip, P = d.params || {}, p = { dispositif: d.dispositif || 'gip', blocMarque: d.blocMarque, contact: P.contact || disp.contact, site: P.site || disp.site, qr: P.qr ?? disp.qr };
    for (const k of ['partenaires', 'partenairesMention', 'partenairesAlign', 'partenairesPage']) if (P[k]) p[k] = P[k];
    const T = d.pages.flatMap((pg, ip) => pg.elements.filter(e => e.type === 'texte' && !e.cache && texteBrut(e.html).trim().length > 1).map(e => ({ e, ip, t: texteBrut(e.html).trim() })));
    avecDoc(d, () => { for (const x of T) { const k = champDe(x.e); if (k && k !== 'contact' && !p[k]) { p[k] = sansEnveloppe(x.e); x.pris = true; } } });
    const libres = T.filter(x => !x.pris), plat = (x) => echapper(x.t.replace(/\s+/g, ' ')), grands = libres.filter(x => x.t.length <= 60 && /\p{L}{3}/u.test(x.t)).sort((a, b) => b.e.taille - a.e.taille);
    if (!p.titre && grands[0]) { p.titre = plat(grands[0]); grands.shift(); }
    if (!p.sousTitre && grands[0]) p.sousTitre = plat(grands[0]);
    if (!p.texte) { const long = libres.filter(x => x.t.length > 60).sort((a, b) => b.t.length - a.t.length)[0]; if (long) p.texte = versHtml(long.t); }
    const im = d.pages.flatMap(pg => pg.elements).filter(e => e.type === 'image' && !e.texture && !e.cache && (e.src || (e.photo && photo(e.photo)))).sort((a, b) => b.l * b.h - a.l * a.h)[0];
    p.photo = im ? { photo: im.photo || null, src: im.src || null, nw: im.nw, nh: im.nh, detouree: imageDetouree(im) } : { photo: GEN.photoParDefaut(p.dispositif, 1), detouree: true };
    return p;
  }
  function fenetreStyle() {
    terminerEdition(); const d = etat.doc, fixe = !d.generation, f = fmt(), p = fixe ? contenuFixe(d) : recolter(d), dispo = GEN.layoutsDe(d.format), contenu = contenuDe(p), cat = f.type === 'catalogue';
    let v = Object.assign({ layout: Object.keys(dispo)[0], schema: 'bleu', degrade: 'doux', inv: false }, d.generation || {}), tour = 0;
    if (!dispo[v.layout]) v.layout = Object.keys(dispo)[0];
    const depart = JSON.stringify(v), r = f.l / f.h, grand = r > 2 ? 360 : r > 1 ? 320 : r < 0.55 ? 170 : 250, petit = r > 2 ? 210 : r > 1 ? 170 : r < 0.55 ? 84 : 118;
    // première page seulement : c'est elle qui porte la mise en page, et l'aperçu d'un livret de 32 pages reste immédiat
    const vignette = (w, largeur, rang) => { const L = GEN.pages(d.format, p, w), pg = L[rang || 0]; if (!pg) return null; const doc = { version: 2, gabarit: 'genere', format: d.format, dispositif: p.dispositif || d.dispositif, blocMarque: d.blocMarque, fondsPerdus: f.fp ?? 5, params: p, generation: w, images: d.images || [], pages: [pg] }; ajusterTextes(doc); return miniature(doc, 0, largeur); };
    const apercu = el('div', { class: 'apercu-style', 'aria-live': 'polite' }), reglages = el('div', {}), grille = el('div', {}), bouton = el('button', { class: 'btn plein', onclick: appliquer }, 'Appliquer ce style');
    function appliquer() {
      fen.close();
      if (fixe) {
        memoriser(); etat.doc = docGenere(d.format, p, v, d.images); etat.doc.blocMarque = d.blocMarque; etat.page = 0; etat.selection = null; ajusterZoom(); toutRendre();
        toast('Support recomposé dans une mise en page modifiable. Relisez les textes repris ; « Annuler » pour revenir au support d’origine.', 7000);
      } else { regenerer(v); toast('Style appliqué : ' + nomVariante(v) + '. « Annuler » pour revenir au précédent.'); }
      if (window.gipMesure) window.gipMesure('style_change', d.format + ' · ' + v.layout + ' · ' + v.schema);
    }
    const choisir = (w, couleurs) => { v = Object.assign({}, v, w); dessiner(couleurs); };
    const puces = (titre, options, courant, cb, duo) => el('div', { class: 'champ' }, el('span', { class: 'note' }, titre), el('div', { class: 'puces', role: 'group', 'aria-label': titre }, Object.entries(options).map(([k, o]) =>
      el('button', { class: 'puce' + (k === courant ? ' actif' : ''), 'aria-pressed': String(k === courant), 'data-cle': titre + k, title: o.description || '', onclick: () => cb(k) }, duo ? el('i', { class: 'duo', style: { background: hex(o.A), borderColor: hex(o.P) } }) : null, o.nom))));
    function dessiner(couleurs) {
      const S = GEN.schemaDe(v), hors = horsCharte() || !!S.hc, voeux = f.type === 'voeux', focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.cle : null;
      const jeux = Object.fromEntries(Object.entries(GEN.SCHEMAS).filter(([, o]) => !o.libre && (!o.hc || hors) && (voeux || !o.voeux)));
      const styles = Object.fromEntries(Object.entries(GEN.DEGRADES).filter(([, o]) => !o.si || o.si(S)));
      apercu.replaceChildren(vignette(v, grand), el('b', {}, nomVariante(v)), ...(!fixe && d.pages.length > 1 && !cat && f.type !== 'livret' ? [vignette(v, Math.round(grand * 0.6), 1)] : []));
      reglages.replaceChildren(
        puces('Couleurs', jeux, v.schema, (k) => choisir({ schema: k }, true), true),
        el('div', { class: 'ligne-boutons' },
          hors ? el('label', { class: 'champ ligne-couleur' }, el('span', { class: 'note' }, 'Couleur libre (hors charte)'), el('input', { type: 'color', value: v.schema === 'libre' && v.base ? v.base : '#0F6B5C', onchange: (ev) => choisir({ schema: 'libre', base: ev.target.value.toUpperCase() }, true) })) : null,
          champCase('Proposer aussi des couleurs hors charte', hors, (on) => { definirHorsCharte(on); choisir(!on && S.hc ? { schema: 'bleu' } : {}, !on && S.hc); })),
        puces('Dégradé', styles, styles[v.degrade] ? v.degrade : 'doux', (k) => choisir({ degrade: k }, true)),
        ...(cat ? [puces('Mise en page des fiches', Object.fromEntries(Object.keys(GEN.COMPOS_FICHE).map(k => [k, GEN.LAYOUTS[k]])), v.fiche || 'f-bandeau', (k) => choisir({ fiche: k }))] : []),
        ...(cat || f.type === 'fiche' ? [puces('Habillage des rubriques', OPTIONS_HABILLAGE(), v.habillage || 'auto', (k) => choisir(avecHabillage(k), true))] : []),
        el('div', { class: 'ligne-boutons' },
          el('button', { class: 'btn', 'data-cle': 'inverser', onclick: () => choisir({ inv: !v.inv }, true) }, '⇄ Inverser photo et texte'),
          el('button', { class: 'btn', 'data-cle': 'hasard', onclick: () => choisir(GEN.proposer(1, Date.now() % 100000, [v], { hors: horsCharte(), format: d.format, contenu, prefere: layoutsDuType(d) })[0], true) }, '🎲 Autre proposition')));
      if (couleurs || !grille.childElementCount) dessinerGrille(); else marquer();
      bouton.disabled = !fixe && JSON.stringify(v) === depart;
      if (focus) { const n = [...reglages.querySelectorAll('[data-cle]')].find(x => x.dataset.cle === focus); if (n) n.focus({ preventScroll: true }); }
    }
    const marquer = () => grille.querySelectorAll('[data-layout]').forEach(b => { const on = b.dataset.layout === v.layout; b.classList.toggle('actif', on); b.setAttribute('aria-pressed', String(on)); });
    function dessinerGrille() {
      const T = ++tour, nomsBesoin = { chiffres: 'des chiffres clés', programme: 'un programme', citation: 'un témoignage', certification: 'une certification', sessions: 'des sessions', date: 'une date', question: 'un titre en forme de question', vraifaux: 'un sous-titre commençant par « Vrai » ou « Faux »', etapes: 'des étapes ou des lignes courtes' };
      const cartes = Object.entries(dispo).map(([k, o]) => { const vue = el('span', { class: 'vue-modele', 'aria-hidden': 'true', style: { width: petit + 'px', height: Math.round(petit * (f.type === 'depliant' ? f.h / f.l : f.h / f.l)) + 'px' } }), manque = o.besoin && !contenu.includes(o.besoin);
        return { k, vue, manque, b: el('button', { class: 'carte carte-modele', 'data-layout': k, title: o.description, onclick: () => choisir({ layout: k }) }, vue, el('b', {}, o.nom), manque ? el('small', {}, 'Demande ' + (nomsBesoin[o.besoin] || 'un contenu en plus')) : null) }; });
      const prets = cartes.filter(x => !x.manque), autres = cartes.filter(x => x.manque);
      grille.replaceChildren(...[el('h4', {}, cat || f.type === 'livret' ? 'Mise en page de la couverture' : 'Mise en page'), el('div', { class: 'grille-modeles' }, prets.map(x => x.b)),
        autres.length ? el('details', { open: autres.some(x => x.k === v.layout) || null }, el('summary', {}, `${autres.length} mises en page de plus, avec un contenu à fournir`), el('div', { class: 'grille-modeles' }, autres.map(x => x.b))) : null].filter(Boolean));
      marquer(); enSerie([...prets, ...autres], (x) => { const m = vignette(Object.assign({}, v, { layout: x.k }), petit); if (m) x.vue.replaceChildren(m); }, () => T === tour && fen.open && grille.isConnected);
    }
    const deplaces = !fixe && d.pages.some(pg => pg.elements.some(e => e.gen && e.touche));
    ouvrirFenetre('Changer de style · ' + (f.court || f.nom), el('div', { class: 'fenetre-style' },
      fixe ? el('p', { class: 'note avert-hc' }, 'Ce support vient d’un modèle à mise en page fixe. Pour changer de style, son titre, son sous-titre, son texte principal, sa photo et ses coordonnées sont repris dans une nouvelle mise en page ; le reste du contenu n’est pas repris.') : null,
      deplaces ? el('p', { class: 'note avert-hc' }, 'Des éléments de la mise en page ont été déplacés à la main : ils reprendront la place prévue par le nouveau style. Vos textes et les éléments que vous avez ajoutés sont gardés.') : null,
      el('div', { class: 'colonnes-style' }, el('div', { class: 'gauche-style' }, bouton, apercu), el('div', {}, reglages, grille))));
    fen.classList.add('grand'); dessiner(true);
  }

  /* ----- Logos partenaires : liste, ordre, niveau, mention ----- */
  const MENTIONS = ['', 'Avec le soutien de', 'En partenariat avec', 'Nos partenaires', 'Financé par', 'Cofinancé par'];
  async function reduireLogo(info) {
    const MAX = 1400; if (/^data:image\/svg/.test(info.src) || Math.max(info.w, info.h) <= MAX) return info;
    const im = new Image(); await new Promise((ok, ko) => { im.onload = ok; im.onerror = ko; im.src = info.src; });
    const k = MAX / Math.max(info.w, info.h), cv = document.createElement('canvas'); cv.width = Math.round(info.w * k); cv.height = Math.round(info.h * k);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    return Object.assign({}, info, { src: cv.toDataURL('image/png'), w: cv.width, h: cv.height });
  }
  /* P : objet qui porte partenaires, partenairesMention, partenairesAlign, partenairesPage. o.avant / o.apres encadrent chaque modification. */
  function blocPartenaires(P, o) {
    const L = () => (P.partenaires = P.partenaires || []), f = G.FORMATS[o.format], changer = (fn) => { o.avant(); fn(); o.apres(); };
    const ajouter = (x) => changer(() => { L().push(x); });
    const lignes = L().map((x, i) => el('div', { class: 'ligne-partenaire' }, el('img', { src: x.src, alt: '' }), el('span', { class: 'nom' }, x.nom || 'Logo ' + (i + 1)),
      el('button', { class: 'mini' + (x.principal ? ' actif' : ''), title: 'Partenaire principal ou co-émetteur : en bas à gauche, deux fois plus haut que les autres logos (charte de l’État). Les partenaires secondaires vont en bas à droite.', 'aria-label': (x.principal ? 'Ne plus faire de ce logo le partenaire principal' : 'Faire de ce logo le partenaire principal'), 'aria-pressed': x.principal ? 'true' : 'false', onclick: () => changer(() => { x.principal = !x.principal; }) }, x.principal ? '★' : '☆'),
      el('button', { class: 'mini', title: 'Avancer dans l’ordre', disabled: i === 0, onclick: () => changer(() => { const T = L(); [T[i - 1], T[i]] = [T[i], T[i - 1]]; }) }, '↑'),
      el('button', { class: 'mini', title: 'Remplacer ce logo par un autre fichier (même place, même rang)', onclick: () => importerFichier(async (info) => { const r = await reduireLogo(info); changer(() => { Object.assign(x, { src: r.src, nw: r.w, nh: r.h, nom: r.nom || x.nom }); }); }) }, '⟳'),
      el('button', { class: 'mini', title: 'Retirer ce logo', onclick: () => changer(() => { L().splice(i, 1); }) }, '✕')));
    const res = [el('div', { class: 'liste-partenaires' }, lignes),
      el('div', { class: 'ligne-boutons' },
        el('button', { class: 'btn', onclick: () => importerFichier(async (info) => { const r = await reduireLogo(info); ajouter({ src: r.src, nw: r.w, nh: r.h, nom: r.nom }); }) }, '＋ Ajouter un logo…'),
        A.logos['reseau-greta'] && !L().some(x => x.cle === 'reseau-greta') ? el('button', { class: 'btn', onclick: () => ajouter({ cle: 'reseau-greta', src: A.logos['reseau-greta'], nw: 684, nh: 405, nom: 'Réseau des GRETA' }) }, '＋ Réseau des GRETA') : null)];
    if (L().length) {
      res.push(champSelect('Mention au-dessus des logos', Object.fromEntries(MENTIONS.map(m => [m, m || 'Aucune'])), MENTIONS.includes(texteBrut(P.partenairesMention || '')) ? texteBrut(P.partenairesMention || '') : '', (v) => changer(() => { P.partenairesMention = v; })),
        champSelect('Alignement', { charte: 'Charte de l’État : principaux à gauche, autres à droite', gauche: 'Tous à gauche', centre: 'Tous centrés', droite: 'Tous à droite' }, P.partenairesAlign || 'charte', (v) => changer(() => { P.partenairesAlign = v; })));
      if (f && (f.type === 'rv' || (f.type === 'fiche' && GEN.FICHE.pagesDe(P) > 1))) res.push(champSelect('Page', { recto: f.type === 'fiche' ? 'Première page' : 'Recto', verso: f.type === 'fiche' ? 'Dernière page' : 'Verso' }, P.partenairesPage === 'verso' ? 'verso' : 'recto', (v) => changer(() => { P.partenairesPage = v; })));
      if (f && (f.type === 'livret' || f.type === 'catalogue')) res.push(champSelect('Page', { dos: 'Dos (quatrième de couverture)', couverture: 'Couverture' }, P.partenairesPage === 'couverture' ? 'couverture' : 'dos', (v) => changer(() => { P.partenairesPage = v; })));
      if (f && f.type === 'depliant') res.push(champSelect('Page', { dos: 'Dos du dépliant', couverture: 'Couverture' }, P.partenairesPage === 'couverture' ? 'couverture' : 'dos', (v) => changer(() => { P.partenairesPage = v; })));
    }
    return res;
  }

  /* ----- Logos partenaires placés automatiquement (charte de l'État, p. 36 à 39) -----
     Visuel issu de la création guidée : la liste est dans d.params et la page se recompose (bande blanche en pied).
     Autre visuel : la liste est dans d.partenaires ; les logos sont posés en zone basse sur une bande blanche,
     partenaire principal ou co-émetteur en bas à gauche (4X de haut), autres en bas à droite (2X), X étant la hauteur
     du drapeau Marianne du bloc-marque (voir dispositionPartenaires dans generateur.js). */
  const partenairesDe = (d) => d.generation ? (d.params = d.params || {}) : d;
  function idsPartenaires(P) { (P.partenaires = P.partenaires || []).forEach(x => { if (!x.id) x.id = 'pa' + Math.random().toString(36).slice(2, 9); }); }
  function appliquerPartenaires() {
    const d = etat.doc, P = partenairesDe(d); idsPartenaires(P);
    if (!d.generation) placerPartenairesLibres(d);
    else {   // la bande se recompose : sa hauteur dépend du partenaire principal (6X) ou non (4X)
      if (d.pages.some(pg => pg.elements.some(e => e.gen && e.touche)) && !window.confirm(listePart(P).length
        ? 'Pour accueillir les logos partenaires, la page se recompose : une bande blanche est créée en bas et les éléments que vous avez déplacés à la main reprennent leur place (les textes sont gardés). Continuer ?'
        : 'Sans logo partenaire, la page se recompose pour récupérer la place de la bande : les éléments que vous avez déplacés à la main reprennent leur place (les textes sont gardés). Continuer ?')) { annuler(); return; }
      recomposer();
    }
    toutRendre();
  }
  const listePart = (P) => (P.partenaires || []).filter(x => x && x.src && x.nw > 0 && x.nh > 0);
  /* Logos partenaires d'un visuel hors création guidée : mêmes règles que le générateur (charte de l'État, page
     « Opérateurs et entités servicielles » : secondaires 2X à droite, principal 4X à gauche, X autour), en millimètres.
     X est tiré du bloc-marque posé sur le visuel. */
  function geometriePartenaires(d, P, larg, forcer) {
    const f = G.FORMATS[d.format], k = f.k || 1, L = listePart(P);
    const bm = d.pages.flatMap(x => x.elements).find(e => e.type === 'logo' && e.role === 'blocmarque');
    const hbm = bm ? dimsLogo(bm).h : Math.max(22, 20.2 / k) * k / 1.15, X = GEN.XBLOC * hbm;
    const al = forcer || (['gauche', 'centre', 'droite'].includes(P.partenairesAlign) ? P.partenairesAlign : 'charte');
    const mention = texteBrut(P.partenairesMention || '').trim(), hM = mention ? Math.max(4.5, 3.6 * k) : 0;
    const D = GEN.dispositionPartenaires(L, { X, al, larg });
    return { X, al, D, mention, hM, hLogos: (hM ? hM + 0.5 * X : 0) + D.hC, bas: Math.max(X, REGLES.margeSecurite) };
  }
  function poserPartenaires(d, P, zone, marque, Gm) {
    const r2 = (v) => Math.round(v * 100) / 100, els = [];
    let y = zone.yHaut;
    if (Gm.mention) { els.push(FB.T(Object.assign({ x: r2(zone.x), y: r2(y), l: r2(zone.l), h: r2(Gm.hM), taille: 7, graisse: 500, couleur: 'gris-texte', valign: 'middle', align: Gm.al === 'gauche' ? 'left' : Gm.al === 'centre' ? 'center' : 'right', html: P.partenairesMention, nom: 'Mention partenaires', champ: 'partenairesMention' }, marque))); y += Gm.hM + 0.5 * Gm.X; }
    Gm.D.logos.forEach((i, n) => els.push(FB.LOGO(Object.assign({ role: 'partenaire', verrou: false, pid: i.x.id, principal: !!i.pr, x: r2(zone.x + i.x0), y: r2(y + i.y0), l: r2(i.l), h: null, src: i.x.src, nw: i.x.nw, nh: i.x.nh, nom: i.x.nom || (i.pr ? 'Partenaire principal' : 'Logo partenaire ' + (n + 1)) }, marque))));
    return els;
  }
  function placerPartenairesLibres(d) {
    d.pages.forEach(pg => { pg.elements = pg.elements.filter(e => !e.autoPart); });
    const P = d; if (!listePart(P).length) return;
    const f = G.FORMATS[d.format], k = f.k || 1, n = d.pages.length;
    const ip = n > 1 && (P.partenairesPage === 'verso' || P.partenairesPage === 'dos' || (f.type === 'depliant' && P.partenairesPage !== 'couverture')) ? n - 1 : 0;
    // marges latérales : celles du bloc-marque (les logos s'alignent sur lui et sur le bord droit du logo de l'opérateur)
    const bm = d.pages[0].elements.find(e => e.type === 'logo' && e.role === 'blocmarque');
    const mx = Math.max(REGLES.margeSecurite + 3, bm ? bm.x : 9 * k), Gm = geometriePartenaires(d, P, f.l - 2 * mx);
    const r2 = (v) => Math.round(v * 100) / 100, bandeTop = f.h - Gm.bas - Gm.hLogos - Gm.X;
    // bande blanche sur toute la largeur (fonds perdus compris) : les logos restent sur un fond clair et uni
    d.pages[ip].elements.push(FB.F({ x: -5, y: r2(bandeTop), l: f.l + 10, h: r2(f.h - bandeTop + 5), fond: 'blanc', verrou: true, autoPart: true, nom: 'Bande des partenaires' }),
      FB.F({ x: r2(mx), y: r2(bandeTop), l: r2(f.l - 2 * mx), h: 0.3, fond: 'bleu-pale', verrou: true, autoPart: true, nom: 'Filet des partenaires' }),
      ...poserPartenaires(d, P, { x: mx, l: f.l - 2 * mx, yHaut: bandeTop + Gm.X }, { autoPart: true }, Gm));
  }
  /* Un logo partenaire retiré de la page (Suppr, couper) sort aussi de la liste, sinon il reviendrait au prochain placement */
  function oublierPartenaires(elements) {
    const d = etat.doc, P = partenairesDe(d), ids = new Set(elements.filter(e => e.type === 'logo' && e.role === 'partenaire' && (e.pid || e.gen || e.autoPart)).map(e => e.pid).filter(Boolean));
    const srcs = new Set(elements.filter(e => e.type === 'logo' && e.role === 'partenaire' && !e.pid && (e.gen || e.autoPart)).map(e => e.src));
    const avant = (P.partenaires || []).length;
    P.partenaires = (P.partenaires || []).filter(x => !ids.has(x.id) && !srcs.has(x.src));
    if (P.partenaires.length !== avant) { appliquerPartenaires(); return true; }
    return false;
  }
  function ajouterPartenaire(info) {
    const d = etat.doc, P = partenairesDe(d);
    reduireLogo(info).then(r => { memoriser(); idsPartenaires(P); P.partenaires.push({ id: 'pa' + Math.random().toString(36).slice(2, 9), src: r.src, nw: r.w, nh: r.h, nom: r.nom || 'Logo partenaire' });
      appliquerPartenaires(); toast('Logo placé en bas de page selon la charte de l’État (★ dans « Logos partenaires » : partenaire principal, en bas à gauche).'); });
  }
  function reglagesPartenaire(e) {
    const x = entreePartenaire(e);
    if (!x) return [el('p', { class: 'note' }, 'Logo posé à la main : il n’est pas replacé automatiquement.'),
      el('button', { class: 'btn plein', onclick: () => importerFichier(async (info) => { const r = await reduireLogo(info); const t = trouver(e.id); if (!t) return; memoriser();
        const h = dimsLogo(t.e).h, cx = t.e.x + t.e.l / 2; Object.assign(t.e, { src: r.src, nw: r.w, nh: r.h, nom: r.nom || t.e.nom }); t.e.l = Math.round(h * r.w / r.h * 100) / 100; t.e.x = Math.round((cx - t.e.l / 2) * 100) / 100; toutRendre(); }) }, 'Remplacer l’image…'),
      el('button', { class: 'btn', onclick: () => { memoriser(); const P = partenairesDe(etat.doc); idsPartenaires(P); P.partenaires.push({ id: 'pa' + Math.random().toString(36).slice(2, 9), src: e.src, nw: e.nw, nh: e.nh, nom: e.nom || 'Logo partenaire' }); const t = trouver(e.id); if (t) t.page.elements.splice(t.page.elements.indexOf(t.e), 1); etat.selection = null; appliquerPartenaires(); } }, 'Placer selon la charte')];
    const P = partenairesDe(etat.doc);
    return [el('div', { class: 'ligne-boutons' },
      el('button', { class: 'btn plein', onclick: () => importerFichier(async (info) => { const r = await reduireLogo(info); memoriser(); Object.assign(x, { src: r.src, nw: r.w, nh: r.h, nom: r.nom || x.nom }); appliquerPartenaires(); }) }, 'Remplacer le logo…'),
      el('button', { class: 'btn' + (x.principal ? ' actif' : ''), onclick: () => { memoriser(); x.principal = !x.principal; appliquerPartenaires(); } }, x.principal ? '★ Partenaire principal' : '☆ Partenaire principal')),
      champSelect('Alignement des logos', { charte: 'Charte de l’État : principaux à gauche, autres à droite', gauche: 'Tous à gauche', centre: 'Tous centrés', droite: 'Tous à droite' }, P.partenairesAlign || 'charte', (v) => { memoriser(); P.partenairesAlign = v; appliquerPartenaires(); })];
  }
  function entreePartenaire(e) { const P = partenairesDe(etat.doc); return (P.partenaires || []).find(x => (e.pid && x.id === e.pid) || (!e.pid && x.src === e.src)) || null; }

  /* ================= Calques (mode expert) ================= */
  const TYPES = { texte: 'Texte', forme: 'Forme', vecteur: 'Forme vectorielle', image: 'Photo', icone: 'Pictogramme', logo: 'Logo', qr: 'QR code' };
  const nomElement = (e) => e.nom || (e.type === 'texte' ? texteBrut(e.html).replace(/\s+/g, ' ').slice(0, 26) : '') || (e.type === 'logo' ? (e.role === 'blocmarque' ? 'Bloc-marque' : 'Logo') : TYPES[e.type]);
  function rendreCalques() {
    const z = $('#calques'); if (!z) return; z.innerHTML = '';
    if (etat.mode !== 'expert') return;
    const pg = pageCourante(), L = pg.elements;
    const lignes = L.map((e, i) => el('div', { class: 'calque' + (etat.selection === e.id || (selectionMultiple() || []).includes(e.id) ? ' actif' : '') + (e.cache ? ' cache' : ''), 'data-id': e.id },
      el('button', { class: 'nom', title: TYPES[e.type] + ' (⌘ / Ctrl + clic : sélection multiple)', onclick: (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey) { const a = idsSelection(); choisirSelection(a.includes(e.id) ? a.filter(i => i !== e.id) : a.concat(e.id), e.id); } else { etat.multi = []; etat.selection = e.id; }
        toutRendre(); } }, el('i', {}, { texte: 'T', forme: '▭', vecteur: '◆', image: '▣', icone: '★', logo: '◈', qr: '▦' }[e.type] || '·'), ' ', nomElement(e) || TYPES[e.type]),
      el('button', { title: e.cache ? 'Afficher' : 'Masquer (non exporté)', onclick: () => { memoriser(); e.cache = !e.cache; toutRendre(); } }, e.cache ? '○' : '●'),
      el('button', { title: e.verrou ? 'Déverrouiller' : 'Verrouiller', onclick: () => { memoriser(); e.verrou = !e.verrou; toutRendre(); } }, e.verrou ? '🔒' : '·'),
      el('button', { title: 'Monter d’un cran', disabled: i === L.length - 1, onclick: () => { memoriser(); L.splice(i, 1); L.splice(i + 1, 0, e); toutRendre(); } }, '↑'),
      el('button', { title: 'Descendre d’un cran', disabled: i === 0, onclick: () => { memoriser(); L.splice(i, 1); L.splice(i - 1, 0, e); toutRendre(); } }, '↓'))).reverse();
    z.append(el('div', { class: 'calques' }, lignes));
  }

  /* ================= Inspecteur (droite) ================= */
  function champSelect(lib, options, val, cb) {
    const s = el('select', { onchange: (ev) => cb(ev.target.value) }, Object.entries(options).map(([k, v]) => el('option', { value: k, selected: k === val }, v)));
    return el('label', { class: 'champ' }, el('span', {}, lib), s);
  }
  function champNombre(lib, val, cb, pas = 0.5, min = -1000, max = 5000) {
    const i = el('input', { type: 'number', step: pas, min, max, value: Math.round(val * 100) / 100 });
    i.addEventListener('change', () => { const v = parseFloat(i.value); if (!isNaN(v)) cb(v); });
    return el('label', { class: 'champ' }, el('span', {}, lib), i);
  }
  function champTexte(lib, val, cb, multi) {
    const i = el(multi ? 'textarea' : 'input', multi ? {} : { type: 'text' }); i.value = val || '';
    i.addEventListener('change', () => cb(i.value));
    return el('label', { class: 'champ' }, el('span', {}, lib), i);
  }
  function champCase(lib, val, cb) {
    const i = el('input', { type: 'checkbox', checked: !!val, onchange: () => cb(i.checked) });
    return el('label', { class: 'champ', style: { display: 'flex', gap: '6px', alignItems: 'center' } }, i, el('span', { style: { margin: 0 } }, lib));
  }
  function champCouleur(lib, val, cb, aucune) {
    const d = el('div', { class: 'pastilles' });
    if (aucune) d.append(el('button', { class: 'pastille aucune' + (!val ? ' actif' : ''), title: 'Aucune', onclick: () => cb(null) }));
    for (const [k, c] of Object.entries(COULEURS)) {
      d.append(el('button', { class: 'pastille' + (val === k ? ' actif' : ''), title: k + ' ' + c.hex + (c.etat ? ' (couleur de l’État)' : ''), style: { background: c.hex }, onclick: () => cb(k) }));
    }
    if (etat.mode === 'expert' && horsCharte()) {
      const libre = val && !COULEURS[val] && /^#[0-9A-Fa-f]{6}$/.test(val) ? val : null;
      d.append(el('label', { class: 'pastille libre' + (libre ? ' actif' : ''), title: 'Couleur libre (hors charte)', style: libre ? { background: libre } : {} },
        el('input', { type: 'color', value: libre || '#0F6B5C', onchange: (ev) => cb(ev.target.value.toUpperCase()) })));
    }
    return el('div', { class: 'champ' }, el('span', { class: 'note' }, lib), d);
  }
  const modif = (fn) => (v) => { memoriser(); fn(v); toutRendre(); };

  // Mode expert : listes (puces, tirets, numéros, pictogrammes), colonnes, espacements, ajustement automatique.
  // Retire un réglage de paragraphe de toutes les lignes (le réglage du bloc s'applique alors partout)
  function retirerReglageLignes(e, cles) {
    e.html = decouperLignes(e.html).map(({ p, html }) => { cles.forEach(k => delete p[k]); const v = ecrireP(p); return (v ? `<span data-p="${v}"></span>` : '') + html; }).join('<br>');
  }
  function reglagesParagraphes(e) {
    const tp = typeListe(e);
    const propres = decouperLignes(e.html).filter(x => x.p.l || x.p.n || x.p.a || x.p.r || x.p.av || x.p.ap || x.p.h || x.p.k).length;
    const listes = !!tp || decouperLignes(e.html).some(x => x.p.l && x.p.l !== 'non');
    const auto = !!(e.pile || e.auto);
    return el('div', { class: 'champ' },
      el('div', { class: 'ligne' },
        champSelect('Liste sur tout le bloc', { '': 'Aucune', rond: '• Puce ronde', carre: '■ Puce carrée', tiret: '– Tiret', fleche: '› Flèche', numero: '1. Numérotée', picto: 'Pictogramme' }, tp,
          modif(v => { retirerReglageLignes(e, ['l', 's']); if (!v) { delete e.puceType; delete e.puces; } else if (v === 'picto') { e.puceType = 'picto'; e.puces = e.puces || 'Coche'; } else { e.puceType = v; delete e.puces; } })),
        champNombre('Colonnes', e.colonnes || 1, modif(v => { e.colonnes = Math.max(1, Math.min(4, Math.round(v))); }), 1, 1, 4)),
      (e.colonnes || 1) > 1 ? champNombre('Espace entre colonnes (mm)', e.gouttiere || 5, modif(v => e.gouttiere = Math.max(0, v)), 0.5, 0, 100) : null,
      listes ? el('div', { class: 'ligne' },
        champNombre('Retrait de la puce (mm)', retraitPuce(e), modif(v => e.retrait = Math.max(0, v)), 0.5, 0, 100),
        champNombre('Décalage par niveau (mm)', pasNiveau(e), modif(v => e.pasNiveau = Math.max(0, v)), 0.5, 0, 100)) : null,
      listes ? champNombre('Espace entre points (mm)', e.espaceLignes ?? Math.round(e.taille * 0.3528 * 0.5 * 10) / 10, modif(v => e.espaceLignes = Math.max(0, v)), 0.5, 0, 100) : null,
      listes ? el('button', { class: 'btn', style: { marginBottom: '8px' }, onclick: () => choisirIcone(e, 'puces') }, 'Pictogramme des puces : ' + (e.puces || 'Coche') + '…') : null,
      listes ? champCouleur('Couleur des puces', e.couleurPuce || e.accent, modif(v => e.couleurPuce = v)) : null,
      champNombre('Espace des lignes vides (mm, 0 = une ligne)', e.espacePara || 0, modif(v => e.espacePara = Math.max(0, v)), 0.5, 0, 100),
      propres ? el('div', { class: 'ligne', style: { alignItems: 'center' } },
        el('span', { class: 'note', style: { flex: 1 } }, propres + (propres > 1 ? ' paragraphes ont' : ' paragraphe a') + ' leurs propres réglages.'),
        el('button', { class: 'btn', title: 'Retire listes, niveaux, alignements, retraits et espacements propres aux paragraphes', onclick: () => { memoriser(); retirerReglageLignes(e, Object.keys(CLES_P)); toutRendre(); } }, 'Tout uniformiser')) : null,
      champCase('Ajustement automatique de la taille et de la position', auto, modif(v => {
        if (v) { e.auto = true; e.tailleBase = e.taille; ajusterTextes(etat.doc, (x) => x === e); }
        else { delete e.pile; e.auto = false; e.grandir = 1; e.touche = true; }
      })),
      auto ? el('p', { class: 'note' }, 'Ajustement automatique actif : l’outil peut changer la taille et la place de ce texte. Décochez pour garder exactement votre mise en page.') : null);
  }
  function champCouleurCompacte(val, cb) {
    const opts = Object.fromEntries(Object.entries(COULEURS).map(([k, c]) => [k, k + (c.etat ? ' (État)' : '')]));
    if (val && !COULEURS[val]) opts[val] = val + ' (relevée)';
    const s = el('select', { onchange: (ev) => cb(ev.target.value) }, Object.entries(opts).map(([k, v]) => el('option', { value: k, selected: k === val }, v)));
    const p = el('span', { class: 'pastille', style: { background: hex(val), display: 'inline-block', flex: '0 0 22px', height: '22px' } });
    return el('div', { class: 'ligne', style: { alignItems: 'center', marginBottom: '4px' } }, p, s);
  }
  function editeurDegrade(e, cle, titre) {
    const dg = e[cle];
    const z = el('div', { class: 'champ cadre-degrade' }, el('span', { class: 'note' }, titre));
    if (!dg) {
      z.append(el('button', { class: 'btn', onclick: () => { memoriser(); e[cle] = { type: 'lineaire', angle: 90, arrets: [{ p: 0, c: e.fond || e.couleur || 'orange', o: 1 }, { p: 1, c: e.fond2 || 'orange-clair', o: 1 }] }; delete e.fond2; toutRendre(); } }, 'Ajouter un dégradé'));
      return z;
    }
    z.append(el('div', { class: 'ligne' },
      champSelect('Type', { lineaire: 'Linéaire', radial: 'Radial' }, dg.type, modif(v => dg.type = v)),
      dg.type === 'radial' ? el('span') : champNombre('Angle (°)', dg.angle ?? 90, modif(v => dg.angle = v), 5, -360, 360)));
    dg.arrets.forEach((a, i) => z.append(el('div', { class: 'arret' },
      champCouleurCompacte(a.c, modif(v => a.c = v)),
      el('div', { class: 'ligne' },
        champNombre('Position %', Math.round(a.p * 100), modif(v => a.p = Math.min(1, Math.max(0, v / 100))), 1, 0, 100),
        champNombre('Opacité %', Math.round((a.o ?? 1) * 100), modif(v => a.o = Math.min(1, Math.max(0, v / 100))), 5, 0, 100),
        dg.arrets.length > 2 ? el('button', { class: 'btn', title: 'Retirer cet arrêt', onclick: () => { memoriser(); dg.arrets.splice(i, 1); toutRendre(); } }, '×') : el('span')))));
    z.append(el('div', { class: 'ligne' },
      el('button', { class: 'btn', onclick: () => { memoriser(); const d = dg.arrets; d.push({ p: 1, c: d[d.length - 1].c, o: 1 }); d.sort((x, y) => x.p - y.p); toutRendre(); } }, '+ Arrêt de couleur'),
      el('button', { class: 'btn', onclick: () => { memoriser(); dg.arrets.reverse().forEach(a => a.p = 1 - a.p); toutRendre(); } }, 'Inverser'),
      el('button', { class: 'btn danger', onclick: () => { memoriser(); delete e[cle]; toutRendre(); } }, 'Retirer')));
    return z;
  }
  function editeurOmbre(e) {
    const o = e.ombre;
    if (!o) return el('button', { class: 'btn', style: { marginBottom: '8px' }, onclick: () => { memoriser(); e.ombre = { dx: 1, dy: 1.5, flou: 2, couleur: 'noir-texte', opacite: 0.35 }; toutRendre(); } }, 'Ajouter une ombre portée');
    return el('div', { class: 'champ cadre-degrade' }, el('span', { class: 'note' }, 'Ombre portée'),
      el('div', { class: 'ligne' }, champNombre('Décalage X', o.dx, modif(v => o.dx = v), 0.25), champNombre('Décalage Y', o.dy, modif(v => o.dy = v), 0.25)),
      el('div', { class: 'ligne' }, champNombre('Flou (mm)', o.flou, modif(v => o.flou = Math.max(0, v)), 0.25, 0), champNombre('Opacité %', Math.round(o.opacite * 100), modif(v => o.opacite = Math.min(1, Math.max(0, v / 100))), 5, 0, 100)),
      champCouleurCompacte(o.couleur, modif(v => o.couleur = v)),
      el('button', { class: 'btn danger', onclick: () => { memoriser(); delete e.ombre; toutRendre(); } }, 'Retirer l’ombre'));
  }

  function rendreInspecteur() {
    const z = $('#inspecteur'); z.innerHTML = '';
    const t = etat.selection && trouver(etat.selection);
    if (!t) {
      const pg = pageCourante();
      if (etat.mode === 'simple') {
        ajouterA(z, el('h2', {}, 'Modifier un élément'));
        return;
      }
      ajouterA(z, el('h2', {}, `Page ${etat.page + 1} · fond`),
        champCouleur('Couleur du fond', pg.fond, modif(v => pg.fond = v)),
        champCouleur('Dégradé vers', pg.fond2, modif(v => pg.fond2 = v), true),
        pg.fond2 ? champNombre('Angle du dégradé (°)', pg.angle || 90, modif(v => pg.angle = v), 5, 0, 360) : null);
      return;
    }
    if (selectionMultiple()) { inspecteurMultiple(z); return; }
    if (etat.mode === 'simple') { inspecteurSimple(z, t); return; }
    const e = t.e;
    const noms = { vecteur: 'Forme vectorielle', texte: 'Texte', forme: 'Forme', image: 'Photo', icone: 'Pictogramme', logo: e.role === 'blocmarque' ? 'Bloc-marque de l’État' : (e.role === 'logo' ? 'Logo GIP / dispositif' : 'Logo partenaire'), qr: 'QR code' };
    ajouterA(z, el('h2', { class: 'fixe' }, noms[e.type] + (e.nom ? ' · ' + e.nom : '')));
    // actions courantes en icônes, étiquette au survol
    const ic = (symbole, tip, fn, cls = '') => el('button', { class: 'btn icone-action ' + cls, 'data-tip': tip, 'aria-label': tip, onclick: fn }, symbole);
    if (!e.verrou) ajouterA(z, el('div', { class: 'actions-element' },
      ic('⤒', 'Premier plan', () => ordre(t, 1)), ic('⤓', 'Arrière-plan', () => ordre(t, -1)), ic('⧉', 'Dupliquer (⌘D)', () => dupliquer(t)), ic('⎘', 'Copier (⌘C), puis coller ici ou dans un autre support (⌘V)', () => copierSelection()),
      ic('🔒', 'Verrouiller : empêche tout déplacement accidentel', () => { memoriser(); e.verrou = true; toutRendre(); }),
      ic('◌', 'Masquer sans supprimer (non exporté)', () => { memoriser(); e.cache = true; etat.selection = null; toutRendre(); }),
      ic('🗑', 'Supprimer (Suppr)', () => supprimer(t), 'danger')));
    if (e.verrou) {
      ajouterA(z, el('p', { class: 'note' }, 'Élément verrouillé.'),
        el('button', { class: 'btn', onclick: () => { memoriser(); e.verrou = false; toutRendre(); } }, 'Déverrouiller'));
    }
    const pos = el('div', { class: 'ligne' }, champNombre('X (mm)', e.x, modif(v => e.x = v)), champNombre('Y (mm)', e.y, modif(v => e.y = v)));
    const dim = el('div', { class: 'ligne' }, champNombre('Largeur', e.l, modif(v => { if (e.type === 'qr' || e.type === 'icone') e.h = v; e.l = v; }), 0.5, 1),
      e.type === 'logo' || e.type === 'qr' ? null : champNombre('Hauteur', e.h || 0, modif(v => e.h = v), 0.5, 1));
    if (!e.verrou) ajouterA(z, el('h2', {}, 'Position et taille'), pos, dim, champNombre('Rotation (°)', e.rotation || 0, modif(v => e.rotation = v), 1, -180, 180), barreAlignement(e));

    if (e.type === 'texte') {
      ajouterA(z, el('h2', {}, 'Caractères'),
        el('div', { class: 'ligne' },
          champSelect('Police', { marianne: 'Marianne', roustel: 'Roustel (manuscrite)' }, e.police, modif(v => e.police = v)),
          champSelect('Graisse', { 100: 'Thin', 300: 'Light', 400: 'Regular', 500: 'Medium', 700: 'Bold', 800: 'ExtraBold' }, String(e.graisse), modif(v => e.graisse = +v))),
        el('div', { class: 'ligne' },
          champNombre('Taille (pt)', e.taille, modif(v => { e.taille = v; e.tailleBase = v; e.grandir = 1; }), 0.5, 4, 400),
          champNombre('Interligne', e.interligne, modif(v => e.interligne = v), 0.05, 0.7, 3)),
        el('div', { class: 'ligne' }, champCase('Majuscules', e.majuscules, modif(v => e.majuscules = v)), champCase('Italique', e.italique, modif(v => e.italique = v))),
        champNombre('Approche (espacement, em)', e.espacement || 0, modif(v => e.espacement = v), 0.005, -0.2, 1),
        champCouleur('Couleur du texte', e.couleur, modif(v => e.couleur = v)),
        el('h2', {}, 'Paragraphes, listes et colonnes'),
        el('div', { class: 'ligne' },
          champSelect('Alignement', { left: 'Gauche', center: 'Centré', right: 'Droite', justify: 'Justifié' }, e.align, modif(v => e.align = v)),
          champSelect('Vertical', { top: 'Haut', middle: 'Milieu', bottom: 'Bas' }, e.valign || 'top', modif(v => e.valign = v))),
        reglagesParagraphes(e),
        el('h2', {}, 'Mise en valeur et dégradé'),
        editeurDegrade(e, 'degrade', 'Texte en dégradé'),
        champSelect('Mise en valeur', { couleur: 'Mot en couleur', surligne: 'Mot surligné (cartouche)' }, e.accentStyle || 'couleur', modif(v => { e.accentStyle = v; if (v === 'surligne' && !e.accentTexte) e.accentTexte = 'bleu'; })),
        champCouleur(e.accentStyle === 'surligne' ? 'Couleur du surlignage' : 'Couleur d’accent', e.accent, modif(v => e.accent = v)),
        e.accentStyle === 'surligne' ? champCouleur('Texte surligné', e.accentTexte, modif(v => e.accentTexte = v)) : null,
        el('button', { class: 'btn', style: { marginBottom: '8px' }, onmousedown: (ev) => ev.preventDefault(), onclick: mettreEnAccent }, 'Mettre la sélection en valeur'),
        el('h2', {}, 'Cartouche (fond du texte)'),
        champCouleur('Fond (cartouche)', e.fond, modif(v => e.fond = v), true),
        e.fond ? el('div', { class: 'ligne' }, champNombre('Arrondi (mm)', e.arrondi || 0, modif(v => e.arrondi = v), 0.5, 0), champNombre('Marge interne', e.marge || 0, modif(v => e.marge = v), 0.5, 0)) : null);
    }
    if (e.type === 'forme') {
      ajouterA(z, el('h2', {}, 'Réglages'), champSelect('Forme', Object.assign({ rect: 'Rectangle', ellipse: 'Ellipse / cercle' }, Object.fromEntries(Object.entries(VAGUES).map(([k, v]) => [k, v.nom])), { courbe: 'Courbe d’angle', arche: 'Arche' }, Object.fromEntries(Object.entries(FORMES_PLUS).map(([k, v]) => [k, v.nom]))), e.forme, modif(v => e.forme = v)),
        FORMES_PLUS[e.forme] ? el('div', { class: 'ligne' }, FORMES_PLUS[e.forme].pente ? champNombre('Biais (%)', e.pente ?? 24, modif(v => e.pente = Math.max(0, Math.min(100, v))), 1, 0, 100) : null, champCase('Miroir', !!e.miroir, modif(v => e.miroir = v))) : null,
        VAGUES[e.forme] ? el('div', { class: 'ligne' },
          champNombre('Amplitude (mm)', amplitudeVague(e), modif(v => e.amplitude = Math.max(0.5, v)), 0.5, 0.5, 400),
          champNombre('Nombre de vagues', e.periodes || 1, modif(v => e.periodes = Math.max(1, Math.round(v))), 1, 1, 12)) : null,
        VAGUES[e.forme] ? null : null,
        champCouleur('Couleur', e.fond, modif(v => e.fond = v)),
        editeurDegrade(e, 'degrade', 'Dégradé (plusieurs couleurs, opacité par arrêt)'),
        e.forme === 'rect' ? champNombre('Arrondi (mm)', e.arrondi || 0, modif(v => e.arrondi = v), 0.5, 0) : null,
        champCouleur('Contour', e.bordure, modif(v => { e.bordure = v; if (v && !e.epaisseur) e.epaisseur = 1; }), true),
        e.bordure ? champNombre('Épaisseur du contour (mm)', e.epaisseur || 0, modif(v => e.epaisseur = v), 0.25, 0) : null);
    }
    if (e.type === 'vecteur') {
      const f = e.forme ? FORMES[e.forme] : null, cs = couleursForme(f ? f.svg : (e.svg || ''));
      e.couleurs = e.couleurs || {};
      ajouterA(z, el('h2', {}, 'Réglages'), el('button', { class: 'btn plein', style: { marginBottom: '8px' }, onclick: () => choisirForme(e) }, 'Changer de forme…'),
        el('div', { class: 'ligne' }, champCase('Miroir horizontal', e.miroirH, modif(v => e.miroirH = v)), champCase('Miroir vertical', e.miroirV, modif(v => e.miroirV = v))),
        cs.length ? el('div', { class: 'champ cadre-degrade' }, el('span', { class: 'note' }, `Couleurs de la forme (${cs.length})` + (cs.length > 8 ? ' : dégradé fin, les 8 premières sont listées' : '')),
          ...cs.slice(0, 8).map(c => el('div', { class: 'ligne', style: { alignItems: 'center' } },
            el('span', { class: 'pastille', title: c, style: { background: c, flex: '0 0 22px', height: '22px', display: 'inline-block' } }), el('span', { style: { flex: '0 0 14px' } }, '→'),
            champCouleurCompacte(e.couleurs[c] || c, modif(v => { if (v === c) delete e.couleurs[c]; else e.couleurs[c] = v; })))),
          el('button', { class: 'btn', onclick: () => { memoriser(); e.couleurs = {}; toutRendre(); } }, 'Couleurs d’origine')) : null);
    }
    if (e.type === 'image') {
      const k = cadrageImage(e);
      ajouterA(z, el('h2', {}, 'Réglages'), el('button', { class: 'btn plein', style: { marginBottom: '8px' }, onclick: () => choisirPhoto(e) }, 'Changer de photo…'),
        k ? el('p', { class: 'note' }, `Résolution effective : ${Math.round(k.dpi)} dpi` + (k.dpi < (fmt().dpiMin || REGLES.resolutionMin) ? ' (insuffisante pour l’impression)' : '')) : null,
        champSelect('Ajustement', { contenir: 'Contenir (photo détourée)', remplir: 'Remplir le cadre' }, e.ajustement || 'contenir', modif(v => e.ajustement = v)),
        el('div', { class: 'ligne' }, champNombre('Zoom', e.zoom || 1, modif(v => e.zoom = v), 0.05, 0.1, 10), champSelect('Masque', MASQUES, e.masque || 'rect', modif(v => { e.masque = v; if (v === 'arrondi' && !e.arrondi) e.arrondi = 6; })) ),
        el('div', { class: 'ligne' }, champNombre('Décalage X', e.dx || 0, modif(v => e.dx = v)), champNombre('Décalage Y', e.dy || 0, modif(v => e.dy = v))),
        champCouleur('Fond du cadre', e.fond, modif(v => e.fond = v), true),
        champCouleur('Bordure', e.bordure, modif(v => { e.bordure = v; if (v && !e.epaisseur) e.epaisseur = 1.5; }), true),
        ...reglagesRognage(e, false));
    }
    if (e.type === 'icone') {
      ajouterA(z, el('h2', {}, 'Réglages'), el('button', { class: 'btn plein', style: { marginBottom: '8px' }, onclick: () => choisirIcone(e) }, 'Changer de pictogramme…'),
        champCouleur('Couleur', e.couleur, modif(v => e.couleur = v)));
    }
    if (e.type === 'qr') ajouterA(z, el('h2', {}, 'Réglages'), ...reglagesQr(e));
    if (e.type === 'logo' && e.role === 'logo') ajouterA(z, el('h2', {}, 'Réglages'), ...reglagesLogo(e));
    if (e.type === 'logo' && e.role === 'partenaire') ajouterA(z, el('h2', {}, 'Réglages'), ...reglagesPartenaire(e));
    if (e.type === 'logo' && e.role === 'blocmarque') {
      
    }
    if (!e.verrou) ajouterA(z, el('h2', {}, 'Effets (ombre, opacité)'), editeurOmbre(e),
      champNombre('Opacité (0 à 1)', e.opacite ?? 1, modif(v => e.opacite = Math.min(1, Math.max(0, v))), 0.05, 0, 1));
    accordeons(z, 'insp', (nom) => nom === 'Caractères' || nom === 'Réglages');
  }
  function ordre(t, sens) {
    memoriser(); const L = t.page.elements, i = L.indexOf(t.e); L.splice(i, 1);
    if (sens > 0) L.push(t.e); else L.unshift(t.e); toutRendre();
  }
  function mettreEnAccent() {
    const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return;
    const r = s.getRangeAt(0), c = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentNode;
    const node = c.closest('.el'); if (!node) return;
    const t = trouver(node.dataset.id); if (!t || t.e.type !== 'texte') return;
    const m = document.createElement('mark');
    try { m.append(r.extractContents()); r.insertNode(m); } catch (err) { return; }
    memoriser(); t.e.html = nettoyerHtml(node.querySelector('.contenu').innerHTML); etat.edition = false; etat.plage = null; montrerBarre(false); toutRendre();
  }

  /* ================= Fenêtres de choix ================= */
  const fen = $('#fenetre');
  function ouvrirFenetre(titre, corps) { $('#fenetre-titre').textContent = titre; const c = $('#fenetre-corps'); c.innerHTML = ''; c.append(corps); if (!fen.open) fen.showModal(); c.scrollTop = 0; }
  $('#fenetre-fermer').onclick = () => fen.close();
  fen.addEventListener('close', () => fen.classList.remove('grand'));

  function choisirIcone(e, cle = 'icone') {
    const rech = el('input', { type: 'text', placeholder: 'Rechercher (ex. diplômé, mail, loupe)…' });
    const grille = el('div', { class: 'grille-choix' });
    const remplir = () => {
      const q = rech.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      grille.innerHTML = '';
      ICONES.filter(i => i.nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)).forEach(i => grille.append(
        el('button', { onclick: () => { memoriser(); e[cle] = i.nom; fen.close(); toutRendre(); } },
          el('div', { class: 'apercu-icone', style: { webkitMaskImage: `url(${i.src})`, maskImage: `url(${i.src})` } }), i.nom)));
    };
    rech.addEventListener('input', remplir); remplir();
    ouvrirFenetre('Pictogrammes (iconothèque GIP)', el('div', {}, rech, el('div', { style: { height: '10px' } }), grille));
    setTimeout(() => rech.focus(), 50);
  }
  function choisirForme(e, cb) {
    const sources = {}; for (const [id, f] of Object.entries(FORMES)) (sources[f.source] = sources[f.source] || []).push([id, f]);
    const NOMS = ORIG.sources || {};
    const corps = el('div', {}, el('p', { class: 'note' }, 'Formes vectorielles relevées dans vos supports (vagues, cartouches, flèches, encadrés…). Elles gardent leurs dégradés et transparences ; leurs couleurs restent modifiables.'));
    for (const [src, L] of Object.entries(sources)) {
      corps.append(el('h3', { style: { margin: '12px 0 6px', fontSize: '13px' } }, NOMS[src] || src));
      corps.append(el('div', { class: 'grille-choix' }, L.filter(([id, f]) => f.vb[2] > 4 || f.vb[3] > 4).map(([id, f]) => {
        const b = el('button', { onclick: () => {
          memoriser(); fen.close();
          if (cb) return cb(id, f);
          const r = f.vb[2] / f.vb[3]; e.forme = id; delete e.svg; e.couleurs = {}; e.h = Math.round(e.l / r * 10) / 10; toutRendre(); } });
        b.innerHTML = `<div class="apercu-forme">${svgVecteur({ id: 'apercu' + id.replace(/\W/g, ''), forme: id }).replace('preserveAspectRatio="none"', 'preserveAspectRatio="xMidYMid meet"')}</div>`;
        return b;
      })));
    }
    ouvrirFenetre('Bibliothèque de formes', corps);
  }
  /* ================= Messages brefs ================= */
  function toast(msg, duree = 4200) {
    const z = $('#toasts'); if (!z) return;
    const t = el('div', { class: 'toast' }, msg); z.append(t);
    setTimeout(() => { t.classList.add('part'); setTimeout(() => t.remove(), 400); }, duree);
  }

  /* ================= Images : import, glisser-déposer, coller ================= */
  function lireImage(file) {
    return new Promise((ok, ko) => {
      const rd = new FileReader(); rd.onerror = () => ko(new Error('lecture impossible'));
      rd.onload = () => {
        const im = new Image(); im.onerror = () => ko(new Error('image illisible'));
        im.onload = () => {
          let src = rd.result, w = im.naturalWidth, h = im.naturalHeight, detouree = false;
          try { // détourée : au moins trois coins transparents
            const cv = document.createElement('canvas'); cv.width = cv.height = 40; const c = cv.getContext('2d'); c.drawImage(im, 0, 0, 40, 40);
            const d = c.getImageData(0, 0, 40, 40).data, a = (x, y) => d[(y * 40 + x) * 4 + 3];
            let vides = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 30) vides++;
            // détourée : trois coins transparents, ou les deux coins du haut et une bonne part de vide (sujet coupé en bas)
            detouree = [a(1, 1), a(38, 1), a(1, 38), a(38, 38)].filter(v => v < 30).length >= 3 || (a(1, 1) < 30 && a(38, 1) < 30 && vides / 1600 > 0.15);
          } catch (err) { /* image non lisible par le canvas : considérée pleine */ }
          const MAX = 5000;
          if (Math.max(w, h) > MAX && !/svg/.test(file.type)) {
            const k = MAX / Math.max(w, h), cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); src = cv.toDataURL(detouree ? 'image/png' : 'image/jpeg', 0.92); w = cv.width; h = cv.height;
          }
          ok({ src, w, h, detouree, nom: (file.name || 'Image').replace(/\.[a-z0-9]+$/i, '') });
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
  }
  /* Range l'image dans la bibliothèque du projet (une seule copie, même si elle sert plusieurs fois) */
  function ajouterImageProjet(info, liste) {
    const L = liste || (etat.doc.images = etat.doc.images || []);
    const deja = L.find(p => p.src.length === info.src.length && p.src.slice(-80) === info.src.slice(-80)); if (deja) return deja;
    const p = { id: 'img-' + Math.random().toString(36).slice(2, 9), nom: info.nom, src: info.src, w: info.w, h: info.h, detouree: info.detouree };
    L.push(p); versBanque(info); return p;
  }
  function importerFichier(cb) {
    const f = $('#f-image'); f.value = '';
    f.onchange = async () => { const file = f.files[0]; if (!file) return; try { cb(await lireImage(file)); } catch (err) { toast('Cette image n’a pas pu être lue (' + err.message + ').'); } };
    f.click();
  }
  function poserImage(p, ip, x, y) {
    const f = fmt(), pg = etat.doc.pages[ip], zoneL = f.pli ? f.l / 2 : f.l, l = Math.round(zoneL * 0.45), h = Math.round(l * p.h / p.w);
    const e = FB.IMG({ x: Math.round(x - l / 2), y: Math.round(y - h / 2), l, h, photo: p.id, ajustement: p.detouree ? 'contenir' : 'remplir', nom: p.nom.slice(0, 24) });
    pg.elements.push(e); etat.page = ip; etat.selection = e.id; return e;
  }
  async function deposerFichiers(fichiers, ip, x, y, cible) {
    const images = [...fichiers].filter(f => /^image\//.test(f.type));
    if (!images.length) { toast('Déposez un fichier image (PNG, JPEG, WebP ou SVG).'); return; }
    memoriser();
    for (const [i, file] of images.entries()) {
      let info; try { info = await lireImage(file); } catch (err) { toast(`« ${file.name} » n’a pas pu être lue.`); continue; }
      const p = ajouterImageProjet(info), pg = etat.doc.pages[ip];
      // sur une photo existante, ou en mode simple quand la page a une photo principale : remplacement
      let rempl = i === 0 && cible && cible.type === 'image' ? cible : null;
      if (!rempl && i === 0 && etat.mode === 'simple') rempl = pg.elements.find(e => e.type === 'image' && /^(pp\d+\.)?photo$/.test(e.champ || '')) || null;
      if (rempl) { remplacerPhoto(rempl, p); etat.selection = rempl.id; etat.page = ip; }
      else poserImage(p, ip, x + i * 6, y + i * 6);
    }
    toutRendre(); toast(images.length > 1 ? `${images.length} images ajoutées au projet.` : 'Image ajoutée au projet.');
  }
  function remplacerPhoto(e, p, seul) {
    e.photo = p.id || p.nom; e.src = null; e.zoom = 1; e.dx = 0; e.dy = 0;
    const det = p.detouree !== false;
    // Tuile de mosaïque : une photo pleine remplit la tuile, une photo détourée se pose sur sa couleur
    if (e.gen && e.masque === 'arrondi' && e.fond && !det) { e.tuile = e.fond; e.fond = null; e.ajustement = 'remplir'; }
    else if (e.tuile && det) { e.fond = e.tuile; delete e.tuile; e.ajustement = 'contenir'; }
    // la même photo sur plusieurs pages (livret) : changée partout
    if (!seul && e.gen && e.champ && etat.doc.generation) etat.doc.pages.forEach(pg => pg.elements.forEach(x => { if (x !== e && x.gen && x.type === 'image' && x.champ === e.champ) remplacerPhoto(x, p, true); }));
    // Médaillon : une photo non détourée ne peut pas « dépasser » du cercle. Elle le remplit exactement ; la géométrie d'origine est gardée pour y revenir.
    if (e.masque === 'cuvette' && !det) { e.medaillon = { y: e.y, h: e.h }; e.y = Math.round((e.y + e.h - e.l) * 10) / 10; e.h = e.l; e.masque = 'rond'; e.ajustement = 'remplir'; }
    else if (e.medaillon && e.masque === 'rond' && det) { e.y = e.medaillon.y; e.h = e.medaillon.h; delete e.medaillon; e.masque = 'cuvette'; e.ajustement = 'contenir'; }
    if (e.champ === 'photo' && etat.doc.params) etat.doc.params.photo = { photo: e.photo, detouree: det };
  }
  const zt = $('#zone-travail');
  const aDesFichiers = (ev) => ev.dataTransfer && [...ev.dataTransfer.types].includes('Files');
  zt.addEventListener('dragover', (ev) => { if (aDesFichiers(ev)) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; document.body.classList.add('depot'); } });
  zt.addEventListener('dragleave', (ev) => { if (!zt.contains(ev.relatedTarget)) document.body.classList.remove('depot'); });
  zt.addEventListener('drop', (ev) => {
    if (!aDesFichiers(ev)) return; ev.preventDefault(); document.body.classList.remove('depot');
    const sous = document.elementsFromPoint(ev.clientX, ev.clientY).find(n => n.classList && n.classList.contains('page'));
    const pageEl = sous || document.querySelector(`#plan .page[data-page="${etat.page}"]`), ip = +pageEl.dataset.page, f = fmt();
    let x = f.l / 2, y = f.h / 2;
    if (sous) { const r = sous.getBoundingClientRect(), k = 1 / (PX * etat.zoom); x = (ev.clientX - r.left) * k - etat.doc.fondsPerdus; y = (ev.clientY - r.top) * k - etat.doc.fondsPerdus; }
    const n = cibleSous(ev), t = n && trouver(n.dataset.id);
    deposerFichiers(ev.dataTransfer.files, ip, x, y, t ? t.e : null);
  });
  document.addEventListener('paste', (ev) => {
    if (etat.edition || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || fen.open) return;
    const fichiers = [...(ev.clipboardData ? ev.clipboardData.files : [])].filter(f => /^image\//.test(f.type));
    if (fichiers.length) { ev.preventDefault(); const f = fmt(); deposerFichiers(fichiers, etat.page, (f.pli ? f.pli + (f.l - f.pli) / 2 : f.l / 2), f.h / 2, null); }
  });

  /* ================= Photothèque ================= */
  function grillePhotos(choisir, imagesProjet, courant, ajouter) {
    const f = { texte: '', filtre: 'tout', tag: '' }, z = el('div', { class: 'phototheque' }), tete = el('div', {}), zone = el('div', {});
    const carte = (i, cle, clic) => el('button', { class: nfc(cle) === nfc(courant || '') ? 'actif' : '', title: i.nom + (i.tags && i.tags.length ? ' · ' + i.tags.join(', ') : ''), onclick: clic }, el('img', { src: i.mini || i.src, alt: '', loading: 'lazy' }), (i.favori ? '★ ' : '') + (i.nom || '').slice(0, 20));
    function rendre(grilleSeule) {
      const C = catalogue(), L = filtrerCatalogue(C, f), actif = !!(f.texte || f.tag || f.filtre !== 'tout'), proj = imagesProjet || [], sigs = new Set(proj.map(p => signature(p.src)));
      if (grilleSeule !== true) { tete.innerHTML = ''; tete.append(barreBanque(f, rendre, C)); }
      zone.innerHTML = '';
      const section = (titre, T) => { if (T.length) zone.append(el('h3', { class: 'titre-section' }, titre), el('div', { class: 'grille-choix photos' }, T)); };
      if (!actif) section('Images de ce visuel', proj.map(p => carte(p, p.id, () => choisir(p, p.id))));
      section('Ma banque d’images', L.filter(i => i.origine === 'banque' && (actif || !sigs.has(signature(i.src)))).map(i => carte(i, (proj.find(p => signature(p.src) === signature(i.src)) || {}).id, () => {
        const info = { src: i.src, w: i.w, h: i.h, nom: i.nom, detouree: i.detouree }, p = ajouter ? ajouter(info) : ajouterImageProjet(info); choisir(p, p.id); })));
      section('Photos détourées du kit', L.filter(i => i.origine === 'kit').map(i => carte(i, i.cle, () => choisir(i, i.cle))));
      section('Photos de mes supports', L.filter(i => i.origine === 'supports').map(i => carte(i, i.cle, () => choisir(i, i.cle))));
      if (!zone.children.length) zone.append(el('p', { class: 'note' }, 'Aucune image ne correspond à cette recherche.'));
    }
    rendre(); z.append(tete, zone);
    return z;
  }
  function choisirPhoto(e) {
    const rendre = () => {
      const imp = el('button', { class: 'btn plein', onclick: () => importerFichier((info) => { memoriser(); remplacerPhoto(e, ajouterImageProjet(info)); fen.close(); toutRendre(); }) }, 'Importer une image depuis le Mac…');
      ouvrirFenetre('Photothèque', el('div', {},
        imp, grillePhotos((p, cle) => { memoriser(); remplacerPhoto(e, { id: cle, detouree: p.detouree }); fen.close(); toutRendre(); }, etat.doc.images, e.photo)));
    };
    rendre();
  }

  /* ================= Images : forme, fondu, recadrage, détourage ================= */
  const FONDUS = { aucun: ['Aucun', {}], bas: ['Vers le bas', { bas: 45 }], haut: ['Vers le haut', { haut: 45 }], gauche: ['Vers la gauche', { gauche: 45 }], droite: ['Vers la droite', { droite: 45 }],
    hautbas: ['Haut et bas', { haut: 30, bas: 30 }], cotes: ['Les deux côtés', { gauche: 30, droite: 30 }], autour: ['Tout autour', { autour: 45 }] };
  function reglagesRognage(e, grille) {
    const res = [];
    if (grille) res.push(el('div', { class: 'champ' }, el('span', {}, 'Forme du cadre'), el('div', { class: 'grille-formes' }, Object.entries(FORMES_ROGNAGE).map(([k, F]) => {
      const a = el('i', {}); appliquerRognage(a, { masque: k, l: 6.35, h: 6.35, arrondi: 1.4 });
      return el('button', { class: (e.masque || 'rect') === k ? 'actif' : '', title: F.nom, onclick: modif(() => { e.masque = k; if (k === 'arrondi' && !e.arrondi) e.arrondi = 6; }) }, a);
    }))));
    if (e.masque === 'arrondi') res.push(champCurseur('Arrondi des coins', e.arrondi || 0, 0, Math.round(Math.min(e.l, e.h) / 2), 0.5, v => e.arrondi = v, ' mm'));
    const f = e.fondu || {}, cle = Object.keys(FONDUS).find(k => JSON.stringify(FONDUS[k][1]) === JSON.stringify(Object.fromEntries(Object.entries(f).filter(([, v]) => v > 0)))) || 'perso';
    const curs = (lib, c) => champCurseur(lib, f[c] || 0, 0, 100, 1, v => { e.fondu = Object.assign({}, e.fondu, { [c]: v }); }, ' %');
    res.push(champSelect('Fondu (l’image s’efface en dégradé)', Object.assign(Object.fromEntries(Object.entries(FONDUS).map(([k, v]) => [k, v[0]])), cle === 'perso' ? { perso: 'Réglage personnalisé' } : {}), cle, modif(v => { if (FONDUS[v]) e.fondu = Object.assign({}, FONDUS[v][1]); })),
      el('details', { class: 'note', open: cle === 'perso' }, el('summary', {}, 'Régler le fondu bord par bord'),
        curs('Haut', 'haut'), curs('Bas', 'bas'), curs('Gauche', 'gauche'), curs('Droite', 'droite'), curs('Tout autour', 'autour')));
    if (aFondu(e) && e.bordure) res.push(el('p', { class: 'note' }, 'Le fondu efface aussi la bordure du cadre.'));
    res.push(el('div', { class: 'ligne-boutons', style: { marginTop: '8px' } },
      el('button', { class: 'btn' + (etat.recadrage === e.id ? ' plein' : ''), title: 'Faites glisser la photo dans son cadre, molette pour zoomer', onclick: () => basculerRecadrage(e) }, etat.recadrage === e.id ? '✓ Terminer le recadrage' : '✥ Recadrer à la souris'),
      el('button', { class: 'btn', onclick: modif(() => { e.zoom = 1; e.dx = 0; e.dy = 0; }) }, 'Recentrer')),
      el('div', { class: 'ligne-boutons' },
        el('button', { class: 'btn', title: 'Retire un fond uni ou presque uni, avec retouche à la gomme', onclick: () => detourer(e) }, '✂ Détourer le fond…'),
        el('button', { class: 'btn', title: 'Supprime les marges transparentes autour du sujet', onclick: () => rognerVide(e) }, 'Rogner le vide')));
    return res;
  }
  /* Charge l'image d'un élément dans un canevas (côté le plus long limité à max px) */
  async function canevasImage(e, max) {
    const p = e.photo ? photo(e.photo) : null, src = p ? p.src : e.src; if (!src) throw new Error('aucune image');
    const im = new Image(); await new Promise((ok, ko) => { im.onload = ok; im.onerror = () => ko(new Error('image illisible')); im.src = src; });
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
    cv.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, cv.width, cv.height);
    return { cv, nom: (p && p.nom) || e.nom || 'Image' };
  }
  /* Boîte englobante du sujet (alpha > seuil), avec une petite marge */
  function boiteSujet(data, w, h, seuil = 10) {
    let x1 = w, y1 = h, x2 = -1, y2 = -1;
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w * 4 + 3; x < w; x++, i += 4) if (data[i] > seuil) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
    if (x2 < 0) return null;
    const m = Math.round(Math.max(w, h) * 0.004) + 1;
    return { x: Math.max(0, x1 - m), y: Math.max(0, y1 - m), l: Math.min(w, x2 + m + 1) - Math.max(0, x1 - m), h: Math.min(h, y2 + m + 1) - Math.max(0, y1 - m) };
  }
  /* Enregistre un canevas transparent dans la bibliothèque du projet (WebP avec transparence : léger ; PNG à défaut) */
  function imageDepuisCanevas(cv, nom) {
    let src = cv.toDataURL('image/webp', 0.93); if (!/^data:image\/webp/.test(src)) src = cv.toDataURL('image/png');
    return ajouterImageProjet({ src, w: cv.width, h: cv.height, nom, detouree: true });
  }
  function decouper(cv, b) { const c = document.createElement('canvas'); c.width = b.l; c.height = b.h; c.getContext('2d').drawImage(cv, b.x, b.y, b.l, b.h, 0, 0, b.l, b.h); return c; }
  async function rognerVide(e) {
    try {
      const { cv, nom } = await canevasImage(e, 3000), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, b = boiteSujet(d, cv.width, cv.height);
      if (!b) { toast('Cette image est entièrement transparente.'); return; }
      if (b.l * b.h > cv.width * cv.height * 0.97) { toast('Aucune marge transparente à retirer : l’image occupe déjà tout son cadre.'); return; }
      memoriser(); remplacerPhoto(e, imageDepuisCanevas(decouper(cv, b), nom.replace(/ \(rogné\)$/, '') + ' (rogné)')); toutRendre();
      toast('Marges transparentes retirées : le sujet occupe maintenant tout le cadre.');
    } catch (err) { toast('Rognage impossible (' + err.message + ').'); }
  }
  /* Détourage : retire un fond uni ou presque uni (zones reliées aux coins, baguette au clic), puis retouche à la gomme.
     Ce n'est pas un détourage « intelligent » : sur un décor chargé, détourer d'abord la photo ailleurs. */
  async function detourer(e) {
    let base; try { base = await canevasImage(e, 2200); } catch (err) { toast('Détourage impossible (' + err.message + ').'); return; }
    const W = base.cv.width, H = base.cv.height, N = W * H, ctx0 = base.cv.getContext('2d'), orig = ctx0.getImageData(0, 0, W, H), px = orig.data;
    let alpha = new Uint8Array(N); for (let i = 0; i < N; i++) alpha[i] = px[i * 4 + 3];
    const depart = alpha.slice(), pile = [];
    const R = { outil: 'baguette', tol: 38, rayon: Math.max(6, Math.round(Math.max(W, H) / 60)), liseré: 1, doux: 1, fond: 'damier' };
    const vue = el('canvas', { class: 'toile' }); vue.width = W; vue.height = H; const vctx = vue.getContext('2d'), tampon = vctx.createImageData(W, H);
    const peindre = (x0 = 0, y0 = 0, l = W, h = H) => {
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); l = Math.min(W - x0, l); h = Math.min(H - y0, h); if (l <= 0 || h <= 0) return;
      const t = tampon.data;
      for (let y = y0; y < y0 + h; y++) for (let x = x0, i = y * W + x0; x < x0 + l; x++, i++) { const j = i * 4; t[j] = px[j]; t[j + 1] = px[j + 1]; t[j + 2] = px[j + 2]; t[j + 3] = alpha[i]; }
      vctx.putImageData(tampon, 0, 0, x0, y0, l, h);
    };
    const memo = () => { pile.push(alpha.slice()); if (pile.length > 12) pile.shift(); };
    /* Efface la zone reliée au point (x, y) dont la couleur reste proche de la sienne ; le bord est adouci */
    const inonder = (sx, sy) => {
      const s = (sy * W + sx) * 4, r0 = px[s], g0 = px[s + 1], b0 = px[s + 2], tol2 = R.tol * R.tol, large2 = tol2 * 2.6;
      const vu = new Uint8Array(N), file = new Int32Array(N); let n = 0, m = 0; file[m++] = sy * W + sx; vu[sy * W + sx] = 1;
      while (n < m) {
        const i = file[n++], x = i % W, y = (i - x) / W; alpha[i] = 0;
        for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const k = ny * W + nx; if (vu[k]) continue; vu[k] = 1;
          const j = k * 4, dr = px[j] - r0, dg = px[j + 1] - g0, db = px[j + 2] - b0, d2 = dr * dr + dg * dg + db * db;
          if (alpha[k] === 0 || d2 <= tol2) file[m++] = k;
          else if (d2 < large2) alpha[k] = Math.min(alpha[k], Math.round(255 * (Math.sqrt(d2) - R.tol) / (R.tol * 0.62)));   // bord : transparence partielle
        }
      }
    };
    const auto = () => { memo(); for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) if (alpha[y * W + x] > 0) inonder(x, y); peindre(); };
    const pinceau = (cx, cy, valeur) => {
      const r = R.rayon, r2 = r * r;
      for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) {
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy); if (d2 > r2) continue; const i = y * W + x;
        if (valeur === 0) alpha[i] = 0; else alpha[i] = px[i * 4 + 3];
      }
      peindre(cx - r, cy - r, 2 * r + 1, 2 * r + 1);
    };
    /* Finition : rogne le liseré (érosion) puis adoucit le bord (flou de la transparence) */
    const finition = () => {
      let a = alpha.slice();
      const passe = (fn, r) => { if (r <= 0) return; const t = new Uint8Array(N);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = fn === 'min' ? 255 : 0, c = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx < 0 || xx >= W) continue; const q = a[y * W + xx]; if (fn === 'min') { if (q < v) v = q; } else { v += q; c++; } } t[y * W + x] = fn === 'min' ? v : v / c; }
        for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { let v = fn === 'min' ? 255 : 0, c = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy < 0 || yy >= H) continue; const q = t[yy * W + x]; if (fn === 'min') { if (q < v) v = q; } else { v += q; c++; } } a[y * W + x] = fn === 'min' ? v : v / c; } };
      passe('min', R.liseré); passe('moy', R.doux);
      for (let i = 0; i < N; i++) a[i] = Math.min(a[i], px[i * 4 + 3]);
      return a;
    };
    const point = (ev) => { const b = vue.getBoundingClientRect(); return [Math.max(0, Math.min(W - 1, Math.round((ev.clientX - b.left) * W / b.width))), Math.max(0, Math.min(H - 1, Math.round((ev.clientY - b.top) * H / b.height)))]; };
    let trait = false;
    vue.addEventListener('pointerdown', (ev) => { ev.preventDefault(); const [x, y] = point(ev); memo();
      if (R.outil === 'baguette') { if (alpha[y * W + x] > 0) inonder(x, y); peindre(); }
      else { trait = true; vue.setPointerCapture(ev.pointerId); pinceau(x, y, R.outil === 'gomme' ? 0 : 1); } });
    vue.addEventListener('pointermove', (ev) => { if (!trait) return; const [x, y] = point(ev); pinceau(x, y, R.outil === 'gomme' ? 0 : 1); });
    vue.addEventListener('pointerup', () => { trait = false; });
    const cadre = el('div', { class: 'cadre-toile damier' }, vue);
    const corps = el('div', { class: 'detourage' });
    const rendre = () => {
      corps.innerHTML = '';
      const outil = (k, lib, aide) => el('button', { class: 'btn' + (R.outil === k ? ' plein' : ''), title: aide, onclick: () => { R.outil = k; rendre(); } }, lib);
      const curseur = (lib, cle, min, max, pas, suf) => { const aff = el('b', {}, ' ' + R[cle] + suf), i = el('input', { type: 'range', min, max, step: pas, value: R[cle] }); i.addEventListener('input', () => { R[cle] = parseFloat(i.value); aff.textContent = ' ' + R[cle] + suf; }); return el('label', { class: 'champ curseur' }, el('span', {}, lib, aff), i); };
      cadre.className = 'cadre-toile ' + R.fond; vue.style.cursor = R.outil === 'baguette' ? 'crosshair' : 'cell';
      corps.append(cadre, el('div', { class: 'outils' },
        el('button', { class: 'btn plein large', onclick: auto }, '✨ Retirer le fond depuis les coins'),
        el('div', { class: 'ligne-boutons' }, outil('baguette', 'Baguette', 'Clic : efface la zone de couleur voisine'), outil('gomme', 'Gomme', 'Efface au pinceau'), outil('restaurer', 'Restaurer', 'Rétablit l’image au pinceau')),
        curseur('Tolérance des couleurs', 'tol', 4, 140, 1, ''),
        R.outil === 'baguette' ? null : curseur('Taille du pinceau', 'rayon', 2, Math.round(Math.max(W, H) / 8), 1, ' px'),
        curseur('Rogner le liseré', 'liseré', 0, 5, 1, ' px'), curseur('Adoucir le bord', 'doux', 0, 6, 1, ' px'),
        el('div', { class: 'ligne-boutons' }, ...[['damier', 'Damier'], ['clair', 'Blanc'], ['fonce', 'Bleu']].map(([k, lib]) => el('button', { class: 'btn' + (R.fond === k ? ' plein' : ''), onclick: () => { R.fond = k; rendre(); } }, lib))),
        el('div', { class: 'ligne-boutons' },
          el('button', { class: 'btn', onclick: () => { if (pile.length) { alpha = pile.pop(); peindre(); } } }, '↶ Annuler'),
          el('button', { class: 'btn', onclick: () => { memo(); alpha = depart.slice(); peindre(); } }, 'Tout rétablir')),
        el('button', { class: 'btn plein large', onclick: () => {
          const a = finition(), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const im = new ImageData(new Uint8ClampedArray(px), W, H);
          for (let i = 0; i < N; i++) im.data[i * 4 + 3] = a[i];
          cv.getContext('2d').putImageData(im, 0, 0);
          const b = boiteSujet(im.data, W, H); if (!b) { toast('Tout a été effacé : rétablissez une partie de l’image.'); return; }
          memoriser(); remplacerPhoto(e, imageDepuisCanevas(decouper(cv, b), base.nom.replace(/ \((détouré|rogné)\)$/, '') + ' (détouré)'));
          fen.classList.remove('grand'); fen.close(); toutRendre(); toast('Image détourée et ajoutée à « Mes images importées ».');
        } }, 'Utiliser cette image ✓')));
    };
    peindre(); rendre(); fen.classList.add('grand'); ouvrirFenetre('Détourer l’image', corps);
  }

  /* ================= Réglages communs aux deux modes ================= */
  function champCurseur(lib, val, min, max, pas, cb, suffixe = '') {
    const aff = el('b', {}, ''), i = el('input', { type: 'range', min, max, step: pas, value: val });
    const maj = () => { aff.textContent = ' ' + (Math.round(parseFloat(i.value) * 100) / 100) + suffixe; }; maj();
    let memo = false;
    i.addEventListener('input', () => { if (!memo) { memoriser(); memo = true; } cb(parseFloat(i.value)); maj(); rendrePlan(); });
    i.addEventListener('change', () => { memo = false; toutRendre(); });
    return el('label', { class: 'champ curseur' }, el('span', {}, lib, aff), i);
  }
  function reglagesQr(e) {
    const prets = [['Bleu nuit sur blanc', 'bleu-nuit', 'blanc'], ['Bleu sur blanc', 'bleu', 'blanc'], ['Noir sur blanc', 'noir-texte', 'blanc'], ['Blanc sur bleu nuit', 'blanc', 'bleu-nuit']];
    return [champTexte('Adresse ou texte encodé', e.texte, modif(v => e.texte = v)),
      el('div', { class: 'champ' }, el('span', { class: 'note' }, 'Couleurs prêtes à l’emploi'),
        el('div', { class: 'puces' }, prets.map(([n, c, f]) => el('button', { class: 'puce' + (e.couleur === c && e.fond === f ? ' actif' : ''), onclick: () => { memoriser(); e.couleur = c; e.fond = f; if (!(e.marge > 0)) e.marge = 2; toutRendre(); } },
          el('i', { class: 'duo', style: { background: hex(f), borderColor: hex(c) } }), n)))),
      champCouleur('Couleur du code', e.couleur, modif(v => e.couleur = v)),
      champCouleur('Couleur du fond', e.fond, modif(v => e.fond = v), true),
      champCase('Marge autour du code (conseillée)', (e.marge ?? 2) > 0, modif(v => e.marge = v ? 2 : 0))];
  }
  function reglagesLogo(e) {
    const cles = ['gip-fcip', 'gip-fcip-cfa', 'gip-fcip-dava', 'gip-fcip-cafoc', 'gip-fcip-dabm', 'reseau-greta'].filter(k => A.logos[k]);
    return [champSelect('Logo', Object.assign({ '': 'Celui du dispositif du projet' }, Object.fromEntries(cles.map(k => [k, k === 'reseau-greta' ? 'Réseau GRETA' : k.replace('gip-fcip', 'GIP FCIP').replace('-cfa', ' · CFA').replace('-dava', ' · DAVA').replace('-cafoc', ' · CAFOC').replace('-dabm', ' · DABM')]))), e.cle || '', modif(v => { if (v) e.cle = v; else delete e.cle; })),
      champSelect('Version', { couleur: 'Couleur (à privilégier)', blanc: 'Blanche (tolérée à la marge)' }, e.variante || 'couleur', modif(v => e.variante = v))];
  }
  const MASQUES = Object.fromEntries(Object.entries(FORMES_ROGNAGE).map(([k, v]) => [k, v.nom]));
  function aligner(e, mode) {
    const f = fmt(), m = REGLES.margeSecurite, b = boite(e), l = b.x2 - b.x, h = b.y2 - b.y;
    let x0 = m, x1 = f.l - m;
    if (f.pli) { if ((b.x + b.x2) / 2 < f.pli) x1 = f.pli - m; else x0 = f.pli + m; }
    memoriser();
    if (mode === 'g') e.x = x0; if (mode === 'c') e.x = Math.round(((x0 + x1) / 2 - l / 2) * 10) / 10; if (mode === 'd') e.x = Math.round((x1 - l) * 10) / 10;
    if (mode === 'h') e.y = m; if (mode === 'm') e.y = Math.round((f.h / 2 - h / 2) * 10) / 10; if (mode === 'b') e.y = Math.round((f.h - m - h) * 10) / 10;
    toutRendre();
  }
  const barreAlignement = (e) => el('div', { class: 'champ' }, el('span', { class: 'note' }, 'Aligner sur la zone de sécurité'),
    el('div', { class: 'barre-outils' }, [['g', '⇤', 'À gauche'], ['c', '↔', 'Centrer horizontalement'], ['d', '⇥', 'À droite'], ['h', '⤒', 'En haut'], ['m', '↕', 'Centrer verticalement'], ['b', '⤓', 'En bas']].map(([k, s, t]) => el('button', { class: 'btn', title: t, onclick: () => aligner(e, k) }, s))));

  /* ================= Inspecteur du mode simple ================= */
  function inspecteurSimple(z, t) {
    const e = t.e;
    const titres = { vecteur: 'Forme vectorielle', texte: 'Texte', forme: 'Forme', image: 'Photo', icone: 'Pictogramme', logo: e.role === 'blocmarque' ? 'Bloc-marque de l’État' : (e.role === 'logo' ? 'Logo GIP / dispositif' : 'Logo partenaire'), qr: 'QR code' };
    ajouterA(z, el('h2', {}, titres[e.type]));
    if (e.type === 'logo' && e.role === 'blocmarque') {
      ajouterA(z);
      return;
    }
    if (e.type === 'texte') {
      const pas = (k) => () => { memoriser(); e.taille = Math.max(4, Math.round(e.taille * k * 2) / 2); e.auto = false; toutRendre(); };
      ajouterA(z,
        el('button', { class: 'btn plein large', onclick: () => { const n = document.querySelector(`#plan .el[data-id="${e.id}"]`); if (n) commencerEdition(e, n); } }, '✎ Écrire le texte'),
        el('div', { class: 'champ' }, el('span', { class: 'note' }, `Taille : ${e.taille} pt`), el('div', { class: 'barre-outils' },
          el('button', { class: 'btn', title: 'Plus petit', onclick: pas(1 / 1.08) }, 'A−'), el('button', { class: 'btn', title: 'Plus grand', onclick: pas(1.08) }, 'A+'),
          ...[['left', 'Gauche'], ['center', 'Centré'], ['right', 'Droite']].map(([k, n]) => el('button', { class: 'btn' + (e.align === k ? ' actif' : ''), onclick: () => { memoriser(); e.align = k; toutRendre(); } }, n)))),
        champSelect('Épaisseur', { 300: 'Fin', 400: 'Normal', 500: 'Moyen', 700: 'Gras', 800: 'Très gras' }, String(e.graisse === 100 ? 300 : e.graisse), modif(v => e.graisse = +v)),
        champCouleur('Couleur du texte', e.couleur, modif(v => { e.couleur = v; delete e.degrade; })),
        el('div', { class: 'champ cadre-degrade' }, el('span', { class: 'note' }, 'Mettre un mot en valeur : sélectionnez-le sur le visuel, puis'),
          el('button', { class: 'btn', onmousedown: (ev) => ev.preventDefault(), onclick: mettreEnAccent }, 'Mettre en valeur'),
          e.accentStyle === 'surligne' ? null : champCouleur('Couleur de mise en valeur', e.accent, modif(v => e.accent = v))),
        champCouleur('Fond du texte (cartouche)', e.fond, modif(v => { e.fond = v; if (v && !e.marge) { e.marge = 2; e.arrondi = e.arrondi || 3; } }), true));
    }
    if (e.type === 'image') {
      ajouterA(z, el('button', { class: 'btn plein large', onclick: () => choisirPhoto(e) }, 'Changer la photo…'),
        champCurseur('Zoom', e.zoom || 1, 0.5, 3, 0.02, v => e.zoom = v, ' ×'),
        champCurseur('Déplacer ↔', e.dx || 0, -Math.round(e.l), Math.round(e.l), 0.5, v => e.dx = v, ' mm'),
        champCurseur('Déplacer ↕', e.dy || 0, -Math.round(e.h), Math.round(e.h), 0.5, v => e.dy = v, ' mm'),
        champSelect('Remplissage', { contenir: 'Photo entière (détourée)', remplir: 'Remplir le cadre' }, e.ajustement || 'contenir', modif(v => e.ajustement = v)),
        ...reglagesRognage(e, true));
    }
    if (e.type === 'forme') {
      ajouterA(z, champCouleur('Couleur', e.fond, modif(v => { e.fond = v; delete e.degrade; })),
        VAGUES[e.forme] ? champCurseur('Amplitude de la vague', amplitudeVague(e), 1, Math.max(2, Math.round(e.h)), 0.5, v => e.amplitude = v, ' mm') : null,
        e.forme === 'rect' ? champCurseur('Arrondi des coins', e.arrondi || 0, 0, Math.round(Math.min(e.l, e.h) / 2), 0.5, v => e.arrondi = v, ' mm') : null);
    }
    if (e.type === 'vecteur') {
      ajouterA(z, el('button', { class: 'btn plein large', onclick: () => choisirForme(e) }, 'Changer de forme…'),
        el('div', { class: 'ligne' }, champCase('Miroir ↔', e.miroirH, modif(v => e.miroirH = v)), champCase('Miroir ↕', e.miroirV, modif(v => e.miroirV = v))));
    }
    if (e.type === 'icone') ajouterA(z, el('button', { class: 'btn plein large', onclick: () => choisirIcone(e) }, 'Changer de pictogramme…'), champCouleur('Couleur', e.couleur, modif(v => e.couleur = v)));
    if (e.type === 'qr') ajouterA(z, ...reglagesQr(e));
    if (e.type === 'logo' && e.role === 'logo') ajouterA(z, ...reglagesLogo(e));
    if (e.type === 'logo' && e.role === 'partenaire') ajouterA(z, ...reglagesPartenaire(e));
    if (e.type !== 'logo') ajouterA(z, champCurseur('Opacité', Math.round((e.opacite ?? 1) * 100), 0, 100, 5, v => e.opacite = v / 100, ' %'));
    if (e.verrou) ajouterA(z, el('p', { class: 'note' }, 'Élément verrouillé.'), el('button', { class: 'btn', onclick: () => { memoriser(); e.verrou = false; toutRendre(); } }, 'Déverrouiller'));
    else ajouterA(z, el('div', { class: 'outils', style: { marginTop: '8px' } },
      el('button', { class: 'btn', onclick: () => ordre(t, 1) }, 'Premier plan'),
      el('button', { class: 'btn', onclick: () => ordre(t, -1) }, 'Arrière-plan'),
      el('button', { class: 'btn', onclick: () => dupliquer(t) }, 'Dupliquer'),
      el('button', { class: 'btn danger', onclick: () => supprimer(t) }, 'Supprimer')));
    ajouterA(z);
  }
  function changerMode(m) {
    etat.mode = m; try { localStorage.setItem('atelier-gip-mode', m); } catch (e) { /* stockage indisponible */ }
    toutRendre();
  }

  /* ================= Création pas à pas ================= */
  function miniature(doc, ip, largeur) {
    return avecDoc(doc, () => {
      const f = fmt(), b = doc.fondsPerdus, page = rendrePage(doc.pages[ip], {}), k = largeur / (f.l * PX);
      Object.assign(page.style, { transform: `scale(${k})`, position: 'absolute', left: (-b * PX * k) + 'px', top: (-b * PX * k) + 'px' });
      return el('div', { class: 'miniature', style: { width: largeur + 'px', height: Math.round(f.h * PX * k) + 'px' } }, page);
    });
  }
  const EXEMPLES = {
    gip: { titre: 'Formations, apprentissage, VAE', sousTitre: 'Des solutions pour chacun', texte: 'Le GIP FCIP de l’académie de Reims vous accompagne dans votre projet de formation, d’apprentissage ou de VAE.' },
    cfa: { titre: 'L’apprentissage, le guide', sousTitre: 'Apprentis, entreprises, lycées', texte: 'Le CFA de l’académie de Reims forme en alternance du CAP au BTS, dans les lycées de Champagne-Ardenne.',
      chiffres: '+400 | apprentis en 2024\n93 % | de satisfaction en 2024\n86,7 % | de réussite en 2024' },   // chiffres repris du dépliant CFA
    dava: { titre: 'Validez votre expérience', sousTitre: 'La VAE avec le DAVA', texte: 'Le DAVA vous accompagne pour transformer votre expérience en diplôme, du CAP au BTS.' },
    cafoc: { titre: 'Formez vos équipes', sousTitre: 'Ingénierie et formation de formateurs', texte: 'Le CAFOC accompagne les organismes et les entreprises : conseil, ingénierie de formation, professionnalisation des acteurs.' },
    dabm: { titre: 'Faites le point sur votre parcours', sousTitre: 'Bilans et mobilités professionnelles', texte: 'Le DABM vous accompagne dans votre bilan de compétences et votre projet d’évolution professionnelle.' },
    pei: { titre: 'Partez vous former en Europe', sousTitre: 'Mobilités et projets européens', texte: 'Le pôle Europe et international accompagne les mobilités des apprenants et des personnels.' }
  };
  /* Cas d'usage : un point de départ pour le contenu. Les champs déjà saisis ne sont jamais écrasés ;
     les textes d'exemple sont à remplacer (les chiffres « 00 » signalent une valeur à fournir). */
  const USAGES = [
    { id: 'dispositif', picto: '📣', nom: 'Présenter un dispositif', detail: 'Une offre, un service et ses atouts', f: (ex) => ({ titre: ex.titre, sousTitre: ex.sousTitre, texte: ex.texte, chiffres: ex.chiffres || '' }) },
    { id: 'formation', picto: '🎓', nom: 'Promouvoir une formation', detail: 'Une session, ses dates, son public. Pour le détail, choisissez le support « Fiche produit ».', f: () => ({ titre: 'Intitulé de la formation', sousTitre: 'Prochaine session : avril 2026', texte: 'À qui s’adresse la formation, ce qu’elle apporte, comment s’inscrire.', public: 'Salariés · Demandeurs d’emploi', date: 'Du 12 mars au 9 avril 2026', lieu: 'Reims, ou à distance' }) },
    { id: 'reunion', picto: '🗓️', nom: 'Réunion d’information', detail: 'Date, lieu, déroulé de la réunion', f: () => ({ titre: 'Réunion d’information', sousTitre: 'Découvrez nos parcours de formation', texte: 'Une heure pour comprendre les parcours, les financements et les démarches. Entrée libre.', date: 'Mercredi 18 mars 2026 · 14 h', lieu: 'Salle, établissement, ville', programme: '14 h | Accueil\n14 h 15 | Présentation des parcours\n15 h | Questions et inscriptions' }) },
    { id: 'portes', picto: '🚪', nom: 'Portes ouvertes ou salon', detail: 'Un événement grand public', f: () => ({ titre: 'Journée portes ouvertes', sousTitre: 'Rencontrez nos équipes et nos apprentis', accroche: 'On vous attend !', texte: 'Visitez les ateliers, échangez avec les formateurs et les apprentis, renseignez-vous sur l’alternance.', date: 'Samedi 14 mars 2026 · 9 h – 13 h', lieu: 'Établissement, ville' }) },
    { id: 'invitation', picto: '✉️', nom: 'Invitation officielle', detail: 'Signature, inauguration, remise de diplômes', f: () => ({ titre: 'Remise des diplômes', sousTitre: 'Vous êtes cordialement invités', texte: 'Le GIP FCIP de l’académie de Reims a le plaisir de vous convier à la cérémonie de remise des diplômes.', date: 'Jeudi 2 juillet 2026 · 17 h 30', lieu: 'Salle, établissement, ville', programme: '17 h 30 | Accueil\n18 h | Discours et remise des diplômes\n19 h | Verre de l’amitié' }) },
    { id: 'recrutement', picto: '🤝', nom: 'Recruter', detail: 'Formateurs, apprentis, entreprises', f: () => ({ titre: 'Devenez formateur', sousTitre: 'Rejoignez le réseau des GRETA', texte: 'Vous avez une expertise ? Transmettez-la à des adultes en formation, à temps plein ou en vacations.', etapes: 'Je postule | J’envoie mon CV et ma lettre de motivation\nJe rencontre l’équipe | Un entretien pour faire connaissance\nJe démarre | Avec un accompagnement à la prise de poste' }) },
    { id: 'parcours', picto: '🪜', nom: 'Expliquer un parcours', detail: 'Les étapes d’une démarche', f: () => ({ titre: 'La VAE en quatre étapes', sousTitre: 'Votre expérience vaut un diplôme', texte: 'Je m’informe\nJe constitue mon dossier\nJe suis accompagné\nJe passe devant le jury', etapes: 'Je m’informe | Une réunion d’information et un premier entretien\nJe constitue mon dossier | Je décris mes activités et mes compétences\nJe suis accompagné | Un conseiller m’aide à préparer le jury\nJe passe devant le jury | J’obtiens tout ou partie du diplôme' }) },
    { id: 'chiffres', picto: '📊', nom: 'Chiffres clés, bilan', detail: 'Résultats d’une année ou d’une action', f: (ex) => ({ titre: 'L’année en chiffres', sousTitre: 'Bilan 2025', texte: 'Précisez la période et la source des chiffres.', chiffres: ex.chiffres || '00 | personnes accompagnées\n00 % | de satisfaction\n00 % | de réussite' }) },
    { id: 'temoignage', picto: '💬', nom: 'Témoignage', detail: 'La parole d’un apprenant ou d’un partenaire', f: () => ({ titre: 'Ils en parlent', sousTitre: 'Paroles d’apprenants', citation: 'Grâce à cette formation, j’ai trouvé ma voie et un emploi qui me plaît.', auteur: 'Prénom Nom, formation suivie' }) },
    { id: 'question', picto: '❓', nom: 'Question, vrai ou faux', detail: 'Lever une idée reçue', f: () => ({ titre: 'L’apprentissage, seulement pour les jeunes ?', sousTitre: 'Faux : il est ouvert jusqu’à 29 ans révolus, et sans limite d’âge dans certains cas.', texte: '' }) },
    { id: 'info', picto: '📌', nom: 'Information courte, vœux', detail: 'Nouveauté, fermeture, vœux', f: () => ({ titre: 'Meilleurs vœux', sousTitre: 'pour 2027', accroche: 'Belle année à tous', texte: 'Toute l’équipe vous souhaite une excellente année.' }) },
    { id: 'libre', picto: '✏️', nom: 'Autre chose', detail: 'Je pars d’un contenu neutre', f: (ex) => ({ titre: ex.titre, sousTitre: ex.sousTitre, texte: ex.texte }) }
  ];
  const CLES_USAGE = ['titre', 'sousTitre', 'accroche', 'texte', 'date', 'lieu', 'public', 'chiffres', 'programme', 'citation', 'auteur', 'etapes'];
  /* Textes propres à une page de livret, selon son modèle : [clé, libellé, plusieurs lignes, exemple] */
  const CHAMPS_PAGE_LIVRET = {
    edito: [['texte', 'Texte de l’édito', true, 'Le mot du directeur ou de la directrice, en quelques paragraphes.'], ['signature', 'Signature : prénom, nom, puis fonction', true, 'Prénom Nom\nFonction']],
    texte: [['rubrique', 'Titre de la page', false, 'Qui sommes-nous ?'], ['chapo', 'Chapô : deux lignes qui résument la page', true, ''], ['texte', 'Texte', true, 'Une idée par paragraphe.'], ['points', 'Encadré : un point par ligne', true, 'Un point à retenir']],
    'texte-photo': [['rubrique', 'Titre de la page', false, 'Nos missions'], ['texte', 'Texte', true, '']],
    chiffres: [['rubrique', 'Titre de la page', false, 'Chiffres clés'], ['texte', 'Commentaire des chiffres', true, 'Période, source, évolution']],
    programme: [['rubrique', 'Titre de la page', false, 'Programme']],
    photos: [['rubrique', 'Titre de la page', false, 'En images'], ['texte', 'Légende', true, 'Lieu, action, personnes photographiées']],
    temoignage: [],
    points: [['rubrique', 'Titre de la page', false, 'Nos atouts'], ['points', 'Points clés : un par ligne', true, 'Un atout, en une ligne'], ['message', 'Message à retenir', false, 'Un message à retenir']],
    ouverture: [['titre', 'Titre de la partie', false, 'Partie 1 · Nos formations'], ['texte', 'Introduction', true, 'Une phrase qui annonce la partie.']],
    etapes: [['rubrique', 'Titre de la page', false, 'Les étapes'], ['etapes', 'Étapes : une par ligne, « étape | précision »', true, 'Je prends contact | Un conseiller répond à mes questions']],
    faq: [['rubrique', 'Titre de la page', false, 'Questions-réponses'], ['faq', 'Questions : une par ligne, « question | réponse »', true, 'Qui peut en bénéficier ? | Précisez le public concerné.']],
    infos: [['rubrique', 'Titre de la page', false, 'Infos pratiques'], ['texte', 'Horaires, accès, inscription, financement', true, '']]
  };
  const NOTE_PAGE_LIVRET = { chiffres: 'Les chiffres viennent de la rubrique « Chiffres clés » plus bas.', programme: 'Le déroulé vient de la rubrique « Programme » plus bas.', temoignage: 'La citation vient de la rubrique « Témoignage » plus bas.', 'texte-photo': 'La photo se choisit à l’étape suivante ou sur la page.', photos: 'Les photos se changent ensuite sur la page (double-clic).' };
  const TYPES_LONGS = ['livret', 'catalogue', 'fiche', 'depliant'];
  /* Messages de vœux par dispositif : celui du GIP reprend les cartes 2025 et 2026 */
  const VOEUX_MESSAGES = {
    gip: 'Le *GIP FCIP* et la *DRAFPIC* de Reims vous souhaitent *leurs meilleurs vœux* à l’occasion de cette nouvelle année.',
    cfa: 'Le *CFA académique* de Reims vous souhaite *ses meilleurs vœux* à l’occasion de cette nouvelle année.',
    dava: 'Le *DAVA* de l’académie de Reims vous souhaite *ses meilleurs vœux* à l’occasion de cette nouvelle année.',
    cafoc: 'Le *CAFOC* de l’académie de Reims vous souhaite *ses meilleurs vœux* à l’occasion de cette nouvelle année.',
    dabm: 'Le *DABM* du GIP FCIP vous souhaite *ses meilleurs vœux* à l’occasion de cette nouvelle année.',
    pei: 'Le *pôle Europe et international* du GIP FCIP vous souhaite *ses meilleurs vœux* à l’occasion de cette nouvelle année.'
  };
  function assistant(depart) {
    terminerEdition();
    const d = etat.doc, ex0 = EXEMPLES[d ? d.dispositif : 'gip'] || EXEMPLES.gip, an = new Date().getFullYear();
    const w = { mode: depart === 'unique' ? 'unique' : null, etape: 0, format: 'affiche-A3', usage: 'dispositif', dispositif: d ? d.dispositif : 'gip', blocMarque: BLOC_RF,
      titre: ex0.titre, sousTitre: ex0.sousTitre, accroche: 'Des solutions pour votre avenir', texte: ex0.texte, date: '', public: 'Apprentis · Entreprises · Lycées',
      lieu: '', chiffres: ex0.chiffres || '', programme: '', citation: '', auteur: '', etapes: '', publics: '', secteurs: '', edito: '', inscription: '', financement: '', accessibilite: '',
      livretPages: 8, livretPlan: null, livretContenus: [], F: {}, fichePages: null, formations: [{}, {}], annee: '', voeuxVerso: false,
      contact: null, site: null, qr: null, photo: null, partenaires: [], partenairesMention: '', partenairesAlign: 'charte', partenairesPage: null, images: (d && d.images ? d.images.slice() : []), graine: Date.now() % 100000, docs: null, choix: 0, touche: {} };
    const NOMS = { support: 'Support', objet: 'Objet', identite: 'Identité', contenu: 'Contenu', image: 'Image', propositions: 'Propositions' };
    const fw = () => G.FORMATS[w.format], typ = () => fw().type;
    const etapes = () => ['support', ...(['fiche', 'catalogue', 'voeux'].includes(typ()) ? [] : ['objet']), 'identite', 'contenu', 'image', 'propositions'];
    const etapeId = () => etapes()[Math.min(w.etape, etapes().length - 1)];
    const corps = el('div', { class: 'assistant' });
    const disp = () => G.DISPOSITIFS[w.dispositif] || G.DISPOSITIFS.gip;
    const html = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [k, versHtml(v)]));
    const fichePages = () => w.fichePages || pagesConseillees(w.F);
    const planL = () => GEN.planLivret({ livretPages: w.livretPages, livretPlan: w.livretPlan });
    const params = () => {
      const p = { dispositif: w.dispositif, blocMarque: w.blocMarque, livretPages: w.livretPages,
        contact: w.contact ?? disp().contact, site: w.site ?? disp().site, qr: w.qr ?? disp().qr,
        partenaires: w.partenaires, partenairesMention: w.partenairesMention, partenairesAlign: w.partenairesAlign, partenairesPage: w.partenairesPage,
        photo: w.photo || { photo: GEN.photoParDefaut(w.dispositif, w.graine), detouree: true } };
      for (const k of ['titre', 'sousTitre', 'accroche', 'texte', 'date', 'public', 'lieu', 'chiffres', 'programme', 'citation', 'auteur', 'etapes', 'publics', 'secteurs', 'edito', 'inscription', 'financement', 'accessibilite', 'annee']) p[k] = versHtml(w[k] || '');
      if (typ() === 'voeux') { p.voeuxVerso = !!w.voeuxVerso; for (const k of ['date', 'lieu', 'public', 'chiffres', 'programme', 'etapes']) p[k] = ''; }
      if (typ() === 'livret') {
        p.livretPlan = planL(); p.livretContenus = planL().map((t, i) => html(w.livretContenus[i]));
        for (const C of p.livretContenus) if (C.signature) { const [a, ...r] = C.signature.split('<br>'); C.signature = a + (r.length ? '<br><span data-g="400">' + r.join('<br>') + '</span>' : ''); }   // fonction en graisse normale, comme l'exemple
      }
      if (typ() === 'fiche') { for (const k of ['titre', 'sousTitre', 'texte', 'date', 'public', 'lieu']) p[k] = ''; for (const k of ['chiffres', 'citation', 'auteur']) p[k] = ''; Object.assign(p, w.F); p.fichePages = fichePages(); p.ficheRV = p.fichePages > 1; }
      if (typ() === 'catalogue') p.formations = w.formations.map(F => Object.assign({}, F));
      return p;
    };
    /* Champ de saisie : libellé relié (for / id), aide et compteur annoncés aux lecteurs d'écran */
    const champLibre = (obj, cle, lib, aide, multi, max, o = {}) => {
      const idc = 'as-' + cle.replace(/\W/g, '') + '-' + Math.random().toString(36).slice(2, 7);
      const i = el(multi ? 'textarea' : 'input', Object.assign({ id: idc }, multi ? { rows: o.lignes || 3 } : { type: 'text' }, o.exemple ? { placeholder: o.exemple } : {}, aide ? { 'aria-describedby': idc + '-aide' } : {}));
      i.value = obj[cle] ?? '';
      const cpt = max ? el('small', { class: 'compteur', 'aria-live': 'polite' }, '') : null;
      const maj = () => { if (!cpt) return; const n = i.value.length; cpt.textContent = `${n} / ${max} caractères conseillés`; cpt.classList.toggle('trop', n > max); }; maj();
      i.addEventListener('input', () => { obj[cle] = i.value; if (obj === w) w.touche[cle] = true; w.docs = null; maj(); if (o.apres) o.apres(i.value); });
      return el('div', { class: 'champ' }, el('label', { for: idc }, lib), i, aide ? el('small', { class: 'note', id: idc + '-aide' }, aide) : null, cpt);
    };
    const champ = (cle, lib, aide, multi, max, o) => champLibre(w, cle, lib, aide, multi, max, o);
    const groupe = (titre, ...enfants) => el('section', { class: 'groupe-contenu' }, el('h4', {}, titre), ...enfants.flat().filter(Boolean));
    const plus = (titre, ouvert, ...enfants) => el('details', { class: 'plus-contenus', open: ouvert || null }, el('summary', {}, titre), ...enfants.flat().filter(Boolean));
    const rempli = (...cles) => cles.some(k => String(w[k] || '').trim());
    const cartes = (options, courant, cb, classe = '') => el('div', { class: 'cartes ' + classe, role: 'group' }, options.map(o => el('button', { type: 'button', class: 'carte' + (o.id === courant ? ' actif' : ''), 'aria-pressed': String(o.id === courant), onclick: () => { cb(o.id); rendre(); } }, o.visuel || null, el('b', {}, o.nom), o.detail ? el('small', {}, o.detail) : null)));
    const genererDocs = () => {
      const p = params(), vs = GEN.proposer(typ() === 'fiche' ? 9 : 6, w.graine, [], { hors: horsCharte(), format: w.format, contenu: contenuDe(p), prefere: typ() === 'fiche' ? (GEN.FICHE.TYPES[p.ficheType] || GEN.FICHE.TYPES.formation).layouts : null });
      w.docs = vs.map(v => docGenere(w.format, JSON.parse(JSON.stringify(p)), v, w.images)); w.choix = Math.min(w.choix, w.docs.length - 1);
    };
    /* Carte de vœux : textes de départ tirés des cartes 2024 à 2026 (les champs déjà saisis sont gardés) */
    const appliquerVoeux = () => {
      const an2 = String(new Date().getFullYear() + (new Date().getMonth() >= 8 ? 1 : 0));
      const v = { titre: 'Meilleurs vœux', annee: an2, accroche: '', sousTitre: '', texte: VOEUX_MESSAGES[w.dispositif] || VOEUX_MESSAGES.gip,
        citation: 'La grandeur d’un métier est peut-être, avant tout, d’unir des hommes : il n’est qu’un luxe véritable, et c’est celui des relations humaines.', auteur: 'Antoine de Saint-Exupéry' };
      w.docs = null;
      for (const k of CLES_USAGE.concat('annee')) if (!w.touche[k]) w[k] = v[k] ?? '';
    };
    const appliquerUsage = (id) => {
      const u = USAGES.find(x => x.id === id) || USAGES[0], v = u.f(EXEMPLES[w.dispositif] || EXEMPLES.gip);
      w.usage = u.id; w.docs = null;
      for (const k of CLES_USAGE) if (!w.touche[k]) w[k] = v[k] ?? (k === 'accroche' ? 'Des solutions pour votre avenir' : k === 'public' ? 'Apprentis · Entreprises · Lycées' : '');
    };
    const coordonnees = () => {
      if (w.contact === null) w.contact = disp().contact; if (w.site === null) w.site = disp().site; if (w.qr === null) w.qr = disp().qr;
      return [champ('contact', 'Coordonnées', 'Reprises du dispositif choisi, modifiables.', true), champ('site', 'Site web', ''), champ('qr', 'Adresse du QR code', 'Le QR code est créé automatiquement. Testez-le avec un téléphone avant impression.')];
    };
    const message = (o = {}) => [
      champ('titre', o.titre || 'Titre', o.aideTitre || (o.sobre ? 'Court et direct : 3 à 6 mots.' : 'Court et direct : 3 à 6 mots. Une question finissant par « ? » ouvre la mise en page « Question ».'), false, o.maxTitre || 40),
      champ('sousTitre', 'Sous-titre', o.sobre ? 'Précise le titre en une ligne.' : 'Précise le titre en une ligne. Commencer par « Vrai » ou « Faux » ouvre la mise en page « Vrai ou faux ».', false, 70),
      o.sansAccroche ? null : champ('accroche', 'Accroche manuscrite (facultatif)', 'Phrase d’ambiance, en écriture manuscrite.', false, 40),
      o.sansTexte ? null : champ('texte', o.texte || 'Texte de présentation', o.aideTexte || (o.sobre ? 'Deux ou trois phrases.' : 'Deux ou trois phrases. Quelques lignes courtes, une idée par ligne, ouvrent la mise en page « Étapes ».'), true, o.maxTexte || 240)];
    const dateLieu = () => [champ('date', 'Date ou échéance (facultatif)', 'Exemple : « jeudi 12 mars 2026 · 14 h ». Ouvre les mises en page « Date » et « Rendez-vous ».', false, 34), champ('lieu', 'Lieu (facultatif)', 'Affiché avec la date et dans les programmes.', false, 50)];
    const chiffres = (n) => champ('chiffres', 'Chiffres clés', `Un par ligne, valeur puis libellé : « 93 % | de satisfaction »${n ? ` (${n} au plus)` : ''}. Indiquez la source et l’année.`, true);
    const programme = () => champ('programme', 'Programme', 'Une étape par ligne, heure puis intitulé : « 9 h 30 | Accueil ».', true);
    const temoignage = () => [champ('citation', 'Témoignage', 'Une ou deux phrases, à la première personne, avec l’accord de la personne.', true, 220), champ('auteur', 'Auteur du témoignage', 'Prénom, nom, fonction ou formation suivie.', false, 60)];
    const etapesC = () => champ('etapes', 'Étapes d’un parcours', 'Une étape par ligne : « Je prends contact | Un conseiller répond à mes questions » (6 au plus).', true);
    /* Contenu demandé selon le support choisi : plus le document a de pages, plus il y a de questions */
    function contenu() {
      const t = typ(), id = w.format;
      if (t === 'fiche') return el('div', {},
        el('p', { class: 'note' }, 'Remplissez ce que vous savez : un champ vide n’est pas imprimé, et les textes d’exemple restent visibles en gris clair jusqu’à ce que vous les remplaciez. Le formulaire suit les rubriques attendues d’une fiche de formation (objectifs, public, prérequis, durée, modalités, tarif, accessibilité, validation).'),
        formulaireFormation(w.F, (k, h) => { w.F[k] = h; w.docs = null; majPages(); }, { sans: ['domaine'], ouverts: [0, 1, 2] }),
        (() => { const c = champSelect('Nombre de pages', PAGES_FICHE, String(fichePages()), (v) => { w.fichePages = +v; w.docs = null; majPages(); }); c.classList.add('choix-pages-fiche'); return c; })(),
        el('p', { class: 'note', id: 'note-pages-fiche' }, ''),
        plus('Coordonnées', false, coordonnees()));
      if (t === 'catalogue') {
        if (!w.touche.titre) w.titre = 'Catalogue des formations ' + an; if (!w.touche.sousTitre) w.sousTitre = 'Formation continue des adultes'; if (!w.touche.texte) w.texte = 'Retrouvez toutes nos formations pour développer vos compétences et celles de vos équipes.';
        const liste = el('div', { class: 'liste-formations' });
        const rendreListe = () => { liste.innerHTML = ''; w.formations.forEach((F, i) => liste.append(el('details', { class: 'theme-formation formation-catalogue', open: (i === w.formations.length - 1 && !texteBrut(F.titre || '').trim()) || null },
          el('summary', {}, `Formation ${i + 1} · ${texteBrut(F.titre || '').trim() || 'sans titre'}`),
          formulaireFormation(F, (k, h) => { F[k] = h; w.docs = null; if (k === 'titre') { const s = liste.children[i] && liste.children[i].querySelector('summary'); if (s) s.textContent = `Formation ${i + 1} · ${texteBrut(h).trim() || 'sans titre'}`; } }, { ouverts: [0] }),
          el('div', { class: 'ligne-boutons' }, el('button', { type: 'button', class: 'btn', onclick: () => { w.formations.splice(i + 1, 0, JSON.parse(JSON.stringify(F))); w.docs = null; rendreListe(); } }, '⧉ Dupliquer'),
            el('button', { type: 'button', class: 'btn danger', disabled: w.formations.length < 2, onclick: () => { w.formations.splice(i, 1); w.docs = null; rendreListe(); } }, '✕ Retirer'))))); };
        rendreListe();
        return el('div', {},
          groupe('Couverture', message({ titre: 'Titre du catalogue', sansAccroche: true, maxTexte: 160, texte: 'Texte de couverture', sobre: true }), champ('public', 'Publics visés', 'Affichés en pastille sur la couverture.', false, 45)),
          groupe('Sommaire', champ('edito', 'Mot d’introduction (facultatif)', 'Affiché au-dessus du sommaire : à qui s’adresse le catalogue, comment le lire.', true, 400)),
          groupe('Formations', el('p', { class: 'note' }, 'Une page par formation, dans l’ordre de la liste. Le « Domaine » regroupe les formations dans le sommaire. Vous pourrez en ajouter, en déplacer et en modifier ensuite dans le panneau de gauche.'), liste,
            el('button', { type: 'button', class: 'btn plein', onclick: () => { w.formations.push({ domaine: (w.formations[w.formations.length - 1] || {}).domaine || '' }); w.docs = null; rendreListe(); } }, '＋ Ajouter une formation')),
          groupe('Infos pratiques (avant-dernière page)', champ('inscription', 'Comment s’inscrire ?', '', true, 300), champ('financement', 'Financement', 'CPF, plan de développement des compétences, Transitions Pro…', true, 300), champ('accessibilite', 'Accessibilité et handicap', 'Le contact du référent handicap, les adaptations possibles.', true, 200)),
          groupe('Coordonnées (dos et infos pratiques)', coordonnees()));
      }
      if (t === 'livret') {
        const plan = planL(), avec = (m) => plan.includes(m);
        return el('div', {},
          groupe('Couverture', message({ sansTexte: true, sobre: true }), champ('public', 'Publics visés', 'Affichés en pastille sur la couverture.', false, 45)),
          groupe('Pages intérieures',
            champSelect('Nombre de pages du livret', choixPagesLivret(), String(w.livretPages), (v) => { w.livretPages = +v; w.livretPlan = null; w.docs = null; rendre(); }),
            el('p', { class: 'note' }, `Page 1 : couverture ; page ${w.livretPages} : dos avec les coordonnées. Pour chaque page intérieure, choisissez son modèle et écrivez ses textes. Une page laissée vide garde ses textes d’exemple, à remplacer ensuite sur la page.`),
            plan.map((m, i) => {
              const C = w.livretContenus[i] = w.livretContenus[i] || {}, defs = CHAMPS_PAGE_LIVRET[m] || [];
              const titre = (txt) => `Page ${i + 2} · ${GEN.PAGES_LIVRET[m]}${txt ? ' · ' + txt : ''}`;
              const resume = el('summary', {}, titre(C.rubrique || C.titre || ''));
              return el('details', { class: 'page-livret', open: i === 0 || null }, resume,
                champSelect('Modèle de la page', GEN.PAGES_LIVRET, m, (v) => { const pl = planL(); pl[i] = v; w.livretPlan = pl; w.docs = null; rendre(); }),
                defs.map(([k, lib, multi, ex]) => champLibre(C, k, lib, '', multi, 0, { exemple: ex, lignes: k === 'texte' ? 5 : 3, apres: () => { if (k === 'rubrique' || k === 'titre') resume.textContent = titre(C.rubrique || C.titre || ''); } })),
                m === 'edito' && !String(C.texte || '').trim() ? el('small', { class: 'note' }, 'Sans texte propre, l’édito reprend le texte de présentation ci-dessous.') : null,
                NOTE_PAGE_LIVRET[m] ? el('small', { class: 'note' }, NOTE_PAGE_LIVRET[m]) : null);
            })),
          groupe('Contenus partagés', champ('texte', 'Texte de présentation', 'Repris par l’édito s’il n’a pas son propre texte.', true, 400),
            avec('chiffres') ? chiffres(4) : null, avec('programme') ? [programme(), ...dateLieu()] : null, avec('temoignage') ? temoignage() : null),
          groupe('Dos du livret', coordonnees()));
      }
      if (t === 'depliant') return el('div', {},
        groupe('Couverture (volet de droite)', message({ sansTexte: true, sobre: true }), champ('public', 'Publics visés', 'Affichés en pastille sur la couverture.', false, 45)),
        groupe('Intérieur', champ('texte', 'Texte de présentation', 'Deux ou trois phrases.', true, 300), chiffres(3),
          champ('publics', 'Pour qui ? Un public par ligne', 'Le public, une barre « | », puis une phrase : « Entreprises | Recrutez et formez en alternance » (3 au plus).', true),
          champ('secteurs', 'Domaines ou secteurs', 'Séparés par des points médians : « Bâtiment · Industrie · Tertiaire ».', false, 160)),
        groupe('Dos (volet de gauche)', coordonnees()));
      if (t === 'rv') return el('div', { class: 'deux-colonnes' },
        el('div', {}, groupe('Recto', message(), dateLieu())),
        el('div', {}, groupe('Verso', el('p', { class: 'note' }, 'Remplissez ce qui sert votre message : chaque contenu ouvre des mises en page de verso.'), etapesC(), chiffres(3), programme(), temoignage()), groupe('Coordonnées', coordonnees())));
      if (t === 'voeux') return el('div', { class: 'deux-colonnes' },
        el('div', {}, groupe('Vos vœux',
          el('p', { class: 'note' }, 'Format de vos cartes 2024 à 2026 : 210 × 100 mm, en-tête blanc avec le bloc-marque et le logo, bande visuelle dessous. Un champ vide n’est pas imprimé. *Mots en gras* entre astérisques.'),
          champ('titre', 'Formule', 'Meilleurs vœux, Bonne année, Belle année… Courte : elle s’affiche en grand.', false, 30),
          champ('annee', 'Année', 'Affichée en grand, en or ou en couleur selon la mise en page.', false, 6),
          champ('texte', 'Message de vœux', 'Qui souhaite, à qui. Deux phrases au plus.', true, 200),
          champ('sousTitre', 'Signature ou phrase de fin (facultatif)', 'Exemple : « Avec le GIP FCIP et le CFA académique, à vous de tracer l’avenir. »', false, 90),
          champ('accroche', 'Accroche manuscrite (facultatif)', 'Phrase d’ambiance en écriture manuscrite, reprise par certaines mises en page.', false, 40))),
        el('div', {}, groupe('Citation (facultatif)', el('p', { class: 'note' }, 'Reprise par les mises en page « Colonne », « Nuit étoilée » et « Sommet ». Vérifiez le texte exact et l’auteur.'),
          champ('citation', 'Citation', 'Sans guillemets : ils sont ajoutés.', true, 200), champ('auteur', 'Auteur', '', false, 50)),
          groupe('Impression', (() => { const c = champCase('Verso pour un mot manuscrit, coordonnées en pied', !!w.voeuxVerso, (on) => { w.voeuxVerso = on; w.docs = null; }); return c; })(),
            plus('Coordonnées (verso et mise en page « Nuit étoilée »)', false, coordonnees()))));
      if (id === 'carton-DL') return el('div', { class: 'deux-colonnes' },
        el('div', {}, groupe('L’invitation', message({ texte: 'Texte de l’invitation', aideTexte: 'Qui invite, à quoi, pourquoi. Deux phrases au plus.', maxTexte: 180 }), dateLieu(), programme())),
        el('div', {}, groupe('Coordonnées et réponse', coordonnees())));
      if (id === 'banniere-mail' || id === 'ecran-16-9') return el('div', { class: 'deux-colonnes' },
        el('div', {}, groupe('Votre message', el('p', { class: 'note' }, id === 'banniere-mail' ? 'Une bannière se lit en une seconde : un titre court, un sous-titre, éventuellement une date. Le texte long va dans le corps du mail.' : 'Un écran se lit de loin et en quelques secondes : peu de mots, en grand.'),
          message({ maxTitre: 32, sansTexte: id === 'banniere-mail' }), dateLieu())),
        el('div', {}, groupe('Coordonnées', coordonnees())));
      return el('div', { class: 'deux-colonnes' },
        el('div', {}, groupe('Votre message', message(), id === 'kakemono' ? champ('public', 'Publics visés', '', false, 45) : null, dateLieu(),
          plus('Chiffres clés, programme, étapes, témoignage (facultatif)', rempli('chiffres', 'programme', 'citation', 'etapes'), chiffres(3), programme(), etapesC(), temoignage()))),
        el('div', {}, groupe('Vos coordonnées', coordonnees())));
    }
    function majPages() {
      const c = corps.querySelector('.choix-pages-fiche select'), note = corps.querySelector('#note-pages-fiche'), n = fichePages();
      if (c) c.value = String(n);
      if (note) note.textContent = n < pagesConseillees(w.F) ? 'Contenu long pour une seule page : le recto verso est conseillé, pour garder toutes les rubriques et un texte lisible.' : n === 4 ? 'Page 1 : l’essentiel ; page 2 : programme ; page 3 : résultats et débouchés ; page 4 : sessions et inscription.' : '';
    }
    function etape() {
      const id = etapeId();
      if (id === 'support') {
        const groupes = {};
        for (const [k, f] of Object.entries(G.FORMATS)) (groupes[f.groupe || 'Imprimés'] = groupes[f.groupe || 'Imprimés'] || []).push({ id: k, nom: f.court || f.nom, detail: f.detail, visuel: pictoFormat(f) });
        return el('div', {}, el('h4', { id: 'q-support' }, 'Quel support voulez-vous créer ?'),
          Object.entries(groupes).flatMap(([g, L]) => [el('h5', { class: 'groupe-formats' }, g), cartes(L, w.format, v => { const avant = w.usage; w.format = v; w.docs = null; if (typ() === 'voeux') { w.usage = 'voeux'; appliquerVoeux(); } else if (!['fiche', 'catalogue'].includes(typ())) appliquerUsage(avant === 'voeux' ? 'dispositif' : w.usage); }, 'formats')]),
          el('p', { class: 'note' }, TYPES_LONGS.includes(typ()) ? 'Ce support compte plusieurs pages ou rubriques : l’étape « Contenu » vous demandera davantage d’informations, page par page.' : 'Les fonds perdus (5 mm) et la zone de sécurité sont gérés automatiquement pour les imprimés. Un visuel créé pourra ensuite être décliné dans un autre format.'));
      }
      if (id === 'objet') return el('div', {}, el('h4', {}, 'À quoi va servir ce support ?'),
        el('p', { class: 'note' }, 'Le choix pré-remplit des textes d’exemple adaptés, à remplacer à l’étape « Contenu ». Ce que vous avez déjà écrit est conservé.'),
        cartes(USAGES.map(u => ({ id: u.id, nom: u.nom, detail: u.detail, visuel: el('span', { class: 'picto-usage', 'aria-hidden': 'true' }, u.picto) })), w.usage, appliquerUsage, 'usages'));
      if (id === 'identite') return el('div', {}, el('h4', {}, 'Pour quel dispositif ?'),
        cartes(Object.entries(G.DISPOSITIFS).map(([k, v]) => ({ id: k, nom: v.nom, visuel: el('img', { class: 'apercu-logo', src: A.logos[v.logo], alt: '' }) })), w.dispositif, v => {
          w.dispositif = v; w.docs = null; if (typ() === 'voeux') appliquerVoeux(); else if (!['fiche', 'catalogue'].includes(typ()) && (w.usage === 'dispositif' || w.usage === 'libre' || w.usage === 'chiffres')) appliquerUsage(w.usage); if (!w.touche.photo) w.photo = null; for (const k of ['contact', 'site', 'qr']) if (!w.touche[k]) w[k] = null; }),
        el('p', { class: 'note' }, 'Le GIP FCIP et ses services signent avec le bloc-marque « République Française » (les blocs « Académie de Reims » et « Région académique » sont réservés au rectorat). Il est placé en haut à gauche, sur fond blanc, avec sa zone de protection. Le logo du dispositif est utilisé en couleur, sur fond blanc, et ne dépasse jamais le bloc-marque en hauteur.'),
        el('h4', {}, 'Des logos partenaires ? (facultatif)'), ...blocPartenaires(w, { format: w.format, avant: () => {}, apres: () => { w.docs = null; rendre(); } }));
      if (id === 'contenu') { const c = contenu(); setTimeout(majPages, 0); return c; }
      if (id === 'image') {
        const courant = w.photo ? w.photo.photo : GEN.photoParDefaut(w.dispositif, w.graine);
        const zone = el('div', { class: 'zone-depot' }, el('b', {}, 'Glissez une image ici'), el('span', {}, 'ou'), el('button', { type: 'button', class: 'btn plein', onclick: () => importerFichier((info) => { const p = ajouterImageProjet(info, w.images); w.photo = { photo: p.id, detouree: p.detouree }; w.touche.photo = true; w.docs = null; rendre(); }) }, 'Choisir un fichier…'),
          el('small', { class: 'note' }, 'Photo détourée (PNG transparent) ou photo pleine (JPEG) : la mise en page s’adapte. Vérifiez les droits (licence, droit à l’image).'));
        zone.addEventListener('dragover', (ev) => { ev.preventDefault(); zone.classList.add('survol'); });
        zone.addEventListener('dragleave', () => zone.classList.remove('survol'));
        zone.addEventListener('drop', async (ev) => { ev.preventDefault(); zone.classList.remove('survol'); const file = [...ev.dataTransfer.files].find(f => /^image\//.test(f.type)); if (!file) return;
          try { const p = ajouterImageProjet(await lireImage(file), w.images); w.photo = { photo: p.id, detouree: p.detouree }; w.touche.photo = true; w.docs = null; rendre(); } catch (err) { toast('Cette image n’a pas pu être lue.'); } });
        return el('div', {}, el('h4', {}, typ() === 'fiche' ? 'Quelle image ? (utilisée par la mise en page « Photo »)' : typ() === 'voeux' ? 'Quelle image ? (utilisée par les mises en page « Photo » et « Souvenirs »)' : 'Quelle image ?'), zone,
          grillePhotos((p, cle) => { w.photo = { photo: cle, detouree: p.detouree !== false }; w.touche.photo = true; w.docs = null; rendre(); }, w.images, courant, (info) => ajouterImageProjet(info, w.images)));
      }
      if (!w.docs) genererDocs();
      const f = fw(), rf = f.l / f.h, larg = rf > 2.2 ? 330 : rf > 1.15 ? 250 : rf > 0.9 ? 190 : rf < 0.5 ? 105 : 150;
      return el('div', {}, el('h4', {}, 'Choisissez une proposition'),
        el('div', { class: 'propositions', role: 'group', 'aria-label': 'Propositions de mise en page' }, w.docs.map((doc, i) => el('button', { type: 'button', class: 'proposition' + (i === w.choix ? ' actif' : ''), 'aria-pressed': String(i === w.choix), 'aria-label': 'Proposition ' + (i + 1) + ' : ' + nomVariante(doc.generation), onclick: () => { w.choix = i; rendre(); } },
          miniature(doc, 0, larg), el('small', {}, nomVariante(doc.generation)), GEN.schemaDe(doc.generation).hc ? el('small', { class: 'etiquette-hc' }, 'hors charte') : null))),
        el('div', { class: 'ligne-centre' }, el('button', { type: 'button', class: 'btn', onclick: () => { w.graine = (w.graine * 7 + 13) % 100000; w.docs = null; w.choix = 0; rendre(); } }, '🎲 Autres propositions'),
          champCase('Inclure des couleurs hors charte', horsCharte(), (on) => { definirHorsCharte(on); w.docs = null; w.choix = 0; rendre(); })),
        el('p', { class: 'note' }, (f.pages > 1 || TYPES_LONGS.includes(typ()) ? 'La miniature montre la première page ; toutes les pages suivent la même mise en page et les mêmes couleurs. ' : '') + (horsCharte() ? 'Bloc-marque sur fond blanc, logo en couleur, marges de sécurité et contrastes lisibles sont tenus dans toutes les propositions. Celles marquées « hors charte » sortent volontairement de la palette du GIP.' : 'Toutes les propositions respectent la charte : bloc-marque sur fond blanc, logo en couleur, marges de sécurité, contrastes lisibles. Vous pourrez encore changer de mise en page, de couleurs et de dégradé ensuite.')));
    }
    /* Premier écran : un support ou un projet (plusieurs supports tirés d'une même fiche) */
    function depart() {
      const bouton = (titre, detail, picto, cb) => el('button', { type: 'button', class: 'choix-depart', onclick: cb }, el('span', { class: 'picto-depart', 'aria-hidden': 'true' }, picto), el('b', {}, titre), el('span', {}, detail));
      return el('div', { class: 'depart-assistant' }, el('h4', { id: 'q-depart' }, 'Que voulez-vous créer ?'),
        el('div', { class: 'choix-departs', role: 'group', 'aria-labelledby': 'q-depart' },
          bouton('Un support unique', 'Une affiche, un flyer, une fiche produit, un catalogue, un livret… Je réponds à quelques questions et je choisis parmi plusieurs propositions.', '📄', () => { w.mode = 'unique'; w.etape = 0; rendre(true); }),
          bouton('Un projet (plusieurs supports)', 'Une action ou un événement décliné sur plusieurs supports (affiche, flyer, bannière de mail…) à partir d’une seule fiche, avec les mêmes couleurs.', '🗂️', () => { fen.close(); assistantProjet(); })),
        el('p', { class: 'note' }, 'Pour repartir d’un de vos supports existants, fermez cette fenêtre et utilisez « Mes supports ».'));
    }
    const verifier = () => {
      const id = etapeId();
      if (id === 'contenu' && typ() !== 'fiche' && !w.titre.trim()) { toast('Indiquez au moins un titre.'); const i = corps.querySelector('.etape input'); if (i) i.focus(); return false; }
      return true;
    };
    /* Redessine la fenêtre. nav : on change d'étape (le titre de l'étape reçoit le focus, la fenêtre remonte) ;
       sinon le focus reste sur la carte ou le bouton qui l'avait. */
    function rendre(nav) {
      const a = document.activeElement, cartesAv = [...corps.querySelectorAll('.carte, .proposition')], ia = cartesAv.indexOf(a);
      corps.innerHTML = '';
      if (!w.mode) { corps.append(depart()); const b = corps.querySelector('.choix-depart'); if (b && nav) b.focus(); return; }
      const E = etapes(); if (w.etape >= E.length) w.etape = E.length - 1;
      const aller = (i) => { w.etape = i; rendre(true); };
      corps.append(el('ol', { class: 'etapes', 'aria-label': 'Étapes' }, E.map((n, i) => el('li', { class: i === w.etape ? 'actif' : (i < w.etape ? 'fait' : ''), 'aria-current': i === w.etape ? 'step' : null },
          i < w.etape ? el('button', { type: 'button', class: 'lien-etape', onclick: () => aller(i) }, el('span', { 'aria-hidden': 'true' }, '✓'), NOMS[n], el('span', { class: 'sr' }, ' : fait, revenir à cette étape'))
            : [el('span', { 'aria-hidden': 'true' }, String(i + 1)), NOMS[n]]))),
        el('div', { class: 'etape', role: 'region', 'aria-label': NOMS[E[w.etape]] }, etape()),
        el('div', { class: 'pied-assistant' },
          el('button', { type: 'button', class: 'btn', onclick: () => { if (w.etape > 0) aller(w.etape - 1); else { w.mode = null; rendre(true); } } }, '← Retour'),
          el('span', { class: 'note' }, `Étape ${w.etape + 1} sur ${E.length} · ${NOMS[E[w.etape]]}`),
          w.etape < E.length - 1 ? el('button', { type: 'button', class: 'btn plein', onclick: () => { if (verifier()) aller(w.etape + 1); } }, 'Continuer →')
            : el('button', { type: 'button', class: 'btn plein', onclick: () => {
              const quitte = sortirProjet(); if (etat.doc) memoriser();
              etat.doc = w.docs[w.choix]; if (window.gipMesure) window.gipMesure('support_cree', 'création guidée · ' + etat.doc.format + ' · ' + (etat.doc.dispositif || 'gip')); etat.page = 0; etat.selection = null; fen.close(); ajusterZoom(); toutRendre();
              toast('Support créé. Modifiez le contenu à gauche, ou cliquez sur un élément du support.' + (quitte ? ` Le projet « ${quitte} » est refermé ; il reste dans « Projets ».` : ''), quitte ? 7000 : 4200); } }, 'Créer ce support ✓')));
      if (nav) {
        const t = corps.querySelector('.etape h4'); if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
        const fc = $('#fenetre-corps'); if (fc) fc.scrollTop = 0;
      } else if (ia >= 0) { const b = corps.querySelectorAll('.carte, .proposition')[ia]; if (b) b.focus({ preventScroll: true }); }
    }
    rendre();
    ouvrirFenetre('Créer pas à pas', corps); fen.classList.add('grand');
    const b0 = corps.querySelector(w.mode ? '.etape h4' : '.choix-depart'); if (b0) { if (w.mode) b0.setAttribute('tabindex', '-1'); b0.focus(); }
  }

  /* ================= Ajouts ================= */
  const FB = G.fabriques;
  document.querySelectorAll('[data-ajout]').forEach(b => b.addEventListener('click', () => ajouter(b.dataset.ajout)));
  function ajouter(type) {
    const f = fmt(), pg = pageCourante();
    const cx = (f.pli && etat.page === 0 ? f.pli + f.l / 4 : f.l / 2), cy = f.h / 2, l = Math.min(110, f.l / 2.5);
    let e;
    if (type === 'titre') e = FB.T({ x: cx - l / 2, y: cy - 10, l, h: 20, graisse: 800, taille: f.l > 200 ? 48 : 26, couleur: 'bleu', html: 'Titre', nom: 'Titre' });
    if (type === 'texte') e = FB.T({ x: cx - l / 2, y: cy - 15, l, h: 30, taille: f.l > 200 ? 14 : 9.5, interligne: 1.35, couleur: 'gris-texte', accent: 'bleu', html: 'Votre texte. Double-cliquez pour écrire.', nom: 'Paragraphe' });
    if (type === 'accroche') e = FB.T({ x: cx - l / 2, y: cy - 8, l, h: 16, police: 'roustel', taille: f.l > 200 ? 36 : 20, couleur: 'orange', html: 'Des solutions pour votre avenir', nom: 'Accroche' });
    if (type === 'cartouche') e = FB.T({ x: cx - l / 2, y: cy - 6, l, h: 12, graisse: 700, taille: f.l > 200 ? 20 : 12, couleur: 'blanc', fond: 'orange', arrondi: 6, marge: 2.5, valign: 'middle', html: 'Qui sommes-nous ?', nom: 'Cartouche' });
    if (type === 'photo') e = FB.IMG({ x: cx - l / 2, y: cy - l / 2, l, h: l, nom: 'Photo' });
    if (type === 'icone') e = FB.ICO({ x: cx - 6, y: cy - 6, l: 12, h: 12, icone: 'Etoile', couleur: 'orange' });
    if (type === 'forme') e = FB.F({ x: cx - l / 2, y: cy - 15, l, h: 30, fond: 'bleu-pale', arrondi: 4, nom: 'Forme' });
    if (type === 'vecteur') {
      choisirForme(null, (id, fo) => { const l2 = Math.min(fo.vb[2] * PT, f.l); const v = { id: 'e' + Math.random().toString(36).slice(2, 9), type: 'vecteur', forme: id, x: Math.max(-5, cx - l2 / 2), y: cy - (l2 * fo.vb[3] / fo.vb[2]) / 2, l: l2, h: l2 * fo.vb[3] / fo.vb[2], opacite: 1, rotation: 0, couleurs: {}, nom: 'Forme vectorielle' }; pg.elements.push(v); etat.selection = v.id; toutRendre(); });
      return;
    }
    if (type === 'vague') e = FB.F({ forme: 'vague-pied', x: -5, y: f.h - 40, l: f.l + 10, h: 45, amplitude: f.l > 200 ? 22 : 12, fond: 'bleu', nom: 'Vague' });
    if (type === 'qr') e = FB.QR({ x: cx - 15, y: cy - 15, l: 30, h: 30, texte: (G.DISPOSITIFS[etat.doc.dispositif] || G.DISPOSITIFS.gip).qr });
    if (type === 'logo') {
      importerFichier((info) => ajouterPartenaire(info));
      return;
    }
    memoriser(); pg.elements.push(e); etat.selection = e.id; toutRendre();
    if (type === 'photo') choisirPhoto(e);
    if (type === 'icone') choisirIcone(e);
  }

  /* ================= Nouveau projet (formulaire de demande) ================= */
  /* ----- Aide : tout le mode d'emploi en un seul endroit ----- */
  function fenetreAide() {
    const S = (titre, ...lignes) => el('details', { class: 'acc aide-section' }, el('summary', {}, titre), el('ul', {}, lignes.map(l => el('li', {}, l))));
    const corps = el('div', { class: 'aide-atelier' },
      S('Prise en main',
        'Clic : sélectionner un élément. Glisser : le déplacer ; il s’aimante sur les marges et les autres éléments (Alt : libre, pas de 0,1 mm).',
        'Flèches : déplacer de 0,5 mm (Maj : 5 mm). ⌘ / Ctrl + D : dupliquer. Suppr : effacer. ⌘ / Ctrl + Z : annuler.',
        'Double-clic : écrire un texte, changer une photo ou un pictogramme.',
        'Mode Simple : l’essentiel. Mode Expert : position au millimètre, calques, dégradés, ombres, barre de mise en forme.',
        'Bouton « Affichage » : zoom, repères (marges, fonds perdus, pli). ⌘ / Ctrl + molette : zoom autour du pointeur.'),
      S('Écrire et mettre en forme un texte',
        'Double-clic sur un texte : on écrit, le mot visé est sélectionné. Triple clic : tout le paragraphe. Un clic sur un texte déjà sélectionné place le curseur.',
        'La barre « Caractères / Paragraphe » (mode expert) s’applique à ce qui est sélectionné : graisse, taille, gras, italique, souligné, barré, exposant, indice, couleur, mise en valeur, casse, effacer la mise en forme.',
        'Paragraphes : alignement, puces ou numéros sur les seuls paragraphes choisis, niveaux, retrait, espace avant et après, interligne, saut de colonne.',
        'Entrée : nouveau paragraphe (une liste continue ; Entrée sur un point vide en sort). Maj + Entrée : à la ligne dans le même point. Tab / Maj + Tab : niveau. Retour arrière au début d’un point : retire la puce.',
        'Raccourcis : ⌘ / Ctrl + B, I, U ; E, L, R, J (centrer, gauche, droite, justifier) ; Maj + L (puces) ; Maj + > ou < (taille) ; Espace (effacer la mise en forme) ; = et + (indice, exposant). Maj + F3 : casse.',
        'Coller : le texte arrive sans sa mise en forme d’origine, ligne par ligne.',
        'Panneau de droite, « Paragraphes, listes et colonnes » : liste sur tout le bloc, colonnes, retrait des puces, décalage par niveau, espace des lignes vides. « Ajustement automatique » : l’outil peut réduire ou déplacer le texte pour qu’il tienne ; décochez-le pour garder votre mise en page.'),
      S('Sélectionner plusieurs éléments',
        '⌘ / Ctrl / Maj + clic : ajouter ou retirer un élément de la sélection (aussi dans la liste des calques). Glisser dans le vide : cadre de sélection. ⌘ / Ctrl + A : tout sélectionner.',
        'Glisser l’un des éléments sélectionnés déplace l’ensemble ; les flèches aussi.',
        'Panneau de droite : aligner les éléments entre eux, les répartir à espaces égaux, aligner l’ensemble sur la zone de sécurité, dupliquer, verrouiller, supprimer, changer de plan.',
        'Grouper : ⌘ / Ctrl + G (dégrouper : ⌘ / Ctrl + Maj + G). Un clic sur un membre sélectionne tout le groupe ; le double-clic modifie toujours le texte visé.',
        'Copier : ⌘ / Ctrl + C (couper : ⌘ / Ctrl + X), puis ⌘ / Ctrl + V pour coller, sur la même page, sur une autre page ou dans un autre support (ouvert par « Supports » ou « Projets »). Les éléments gardent leur place ; dans un format plus petit, ils sont ramenés dans la page. Collés sur la même page, ils sont décalés de 5 mm.'),
      S('Photos, pictogrammes et formes',
        'Glissez une image depuis le Finder sur le visuel pour l’ajouter. Les photos du kit sont allégées (1600 px) : pour une affiche A3, importez l’original haute définition. Vérifiez les droits (licence, droit à l’image).',
        'Recadrer : Alt + glisser la photo dans son cadre, molette pour zoomer, Échap pour terminer.',
        'Détourage automatique : il fonctionne sur un fond uni ou presque (blanc, studio, ciel) ; complétez en cliquant sur les zones restantes, puis retouchez à la gomme. Décor chargé : détourez d’abord sur le Mac (Finder, clic droit, « Actions rapides », « Supprimer l’arrière-plan », ou Aperçu, menu « Outils »), puis importez le PNG.',
        'Vagues : symétriques, l’amplitude ne change pas quand on étire la forme. Formes vectorielles : relevées dans vos supports, dégradés et transparences conservés ; Maj + glisser la pastille garde les proportions.',
        'QR code : le plus sûr est un code foncé sur fond clair ; testez-le toujours avec un téléphone avant impression.'),
      S('Logos et charte',
        'Le GIP FCIP et ses services signent avec le bloc-marque « République Française », toujours en haut à gauche, sur fond blanc, sans déformation ni recoloration. « Académie de Reims » est réservé au rectorat.',
        'Le logo du dispositif se place en haut à droite, jamais plus haut que le bloc-marque. Le logo en couleur se pose sur fond blanc ou très clair ; la version blanche n’existe que pour le logo GIP FCIP général, tolérée à la marge sur un fond foncé uni.',
        'Logos partenaires (panneau de gauche, ou « Ajouter » › ◈) : placés automatiquement en bas de page sur une bande blanche, selon la charte de l’État (page « Opérateurs et entités servicielles »). L’unité X est la hauteur du drapeau Marianne du bloc-marque. ★ : partenaire principal ou co-émetteur, en bas à gauche, deux fois plus haut (4X) ; les partenaires secondaires vont en bas à droite (2X de haut, X entre deux logos). La bande mesure 4X de haut, 6X avec un partenaire principal. ⟳ remplace un logo à la même place ; ✕ ou Suppr sur la page le retire et les autres se replacent.',
        'Contrôles de la charte (panneau de gauche) : contraste de 4,5:1 au minimum, 3:1 pour les gros titres (RGAA). Les corrections se font en un clic.'),
      S('Projets, supports et enregistrement',
        '« Projets » : tous les projets enregistrés dans ce navigateur. Un projet réunit une fiche d’informations (message, dates, images, coordonnées) et les supports qui en sont tirés.',
        '« Supports » (projet ouvert) : tous les documents du projet, pour passer de l’un à l’autre, en ajouter, changer leur mise en page ou leurs couleurs, exporter le lot.',
        'Les projets restent dans ce navigateur, sur cet ordinateur : ils disparaissent si les données de navigation sont effacées. 💾 enregistre une copie dans un fichier, 📂 la rouvre ; « Exporter » dans « Projets » fait de même pour un projet.',
        'Mises en page fixes (vos supports reproduits) : pour obtenir des propositions de mises en page et de couleurs, passez par « Créer pas à pas ».',
        'Ajouter des pages : bouton sous la dernière page. Verso ou pages supplémentaires pour les flyers, l’affiche A4, l’affichette A4, le carton (verso), la fiche produit et l’écran 16:9 ; quatre pages de plus pour un livret ; une formation de plus pour un catalogue. Au-dessus de chaque page ajoutée : modèle, textes, ordre, copie, retrait.',
        'Changer de style : bouton « Style » en haut, pour le support affiché, qu’il soit seul ou dans un projet. Toutes les mises en page sont montrées avec votre contenu ; rien ne change avant « Appliquer ce style ».',
        'Livrets : page 1 = couverture, dernière page = dos avec les coordonnées. Le PDF sort page à page dans l’ordre de lecture ; l’imprimeur fait l’imposition.'),
      S('Créer pas à pas',
        'Premier choix : « Un support unique » ou « Un projet (plusieurs supports) ». Le projet part d’une seule fiche (message, dates, images, contact) et produit plusieurs supports aux mêmes couleurs.',
        'Support unique : support, objet (réunion d’information, portes ouvertes, recrutement, parcours en étapes, chiffres clés, témoignage, question…), dispositif, contenu, image, puis six propositions. L’objet pré-remplit des textes d’exemple ; ce que vous avez écrit n’est jamais remplacé.',
        'L’étape « Contenu » s’adapte au support : recto et verso d’un flyer, volets d’un dépliant, invitation d’un carton, page par page pour un livret (modèle et textes de chaque page), fiche complète pour une fiche produit, liste des formations pour un catalogue.'),
      S('Fiches produits et catalogues de formation',
        'Fiche produit (A4) : une page, recto verso ou 4 pages (A3 plié en deux). Choisissez d’abord le type de fiche (formation, formation certifiante, journée d’information, VAE, entreprises, apprentissage) : il adapte l’étiquette, les titres de rubriques et les mises en page proposées. Un champ vide n’est pas imprimé.',
        'Seize mises en page de fiche. « Officielle » suit la fiche du CAFOC et contient le plus de texte ; « Résultats », « Certifiante », « Témoin » et « Calendrier » mettent en avant un contenu à fournir. « Habillage des rubriques » (panneau Style ou bouton « Style ») change la forme des titres et des cartes sans changer la mise en page.',
        'Jauge Qualiopi : elle compte les rubriques attendues par l’indicateur 1 du référentiel national qualité. Elle vérifie qu’un champ est rempli, pas que son contenu est exact.',
        'Quand une page est trop chargée, les rubriques qui ne tiennent pas sont listées dans les contrôles, avec un bouton pour passer en recto verso ou à 4 pages. Rien de saisi n’est perdu.',
        'Programme : une ligne par module, « Intitulé (30 h) | contenu ; contenu ». La durée entre parenthèses remplit la colonne « Durée » de la mise en page « Tableau ».',
        'Catalogue (A4) : couverture, sommaire avec mot d’introduction, une page par formation (regroupées par domaine dans le sommaire), infos pratiques, dos. Des pages de notes complètent pour arriver à un multiple de quatre pages. Panneau de gauche : ✎ modifier, 👁 voir la page, ↑ monter, ⧉ dupliquer, ✕ retirer.'));
    corps.querySelector('details').open = true;
    ouvrirFenetre('Aide', corps);
  }
  function fenetreNouveau() {
    const premier = G.GABARITS.find(g => g.original) || G.GABARITS[0];
    const v = { dispositif: etat.doc ? etat.doc.dispositif : 'gip', blocMarque: BLOC_RF, gabarit: premier.id };
    const champs = {
      titre: champTexte('Objet / titre principal', 'Devenez formateur'),
      sousTitre: champTexte('Message secondaire', 'Dans le réseau des GRETA-CFA'),
      accroche: champTexte('Accroche manuscrite', 'Des solutions pour votre avenir'),
      texte: champTexte('Texte de présentation', 'Le GIP FCIP de l’académie de Reims vous accompagne dans votre projet de formation, d’apprentissage ou de VAE.', true),
      date: champTexte('Date ou échéance (affiche « Portrait »)', '14 avril 2026'),
      public: champTexte('Publics (dépliant)', 'Apprentis · Entreprises · Lycées')
    };
    const gal = el('div', { class: 'galerie' });
    const rendreGal = () => { gal.innerHTML = ''; G.GABARITS.slice().sort((a, b) => (b.original ? 1 : 0) - (a.original ? 1 : 0)).forEach(g => gal.append(el('button', { class: 'carte-gabarit' + (v.gabarit === g.id ? ' actif' : ''), onclick: () => { v.gabarit = g.id; rendreGal(); } }, el('b', {}, g.nom), el('small', {}, G.FORMATS[g.format].nom), el('br'), el('small', {}, 'D’après : ' + g.inspire)))); };
    rendreGal();
    const corps = el('div', {},
      el('p', { class: 'note' }, 'Repartez d’un de vos supports reproduits à l’identique, ou d’un gabarit à mise en page fixe. Pour être guidé et obtenir plusieurs propositions, utilisez plutôt « Créer pas à pas ».'),
      el('div', { class: 'ligne' },
        champSelect('Dispositif', Object.fromEntries(Object.entries(G.DISPOSITIFS).map(([k, x]) => [k, x.nom])), v.dispositif, (x) => v.dispositif = x),),
      el('div', { class: 'champ' }, el('span', { class: 'note' }, 'Support et gabarit'), gal),
      el('div', { style: { height: '10px' } }),
      ...Object.values(champs),
      el('button', { class: 'btn plein', onclick: () => {
        const val = (c) => c.querySelector('input,textarea').value;
        const p = { dispositif: v.dispositif, blocMarque: v.blocMarque };
        for (const [k, c] of Object.entries(champs)) p[k] = val(c);
        sortirProjet(); if (etat.doc) memoriser();
        etat.doc = nouveauDoc(v.gabarit, p); if (window.gipMesure) window.gipMesure('support_cree', v.gabarit + ' · ' + (p.dispositif || 'gip')); etat.page = 0; etat.selection = null; fen.close(); ajusterZoom(); toutRendre();
      } }, 'Créer le visuel'));
    ouvrirFenetre('Mes supports et gabarits', corps);
  }

  /* ================= Contrôles de la charte ================= */
  function boite(e) { const h = e.type === 'logo' ? dimsLogo(e).h : (e.type === 'qr' ? e.l : (e.h || 0)); return { x: e.x, y: e.y, x2: e.x + e.l, y2: e.y + h }; }
  function boiteVisible(e) {
    // Pour une photo : la partie réellement visible (image recadrée par son cadre)
    const b = boite(e); if (e.type !== 'image') return b;
    const k = cadrageImage(e); if (!k) return b;
    return { x: Math.max(b.x, e.x + k.left), y: Math.max(b.y, e.y + k.top), x2: Math.min(b.x2, e.x + k.left + k.iw), y2: Math.min(b.y2, e.y + k.top + k.ih) };
  }
  const inter = (a, b) => a.x < b.x2 && a.x2 > b.x && a.y < b.y2 && a.y2 > b.y;
  const contient = (a, b) => b.x >= a.x - 0.01 && b.y >= a.y - 0.01 && b.x2 <= a.x2 + 0.01 && b.y2 <= a.y2 + 0.01;
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lumRvb = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  function lum(h) { const n = parseInt(h.slice(1), 16); return lumRvb(n >> 16 & 255, n >> 8 & 255, n & 255); }
  const rapport = (x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  function contraste(a, b) { return rapport(lum(a), lum(b)); }
  function fondSous(pg, e, b) {
    // Repli quand l'analyse des pixels n'est pas disponible : aplat situé sous le centre de l'élément
    const i = pg.elements.indexOf(e), cx = (b.x + b.x2) / 2, cy = (b.y + b.y2) / 2;
    const dedans = (f) => { const x = boite(f), v = VAGUES[f.forme], a = v ? amplitudeVague(f) : 0;
      return cx >= x.x && cx <= x.x2 && cy >= (v && v.plein === 'bas' ? x.y + a : x.y) && cy <= (v && v.plein === 'haut' ? x.y2 - a : x.y2); };
    for (let k = i - 1; k >= 0; k--) {
      const f = pg.elements[k]; if (f.cache) continue;
      if (f.type === 'image' && (f.photo || f.src) && inter(boite(f), b) && dedans(f)) return { image: true };
      if (f.type === 'forme' && (f.opacite ?? 1) >= 0.99 && dedans(f)) return { c: f.fond, c2: f.fond2 };
    }
    return { c: pg.fond, c2: pg.fond2 };
  }
  function debordeTexte(node) {
    const c = node.querySelector('.contenu'), cs = getComputedStyle(node);
    const dispo = node.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    return c.offsetHeight > dispo + 2;
  }
  /* Vrai si un mot est plus large que le cadre (il serait coupé au milieu) */
  function motCoupe(node) {
    const c = node.querySelector('.contenu'); if (!c) return false;
    const avant = node.style.overflowWrap; node.style.overflowWrap = 'normal';
    const r = c.scrollWidth > c.clientWidth + 1;
    node.style.overflowWrap = avant; return r;
  }
  const texteBrut = (h) => { const t = document.createElement('div'); t.innerHTML = (h || '').replace(/<br\s*\/?>/g, '\n'); return t.textContent; };

  /* ----- Analyse des fonds : image de chaque page sans ses textes, logos, pictogrammes ni QR codes ----- */
  const PPM = 2;                                   // pixels par millimètre
  let fonds = [], signatures = [];
  function pageVersCanvas(page, largeurMm, hauteurMm) {
    // Sérialisation directe dans un SVG (toutes les ressources sont déjà des data: URI)
    const w = Math.round(largeurMm * PPM), h = Math.round(hauteurMm * PPM);
    const xml = new XMLSerializer().serializeToString(page);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${largeurMm * PX} ${hauteurMm * PX}"><foreignObject x="0" y="0" width="100%" height="100%"><style xmlns="http://www.w3.org/1999/xhtml">${$('#css-page').textContent}</style>${xml}</foreignObject></svg>`;
    return new Promise((ok, ko) => {
      const im = new Image();
      im.onload = () => { try { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.drawImage(im, 0, 0, w, h); ok({ w, h, data: c.getImageData(0, 0, w, h).data }); } catch (err) { ko(err); } };
      im.onerror = () => ko(new Error('rendu impossible'));
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  async function analyserFonds() {
    const d = etat.doc, f = fmt(), b = d.fondsPerdus;
    fonds.length = signatures.length = d.pages.length;
    for (let ip = 0; ip < d.pages.length; ip++) {
      const pg = d.pages[ip];
      const sig = JSON.stringify([d.format, pg.fond, pg.fond2, pg.angle, pg.elements.map(e => (e.cache ? 0 : e.type === 'texte' ? [e.x, e.y, e.l, e.h, e.fond, e.fond2, e.arrondi, e.marge, e.opacite, e.rotation]
        : (e.type === 'qr' || e.type === 'icone' || e.type === 'logo') ? 0 : e))], (k, v) => (k === 'src' && typeof v === 'string' ? v.length : v));
      if (signatures[ip] === sig && fonds[ip]) continue;
      const page = rendrePage(pg, {});
      page.querySelectorAll('.el.texte .contenu, .el.qr, .el.icone, .el.logo').forEach(n => { n.style.visibility = 'hidden'; });
      const hote = el('div', { style: { position: 'fixed', left: '-100000px', top: 0 } }, page); document.body.append(hote);
      try {
        const imgs = [...page.querySelectorAll('img')]; await Promise.all(imgs.map(i => (i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))));
        fonds[ip] = await pageVersCanvas(page, f.l + 2 * b, f.h + 2 * b); signatures[ip] = sig;
      } catch (err) { fonds[ip] = null; signatures[ip] = null; }
      finally { hote.remove(); }
    }
  }
  /* Luminances des pixels situés dans une boîte (mm, repère du format fini) */
  function echantillon(ip, bx) {
    const F_ = fonds[ip]; if (!F_) return null;
    const b = etat.doc.fondsPerdus, L = []; let R = 0, V = 0, B = 0;
    const boites = Array.isArray(bx) ? bx : [bx];
    let aire = 0; const zones = [];
    for (const q of boites) {
      const x0 = Math.max(0, Math.floor((q.x + b) * PPM)), x1 = Math.min(F_.w, Math.ceil((q.x2 + b) * PPM));
      const y0 = Math.max(0, Math.floor((q.y + b) * PPM)), y1 = Math.min(F_.h, Math.ceil((q.y2 + b) * PPM));
      if (x1 - x0 < 1 || y1 - y0 < 1) continue;
      zones.push([x0, x1, y0, y1]); aire += (x1 - x0) * (y1 - y0);
    }
    if (!zones.length) return null;
    const pas = Math.max(1, Math.floor(Math.sqrt(aire / 900)));
    for (const [x0, x1, y0, y1] of zones) for (let y = y0; y < y1; y += pas) for (let x = x0; x < x1; x += pas) { const i = (y * F_.w + x) * 4, d = F_.data; L.push(lumRvb(d[i], d[i + 1], d[i + 2])); R += d[i]; V += d[i + 1]; B += d[i + 2]; }
    const n = L.length; if (!n) return null; L.sort((a, c) => a - c);
    return { L, moyenne: [R / n, V / n, B / n], q: (t) => L[Math.min(n - 1, Math.max(0, Math.floor(t * n)))] };
  }
  /* Zones réellement occupées par les lettres : une boîte par ligne, resserrée sur le corps des caractères.
     Pour un texte incliné, une boîte centrée et réduite (le rectangle englobant déborderait sur les voisins). */
  function zonesTexte(ip, e) {
    const page = document.querySelector(`#plan .page[data-page="${ip}"]`), n = page && page.querySelector(`.el[data-id="${e.id}"] .contenu`);
    if (!n || !n.firstChild) return [boite(e)];
    const pr = page.getBoundingClientRect(), k = 1 / (PX * etat.zoom), b = etat.doc.fondsPerdus;
    if (e.rotation) {
      const g = boiteTexte(ip, e), cx = (g.x + g.x2) / 2, cy = (g.y + g.y2) / 2;
      const hl = Math.min(e.l || (g.x2 - g.x), g.x2 - g.x) * 0.36, hh = Math.max(1, (e.taille || 10) * 0.3528 * 0.3);
      return [{ x: cx - hl, y: cy - hh, x2: cx + hl, y2: cy + hh }];
    }
    const rg = document.createRange(); rg.selectNodeContents(n);
    const lignes = [];
    for (const r of rg.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const l = lignes.find(q => Math.abs((q.top + q.bottom) / 2 - (r.top + r.bottom) / 2) < Math.min(q.bottom - q.top, r.height) * 0.5);
      if (l) { l.left = Math.min(l.left, r.left); l.right = Math.max(l.right, r.right); if (r.height > l.bottom - l.top) { l.top = r.top; l.bottom = r.bottom; } }
      else lignes.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    }
    if (!lignes.length) return [boiteTexte(ip, e)];
    return lignes.map(r => { const h = r.bottom - r.top, serre = h * 0.18; return { x: (r.left - pr.left) * k - b, y: (r.top + serre - pr.top) * k - b, x2: (r.right - pr.left) * k - b, y2: (r.bottom - serre - pr.top) * k - b }; });
  }
  /* Contraste d'une couleur de texte sur un fond réel : valeur dépassée par 90 % de la surface */
  function contrasteSur(hexa, ech) { const lt = lum(hexa), r = ech.L.map(l => rapport(lt, l)).sort((a, c) => a - c); return r[Math.floor(r.length * 0.1)]; }
  function boiteTexte(ip, e) {
    const page = document.querySelector(`#plan .page[data-page="${ip}"]`), n = page && page.querySelector(`.el[data-id="${e.id}"] .contenu`);
    if (!n || !n.firstChild) return boite(e);
    const rg = document.createRange(); rg.selectNodeContents(n);
    const r = rg.getBoundingClientRect(), pr = page.getBoundingClientRect(), k = 1 / (PX * etat.zoom), b = etat.doc.fondsPerdus;
    if (!r.width || !r.height) return boite(e);
    return { x: (r.left - pr.left) * k - b, y: (r.top - pr.top) * k - b, x2: (r.right - pr.left) * k - b, y2: (r.bottom - pr.top) * k - b };
  }
  /* Couples (couleur du texte, fond imposé ou null) présents dans un texte */
  function couleursTexte(e) {
    const t = document.createElement('div'); t.innerHTML = e.html || ''; const res = [];
    const marques = [...t.querySelectorAll('mark')], aMarques = marques.some(m => /[\p{L}\p{N}]/u.test(m.textContent));   // des signes seuls (parenthèses du logo, guillemets) sont un décor, pas du texte à lire
    if (aMarques) res.push(e.accentStyle === 'surligne' ? [hex(e.accentTexte || 'bleu'), hex(e.accent || 'blanc')] : [hex(e.accent || 'orange'), null]);
    t.querySelectorAll('span[data-c]').forEach(sp => { if (sp.textContent.trim()) res.push([hex(sp.dataset.c), null]); sp.remove(); });
    marques.forEach(m => m.remove());
    if (t.textContent.trim()) { if (Array.isArray(e.degrade)) e.degrade.forEach(c => res.push([hex(c), null])); else if (e.degrade && e.degrade.arrets) e.degrade.arrets.forEach(a => res.push([hex(a.c), null])); else res.push([hex(e.couleur), null]); }
    const vus = new Set(); return res.filter(([c, f]) => /^#[0-9A-Fa-f]{6}$/.test(c || '') && !vus.has(c + f) && vus.add(c + f));
  }
  const ORANGES = ['#F39200', '#FBAE40'];
  const proche = (rvb, hexa, tol = 38) => { const n = parseInt(hexa.slice(1), 16); return Math.abs(rvb[0] - (n >> 16 & 255)) + Math.abs(rvb[1] - (n >> 8 & 255)) + Math.abs(rvb[2] - (n & 255)) < tol * 3; };

  const TYPO = [
    [/\b(\d+)\s?(ère|ere|ème|eme)s?\b/i, (m) => `« ${m[0]} » : écrire ${m[1] === '1' ? '1re' : m[1] + 'e'} (guide DELCOM)`],
    [/\b1er(e)\b/i, () => '« 1ere » : écrire 1re (guide DELCOM)'],
    [/Grand-Est/, () => '« Grand-Est » : la région s’écrit Grand Est, sans tiret'],
    [/\b(ACADEMIE|REPUBLIQUE|FRANCAISE|ETAT|ECOLE|EDUCATION|REGION|DIPLOME|DIPLOMES|ETUDES|METIERS|METIER|EXPERIENCE|REUSSITE|ELEVE|ELEVES|SECURITE|CREATION|INTEGRATION|ETABLISSEMENT)\b/, (m) => `« ${m[1]} » : les capitales doivent être accentuées`],
    [/"[^"]+"/, () => 'Guillemets droits : utiliser les guillemets français « »'],
    [/\.\.\./, () => 'Points de suspension : préférer « etc. » dans une énumération'],
    [/\d%/, () => 'Pourcentage : espace insécable avant % (77 %)'],
    [/\b\d{1,2}h\d{0,2}\b/, () => 'Heure : écrire « 7 h 45 » avec espaces insécables']
  ];
  const ACCENTS = { ACADEMIE: 'ACADÉMIE', REPUBLIQUE: 'RÉPUBLIQUE', FRANCAISE: 'FRANÇAISE', ETAT: 'ÉTAT', ECOLE: 'ÉCOLE', EDUCATION: 'ÉDUCATION', REGION: 'RÉGION', DIPLOME: 'DIPLÔME', DIPLOMES: 'DIPLÔMES', ETUDES: 'ÉTUDES', METIERS: 'MÉTIERS', METIER: 'MÉTIER', EXPERIENCE: 'EXPÉRIENCE', REUSSITE: 'RÉUSSITE', ELEVE: 'ÉLÈVE', ELEVES: 'ÉLÈVES', SECURITE: 'SÉCURITÉ', CREATION: 'CRÉATION', INTEGRATION: 'INTÉGRATION', ETABLISSEMENT: 'ÉTABLISSEMENT' };
  /* Corrections typographiques automatiques, appliquées aux seuls nœuds de texte */
  function corrigerTypo(e) {
    const t = document.createElement('div'); t.innerHTML = e.html || '';
    const w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      n.nodeValue = n.nodeValue
        .replace(/\b1\s?(ère|ere)(s?)\b/gi, '1re$2').replace(/\b(\d+)\s?(ème|eme)(s?)\b/gi, '$1e$3')
        .replace(/Grand-Est/g, 'Grand Est')
        .replace(/\b[A-Z]{4,}\b/g, (m) => ACCENTS[m] || m)
        .replace(/"([^"]+)"/g, '« $1 »')
        .replace(/(\d)\s?%/g, '$1 %')
        .replace(/\b(\d{1,2})h(\d{2})\b/g, '$1 h $2').replace(/\b(\d{1,2})h\b/g, '$1 h');
    }
    e.html = t.innerHTML;
  }

  let dernierBilan = { erreurs: 0, averts: 0, corrections: [] };
  function rendreControles() {
    const d = etat.doc, f = fmt(), res = [];
    const ajout = (niv, msg, id, page, fix) => res.push({ niv, msg, id, page, fix });
    const exemples = [];
    const m = REGLES.margeSecurite;
    const nom = (e) => '« ' + (nomElement(e) || e.type) + ' »';
    // Zone de couverture : page 1 (ou moitié droite du dépliant)
    const couv = f.pli ? { x: f.pli, y: 0, x2: f.l, y2: f.h } : { x: 0, y: 0, x2: f.l, y2: f.h };
    const p0 = d.pages[0];
    const visibles = (pg) => pg.elements.filter(e => !e.cache);
    const blocs = visibles(p0).filter(e => e.type === 'logo' && e.role === 'blocmarque' && contient(couv, boite(e)));
    if (!blocs.length) ajout('erreur', 'Bloc-marque de l’État absent de la couverture.', null, 0);
    // piles de textes : même réduits au minimum, les textes doivent tenir dans leur zone
    d.pages.forEach((pg, ip) => { for (const [n, z] of Object.entries(pg.piles || {})) {
      const L = visibles(pg).filter(e => e.pile === n && e.type === 'texte' && texteBrut(e.html).trim()); if (!L.length) continue;
      const bas = Math.max(...L.map(e => e.y + (e.h || 0))), haut = Math.min(...L.map(e => e.y));
      if (bas > z.y + z.h + 1.5 || haut < z.y - 1.5) ajout('avert', `${d.pages.length > 1 ? 'Page ' + (ip + 1) + ' : ' : ''}trop de contenu pour cette zone, les textes se chevauchent ou sortent de leur place. Raccourcissez un texte, retirez une ligne de coordonnées ou un logo partenaire, ou changez de mise en page.`, L[0].id, ip);
    } });
    { // logos partenaires : jamais plus hauts que le bloc-marque, ni trop petits pour être lus
      const parts = d.pages.flatMap((pg, ip) => visibles(pg).filter(e => e.type === 'logo' && e.role === 'partenaire').map(e => ({ e, ip, h: dimsLogo(e).h })));
      if (parts.length) {
        const mini = parts.reduce((a, b) => (b.h < a.h ? b : a)), maxi = parts.reduce((a, b) => (b.h > a.h ? b : a)), hb = blocs.length ? dimsLogo(blocs[0]).h : 0;
        if (!f.px && mini.h < 6) ajout('avert', `Logos partenaires : le plus petit mesure ${mini.h.toFixed(1)} mm de haut (6 mm conseillés). Retirez un logo ou choisissez un format plus grand.`, mini.e.id, mini.ip);
        if (hb && maxi.h > hb + 0.05) ajout('avert', `Logo partenaire plus haut que le bloc-marque de l’État (${maxi.h.toFixed(1)} mm contre ${hb.toFixed(1)} mm) : réduisez-le.`, maxi.e.id, maxi.ip);
      }
    }
    if (blocs.length && d.blocMarque !== BLOC_RF) ajout('avert', `Bloc-marque « ${(G.BLOCS_MARQUE[d.blocMarque] || '').replace(/ \(.*/, '')} » : il est réservé au rectorat. Le GIP FCIP et ses services, qui sont des opérateurs, signent avec « République Française » (charte de l’État, p. 22).`, blocs[0].id, 0, { lib: 'Remplacer par « République Française »', fn: () => { d.blocMarque = BLOC_RF; d.blocRF = 1; if (d.params) d.params.blocMarque = BLOC_RF; } });
    d.pages.forEach((pg, ip) => { // logo du GIP ou du dispositif : jamais plus haut que le bloc-marque, jamais posé dessous
      const bm = visibles(pg).find(e => e.type === 'logo' && e.role === 'blocmarque'); if (!bm) return;
      const bb = boite(bm), hb = bb.y2 - bb.y, P = d.pages.length > 1 ? `Page ${ip + 1} : ` : '';
      for (const e of visibles(pg).filter(x => x.type === 'logo' && x.role === 'logo')) {
        const b = boite(e), h = b.y2 - b.y;
        if (h > hb + 0.05) ajout('avert', `${P}Bloc-marque : le logo ${nom(e)} est plus haut que lui (${h.toFixed(1)} mm contre ${hb.toFixed(1)} mm). La charte de l’État (p. 36) l’interdit.`, e.id, ip, { lib: 'Réduire le logo', fn: () => logoSousBloc(e, bb, h) });
        if (b.y >= bb.y2 - 1 && b.y - bb.y2 < 2 * hb && b.x < bb.x2 && b.x2 > bb.x) ajout('avert', `${P}Bloc-marque : le logo ${nom(e)} est placé juste en dessous. La charte de l’État (p. 36 à 38) le prévoit en haut à droite ou accolé à droite du bloc-marque, pas dessous.`, e.id, ip, d.generation && GEN.familleDe(d.format) === 'banniere' ? { lib: 'Refaire la mise en page', fn: () => regenerer(d.generation) } : undefined);
      }
    });
    for (const e of blocs) {
      const bx = boite(e), lc = couv.x2 - couv.x;
      if ((bx.x - couv.x) > lc * 0.3 || bx.y > f.h * 0.2) ajout('avert', 'Bloc-marque : position attendue en haut à gauche de la couverture.', e.id, 0);
      const ech = echantillon(0, bx);
      let blanc;
      if (ech) blanc = ech.q(0.03) > 0.9;
      else { const fs = fondSous(p0, e, bx); blanc = !(fs.image || fs.c2 || hex(fs.c) !== '#FFFFFF'); }
      if (!blanc) ajout('erreur', 'Bloc-marque : il doit être posé sur un fond blanc uni.', e.id, 0, { lib: 'Ajouter un cartouche blanc', fn: () => cartoucheBlanc(p0, e) });
      if (e.l < REGLES.blocLargeurMin) ajout('avert', `Bloc-marque : ${e.l} mm de large, en dessous du seuil de ${REGLES.blocLargeurMin} mm (seuil à confirmer).`, e.id, 0, { lib: `Agrandir à ${REGLES.blocLargeurMin} mm`, fn: () => { e.l = REGLES.blocLargeurMin; } });
      const zp = REGLES.zoneProtection * e.l, zone = { x: bx.x - zp, y: bx.y - zp, x2: bx.x2 + zp, y2: bx.y2 + zp };
      const genants = visibles(p0).filter(o => o !== e && o.type !== 'forme' && o.type !== 'vecteur' && !o.texture && !(o.type === 'texte' && !texteBrut(o.html).trim()) && inter(zone, o.type === 'texte' ? boiteTexte(0, o) : boiteVisible(o)));
      if (genants.length) ajout('avert', `Bloc-marque : ${genants.map(nom).join(', ')} dans sa zone de protection (${zp.toFixed(1)} mm, valeur à confirmer).`, genants[0].id, 0);
    }
    if (!visibles(p0).some(e => e.type === 'logo' && e.role === 'logo' && contient(couv, boite(e)))) ajout('avert', 'Logo GIP FCIP ou du dispositif absent de la couverture.', null, 0);
    if (blocs.length && !res.some(r => /Bloc-marque/.test(r.msg))) ajout('ok', 'Bloc-marque présent, en haut à gauche, sur fond blanc.');

    const voulues = new Set(d.generation ? GEN.couleursDe(d.generation) : []); let horsVoulu = false;
    let typo = 0, couleursHors = 0, petites = 0, marge = 0, perdus = 0, contrastes = 0, deborde = 0, pli = 0, resol = 0, logos = 0, qrs = 0, lecture = 0, roustel = false, nLogos = 0, nQr = 0;
    d.pages.forEach((pg, ip) => {
      for (const e of visibles(pg)) {
        const b = boite(e), P = `Page ${ip + 1} : `;
        const txt = e.type === 'texte' ? texteBrut(e.html) : '';
        if (['texte', 'logo', 'qr', 'icone'].includes(e.type) && !(e.type === 'texte' && !txt.trim())) {
          const quart = Math.abs(e.rotation || 0) === 90, cx = (b.x + b.x2) / 2, cy = (b.y + b.y2) / 2, dl = (b.x2 - b.x) / 2, dh = (b.y2 - b.y) / 2;
          const bt = e.type === 'texte' && !e.fond && !e.rotation ? boiteTexte(ip, e) : quart ? { x: cx - dh, x2: cx + dh, y: cy - dl, y2: cy + dl } : b;   // texte à la verticale : boîte tournée
          const hors = bt.x < m - 0.3 || bt.y < m - 0.3 || bt.x2 > f.l - m + 0.3 || bt.y2 > f.h - m + 0.3;
          // Les cartouches qui débordent volontairement (fond plein jusqu'au bord) restent tolérés si le texte reste lisible
          if (hors && !(e.type === 'texte' && e.fond && b.x < 0)) {
            marge++; ajout('avert', `${P}${nom(e)} sort de la zone de sécurité (${m} mm du bord).`, e.id, ip, e.rotation ? null : { lib: 'Ramener dans la zone', fn: () => {
              const dx = bt.x < m ? m - bt.x : (bt.x2 > f.l - m ? f.l - m - bt.x2 : 0), dy = bt.y < m ? m - bt.y : (bt.y2 > f.h - m ? f.h - m - bt.y2 : 0);
              e.x = Math.round((e.x + dx) * 10) / 10; e.y = Math.round((e.y + dy) * 10) / 10; if (e.verrou && (dx || dy)) e.verrou = true; } });
          }
          if (f.pli && bt.x < f.pli + 3 && bt.x2 > f.pli - 3) { pli++; ajout('avert', `${P}${nom(e)} chevauche le pli.`, e.id, ip); }
        }
        if (e.type === 'forme') {
          const bp = d.fondsPerdus - 0.01;
          const bords = (b.x <= 1.5 && b.x > -bp) || (b.y <= 1.5 && b.y > -bp) || (b.x2 >= f.l - 1.5 && b.x2 < f.l + bp) || (b.y2 >= f.h - 1.5 && b.y2 < f.h + bp);
          if (bords && !(e.arrondi > 0) && e.forme !== 'ellipse') {
            perdus++; ajout('avert', `${P}${nom(e)} touche le bord sans aller jusqu’aux fonds perdus (${d.fondsPerdus} mm).`, e.id, ip, { lib: 'Prolonger', fn: () => {
              const fp = d.fondsPerdus; let x = e.x, y = e.y, x2 = e.x + e.l, y2 = e.y + e.h;
              if (x <= 1.5 && x > -bp) x = -fp; if (y <= 1.5 && y > -bp) y = -fp; if (x2 >= f.l - 1.5 && x2 < f.l + bp) x2 = f.l + fp; if (y2 >= f.h - 1.5 && y2 < f.h + bp) y2 = f.h + fp;
              e.x = x; e.y = y; e.l = x2 - x; e.h = y2 - y; } });
          }
        }
        if (e.type === 'texte' && txt.trim()) {
          let tfix = false;
          for (const [re, msg] of TYPO) { const mm = txt.match(re); if (mm) { typo++; ajout('avert', `${P}${msg(mm)}`, e.id, ip, tfix || /suspension/.test(msg(mm)) ? null : { lib: 'Corriger', fn: () => corrigerTypo(e) }); tfix = true; } }
          if (e.taille < REGLES.tailleTexteMin) { petites++; ajout(e.taille < 6 ? 'erreur' : 'avert', `${P}texte de ${e.taille} pt, peu lisible à l’impression (minimum conseillé ${REGLES.tailleTexteMin} pt).`, e.id, ip, { lib: `Passer à ${REGLES.tailleTexteMin} pt`, fn: () => { e.taille = REGLES.tailleTexteMin; delete e.tailleBase; e.auto = false; } }); }
          if (e.police === 'roustel') roustel = true;
          if (e.majuscules && txt.replace(/\s+/g, ' ').length > 110) { lecture++; ajout('avert', `${P}${nom(e)} : long texte tout en capitales, fatigant à lire.`, e.id, ip, { lib: 'Passer en minuscules', fn: () => { e.majuscules = false; } }); }
          if (txt.length > 160 && e.interligne < 1.15) { lecture++; ajout('avert', `${P}${nom(e)} : interligne serré (${e.interligne}) pour un texte long.`, e.id, ip, { lib: 'Aérer (1,3)', fn: () => { e.interligne = 1.3; } }); }
          // Contraste réel, mesuré sur les pixels situés sous le texte
          const grand = e.taille >= 18 || (e.taille >= 14 && e.graisse >= 700), seuil = grand ? 3 : 4.5;
          const ech = echantillon(ip, zonesTexte(ip, e));
          let pire = null;
          for (const [c, fd] of couleursTexte(e)) {
            let r, gip = false;
            if (fd) { r = contraste(c, fd); gip = grand && [c, fd].includes('#FFFFFF') && ORANGES.includes(c === '#FFFFFF' ? fd.toUpperCase() : c.toUpperCase()); }
            else if (ech) { r = contrasteSur(c, ech); gip = grand && ((c === '#FFFFFF' && ORANGES.some(o => proche(ech.moyenne, o))) || (ORANGES.includes(c.toUpperCase()) && ech.q(0.1) > 0.9)); }
            else { const fs = e.fond ? { c: e.fond, c2: e.fond2 } : fondSous(pg, e, b); if (fs.image || fs.c2 || !fs.c) continue; r = contraste(c, hex(fs.c)); }
            if (r < seuil && (!pire || r < pire.r)) pire = { r, gip, c, surligne: !!fd };
          }
          if (pire && pire.gip) ajout('info', `${P}${nom(e)} : blanc et orange, association de la charte GIP (contraste ${pire.r.toFixed(1)}:1), à réserver aux gros titres.`, e.id, ip);
          else if (pire) {
            contrastes++;
            ajout(pire.r < 2 ? 'erreur' : 'avert', `${P}contraste insuffisant pour ${nom(e)} : ${pire.r.toFixed(1)}:1, minimum ${String(seuil).replace('.', ',')}:1.`, e.id, ip,
              pire.surligne ? { lib: 'Corriger', fn: () => { e.accentTexte = lum(hex(e.accent || 'blanc')) > 0.4 ? 'bleu-nuit' : 'blanc'; } } : (ech ? { lib: 'Corriger', fn: () => corrigerContraste(e, ech, seuil, pire.c) } : null));
          }
          const node = document.querySelector(`#plan .page[data-page="${ip}"] .el[data-id="${e.id}"]`);
          if (node && e.h && debordeTexte(node)) { deborde++; ajout('avert', `${P}le texte ${nom(e)} dépasse de son cadre.`, e.id, ip, { lib: 'Ajuster la taille', fn: () => { e.auto = true; e.tailleBase = e.taille; ajusterTextes(d, x => x === e); } }); }
        }
        if (e.exemple && e.type === 'texte') { exemples[ip] = exemples[ip] || []; exemples[ip].push(e); }
        for (const c of [e.couleur, e.fond, e.fond2, e.bordure, e.accent, e.accentTexte]) if (!estJeton(c)) {
          if (voulues.has(String(c).toUpperCase())) horsVoulu = true;
          else { couleursHors++; ajout('avert', `${P}couleur hors palette (${c}) pour ${nom(e)}.`, e.id, ip); }
        }
        if (e.degrade && e.degrade.arrets && e.degrade.arrets.some(a => voulues.has(String(a.c).toUpperCase()))) horsVoulu = true;
        if (e.type === 'image') { const k = cadrageImage(e); if (k && (e.photo || e.src) && !e.texture && k.dpi < (fmt().dpiMin || REGLES.resolutionMin)) { resol++; ajout('avert', `${P}photo à ${Math.round(k.dpi)} dpi effectifs (${fmt().dpiMin || REGLES.resolutionMin} conseillés pour ce format). Importez l’original haute définition.`, e.id, ip); } }
        /* Logos : couleur du logo selon le fond */
        if (e.type === 'logo' && e.role === 'logo') {
          nLogos++;
          const ech = echantillon(ip, b), cle = cleLogo(e);
          if (cle === 'gip-fcip-blanc') {
            if (ech && ech.q(0.9) > 0.35) { logos++; ajout('erreur', `${P}logo GIP blanc sur un fond trop clair : il devient illisible.`, e.id, ip, { lib: 'Logo couleur sur cartouche blanc', fn: () => { e.variante = 'couleur'; cartoucheBlanc(pg, e); } }); }
            else { logos++; ajout('avert', `${P}logo GIP en version blanche : elle n’est tolérée qu’à la marge. Préférez le logo en couleur sur fond blanc.`, e.id, ip, { lib: 'Logo couleur sur cartouche blanc', fn: () => { e.variante = 'couleur'; cartoucheBlanc(pg, e); } }); }
          } else if (ech && ech.q(0.1) < 0.7) { logos++; ajout('erreur', `${P}logo en couleur posé sur un fond coloré ou une photo : il doit être sur fond blanc ou très clair.`, e.id, ip, { lib: 'Ajouter un cartouche blanc', fn: () => cartoucheBlanc(pg, e) }); }
        }
        if (e.type === 'logo' && e.role === 'partenaire') { const ech = echantillon(ip, b); if (ech && ech.q(0.9) - ech.q(0.1) > 0.35) { logos++; ajout('avert', `${P}logo partenaire posé sur un fond irrégulier.`, e.id, ip, { lib: 'Ajouter un cartouche blanc', fn: () => cartoucheBlanc(pg, e) }); } }
        /* QR codes : lisibilité par un téléphone */
        if (e.type === 'qr') {
          nQr++;
          const ech = e.fond ? null : echantillon(ip, b), lc = lum(hex(e.couleur) || '#000000');
          const lf = e.fond ? lum(hex(e.fond)) : (ech ? null : 1);
          const r = lf !== null ? rapport(lc, lf) : Math.min(rapport(lc, ech.q(0.1)), rapport(lc, ech.q(0.9)));
          const fixQr = { lib: 'Bleu nuit sur blanc', fn: () => { e.couleur = 'bleu-nuit'; e.fond = 'blanc'; e.marge = 2; } };
          if (r < 4) { qrs++; ajout('erreur', `${P}QR code peu contrasté (${r.toFixed(1)}:1) : un téléphone risque de ne pas le lire.`, e.id, ip, fixQr); }
          else if (lc > (lf !== null ? lf : ech.q(0.5))) { qrs++; ajout('avert', `${P}QR code clair sur fond foncé : certains téléphones le lisent mal. Testez-le, ou inversez les couleurs.`, e.id, ip, fixQr); }
          if (e.l < 15) { qrs++; ajout('avert', `${P}QR code de ${e.l} mm : prévoir au moins 20 mm pour une lecture facile.`, e.id, ip, { lib: 'Agrandir à 20 mm', fn: () => { e.l = 20; e.h = 20; } }); }
          if (!e.texte || /COMPL[ÉE]TER/i.test(e.texte)) { qrs++; ajout('erreur', `${P}QR code sans adresse.`, e.id, ip); }
        }
      }
    });
    if (roustel && !roustelDisponible()) ajout('avert', 'Police Roustel introuvable : les accroches s’affichent avec une police de remplacement. Installez-la sur le Mac ou déposez son fichier dans kit-marque/polices puis relancez construire-assets.py.');
    if (!marge) ajout('ok', `Textes et logos dans la zone de sécurité (${m} mm).`);
    if (!perdus) ajout('ok', `Aplats prolongés dans les fonds perdus (${d.fondsPerdus} mm).`);
    if (f.pli && !pli) ajout('ok', 'Aucun texte sur le pli.');
    if (horsVoulu && GEN.schemaDe(d.generation).or) ajout('info', `Or des cartes de vœux (jeu « ${GEN.schemaDe(d.generation).nom} ») : hors palette du GIP, repris de vos cartes 2025 et 2026. Pour l’impression, demandez à l’imprimeur un or en quadrichromie ou une dorure.`);
    else if (horsVoulu) ajout('info', `Couleurs hors charte choisies volontairement (jeu « ${GEN.schemaDe(d.generation).nom} »). Pour revenir à la palette du GIP : Style › Couleurs de la charte.`);
    else if (!couleursHors) ajout('ok', 'Couleurs conformes à la palette.');
    if (!typo) ajout('ok', 'Typographie : aucune règle DELCOM enfreinte détectée.');
    if (!contrastes) ajout('ok', 'Contrastes de lecture suffisants (mesurés sur le fond réel).');
    if (!petites) ajout('ok', `Tailles de texte ≥ ${REGLES.tailleTexteMin} pt.`);
    if (!deborde) ajout('ok', 'Aucun texte ne dépasse de son cadre.');
    if (GEN.pagesMax(d.format) && fmt().fp !== 0 && d.pages.length > 1 && d.pages.length % 2) ajout('info', `${d.pages.length} pages : à l’impression recto verso, le dernier verso restera blanc.`);
    if (d.generation) for (const [k, nomL] of [['chiffres', 'Chiffres clés'], ['programme', 'Programme'], ['modules', 'Programme de la formation'], ['atouts', 'Points forts'], ['sessions', 'Prochaines sessions']]) {   // listes plus longues que ce que la mise en page affiche
      const vus = d.pages.flatMap(pg => pg.elements.filter(e => e.gen && !e.pref && e.liste === k && !e.cache)), total = GEN.lignesHtml((d.params || {})[k]).length;
      const montre = vus.length ? Math.max(...vus.map(e => e.rang)) + 1 : 0, reste = total - montre;
      if (montre && reste > 0) ajout('info', `${nomL} : ${reste} ligne${reste > 1 ? 's' : ''} de la liste non affichée${reste > 1 ? 's' : ''}. Cette mise en page en montre ${montre} au plus dans ce format ; les autres restent enregistrées.`, vus[0].id, d.pages.findIndex(pg => pg.elements.includes(vus[0])), k === 'modules' && GEN.FICHE.pagesDe(d.params || {}) === 1 ? { lib: 'Passer en recto verso', fn: () => recomposer({ fichePages: 2, ficheRV: true }) } : null);
    }
    if (d.generation && fmt().type === 'fiche') {   // rubriques remplies que la fiche n'affiche pas
      const caches = GEN.FICHE.nonMontres(d.params || {}, d.pages.flatMap(pg => pg.elements)).map(GEN.FICHE.nomChamp), n = GEN.FICHE.pagesDe(d.params || {}), vers = n === 1 ? 2 : 4;
      if (caches.length) ajout('avert', `Rubriques remplies mais non affichées, faute de place : ${caches.join(', ').toLowerCase()}. ` + (n < 4 ? '' : 'Raccourcissez les textes ou choisissez une autre mise en page.'), null, 0, n < 4 ? { lib: n === 1 ? 'Passer en recto verso' : 'Passer à 4 pages', fn: () => recomposer({ fichePages: vers, ficheRV: true }) } : null);
      const C = completude(d.params || {}); if (C.manque.length) ajout('info', `Qualiopi, indicateur 1 : ${C.manque.map(([k]) => k.toLowerCase()).join(', ')} à compléter.`);
      if (n === 4) ajout('info', 'Fiche de 4 pages : à imprimer en A3 plié en deux, ou en deux feuilles recto verso.');
    }
    if (d.generation && fmt().type === 'catalogue') GEN.formationsDe(d.params || {}).forEach((F, i) => {
      const ip = 2 + i, pg = d.pages[ip]; if (!pg) return; const caches = GEN.FICHE.nonMontres(F, pg.elements, 'fo' + i + '.').map(GEN.FICHE.nomChamp);
      if (caches.length) ajout('info', `Formation ${i + 1} : rubriques remplies mais non affichées, faute de place : ${caches.join(', ').toLowerCase()}.`, null, ip);
    });
    exemples.forEach((L, ip) => { if (L && L.length) ajout('avert', `Page ${ip + 1} : ${L.length} texte${L.length > 1 ? 's' : ''} d’exemple à remplacer ou à supprimer (${L.slice(0, 4).map(e => nomElement(e) || 'texte').join(', ')}${L.length > 4 ? '…' : ''}).`, L[0].id, ip); });
    if (!resol) ajout('ok', `Photos à ${fmt().dpiMin || REGLES.resolutionMin} dpi effectifs ou plus.`);
    if (nLogos && !logos) ajout('ok', 'Logos en couleur sur fond clair.');
    if (nQr && !qrs) ajout('ok', 'QR codes contrastés et de taille suffisante.');

    const ordreNiv = { erreur: 0, avert: 1, info: 2, ok: 3 };
    res.sort((a, b) => ordreNiv[a.niv] - ordreNiv[b.niv]);
    const appliquer = (fixes) => { memoriser(); fixes.forEach(fx => { try { fx.fn(); } catch (err) { console.error(err); } }); toutRendre(); };
    const corrections = res.filter(r => r.fix && r.niv !== 'ok');
    const ul = el('ul', {}, res.map(r => el('li', { class: r.niv }, r.msg,
      r.id ? el('span', {}, ' ', el('a', { onclick: () => selectionner(r.id, r.page || 0) }, 'voir')) : null,
      r.fix ? el('span', {}, ' ', el('a', { class: 'corriger', onclick: () => appliquer([r.fix]) }, r.fix.lib)) : null)));
    const z = $('#controles'); z.innerHTML = '';
    const nE = res.filter(r => r.niv === 'erreur').length, nA = res.filter(r => r.niv === 'avert').length;
    ajouterA(z, el('p', { class: 'bilan ' + (nE ? 'erreur' : nA ? 'avert' : 'ok') }, nE + nA === 0 ? '✓ Visuel conforme à la charte.' : `${nE ? nE + ' erreur' + (nE > 1 ? 's' : '') : ''}${nE && nA ? ', ' : ''}${nA ? nA + ' point' + (nA > 1 ? 's' : '') + ' d’attention' : ''}`),
      corrections.length > 1 ? el('button', { class: 'btn plein large', onclick: () => appliquer(corrections.map(r => r.fix)) }, `Tout corriger (${corrections.length})`) : null, ul);
    dernierBilan = { erreurs: nE, averts: nA, corrections };
    const badge = $('#badge-charte');
    if (badge) { badge.className = 'badge ' + (nE ? 'erreur' : nA ? 'avert' : 'ok'); badge.textContent = nE + nA === 0 ? '✓ Charte respectée' : `Charte : ${nE + nA} point${nE + nA > 1 ? 's' : ''} à voir`; }
  }
  /* Choisit la couleur de texte la plus lisible sur le fond mesuré ; à défaut, pose le texte sur un cartouche */
  function corrigerContraste(e, ech, seuil, fautive) {
    const candidats = ['blanc', 'bleu', 'bleu-nuit', 'noir-texte'].map(c => [c, contrasteSur(hex(c), ech)]).sort((a, b) => b[1] - a[1]);
    const garder = candidats.find(([c, r]) => r >= seuil && c !== 'noir-texte' ) || candidats[0];
    const cible = garder[1] >= seuil ? garder[0] : null;
    if (cible) {
      const h = hex(cible);
      if (hex(e.couleur) === fautive) { e.couleur = cible; delete e.degrade; }
      if (hex(e.accent || 'orange') === fautive && e.accentStyle !== 'surligne') e.accent = cible === 'blanc' ? 'orange-clair' : cible;
      const t = document.createElement('div'); t.innerHTML = e.html || '';
      t.querySelectorAll('span[data-c]').forEach(sp => { if (hex(sp.dataset.c) === fautive) sp.dataset.c = cible; });
      e.html = t.innerHTML;
      if (contrasteSur(hex(e.accent || 'orange'), ech) < seuil && e.accentStyle !== 'surligne' && /<mark/.test(e.html)) e.accent = lum(h) > 0.5 ? 'orange-clair' : 'bleu';
    } else {
      const clair = lum(hex(e.couleur)) > 0.4;
      e.fond = clair ? 'bleu-nuit' : 'blanc'; e.arrondi = e.arrondi || 2; e.marge = e.marge || 1.5;
    }
  }
  /* Glisse un cartouche blanc arrondi sous un logo */
  function cartoucheBlanc(pg, e) {
    const b = boite(e), p = Math.max(2, (b.x2 - b.x) * 0.12), i = pg.elements.indexOf(e);
    pg.elements.splice(i, 0, FB.F({ x: Math.round((b.x - p) * 10) / 10, y: Math.round((b.y - p) * 10) / 10, l: Math.round((b.x2 - b.x + 2 * p) * 10) / 10, h: Math.round((b.y2 - b.y + 2 * p) * 10) / 10, fond: 'blanc', arrondi: Math.min(4, p), nom: 'Cartouche du logo' }));
  }

  /* ================= Exports ================= */
  function pageExport(pg, mode) {
    // mode : 'imprimeur' (fonds perdus), 'fini' (rogné), 'traits' (fonds perdus + traits de coupe)
    const f = fmt(), b = etat.doc.fondsPerdus, M = 10;
    const page = rendrePage(pg, {});
    let W, H, ox, oy;
    if (mode === 'fini') { W = f.l; H = f.h; ox = -b; oy = -b; }
    else if (mode === 'traits') { W = f.l + 2 * b + 2 * M; H = f.h + 2 * b + 2 * M; ox = M; oy = M; }
    else { W = f.l + 2 * b; H = f.h + 2 * b; ox = 0; oy = 0; }
    Object.assign(page.style, { position: 'absolute', left: ox + 'mm', top: oy + 'mm' });
    const feuille = el('div', { class: 'feuille', style: { width: W + 'mm', height: H + 'mm', background: '#fff' } }, page);
    if (mode === 'traits') {
      const e = 0.25 * PT, L = M - 2; // trait de 0,25 pt, longueur 8 mm, décalé de 2 mm + fonds perdus
      const xs = [M + b, M + b + f.l], ys = [M + b, M + b + f.h];
      for (const x of xs) for (const y of ys) {
        const gauche = x === xs[0], haut = y === ys[0];
        feuille.append(el('div', { class: 'trait', style: { left: (gauche ? 0 : x + b + 2) + 'mm', top: (y - e / 2) + 'mm', width: (gauche ? L - b + 2 - 2 : L - b) + 'mm', height: e + 'mm' } }));
        feuille.append(el('div', { class: 'trait', style: { top: (haut ? 0 : y + b + 2) + 'mm', left: (x - e / 2) + 'mm', height: (haut ? L - b + 2 - 2 : L - b) + 'mm', width: e + 'mm' } }));
      }
      if (f.pli) for (const y of [0, H - (M - 2)]) feuille.append(el('div', { class: 'trait', style: { left: (M + b + f.pli) + 'mm', top: y + 'mm', height: (M - 2 - b + 2) + 'mm', width: e + 'mm', background: 'none', borderLeft: `${e}mm dashed #000` } }));
    }
    return { feuille, W, H };
  }

  async function exporterPdf(mode) {
    const zi = $('#zone-impression'); zi.innerHTML = '';
    let W, H;
    for (const pg of etat.doc.pages) { const r = pageExport(pg, mode); W = r.W; H = r.H; zi.append(r.feuille); }
    $('#format-impression').textContent = `@page{size:${W}mm ${H}mm;margin:0}`;
    await document.fonts.ready;
    const imgs = [...zi.querySelectorAll('img')]; await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    if (window.gipMesure) window.gipMesure('impression', 'pdf ' + mode + ' · ' + etat.doc.format, etat.doc.pages.length);
    setTimeout(() => { window.print(); }, 150);
  }
  window.addEventListener('afterprint', () => { $('#zone-impression').innerHTML = ''; });

  function fenetrePdf() {
    const f = fmt(), b = etat.doc.fondsPerdus;
    let mode = 'imprimeur';
    const opt = (v, t, d) => el('label', { class: 'champ', style: { display: 'flex', gap: '8px' } }, el('input', { type: 'radio', name: 'mode', checked: v === mode, onchange: () => mode = v }), el('span', { style: { color: 'inherit', fontSize: '13px' } }, el('b', {}, t), el('br'), el('small', { class: 'note' }, d)));
    ouvrirFenetre('Exporter en PDF', el('div', {}, rappelCharte(),
      opt('imprimeur', `Pour l’imprimeur : ${f.l + 2 * b} × ${f.h + 2 * b} mm`, `Format fini + ${b} mm de fonds perdus de chaque côté. C’est le format de vos fichiers « aplat » actuels.`),
      opt('traits', 'Pour l’imprimeur, avec traits de coupe', 'Ajoute une marge de 10 mm avec les traits de coupe (et de pli pour le dépliant).'),
      opt('fini', `Format fini : ${f.l} × ${f.h} mm`, 'Sans fonds perdus : pour l’envoi par mail ou l’impression au bureau.'),
      el('div', { class: 'note', style: { background: '#F4F5FA', padding: '10px', borderRadius: '6px', margin: '10px 0' } },
        el('b', {}, 'Dans la fenêtre d’impression qui va s’ouvrir : '), el('br'),
        '1. Destination : « Enregistrer au format PDF ».', el('br'),
        '2. Marges : « Aucune ». Échelle : 100 %.', el('br'),
        '3. Cochez « Graphiques d’arrière-plan » (Chrome) ou « Imprimer les arrière-plans » (Safari).', el('br'),
        'Le PDF obtenu est en RVB avec les textes vectoriels. Pour un fichier CMJN, ouvrez-le dans Illustrator puis Fichier > Mode colorimétrique du document > CMJN.'),
      el('button', { class: 'btn plein', onclick: () => { fen.close(); exporterPdf(mode); } }, 'Ouvrir la fenêtre d’impression')));
  }

  async function exporterPng(indexPage, cible) {
    const f = fmt(), b = etat.doc.fondsPerdus;
    const { feuille, W } = pageExport(etat.doc.pages[indexPage], cible.fp ? 'imprimeur' : 'fini');
    const hote = el('div', { style: { position: 'fixed', left: '-100000px', top: 0 } }, feuille);
    document.body.append(hote);
    try {
      await document.fonts.ready;
      const largeurPx = cible.px || Math.round(W / 25.4 * cible.dpi);
      const ratio = (largeurPx + 0.4) / (feuille.getBoundingClientRect().width || W * PX);
      const url = await htmlToImage.toPng(feuille, { pixelRatio: ratio, cacheBust: false, backgroundColor: '#ffffff' });
      if (window.gipMesure) window.gipMesure('telechargement', 'png ' + cible.suffixe + ' · ' + etat.doc.format, 1);
      const a = el('a', { href: url, download: `${nomFichier()}-p${indexPage + 1}-${cible.suffixe}.png` }); document.body.append(a); a.click(); a.remove();
    } catch (err) { alerteDouce('Export PNG impossible : ' + err.message); }
    finally { hote.remove(); }
  }
  function fenetrePng() {
    const cibles = [
      { t: 'Mail · 1200 px de large', d: 'À insérer dans un mail (affiché net sur écran Retina à 600 px).', px: 1200, suffixe: 'mail' },
      { t: 'Mail · 600 px de large', d: 'Fichier plus léger, affichage standard.', px: 600, suffixe: 'mail600' },
      { t: 'Impression 300 dpi, format fini', d: 'Image haute définition sans fonds perdus.', dpi: 300, suffixe: '300dpi' },
      { t: 'Impression 300 dpi, avec fonds perdus', d: 'Pour un imprimeur qui accepte une image.', dpi: 300, fp: true, suffixe: '300dpi-fp' }
    ];
    const fx = fmt();
    if (fx.px) { cibles.length = 0; cibles.push({ t: `Taille native · ${fx.px} px de large`, d: 'Taille prévue pour ce support.', px: fx.px, suffixe: fx.px + 'px' },
      { t: `Double définition · ${fx.px * 2} px de large`, d: 'Pour les écrans à haute densité.', px: fx.px * 2, suffixe: (fx.px * 2) + 'px' },
      { t: 'Léger · 600 px de large', d: 'Pour un aperçu ou un mail très léger.', px: 600, suffixe: '600px' }); }
    let page = etat.page;
    const selPage = champSelect('Page', Object.fromEntries(etat.doc.pages.map((pg, i) => [i, `Page ${i + 1} · ${pg.libelle || fmt().libellesPages[i] || ''}`])), String(page), (v) => page = +v);
    ouvrirFenetre('Exporter en image PNG', el('div', {}, rappelCharte(), selPage, cibles.map(c => el('button', { class: 'btn', style: { display: 'block', width: '100%', textAlign: 'left', marginBottom: '8px' }, onclick: async (ev) => { ev.target.closest('button').disabled = true; await exporterPng(page, c); fen.close(); } }, el('b', {}, c.t), el('br'), el('small', { class: 'note' }, c.d)))));
  }
  function rappelCharte() {
    const b = dernierBilan; if (!b.erreurs && !b.averts) return el('p', { class: 'bilan ok' }, '✓ Visuel conforme à la charte.');
    return el('p', { class: 'bilan ' + (b.erreurs ? 'erreur' : 'avert') }, `Avant d’exporter : ${b.erreurs} erreur(s) et ${b.averts} point(s) d’attention dans les contrôles de la charte. `,
      el('a', { class: 'lien', onclick: () => { fen.close(); $('#controles').scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 'Voir la liste'));
  }
  const nomFichier = () => (texteBrut(etat.doc.params.titre || 'visuel').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'visuel') + '-' + etat.doc.format;
  function alerteDouce(msg) { ouvrirFenetre('Information', el('p', {}, msg)); }

  /* ================= Projet : enregistrer / ouvrir ================= */
  function enregistrer() {
    if (etat.projet) { telecharger(emballer(etat.projet), slug(etat.projet.nom) + '.projet.json'); toast('Fichier du projet téléchargé (tous les supports). Le projet reste aussi enregistré dans l’outil.'); return; }
    const blob = new Blob([JSON.stringify(etat.doc, null, 1)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: nomFichier() + '.json' }); document.body.append(a); a.click(); a.remove();
  }
  function ouvrir() {
    const f = $('#f-projet'); f.value = '';
    f.onchange = () => { const rd = new FileReader(); rd.onload = () => { try { const d = JSON.parse(rd.result); if (d.type === 'projet-atelier-gip') { importerProjet(d).then(P => { if (P) { ouvrirSupport(P, P.supports[0], true); fenetreTableau(); } }); return; } if (d.type === 'banque-atelier-gip') throw new Error('c’est une sauvegarde de la banque d’images : ouvrez-la depuis « Banque d’images »'); if (!d.pages || !G.FORMATS[d.format]) throw new Error('fichier non reconnu'); sortirProjet(); memoriser(); corrigerBloc(d); etat.doc = d; etat.page = 0; etat.selection = null; ajusterZoom(); toutRendre(); } catch (e) { alerteDouce('Ce fichier n’est pas un projet de l’atelier (' + e.message + ').'); } }; rd.readAsText(f.files[0]); };
    f.click();
  }

  /* ================= Zoom ================= */
  function ajusterZoom() {
    const f = fmt(), b = etat.doc.fondsPerdus, zone = $('#zone-travail');
    const zl = (zone.clientWidth - 60) / ((f.l + 2 * b) * PX), zh = (zone.clientHeight - 110 - (barreTexte.hidden ? 0 : barreTexte.offsetHeight)) / ((f.h + 2 * b) * PX);
    etat.zoom = Math.max(0.1, Math.min(2, Math.min(zl, zh)));
  }
  $('#b-zoom-plus').onclick = () => { etat.zoom = Math.min(3, etat.zoom * 1.2); rendrePlan(); };
  $('#b-zoom-moins').onclick = () => { etat.zoom = Math.max(0.1, etat.zoom / 1.2); rendrePlan(); };
  $('#b-zoom-ajuster').onclick = () => { ajusterZoom(); rendrePlan(); };
  // Menu « Support et affichage » : s'ouvre sous son bouton, se ferme au clic ailleurs ou avec Échap
  const menuVue = $('#barre-pages');
  $('#b-vue').onclick = (ev) => {
    ev.stopPropagation();
    if (menuVue.classList.toggle('ouvert')) { const r = $('#b-vue').getBoundingClientRect(); menuVue.style.left = Math.max(8, Math.min(r.left, innerWidth - menuVue.offsetWidth - 8)) + 'px'; menuVue.style.top = (r.bottom + 6) + 'px'; }
  };
  document.addEventListener('pointerdown', (ev) => { if (menuVue.classList.contains('ouvert') && !menuVue.contains(ev.target) && !ev.target.closest('#b-vue')) menuVue.classList.remove('ouvert'); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') menuVue.classList.remove('ouvert'); });
  // ⌘ / Ctrl + molette : zoom autour du pointeur
  $('#zone-travail').addEventListener('wheel', (ev) => {
    if (!(ev.ctrlKey || ev.metaKey) || etat.recadrage) return;
    ev.preventDefault();
    const zone = $('#zone-travail'), r = zone.getBoundingClientRect(), ancien = etat.zoom;
    const nz = Math.max(0.1, Math.min(3, ancien * Math.exp(-ev.deltaY * 0.002))); if (Math.abs(nz - ancien) < 1e-3) return;
    const px = ev.clientX - r.left + zone.scrollLeft, py = ev.clientY - r.top + zone.scrollTop;
    etat.zoom = nz; rendrePlan();
    zone.scrollLeft = px * nz / ancien - (ev.clientX - r.left); zone.scrollTop = py * nz / ancien - (ev.clientY - r.top);
  }, { passive: false });
  $('#c-reperes').onchange = (ev) => document.body.classList.toggle('sans-reperes', !ev.target.checked);

  /* ================= Stockage durable : banque d'images et projets (IndexedDB du navigateur) =================
     Les images pèsent trop lourd pour le stockage simple du navigateur : elles vont dans une base IndexedDB, comme les
     projets. Cette base appartient à Chrome sur ce poste : « Exporter » en fait une copie dans un fichier. */
  const BD = (() => {
    let base = null;
    const ouvrirBase = () => base || (base = new Promise((res, rej) => {
      let r; try { r = indexedDB.open('atelier-gip', 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => { const d = r.result; for (const s of ['images', 'projets']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const tx = async (magasin, mode, fn) => { const d = await ouvrirBase(); return new Promise((res, rej) => { const t = d.transaction(magasin, mode), q = fn(t.objectStore(magasin)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
    return { tous: (s) => tx(s, 'readonly', st => st.getAll()), cles: (s) => tx(s, 'readonly', st => st.getAllKeys()), lire: (s, id) => tx(s, 'readonly', st => st.get(id)), ecrire: (s, v) => tx(s, 'readwrite', st => st.put(v)), supprimer: (s, id) => tx(s, 'readwrite', st => st.delete(id)) };
  })();
  let alerteBase = false;
  const pannesBase = (err) => { if (!alerteBase) toast('Le stockage du navigateur est indisponible : la banque d’images et les projets ne seront pas conservés. Utilisez « Enregistrer ».', 8000); alerteBase = true; console.warn(err); };
  const telecharger = (objet, nom) => { const blob = new Blob([JSON.stringify(objet)], { type: 'application/json' }), a = el('a', { href: URL.createObjectURL(blob), download: nom }); document.body.append(a); a.click(); a.remove(); };
  const lireJson = (cb) => { const f = $('#f-projet'); f.value = ''; f.onchange = () => { const rd = new FileReader(); rd.onload = () => { try { cb(JSON.parse(rd.result)); } catch (e) { alerteDouce('Ce fichier n’a pas pu être lu : ' + e.message); } }; if (f.files[0]) rd.readAsText(f.files[0]); }; f.click(); };
  const identifiant = (pre) => pre + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const dateCourte = (iso) => { try { return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };
  const sansAccent = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* ================= Banque d'images =================
     Toute image importée y est rangée (une seule copie), avec une vignette, des mots-clés et un favori. Les photos du kit
     et de vos supports y figurent aussi : leurs mots-clés et favoris sont enregistrés à part (fiches « ref »). */
  let BANQUE = [];                                   // images importées : { id, nom, src, mini, w, h, detouree, tags, favori, ajoute }
  let REFS = {};                                     // mots-clés et favoris des photos du kit et des supports
  const signature = (src) => src.length + ':' + src.slice(-90);
  async function chargerBanque() {
    try { const tout = await BD.tous('images'); BANQUE = tout.filter(x => x.src).sort((a, b) => (b.ajoute || '').localeCompare(a.ajoute || '')); REFS = Object.fromEntries(tout.filter(x => x.ref).map(x => [x.ref, x])); }
    catch (e) { pannesBase(e); }
  }
  function vignette(src, max = 360) {
    return new Promise((ok) => { const im = new Image(); im.onerror = () => ok(null);
      im.onload = () => { try { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); ok(cv.toDataURL('image/webp', 0.8)); } catch (e) { ok(null); } };
      im.src = src; });
  }
  /* Range une image dans la banque (sans doublon). Rend sa fiche tout de suite ; la vignette et l'écriture suivent. */
  function versBanque(info, extra) {
    if (!info || !info.src) return null;
    const sig = signature(info.src), deja = BANQUE.find(x => signature(x.src) === sig); if (deja) return deja;
    const x = Object.assign({ id: identifiant('bq'), nom: info.nom || 'Image', src: info.src, mini: null, w: info.w, h: info.h, detouree: !!info.detouree, tags: [], favori: false, ajoute: new Date().toISOString() }, extra);
    BANQUE.unshift(x);
    x.pret = vignette(x.src).then(m => { x.mini = m; const y = Object.assign({}, x); delete y.pret; return BD.ecrire('images', y); }).catch(pannesBase);
    return x;
  }
  const majBanque = (x) => { const y = Object.assign({}, x); delete y.pret; return BD.ecrire('images', y).catch(pannesBase); };
  const majRef = (cle, modif) => { const r = REFS[cle] = Object.assign({ id: 'ref:' + cle, ref: cle, tags: [], favori: false }, REFS[cle], modif); return BD.ecrire('images', r).catch(pannesBase); };
  /* Toutes les images disponibles, sous une même forme : { cle, nom, src, mini, detouree, tags, favori, origine, x } */
  const TAGS_KIT = (cle) => { const t = []; for (const [d, L] of Object.entries(GEN.PHOTOS)) if (L.includes(cle) && d !== 'defaut') t.push(d === 'dava' ? 'VAE' : d.toUpperCase()); return t; };
  function catalogue() {
    const ref = (cle) => REFS[cle] || {};
    return [
      ...BANQUE.map(x => ({ cle: x.id, nom: x.nom, src: x.src, mini: x.mini || x.src, w: x.w, h: x.h, detouree: x.detouree, tags: x.tags || [], favori: !!x.favori, origine: 'banque', x })),
      ...A.photos.map(p => ({ cle: p.nom, nom: p.nom, src: p.src, mini: p.src, w: p.w, h: p.h, detouree: p.detouree !== false, tags: [...TAGS_KIT(p.nom), ...(ref(p.nom).tags || [])], favori: !!ref(p.nom).favori, origine: 'kit' })),
      ...MEDIAS.filter(p => p.role === 'photo').map(p => ({ cle: p.id, nom: p.nom || p.id, src: p.src, mini: p.src, w: p.w, h: p.h, detouree: p.detouree !== false, tags: [...TAGS_KIT(p.id), ...(ref(p.id).tags || [])], favori: !!ref(p.id).favori, origine: 'supports' }))];
  }
  const FILTRES_BANQUE = { tout: 'Toutes les images', banque: 'Mes images importées', favoris: 'Favoris ★', detourees: 'Détourées', pleines: 'Photos pleines', kit: 'Photos du kit', supports: 'Photos de mes supports' };
  function filtrerCatalogue(L, f) {
    const mots = sansAccent(f.texte).split(/\s+/).filter(Boolean);
    return L.filter(i => (f.filtre === 'tout' || !f.filtre || (f.filtre === 'favoris' ? i.favori : f.filtre === 'detourees' ? i.detouree : f.filtre === 'pleines' ? !i.detouree : i.origine === f.filtre))
      && (!f.tag || i.tags.some(t => sansAccent(t) === sansAccent(f.tag)))
      && mots.every(m => sansAccent(i.nom + ' ' + i.tags.join(' ')).includes(m)));
  }
  const tousLesTags = (L) => { const n = {}; for (const i of L) for (const t of i.tags) n[t] = (n[t] || 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]); };
  /* Barre de recherche commune à la banque et au choix d'une photo */
  function barreBanque(f, rendre, L) {
    const champ = el('input', { type: 'search', placeholder: 'Rechercher par nom ou mot-clé…', class: 'recherche' }); champ.value = f.texte || '';
    champ.addEventListener('input', () => { f.texte = champ.value; clearTimeout(champ.t); champ.t = setTimeout(() => rendre(true), 140); });
    const sel = el('select', { onchange: (ev) => { f.filtre = ev.target.value; rendre(); } }, Object.entries(FILTRES_BANQUE).map(([k, n]) => el('option', { value: k, selected: (f.filtre || 'tout') === k }, n)));
    const tags = tousLesTags(L).slice(0, 24);
    return el('div', { class: 'barre-banque' }, el('div', { class: 'ligne-recherche' }, champ, sel),
      tags.length ? el('div', { class: 'puces tags' }, tags.map(t => el('button', { class: 'puce' + (f.tag === t ? ' actif' : ''), onclick: () => { f.tag = f.tag === t ? '' : t; rendre(); } }, t))) : null);
  }
  const carteImage = (i, actif, onclick) => el('button', { class: 'carte-image' + (actif ? ' actif' : ''), title: i.nom + (i.tags.length ? ' · ' + i.tags.join(', ') : ''), onclick },
    el('img', { src: i.mini, alt: '', loading: 'lazy' }), i.favori ? el('i', { class: 'etoile' }, '★') : null, el('span', {}, (i.nom || '').slice(0, 22)));
  async function importerDansBanque(fichiers) {
    const images = [...fichiers].filter(f => /^image\//.test(f.type)); let n = 0;
    for (const file of images) { try { const x = versBanque(await lireImage(file)); if (x) { n++; await x.pret; } } catch (e) { toast(`« ${file.name} » n’a pas pu être lue.`); } }
    return n;
  }
  /* Fenêtre « Banque d'images » : ranger, retrouver, étiqueter, réutiliser */
  function fenetreBanque() {
    terminerEdition();
    const f = { texte: '', filtre: 'tout', tag: '' }; let choisie = null;
    const corps = el('div', { class: 'banque' }), zoneGrille = el('div', {}), zoneFiche = el('div', { class: 'fiche-image' });
    const multi = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
    multi.onchange = async () => { const n = await importerDansBanque(multi.files); toast(n ? `${n} image${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''} à la banque.` : 'Aucune image ajoutée.'); rendre(); };
    const utiliser = (i) => {
      memoriser();
      const p = i.origine === 'banque' ? ajouterImageProjet({ src: i.src, w: i.w, h: i.h, nom: i.nom, detouree: i.detouree }) : { id: i.cle, detouree: i.detouree };
      const sel = etat.selection && trouver(etat.selection), cible = sel && sel.e.type === 'image' ? sel.e : pageCourante().elements.find(e => e.type === 'image' && e.champ === 'photo' && !e.cache);
      if (cible) remplacerPhoto(cible, p); else { const fx = fmt(); poserImage(photo(p.id), etat.page, fx.l / 2, fx.h / 2); }
      fen.close(); toutRendre(); toast(cible ? 'Photo remplacée sur le visuel.' : 'Image posée sur le visuel.');
    };
    function fiche() {
      zoneFiche.innerHTML = ''; const i = choisie && catalogue().find(x => x.cle === choisie);
      if (!i) { zoneFiche.append(el('p', { class: 'note' }, 'Cliquez sur une image pour la renommer, lui donner des mots-clés, la marquer en favori ou l’utiliser dans le visuel.')); return; }
      const perso = i.origine === 'banque', nom = el('input', { type: 'text', disabled: !perso || null }); nom.value = i.nom;
      nom.addEventListener('change', () => { i.x.nom = nom.value.trim() || 'Image'; majBanque(i.x); grille(); });
      const propres = perso ? (i.x.tags || []) : ((REFS[i.cle] || {}).tags || []), tg = el('input', { type: 'text', placeholder: 'apprentissage, atelier, portrait…' }); tg.value = propres.join(', ');
      tg.addEventListener('change', () => { const T = [...new Set(tg.value.split(/[,;]/).map(t => t.trim()).filter(Boolean))]; if (perso) { i.x.tags = T; majBanque(i.x); } else majRef(i.cle, { tags: T }); rendre(); });
      let sur = false;
      zoneFiche.append(el('img', { src: i.mini, alt: '' }),
        el('label', { class: 'champ' }, el('span', {}, 'Nom'), nom),
        el('label', { class: 'champ' }, el('span', {}, 'Mots-clés (séparés par des virgules)'), tg),
        el('p', { class: 'note' }, `${i.w || '?'} × ${i.h || '?'} px · ${i.detouree ? 'détourée' : 'photo pleine'} · ${FILTRES_BANQUE[i.origine]}` + (perso && i.x.ajoute ? ' · ajoutée le ' + dateCourte(i.x.ajoute) : '')),
        el('div', { class: 'ligne-boutons' },
          el('button', { class: 'btn plein', onclick: () => utiliser(i) }, 'Utiliser dans le visuel'),
          el('button', { class: 'btn', onclick: () => { if (perso) { i.x.favori = !i.x.favori; majBanque(i.x); } else majRef(i.cle, { favori: !i.favori }); rendre(); } }, i.favori ? '★ Retirer des favoris' : '☆ Favori'),
          perso ? champCase('Détourée (fond transparent)', i.detouree, (on) => { i.x.detouree = on; majBanque(i.x); rendre(); }) : null,
          perso ? el('button', { class: 'btn danger', onclick: (ev) => { if (!sur) { sur = true; ev.target.textContent = 'Confirmer la suppression'; return; } BANQUE.splice(BANQUE.indexOf(i.x), 1); BD.supprimer('images', i.x.id).catch(pannesBase); choisie = null; rendre(); } }, 'Supprimer de la banque') : null),
        perso ? el('p', { class: 'note' }, 'Supprimer une image de la banque ne la retire pas des visuels qui l’utilisent déjà.') : null);
    }
    function grille() {
      const L = filtrerCatalogue(catalogue(), f); zoneGrille.innerHTML = '';
      zoneGrille.append(el('p', { class: 'note' }, `${L.length} image${L.length > 1 ? 's' : ''}`), L.length ? el('div', { class: 'grille-banque' }, L.map(i => carteImage(i, i.cle === choisie, () => { choisie = i.cle; grille(); fiche(); })))
        : el('p', { class: 'note' }, 'Aucune image ne correspond à cette recherche.'));
    }
    function rendre(grilleSeule) {
      if (grilleSeule === true) { grille(); return; }
      corps.innerHTML = '';
      const depot = el('div', { class: 'zone-depot fine' }, el('b', {}, 'Glissez vos images ici'), el('span', {}, 'ou'), el('button', { class: 'btn plein', onclick: () => { multi.value = ''; multi.click(); } }, 'Importer des images…'));
      depot.addEventListener('dragover', (ev) => { ev.preventDefault(); depot.classList.add('survol'); }); depot.addEventListener('dragleave', () => depot.classList.remove('survol'));
      depot.addEventListener('drop', async (ev) => { ev.preventDefault(); ev.stopPropagation(); depot.classList.remove('survol'); const n = await importerDansBanque(ev.dataTransfer.files); toast(n ? `${n} image${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''} à la banque.` : 'Aucune image ajoutée.'); rendre(); });
      corps.append(multi, depot, barreBanque(f, rendre, catalogue()), el('div', { class: 'deux-zones' }, zoneGrille, zoneFiche),
        el('div', { class: 'ligne-boutons bas-banque' },
          el('button', { class: 'btn', onclick: () => telecharger({ type: 'banque-atelier-gip', version: 1, images: BANQUE.map(x => { const y = Object.assign({}, x); delete y.pret; return y; }), refs: Object.values(REFS) }, 'banque-images-gip.json') }, 'Exporter la banque (sauvegarde)…'),
          el('button', { class: 'btn', onclick: () => lireJson(async (d) => { if (d.type !== 'banque-atelier-gip') { alerteDouce('Ce fichier n’est pas une sauvegarde de la banque d’images.'); return; } let n = 0;
            for (const x of d.images || []) if (x.src && !BANQUE.some(y => signature(y.src) === signature(x.src))) { BANQUE.push(x); await BD.ecrire('images', x).catch(pannesBase); n++; }
            for (const r of d.refs || []) if (r.ref) await majRef(r.ref, { tags: r.tags || [], favori: !!r.favori });
            toast(`${n} image${n > 1 ? 's' : ''} reprise${n > 1 ? 's' : ''} de la sauvegarde.`); rendre(); }) }, 'Reprendre une sauvegarde…')),
        el('p', { class: 'note' }, 'La banque est conservée par Chrome sur ce Mac, pour cet outil : elle se retrouve d’un visuel et d’un projet à l’autre. Elle disparaît si vous effacez les données de navigation : exportez-la de temps en temps. Vérifiez les droits de vos images (licence, droit à l’image).'));
      grille(); fiche();
    }
    rendre(); ouvrirFenetre('Banque d’images', corps); fen.classList.add('grand');
  }

  /* ================= Projets : une fiche d'informations, plusieurs supports =================
     Un projet réunit une fiche (objectif, message, date, lieu, programme, chiffres, témoignage, images, coordonnées,
     partenaires) et les supports qui en sont tirés. Chaque support reste un visuel complet, modifiable à part ;
     corriger la fiche ne reporte sur les supports que les informations qui ont changé. */
  const OBJECTIFS = {
    evenement: { nom: 'Annoncer un événement', detail: 'Portes ouvertes, salon, réunion d’information, webinaire', supports: ['affiche-A3', 'flyer-A5', 'carton-DL', 'banniere-mail', 'ecran-16-9'] },
    dispositif: { nom: 'Présenter un dispositif', detail: 'CFA, DAVA, CAFOC, DABM, pôle Europe : qui, quoi, pour qui', supports: ['affiche-A3', 'depliant-A5', 'flyer-A5', 'kakemono', 'banniere-mail'] },
    formation: { nom: 'Promouvoir une formation', detail: 'Une formation, un parcours, une session à remplir', supports: ['fiche-A4', 'affiche-A4', 'flyer-A5', 'visuel-carre', 'banniere-mail'] },
    recrutement: { nom: 'Recruter', detail: 'Formateurs, apprentis, candidats, entreprises d’accueil', supports: ['affiche-A3', 'flyer-A5', 'visuel-carre', 'banniere-mail'] },
    bilan: { nom: 'Valoriser un bilan', detail: 'Résultats, chiffres de l’année, rapport d’activité', supports: ['livret-A5', 'affichette-A4-paysage', 'ecran-16-9', 'visuel-carre'] },
    autre: { nom: 'Autre communication', detail: 'Information générale, campagne, vœux', supports: ['affiche-A3', 'flyer-A5', 'banniere-mail'] }
  };
  /* Mises en page préférées selon l'objectif (dans l'ordre), par famille de format. Celles qui demandent un contenu
     absent de la fiche sont écartées ; deux supports d'un même projet évitent de reprendre la même. */
  const PREF = {
    evenement: { portrait: ['date', 'rendezvous', 'programme', 'evenement', 'cercles', 'bandeau', 'diagonale', 'vague'], paysage: ['p-date', 'p-programme', 'p-diagonale', 'p-photo', 'p-bloc'], banniere: ['b-date', 'b-diagonale', 'b-aplat'] },
    dispositif: { portrait: ['vague', 'fiche', 'chiffres', 'points', 'cercles', 'colonne', 'arche', 'cadre', 'clair'], paysage: ['p-bloc', 'p-chiffres', 'p-cercle', 'p-carte', 'p-clair'], banniere: ['b-aplat', 'b-cercle', 'b-chiffre', 'b-clair'] },
    formation: { portrait: ['fiche', 'points', 'pastille', 'carte', 'programme', 'cadre', 'portrait', 'bandeau'], paysage: ['p-carte', 'p-programme', 'p-cercle', 'p-bloc'], banniere: ['b-clair', 'b-date', 'b-cercle', 'b-aplat'] },
    recrutement: { portrait: ['typo', 'diagonale', 'portrait', 'temoignage', 'chiffre', 'pastille', 'pleine', 'bloc'], paysage: ['p-temoignage', 'p-diagonale', 'p-photo', 'p-bloc'], banniere: ['b-diagonale', 'b-aplat', 'b-chiffre'] },
    bilan: { portrait: ['chiffres', 'chiffre', 'editorial', 'mosaique', 'duo', 'trio', 'temoignage', 'cadre'], paysage: ['p-chiffres', 'p-mosaique', 'p-temoignage', 'p-cercle'], banniere: ['b-chiffre', 'b-cercle', 'b-aplat'] },
    autre: { portrait: ['vague', 'cadre', 'bloc', 'cercles', 'clair', 'bandeau', 'diagonale'], paysage: ['p-bloc', 'p-cercle', 'p-clair', 'p-photo'], banniere: ['b-aplat', 'b-clair', 'b-cercle'] }
  };
  const COUVERTURES = ['vague', 'arche', 'cercles', 'bloc', 'diagonale', 'clair', 'colonne', 'cadre', 'portrait', 'bandeau'];   // couvertures de livret et de dépliant : sobres
  const TEXTES_FICHE = ['titre', 'sousTitre', 'accroche', 'texte', 'public', 'date', 'lieu', 'programme', 'chiffres', 'citation', 'auteur'];
  const ficheVide = (d) => ({ nom: '', objectif: 'evenement', dispositif: d ? d.dispositif : 'gip', blocMarque: BLOC_RF,
    titre: '', sousTitre: '', accroche: '', texte: '', texteLong: '', points: '', public: '', date: '', lieu: '', programme: '', chiffres: '', citation: '', auteur: '',
    contact: null, site: null, qr: null, photo: null, photos: [], partenaires: [], partenairesMention: '', partenairesAlign: 'charte', partenairesPage: null, livretPages: 8 });
  const slug = (t) => sansAccent(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projet';
  const radical = (k) => k;   // la variété se joue entre supports de même famille (deux affiches, deux visuels paysage) : une affiche « Date » n'empêche pas un carton « Date »
  /* Fiche tirée d'un visuel existant (pour transformer un visuel isolé en projet) */
  function ficheDepuisDoc(doc) {
    const p = avecDoc(doc, () => recolter(doc)), F = ficheVide(doc);
    for (const k of TEXTES_FICHE) F[k] = texteBrut(p[k] || '').trim();
    F.contact = p.contact ?? null; F.site = p.site ?? null; F.qr = p.qr ?? null;
    F.photo = p.photo && p.photo.photo ? { photo: p.photo.photo, detouree: p.photo.detouree !== false } : null;
    F.photos = (p.photos || []).map(x => (x && x.photo ? { photo: x.photo, detouree: x.detouree !== false } : null));
    F.partenaires = JSON.parse(JSON.stringify(p.partenaires || [])); F.partenairesMention = p.partenairesMention || ''; F.partenairesAlign = p.partenairesAlign || 'charte';
    F.livretPages = p.livretPages || 8; F.nom = F.titre;
    return F;
  }
  /* Plan d'un livret d'après la fiche : les pages dont le contenu manque (chiffres, programme, témoignage) laissent
     la place à des pages de texte ; un contenu fourni mais absent du plan prend la place d'une page de texte. */
  function planProjet(F) {
    const a = { chiffres: !!(F.chiffres || '').trim(), programme: !!(F.programme || '').trim(), temoignage: !!(F.citation || '').trim() };
    const plan = GEN.planLivret({ livretPages: F.livretPages }).map((t, i) => (t in a && !a[t] ? (i % 2 ? 'texte' : 'texte-photo') : t));
    const nbPhotos = (F.photo ? 1 : 0) + (F.photos || []).filter(Boolean).length, nb = (t) => plan.filter(x => x === t).length;
    for (const k of Object.keys(a)) if (a[k] && !plan.includes(k)) {
      // la page cédée : d'abord une ouverture de partie, puis une page sans contenu dans la fiche, en gardant au moins une page de texte
      const cede = ['ouverture', !(F.points || '').trim() && 'points', nbPhotos < 2 && 'photos', nb('texte') > 1 && 'texte', nb('texte-photo') > 1 && 'texte-photo', 'points', 'photos'].find(t => t && plan.lastIndexOf(t) > 0);
      if (cede) plan[plan.lastIndexOf(cede)] = k;
    }
    return plan;
  }
  /* Contenu d'un support : la fiche, traduite pour ce format et cette mise en page */
  function paramsSupport(F, format, layout, graine) {
    const disp = G.DISPOSITIFS[F.dispositif] || G.DISPOSITIFS.gip, f = G.FORMATS[format], t = (k) => versHtml(F[k] || '');
    const texte = (layout === 'points' || layout === 'etapes') && (F.points || '').trim() ? F.points : (layout === 'editorial' && (F.texteLong || '').trim() ? F.texteLong : F.texte);
    const p = { dispositif: F.dispositif, blocMarque: F.blocMarque, titre: t('titre'), sousTitre: t('sousTitre'), accroche: t('accroche'), texte: versHtml(texte || ''), date: t('date'), public: t('public'),
      lieu: t('lieu'), chiffres: t('chiffres'), programme: t('programme'), citation: t('citation'), auteur: t('auteur'),
      contact: F.contact ?? disp.contact, site: F.site ?? disp.site, qr: F.qr ?? disp.qr,
      partenaires: JSON.parse(JSON.stringify(F.partenaires || [])), partenairesMention: F.partenairesMention || '', partenairesAlign: F.partenairesAlign || 'charte', partenairesPage: F.partenairesPage || null,
      photo: F.photo || { photo: GEN.photoParDefaut(F.dispositif, graine || 1), detouree: true }, photos: (F.photos || []).map(x => x || null) };
    if (f.type === 'livret') { p.livretPages = F.livretPages || 8; p.livretPlan = planProjet(F); }
    return p;
  }
  /* Mises en page pertinentes pour ce format et cette fiche, les meilleures d'abord */
  function candidatsDe(format, F) {
    const dispo = GEN.layoutsDe(format), fournis = new Set(contenuDe(paramsSupport(F, format))), fa = GEN.familleDe(format), f = G.FORMATS[format];
    const nbPhotos = (F.photo ? 1 : 0) + (F.photos || []).filter(Boolean).length;
    const ok = (k) => dispo[k] && (!dispo[k].besoin || fournis.has(dispo[k].besoin)) && (k !== 'points' || !!(F.points || '').trim()) && (k !== 'editorial' || !!(F.texteLong || '').trim()) && (!/mosaique|trio|duo/.test(k) || nbPhotos >= 2);
    if (f.type === 'livret' || f.type === 'depliant') { const L = COUVERTURES.filter(ok); if (L.length) return L; }
    const pref = (f.type === 'fiche' ? ['f-bandeau', 'f-dynamique', 'f-colonne', 'f-magazine', 'f-claire', 'f-photo'] : (PREF[F.objectif] || PREF.autre)[fa] || []).filter(ok);
    const fondes = Object.keys(dispo).filter(k => ok(k) && !pref.includes(k) && dispo[k].besoin), autres = Object.keys(dispo).filter(k => ok(k) && !pref.includes(k) && !dispo[k].besoin && k !== 'points' && k !== 'editorial');
    const L = [...pref, ...fondes, ...autres];
    return L.length ? L : [Object.keys(dispo)[0]];
  }
  /* Textes longs de la fiche posés dans les pages intérieures d'un livret */
  function garnir(doc, F) {
    if (G.FORMATS[doc.format].type !== 'livret') return;
    const long = (F.texteLong || '').trim(), pts = (F.points || '').trim(); let fait = false, touche = false;
    for (const pg of doc.pages) for (const e of pg.elements) {
      if (!e.gen || e.type !== 'texte' || !e.exemple) continue;
      if (long && !fait && e.nom === 'Texte de la page' && /^texte/.test(pg.modele || '')) { e.html = versHtml(long).replace(/(<br>){2,}/g, '<br><br>'); fait = touche = true; e.modifie = true; delete e.exemple; }
      else if (pts && e.nom === 'Points de l’encadré') { e.html = versHtml(pts.split(/\n+/).slice(0, 4).join('\n')); touche = true; e.modifie = true; delete e.exemple; }
    }
    if (touche) ajusterTextes(doc);
  }
  function docSupport(F, format, layout, variante, graine, images) {
    const v = { layout, schema: variante.schema || 'bleu', inv: !!variante.inv, degrade: variante.degrade || 'doux' };
    const doc = docGenere(format, paramsSupport(F, format, layout, graine), v, (images || []).slice());
    garnir(doc, F); return doc;
  }
  /* Choix d'une mise en page pour chaque format : celle demandée (choix[format]) sinon la première qui n'a pas déjà servi */
  function repartir(F, formats, choix, dejaPris) {
    const pris = new Set(dejaPris || []), res = {};
    for (const format of formats) {
      const C = candidatsDe(format, F); let k = choix && choix[format] && C.includes(choix[format]) ? choix[format] : null;
      if (!k) k = C.find(x => !pris.has(radical(x))) || C[0];
      pris.add(radical(k)); res[format] = k;
    }
    return res;
  }
  const suivant = (format, F, actuel) => { const C = candidatsDe(format, F), i = C.indexOf(actuel); return C[(i + 1) % C.length]; };

  /* ----- Conservation : une image n'est écrite qu'une fois par projet, même si elle sert dans huit supports ----- */
  function emballer(P) {
    const sources = [], rang = new Map();
    const ref = (im) => { const s = signature(im.src); if (!rang.has(s)) { rang.set(s, sources.length); sources.push(im.src); } return rang.get(s); };
    const leger = (L) => (L || []).filter(im => im && im.src).map(im => { const x = Object.assign({}, im, { ref: ref(im) }); delete x.src; return x; });
    return { type: 'projet-atelier-gip', version: 1, id: P.id, nom: P.nom, cree: P.cree, modifie: P.modifie, fiche: P.fiche, variante: P.variante, graine: P.graine, images: leger(P.images), sources,
      supports: P.supports.map(s => ({ id: s.id, format: s.format, doc: Object.assign({}, s.doc, { images: leger(s.doc.images) }) })) };
  }
  function deballer(o) {
    const src = o.sources || [], lourd = (L) => (L || []).map(im => { const x = Object.assign({}, im); if (!x.src && x.ref !== undefined) x.src = src[x.ref]; delete x.ref; return x; }).filter(x => x.src);
    const fiche = Object.assign(ficheVide(), o.fiche); if (!fiche.blocRF) { fiche.blocMarque = BLOC_RF; fiche.blocRF = 1; }
    return { id: o.id, nom: o.nom || 'Projet', cree: o.cree, modifie: o.modifie, fiche, variante: o.variante || { schema: 'bleu', degrade: 'doux' }, graine: o.graine || 1, images: lourd(o.images),
      supports: (o.supports || []).filter(s => s.doc && s.doc.pages && G.FORMATS[s.doc.format]).map(s => ({ id: s.id || identifiant('sup'), format: s.doc.format, doc: (d => (corrigerBloc(d), d))(Object.assign({}, s.doc, { images: lourd(s.doc.images) })) })) };
  }
  /* Index léger des projets (pour la liste) : dans le stockage simple, reconstruit depuis la base s'il manque */
  const lireIndex = () => { try { return JSON.parse(localStorage.getItem('atelier-gip-index') || '[]') || []; } catch (e) { return []; } };
  const ecrireIndex = (L) => { try { localStorage.setItem('atelier-gip-index', JSON.stringify(L)); } catch (e) { /* stockage indisponible */ } };
  const ligneIndex = (P) => ({ id: P.id, nom: P.nom, cree: P.cree, modifie: P.modifie, objectif: P.fiche.objectif, dispositif: P.fiche.dispositif, formats: P.supports.map(s => s.format) });
  async function indexProjets() {
    let L = lireIndex();
    try { const cles = await BD.cles('projets'); if (cles.length !== L.length || cles.some(k => !L.some(x => x.id === k))) { L = (await BD.tous('projets')).map(o => ligneIndex(deballer(o))); ecrireIndex(L); } } catch (e) { pannesBase(e); }
    return L.sort((a, b) => (b.modifie || '').localeCompare(a.modifie || ''));
  }
  let ecritureProjet = null, minuterieProjet = 0;
  function ecrireProjet(P) {
    const o = emballer(P), L = lireIndex().filter(x => x.id !== P.id); L.push(ligneIndex(P)); ecrireIndex(L);
    return (ecritureProjet = BD.ecrire('projets', o).catch(pannesBase));
  }
  function planifierProjet() { const P = etat.projet; if (!P) return; clearTimeout(minuterieProjet); minuterieProjet = setTimeout(() => { minuterieProjet = 0; ecrireProjet(P); }, 700); }
  function viderAttente() { if (minuterieProjet && etat.projet) { clearTimeout(minuterieProjet); minuterieProjet = 0; return ecrireProjet(etat.projet); } return ecritureProjet || Promise.resolve(); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') viderAttente(); });
  const pointerProjet = () => { try { if (etat.projet) localStorage.setItem('atelier-gip-courant', JSON.stringify({ projet: etat.projet.id, support: etat.support ? etat.support.id : null })); else localStorage.removeItem('atelier-gip-courant'); } catch (e) { /* stockage indisponible */ } };

  /* ----- Projet ouvert ----- */
  function ouvrirSupport(P, s, silencieux) {
    terminerEdition(); if (etat.projet && etat.projet !== P) viderAttente();
    etat.projet = P; etat.support = s; etat.doc = s.doc; etat.page = 0; etat.selection = null; historique.length = 0; refaire.length = 0;
    ajusterZoom(); toutRendre();
    if (!silencieux) toast(`Projet « ${P.nom} » : ${G.FORMATS[s.format].court || G.FORMATS[s.format].nom}.`);
  }
  /* Le visuel affiché redevient un visuel isolé (le projet reste enregistré) */
  function sortirProjet(copie) {
    if (!etat.projet) return; viderAttente(); const nom = etat.projet.nom;
    etat.projet = null; etat.support = null; pointerProjet(); historique.length = 0; refaire.length = 0;
    if (copie) { etat.doc = JSON.parse(JSON.stringify(etat.doc)); toutRendre(); }
    return nom;
  }
  /* Recompose un support hors écran : nouvelles informations (surcharge) ou nouvelle mise en page / couleurs (v) */
  function recomposerSupport(s, surcharge, v) {
    const d = s.doc; if (!d.generation) return false;
    avecDoc(d, () => {
      const p = Object.assign(recolter(d), surcharge || {}), vv = Object.assign({}, v || d.generation), nouvelles = GEN.pages(d.format, p, vv);
      reporterPages(d.pages, nouvelles);
      d.pages = nouvelles; d.params = Object.assign(d.params || {}, p); d.generation = vv; d.dispositif = p.dispositif || d.dispositif; d.blocMarque = p.blocMarque || d.blocMarque; d.sigPied = GEN.signaturePied(p);
      ajusterTextes(d);
    });
    return true;
  }
  const imagesVers = (P, s) => { const L = s.doc.images = s.doc.images || []; for (const im of P.images || []) if (!L.some(x => x.id === im.id)) L.push(im); };
  /* Reporte sur chaque support les informations de la fiche qui ont changé, et seulement celles-là */
  function appliquerFiche(P, F2) {
    const F1 = P.fiche; let n = 0;
    for (const s of P.supports) {
      if (!s.doc.generation) continue; imagesVers(P, s);
      const lay = s.doc.generation.layout, a = paramsSupport(F1, s.format, lay, P.graine), b = paramsSupport(F2, s.format, lay, P.graine), sur = {};
      for (const k of Object.keys(b)) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) sur[k] = b[k];
      if ('contact' in sur || 'site' in sur) sur.contactHtml = null;
      if (Object.keys(sur).length && recomposerSupport(s, sur)) n++;
    }
    P.fiche = F2; if ((F2.nom || '').trim()) P.nom = F2.nom.trim();
    return n;
  }
  function changerMiseEnPage(P, s, layout) {
    const d = s.doc; if (!d.generation) return;
    const a = paramsSupport(P.fiche, s.format, d.generation.layout, P.graine).texte, b = paramsSupport(P.fiche, s.format, layout, P.graine).texte;
    recomposerSupport(s, a !== b ? { texte: b } : null, Object.assign({}, d.generation, { layout }));
  }
  function ajouterSupport(P, format) {
    const pris = P.supports.map(s => radical((s.doc.generation || {}).layout || '')), lay = repartir(P.fiche, [format], null, pris)[format];
    const s = { id: identifiant('sup'), format, doc: docSupport(P.fiche, format, lay, P.variante, P.graine, P.images) };
    P.supports.push(s); if (window.gipMesure) window.gipMesure('support_ajoute', format); return s;
  }

  /* ----- Export groupé : toutes les pages de tous les supports en PNG, dans une archive ZIP (sans compression) ----- */
  const CRC = (() => { const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
    return (u) => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
  function archiveZip(fichiers) {
    const enc = new TextEncoder(), corps = [], central = []; let pos = 0;
    for (const f of fichiers) {
      const nom = enc.encode(f.nom), crc = CRC(f.u8), n = f.u8.length, h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nom.length, true);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nom.length, true); c.setUint32(42, pos, true);
      corps.push(h.buffer, nom, f.u8); central.push(c.buffer, nom); pos += 30 + nom.length + n;
    }
    const tc = central.reduce((s, b) => s + b.byteLength, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, fichiers.length, true); e.setUint16(10, fichiers.length, true); e.setUint32(12, tc, true); e.setUint32(16, pos, true);
    return new Blob([...corps, ...central, e.buffer], { type: 'application/zip' });
  }
  async function pngDe(doc, ip, largeurPx, fp) {
    const { feuille, W } = avecDoc(doc, () => pageExport(doc.pages[ip], fp ? 'imprimeur' : 'fini'));
    const hote = el('div', { style: { position: 'fixed', left: '-100000px', top: 0 } }, feuille); document.body.append(hote);
    try {
      await document.fonts.ready;
      const ratio = (largeurPx + 0.4) / (feuille.getBoundingClientRect().width || W * PX);
      const url = await htmlToImage.toPng(feuille, { pixelRatio: ratio, cacheBust: false, backgroundColor: '#ffffff' });
      return Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0));
    } finally { hote.remove(); }
  }
  /* qualite : 'apercu' (1200 px de large, ou la taille native des visuels d'écran) ou 'hd' (300 dpi, plafonné à 6000 px) */
  async function exporterLot(P, qualite, suivi) {
    const fichiers = [], vus = {}; let fait = 0; const total = P.supports.reduce((n, s) => n + s.doc.pages.length, 0);
    for (const s of P.supports) {
      const f = G.FORMATS[s.format], base = slug(P.nom) + '/' + s.format; vus[base] = (vus[base] || 0) + 1; const rad = base + (vus[base] > 1 ? '-' + vus[base] : '');
      const px = f.px ? f.px : (qualite === 'hd' ? Math.round(Math.min(6000, f.l / 25.4 * 300, 6000 * f.l / Math.max(f.l, f.h))) : Math.min(1200, Math.round(1200 * Math.min(1, f.l / f.h * 1.5))));
      for (let i = 0; i < s.doc.pages.length; i++) {
        if (suivi) suivi(++fait, total);
        fichiers.push({ nom: rad + (s.doc.pages.length > 1 ? '-p' + String(i + 1).padStart(2, '0') : '') + '.png', u8: await pngDe(s.doc, i, px, false) });
      }
    }
    if (window.gipMesure) window.gipMesure('telechargement', 'zip lot ' + (qualite === 'hd' ? 'haute définition' : 'aperçus'), fichiers.length);
    const a = el('a', { href: URL.createObjectURL(archiveZip(fichiers)), download: slug(P.nom) + '-' + (qualite === 'hd' ? 'haute-definition' : 'apercus') + '.zip' }); document.body.append(a); a.click(); a.remove();
    return fichiers.length;
  }

  /* ----- Bandeau du projet au-dessus du visuel ----- */
  const nomSupport = (s) => (G.FORMATS[s.format].court || G.FORMATS[s.format].nom);
  function rendreBarreProjet() {
    const P = etat.projet; document.body.classList.toggle('en-projet', !!P);
    const bs = $('#b-supports'); bs.hidden = !P; if (P) bs.textContent = `🗂 Supports (${P.supports.length})`;
    const z = $('#barre-projet'); if (!z) return; z.innerHTML = ''; z.hidden = true; return;
    const sel = el('select', { title: 'Passer à un autre support du projet', onchange: (ev) => { const s = P.supports.find(x => x.id === ev.target.value); if (s) ouvrirSupport(P, s, true); } },
      P.supports.map((s, i) => el('option', { value: s.id, selected: s === etat.support }, `${i + 1}. ${nomSupport(s)}`)));
    z.append(el('b', { title: 'Projet ouvert : chaque modification est enregistrée dans le projet' }, '📁 ' + P.nom), sel, el('button', { class: 'btn', onclick: fenetreTableau }, 'Tableau du projet'));
  }
  const largeurMini = (format, k = 1) => { const f = G.FORMATS[format], r = f.l / f.h; return Math.round((r > 2.2 ? 300 : r > 1.15 ? 230 : r > 0.9 ? 170 : r < 0.5 ? 95 : 140) * k); };

  /* ----- Tableau du projet : tous les supports d'un coup d'œil ----- */
  function fenetreTableau() {
    const P = etat.projet; if (!P) { fenetreProjets(); return; }
    terminerEdition();
    const corps = el('div', { class: 'tableau-projet' });
    const maj = () => { P.modifie = new Date().toISOString(); toutRendre(); rendre(); };
    function rendre() {
      corps.innerHTML = '';
      const nom = el('input', { type: 'text', class: 'nom-projet' }); nom.value = P.nom;
      nom.addEventListener('change', () => { P.nom = nom.value.trim() || 'Projet'; P.fiche.nom = P.nom; toutRendre(); });
      const S = GEN.SCHEMAS, jeux = Object.keys(S).filter(k => !S[k].libre && (horsCharte() || !S[k].hc || k === P.variante.schema));
      const ajout = el('select', { class: 'ajout-support' }, el('option', { value: '' }, '＋ Ajouter un support…'), Object.entries(G.FORMATS).filter(([, f]) => f.type !== 'catalogue' && f.type !== 'voeux').map(([k, f]) => el('option', { value: k }, f.court || f.nom)));
      ajout.onchange = () => { if (!ajout.value) return; const s = ajouterSupport(P, ajout.value); maj(); toast(`Support ajouté : ${nomSupport(s)}.`); };
      const etatExport = el('span', { class: 'note' }, '');
      const lot = (q) => async (ev) => { const b = ev.target.closest('button'); b.disabled = true;
        try { const n = await exporterLot(P, q, (i, t) => { etatExport.textContent = `Image ${i} sur ${t}…`; }); etatExport.textContent = `${n} image${n > 1 ? 's' : ''} dans l’archive téléchargée.`; } catch (e) { etatExport.textContent = 'Export impossible : ' + e.message; }
        b.disabled = false; };
      corps.append(
        el('div', { class: 'tete-projet' }, el('label', { class: 'champ' }, el('span', {}, 'Nom du projet'), nom),
          el('p', { class: 'note' }, `${(OBJECTIFS[P.fiche.objectif] || OBJECTIFS.autre).nom} · ${(G.DISPOSITIFS[P.fiche.dispositif] || G.DISPOSITIFS.gip).nom} · ${P.supports.length} support${P.supports.length > 1 ? 's' : ''} · modifié le ${dateCourte(P.modifie)}`)),
        el('div', { class: 'ligne-boutons' },
          el('button', { class: 'btn plein', onclick: () => assistantProjet(P) }, '✎ Modifier la fiche du projet…'), ajout,
          el('button', { class: 'btn', onclick: () => { P.supports.forEach(s => { if (s.doc.generation) changerMiseEnPage(P, s, suivant(s.format, P.fiche, s.doc.generation.layout)); }); maj(); } }, '🎲 Changer toutes les mises en page')),
        el('div', { class: 'champ' }, el('span', { class: 'note' }, 'Couleurs communes à tous les supports'),
          el('div', { class: 'puces' }, jeux.map(k => el('button', { class: 'puce' + (P.variante.schema === k ? ' actif' : ''), onclick: () => { P.variante.schema = k; P.supports.forEach(s => { if (s.doc.generation) recomposerSupport(s, null, Object.assign({}, s.doc.generation, { schema: k })); }); maj(); } },
            el('i', { class: 'duo', style: { background: hex(S[k].P), borderColor: hex(S[k].A) } }), S[k].nom)))),
        el('div', { class: 'grille-supports' }, P.supports.map((s) => {
          let sur = false; const g = s.doc.generation, n = s.doc.pages.length;
          return el('div', { class: 'carte-support' + (s === etat.support ? ' actif' : '') },
            el('button', { class: 'vue', title: 'Ouvrir ce support', onclick: () => { fen.close(); ouvrirSupport(P, s); } }, miniature(s.doc, 0, largeurMini(s.format))),
            el('b', {}, nomSupport(s)), el('small', { class: 'note' }, (g ? (GEN.LAYOUTS[g.layout] || { nom: '' }).nom : 'Mise en page libre') + (n > 1 ? ` · ${n} pages` : '')),
            el('div', { class: 'ligne-boutons' },
              el('button', { class: 'btn plein', onclick: () => { fen.close(); ouvrirSupport(P, s); } }, 'Ouvrir'),
              g ? el('button', { class: 'btn', title: 'Essayer une autre mise en page adaptée à la fiche', onclick: () => { changerMiseEnPage(P, s, suivant(s.format, P.fiche, g.layout)); maj(); } }, '🎲') : null,
              el('button', { class: 'btn', title: 'Créer un second exemplaire de ce support, pour essayer une variante', onclick: () => { P.supports.splice(P.supports.indexOf(s) + 1, 0, { id: identifiant('sup'), format: s.format, doc: JSON.parse(JSON.stringify(s.doc)) }); maj(); } }, '⧉'),
              P.supports.length > 1 ? el('button', { class: 'btn danger', title: 'Retirer ce support du projet', onclick: (ev) => { if (!sur) { sur = true; ev.target.textContent = 'Retirer ?'; return; }
                P.supports.splice(P.supports.indexOf(s), 1); if (etat.support === s) { etat.support = P.supports[0]; etat.doc = etat.support.doc; etat.page = 0; etat.selection = null; historique.length = 0; refaire.length = 0; ajusterZoom(); } maj(); } }, '✕') : null));
        })),
        el('h4', {}, 'Exporter tout le projet'),
        el('div', { class: 'ligne-boutons' },
          el('button', { class: 'btn', onclick: lot('apercu') }, 'Aperçus PNG de tous les supports (.zip)'),
          el('button', { class: 'btn', onclick: lot('hd') }, 'PNG haute définition de tous les supports (.zip)'),
          el('button', { class: 'btn', onclick: () => telecharger(emballer(P), slug(P.nom) + '.projet.json') }, 'Fichier du projet (.json)…'), etatExport),
        el('p', { class: 'note' }, 'Les aperçus servent à faire valider le lot par mail. Pour l’imprimeur, ouvrez chaque support et utilisez « Exporter PDF ». Le fichier du projet est une copie de sécurité : il se rouvre avec « Ouvrir… » ou depuis la liste des projets.'),
        el('div', { class: 'ligne-boutons bas-banque' },
          el('button', { class: 'btn', onclick: () => fenetreProjets() }, '← Tous les projets'),
          el('button', { class: 'btn', title: 'Le visuel affiché redevient un visuel isolé ; le projet reste enregistré', onclick: () => { const n = sortirProjet(true); fen.close(); toast(`Projet « ${n} » refermé. Il reste dans la liste des projets.`); } }, 'Refermer le projet')));
    }
    rendre(); ouvrirFenetre('Tableau du projet', corps); fen.classList.add('grand');
  }

  /* ----- Liste des projets ----- */
  async function chargerProjet(id) { const o = await BD.lire('projets', id); return o ? deballer(o) : null; }
  async function importerProjet(o) {
    if (!o || o.type !== 'projet-atelier-gip' || !Array.isArray(o.supports)) { alerteDouce('Ce fichier n’est pas un projet de l’atelier.'); return null; }
    const P = deballer(o); if (!P.supports.length) { alerteDouce('Ce projet ne contient aucun support lisible.'); return null; }
    if (!P.id || lireIndex().some(x => x.id === P.id)) { P.id = identifiant('prj'); if (o.id) P.nom += ' (importé)'; }
    P.modifie = new Date().toISOString(); await ecrireProjet(P);
    for (const im of P.images) versBanque(im);
    return P;
  }
  function fenetreProjets() {
    terminerEdition();
    const corps = el('div', { class: 'liste-projets' });
    async function rendre() {
      await viderAttente(); const L = await indexProjets(); corps.innerHTML = '';
      const d = etat.doc;
      corps.append(el('div', { class: 'ligne-boutons' },
        el('button', { class: 'btn plein', onclick: () => assistantProjet() }, '＋ Nouveau projet…'),
        d && d.generation && !etat.projet ? el('button', { class: 'btn', title: 'Reprend les informations du visuel affiché comme point de départ de la fiche', onclick: () => assistantProjet(null, { fiche: ficheDepuisDoc(d), format: d.format, images: d.images }) }, 'Faire un projet du visuel affiché…') : null,
        el('button', { class: 'btn', onclick: () => lireJson(async (o) => { const P = await importerProjet(o); if (P) { toast(`Projet « ${P.nom} » importé.`); rendre(); } }) }, 'Importer un projet (.json)…')));
      if (!L.length) corps.append(el('p', { class: 'vide' }, 'Aucun projet enregistré dans ce navigateur.'));
      for (const x of L) {
        let sur = false; const ouvert = etat.projet && etat.projet.id === x.id;
        const nom = el('input', { type: 'text', class: 'nom-projet' }); nom.value = x.nom;
        nom.addEventListener('change', async () => { const n = nom.value.trim() || 'Projet'; if (ouvert) { etat.projet.nom = n; etat.projet.fiche.nom = n; toutRendre(); } else { const P = await chargerProjet(x.id); if (P) { P.nom = n; P.fiche.nom = n; await ecrireProjet(P); } } });
        corps.append(el('div', { class: 'ligne-projet' + (ouvert ? ' actif' : '') },
          el('div', { class: 'qui' }, nom, el('small', { class: 'note' }, `${(OBJECTIFS[x.objectif] || OBJECTIFS.autre).nom} · ${(G.DISPOSITIFS[x.dispositif] || G.DISPOSITIFS.gip).nom} · modifié le ${dateCourte(x.modifie)}` + (ouvert ? ' · ouvert' : '')),
            el('small', { class: 'note' }, (x.formats || []).map(k => (G.FORMATS[k] ? G.FORMATS[k].court || G.FORMATS[k].nom : k)).join(' · '))),
          el('div', { class: 'ligne-boutons' },
            el('button', { class: 'btn plein', onclick: async () => { const P = ouvert ? etat.projet : await chargerProjet(x.id); if (!P || !P.supports.length) { alerteDouce('Ce projet n’a pas pu être relu.'); return; } ouvrirSupport(P, (ouvert && etat.support) || P.supports[0], true); fenetreTableau(); } }, 'Ouvrir'),
            el('button', { class: 'btn', title: 'Créer une copie de ce projet (pour une nouvelle édition, une autre date…)', onclick: async () => { const P = ouvert ? deballer(JSON.parse(JSON.stringify(emballer(etat.projet)))) : await chargerProjet(x.id); if (!P) return; P.id = identifiant('prj'); P.nom += ' (copie)'; P.fiche.nom = P.nom; P.cree = P.modifie = new Date().toISOString(); P.supports.forEach(s => { s.id = identifiant('sup'); }); await ecrireProjet(P); rendre(); } }, 'Dupliquer'),
            el('button', { class: 'btn', title: 'Télécharger une copie de sécurité du projet', onclick: async () => { const o = ouvert ? emballer(etat.projet) : await BD.lire('projets', x.id); if (o) telecharger(o, slug(x.nom) + '.projet.json'); } }, 'Exporter'),
            el('button', { class: 'btn danger', onclick: async (ev) => { if (!sur) { sur = true; ev.target.textContent = 'Confirmer la suppression'; return; }
              if (ouvert) sortirProjet(true); await BD.supprimer('projets', x.id).catch(pannesBase); ecrireIndex(lireIndex().filter(y => y.id !== x.id)); rendre(); } }, 'Supprimer'))));
      }
      corps.append(null);
    }
    rendre(); ouvrirFenetre('Mes projets', corps); fen.classList.add('grand');
  }

  /* ----- Assistant de projet : la fiche, puis le choix des supports, puis le lot ----- */
  function assistantProjet(existant, depart) {
    terminerEdition();
    const P0 = existant || null, d = etat.doc;
    const w = Object.assign(ficheVide(d), JSON.parse(JSON.stringify(P0 ? P0.fiche : (depart && depart.fiche) || {})));
    const ui = { etape: 0, formats: new Set(P0 ? [] : (depart && depart.format ? [depart.format] : [])), images: (P0 ? P0.images : (depart && depart.images) || []).slice(), graine: P0 ? P0.graine : Date.now() % 100000,
      variante: Object.assign({ schema: 'bleu', degrade: 'doux' }, P0 ? P0.variante : {}), choix: {}, lot: null, creneau: 0, touche: { objectif: !!P0 || !!(depart && depart.format) } };
    const ETAPES = P0 ? ['Projet', 'Message', 'Dates et preuves', 'Images', 'Contact', 'Supports'] : ['Projet', 'Message', 'Dates et preuves', 'Images', 'Contact', 'Supports', 'Aperçu'];
    const corps = el('div', { class: 'assistant projet' });
    const disp = () => G.DISPOSITIFS[w.dispositif] || G.DISPOSITIFS.gip;
    const champ = (cle, lib, aide, multi, max, lignes) => {
      const i = el(multi ? 'textarea' : 'input', multi ? { rows: lignes || 3 } : { type: 'text' }); i.value = w[cle] ?? '';
      const cpt = el('small', { class: 'compteur' }, '');
      const majC = () => { const n = i.value.length; cpt.textContent = max ? `${n} / ${max} caractères conseillés` : ''; cpt.classList.toggle('trop', !!max && n > max); }; majC();
      i.addEventListener('input', () => { w[cle] = i.value; ui.lot = null; majC(); });
      return el('label', { class: 'champ' }, el('span', {}, lib), i, el('small', { class: 'note' }, aide, ' '), cpt);
    };
    const cartes = (options, courant, cb, classe = '') => el('div', { class: 'cartes ' + classe }, options.map(o => el('button', { class: 'carte' + (o.id === courant ? ' actif' : ''), onclick: () => { cb(o.id); rendre(); } }, o.visuel || null, el('b', {}, o.nom), o.detail ? el('small', {}, o.detail) : null)));
    const conseilles = () => (OBJECTIFS[w.objectif] || OBJECTIFS.autre).supports;
    const formatsChoisis = () => Object.keys(G.FORMATS).filter(k => ui.formats.has(k));
    const composer = () => {
      const F = JSON.parse(JSON.stringify(w)), formats = formatsChoisis(), lay = repartir(F, formats, ui.choix);
      ui.lot = formats.map(format => ({ format, layout: lay[format], doc: docSupport(F, format, lay[format], ui.variante, ui.graine, ui.images) }));
    };
    const poserPhoto = (p, cle) => { const x = { photo: cle, detouree: p.detouree !== false }; if (ui.creneau === 0) w.photo = x; else { w.photos = (w.photos || []).slice(); while (w.photos.length < ui.creneau) w.photos.push(null); w.photos[ui.creneau - 1] = x; }
      ui.lot = null; const libre = [1, 2, 3].find(i => !(w.photos || [])[i - 1]); if (libre) ui.creneau = libre; };
    function etape() {
      const e = ETAPES[ui.etape];
      if (e === 'Projet') return el('div', {},
        el('div', { class: 'deux-colonnes' }, champ('nom', 'Nom du projet', 'Pour le retrouver dans la liste : « Portes ouvertes CFA mars 2027 ».', false, 50),
          el('p', { class: 'note intro-projet' }, 'Vous remplissez la fiche une seule fois. L’outil en tire ensuite plusieurs supports cohérents (mêmes couleurs, mêmes informations), chacun avec une mise en page adaptée à son format et à ce que vous avez à dire. Tout reste modifiable ensuite, support par support.')),
        el('h4', {}, 'Que voulez-vous faire ?'),
        cartes(Object.entries(OBJECTIFS).map(([k, o]) => ({ id: k, nom: o.nom, detail: o.detail })), w.objectif, v => { w.objectif = v; ui.lot = null; if (!P0 && !ui.touche.formats) ui.formats = new Set(OBJECTIFS[v].supports); }, 'grandes'),
        el('h4', {}, 'Pour quel dispositif ?'),
        cartes(Object.entries(G.DISPOSITIFS).map(([k, v]) => ({ id: k, nom: v.nom, visuel: el('img', { class: 'apercu-logo', src: A.logos[v.logo], alt: '' }) })), w.dispositif, v => { w.dispositif = v; ui.lot = null; }),
        el('p', { class: 'note' }, 'Tous les supports portent le bloc-marque « République Française », celui du GIP FCIP et de ses services.'));
      if (e === 'Message') return el('div', { class: 'deux-colonnes' },
        el('div', {}, el('h4', {}, 'L’essentiel (sur tous les supports)'),
          champ('titre', 'Titre', 'Court et direct : 3 à 6 mots.', false, 40),
          champ('sousTitre', 'Sous-titre', 'Précise le titre en une ligne.', false, 45),
          champ('accroche', 'Accroche manuscrite', 'Phrase d’ambiance, en écriture manuscrite. Facultatif.', false, 40),
          champ('texte', 'Texte court', 'Deux ou trois phrases : c’est le texte des affiches, des flyers et des visuels de mail.', true, 240),
          champ('public', 'Publics visés', 'Affichés en pastille : « Apprentis · Entreprises · Lycées ». Facultatif.', false, 45)),
        el('div', {}, el('h4', {}, 'Pour aller plus loin (facultatif)'),
          champ('points', 'Points clés', 'Une idée par ligne, 3 à 5 lignes. Ouvre la mise en page « Points clés ».', true, 0, 4),
          champ('texteLong', 'Texte long', 'Plusieurs paragraphes : pour la mise en page « Éditorial » et les pages intérieures d’un livret.', true, 0, 7)));
      if (e === 'Dates et preuves') return el('div', {},
        el('p', { class: 'note' }, 'Tout est facultatif. Chaque information donnée ouvre des mises en page qui la mettent en valeur ; sans elle, ces mises en page ne sont pas proposées.'),
        el('div', { class: 'deux-colonnes' },
          el('div', {}, el('h4', {}, 'Un rendez-vous ?'),
            champ('date', 'Date ou échéance', 'Exemple : « jeudi 12 mars 2027 · 14 h ». Ouvre « Date », « Rendez-vous », le carton d’invitation daté.', false, 34),
            champ('lieu', 'Lieu', 'Affiché avec la date et dans les programmes.', false, 50),
            champ('programme', 'Programme', 'Une étape par ligne, heure puis intitulé : « 9 h 30 | Accueil ».', true, 0, 5)),
          el('div', {}, el('h4', {}, 'Des preuves ?'),
            champ('chiffres', 'Chiffres clés', 'Un par ligne, valeur puis libellé : « 93 % | de satisfaction ».', true, 0, 4),
            champ('citation', 'Témoignage', 'Une ou deux phrases, à la première personne.', true, 220),
            champ('auteur', 'Auteur du témoignage', 'Prénom, nom, fonction ou formation suivie.', false, 60))));
      if (e === 'Images') {
        const noms = ['Photo principale', 'Photo 2', 'Photo 3', 'Photo 4'], de = (i) => (i === 0 ? (w.photo || { photo: GEN.photoParDefaut(w.dispositif, ui.graine), defaut: true }) : (w.photos || [])[i - 1]);
        const src = (x) => { if (!x) return null; const p = photo(x.photo) || ui.images.find(im => im.id === x.photo); return p ? p.src : null; };
        const cases = el('div', { class: 'creneaux' }, noms.map((n, i) => { const x = de(i), s = src(x);
          return el('button', { class: 'creneau' + (ui.creneau === i ? ' actif' : ''), onclick: () => { ui.creneau = i; rendre(); } }, s ? el('img', { src: s, alt: '' }) : el('span', { class: 'vide' }, '＋'), el('b', {}, n),
            el('small', { class: 'note' }, i === 0 ? (x.defaut ? 'proposée par défaut' : 'choisie') : (x ? 'choisie' : 'facultative')),
            i > 0 && x ? el('a', { class: 'lien', onclick: (ev) => { ev.stopPropagation(); w.photos[i - 1] = null; ui.lot = null; rendre(); } }, 'Retirer') : null); }));
        const zone = el('div', { class: 'zone-depot fine' }, el('b', {}, 'Glissez une image ici'), el('span', {}, 'ou'), el('button', { class: 'btn plein', onclick: () => importerFichier((info) => { const p = ajouterImageProjet(info, ui.images); poserPhoto(p, p.id); rendre(); }) }, 'Choisir un fichier…'));
        zone.addEventListener('dragover', (ev) => { ev.preventDefault(); zone.classList.add('survol'); }); zone.addEventListener('dragleave', () => zone.classList.remove('survol'));
        zone.addEventListener('drop', async (ev) => { ev.preventDefault(); zone.classList.remove('survol');
          for (const file of [...ev.dataTransfer.files].filter(f => /^image\//.test(f.type)).slice(0, 4)) { try { const p = ajouterImageProjet(await lireImage(file), ui.images); poserPhoto(p, p.id); } catch (err) { toast('Cette image n’a pas pu être lue.'); } } rendre(); });
        return el('div', {}, el('h4', {}, 'Quelles images ?'),
          el('p', { class: 'note' }, 'La photo principale sert sur tous les supports. Les photos 2 à 4 servent aux mises en page à plusieurs images (mosaïque, trio) et aux pages intérieures des livrets ; avec au moins deux photos choisies, ces mises en page sont proposées. Cliquez sur une case, puis sur une image.'),
          cases, zone, grillePhotos((p, cle) => { poserPhoto(p, cle); rendre(); }, ui.images, (de(ui.creneau) || {}).photo, (info) => ajouterImageProjet(info, ui.images)));
      }
      if (e === 'Contact') return el('div', { class: 'deux-colonnes' },
        el('div', {}, el('h4', {}, 'Coordonnées'),
          (() => { if (w.contact === null) w.contact = disp().contact; return champ('contact', 'Coordonnées', 'Reprises du dispositif choisi, modifiables.', true); })(),
          (() => { if (w.site === null) w.site = disp().site; return champ('site', 'Site web', '', false); })(),
          (() => { if (w.qr === null) w.qr = disp().qr; return champ('qr', 'Adresse du QR code', 'Page d’inscription, formulaire, site : le QR code est créé automatiquement.', false); })()),
        el('div', {}, el('h4', {}, 'Logos partenaires (facultatif)'), ...blocPartenaires(w, { format: 'affiche-A3', avant: () => {}, apres: () => { ui.lot = null; rendre(); } })));
      if (e === 'Supports') {
        const groupes = {}, deja = P0 ? P0.supports.map(s => s.format) : [], rec = conseilles();
        for (const [id, f] of Object.entries(G.FORMATS)) if (f.type !== 'catalogue' && f.type !== 'voeux') (groupes[f.groupe || 'Imprimés'] = groupes[f.groupe || 'Imprimés'] || []).push([id, f]);   // un catalogue réunit plusieurs formations : il se crée seul
        const F = JSON.parse(JSON.stringify(w));
        const carte = ([id, f]) => { const pris = deja.includes(id), on = ui.formats.has(id), C = candidatsDe(id, F);
          return el('button', { class: 'carte' + (on ? ' actif' : '') + (pris ? ' pris' : ''), title: 'Mises en page possibles avec cette fiche : ' + C.map(k => GEN.LAYOUTS[k].nom).join(', '), onclick: () => { if (on) ui.formats.delete(id); else ui.formats.add(id); ui.touche.formats = true; ui.lot = null; rendre(); } },
            el('i', { class: 'coche' }, on ? '✓' : ''), pictoFormat(f), el('b', {}, f.court || f.nom), el('small', {}, f.detail), pris ? el('small', { class: 'etiquette-hc' }, 'déjà dans le projet') : rec.includes(id) ? el('small', { class: 'etiquette-ok' }, 'conseillé') : null); };
        const manque = []; if (!w.date.trim()) manque.push('une date'); if (!w.chiffres.trim()) manque.push('des chiffres clés'); if (!w.programme.trim()) manque.push('un programme'); if (!w.citation.trim()) manque.push('un témoignage');
        return el('div', {}, el('h4', {}, P0 ? 'Ajouter des supports au projet ?' : 'Quels supports voulez-vous ?'),
          el('p', { class: 'note' }, P0 ? 'Les supports déjà créés sont mis à jour avec les informations modifiées. Cochez un format pour en ajouter un (y compris un second exemplaire d’un format déjà présent). Pour retirer un support, utilisez le tableau du projet.'
            : `Cochez autant de supports que vous voulez : ${ui.formats.size} choisi${ui.formats.size > 1 ? 's' : ''}. Les supports « conseillés » sont ceux qui vont le plus souvent avec l’objectif « ${(OBJECTIFS[w.objectif] || OBJECTIFS.autre).nom.toLowerCase()} ». Vous pourrez en ajouter ou en retirer plus tard.`),
          Object.entries(groupes).flatMap(([g, L]) => [el('h5', { class: 'groupe-formats' }, g), el('div', { class: 'cartes formats cochables' }, L.map(carte))]),
          [...ui.formats].some(k => G.FORMATS[k].type === 'livret') ? el('div', { class: 'choix-livret' }, champSelect('Nombre de pages du livret', choixPagesLivret(), String(w.livretPages), (v) => { w.livretPages = +v; ui.lot = null; }),
            el('p', { class: 'note' }, 'Le plan du livret est bâti d’après la fiche : pages de chiffres, de programme ou de témoignage seulement si vous les avez fournis.')) : null,
          manque.length ? el('p', { class: 'note' }, `Pour ouvrir davantage de mises en page, la fiche peut encore recevoir ${manque.join(', ')} (étape « Dates et preuves »).`) : null);
      }
      if (!ui.lot) composer();
      const S = GEN.SCHEMAS, jeux = Object.keys(S).filter(k => !S[k].libre && (horsCharte() || !S[k].hc));
      return el('div', {}, el('h4', {}, `Votre projet : ${ui.lot.length} support${ui.lot.length > 1 ? 's' : ''}`),
        el('div', { class: 'ligne-centre' }, el('div', { class: 'puces' }, jeux.map(k => el('button', { class: 'puce' + (ui.variante.schema === k ? ' actif' : ''), onclick: () => { ui.variante.schema = k; ui.lot = null; rendre(); } }, el('i', { class: 'duo', style: { background: hex(S[k].P), borderColor: hex(S[k].A) } }), S[k].nom)))),
        el('div', { class: 'grille-supports' }, ui.lot.map(x => el('div', { class: 'carte-support' }, el('div', { class: 'vue' }, miniature(x.doc, 0, largeurMini(x.format))),
          el('b', {}, G.FORMATS[x.format].court || G.FORMATS[x.format].nom), el('small', { class: 'note' }, GEN.LAYOUTS[x.layout].nom + (x.doc.pages.length > 1 ? ` · ${x.doc.pages.length} pages` : '')),
          candidatsDe(x.format, w).length > 1 ? el('button', { class: 'btn', onclick: () => { ui.choix[x.format] = suivant(x.format, w, x.layout); ui.lot = null; rendre(); } }, '🎲 Autre mise en page') : null))),
        el('div', { class: 'ligne-centre' }, el('button', { class: 'btn', onclick: () => { for (const x of ui.lot) ui.choix[x.format] = suivant(x.format, w, x.layout); ui.graine = (ui.graine * 7 + 13) % 100000; ui.lot = null; rendre(); } }, '🎲 Tout changer')),
        el('p', { class: 'note' }, 'Chaque support reçoit la mise en page la plus adaptée à son format et au contenu de la fiche, sans répéter la même d’un support à l’autre. Les couleurs sont communes. Après création, tout se modifie support par support, et la fiche reste modifiable.'));
    }
    function terminer() {
      const F = JSON.parse(JSON.stringify(w)); F.nom = (F.nom || '').trim() || F.titre.trim() || 'Projet';
      if (P0) {
        P0.images = ui.images; const n = appliquerFiche(P0, F), ajoutes = formatsChoisis().map(f => ajouterSupport(P0, f));
        P0.modifie = new Date().toISOString(); toutRendre(); fenetreTableau();
        toast(`Fiche mise à jour : ${n} support${n > 1 ? 's' : ''} recomposé${n > 1 ? 's' : ''}` + (ajoutes.length ? `, ${ajoutes.length} ajouté${ajoutes.length > 1 ? 's' : ''}.` : '.'));
        return;
      }
      if (!ui.lot) composer();
      sortirProjet();
      const t = new Date().toISOString(), P = { id: identifiant('prj'), nom: F.nom, cree: t, modifie: t, fiche: F, variante: Object.assign({}, ui.variante), graine: ui.graine, images: ui.images,
        supports: ui.lot.map(x => ({ id: identifiant('sup'), format: x.format, doc: x.doc })) };
      ouvrirSupport(P, P.supports[0], true); fenetreTableau();
      toast(`Projet « ${P.nom} » créé : ${P.supports.length} support${P.supports.length > 1 ? 's' : ''}. Il est enregistré automatiquement.`, 6000);
    }
    function rendre() {
      corps.innerHTML = ''; const dern = ui.etape === ETAPES.length - 1;
      corps.append(el('ol', { class: 'etapes' }, ETAPES.map((n, i) => el('li', { class: i === ui.etape ? 'actif' : (i < ui.etape ? 'fait' : ''), onclick: () => { if (i <= ui.etape) { ui.etape = i; rendre(); } } }, el('span', {}, i < ui.etape ? '✓' : String(i + 1)), n))),
        el('div', { class: 'etape' }, etape()),
        el('div', { class: 'pied-assistant' },
          ui.etape > 0 ? el('button', { class: 'btn', onclick: () => { ui.etape--; rendre(); } }, '← Retour') : el('span'),
          el('span', { class: 'note' }, `Étape ${ui.etape + 1} sur ${ETAPES.length}`),
          el('button', { class: 'btn plein', onclick: () => {
            const e = ETAPES[ui.etape];
            if (e === 'Message' && !w.titre.trim()) { toast('Indiquez au moins un titre.'); return; }
            if (e === 'Supports' && !P0 && !ui.formats.size) { toast('Cochez au moins un support.'); return; }
            if (dern) terminer(); else { ui.etape++; rendre(); corps.closest('.corps').scrollTop = 0; } } }, dern ? (P0 ? 'Mettre à jour le projet ✓' : 'Créer le projet ✓') : 'Continuer →')));
    }
    if (!P0 && !ui.formats.size) ui.formats = new Set(conseilles());
    rendre();
    ouvrirFenetre(P0 ? 'Fiche du projet « ' + P0.nom + ' »' : 'Nouveau projet', corps); fen.classList.add('grand');
  }

  /* ================= Barre d'outils ================= */
  $('#b-aide').onclick = fenetreAide;
  $('#b-supports').onclick = () => fenetreTableau();
  $('#b-guide').onclick = assistant;
  $('#b-style').onclick = () => fenetreStyle();
  $('#b-projets').onclick = () => fenetreProjets();
  $('#b-banque').onclick = fenetreBanque;
  document.querySelectorAll('#bascule-mode button').forEach(b => { b.onclick = () => changerMode(b.dataset.mode); });
  $('#badge-charte').onclick = () => $('#controles').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('#b-ouvrir').onclick = ouvrir;
  $('#b-enregistrer').onclick = enregistrer;
  $('#b-annuler').onclick = annuler;
  $('#b-retablir').onclick = retablir;
  $('#b-pdf').onclick = () => { terminerEdition(); fenetrePdf(); };
  $('#b-png').onclick = () => { terminerEdition(); fenetrePng(); };

  /* ================= Démarrage ================= */
  let repris = null, blocCorrige = false;
  try { repris = JSON.parse(localStorage.getItem('atelier-gip-projet') || 'null'); } catch (e) { repris = null; }
  const params = new URLSearchParams(location.search);
  if (params.get('gabarit')) {
    etat.doc = nouveauDoc(params.get('gabarit'), { dispositif: params.get('dispositif') || 'gip', titre: 'Devenez formateur', sousTitre: 'Dans le réseau des GRETA-CFA', accroche: 'Des solutions pour votre avenir', texte: 'Le GIP FCIP de l’académie de Reims vous accompagne dans votre projet de <mark>formation</mark>, d’<mark>apprentissage</mark> ou de <mark>VAE</mark>.', date: '14 avril 2026', public: 'Apprentis · Entreprises · Lycées' });
  } else if (repris && repris.pages && G.FORMATS[repris.format]) { blocCorrige = corrigerBloc(repris); etat.doc = repris; }
  else etat.doc = docGenere('affiche-A3', { dispositif: 'gip', blocMarque: BLOC_RF, titre: 'Formations, apprentissage, VAE', sousTitre: 'Des solutions pour chacun', accroche: 'Des solutions pour votre avenir', texte: 'Le GIP FCIP de l’académie de Reims vous accompagne dans votre projet de <mark>formation</mark>, d’<mark>apprentissage</mark> ou de <mark>VAE</mark>.', date: '', public: '', photo: { photo: GEN.photoParDefaut('gip', 1), detouree: true } }, { layout: 'vague', schema: 'bleu', inv: false });
  if (params.get('mode')) etat.mode = params.get('mode') === 'expert' ? 'expert' : 'simple';
  document.querySelectorAll('aside.gauche > section.bloc:not(#panneau-projet)').forEach(sec => accordeons(sec, 'gauche'));
  montrerBarre(false);
  if (params.get('zoom')) etat.zoom = +params.get('zoom'); else ajusterZoom();
  const premiereVisite = !params.get('gabarit') && !(repris && repris.pages);
  document.fonts.ready.then(() => { toutRendre(); if (premiereVisite) assistant(); else if (blocCorrige) toast('Bloc-marque remplacé par « République Française », celui du GIP FCIP et de ses services.'); });
  const pret = (async () => {
    let c = null; try { c = JSON.parse(localStorage.getItem('atelier-gip-courant') || 'null'); } catch (e) { c = null; }   // lu tout de suite : le premier affichage l'efface
    await chargerBanque();
    if (!c || !c.projet || params.get('gabarit')) return;
    try { const P = await chargerProjet(c.projet); if (P && P.supports.length) ouvrirSupport(P, P.supports.find(s => s.id === c.support) || P.supports[0], true); } catch (e) { pannesBase(e); }
  })();
  toutRendre();
  window.__atelier = { rendrePage, ajouterPage, ajouterPagesLivret, retirerPagesLivret, changerModelePage, deplacerPage, dupliquerPage, retirerPage, fenetreStyle, contenuFixe, ajouterPartenaire, appliquerPartenaires, partenairesDe, supprimerSelection, etat, decliner, recomposer, verifierPied, detourer, rognerVide, basculerRecadrage, FORMES_ROGNAGE, exporterPdf, ajusterTextes, exporterPng, pageExport, rendreControles, controler, docGenere, regenerer, assistant, changerMode, toutRendre, GEN, bilan: () => dernierBilan, fonds: () => fonds, corrigerBloc, BLOC_RF, charger: (doc) => { etat.doc = doc; etat.page = 0; etat.selection = null; toutRendre(); }, recolter, rendreProjet, terminerEdition, nettoyerHtml, pret, BD, banque: () => BANQUE, catalogue, versBanque, fenetreBanque, fenetreProjets, fenetreTableau, assistantProjet, candidatsDe, repartir, paramsSupport, docSupport, emballer, deballer, appliquerFiche, ajouterSupport, changerMiseEnPage, ouvrirSupport, sortirProjet, exporterLot, archiveZip, importerProjet, indexProjets, viderAttente, ficheVide, OBJECTIFS, PREF };
})();
