// Export des publications réseaux par service (espace administrateur, onglet
// « Publications réseaux ») : un service (ou tous), une période, une plateforme,
// puis un classeur Excel (.xlsx) ou un fichier CSV.
//
// Règles (les mêmes que le tableau de bord et le tableau des indicateurs) :
// - une publication compte pour le service QUI A PUBLIÉ (colonne categorie),
//   à sa date réelle de publication (publie_le, sinon le jour de la plage) ;
// - une plage prévue compte pour le service À QUI ELLE ÉTAIT ATTRIBUÉE
//   (categorie_prevue), à sa date prévue (jour) ;
// - les résultats d'une publication sont ceux de son DERNIER relevé
//   (le plus récent releve_le ; à date égale, le dernier saisi) ;
// - les taux moyens sont des moyennes simples des publications mesurées.
//
// PDF : rapport mis en page (assets/js/rapport-publications.js).
// Classeur : Synthèse (indicateurs par service), Publications (une ligne par
// publication, lien cliquable), Plages prévues, Par mois, Relevés (historique).
// CSV : la feuille Publications seule (séparateur « ; », lisible par Excel).

import { chargerPublications, chargerMesures } from "./session.js?v=20261215a";
import { chargerSheetJS } from "./import-linkedin.js?v=20261215a";
import { CATEGORIES } from "./publications-commun.js?v=20261215a";

const SERVICES = Object.keys(CATEGORIES).filter(c => c !== "Republication");
const MARGE_JOURS = 92;   // une publication peut sortir avant ou après sa plage : on charge large, puis on filtre
const METRIQUES = [
  ["impressions", "Impressions"], ["vues", "Vues (vidéo)"], ["clics", "Clics"], ["reactions", "Réactions"],
  ["commentaires", "Commentaires"], ["partages", "Partages / republications"], ["enregistrements", "Enregistrements"],
  ["vues_hors_site", "Vues hors site"]
];
const AIDES_FORMAT = {
  xlsx: "Classeur Excel : Synthèse, Publications, Plages prévues, Par mois, Relevés.",
  csv: "Fichier CSV : la liste des publications seule (une ligne par publication), sans la synthèse.",
  pdf: "Rapport mis en page avec graphiques et liens : choisissez « Enregistrer au format PDF » dans la fenêtre d'impression."
};
const TAUX = [["taux_clics", "Taux de clics"], ["taux_engagement", "Taux d'engagement"]];

const $ = id => document.getElementById(id);
const p2 = n => String(n).padStart(2, "0");
const cle = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const lireDate = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
const decaler = (k, n) => { const d = lireDate(k); d.setDate(d.getDate() + n); return cle(d); };
const fmtCourt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
const fmtJourSem = new Intl.DateTimeFormat("fr-FR", { weekday: "long" });
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const fmtHorodatage = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const fmtNb = new Intl.NumberFormat("fr-FR");
const fmtTaux = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateFr = k => k ? fmtCourt.format(lireDate(k)) : "";
const libelle = c => (CATEGORIES[c] || { libelle: c }).libelle;
const pluriel = (n, s, p = s + "s") => `${fmtNb.format(n)} ${n > 1 ? p : s}`;

// ── Données ──
// Charge les lignes du calendrier et les relevés utiles à la période [du, au].
async function chargerDonnees(du, au) {
  const lignes = await chargerPublications(decaler(du, -MARGE_JOURS), decaler(au, MARGE_JOURS));
  const mesures = await chargerMesures(lignes.filter(p => p.statut === "publie").map(p => p.id));
  return { lignes, mesures };
}

