// Onglet admin « Indicateurs outils » : usage anonyme des outils de
// communication, mesuré par assets/js/mesure.js (table usages_outils).
// Ce module construit tout le contenu de la section qu'on lui donne ; le
// tableau de bord l'appelle à l'ouverture de l'onglet :
//   const ind = installerIndicateurs(section, { charger, demo });
//   ind.afficher();      // à chaque affichage de l'onglet (lecture au 1er affichage)
// Textes insérés par textContent uniquement.

import { barresVerticales, barresHorizontales } from "./graphiques.js?v=20261217c";

export const OUTILS = {
  accueil:      { nom: "Page d'accueil du site", court: "Accueil du site",          c: "#8A8F9C" },
  portail:      { nom: "Page « Outils de communication »", court: "Page des outils", c: "#5A5E67" },
  demande:      { nom: "Demande de création de support", court: "Demande de support",           c: "#F39200" },
  synthesia:    { nom: "Demande de vidéo Synthesia", court: "Vidéo Synthesia",      c: "#C0392B" },
  mailing:      { nom: "Mailing", court: "Mailing",                 c: "#154194" },
  reseaux:      { nom: "Créateur de visuels réseaux sociaux", court: "Visuels réseaux",  c: "#5BC1DC" },
  supports:     { nom: "Créateur de supports de communication", court: "Supports de communication",       c: "#3D6BC4" },
  carte:        { nom: "Générateur de carte académique", court: "Carte académique",            c: "#2E7D4F" },
  publications: { nom: "Calendrier de publications", court: "Calendrier publications",     c: "#7B4FA8" },
  annuaire:     { nom: "Annuaire", court: "Annuaire",                        c: "#1F6E85" }
};

// Libellés des événements. cle = action clé (production d'un résultat),
// sinon simple usage (navigation, consultation).
const EV = {
  ouverture:            { l: "Ouvertures" },
  temps:                { l: "Temps actif" },
  lien:                 { l: "Liens vers un autre outil" },
  presentation:         { l: "Fenêtres de présentation ouvertes" },
  en_savoir_plus:       { l: "« En savoir plus » dépliés" },
  aide_ouverte:         { l: "Tutoriels « Besoin d'aide ? » ouverts" },
  aide_voir:            { l: "Retours du tutoriel vers le formulaire" },
  telechargement:       { l: "Fichiers téléchargés", cle: true },
  impression:           { l: "Impressions ou PDF", cle: true },
  demande_envoyee:      { l: "Demandes envoyées", cle: true },
  support_demande:      { l: "Supports demandés" },
  demande_urgente:      { l: "Demandes urgentes" },
  saisie_commencee:     { l: "Formulaires commencés" },
  formulaire_incomplet: { l: "Envois bloqués (champs manquants)" },
  envoi_echoue:         { l: "Envois en échec (réseau ou serveur)" },
  formulaire_ouvert:    { l: "Formulaires Synthesia ouverts", cle: true },
  mailing_cree:         { l: "Mailings créés", cle: true },
  mail_copie:           { l: "Mails copiés pour envoi", cle: true },
  objet_copie:          { l: "Objets copiés" },
  texte_copie:          { l: "Textes seuls copiés", cle: true },
  html_copie:           { l: "Codes HTML copiés", cle: true },
  onglet_pdc:           { l: "Visites de l'onglet « Préparer PDC »" },
  pdc_vers_mailing:     { l: "Programmations PDC mises en mailing", cle: true },
  import_sauvegarde:    { l: "Sauvegardes réimportées" },
  nouveau_visuel:       { l: "Nouveaux visuels commencés" },
  support_cree:         { l: "Supports créés", cle: true },
  support_ajoute:       { l: "Supports ajoutés à un projet", cle: true },
  format_change:        { l: "Déclinaisons dans un autre format" },
  page_ajoutee:         { l: "Pages ajoutées à un support" },
  style_change:         { l: "Changements de style" },
  image_copiee:         { l: "Cartes copiées dans le presse-papiers", cle: true },
  vue:                  { l: "Changements d'affichage" },
  filtre_service:       { l: "Filtres par service" },
  acces_ouvert:         { l: "Annuaires ouverts avec le code" },
  code_refuse:          { l: "Codes refusés" },
  annuaire_indisponible:{ l: "Annuaire indisponible" },
  recherche:            { l: "Recherches" },
  fiche_vue:            { l: "Fiches contact consultées" },
  qr_selection:         { l: "QR codes de sélection affichés", cle: true },
  qr_contact:           { l: "QR codes d'un contact affichés", cle: true }
};
// Libellé propre à un outil.
const EV_OUTIL = {
  "supports.impression": "Exports PDF (par impression)",
  "reseaux.telechargement": "Visuels téléchargés",
  "carte.telechargement": "Cartes exportées",
  "annuaire.telechargement": "Fichiers contacts (.vcf)",
  "mailing.telechargement": "Fichiers téléchargés (.eml, .html, sauvegardes)",
  "publications.impression": "Calendriers imprimés ou PDF"
};
const libEv = (o, e) => EV_OUTIL[o + "." + e] || (EV[e] && EV[e].l) || e.replace(/_/g, " ");
const estCle = e => !!(EV[e] && EV[e].cle);

