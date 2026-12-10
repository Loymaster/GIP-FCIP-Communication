// Import de l'export LinkedIn (onglet « Tous les posts ») dans le calendrier
// des publications : lecture du fichier dans le navigateur, puis rapprochement
// avec les plages LinkedIn du calendrier. Aucune donnée ne quitte le navigateur
// avant la validation de l'écran de vérification.
//
// Repères établis sur les fichiers de Loïs (export brut 2026, historique
// 2024-2025 retouché dans Excel) :
// - la ligne d'en-têtes est la 1re ou la 2e (ligne de note au-dessus) ;
// - 1re colonne « Titre du post » ou « Contenu du Post » ;
// - « Date de création » : texte MM/JJ/AAAA, ou vraie date Excel ; pour les
//   posts programmés c'est la date de rédaction, pas celle de publication ;
// - le lien contient l'identifiant de l'activité, dont les 41 premiers bits
//   donnent l'instant exact de publication (vérifié sur les 129 posts).
// - les taux sont des fractions (0,0347 = 3,47 %).

const SHEETJS = new URL("../vendor/xlsx-0.18.5.full.min.js", import.meta.url).href;

let chargement = null;
export function chargerSheetJS() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!chargement) chargement = new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = SHEETJS;
    s.onload = () => (window.XLSX ? ok(window.XLSX) : ko(new Error("Lecteur de fichiers Excel indisponible.")));
    s.onerror = () => { chargement = null; ko(new Error("Le lecteur de fichiers Excel n'a pas pu être chargé.")); };
    document.head.append(s);
  });
  return chargement;
}

// ── En-têtes ──
const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘`´]/g, "'")
  .toLowerCase().replace(/\s+/g, " ").trim();
const COLONNES = {
  texte: ["titre du post", "contenu du post"],
  lien: ["publier le lien", "lien du post"],
  type: ["type de post"],
  publiePar: ["publiee par"],
  dateCreation: ["date de creation"],
  impressions: ["impressions"],
  vues: ["vues"],
  vues_hors_site: ["vues hors site"],
  clics: ["clics"],
  taux_clics: ["taux de clics (ctr)", "taux de clics"],
  reactions: ["j'aime", "reactions"],
  commentaires: ["commentaires"],
  partages: ["republications"],
  abonnes_gagnes: ["suivis"],
  taux_engagement: ["taux d'engagement"],
};

function trouverEnTetes(lignes) {
  for (let i = 0; i < Math.min(lignes.length, 6); i++) {
    const cellules = (lignes[i] || []).map(norm);
    if (!cellules.includes("publier le lien")) continue;
    const idx = {};
    for (const [cle, noms] of Object.entries(COLONNES)) {
      const j = cellules.findIndex(c => noms.includes(c));
      if (j >= 0) idx[cle] = j;
    }
    return { ligne: i, idx };
  }
  return null;
}

// ── Dates ──
const fmtParis = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
const fmtHeureParis = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
const p2 = n => String(n).padStart(2, "0");

export function cleLien(url) {
  const m = String(url || "").match(/(?:activity|ugcPost|share)[:-](\d{12,})/i);
  return m ? m[1] : null;
}
function instantDepuisId(id) {
  try {
    const ms = Number(BigInt(id) >> 22n);
    // Garde-fou : LinkedIn existe depuis 2003 et un post n'est pas daté du futur lointain.
    return ms > Date.UTC(2010, 0, 1) && ms < Date.now() + 864e5 * 400 ? new Date(ms) : null;
  } catch { return null; }
}
function dateCreation(v) {
  if (v == null || v === "") return null;
  if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${p2(v.getMonth() + 1)}-${p2(v.getDate())}`;
  if (typeof v === "number" && v > 20000 && v < 80000) {   // numéro de série Excel
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5);
    return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
  }
  const m = String(v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);   // MM/JJ/AAAA (format LinkedIn)
  if (m && +m[1] <= 12 && +m[2] <= 31) return `${m[3]}-${p2(m[1])}-${p2(m[2])}`;
  const iso = String(v).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
}
export const ajouterJours = (k, n) => { const [a, m, j] = k.split("-").map(Number); const d = new Date(Date.UTC(a, m - 1, j + n)); return d.toISOString().slice(0, 10); };
export const ecartJours = (a, b) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 864e5);