// Sélection selon le service, la période et la plateforme.
function selectionner(donnees, { service, du, au, plateforme }) {
  const dans = k => k && k >= du && k <= au;
  const pf = p => !plateforme || p.plateforme === plateforme;
  const pourService = c => service ? c === service : true;
  const publiees = donnees.lignes
    .filter(p => p.statut === "publie" && pf(p) && pourService(p.categorie) && dans(p.publie_le || p.jour))
    .map(p => ({ ...p, date: p.publie_le || p.jour }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.plateforme.localeCompare(b.plateforme));
  const plages = donnees.lignes
    .filter(p => p.prevue !== false && pf(p) && dans(p.jour))
    .map(p => ({ ...p, service_prevu: p.categorie_prevue || p.categorie }))
    .filter(p => service ? p.service_prevu === service : true)
    .sort((a, b) => a.jour.localeCompare(b.jour) || a.plateforme.localeCompare(b.plateforme));
  // Relevés des publications retenues, et le dernier de chacune.
  const ids = new Set(publiees.map(p => p.id));
  const releves = donnees.mesures.filter(m => ids.has(m.publication_id));
  const dernier = new Map(), nbReleves = new Map();
  for (const m of releves) {
    nbReleves.set(m.publication_id, (nbReleves.get(m.publication_id) || 0) + 1);
    const d = dernier.get(m.publication_id);
    if (!d || m.releve_le > d.releve_le || (m.releve_le === d.releve_le && (m.cree_le || "") >= (d.cree_le || ""))) dernier.set(m.publication_id, m);
  }
  return { publiees, plages, releves, dernier, nbReleves };
}

// Indicateurs d'un ensemble de publications et de plages.
function indicateurs(publiees, plages, dernier, auj) {
  const attribuees = plages.filter(p => p.service_prevu !== "Republication");
  const passees = attribuees.filter(p => p.jour < auj);
  const utilisees = passees.filter(p => p.statut === "publie");
  const mes = publiees.map(p => dernier.get(p.id)).filter(Boolean);
  const somme = k => mes.some(m => m[k] != null) ? mes.reduce((s, m) => s + (m[k] != null ? Number(m[k]) : 0), 0) : null;
  const moy = k => { const v = mes.map(m => m[k]).filter(x => x != null).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const impr = somme("impressions");
  const nbImpr = mes.filter(m => m.impressions != null).length;
  return {
    plages: attribuees.length,
    plagesImportantes: attribuees.filter(p => p.importante).length,
    passees: passees.length,
    utilisees: utilisees.length,
    utilisation: passees.length ? utilisees.length / passees.length : null,
    publiees: publiees.length,
    surSaPlage: publiees.filter(p => p.prevue !== false && (p.categorie_prevue || p.categorie) === p.categorie).length,
    autrePlage: publiees.filter(p => p.prevue !== false && p.categorie_prevue && p.categorie_prevue !== p.categorie).length,
    hors: publiees.filter(p => p.prevue === false).length,
    decalees: publiees.filter(p => p.prevue !== false && p.publie_le && p.publie_le !== p.jour).length,
    importantes: publiees.filter(p => p.importante).length,
    avecLien: publiees.filter(p => p.lien).length,
    mesurees: mes.length,
    ...Object.fromEntries(METRIQUES.map(([k]) => [k, somme(k)])),
    imprMoy: nbImpr ? impr / nbImpr : null,
    taux_clics: moy("taux_clics"),
    taux_engagement: moy("taux_engagement")
  };
}

// Situation d'une publication par rapport au prévisionnel.
function situation(p) {
  if (p.prevue === false) return "Hors prévision";
  const n = [];
  n.push(p.categorie_prevue && p.categorie_prevue !== p.categorie ? `Sur une plage ${libelle(p.categorie_prevue)}` : "Sur sa plage");
  if (p.publie_le && p.publie_le !== p.jour) n.push(`publiée à une autre date (plage du ${dateFr(p.jour)})`);
  return n.join(", ");
}
function etatPlage(p, auj) {
  if (p.statut === "publie") return "Utilisée";
  return p.jour < auj ? "Non utilisée" : "À venir";
}

// ── Cellules typées (SheetJS) ──
const EPOQUE = Date.UTC(1899, 11, 30);
const cDate = k => { if (!k) return null; const [a, m, j] = k.split("-").map(Number); return { t: "n", v: (Date.UTC(a, m - 1, j) - EPOQUE) / 86400000, z: "dd/mm/yyyy" }; };
const cNb = v => v == null ? null : { t: "n", v: Number(v), z: "#,##0" };
const cDec = v => v == null ? null : { t: "n", v: Number(v), z: "#,##0.0" };
const cPct = (v, fraction = false) => v == null ? null : { t: "n", v: fraction ? v : Number(v) / 100, z: "0.00%" };
const cLien = url => url ? { t: "s", v: url, l: { Target: url, Tooltip: "Ouvrir la publication" } } : null;
const cTxt = v => v == null || v === "" ? null : { t: "s", v: String(v) };

function feuille(XLSX, lignes, largeurs, { filtre = false } = {}) {
  const ws = {};
  let maxC = 0;
  lignes.forEach((ligne, r) => {
    ligne.forEach((c, col) => {
      if (c == null) return;
      const cell = typeof c === "object" ? c : typeof c === "number" ? { t: "n", v: c } : { t: "s", v: String(c) };
      ws[XLSX.utils.encode_cell({ r, c: col })] = cell;
      maxC = Math.max(maxC, col);
    });
  });
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(lignes.length - 1, 0), c: Math.max(maxC, largeurs.length - 1) } });
  ws["!cols"] = largeurs.map(w => ({ wch: w }));
  if (filtre && lignes.length > 1) ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: lignes.length - 1, c: largeurs.length - 1 } }) };
  return ws;
}