const PROVENANCES = { direct: "Accès direct", externe: "Autre site", rechargement: "Rechargement de la page",
  "autre page": "Autre page du site", admin: "Espace administrateur" };
const libProv = p => PROVENANCES[p] || (OUTILS[p] ? OUTILS[p].court : p);
const APPAREILS = { ordinateur: "Ordinateur", tablette: "Tablette", mobile: "Téléphone" };

const PERIODES = [
  ["7", "7 derniers jours"], ["30", "30 derniers jours"], ["90", "3 derniers mois"],
  ["365", "12 derniers mois"], ["annee", "Depuis le 1er janvier"], ["tout", "Depuis le début de la mesure"]
];
const JOURS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];
const TRANCHES = [[0, 8, "Avant 8 h"], [8, 10, "8 h – 10 h"], [10, 12, "10 h – 12 h"], [12, 14, "12 h – 14 h"],
  [14, 16, "14 h – 16 h"], [16, 18, "16 h – 18 h"], [18, 24, "Après 18 h"]];

const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };
const nb = new Intl.NumberFormat("fr-FR");
const pct = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 });
const fmtDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });
const fmtDateHeure = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const partsParis = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", weekday: "short", hourCycle: "h23" });
const JOURS_COURTS = { "lun.": 0, "mar.": 1, "mer.": 2, "jeu.": 3, "ven.": 4, "sam.": 5, "dim.": 6 };

export function duree(s) {
  s = Math.round(s || 0);
  if (s < 60) return s + " s";
  const m = Math.round(s / 60);
  if (m < 60) return m + " min";
  const h = Math.floor(m / 60), r = m % 60;
  return h + " h" + (r ? " " + String(r).padStart(2, "0") : "");
}

