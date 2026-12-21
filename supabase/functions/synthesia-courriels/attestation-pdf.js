// Attestation de validation au format PDF, produite par la fonction Edge synthesia-courriels.
// Mise en page reprise de l'attestation HTML du Gestionnaire (assets/js/synthesia/attestation.js) :
// en-tête avec logo, titre, référence, déclaration du signataire, tableau de la vidéo, déclarations
// acceptées, cadre de signature, mention légale, pied de page.
// Écrit en JavaScript simple (sans type) pour être testé avec Node comme avec Deno : la bibliothèque
// pdf-lib est passée en paramètre.

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

// Date et heure de Paris, quel que soit le fuseau du serveur
export function paris(d) {
  const t = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const o = {};
  t.forEach((p) => { o[p.type] = p.value; });
  return { jour: Number(o.day) + (o.day === "1" ? "er" : "") + " " + MOIS[Number(o.month) - 1] + " " + o.year, heure: o.hour + ":" + o.minute };
}

// Données de l'attestation (repris de attestationDonnees du Gestionnaire). s = suivi (sy_lire_suivi), v = version validée.
export function attestationDonnees(s, v, r = {}) {
  const c = s.contenu || {};
  const quand = new Date(v.signe_le || v.valide_le);
  const signe = paris(quand), edite = paris(new Date());
  return {
    entite: r.entite || "GIP FCIP de l'académie de Reims",
    organisme: r.organisme || "Réseau des GRETA de l'académie de Reims",
    ref: s.ref + (v.numero > 1 ? " v" + v.numero : ""),
    nom: v.nom || "Signataire non renseigné",
    fonction: v.fonction || "",
    outil: s.type === "syren" ? "Synthesia (Syren)" : (r.outilNom || "Synthesia"),
    titre: c.titre || c.sujet || "",
    publicVise: c.publicVise || "",
    duree: c.duree || "",
    lien: v.lien || s.lien || "",
    declarations: (v.declarations || []).filter((x) => String(x).trim()),
    signeLe: signe.jour, signeHeure: signe.heure,
    horodatage: v.signe_le || v.valide_le,
    edite: edite.jour,
    mention: r.mentionLegale || "Attestation établie par voie électronique. La signature du demandeur vaut acceptation des déclarations reproduites ci-dessus et engage sa responsabilité au titre du contenu de la vidéo.",
    conservation: r.conservation || "2 ans à compter de la dernière validation de la vidéo (la présente attestation est conservée 5 ans)",
    contact: r.contactRgpd || r.contactDpo || "lois.kerrouche@gipfcip-reims.fr",
    responsable: [r.responsableNom, r.responsableFonction || "Responsable du service de création vidéo"].filter(Boolean).join(" · "),
  };
}

// Les polices standard des PDF ne connaissent que le jeu WinAnsi : tout autre caractère est remplacé.
const EXTRA_WINANSI = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const REMPLACEMENTS = { "\u202f": " ", "\u00a0": " ", "\u2009": " ", "\u2010": "-", "\u2011": "-", "\u2212": "-", "\u2026": "…", "\u2192": "->", "\u2713": "v" };
export function winansi(x) {
  return Array.from(String(x == null ? "" : x).normalize("NFC")).map((ch) => {
    if (REMPLACEMENTS[ch]) return REMPLACEMENTS[ch];
    const c = ch.codePointAt(0);
    if (ch === "\n" || ch === "\t") return " ";
    if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || EXTRA_WINANSI.includes(ch)) return ch;
    return "";   // caractère hors du jeu des polices PDF (émoji, etc.) : retiré
  }).join("").replace(/ {2,}/g, " ");
}