// ── Valeurs ──
function entier(v) {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}
function taux(v) {
  if (v == null || v === "") return null;
  let n = typeof v === "number" ? v : parseFloat(String(v).replace("%", "").replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return null;
  if (n <= 1 && !String(v).includes("%")) n *= 100;   // LinkedIn donne des fractions
  return Math.min(100, Math.round(n * 100) / 100);
}

// ── Lecture du fichier ──
export async function lireExportLinkedIn(fichier) {
  const XLSX = await chargerSheetJS();
  const classeur = XLSX.read(await fichier.arrayBuffer(), { type: "array", cellDates: true });
  let feuille = null, entete = null, lignes = null;
  const noms = [...classeur.SheetNames].sort((a, b) => (norm(b) === "tous les posts") - (norm(a) === "tous les posts"));
  for (const nom of noms) {
    const l = XLSX.utils.sheet_to_json(classeur.Sheets[nom], { header: 1, raw: true, defval: null, blankrows: false });
    const e = trouverEnTetes(l);
    if (e) { feuille = nom; entete = e; lignes = l; break; }
  }
  if (!entete) throw new Error("Ce fichier ne ressemble pas à un export LinkedIn : aucune colonne « Publier le lien » n'a été trouvée.");
  const { idx } = entete;
  const manquantes = ["lien", "texte"].filter(k => idx[k] == null);
  if (manquantes.length) throw new Error("Colonnes introuvables dans l'onglet « " + feuille + " » : " + manquantes.join(", ") + ".");
  const posts = [], ignores = [];
  const vus = new Set();
  for (let i = entete.ligne + 1; i < lignes.length; i++) {
    const r = lignes[i] || [];
    const val = k => (idx[k] == null ? null : r[idx[k]]);
    const lien = String(val("lien") || "").trim();
    const texte = String(val("texte") || "").replace(/\r\n?/g, "\n").trim();
    if (!lien && !texte) continue;
    const cle = cleLien(lien);
    if (!/^https:\/\/\S+$/.test(lien) || !cle) { ignores.push({ ligne: i + 1, raison: "lien absent ou illisible" }); continue; }
    if (vus.has(cle)) { ignores.push({ ligne: i + 1, raison: "post en double dans le fichier" }); continue; }
    vus.add(cle);
    const instant = instantDepuisId(cle);
    const creation = dateCreation(val("dateCreation"));
    const jour = instant ? fmtParis.format(instant) : creation;
    if (!jour) { ignores.push({ ligne: i + 1, raison: "date de publication introuvable" }); continue; }
    posts.push({
      cle, lien: lien.slice(0, 500), texte: texte.slice(0, 3000), publiePar: String(val("publiePar") || "").trim(),
      jour, heure: instant ? fmtHeureParis.format(instant) : null, creation, dateDepuisLien: !!instant,
      mesures: {
        impressions: entier(val("impressions")), vues: entier(val("vues")), vues_hors_site: entier(val("vues_hors_site")),
        clics: entier(val("clics")), taux_clics: taux(val("taux_clics")), reactions: entier(val("reactions")),
        commentaires: entier(val("commentaires")), partages: entier(val("partages")),
        abonnes_gagnes: entier(val("abonnes_gagnes")), taux_engagement: taux(val("taux_engagement")),
      },
    });
  }
  posts.sort((a, b) => b.jour.localeCompare(a.jour));
  return { feuille, posts, ignores, dateReleve: dateReleveDuFichier(fichier) };
}

// Date du relevé : l'export brut porte son horodatage dans le nom
// (gipfcip-reims_content_1796890929794.xls) ; sinon date de modification du fichier.
function dateReleveDuFichier(fichier) {
  const m = String(fichier.name || "").match(/(\d{13})/);
  const ms = m ? +m[1] : fichier.lastModified;
  const d = ms && ms > Date.UTC(2015, 0, 1) && ms < Date.now() + 864e5 ? new Date(ms) : new Date();
  return fmtParis.format(d);
}

// ── Service deviné (le champ « Publiée par » n'est qu'un indice faible) ──
const REGLES = [
  ["GIP FCIP", /\b(recrute|recrutons)\b|offre d.emploi|bonne ann[ée]e|fin d.ann[ée]e/gi, 6],
  ["PEI", /erasmus|\bFSE\b|FSE\+|fseplus|mobilit[ée]s? (internationale|europ[ée]enne|des [ée]l[èe]ves|des apprentis)|exp[ée]rience sans fronti[èe]res|europ[ée]en/gi, 3],
  ["DAVA/DABM", /\bVAE\b|\bDAVA\b|\bDABM\b|validation des acquis|bilan de comp[ée]tences|m[ée]diat(eur|eurs|ion|rice)s? sociale?s?|adulte.relais/gi, 3],
  // PMSG : aucun mot-clé (Loïs, 2026-12-10 : les posts de médiation sociale relèvent de DABM).
  ["CAFOC", /\bCAFOC\b|\bTP ?FPA\b|formateur professionnel d.adultes|\btutorat\b|\btuteurs?\b|cap ?form|conseill(er|ers|[èe]re)s? en formation professionnelle|ann[ée]e probatoire/gi, 2],
  ["CFA-A", /\bCFA\b|apprenti|apprentissage|alternan|parcoursup|mini-stage/gi, 1],
];
const PAR_COMPTE = { "pole ei": "PEI", "cfa gip fcip": "CFA-A", "cafoc gip fcip": "CAFOC" };

export function devinerService(texte, publiePar) {
  const score = {};
  for (const [cat, re, poids] of REGLES) {
    const n = (String(texte).match(re) || []).length;
    if (n) score[cat] = (score[cat] || 0) + Math.min(n, 4) * poids;
  }
  const compte = PAR_COMPTE[norm(publiePar)];
  if (compte) score[compte] = (score[compte] || 0) + 2;
  const tri = Object.entries(score).sort((a, b) => b[1] - a[1]);
  if (!tri.length) return { categorie: "GIP FCIP", sur: false };
  const [premier, second] = tri;
  return { categorie: premier[0], sur: !second || premier[1] >= second[1] * 2 };
}

// ── Rapprochement avec le calendrier ──
export const FENETRE = 4;   // jours d'écart tolérés entre la plage prévue et la publication réelle
const NIVEAUX = ["faible", "moyenne", "forte", "certaine"];

export function rapprocher(posts, plages) {
  const linkedin = plages.filter(p => p.plateforme === "LinkedIn");
  const parCle = new Map();
  for (const p of linkedin) { const c = cleLien(p.lien); if (c) parCle.set(c, p); }
  const prises = new Set();
  const res = new Map();
  for (const post of posts) {
    post.devine = devinerService(post.texte, post.publiePar);
    const p = parCle.get(post.cle);
    if (p) { prises.add(p.id); res.set(post.cle, { plage: p, confiance: "certaine", motif: "même lien" }); }
  }
  // Puis par date : les plus petits écarts d'abord, une plage pour un post au plus.
  const paires = [];
  for (const post of posts) {
    if (res.has(post.cle)) continue;
    for (const p of linkedin) {
      if (prises.has(p.id) || (p.lien && cleLien(p.lien))) continue;   // une plage déjà liée à un autre post n'est pas proposée
      const d = Math.abs(ecartJours(p.jour, post.jour));
      if (d > FENETRE) continue;
      const memeService = p.categorie === post.devine.categorie;
      if (d > 1 && !memeService) continue;   // au-delà d'un jour d'écart, seulement une plage du même service
      paires.push({ post, p, d, cout: d * 2 + (memeService ? 0 : 1) + (p.categorie === "Republication" ? 0.5 : 0) });
    }
  }
  paires.sort((a, b) => a.cout - b.cout);
  for (const { post, p, d } of paires) {
    if (res.has(post.cle) || prises.has(p.id)) continue;
    prises.add(p.id);
    let n = d === 0 ? 2 : d <= 2 ? 1 : 0;
    const desaccord = p.categorie !== "Republication" && p.categorie !== post.devine.categorie && post.devine.sur;
    if (desaccord && n > 0) n--;
    res.set(post.cle, {
      plage: p, confiance: NIVEAUX[n],
      motif: (d === 0 ? "même jour" : `${d} jour${d > 1 ? "s" : ""} d'écart`) + (desaccord ? " · le texte évoque un autre service" : "")
    });
  }
  return posts.map(post => res.get(post.cle) ? { post, ...res.get(post.cle) } : { post, plage: null, confiance: null, motif: "aucune plage proche" });
}