// Jour (AAAA-MM-JJ), heure et jour de semaine (0 = lundi) à Paris.
function heureParis(iso) {
  const p = Object.fromEntries(partsParis.formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return { jour: `${p.year}-${p.month}-${p.day}`, heure: Number(p.hour), js: JOURS_COURTS[String(p.weekday).toLowerCase()] ?? 0 };
}
const cleJour = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Début de la période choisie, et de la période précédente de même durée (null : pas de comparaison).
function bornes(periode, maintenant = new Date()) {
  const j0 = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  if (periode === "tout") return { debut: null, avant: null, jours: null };
  if (periode === "annee") {
    const debut = new Date(maintenant.getFullYear(), 0, 1);
    const ecoule = maintenant - debut;
    const avant = new Date(debut.getFullYear() - 1, 0, 1);   // même durée écoulée, l'an dernier
    return { debut, avant, finAvant: new Date(avant.getTime() + ecoule), jours: Math.ceil(ecoule / 864e5) };
  }
  const n = Number(periode);
  const debut = new Date(j0); debut.setDate(debut.getDate() - (n - 1));
  const avant = new Date(debut); avant.setDate(avant.getDate() - n);
  return { debut, avant, finAvant: debut, jours: n };
}

// ── Agrégats ──
function agreger(lignes) {
  const parOutil = {};
  const visites = new Set();
  let ouvertures = 0, temps = 0, actions = 0;
  for (const l of lignes) {
    const o = parOutil[l.outil] || (parOutil[l.outil] = { outil: l.outil, ouvertures: 0, visites: new Set(), temps: 0, actions: 0, mobile: 0, ev: {}, prov: {}, dernier: null });
    visites.add(l.visite); o.visites.add(l.visite);
    if (!o.dernier || l.cree_le > o.dernier) o.dernier = l.cree_le;
    if (l.evenement === "ouverture") {
      ouvertures++; o.ouvertures++;
      if (l.appareil !== "ordinateur") o.mobile++;
      const p = l.detail || "direct"; o.prov[p] = (o.prov[p] || 0) + 1;
      continue;
    }
    if (l.evenement === "temps") { temps += l.valeur || 0; o.temps += l.valeur || 0; continue; }
    if (estCle(l.evenement)) { actions++; o.actions++; }
    const e = o.ev[l.evenement] || (o.ev[l.evenement] = { n: 0, somme: 0, details: {} });
    e.n++; e.somme += l.valeur || 0;
    if (l.detail) e.details[l.detail] = (e.details[l.detail] || 0) + 1;
  }
  return { parOutil, visites: visites.size, ouvertures, temps, actions };
}

function evolution(v, avant) {
  if (avant == null) return null;
  if (!avant) return v ? "nouveau sur la période" : null;
  const r = (v - avant) / avant;
  if (Math.abs(r) < 0.005) return "stable par rapport à la période précédente";
  return (r > 0 ? "▲ +" : "▼ ") + pct.format(r).replace("-", "−").replace("+", "") + " par rapport à la période précédente";
}

// Données fictives pour le mode démonstration (même forme que la table).
function donneesDemo() {
  let graine = 7;
  const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const choix = t => t[Math.floor(alea() * t.length)];
  const lignes = [];
  const poids = { portail: 9, accueil: 6, demande: 4, mailing: 5, reseaux: 5, supports: 4, publications: 3, annuaire: 3, carte: 1, synthesia: 1 };
  const actionsDemo = {
    demande: [["saisie_commencee"], ["demande_envoyee", ["CAFOC", "DAVA", "GRETA", "CFA", "GIP FCIP"]], ["support_demande", ["Affiche", "Flyer / dépliant", "Publication réseaux sociaux", "Vidéo"]]],
    mailing: [["mailing_cree", ["Annonce de formation", "Programmation PDC", "Lettre d'information"]], ["mail_copie"], ["objet_copie"], ["telechargement", ["eml", "html"]], ["onglet_pdc"]],
    reseaux: [["nouveau_visuel", ["LinkedIn", "Instagram"]], ["telechargement", ["png · LinkedIn · annonce", "png · Instagram · forum", "pdf · LinkedIn · carrousel", "zip · Instagram · carrousel"]]],
    supports: [["support_cree", ["affiche-A3 · gip", "création guidée · flyer-A5 · cfa", "depliant-3v · dava"]], ["impression", ["pdf imprimeur · affiche-A3", "pdf fini · flyer-A5"]], ["telechargement", ["png web · affiche-A3", "json"]]],
    publications: [["vue", ["semestre", "effectif"]], ["filtre_service", ["CAFOC", "DAVA/DABM", "CFA-A"]], ["impression", ["semestre portrait · LinkedIn", "échéancier de service"]]],
    annuaire: [["acces_ouvert"], ["recherche"], ["fiche_vue"], ["qr_selection"], ["telechargement", ["vcf sélection", "vcf contact"]]],
    carte: [["telechargement", ["png 2000 px", "svg"]], ["image_copiee"]],
    synthesia: [["formulaire_ouvert", ["Syren", "Studio"]]],
    portail: [["presentation", ["demande", "mailing", "reseaux", "supports", "publications"]], ["lien", ["demande", "mailing", "reseaux", "supports", "publications", "annuaire"]]],
    accueil: [["lien", ["portail", "admin"]]]
  };
  const tirage = Object.entries(poids).flatMap(([o, p]) => Array(p).fill(o));
  const maintenant = Date.now();
  for (let k = 0; k < 900; k++) {
    const jour = Math.floor(alea() ** 1.6 * 400);
    const d = new Date(maintenant - jour * 864e5);
    const sem = d.getDay(); if ((sem === 0 || sem === 6) && alea() < 0.85) continue;
    d.setHours(8 + Math.floor(alea() * 10), Math.floor(alea() * 60));
    const outil = choix(tirage), visite = "demo-" + k, appareil = alea() < 0.78 ? "ordinateur" : alea() < 0.6 ? "mobile" : "tablette";
    const admin = alea() < 0.12;
    const base = { outil, visite, appareil, admin };
    lignes.push({ ...base, cree_le: d.toISOString(), evenement: "ouverture", detail: choix(["direct", "portail", "portail", "accueil", "externe"]), valeur: null });
    lignes.push({ ...base, cree_le: d.toISOString(), evenement: "temps", detail: null, valeur: Math.round(30 + alea() * (["mailing", "reseaux", "supports"].includes(outil) ? 1500 : 240)) });
    for (const [ev, det] of actionsDemo[outil] || []) {
      const n = alea() < 0.55 ? 1 + Math.floor(alea() * 2) : 0;
      for (let i = 0; i < n; i++) lignes.push({ ...base, cree_le: d.toISOString(), evenement: ev, detail: det ? choix(det) : null, valeur: ev === "demande_envoyee" ? 1 + Math.floor(alea() * 3) : null });
    }
  }
  return lignes.sort((a, b) => a.cree_le.localeCompare(b.cree_le));
}

export function installerIndicateurs(section, { charger, demo = false }) {
  const etat = { periode: "30", outil: "", admin: false, lignes: null, depuis: undefined, chargement: null, erreur: null };

  // ── Structure ──
  section.replaceChildren();
  const barre = el("div", "indic-barre");
  const titre = el("h2", null, "Indicateurs outils");
  const filtres = el("div", "indic-filtres");
  const selPeriode = el("select"); selPeriode.setAttribute("aria-label", "Période");
  for (const [v, l] of PERIODES) { const o = el("option", null, l); o.value = v; selPeriode.append(o); }
  selPeriode.value = etat.periode;
  const selOutil = el("select"); selOutil.setAttribute("aria-label", "Outil");
  { const o = el("option", null, "Tous les outils"); o.value = ""; selOutil.append(o); }
  for (const [k, v] of Object.entries(OUTILS)) { const o = el("option", null, v.nom); o.value = k; selOutil.append(o); }
  const lblAdmin = el("label", "io-case");
  const caseAdmin = el("input"); caseAdmin.type = "checkbox";
  lblAdmin.append(caseAdmin, " Inclure les usages des administrateurs");
  lblAdmin.title = "Usages faits depuis un navigateur où un administrateur est connecté (essais, démonstrations)";
  const btnActu = el("button", "bouton secondaire petit", "Actualiser"); btnActu.type = "button";
  const btnCsv = el("button", "bouton secondaire petit", "Exporter (CSV)"); btnCsv.type = "button";
  filtres.append(selPeriode, selOutil, lblAdmin, btnActu, btnCsv);
  barre.append(titre, filtres);

  const erreur = el("div", "alerte erreur"); erreur.setAttribute("role", "alert"); erreur.hidden = true;
  const statut = el("p", "io-statut"); statut.setAttribute("aria-live", "polite");
  const cartes = el("div", "indic-cartes bord-cartes io-cartes");
  const grille = el("div", "bord-grille");
  const grEvolution = el("div", "bord-carte large");
  const grOutils = el("div", "bord-carte");
  const grAppareils = el("div", "bord-carte");
  const blocRecap = el("div", "bord-carte large");
  const blocMoments = el("div", "bord-carte");
  const grProvenance = el("div", "bord-carte");
  grille.append(grEvolution, grOutils, grAppareils, blocRecap, blocMoments, grProvenance);
  const titreDetail = el("h3", "io-titre-detail", "Détail par outil");
  const details = el("div", "io-details");
  const aide = el("p", "aide");
  aide.textContent = "Mesure anonyme : ni nom, ni adresse IP, ni cookie, ni texte saisi. Une « visite » correspond à un onglet du navigateur (elle prend fin à sa fermeture). "
    + "Le temps actif ne compte que les moments où l'outil est affiché et utilisé (au plus 2 minutes sans geste). "
    + "Les usages des administrateurs sont repérés quand un administrateur est connecté sur le même navigateur. Données gardées 25 mois.";
  section.append(barre, erreur, statut, cartes, grille, titreDetail, details, aide);

  selPeriode.addEventListener("change", () => { etat.periode = selPeriode.value; lire(); });
  selOutil.addEventListener("change", () => { etat.outil = selOutil.value; rendre(); });
  caseAdmin.addEventListener("change", () => { etat.admin = caseAdmin.checked; rendre(); });
  btnActu.addEventListener("click", () => { etat.depuis = undefined; lire(true); });
  btnCsv.addEventListener("click", exporterCsv);
  let attente = null, largeur = innerWidth;
  addEventListener("resize", () => {
    clearTimeout(attente);
    attente = setTimeout(() => { if (!section.hidden && innerWidth !== largeur) { largeur = innerWidth; rendre(); } }, 300);
  });

  // ── Lecture ──
  async function lire(force) {
    const b = bornes(etat.periode);
    const depuis = b.avant || b.debut;   // période précédente incluse, pour la comparaison
    const iso = depuis ? depuis.toISOString() : null;
    // Les lignes déjà lues couvrent-elles la période ?
    if (!force && etat.lignes && (etat.depuis === null || (iso && etat.depuis <= iso))) { rendre(); return; }
    statut.textContent = "Lecture des mesures…";
    erreur.hidden = true;
    try {
      const lignes = demo ? donneesDemo() : await charger(iso);
      etat.lignes = lignes; etat.depuis = demo ? null : iso;
      etat.lu = new Date();
    } catch (e) {
      erreur.textContent = "Les mesures n'ont pas pu être lues : " + e.message;
      erreur.hidden = false;
    }
    statut.textContent = "";
    rendre();
  }

  function filtrer(debut, fin, avecOutil = true) {
    const d = debut ? debut.toISOString() : "", f = fin ? fin.toISOString() : "9999";
    return (etat.lignes || []).filter(l => l.cree_le >= d && l.cree_le < f
      && (etat.admin || !l.admin) && (!avecOutil || !etat.outil || l.outil === etat.outil));
  }

  // ── Rendu ──
  function rendre() {
    if (!etat.lignes) return;
    const b = bornes(etat.periode);
    const maintenant = new Date();
    const L = filtrer(b.debut, null);
    const A = b.avant ? agreger(filtrer(b.avant, b.finAvant)) : null;
    const G = agreger(L);
    const nomOutil = etat.outil ? OUTILS[etat.outil].nom : null;
    titre.textContent = "Indicateurs outils" + (nomOutil ? " · " + nomOutil : "");

    const premier = (etat.lignes || []).reduce((m, l) => (!m || l.cree_le < m ? l.cree_le : m), null);
    statut.textContent = (demo ? "Démonstration : données fictives. " : "")
      + (premier ? "Mesure active depuis le " + fmtDate.format(new Date(premier)) + "." : "Aucune mesure enregistrée pour l'instant : les chiffres apparaîtront dès les premières utilisations des outils.")
      + (etat.lu ? " Données lues à " + etat.lu.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + "." : "");

    // Cartes
    const tps = G.visites ? G.temps / G.visites : 0;
    const k = [
      [nb.format(G.ouvertures), "ouvertures", evolution(G.ouvertures, A && A.ouvertures)],
      [nb.format(G.visites), "visites", evolution(G.visites, A && A.visites)],
      [nb.format(G.actions), "actions clés", evolution(G.actions, A && A.actions) || "fichiers produits, mails copiés, demandes envoyées…"],
      [duree(G.temps), "de temps actif au total", evolution(G.temps, A && A.temps)],
      [duree(tps), "de temps actif par visite", null],
      etat.outil ? [pct.format(G.ouvertures ? (G.parOutil[etat.outil]?.mobile || 0) / G.ouvertures : 0), "des ouvertures sur téléphone ou tablette", null]
        : (() => { const t = Object.values(G.parOutil).filter(o => !["accueil", "portail"].includes(o.outil)).sort((a, c) => c.ouvertures - a.ouvertures)[0];
                   return [t ? OUTILS[t.outil].nom : "—", "outil le plus ouvert", t ? nb.format(t.ouvertures) + " ouvertures" : null]; })()
    ];
    cartes.replaceChildren(...k.map(([v, l, x]) => { const d = el("div", "indic-carte"); d.append(el("b", null, v), el("span", null, l)); if (x) d.append(el("small", null, x)); return d; }));

    // Évolution (jour, semaine ou mois selon la durée)
    const debutAxe = b.debut || (premier ? new Date(premier) : maintenant);
    const nbJours = Math.max(1, Math.ceil((maintenant - debutAxe) / 864e5));
    const pas = nbJours <= 45 ? "jour" : nbJours <= 200 ? "semaine" : "mois";
    const cats = [], index = new Map();
    const lundi = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
    const cleDe = jourIso => { const [a, m, j] = jourIso.split("-").map(Number); const d = new Date(a, m - 1, j);
      return pas === "jour" ? jourIso : pas === "semaine" ? cleJour(lundi(d)) : jourIso.slice(0, 7); };
    for (let d = pas === "semaine" ? lundi(debutAxe) : new Date(debutAxe.getFullYear(), debutAxe.getMonth(), pas === "mois" ? 1 : debutAxe.getDate());
         d <= maintenant; pas === "jour" ? d.setDate(d.getDate() + 1) : pas === "semaine" ? d.setDate(d.getDate() + 7) : d.setMonth(d.getMonth() + 1)) {
      const c = pas === "mois" ? cleJour(d).slice(0, 7) : cleJour(d);
      index.set(c, cats.length);
      cats.push(pas === "mois" ? d.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }) : d.toLocaleDateString("fr-FR", { day: "numeric", month: pas === "jour" && nbJours <= 10 ? "long" : "short" }));
    }
    const sOuv = cats.map(() => 0), sAct = cats.map(() => 0), sVis = cats.map(() => new Set());
    const moments = JOURS.map(() => TRANCHES.map(() => 0));
    for (const l of L) {
      const p = heureParis(l.cree_le);
      const i = index.get(cleDe(p.jour));
      if (l.evenement === "ouverture") {
        if (i != null) { sOuv[i]++; sVis[i].add(l.visite); }
        moments[p.js][TRANCHES.findIndex(([a, z]) => p.heure >= a && p.heure < z)]++;
      } else if (estCle(l.evenement) && i != null) sAct[i]++;
    }
    barresVerticales(grEvolution, {
      titre: "Ouvertures et actions clés", sousTitre: "par " + pas + (nomOutil ? " · " + nomOutil : " · tous les outils"),
      categories: cats, series: [{ nom: "Ouvertures", couleur: "#154194", valeurs: sOuv }, { nom: "Actions clés", couleur: "#F39200", valeurs: sAct }],
      format: v => nb.format(v), detail: i => [{ valeur: nb.format(sVis[i].size), nom: "visites" }],
      vide: "Aucune ouverture sur la période."
    });

    // Outils
    const outilsTries = Object.values(agreger(filtrer(b.debut, null, false)).parOutil).sort((a, c) => c.ouvertures - a.ouvertures);
    barresHorizontales(grOutils, {
      titre: "Ouvertures par outil", sousTitre: "tous les outils, sur la période",
      lignes: outilsTries.map(o => ({ libelle: OUTILS[o.outil].court, valeur: o.ouvertures, couleur: OUTILS[o.outil].c,
        detail: [{ valeur: nb.format(o.visites.size), nom: "visites" }, { valeur: duree(o.temps), nom: "temps actif" }, { valeur: nb.format(o.actions), nom: "actions clés" }] })),
      format: v => nb.format(v), vide: "Aucune ouverture sur la période."
    });

    // Appareils
    const app = { ordinateur: 0, tablette: 0, mobile: 0 };
    for (const l of L) if (l.evenement === "ouverture") app[l.appareil] = (app[l.appareil] || 0) + 1;
    barresHorizontales(grAppareils, {
      titre: "Appareils utilisés", sousTitre: "part des ouvertures",
      lignes: Object.entries(app).map(([a, v]) => ({ libelle: APPAREILS[a] || a, valeur: v, couleur: a === "ordinateur" ? "#154194" : a === "mobile" ? "#F39200" : "#5BC1DC",
        detail: [{ valeur: G.ouvertures ? pct.format(v / G.ouvertures) : "0 %", nom: "des ouvertures" }] })),
      format: v => nb.format(v) + (G.ouvertures ? " (" + pct.format(v / G.ouvertures) + ")" : ""), vide: "Aucune ouverture sur la période."
    });

    // Tableau récapitulatif
    rendreRecap(blocRecap, G, A);

    // Moments d'usage
    rendreMoments(blocMoments, moments);

    // Provenance
    const prov = {};
    for (const o of Object.values(G.parOutil)) for (const [p, v] of Object.entries(o.prov)) prov[p] = (prov[p] || 0) + v;
    barresHorizontales(grProvenance, {
      titre: "D'où viennent les usagers", sousTitre: "page précédente, à l'ouverture",
      lignes: Object.entries(prov).sort((a, c) => c[1] - a[1]).slice(0, 8).map(([p, v]) => ({ libelle: libProv(p), valeur: v, couleur: OUTILS[p] ? OUTILS[p].c : "#8A8F9C" })),
      format: v => nb.format(v), vide: "Aucune ouverture sur la période."
    });

    // Détail par outil
    const liste = etat.outil ? [etat.outil] : Object.keys(OUTILS);
    details.replaceChildren(...liste.map(o => carteOutil(o, G.parOutil[o], A && A.parOutil[o], !!etat.outil)));
  }

  function rendreRecap(bloc, G, A) {
    const t = el("table", "indic-table io-recap");
    const cap = el("caption", null, "Synthèse par outil"); t.append(cap);
    const th = el("thead"), tr = el("tr");
    for (const h of ["Outil", "Ouvertures", "Évolution", "Visites", "Temps actif moyen", "Temps actif total", "Actions clés", "Téléphone / tablette", "Dernière utilisation"]) tr.append(el("th", null, h));
    th.append(tr); t.append(th);
    const tb = el("tbody");
    const lignes = Object.keys(OUTILS).filter(o => !etat.outil || o === etat.outil);
    for (const o of lignes) {
      const x = G.parOutil[o], a = A && A.parOutil[o];
      const r = el("tr");
      const nom = el("th"); nom.scope = "row";
      const pt = el("span", "pt"); pt.style.background = OUTILS[o].c; nom.append(pt, OUTILS[o].nom);
      const vis = x ? x.visites.size : 0;
      const ev = A ? (a && a.ouvertures ? ((x ? x.ouvertures : 0) - a.ouvertures) / a.ouvertures : (x && x.ouvertures ? null : 0)) : undefined;
      const cell = (v, zero) => { const c = el("td", zero ? "zero" : null, v); return c; };
      r.append(nom,
        cell(nb.format(x ? x.ouvertures : 0), !x || !x.ouvertures),
        cell(ev === undefined ? "—" : ev === null ? "nouveau" : (ev > 0 ? "+" : ev < 0 ? "−" : "") + pct.format(Math.abs(ev)), ev === 0 || ev === undefined),
        cell(nb.format(vis), !vis),
        cell(vis ? duree(x.temps / vis) : "—", !vis),
        cell(x ? duree(x.temps) : "—", !x || !x.temps),
        cell(nb.format(x ? x.actions : 0), !x || !x.actions),
        cell(x && x.ouvertures ? pct.format(x.mobile / x.ouvertures) : "—", !x || !x.ouvertures),
        cell(x && x.dernier ? fmtDateHeure.format(new Date(x.dernier)) : "—", !x));
      tb.append(r);
    }
    t.append(tb);
    const wrap = el("div", "indic-table-wrap"); wrap.append(t);
    bloc.replaceChildren(wrap);
  }

  function rendreMoments(bloc, m) {
    const max = Math.max(1, ...m.flat());
    const t = el("table", "io-moments");
    t.append(el("caption", null, "Moments d'utilisation"));
    const th = el("thead"), tr = el("tr"); tr.append(el("th"));
    for (const [, , l] of TRANCHES) tr.append(el("th", null, l));
    th.append(tr); t.append(th);
    const tb = el("tbody");
    m.forEach((ligne, j) => {
      const r = el("tr"); const h = el("th", null, JOURS[j]); h.scope = "row"; r.append(h);
      ligne.forEach((v, i) => {
        const c = el("td", null, v ? nb.format(v) : "");
        c.style.background = v ? `rgba(21,65,148,${(0.08 + 0.82 * v / max).toFixed(2)})` : "";
        if (v / max > 0.55) c.style.color = "#fff";
        c.title = `${JOURS[j]} ${TRANCHES[i][2]} : ${v} ouverture${v > 1 ? "s" : ""}`;
        r.append(c);
      });
      tb.append(r);
    });
    t.append(tb);
    const p = el("p", "io-note", "Ouvertures selon le jour et l'heure (heure de Paris).");
    const wrap = el("div", "io-moments-wrap"); wrap.append(t);
    bloc.replaceChildren(wrap, p);
  }

  function carteOutil(o, x, a, seul) {
    const c = el("article", "io-outil" + (x ? "" : " vide"));
    c.style.setProperty("--c", OUTILS[o].c);
    const tete = el("header");
    tete.append(el("h4", null, OUTILS[o].nom));
    const vis = x ? x.visites.size : 0;
    const chiffres = el("div", "io-chiffres");
    const chiffre = (v, l, t) => { const d = el("div"); d.append(el("b", null, v), el("span", null, l)); if (t) d.title = t; return d; };
    chiffres.append(
      chiffre(nb.format(x ? x.ouvertures : 0), "ouvertures", a ? "Période précédente : " + nb.format(a.ouvertures) : null),
      chiffre(nb.format(vis), "visites"),
      chiffre(vis ? duree(x.temps / vis) : "—", "par visite"),
      chiffre(nb.format(x ? x.actions : 0), "actions clés", a ? "Période précédente : " + nb.format(a.actions) : null));
    tete.append(chiffres);
    c.append(tete);
    if (!x) { c.append(el("p", "io-note", "Aucune utilisation sur la période.")); return c; }
    const evs = Object.entries(x.ev).sort((p, q) => (estCle(q[0]) - estCle(p[0])) || q[1].n - p[1].n);
    if (!evs.length) c.append(el("p", "io-note", "Ouvert, sans autre action mesurée sur la période."));
    const ul = el("ul", "io-evenements");
    for (const [e, v] of evs) {
      const li = el("li", estCle(e) ? "cle" : null);
      const l1 = el("div", "io-ev");
      l1.append(el("span", null, libEv(o, e)), el("b", null, nb.format(v.n)));
      li.append(l1);
      const extra = [];
      if (e === "demande_envoyee" && v.somme) extra.push(nb.format(v.somme) + " supports au total");
      if (e === "qr_selection" && v.somme) extra.push("en moyenne " + nb.format(Math.round(v.somme / v.n)) + " contacts par QR code");
      if (e === "telechargement" && o === "annuaire" && v.somme) extra.push(nb.format(v.somme) + " fiches contact");
      if (e === "formulaire_incomplet" && v.somme) extra.push(nb.format(v.somme) + " champs manquants signalés");
      if (extra.length) li.append(el("small", null, extra.join(" · ")));
      const det = Object.entries(v.details).sort((p, q) => q[1] - p[1]);
      if (det.length) {
        const d = el("div", "io-details-ev");
        for (const [k2, n2] of det.slice(0, seul ? 15 : 5)) {
          const s = el("span", "io-puce");
          s.append(el("i", null, (e === "lien" || e === "presentation" || e === "en_savoir_plus") ? libProv(k2) : k2), " " + nb.format(n2));
          d.append(s);
        }
        if (det.length > (seul ? 15 : 5)) d.append(el("span", "io-puce plus", "+ " + (det.length - (seul ? 15 : 5)) + " autres"));
        li.append(d);
      }
      ul.append(li);
    }
    c.append(ul);
    const prov = Object.entries(x.prov).sort((p, q) => q[1] - p[1]);
    if (prov.length) {
      const p = el("p", "io-note");
      p.textContent = "Arrivées : " + prov.slice(0, 4).map(([k2, n2]) => libProv(k2) + " " + pct.format(n2 / x.ouvertures)).join(" · ");
      c.append(p);
    }
    const bouton = el("button", "bouton secondaire petit", seul ? "Voir tous les outils" : "Voir cet outil seul");
    bouton.type = "button";
    bouton.addEventListener("click", () => { etat.outil = seul ? "" : o; selOutil.value = etat.outil; rendre(); section.scrollIntoView({ behavior: "smooth", block: "start" }); });
    c.append(bouton);
    return c;
  }

  function exporterCsv() {
    if (!etat.lignes) return;
    const b = bornes(etat.periode);
    const groupes = new Map();
    for (const l of filtrer(b.debut, null)) {
      const p = heureParis(l.cree_le);
      const k = [p.jour, l.outil, l.evenement, l.detail || ""].join("\u0001");
      const g = groupes.get(k) || { jour: p.jour, outil: l.outil, evenement: l.evenement, detail: l.detail || "", n: 0, valeur: 0, visites: new Set() };
      g.n++; g.valeur += l.valeur || 0; g.visites.add(l.visite);
      groupes.set(k, g);
    }
    const q = v => { const s = String(v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lignes = [["Jour", "Outil", "Événement", "Détail", "Nombre", "Visites", "Valeur cumulée (secondes ou quantité)"].join(";")];
    for (const g of [...groupes.values()].sort((a, c) => a.jour.localeCompare(c.jour) || a.outil.localeCompare(c.outil) || a.evenement.localeCompare(c.evenement)))
      lignes.push([g.jour, OUTILS[g.outil] ? OUTILS[g.outil].nom : g.outil, libEv(g.outil, g.evenement), g.detail, g.n, g.visites.size, g.valeur || ""].map(q).join(";"));
    const blob = new Blob(["﻿" + lignes.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "indicateurs-outils-" + cleJour(new Date()) + ".csv";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  return {
    afficher() { if (!etat.lignes && !etat.chargement) { etat.chargement = lire(); } else rendre(); }
  };
}