// ── Lignes des feuilles ──
const ENTETE_PUBLICATIONS = ["Service qui a publié", "Date de publication", "Jour", "Plateforme", "Publication importante",
  "Situation", "Plage prévue le", "Service de la plage", "Texte (début)", "Lien",
  "Dernier relevé le", ...METRIQUES.map(m => m[1]), ...TAUX.map(t => t[1]), "Nombre de relevés", "Origine du relevé"];
const LARGEURS_PUBLICATIONS = [18, 13, 10, 11, 11, 34, 13, 18, 60, 48, 13, ...METRIQUES.map(() => 12), 12, 13, 10, 16];

function lignePublication(p, m, nb, texte) {
  const tx = (p.texte || "").replace(/\s+/g, " ").trim();
  return [
    libelle(p.categorie), texte ? dateFr(p.date) : cDate(p.date), fmtJourSem.format(lireDate(p.date)), p.plateforme,
    p.importante ? "Oui" : "Non", situation(p),
    p.prevue === false ? null : (texte ? dateFr(p.jour) : cDate(p.jour)),
    p.prevue === false ? null : libelle(p.categorie_prevue || p.categorie),
    tx || null, texte ? (p.lien || "") : cLien(p.lien),
    m ? (texte ? dateFr(m.releve_le) : cDate(m.releve_le)) : null,
    ...METRIQUES.map(([k]) => m && m[k] != null ? (texte ? m[k] : cNb(m[k])) : null),
    ...TAUX.map(([k]) => m && m[k] != null ? (texte ? fmtTaux.format(m[k]) + " %" : cPct(m[k])) : null),
    texte ? (nb || 0) : cNb(nb || 0),
    m ? (m.source === "export_linkedin" ? "Export LinkedIn" : "Saisie") : null
  ];
}