export async function attestationPdf(PDFLib, a, logoJpg) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const hex = (h) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const BLEU = hex("#154194"), ENCRE = hex("#1c2433"), GRIS = hex("#5a5e67"), GRIS_PIED = hex("#6b7280"), FILET = hex("#e8edf6"), FOND = hex("#f4f6fa"), ORANGE = hex("#f39200");

  const doc = await PDFDocument.create();
  doc.setTitle(winansi("Attestation " + a.ref));
  doc.setAuthor(winansi(a.entite));
  doc.setSubject("Attestation de validation et d'autorisation de diffusion");
  doc.setCreator("Plateforme de communication du GIP FCIP");
  doc.setLanguage("fr-FR");
  const R = await doc.embedFont(StandardFonts.Helvetica);
  const B = await doc.embedFont(StandardFonts.HelveticaBold);

  const L = 595.28, H = 841.89, MX = 50, HAUT = 36, BAS = 36, LARG = L - 2 * MX;
  let page = doc.addPage([L, H]);
  let y = H - HAUT;
  const nouvellePage = () => { page = doc.addPage([L, H]); y = H - HAUT; };
  const place = (h) => { if (y - h < BAS) nouvellePage(); };

  // Découpe en lignes d'un texte fait de segments [{ t, f }] (f = police)
  function lignes(segments, taille, largeur) {
    const mots = [];
    segments.forEach((s) => winansi(s.t).split(/(\s+)/).forEach((m) => { if (m !== "") mots.push({ t: m, f: s.f }); }));
    const res = []; let cour = []; let w = 0;
    const pousser = () => { while (cour.length && /^\s+$/.test(cour[cour.length - 1].t)) cour.pop(); if (cour.length) res.push(cour); cour = []; w = 0; };
    for (const m of mots) {
      const espace = /^\s+$/.test(m.t);
      if (espace) { if (cour.length) { cour.push({ t: " ", f: m.f }); w += m.f.widthOfTextAtSize(" ", taille); } continue; }
      let mw = m.f.widthOfTextAtSize(m.t, taille);
      if (w + mw > largeur && cour.length) pousser();
      // mot plus long que la ligne (adresse web) : coupé au caractère
      let reste = m.t;
      while (mw > largeur) {
        let i = reste.length;
        while (i > 1 && m.f.widthOfTextAtSize(reste.slice(0, i), taille) > largeur - w) i--;
        cour.push({ t: reste.slice(0, i), f: m.f }); pousser();
        reste = reste.slice(i); mw = m.f.widthOfTextAtSize(reste, taille);
      }
      cour.push({ t: reste, f: m.f }); w += mw;
    }
    pousser();
    return res;
  }
  // Écrit un paragraphe ; renvoie la hauteur utilisée
  function paragraphe(segments, { x = MX, largeur = LARG, taille = 10, interligne = 1.6, couleur = ENCRE, aDroite = false, simuler = false } = {}) {
    const ls = lignes(segments, taille, largeur);
    const pas = taille * interligne;
    if (simuler) return ls.length * pas;
    for (const l of ls) {
      place(pas);
      let xx = x;
      if (aDroite) xx = x + largeur - l.reduce((s, m) => s + m.f.widthOfTextAtSize(m.t, taille), 0);
      for (const m of l) { page.drawText(m.t, { x: xx, y: y - taille, size: taille, font: m.f, color: couleur }); xx += m.f.widthOfTextAtSize(m.t, taille); }
      y -= pas;
    }
    return ls.length * pas;
  }

  // En-tête : logo à gauche, entité et organisme à droite, filet bleu
  const hLogo = 34;
  if (logoJpg) {
    const img = await doc.embedJpg(logoJpg);
    const lw = hLogo * img.width / img.height;
    page.drawImage(img, { x: MX, y: y - hLogo, width: lw, height: hLogo });
  }
  const yEntete = y;
  paragraphe([{ t: a.entite, f: R }], { taille: 9, interligne: 1.5, couleur: GRIS, aDroite: true, x: MX + LARG / 2, largeur: LARG / 2 });
  paragraphe([{ t: a.organisme, f: R }], { taille: 9, interligne: 1.5, couleur: GRIS, aDroite: true, x: MX + LARG / 2, largeur: LARG / 2 });
  y = Math.min(y, yEntete - hLogo) - 12;
  page.drawLine({ start: { x: MX, y }, end: { x: MX + LARG, y }, thickness: 1.5, color: BLEU });
  y -= 16;

  // Titre et référence
  paragraphe([{ t: "Attestation de validation et d'autorisation de diffusion", f: B }], { taille: 16.5, interligne: 1.25 });
  y -= 2;
  paragraphe([{ t: "Référence " + a.ref, f: R }], { taille: 9.75, interligne: 1.4, couleur: BLEU });
  y -= 12;

  // Déclaration du signataire
  paragraphe([
    { t: "Je soussigné(e) ", f: R }, { t: a.nom, f: B },
    { t: (a.fonction ? ", " + a.fonction + "," : "") + " déclare avoir procédé à la validation de la vidéo désignée ci-dessous, produite au moyen de l'outil de génération " + a.outil + " à ma demande et sous ma responsabilité pédagogique.", f: R },
  ], { taille: 10, interligne: 1.6 });
  y -= 8;

  // Tableau de la vidéo
  const col = LARG * 0.34;
  const ligneTableau = (libelle, valeur, mono) => {
    const t = mono ? 8.6 : 10.1;
    const h = Math.max(paragraphe([{ t: libelle, f: R }], { taille: 10.1, largeur: col - 9, simuler: true, interligne: 1.45 }),
      paragraphe([{ t: valeur, f: R }], { taille: t, largeur: LARG - col, simuler: true, interligne: 1.45 })) + 10;
    place(h);
    const y0 = y;
    y -= 5;
    paragraphe([{ t: libelle, f: R }], { taille: 10.1, largeur: col - 9, couleur: GRIS, interligne: 1.45 });
    y = y0 - 5;
    paragraphe([{ t: valeur, f: R }], { x: MX + col, taille: t, largeur: LARG - col, interligne: 1.45 });
    y = y0 - h;
    page.drawLine({ start: { x: MX, y }, end: { x: MX + LARG, y }, thickness: 0.75, color: FILET });
  };
  ligneTableau("Titre de la vidéo", a.titre);
  ligneTableau("Public visé", a.publicVise || "—");
  ligneTableau("Durée", a.duree || "—");
  ligneTableau("Adresse de la vidéo", a.lien || "—", true);
  ligneTableau("Demandeur", a.nom);
  y -= 14;

  // Déclarations acceptées
  place(40);
  paragraphe([{ t: "DÉCLARATIONS ACCEPTÉES", f: B }], { taille: 8.25, interligne: 1.3, couleur: BLEU });
  y -= 6;
  for (const d of a.declarations) {
    const h = paragraphe([{ t: d, f: R }], { x: MX + 18, largeur: LARG - 18, taille: 9.4, interligne: 1.5, simuler: true });
    place(h + 5);
    const y0 = y;
    page.drawRectangle({ x: MX, y: y0 - 2 - 10.5, width: 10.5, height: 10.5, color: BLEU });
    // coche blanche
    page.drawLine({ start: { x: MX + 2.4, y: y0 - 2 - 5.4 }, end: { x: MX + 4.5, y: y0 - 2 - 7.8 }, thickness: 1.3, color: rgb(1, 1, 1) });
    page.drawLine({ start: { x: MX + 4.5, y: y0 - 2 - 7.8 }, end: { x: MX + 8.4, y: y0 - 2 - 2.7 }, thickness: 1.3, color: rgb(1, 1, 1) });
    paragraphe([{ t: d, f: R }], { x: MX + 18, largeur: LARG - 18, taille: 9.4, interligne: 1.5 });
    y -= 5;
  }
  y -= 4;

  // Cadre de signature
  const demi = (LARG - 3) / 2;
  const hCadre = 13.5 + 8.25 * 1.3 + 3 + 11.25 * 1.35 + paragraphe([{ t: a.fonction || "Fonction non précisée", f: R }], { largeur: demi - 30, taille: 9.75, interligne: 1.4, simuler: true }) + 13.5;
  place(hCadre);
  page.drawRectangle({ x: MX, y: y - hCadre, width: LARG, height: hCadre, color: FOND });
  page.drawRectangle({ x: MX, y: y - hCadre, width: 2.25, height: hCadre, color: ORANGE });
  const y0 = y;
  const colonne = (x, titre, fort, detail) => {
    y = y0 - 13.5;
    paragraphe([{ t: titre, f: R }], { x, largeur: demi - 30, taille: 8.25, interligne: 1.3, couleur: GRIS });
    y -= 3;
    paragraphe([{ t: fort, f: B }], { x, largeur: demi - 30, taille: 11.25, interligne: 1.35 });
    paragraphe([{ t: detail, f: R }], { x, largeur: demi - 30, taille: 9.75, interligne: 1.4, couleur: GRIS });
  };
  colonne(MX + 2.25 + 15, "SIGNÉ PAR", a.nom, a.fonction || "Fonction non précisée");
  colonne(MX + 2.25 + demi + 15, "DATE ET HEURE", a.signeLe, "à " + a.signeHeure);
  y = y0 - hCadre - 12;

  // Mention légale
  paragraphe([{ t: a.mention, f: R }], { taille: 9, interligne: 1.55, couleur: GRIS });
  y -= 9;

  // Pied de page
  place(50);
  page.drawLine({ start: { x: MX, y }, end: { x: MX + LARG, y }, thickness: 0.75, color: FILET });
  y -= 12;
  paragraphe([{ t: "Conservation des données de signature : " + a.conservation + ". Droits d'accès, de rectification et d'effacement : " + a.contact + ".", f: R }], { taille: 8.6, interligne: 1.6, couleur: GRIS_PIED });
  y -= 6;
  paragraphe([{ t: "Horodatage : " + a.horodatage + " · Document édité le " + a.edite, f: R }], { taille: 7.9, interligne: 1.6, couleur: GRIS_PIED });
  y -= 6;
  paragraphe([{ t: a.responsable + " — " + a.entite, f: R }], { taille: 8.6, interligne: 1.6, couleur: GRIS_PIED });

  return { octets: await doc.save(), pages: doc.getPageCount() };
}