function classeur(XLSX, sel, choix, auj) {
  const { publiees, plages, releves, dernier, nbReleves } = sel;
  const { service, du, au, plateforme } = choix;
  const wb = XLSX.utils.book_new();
  const services = service ? [service] : SERVICES;

  // 1. Synthèse
  const colonnes = services.map(s => ({
    titre: libelle(s),
    k: indicateurs(publiees.filter(p => p.categorie === s), plages.filter(p => p.service_prevu === s), dernier, auj)
  }));
  if (!service) colonnes.push({ titre: "Ensemble", k: indicateurs(publiees, plages, dernier, auj) });
  const LIGNES_KPI = [
    ["Plages prévues attribuées", k => cNb(k.plages)],
    ["  dont plages importantes", k => cNb(k.plagesImportantes)],
    ["Plages passées (avant aujourd'hui)", k => cNb(k.passees)],
    ["  dont utilisées (publication faite)", k => cNb(k.utilisees)],
    ["Taux d'utilisation des plages passées", k => cPct(k.utilisation, true)],
    ["Publications publiées", k => cNb(k.publiees)],
    ["  dont sur sa plage", k => cNb(k.surSaPlage)],
    ["  dont sur la plage d'un autre service", k => cNb(k.autrePlage)],
    ["  dont hors prévision", k => cNb(k.hors)],
    ["  dont publiées à une autre date que la plage", k => cNb(k.decalees)],
    ["  dont publications importantes", k => cNb(k.importantes)],
    ["Publications avec lien", k => cNb(k.avecLien)],
    ["Publications mesurées (au moins un relevé)", k => cNb(k.mesurees)],
    ...METRIQUES.map(([c, l]) => [`${l} (somme)`, k => cNb(k[c])]),
    ["Impressions moyennes par publication mesurée", k => cDec(k.imprMoy)],
    ["Taux de clics moyen", k => cPct(k.taux_clics)],
    ["Taux d'engagement moyen", k => cPct(k.taux_engagement)]
  ];
  const synth = [
    ["Publications réseaux sociaux : export par service"],
    ["Service", service ? libelle(service) : "Tous les services"],
    ["Période", `du ${dateFr(du)} au ${dateFr(au)}`],
    ["Plateforme", plateforme || "LinkedIn et Instagram"],
    ["Exporté le", fmtHorodatage.format(new Date())],
    [],
    ["Indicateur", ...colonnes.map(c => c.titre)],
    ...LIGNES_KPI.map(([nom, f]) => [nom, ...colonnes.map(c => f(c.k))]),
    [],
    ["Règles de calcul"],
    ["• Une publication compte pour le service qui l'a publiée, à sa date réelle de publication."],
    ["• Une plage prévue compte pour le service à qui elle était attribuée, à sa date prévue ; les plages « Republication / plage mobilisable » ne sont pas comptées."],
    ["• Une plage passée est « utilisée » si une publication y a été faite, quel que soit le service qui a publié."],
    ["• Résultats : dernier relevé connu de chaque publication (voir la feuille « Relevés » pour l'historique). Une case vide signifie « non mesuré »."],
    ["• Taux moyens : moyenne simple des taux des publications mesurées."]
  ];
  XLSX.utils.book_append_sheet(wb, feuille(XLSX, synth, [46, ...colonnes.map(() => 14)]), "Synthèse");

  // 2. Publications
  const pubs = [ENTETE_PUBLICATIONS, ...publiees.map(p => lignePublication(p, dernier.get(p.id), nbReleves.get(p.id), false))];
  XLSX.utils.book_append_sheet(wb, feuille(XLSX, pubs, LARGEURS_PUBLICATIONS, { filtre: true }), "Publications");

  // 3. Plages prévues
  const pl = [["Date prévue", "Jour", "Plateforme", "Service prévu", "Plage importante", "État", "Publiée le", "Publiée par", "Lien"],
    ...plages.map(p => [cDate(p.jour), fmtJourSem.format(lireDate(p.jour)), p.plateforme, libelle(p.service_prevu), p.importante ? "Oui" : "Non",
      etatPlage(p, auj), p.statut === "publie" ? cDate(p.publie_le || p.jour) : null, p.statut === "publie" ? libelle(p.categorie) : null, cLien(p.lien)])];
  XLSX.utils.book_append_sheet(wb, feuille(XLSX, pl, [12, 10, 11, 30, 11, 13, 12, 18, 48], { filtre: true }), "Plages prévues");

  // 4. Par mois (et par service)
  const mois = [];
  for (let d = new Date(+du.slice(0, 4), +du.slice(5, 7) - 1, 1); cle(d) <= au; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) mois.push(cle(d).slice(0, 7));
  const pm = [["Mois", "Service", "Plages prévues attribuées", "Publications publiées", "Publications mesurées", "Impressions", "Impressions moyennes par publication mesurée", "Clics", "Réactions", "Taux d'engagement moyen"]];
  for (const mo of mois) for (const s of services) {
    const k = indicateurs(publiees.filter(p => p.categorie === s && p.date.startsWith(mo)), plages.filter(p => p.service_prevu === s && p.jour.startsWith(mo)), dernier, auj);
    const titre = fmtMois.format(lireDate(mo + "-01"));
    pm.push([titre.charAt(0).toUpperCase() + titre.slice(1), libelle(s), cNb(k.plages), cNb(k.publiees), cNb(k.mesurees), cNb(k.impressions), cDec(k.imprMoy), cNb(k.clics), cNb(k.reactions), cPct(k.taux_engagement)]);
  }
  XLSX.utils.book_append_sheet(wb, feuille(XLSX, pm, [16, 18, 12, 12, 12, 12, 16, 10, 10, 14], { filtre: true }), "Par mois");

  // 5. Relevés (historique complet des publications retenues)
  const parId = new Map(publiees.map(p => [p.id, p]));
  const rel = [["Date de publication", "Service qui a publié", "Plateforme", "Lien", "Relevé le", ...METRIQUES.map(m => m[1]), ...TAUX.map(t => t[1]), "Origine", "Dernier relevé", "Note"],
    ...[...releves].sort((a, b) => (parId.get(a.publication_id).date).localeCompare(parId.get(b.publication_id).date) || a.releve_le.localeCompare(b.releve_le))
      .map(m => { const p = parId.get(m.publication_id); return [cDate(p.date), libelle(p.categorie), p.plateforme, cLien(p.lien), cDate(m.releve_le),
        ...METRIQUES.map(([k]) => cNb(m[k])), ...TAUX.map(([k]) => cPct(m[k])), m.source === "export_linkedin" ? "Export LinkedIn" : "Saisie",
        dernier.get(p.id) === m ? "Oui" : "Non", cTxt(m.note)]; })];
  XLSX.utils.book_append_sheet(wb, feuille(XLSX, rel, [13, 18, 11, 48, 12, ...METRIQUES.map(() => 12), 12, 13, 15, 12, 40], { filtre: true }), "Relevés");
  return wb;
}

function csv(sel) {
  const cellule = v => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;          // pas de formule exécutée à l'ouverture
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const lignes = [ENTETE_PUBLICATIONS, ...sel.publiees.map(p => lignePublication(p, sel.dernier.get(p.id), sel.nbReleves.get(p.id), true))];
  return "\uFEFF" + lignes.map(l => l.map(cellule).join(";")).join("\r\n");
}

const nomFichier = ({ service, du, au, plateforme }, ext) =>
  ["publications", service ? libelle(service).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") : "tous-services",
    plateforme ? plateforme.toLowerCase() : null, du, "au", au].filter(Boolean).join("-") + "." + ext;

function telecharger(blob, nom) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ── Fenêtre d'export ──
// contexte() renvoie { annee, plateforme } : les filtres affichés au moment de l'ouverture.
export function installerExportPublications(boutons, contexte) {
  const dlg = $("dialogue-export"), form = $("form-export"), msg = $("message-export"), apercu = $("apercu-export"), btn = $("valider-export");
  const champ = n => form.elements[n];
  const dire = (texte, cls = "") => { msg.textContent = texte; msg.className = "message-mdp" + (cls ? " " + cls : ""); };
  let cache = null;      // { du, au, promesse } : données chargées pour la période
  let jeton = 0;

  const sel = champ("service");
  sel.replaceChildren(new Option("Tous les services", ""), ...SERVICES.map(s => new Option(libelle(s), s)));

  const choix = () => ({ service: sel.value, du: champ("du").value, au: champ("au").value, plateforme: champ("plateforme").value, format: form.querySelector('[name="format"]:checked').value });
  const valide = c => /^\d{4}-\d{2}-\d{2}$/.test(c.du) && /^\d{4}-\d{2}-\d{2}$/.test(c.au) && c.du <= c.au;

  async function donnees(c) {
    if (!cache || cache.du !== c.du || cache.au !== c.au) {
      cache = { du: c.du, au: c.au, promesse: chargerDonnees(c.du, c.au) };
      cache.promesse.catch(() => { cache = null; });
    }
    return cache.promesse;
  }

  async function majApercu() {
    const c = choix(), n = ++jeton;
    if (!valide(c)) { apercu.textContent = ""; btn.disabled = true; dire(c.du && c.au && c.du > c.au ? "La date de début doit précéder la date de fin." : "Indiquez les deux dates de la période.", "erreur"); return; }
    dire(""); btn.disabled = false; apercu.textContent = "Calcul…";
    try {
      const s = selectionner(await donnees(c), c);
      if (n !== jeton) return;
      const k = indicateurs(s.publiees, s.plages, s.dernier, cle(new Date()));
      apercu.textContent = `${pluriel(k.publiees, "publication publiée", "publications publiées")} (dont ${fmtNb.format(k.mesurees)} mesurée${k.mesurees > 1 ? "s" : ""}, ${fmtNb.format(k.avecLien)} avec lien), ${pluriel(k.plages, "plage prévue", "plages prévues")}.`;
    } catch (e) { if (n === jeton) { apercu.textContent = ""; dire("Les données n'ont pas pu être lues : " + e.message, "erreur"); } }
  }

  function periode(du, au) { champ("du").value = du; champ("au").value = au; majApercu(); }
  form.querySelectorAll("[data-periode]").forEach(b => b.addEventListener("click", () => {
    const an = +champ("annee-ref").value || new Date().getFullYear(), auj = cle(new Date());
    const v = b.dataset.periode;
    if (v === "annee") periode(`${an}-01-01`, `${an}-12-31`);
    if (v === "s1") periode(`${an}-01-01`, `${an}-06-30`);
    if (v === "s2") periode(`${an}-07-01`, `${an}-12-31`);
    if (v === "tout") periode("2024-01-01", auj > `${an}-12-31` ? auj : `${an}-12-31`);
  }));
  for (const n of ["service", "du", "au", "plateforme"]) champ(n).addEventListener("change", majApercu);
  form.querySelectorAll('[name="format"]').forEach(r => r.addEventListener("change", () => {
    if (r.checked) $("format-export-aide").textContent = AIDES_FORMAT[r.value];
  }));

  const ouvrir = () => {
    const { annee, plateforme } = contexte();
    champ("annee-ref").value = annee;
    form.querySelectorAll("[data-periode] .an").forEach(s => { s.textContent = annee; });
    champ("plateforme").value = plateforme || "";
    champ("du").value = `${annee}-01-01`; champ("au").value = `${annee}-12-31`;
    form.querySelectorAll('[name="format"]').forEach(r => { if (r.checked) $("format-export-aide").textContent = AIDES_FORMAT[r.value]; });
    dire(""); btn.disabled = false; dlg.showModal(); majApercu();
  };
  for (const b of boutons) b.addEventListener("click", ouvrir);
  $("annuler-export").addEventListener("click", () => dlg.close());

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const c = choix();
    if (!valide(c)) return majApercu();
    btn.disabled = true; dire("Préparation du fichier…", "ok");
    try {
      const s = selectionner(await donnees(c), c);
      if (c.format === "pdf") {
        const { imprimerRapport } = await import("./rapport-publications.js?v=20261217c");
        dire("");
        dlg.close();
        await imprimerRapport(s, c, cle(new Date()));
        btn.disabled = false;
        return;
      }
      if (c.format === "csv") telecharger(new Blob([csv(s)], { type: "text/csv;charset=utf-8" }), nomFichier(c, "csv"));
      else {
        const XLSX = await chargerSheetJS();
        const wb = classeur(XLSX, s, c, cle(new Date()));
        const octets = XLSX.write(wb, { bookType: "xlsx", type: "array", compression: true });
        telecharger(new Blob([octets], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), nomFichier(c, "xlsx"));
      }
      dire("Fichier téléchargé.", "ok");
    } catch (err) { dire("L'export a échoué : " + err.message, "erreur"); }
    btn.disabled = false;
  });
}

// Pour les tests (sans navigateur) : mêmes calculs que la fenêtre.
export { selectionner, indicateurs, situation, etatPlage, SERVICES };
export const _test = { selectionner, indicateurs, classeur, csv, nomFichier, situation };
