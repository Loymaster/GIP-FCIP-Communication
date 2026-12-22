// Tableau de bord administrateur : demandes de production de communication
// (calendrier mensuel ou annuel, tableau triable et filtrable, fiche avec
// avis, arbitrage et suivi de production) et calendrier des publications sur
// les réseaux sociaux. Les textes saisis par les demandeurs sont insérés par
// textContent uniquement (jamais en HTML).

import {
  adminCourant, deconnecter, chargerDemandes, DEMO, roleDemo, choisirRoleDemo,
  donnerAvis, arbitrer, changerStatut, chargerSuivi, chargerPublications, enregistrerPlage,
  chargerMesures, chargerUsagesOutils, ajouterMesure, supprimerMesure, importerPublicationLinkedIn,
  changerMotDePasse, changerStatutDevis, chargerDevis, joindreDevis, modifierDevis, supprimerDevis, lienDevis,
  verifierFichierDevis, DEVIS_TYPES, chargerPieces, lienPiece, supprimerPiece, clientSupabase
} from "./session.js?v=20261221a";
import { lireExportLinkedIn, rapprocher, ajouterJours, ecartJours, cleLien, FENETRE } from "./import-linkedin.js?v=20261215a";
import {
  CATEGORIES, PLATEFORMES, JOURS_PUBLICATION, puceePublication as etiquettePublication, rendreLegende as rendreLegendePublications,
  pastillePlateforme, rendreSemestre, debutSemestre, titreSemestre, lignesSelonMode
} from "./publications-commun.js?v=20261215a";
import { barresVerticales, barresHorizontales } from "./graphiques.js?v=20261217c";
import { rendreBordProduction, rendreConfiguration, oublierConfiguration } from "./production.js?v=20261221a";
import { installerIndicateurs } from "./indicateurs-outils.js?v=20261222a";
import { installerExportPublications } from "./export-publications.js?v=20261221a";
import { installerSynthesia } from "./synthesia/onglet.js?v=20261221a";

export const STATUTS = {
  avis_en_attente: { libelle: "Avis en attente",   c: "#F39200", f: "#FDF0DC", t: "#8A4F00" },
  refusee:         { libelle: "Demande refusée",   c: "#C0392B", f: "#FDE8E8", t: "#A12828" },
  en_etude:        { libelle: "Demande en étude",  c: "#154194", f: "#E6ECF8", t: "#154194" },
  conception:      { libelle: "Conception",        c: "#3D6BC4", f: "#E9EFFA", t: "#2B55A6" },
  revision:        { libelle: "Révision",          c: "#1F6E85", f: "#E3F4FA", t: "#1F6E85" },
  diffusion:       { libelle: "Diffusion",         c: "#2E7D4F", f: "#E3F3E8", t: "#2E7D4F" },
  archivee:        { libelle: "Archivé",           c: "#8A8F9C", f: "#EEEFF3", t: "#5A5E67" }
};
// Statut des devis d'une demande (colonne « Devis » du tableau et fiche).
export const DEVIS_STATUTS = {
  non_demande: { libelle: "Non demandé", long: "Non demandé",       f: "#EEEFF3", t: "#5A5E67" },
  en_attente:  { libelle: "En attente",  long: "En attente",        f: "#FDF0DC", t: "#8A4F00" },
  recu:        { libelle: "Reçu",        long: "Reçu",              f: "#E3F3E8", t: "#2E7D4F" },
  nc:          { libelle: "NC",          long: "NC (non concerné)", f: "#FFFFFF", t: "#5A5E67" }
};
const ORDRE_DEVIS = Object.keys(DEVIS_STATUTS);
const AVIS = {
  en_attente:  { libelle: "en attente",  c: "#F39200", f: "#FDF0DC", t: "#8A4F00" },
  favorable:   { libelle: "favorable",   c: "#2E7D4F", f: "#E3F3E8", t: "#2E7D4F" },
  defavorable: { libelle: "défavorable", c: "#C0392B", f: "#FDE8E8", t: "#A12828" }
};
const ETAPES_VALIDEE = ["en_etude", "conception", "revision", "diffusion", "archivee"];
const ORDRE_SERVICES = ["CAFOC", "DAVA", "DABM", "PMSG", "PEI", "CFA", "GRETA", "GIP FCIP"];
const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const MAX_PAR_CASE = 3;
const CLE_FILTRES = "gipfcip-com-filtres";

const $ = id => document.getElementById(id);
const el = (tag, cls, texte) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (texte !== undefined && texte !== null) n.textContent = texte;
  return n;
};

// ── Dates : « AAAA-MM-JJ » lues comme date locale, sans décalage horaire ──
const p2 = n => String(n).padStart(2, "0");
const cle = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const lireDate = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const fmtMoisSeul = new Intl.DateTimeFormat("fr-FR", { month: "long" });
const fmtJourLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fmtHorodatage = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const fmtCourt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
const fmtCourtParis = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Paris" });

const etat = {
  admin: null,
  demandes: [],
  publications: [],
  pubEchelle: "mois",
  pubOnglet: "bord",   // sous-onglet de « Publications réseaux » : bord, calendrier, tableau
  pubMode: "prevu",
  peinture: null,   // saisie rapide du prévisionnel : { pinceau, plateforme, … }   // « prevu » : calendrier prévisionnel (plages attribuées) ; « effectif » : publications publiées
  indic: { annee: new Date().getFullYear(), plateforme: "" },
  mois: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),
  echelle: "mois",
  service: "",
  statuts: new Set(Object.keys(STATUTS)),
  vue: "bordprod",   // bordprod, calendrier, tableau, config (Production de communication), publications, indicateurs ou synthesia
  t: { recherche: "", support: "", urgence: "", avis: "", devis: "", du: "", au: "", tri: "echeance", sens: 1 },
  ficheOuverte: null
};
const T_DEFAUT = JSON.stringify(etat.t);
// Onglets principaux (la Production de communication a ses sous-onglets) ; pour ajouter
// un onglet principal : son nom ici, un bouton id="onglet-<nom>", une section id="vue-<nom>"
// et un cas dans rendre().
const VUES_PRINCIPALES = ["production", "publications", "indicateurs", "synthesia"];
const VUES_PRODUCTION = ["bordprod", "calendrier", "tableau", "config"];
const principale = v => VUES_PRODUCTION.includes(v) ? "production" : v;
let derniereProd = "bordprod";
let indicateurs = null;   // onglet « Indicateurs outils » (assets/js/indicateurs-outils.js), construit au 1er affichage
let synthesia = null;     // onglet « Gestionnaire de demandes Synthesia » (assets/js/synthesia/onglet.js), construit au 1er affichage
// Lien direct : tableau-de-bord.html?vue=synthesia[&sous=<sous-onglet>][&demande=<id>] (adresses des anciens liens admin du Gestionnaire)
const PARAMS = new URLSearchParams(location.search);

// ── Mémoire des filtres (le temps de la session) ──
function restaurerFiltres() {
  try {
    const f = JSON.parse(sessionStorage.getItem(CLE_FILTRES) || "null");
    if (!f) return;
    if (typeof f.service === "string") etat.service = f.service;
    if (Array.isArray(f.statuts)) etat.statuts = new Set(f.statuts.filter(s => STATUTS[s]));
    if (typeof f.mois === "string" && /^\d{4}-\d{2}$/.test(f.mois)) etat.mois = lireDate(f.mois + "-01");
    if (VUES_PRODUCTION.includes(f.vue) || VUES_PRINCIPALES.includes(f.vue)) etat.vue = f.vue;
    if (["mois", "annee"].includes(f.echelle)) etat.echelle = f.echelle;
    if (["bord", "calendrier", "tableau", "annees"].includes(f.pubOnglet)) etat.pubOnglet = f.pubOnglet;
    if (["mois", "semestre"].includes(f.pubEchelle)) etat.pubEchelle = f.pubEchelle;
    if (["prevu", "effectif"].includes(f.pubMode)) etat.pubMode = f.pubMode;
    if (f.t && typeof f.t === "object") for (const k of Object.keys(etat.t))
      if (typeof f.t[k] === typeof etat.t[k]) etat.t[k] = f.t[k];
    if (!COLONNES.some(c => c.id === etat.t.tri && c.triable !== false)) etat.t.tri = "echeance";
    if (etat.t.sens !== -1) etat.t.sens = 1;
  } catch (e) { /* filtres par défaut */ }
}
function memoriserFiltres() {
  try {
    sessionStorage.setItem(CLE_FILTRES, JSON.stringify({
      service: etat.service, statuts: [...etat.statuts], mois: cle(etat.mois).slice(0, 7),
      vue: etat.vue, echelle: etat.echelle, t: etat.t, pubOnglet: etat.pubOnglet, pubEchelle: etat.pubEchelle, pubMode: etat.pubMode
    }));
  } catch (e) { /* stockage indisponible : sans conséquence */ }
}

const visible = d => etat.statuts.has(d.statut) && (!etat.service || d.service === etat.service);

// Ce que l'administrateur connecté doit faire sur une demande.
function aTraiter(d) {
  if (d.decision) return null;
  const role = etat.admin && etat.admin.role;
  if (role === "responsable" && d.avis_resp === "favorable" && d.avis_charge === "defavorable") return "arbitrage";
  if (role === "responsable" && d.avis_resp === "en_attente") return "avis";
  if (role === "charge" && d.avis_charge === "en_attente") return "avis";
  return null;
}

// ── Changement du mot de passe ──
function brancherMotDePasse() {
  const dlg = $("dialogue-mdp"), form = $("form-mdp"), msg = $("message-mdp"), btn = $("valider-mdp");
  const dire = (texte, ok) => { msg.textContent = texte; msg.className = "message-mdp" + (ok ? " ok" : texte ? " erreur" : ""); };
  $("ouvrir-mdp").addEventListener("click", () => { form.reset(); dire(""); btn.disabled = false; dlg.showModal(); });
  $("annuler-mdp").addEventListener("click", () => dlg.close());
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const m1 = form.querySelector('[name="mdp1"]').value, m2 = form.querySelector('[name="mdp2"]').value;
    if (m1.length < 10) return dire("Le mot de passe doit compter au moins 10 caractères.");
    if (m1 !== m2) return dire("Les deux saisies ne correspondent pas.");
    btn.disabled = true; dire("Enregistrement…", true);
    const r = await changerMotDePasse(m1);
    btn.disabled = false;
    if (!r.ok) return dire(r.erreur);
    form.reset(); dire("Mot de passe modifié.", true);
    setTimeout(() => dlg.close(), 1200);
  });
}

// ── Démarrage ──
async function demarrer() {
  const admin = await adminCourant();
  if (!admin) {   // après la connexion, retour au lien direct demandé (voir admin/index.html)
    const retour = location.search + location.hash;
    location.replace("index.html" + (retour ? "?retour=" + encodeURIComponent(retour) : ""));
    return;
  }
  etat.admin = admin;

  if (DEMO) installerBandeauDemo();
  afficherCompte();
  $("compte").hidden = false;
  $("deconnexion").addEventListener("click", async () => { await deconnecter(); location.replace("../index.html"); });
  brancherMotDePasse();

  restaurerFiltres();
  if (PARAMS.get("vue") === "synthesia") etat.vue = "synthesia";
  brancherCommandes();
  await recharger();
  remplirListes();
  rendre();
  document.body.classList.remove("attente");
  ouvrirDepuisAdresse();
  window.addEventListener("hashchange", ouvrirDepuisAdresse);
}

function afficherCompte() {
  const nom = $("compte-nom");
  nom.textContent = etat.admin.nom;
  nom.append(el("small", null, etat.admin.role === "responsable" ? "Responsable de la communication" : etat.admin.role === "lecteur" ? "Consultation seule" : (etat.admin.fonction || "Chargé de communication")));
  const sel = $("t-avis");
  const arb = sel.querySelector('option[value="arbitrage"]');
  if (etat.admin.role === "responsable" && !arb) { const o = el("option", null, "Arbitrage à faire"); o.value = "arbitrage"; sel.append(o); }
  if (etat.admin.role !== "responsable" && arb) arb.remove();
}

function installerBandeauDemo() {
  const b = $("bandeau-demo");
  b.replaceChildren(el("span", null, "Mode démonstration : demandes fictives, rien n'est enregistré. Rôle essayé : "));
  const sel = el("select");
  sel.setAttribute("aria-label", "Rôle essayé en démonstration");
  for (const [v, l] of [["charge", "Chargé de communication"], ["responsable", "Responsable"], ["lecteur", "Consultation seule"]]) {
    const o = el("option", null, l); o.value = v; sel.append(o);
  }
  sel.value = roleDemo();
  // Changement de rôle sans recharger la page : les actions déjà faites sont conservées.
  sel.addEventListener("change", async () => {
    choisirRoleDemo(sel.value);
    etat.admin = await adminCourant();
    afficherCompte();
    oublierConfiguration();
    rendre();
    if (etat.ficheOuverte) { const d = etat.demandes.find(x => x.id === etat.ficheOuverte); if (d) ouvrirFiche(d); }
  });
  b.append(sel);
  b.hidden = false;
}

async function recharger() {
  try {
    etat.demandes = await chargerDemandes();
    $("erreur-chargement").hidden = true;
    $("pied-maj").textContent = "Données lues le " + fmtHorodatage.format(new Date());
  } catch (e) {
    const err = $("erreur-chargement");
    err.textContent = "Les demandes n'ont pas pu être lues : " + e.message;
    err.hidden = false;
  }
}

function brancherCommandes() {
  $("mois-prec").addEventListener("click", () => changerPeriode(-1));
  $("mois-suiv").addEventListener("click", () => changerPeriode(1));
  $("aujourdhui").addEventListener("click", () => {
    const d = new Date(); etat.mois = new Date(d.getFullYear(), d.getMonth(), 1); rendre();
  });
  $("echelle-mois").addEventListener("click", () => { etat.echelle = "mois"; rendre(); });
  $("echelle-annee").addEventListener("click", () => { etat.echelle = "annee"; rendre(); });
  $("filtre-service").addEventListener("change", e => { etat.service = e.target.value; rendre(); });
  for (const v of VUES_PRINCIPALES)
    $("onglet-" + v).addEventListener("click", () => garderPosition(() => { etat.vue = v === "production" ? derniereProd : v; rendre(); }));
  for (const v of VUES_PRODUCTION)
    $("prod-onglet-" + v).addEventListener("click", () => garderPosition(() => { etat.vue = v; rendre(); }));

  $("t-service").addEventListener("change", e => { etat.service = e.target.value; rendre(); });
  $("t-recherche").addEventListener("input", e => { etat.t.recherche = e.target.value; rendre(); });
  for (const k of ["support", "urgence", "avis", "devis", "du", "au"])
    $("t-" + k).addEventListener("change", e => { etat.t[k] = e.target.value; rendre(); });
  $("t-reinit").addEventListener("click", () => {
    etat.t = JSON.parse(T_DEFAUT); etat.service = ""; etat.statuts = new Set(Object.keys(STATUTS)); rendre();
  });
  $("t-export").addEventListener("click", exporterCsv);
  $("badge-a-traiter").addEventListener("click", () => { etat.vue = "tableau"; etat.t.avis = "moi"; rendre(); });

  $("pub-prec").addEventListener("click", () => changerPeriode(-1));
  $("pub-suiv").addEventListener("click", () => changerPeriode(1));
  $("pub-aujourdhui").addEventListener("click", () => {
    const d = new Date(); etat.mois = new Date(d.getFullYear(), d.getMonth(), 1); rendre();
  });
  for (const [id, v] of [["pub-echelle-mois", "mois"], ["pub-echelle-semestre", "semestre"]])
    $(id).addEventListener("click", () => {
      etat.pubEchelle = v;
      $("pub-echelle-mois").setAttribute("aria-pressed", String(v === "mois"));
      $("pub-echelle-semestre").setAttribute("aria-pressed", String(v === "semestre"));
      rendre();
    });
  for (const [id, v] of [["pub-mode-prevu", "prevu"], ["pub-mode-effectif", "effectif"]])
    $(id).addEventListener("click", () => {
      etat.pubMode = v;
      if (v === "effectif" && etat.peinture) { etat.peinture = null; $("pub-peinture").hidden = true; $("pub-peinture-btn").setAttribute("aria-pressed", "false"); }
      $("pub-mode-prevu").setAttribute("aria-pressed", String(v === "prevu"));
      $("pub-mode-effectif").setAttribute("aria-pressed", String(v === "effectif"));
      rendre();
    });
  // Boutons d'échelle et de mode : reflètent l'état restauré de la session
  $("pub-echelle-mois").setAttribute("aria-pressed", String(etat.pubEchelle === "mois"));
  $("pub-echelle-semestre").setAttribute("aria-pressed", String(etat.pubEchelle === "semestre"));
  $("pub-mode-prevu").setAttribute("aria-pressed", String(etat.pubMode === "prevu"));
  $("pub-mode-effectif").setAttribute("aria-pressed", String(etat.pubMode === "effectif"));
  $("indic-plateforme").addEventListener("change", e => { etat.indic.plateforme = e.target.value; rendreVuePublications(); });
  for (const v of ["bord", "calendrier", "tableau", "annees"])
    $("pub-onglet-" + v).addEventListener("click", () => garderPosition(() => { etat.pubOnglet = v; rendreVuePublications(); }));
  // Les graphiques se redessinent à la largeur de la fenêtre.
  let attente = null, largeur = innerWidth;
  addEventListener("resize", () => {
    clearTimeout(attente);
    attente = setTimeout(() => { if (innerWidth !== largeur && etat.vue === "publications" && ["bord", "annees"].includes(etat.pubOnglet)) { largeur = innerWidth; rendreVuePublications(); } }, 300);
  });
  $("pub-importer").addEventListener("click", () => { const f = $("pub-fichier"); f.value = ""; f.click(); });
  installerExportPublications([$("pub-exporter"), $("pub-exporter-cal")],
    () => ({ annee: etat.pubOnglet === "calendrier" ? etat.mois.getFullYear() : etat.indic.annee, plateforme: etat.indic.plateforme }));
  brancherPeinture();
  $("pub-fichier").addEventListener("change", e => { const f = e.target.files[0]; if (f) ouvrirImport(f); });

  $("volet-fermer").addEventListener("click", fermerVolet);
  $("volet").addEventListener("click", e => { if (e.target === $("volet")) fermerVolet(); });
  $("volet").addEventListener("close", () => {
    etat.ficheOuverte = null;
    if (/^#COM-/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  });
  document.addEventListener("keydown", e => {
    if (document.querySelector("dialog[open]") || !["calendrier", "publications"].includes(etat.vue) || e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") changerPeriode(-1);
    if (e.key === "ArrowRight") changerPeriode(1);
  });
}

function fermerVolet() { $("volet").close(); }

// Changement d'onglet sans que la page remonte : la page garde au moins la hauteur
// qu'il faut pour rester à la même position, le temps que le nouvel onglet se remplisse
// (et jusqu'au prochain changement d'onglet).
function garderPosition(action) {
  const main = document.querySelector("main");
  main.style.minHeight = "";
  const haut = main.getBoundingClientRect().top + scrollY;
  const y = scrollY;
  main.style.minHeight = Math.max(0, Math.ceil(y + innerHeight - haut)) + "px";
  action();
  if (scrollY !== y) scrollTo({ top: y, behavior: "instant" });
}

function changerPeriode(delta) {
  if (etat.vue === "publications" && etat.pubEchelle === "semestre") {
    const d = debutSemestre(etat.mois); etat.mois = new Date(d.getFullYear(), d.getMonth() + 6 * delta, 1); rendre(); return;
  }
  const annee = etat.vue === "calendrier" && etat.echelle === "annee";
  etat.mois = annee ? new Date(etat.mois.getFullYear() + delta, etat.mois.getMonth(), 1)
                    : new Date(etat.mois.getFullYear(), etat.mois.getMonth() + delta, 1);
  rendre();
}

function remplirListes() {
  const presents = new Set(etat.demandes.map(d => d.service).filter(Boolean));
  const liste = [...ORDRE_SERVICES.filter(s => presents.has(s)),
                 ...[...presents].filter(s => !ORDRE_SERVICES.includes(s)).sort((a, b) => a.localeCompare(b, "fr"))];
  for (const sel of [$("filtre-service"), $("t-service")])
    for (const s of liste) { const o = el("option", null, s); o.value = s; sel.append(o); }
  if (etat.service && !presents.has(etat.service)) etat.service = "";
  for (const v of [...new Set(etat.demandes.flatMap(d => d.supports || []))].sort((a, b) => a.localeCompare(b, "fr"))) {
    const o = el("option", null, v); o.value = v; $("t-support").append(o);
  }
}

function ouvrirDepuisAdresse() {
  const ref = decodeURIComponent(location.hash.slice(1));
  if (!/^COM-\d{4}-\d+$/.test(ref)) return;
  const d = etat.demandes.find(x => x.reference === ref);
  if (d) ouvrirFiche(d);
}

// ── Rendu général ──
function rendre() {
  memoriserFiltres();
  const p = principale(etat.vue);
  if (p === "production") derniereProd = etat.vue;
  for (const v of VUES_PRINCIPALES) {
    $("onglet-" + v).setAttribute("aria-selected", String(p === v));
    $("vue-" + v).hidden = p !== v;
  }
  for (const v of VUES_PRODUCTION) {
    $("prod-onglet-" + v).setAttribute("aria-selected", String(etat.vue === v));
    $("vue-" + v).hidden = etat.vue !== v;
  }
  $("filtre-service").value = etat.service;
  const nb = etat.demandes.filter(aTraiter).length;
  const badge = $("badge-a-traiter");
  badge.textContent = nb ? `${nb} à traiter` : "";
  badge.hidden = !nb;
  badge.title = nb ? `${nb} demande${nb > 1 ? "s" : ""} attend${nb > 1 ? "ent" : ""} votre avis` : "";

  if (etat.vue === "bordprod") { $("bloc-sans-echeance").hidden = true; rendreBordProduction(etat.demandes, STATUTS); return; }
  if (etat.vue === "config") { $("bloc-sans-echeance").hidden = true; rendreConfiguration(etat.admin); return; }
  if (etat.vue === "tableau") { $("bloc-sans-echeance").hidden = true; rendreTableau(); return; }
  if (etat.vue === "publications") { $("bloc-sans-echeance").hidden = true; rendreVuePublications(); return; }
  if (etat.vue === "indicateurs") {
    $("bloc-sans-echeance").hidden = true;
    if (!indicateurs) indicateurs = installerIndicateurs($("vue-indicateurs"), { charger: chargerUsagesOutils, demo: DEMO });
    indicateurs.afficher();
    return;
  }
  if (etat.vue === "synthesia") {
    $("bloc-sans-echeance").hidden = true;
    if (!synthesia) synthesia = installerSynthesia($("vue-synthesia"), {
      admin: () => etat.admin, sous: PARAMS.get("sous") || undefined, demande: PARAMS.get("demande") || null,
      client: DEMO ? null : clientSupabase
    });
    synthesia.afficher();
    return;
  }
  rendreCalendrier();
}

// ── Vue calendrier (mois ou année) ──
function rendreCalendrier() {
  const annee = etat.echelle === "annee";
  $("echelle-mois").setAttribute("aria-pressed", String(!annee));
  $("echelle-annee").setAttribute("aria-pressed", String(annee));
  $("titre-mois").textContent = annee ? String(etat.mois.getFullYear()) : fmtMois.format(etat.mois);
  $("mois-prec").setAttribute("aria-label", annee ? "Année précédente" : "Mois précédent");
  $("mois-suiv").setAttribute("aria-label", annee ? "Année suivante" : "Mois suivant");
  $("aujourdhui").textContent = annee ? "Cette année" : "Aujourd'hui";
  rendreLegende();

  const parJour = new Map();
  for (const d of etat.demandes) {
    if (!d.echeance || !visible(d)) continue;
    if (!parJour.has(d.echeance)) parJour.set(d.echeance, []);
    parJour.get(d.echeance).push(d);
  }
  for (const l of parJour.values()) l.sort((a, b) => (b.urgence === "Urgente") - (a.urgence === "Urgente") || a.reference.localeCompare(b.reference));

  $("grille").hidden = annee;
  $("grille-annee").hidden = !annee;
  if (annee) {
    $("agenda").replaceChildren();
    const n = rendreAnnee(parJour);
    $("vide").textContent = "Aucune demande n'arrive à échéance cette année avec les filtres choisis.";
    $("vide").hidden = n > 0;
  } else {
    $("grille-annee").replaceChildren();
    rendreGrille(parJour);
    const nbMois = rendreAgenda(parJour);
    $("vide").textContent = "Aucune demande n'arrive à échéance ce mois-ci avec les filtres choisis.";
    $("vide").hidden = nbMois > 0;
  }
  rendreSansEcheance();
}

function rendreLegende(leg = $("legende"), compter) {
  leg.replaceChildren();
  const annee = etat.echelle === "annee" && !compter;
  const debut = annee ? `${etat.mois.getFullYear()}-01-01` : cle(etat.mois);
  const fin = annee ? `${etat.mois.getFullYear()}-12-31` : cle(new Date(etat.mois.getFullYear(), etat.mois.getMonth() + 1, 0));
  for (const [s, def] of Object.entries(STATUTS)) {
    const n = compter ? compter(s) : etat.demandes.filter(d => d.statut === s && d.echeance && d.echeance >= debut && d.echeance <= fin
      && (!etat.service || d.service === etat.service)).length;
    const b = el("button");
    b.type = "button";
    b.setAttribute("aria-pressed", String(etat.statuts.has(s)));
    b.title = etat.statuts.has(s) ? "Masquer cette étape" : "Afficher cette étape";
    const pt = el("span", "pt"); pt.style.background = def.c;
    b.append(pt, el("span", null, def.libelle), el("span", "nb", `(${n})`));
    b.addEventListener("click", () => {
      etat.statuts.has(s) ? etat.statuts.delete(s) : etat.statuts.add(s);
      rendre();
    });
    leg.append(b);
  }
}

function boutonDemande(d) {
  const def = STATUTS[d.statut] || STATUTS.archivee;
  const b = el("button", "evt");
  b.type = "button";
  b.style.setProperty("--c", def.c);
  b.style.setProperty("--f", def.f);
  const action = aTraiter(d);
  b.title = `${d.reference} · ${d.objet} · ${d.service} · ${def.libelle}${d.urgence === "Urgente" ? " · urgente" : ""}${action ? " · votre avis est attendu" : ""}`;
  if (action) { const a = el("span", "a-moi"); a.setAttribute("aria-label", "Votre avis est attendu"); b.append(a); }
  b.append(el("span", "t", d.objet));
  if (d.urgence === "Urgente") { const u = el("span", "urg", "!"); u.setAttribute("aria-label", "Urgente"); b.append(u); }
  b.addEventListener("click", () => ouvrirFiche(d));
  return b;
}

function grilleMois(conteneur, mois, contenu, options = {}) {
  conteneur.replaceChildren();
  const garder = options.joursSemaine || null;   // getDay à afficher, ex. [1, 3, 5]
  JOURS.forEach((j, i) => {
    if (garder && !garder.includes((i + 1) % 7)) return;
    const h = el("div", "jsem", j); h.setAttribute("role", "columnheader"); conteneur.append(h);
  });
  const decal = (mois.getDay() + 6) % 7;
  const debut = new Date(mois.getFullYear(), mois.getMonth(), 1 - decal);
  const dernier = new Date(mois.getFullYear(), mois.getMonth() + 1, 0);
  const nbCases = Math.ceil((decal + dernier.getDate()) / 7) * 7;
  const auj = cle(new Date());
  for (let i = 0; i < nbCases; i++) {
    const jour = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + i);
    if (garder && !garder.includes(jour.getDay())) continue;
    if (garder && i % 7 === 0) {   // semaine sans jour gardé dans le mois : on la saute
      const dansMois = garder.some(js => new Date(jour.getFullYear(), jour.getMonth(), jour.getDate() + (js + 6) % 7).getMonth() === mois.getMonth());
      if (!dansMois) { i += 6; continue; }
    }
    const k = cle(jour);
    const c = el("div", "case");
    c.dataset.k = k;
    c.setAttribute("role", "gridcell");
    if (jour.getMonth() !== mois.getMonth()) c.classList.add("hors");
    if (jour.getDay() === 0 || jour.getDay() === 6) c.classList.add("we");
    if (k === auj) { c.classList.add("auj"); c.setAttribute("aria-current", "date"); }
    c.setAttribute("aria-label", fmtJourLong.format(jour));
    const tete = el("div", "tete-case");
    if (options.ajout) tete.append(options.ajout(jour, k));
    tete.append(el("span", "num", jour.getDate()));
    c.append(tete);
    contenu(c, jour, k);
    conteneur.append(c);
  }
}

function rendreGrille(parJour) {
  grilleMois($("grille"), etat.mois, (c, jour, k) => {
    const liste = parJour.get(k) || [];
    liste.slice(0, MAX_PAR_CASE).forEach(d => c.append(boutonDemande(d)));
    if (liste.length > MAX_PAR_CASE) {
      const plus = el("button", "plus", `+ ${liste.length - MAX_PAR_CASE} autre${liste.length - MAX_PAR_CASE > 1 ? "s" : ""}`);
      plus.type = "button";
      plus.addEventListener("click", () => ouvrirJour(jour, liste));
      c.append(plus);
    }
  });
}

function rendreAgenda(parJour) {
  const ol = $("agenda");
  ol.replaceChildren();
  const m = etat.mois.getMonth(), a = etat.mois.getFullYear();
  const auj = cle(new Date());
  let total = 0;
  const jours = [...parJour.keys()].filter(k => { const d = lireDate(k); return d.getMonth() === m && d.getFullYear() === a; }).sort();
  for (const k of jours) {
    const li = el("li", "jour");
    li.append(el("div", "date" + (k === auj ? " auj" : ""), fmtJourLong.format(lireDate(k))));
    for (const d of parJour.get(k)) { li.append(boutonDemande(d)); total++; }
    ol.append(li);
  }
  return total;
}

// Vue annuelle : douze mois ; chaque jour d'échéance porte une pastille de la
// couleur de l'étape la plus en amont et le nombre de demandes.
function rendreAnnee(parJour) {
  const box = $("grille-annee");
  box.replaceChildren();
  const a = etat.mois.getFullYear();
  const auj = cle(new Date());
  const ordre = Object.keys(STATUTS);
  let total = 0;
  for (let m = 0; m < 12; m++) {
    const premier = new Date(a, m, 1);
    const carte = el("section", "mini");
    const titre = el("button", "mini-titre", fmtMoisSeul.format(premier));
    titre.type = "button";
    titre.title = "Afficher " + fmtMois.format(premier);
    titre.addEventListener("click", () => { etat.mois = premier; etat.echelle = "mois"; rendre(); });
    let nbMois = 0;
    const g = el("div", "mini-grille");
    for (const j of JOURS) g.append(el("span", "mini-jsem", j.charAt(0)));
    const decal = (premier.getDay() + 6) % 7;
    for (let i = 0; i < decal; i++) g.append(el("span", "mini-vide"));
    const nbJours = new Date(a, m + 1, 0).getDate();
    for (let j = 1; j <= nbJours; j++) {
      const date = new Date(a, m, j);
      const k = cle(date);
      const liste = parJour.get(k) || [];
      if (!liste.length) {
        const s = el("span", "mini-j" + (k === auj ? " auj" : "") + (date.getDay() % 6 === 0 ? " we" : ""), j);
        g.append(s);
        continue;
      }
      nbMois += liste.length;
      const plusAmont = liste.map(d => d.statut).sort((x, y) => ordre.indexOf(x) - ordre.indexOf(y))[0];
      const def = STATUTS[plusAmont] || STATUTS.archivee;
      const b = el("button", "mini-j plein" + (k === auj ? " auj" : ""), j);
      b.type = "button";
      b.style.setProperty("--c", def.c);
      if (liste.length > 1) b.append(el("span", "mini-nb", liste.length));
      if (liste.some(aTraiter)) b.classList.add("a-moi");
      b.title = fmtJourLong.format(date) + " : " + liste.map(d => d.reference + " " + d.objet).join(" · ");
      b.setAttribute("aria-label", `${fmtJourLong.format(date)} : ${liste.length} demande${liste.length > 1 ? "s" : ""}`);
      b.addEventListener("click", () => liste.length === 1 ? ouvrirFiche(liste[0]) : ouvrirJour(date, liste));
      g.append(b);
    }
    total += nbMois;
    carte.append(el("div", "mini-tete"));
    carte.firstChild.append(titre, el("span", "mini-compte", nbMois ? `${nbMois} demande${nbMois > 1 ? "s" : ""}` : ""));
    carte.append(g);
    box.append(carte);
  }
  return total;
}

function rendreSansEcheance() {
  const sans = etat.demandes.filter(d => !d.echeance && visible(d));
  $("bloc-sans-echeance").hidden = sans.length === 0;
  $("sans-echeance").replaceChildren(...sans.map(boutonDemande));
}

// ── Pastilles ──
function pastilleStatut(statut) {
  const def = STATUTS[statut] || STATUTS.archivee;
  const ps = el("span", "pastille", def.libelle);
  ps.style.background = def.f; ps.style.color = def.t;
  return ps;
}
function pastilleAvis(qui, avis) {
  const def = AVIS[avis] || AVIS.en_attente;
  const ps = el("span", "pastille avis", qui);
  ps.style.background = def.f; ps.style.color = def.t; ps.style.setProperty("--c", def.c);
  ps.title = `Avis ${qui === "Responsable" ? "du responsable" : "du chargé"} : ${def.libelle}`;
  ps.setAttribute("aria-label", ps.title);
  return ps;
}

// ── Volet de détail ──
function ligne(dl, libelle, valeur) {
  const v = Array.isArray(valeur) ? valeur.filter(Boolean).join(", ") : valeur;
  if (v === null || v === undefined || String(v).trim() === "") return;
  dl.append(el("dt", null, libelle));
  const dd = el("dd");
  if (valeur instanceof Node) dd.append(valeur); else dd.textContent = v;
  dl.append(dd);
}

function blocTexte(corps, titre, texte) {
  if (!texte || !String(texte).trim()) return;
  const b = el("div", "bloc");
  b.append(el("h4", null, titre), el("p", "texte-long", texte));
  corps.append(b);
}

function ouvrirFiche(d, options = {}) {
  etat.ficheOuverte = d.id;
  if (location.hash !== "#" + d.reference) history.replaceState(null, "", "#" + d.reference);
  $("volet-ref").textContent = d.reference;
  const corps = $("volet-corps");
  corps.replaceChildren();

  const tete = el("div", "entete-fiche");
  const pastilles = el("div", "pastilles");
  pastilles.append(pastilleStatut(d.statut));
  if (d.urgence === "Urgente") pastilles.append(el("span", "pastille p-orange", "Urgente"));
  pastilles.append(el("span", "pastille p-gris", d.service));
  tete.append(pastilles, Object.assign(el("h3", null, d.objet), { id: "volet-titre" }));
  corps.append(tete);

  corps.append(blocAvis(d));
  const action = blocAction(d);
  if (action) corps.append(action);

  const b1 = el("div", "bloc"); b1.append(el("h4", null, "Calendrier"));
  const dl1 = el("dl");
  ligne(dl1, "Échéance souhaitée", d.echeance ? fmtJourLong.format(lireDate(d.echeance)) : "Non indiquée");
  ligne(dl1, "Déposée le", d.depose_le ? fmtHorodatage.format(new Date(d.depose_le)) : "");
  ligne(dl1, "Dernière mise à jour", d.maj_le ? fmtHorodatage.format(new Date(d.maj_le)) : "");
  b1.append(dl1); corps.append(b1);

  const b2 = el("div", "bloc"); b2.append(el("h4", null, "Le demandeur"));
  const dl2 = el("dl");
  ligne(dl2, "Nom", d.demandeur_nom);
  if (d.demandeur_email) {
    const a = el("a", null, d.demandeur_email);
    a.href = "mailto:" + encodeURIComponent(d.demandeur_email).replace(/%40/g, "@") +
      "?subject=" + encodeURIComponent(`${d.reference} · ${d.objet}`);
    ligne(dl2, "Courriel", a);
  }
  ligne(dl2, "Service ou pôle", d.service);
  ligne(dl2, "Dispositif", d.dispositif);
  b2.append(dl2); corps.append(b2);

  const b3 = el("div", "bloc"); b3.append(el("h4", null, "La demande"));
  const dl3 = el("dl");
  const supports = [...(d.supports || []).filter(s => s !== "Autre support"), d.autre_support].filter(Boolean);
  ligne(dl3, "Format(s) souhaité(s)", supports);
  ligne(dl3, "Diffusion envisagée", d.diffusion);
  ligne(dl3, "Public visé", d.public_cible);
  ligne(dl3, "Quantité", d.quantite);
  ligne(dl3, "Urgence", d.urgence);
  ligne(dl3, "Budget du service", d.budget);
  ligne(dl3, "Mentions obligatoires", d.mentions);
  b3.append(dl3); corps.append(b3);

  blocTexte(corps, "Description", d.description);
  blocTexte(corps, "Éléments fournis", d.elements);
  blocTexte(corps, "Contraintes particulières", d.contraintes);

  corps.append(blocPieces(d));
  corps.append(blocDevis(d, options.devis));

  const suivi = el("div", "bloc bloc-suivi");
  suivi.append(el("h4", null, "Suivi"), el("p", "aide", "Chargement de l'historique…"));
  corps.append(suivi);
  chargerSuivi(d.id).then(s => remplirSuivi(suivi, s)).catch(e => {
    suivi.replaceChildren(el("h4", null, "Suivi"), el("p", "aide", "Historique indisponible : " + e.message));
  });

  const v = $("volet");
  if (!v.open) v.showModal();
  corps.scrollTop = options.defilement || 0;
}

function blocAvis(d) {
  const b = el("div", "bloc");
  b.append(el("h4", null, "Avis"));
  const grille = el("div", "avis-grille");
  for (const [qui, avis, motif, le] of [
    ["Responsable", d.avis_resp, d.avis_resp_motif, d.avis_resp_le],
    ["Chargé", d.avis_charge, d.avis_charge_motif, d.avis_charge_le]
  ]) {
    const c = el("div", "avis-carte");
    c.style.setProperty("--c", (AVIS[avis] || AVIS.en_attente).c);
    const l1 = el("div", "avis-l1");
    l1.append(el("strong", null, qui === "Responsable" ? "Responsable de la communication" : "Chargé de communication"),
              el("span", "avis-val", (AVIS[avis] || AVIS.en_attente).libelle));
    c.append(l1);
    if (le) c.append(el("span", "avis-date", "le " + fmtHorodatage.format(new Date(le))));
    if (motif) c.append(el("p", "avis-motif", motif));
    grille.append(c);
  }
  b.append(grille);
  if (d.decision) {
    const txt = d.decision === "validee" ? "Demande validée" : "Demande refusée";
    const p = el("p", "decision " + d.decision, txt + (d.decision_le ? " le " + fmtHorodatage.format(new Date(d.decision_le)) : ""));
    b.append(p);
    if (d.decision_motif) b.append(el("p", "avis-motif", "Motif de l'arbitrage : " + d.decision_motif));
    if (d.decision === "refusee") {
      const vis = [];
      if (d.motif_visible) vis.push("le motif du responsable");
      if (d.commentaires_charge_visibles) vis.push("les commentaires du chargé");
      b.append(el("p", "aide", vis.length ? "Communiqué au demandeur : " + vis.join(" et ") + "." : "Aucun motif communiqué au demandeur."));
    }
  } else if (d.avis_resp === "favorable" && d.avis_charge === "defavorable") {
    b.append(el("p", "decision arbitrage", "Arbitrage du responsable attendu"));
  }
  return b;
}

// Formulaire d'action selon le rôle et l'état de la demande.
function blocAction(d) {
  const role = etat.admin.role;
  // Accès en consultation seule : ni avis, ni arbitrage, ni changement d'étape (bloqué aussi par Supabase).
  if (role === "lecteur") { const n = el("div", "bloc action"); n.append(el("p", "aide", "Consultation seule : avis et étapes réservés au chargé et au responsable.")); return n; }
  const b = el("form", "bloc action");
  b.noValidate = true;
  const erreur = el("p", "alerte erreur"); erreur.hidden = true; erreur.setAttribute("role", "alert");
  const envoyer = async (fn, libelle) => {
    erreur.hidden = true;
    const bouton = b.querySelector("button[type=submit]");
    bouton.disabled = true; const t = bouton.textContent; bouton.textContent = libelle;
    try {
      await fn();
      await recharger();
      rendre();
      const nouvelle = etat.demandes.find(x => x.id === d.id);
      if (nouvelle) ouvrirFiche(nouvelle);
    } catch (e) {
      erreur.textContent = e.message; erreur.hidden = false;
      bouton.disabled = false; bouton.textContent = t;
    }
  };

  // Arbitrage par le responsable.
  if (!d.decision && role === "responsable" && d.avis_resp === "favorable" && d.avis_charge === "defavorable") {
    b.append(el("h4", null, "Votre arbitrage"));
    b.append(el("p", "aide", "Le chargé a donné un avis défavorable. Validez ou refusez la demande."));
    const choix = radios("decision", [["validee", "Valider la demande"], ["refusee", "Refuser la demande"]]);
    const motif = zoneTexte("Motif (facultatif)", "arb-motif");
    const opts = el("div", "options-refus"); opts.hidden = true;
    const cMotif = caseACocher("Communiquer mon motif au demandeur", "arb-vis-motif");
    const cCom = caseACocher("Communiquer les commentaires du chargé au demandeur", "arb-vis-com");
    opts.append(cMotif.label, cCom.label);
    choix.el.addEventListener("change", () => { opts.hidden = choix.valeur() !== "refusee"; });
    b.append(choix.el, motif.label, opts, erreur, boutonEnvoi("Enregistrer la décision"));
    b.addEventListener("submit", e => {
      e.preventDefault();
      const dec = choix.valeur();
      if (!dec) { erreur.textContent = "Choisissez de valider ou de refuser la demande."; erreur.hidden = false; return; }
      envoyer(() => arbitrer(d.id, dec, motif.input.value, cMotif.input.checked, cCom.input.checked), "Enregistrement…");
    });
    return b;
  }

  // Avis (tant que la décision n'est pas prise).
  if (!d.decision) {
    const avisActuel = role === "responsable" ? d.avis_resp : d.avis_charge;
    const motifActuel = role === "responsable" ? d.avis_resp_motif : d.avis_charge_motif;
    b.append(el("h4", null, avisActuel === "en_attente" ? "Votre avis" : "Modifier votre avis"));
    const choix = radios("avis", [["favorable", "Favorable"], ["defavorable", "Défavorable"]], avisActuel !== "en_attente" ? avisActuel : "");
    const motif = zoneTexte(role === "charge" ? "Explication (obligatoire si défavorable)" : "Motif (facultatif)", "avis-motif");
    motif.input.value = motifActuel || "";
    b.append(choix.el, motif.label);
    let cVis = null;
    if (role === "responsable") {
      cVis = caseACocher("Communiquer mon motif au demandeur en cas de refus", "avis-vis");
      cVis.label.hidden = choix.valeur() !== "defavorable";
      choix.el.addEventListener("change", () => { cVis.label.hidden = choix.valeur() !== "defavorable"; });
      b.append(cVis.label);
      b.append(el("p", "aide", "Un avis défavorable du responsable refuse la demande et prévient le demandeur."));
    }
    b.append(erreur, boutonEnvoi("Enregistrer mon avis"));
    b.addEventListener("submit", e => {
      e.preventDefault();
      const avis = choix.valeur();
      if (!avis) { erreur.textContent = "Choisissez favorable ou défavorable."; erreur.hidden = false; return; }
      if (role === "charge" && avis === "defavorable" && !motif.input.value.trim()) {
        erreur.textContent = "Un avis défavorable doit être expliqué."; erreur.hidden = false; motif.input.focus(); return;
      }
      envoyer(() => donnerAvis(d.id, avis, motif.input.value, cVis ? cVis.input.checked : false), "Enregistrement…");
    });
    return b;
  }

  // Suivi de production.
  const etapes = d.decision === "validee" ? ETAPES_VALIDEE : ["refusee", "archivee"];
  b.append(el("h4", null, d.decision === "validee" ? "Étape de production" : "Classement"));
  const sel = el("select", "choix-etape");
  sel.setAttribute("aria-label", "Étape de la demande");
  for (const s of etapes) { const o = el("option", null, STATUTS[s].libelle); o.value = s; sel.append(o); }
  sel.value = d.statut;
  const ligneSel = el("div", "ligne-etape");
  ligneSel.append(sel, boutonEnvoi("Mettre à jour"));
  b.append(ligneSel, erreur);
  b.addEventListener("submit", e => {
    e.preventDefault();
    if (sel.value === d.statut) return;
    envoyer(() => changerStatut(d.id, sel.value), "Mise à jour…");
  });
  return b;
}

function radios(nom, options, valeur = "") {
  const box = el("div", "choix");
  box.setAttribute("role", "radiogroup");
  for (const [v, l] of options) {
    const lab = el("label", "puce-choix " + v);
    const i = el("input"); i.type = "radio"; i.name = nom; i.value = v; i.checked = v === valeur;
    lab.append(i, el("span", null, l));
    box.append(lab);
  }
  return { el: box, valeur: () => (box.querySelector("input:checked") || {}).value || "" };
}
function zoneTexte(libelle, id) {
  const label = el("label", "champ-volet");
  label.append(el("span", null, libelle));
  const input = el("textarea"); input.id = id; input.rows = 3; input.maxLength = 2000;
  label.append(input);
  return { label, input };
}
function caseACocher(libelle, id) {
  const label = el("label", "case-volet");
  const input = el("input"); input.type = "checkbox"; input.id = id;
  label.append(input, el("span", null, libelle));
  return { label, input };
}
function boutonEnvoi(texte) {
  const b = el("button", "bouton", texte); b.type = "submit"; return b;
}

const NATURES = { nouvelle_demande: "Nouvelle demande", arbitrage: "Demande d'arbitrage", refus: "Refus au demandeur", validation: "Validation au demandeur" };
const ETATS_MAIL = { en_attente: "en attente d'envoi", envoye: "envoyé", erreur: "erreur d'envoi" };

// ── Devis d'une demande : statut (Non demandé, En attente, Reçu, NC) et fichiers joints ──
// Lecture et téléchargement pour tout administrateur ; changement de statut, ajout,
// modification et retrait pour le chargé et le responsable (contrôlé aussi par Supabase).
const peutGererDevis = () => etat.admin && etat.admin.role !== "lecteur";
const fmtEuro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const ACCEPT_DEVIS = Object.keys(DEVIS_TYPES).map(e => "." + e).join(",") + "," + [...new Set(Object.values(DEVIS_TYPES))].join(",");

function pastilleDevis(statut) {
  const def = DEVIS_STATUTS[statut] || DEVIS_STATUTS.non_demande;
  const ps = el("span", "pastille devis-" + (DEVIS_STATUTS[statut] ? statut : "non_demande"), def.libelle);
  ps.style.background = def.f; ps.style.color = def.t;
  ps.title = "Devis : " + def.long;
  return ps;
}

// Fiche ouverte reconstruite sur place (défilement conservé), avec les devis déjà lus.
function rafraichirFiche(id, devis) {
  const n = etat.demandes.find(x => x.id === id);
  if (n && etat.ficheOuverte === id && $("volet").open) ouvrirFiche(n, { defilement: $("volet-corps").scrollTop, devis });
}

function choixStatutDevis(d, dansFiche) {
  const statut = DEVIS_STATUTS[d.devis_statut] ? d.devis_statut : "non_demande";
  if (!peutGererDevis()) return pastilleDevis(statut);
  const box = el("span", "devis-choix");
  const sel = el("select", "choix-devis devis-" + statut);
  sel.setAttribute("aria-label", "Statut du devis de la demande " + (d.reference || ""));
  for (const [k, def] of Object.entries(DEVIS_STATUTS)) { const o = el("option", null, dansFiche ? def.long : def.libelle); o.value = k; sel.append(o); }
  sel.value = statut;
  const def = DEVIS_STATUTS[statut]; sel.style.backgroundColor = def.f; sel.style.color = def.t;
  const msg = el("small", "devis-erreur"); msg.hidden = true; msg.setAttribute("role", "alert");
  for (const t of ["click", "keydown", "mousedown"]) sel.addEventListener(t, e => e.stopPropagation());
  sel.addEventListener("change", async () => {
    sel.disabled = true; msg.hidden = true;
    try {
      await changerStatutDevis(d.id, sel.value);
      await recharger();
      rendre();
      rafraichirFiche(d.id);
    } catch (e) {
      sel.value = statut; sel.disabled = false;
      msg.textContent = e.message; msg.hidden = false;
    }
  });
  box.append(sel, msg);
  return box;
}

function tailleLisible(o) {
  if (o < 1024) return o + " o";
  if (o < 1048576) return Math.max(1, Math.round(o / 1024)) + " Ko";
  return (Math.round(o / 1048576 * 10) / 10).toLocaleString("fr-FR") + " Mo";
}
function typeCourt(v) {
  const ext = ((v.nom_fichier || "").match(/\.([A-Za-z0-9]+)$/) || [])[1] || "";
  return { pdf: "PDF", png: "Image", jpg: "Image", jpeg: "Image", webp: "Image", doc: "Word", docx: "Word",
           xls: "Excel", xlsx: "Excel", ppt: "PowerPoint", pptx: "PowerPoint", odt: "Texte", ods: "Tableur", odp: "Présentation" }[ext.toLowerCase()] || "Fichier";
}
// Montant saisi en français (« 1 250,50 », « 450 € ») ; null si vide ; erreur si illisible.
function lireMontant(texte) {
  const t = String(texte || "").replace(/[\s  €]/g, "").replace(",", ".");
  if (!t) return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) throw new Error("Montant illisible : indiquez un nombre en euros, par exemple 1 250,50.");
  return Number(t);
}
function champDevis(libelle, valeur, attrs = {}) {
  const label = el("label", "champ-devis");
  label.append(el("span", null, libelle));
  const input = el("input"); input.type = "text"; input.value = valeur ?? ""; Object.assign(input, attrs);
  label.append(input);
  return { label, input };
}

const ouvrirDevis = (v, telecharger, erreur) => ouvrirFichier(lienDevis, v, telecharger, erreur);
async function ouvrirFichier(lien, v, telecharger, erreur) {
  erreur.hidden = true;
  // Fenêtre ouverte tout de suite (sinon bloquée par le navigateur), adresse posée ensuite.
  const w = telecharger ? null : window.open("", "_blank");
  try {
    const url = await lien(v, telecharger);
    if (telecharger) {
      const a = el("a"); a.href = url; a.download = v.nom_fichier; a.rel = "noopener";
      document.body.append(a); a.click(); a.remove();
    } else if (w) {
      w.opener = null; w.location.href = url;
    } else {
      const a = el("a"); a.href = url; a.target = "_blank"; a.rel = "noopener";
      document.body.append(a); a.click(); a.remove();
    }
  } catch (e) {
    if (w) w.close();
    erreur.textContent = e.message; erreur.hidden = false;
  }
}

function blocDevis(d, devisLus) {
  const b = el("div", "bloc devis-bloc");
  const tete = el("div", "devis-tete");
  const titre = el("h4", null, "Devis");
  const statut = el("div", "devis-statut");
  statut.append(el("span", null, "Statut"), choixStatutDevis(d, true));
  tete.append(titre, statut);
  b.append(tete);
  const erreur = el("p", "alerte erreur"); erreur.hidden = true; erreur.setAttribute("role", "alert");
  const liste = el("ul", "devis-liste");
  b.append(liste, erreur);

  const relire = async () => {
    const devis = await chargerDevis(d.id);
    await recharger();
    rendre();
    rafraichirFiche(d.id, devis);
  };
  const executer = async (bouton, fn) => {
    erreur.hidden = true; bouton.disabled = true;
    try { await fn(); } catch (e) { erreur.textContent = e.message; erreur.hidden = false; bouton.disabled = false; }
  };

  const remplir = devis => {
    liste.replaceChildren();
    titre.textContent = devis.length ? `Devis (${devis.length})` : "Devis";
    if (!devis.length) liste.append(el("li", "aide devis-vide", "Aucun devis joint."));
    for (const v of devis) {
      const li = el("li", "devis-ligne");
      const type = el("span", "devis-type", typeCourt(v));
      const info = el("div", "devis-info");
      const nom = el("button", "devis-nom", v.nom_fichier); nom.type = "button"; nom.title = "Ouvrir " + v.nom_fichier;
      nom.addEventListener("click", () => ouvrirDevis(v, false, erreur));
      info.append(nom);
      const details = [v.fournisseur, v.montant != null ? fmtEuro.format(Number(v.montant)) + " TTC" : ""].filter(Boolean).join(" · ");
      if (details) info.append(el("span", "devis-details", details));
      info.append(el("span", "devis-meta", [tailleLisible(Number(v.taille)),
        "joint le " + fmtHorodatage.format(new Date(v.ajoute_le)) + (v.ajoute_par ? " par " + v.ajoute_par : "")].join(" · ")));
      const actions = el("div", "devis-actions");
      const bOuvrir = el("button", "bouton secondaire petit", "Ouvrir"); bOuvrir.type = "button";
      bOuvrir.addEventListener("click", () => ouvrirDevis(v, false, erreur));
      const bTel = el("button", "bouton secondaire petit", "Télécharger"); bTel.type = "button";
      bTel.addEventListener("click", () => ouvrirDevis(v, true, erreur));
      actions.append(bOuvrir, bTel);
      if (peutGererDevis()) {
        const bMod = el("button", "bouton secondaire petit", "Modifier"); bMod.type = "button";
        bMod.title = "Fournisseur et montant";
        bMod.addEventListener("click", () => editerDevis(li, v));
        const bSup = el("button", "bouton secondaire petit danger", "Retirer"); bSup.type = "button";
        bSup.addEventListener("click", () => {
          if (!confirm(`Retirer le devis « ${v.nom_fichier} » ? Le fichier est supprimé définitivement.`)) return;
          executer(bSup, async () => {
            const fichierReste = await supprimerDevis(v);
            await relire();
            if (fichierReste) {
              const e2 = document.querySelector("#volet-corps .devis-bloc .alerte.erreur");
              if (e2) { e2.textContent = "Devis retiré, mais le fichier n'a pas pu être effacé du stockage."; e2.hidden = false; }
            }
          });
        });
        actions.append(bMod, bSup);
      }
      li.append(type, info, actions);
      liste.append(li);
    }
  };

  const editerDevis = (li, v) => {
    const f = el("form", "devis-edition"); f.noValidate = true;
    const four = champDevis("Fournisseur", v.fournisseur || "", { maxLength: 120 });
    const mont = champDevis("Montant TTC (€)", v.montant != null ? String(v.montant).replace(".", ",") : "", { inputMode: "decimal", maxLength: 16 });
    const ok = el("button", "bouton petit", "Enregistrer"); ok.type = "submit";
    const annuler = el("button", "bouton secondaire petit", "Annuler"); annuler.type = "button";
    annuler.addEventListener("click", () => relire().catch(e => { erreur.textContent = e.message; erreur.hidden = false; }));
    const btns = el("div", "devis-actions"); btns.append(ok, annuler);
    f.append(el("strong", "devis-edition-nom", v.nom_fichier), four.label, mont.label, btns);
    f.addEventListener("submit", e => {
      e.preventDefault();
      executer(ok, async () => {
        const montant = lireMontant(mont.input.value);
        await modifierDevis(v.id, { fournisseur: four.input.value.trim(), montant });
        await relire();
      });
    });
    li.replaceChildren(f);
    four.input.focus();
  };

  if (devisLus) remplir(devisLus);
  else {
    liste.append(el("li", "aide", "Chargement des devis…"));
    chargerDevis(d.id).then(remplir).catch(e => {
      liste.replaceChildren(el("li", "aide", "Devis indisponibles : " + e.message));
    });
  }

  if (peutGererDevis()) b.append(formulaireAjoutDevis(d, relire));
  return b;
}

// Fichiers joints par le demandeur au formulaire public (supprimés automatiquement à 60 jours).
function blocPieces(d) {
  const b = el("div", "bloc devis-bloc pieces-bloc");
  const titre = el("h4", null, "Fichiers du demandeur");
  const liste = el("ul", "devis-liste");
  const erreur = el("p", "alerte erreur"); erreur.hidden = true; erreur.setAttribute("role", "alert");
  const note = el("p", "aide"); note.hidden = true;
  b.append(titre, liste, note, erreur);
  const fmtJour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
  const remplir = pieces => {
    liste.replaceChildren();
    titre.textContent = pieces.length ? `Fichiers du demandeur (${pieces.length})` : "Fichiers du demandeur";
    if (!pieces.length) { liste.append(el("li", "aide devis-vide", "Aucun fichier joint, ou fichiers déjà supprimés (60 jours).")); note.hidden = true; return; }
    const total = pieces.reduce((n, p) => n + Number(p.taille || 0), 0);
    const fin = pieces.map(p => p.expire_le).sort()[0];
    note.textContent = `${tailleLisible(total)} au total · suppression automatique le ${fmtJour.format(new Date(fin))} (60 jours après le dépôt) : téléchargez ce qu'il faut garder.`;
    note.hidden = false;
    for (const p of pieces) {
      const li = el("li", "devis-ligne");
      const info = el("div", "devis-info");
      const nom = el("button", "devis-nom", p.nom_fichier); nom.type = "button"; nom.title = "Ouvrir " + p.nom_fichier;
      nom.addEventListener("click", () => ouvrirFichier(lienPiece, p, false, erreur));
      info.append(nom, el("span", "devis-meta", `${tailleLisible(Number(p.taille || 0))} · déposé le ${fmtHorodatage.format(new Date(p.depose_le))}`));
      const actions = el("div", "devis-actions");
      const bO = el("button", "bouton secondaire petit", "Ouvrir"); bO.type = "button";
      bO.addEventListener("click", () => ouvrirFichier(lienPiece, p, false, erreur));
      const bT = el("button", "bouton secondaire petit", "Télécharger"); bT.type = "button";
      bT.addEventListener("click", () => ouvrirFichier(lienPiece, p, true, erreur));
      actions.append(bO, bT);
      if (peutGererDevis()) {
        const bS = el("button", "bouton secondaire petit danger", "Retirer"); bS.type = "button";
        bS.addEventListener("click", async () => {
          if (!confirm(`Retirer le fichier « ${p.nom_fichier} » ? Il est supprimé définitivement.`)) return;
          bS.disabled = true; erreur.hidden = true;
          try {
            const reste = await supprimerPiece(p);
            remplir(await chargerPieces(d.id));
            if (reste) { erreur.textContent = "Fichier retiré de la demande ; son effacement du stockage se fera cette nuit."; erreur.hidden = false; }
            chargerSuivi(d.id).then(s => { const sv = $("volet-corps").querySelector(".bloc-suivi"); if (sv) remplirSuivi(sv, s); }).catch(() => {});
          } catch (e) { erreur.textContent = e.message; erreur.hidden = false; bS.disabled = false; }
        });
        actions.append(bS);
      }
      li.append(el("span", "devis-type", typeCourt(p)), info, actions);
      liste.append(li);
    }
  };
  liste.append(el("li", "aide", "Chargement des fichiers…"));
  chargerPieces(d.id).then(remplir).catch(e => liste.replaceChildren(el("li", "aide", "Fichiers indisponibles : " + e.message)));
  return b;
}

function formulaireAjoutDevis(d, relire) {
  const f = el("form", "devis-ajout"); f.noValidate = true;
  const zone = el("label", "devis-depot");
  const input = el("input"); input.type = "file"; input.multiple = true; input.accept = ACCEPT_DEVIS;
  const texte = el("span", "devis-depot-texte", "Choisir un ou plusieurs fichiers, ou les déposer ici");
  zone.append(input, texte, el("small", null, "PDF, image (PNG, JPEG, WebP), Word, Excel ou OpenDocument · 10 Mo au plus par fichier"));
  const choisis = el("ul", "devis-choisis"); choisis.hidden = true;
  const four = champDevis("Fournisseur (facultatif)", "", { maxLength: 120 });
  const mont = champDevis("Montant TTC en € (facultatif)", "", { inputMode: "decimal", maxLength: 16 });
  const ligneChamps = el("div", "devis-champs"); ligneChamps.append(four.label, mont.label);
  const noteMulti = el("p", "aide"); noteMulti.hidden = true;
  noteMulti.textContent = "Plusieurs fichiers : fournisseur et montant se précisent ensuite pour chacun (bouton Modifier).";
  const erreur = el("p", "alerte erreur"); erreur.hidden = true; erreur.setAttribute("role", "alert");
  const bouton = el("button", "bouton petit", "Joindre"); bouton.type = "submit"; bouton.disabled = true;

  const majChoix = () => {
    const fichiers = [...input.files];
    choisis.replaceChildren(); erreur.hidden = true;
    let valides = 0;
    for (const fi of fichiers) {
      const li = el("li");
      try { verifierFichierDevis(fi); li.textContent = `${fi.name} (${tailleLisible(fi.size)})`; valides++; }
      catch (e) { li.className = "refuse"; li.textContent = e.message; }
      choisis.append(li);
    }
    choisis.hidden = !fichiers.length;
    const multi = fichiers.length > 1;
    four.input.disabled = mont.input.disabled = multi;
    if (multi) { four.input.value = ""; mont.input.value = ""; }
    noteMulti.hidden = !multi;
    bouton.disabled = !valides;
    bouton.textContent = valides > 1 ? `Joindre les ${valides} fichiers` : "Joindre";
  };
  input.addEventListener("change", majChoix);
  zone.addEventListener("dragover", e => { e.preventDefault(); zone.classList.add("survol"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("survol"));
  zone.addEventListener("drop", e => {
    e.preventDefault(); zone.classList.remove("survol");
    if (e.dataTransfer && e.dataTransfer.files.length) { input.files = e.dataTransfer.files; majChoix(); }
  });

  f.addEventListener("submit", async e => {
    e.preventDefault();
    erreur.hidden = true;
    const fichiers = [...input.files].filter(fi => { try { verifierFichierDevis(fi); return true; } catch (x) { return false; } });
    if (!fichiers.length) return;
    let montant = null;
    try { montant = fichiers.length === 1 ? lireMontant(mont.input.value) : null; }
    catch (x) { erreur.textContent = x.message; erreur.hidden = false; return; }
    const details = fichiers.length === 1 ? { fournisseur: four.input.value.trim(), montant } : {};
    bouton.disabled = true; input.disabled = true;
    const echecs = [];
    for (let i = 0; i < fichiers.length; i++) {
      bouton.textContent = fichiers.length > 1 ? `Envoi ${i + 1} sur ${fichiers.length}…` : "Envoi…";
      try { await joindreDevis(d.id, fichiers[i], details); }
      catch (x) { echecs.push(x.message); }
    }
    try { await relire(); } catch (x) { echecs.push(x.message); }
    if (echecs.length) {
      // La fiche a été reconstruite : message affiché dans le nouveau formulaire.
      const e2 = document.querySelector("#volet-corps .devis-ajout .alerte.erreur") || erreur;
      e2.textContent = (echecs.length === fichiers.length ? "Aucun devis n'a été joint. " : `${fichiers.length - echecs.length} devis joint(s), ${echecs.length} en échec. `) + echecs.join(" ");
      e2.hidden = false;
      bouton.disabled = false; input.disabled = false; bouton.textContent = "Joindre";
    }
  });

  f.append(el("h4", "sous", "Joindre un devis"), zone, choisis, ligneChamps, noteMulti, erreur, bouton);
  return f;
}

function remplirSuivi(bloc, s) {
  bloc.replaceChildren(el("h4", null, "Suivi"));
  const ol = el("ol", "journal");
  for (const j of s.journal) {
    const li = el("li");
    li.append(el("span", "j-date", fmtHorodatage.format(new Date(j.le))), el("span", "j-action", j.action));
    if (j.auteur) li.append(el("span", "j-auteur", j.auteur));
    ol.append(li);
  }
  if (!s.journal.length) ol.append(el("li", "aide", "Aucun événement enregistré."));
  bloc.append(ol);
  if (s.courriels.length) {
    bloc.append(el("h4", "sous", "Mails"));
    const ul = el("ul", "mails");
    for (const c of s.courriels) {
      const li = el("li", "mail-" + c.statut);
      li.append(el("span", null, `${NATURES[c.nature] || c.nature} · ${c.destinataire}`),
                el("span", "m-etat", ETATS_MAIL[c.statut] || c.statut));
      if (c.statut === "erreur" && c.erreur) li.title = c.erreur;
      ul.append(li);
    }
    bloc.append(ul);
  }
}

function ouvrirJour(jour, liste) {
  $("volet-ref").textContent = "Échéances du jour";
  const corps = $("volet-corps");
  corps.replaceChildren();
  const h = el("h3", "jour-titre", fmtJourLong.format(jour)); h.id = "volet-titre";
  const l = el("div", "liste-jour");
  liste.forEach(d => l.append(boutonDemande(d)));
  corps.append(h, l);
  if (!$("volet").open) $("volet").showModal();
}

// ── Vue tableau ──
const ORDRE_STATUTS = Object.keys(STATUTS);
const ORDRE_AVIS = { defavorable: 0, en_attente: 1, favorable: 2 };
const sansAccent = v => String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const texteSupports = d => [...(d.supports || []).filter(s => s !== "Autre support"), d.autre_support].filter(Boolean).join(", ");

const COLONNES = [
  { id: "reference", libelle: "Référence", val: d => d.reference || "" },
  { id: "objet", libelle: "Objet", val: d => d.objet || "" },
  { id: "service", libelle: "Service", val: d => d.service || "" },
  { id: "demandeur", libelle: "Demandeur", val: d => d.demandeur_nom || "" },
  { id: "supports", libelle: "Supports", val: texteSupports, triable: false },
  { id: "echeance", libelle: "Échéance", val: d => d.echeance || "" },
  { id: "statut", libelle: "Étape", val: d => ORDRE_STATUTS.indexOf(d.statut) },
  { id: "devis", libelle: "Devis", val: d => ORDRE_DEVIS.indexOf(d.devis_statut || "non_demande") },
  { id: "depose_le", libelle: "Dépôt", val: d => d.depose_le || "" },
  { id: "avis", libelle: "Avis", val: d => ORDRE_AVIS[d.avis_resp] * 3 + ORDRE_AVIS[d.avis_charge] }
];

function filtresTableau(d, ignorerStatut) {
  const t = etat.t;
  if (!ignorerStatut && !etat.statuts.has(d.statut)) return false;
  if (etat.service && d.service !== etat.service) return false;
  if (t.support && !(d.supports || []).includes(t.support)) return false;
  if (t.urgence && d.urgence !== t.urgence) return false;
  if (t.devis && (d.devis_statut || "non_demande") !== t.devis) return false;
  if (t.avis === "moi" && !aTraiter(d)) return false;
  if (t.avis === "arbitrage" && aTraiter(d) !== "arbitrage") return false;
  if (t.avis === "en_cours" && d.decision) return false;
  if (t.du && (!d.echeance || d.echeance < t.du)) return false;
  if (t.au && (!d.echeance || d.echeance > t.au)) return false;
  if (t.recherche.trim()) {
    const texte = sansAccent([d.reference, d.objet, d.demandeur_nom, d.demandeur_email, d.service, d.dispositif,
      d.description, d.public_cible, d.autre_support].join(" "));
    if (!sansAccent(t.recherche).trim().split(/\s+/).every(m => texte.includes(m))) return false;
  }
  return true;
}

function lignesTableau() {
  const col = COLONNES.find(c => c.id === etat.t.tri) || COLONNES[5];
  const sens = etat.t.sens;
  return etat.demandes.filter(d => filtresTableau(d)).sort((a, b) => {
    const va = col.val(a), vb = col.val(b);
    if (va === "" && vb !== "") return 1;
    if (vb === "" && va !== "") return -1;
    const c = typeof va === "number" ? va - vb : String(va).localeCompare(String(vb), "fr", { numeric: true, sensitivity: "base" });
    return c * sens || (a.reference || "").localeCompare(b.reference || "", "fr", { numeric: true });
  });
}

function rendreTableau() {
  const t = etat.t;
  $("t-service").value = etat.service;
  if ($("t-recherche").value !== t.recherche) $("t-recherche").value = t.recherche;
  for (const k of ["support", "urgence", "avis", "devis", "du", "au"]) $("t-" + k).value = t[k];
  for (const k of ["support", "avis"]) if ($("t-" + k).value !== t[k]) { t[k] = ""; $("t-" + k).value = ""; }
  rendreLegende($("t-legende"), s => etat.demandes.filter(d => d.statut === s && filtresTableau(d, true)).length);

  const tr = $("t-entetes");
  tr.replaceChildren();
  for (const c of COLONNES) {
    const th = el("th");
    th.scope = "col";
    if (c.triable === false) { th.textContent = c.libelle; tr.append(th); continue; }
    const actif = t.tri === c.id;
    th.setAttribute("aria-sort", actif ? (t.sens === 1 ? "ascending" : "descending") : "none");
    const b = el("button", "t-tri" + (actif ? " actif" : ""));
    b.type = "button";
    b.append(el("span", null, c.libelle), el("span", "fl", actif ? (t.sens === 1 ? "▲" : "▼") : "↕"));
    b.title = "Trier par " + c.libelle.toLowerCase();
    b.addEventListener("click", () => {
      if (t.tri === c.id) t.sens = -t.sens; else { t.tri = c.id; t.sens = 1; }
      rendre();
    });
    th.append(b);
    tr.append(th);
  }

  const lignes = lignesTableau();
  const corps = $("t-corps");
  corps.replaceChildren();
  const auj = cle(new Date());
  for (const d of lignes) {
    const r = el("tr");
    r.tabIndex = 0;
    r.title = "Ouvrir la fiche " + (d.reference || "");
    if (aTraiter(d)) r.classList.add("a-moi");
    r.addEventListener("click", () => ouvrirFiche(d));
    r.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrirFiche(d); } });
    r.append(el("td", "ref", d.reference));
    const obj = el("td", "objet", d.objet);
    if (d.urgence === "Urgente") { obj.append(" "); obj.append(el("span", "pastille p-orange urg-tab", "Urgente")); }
    r.append(obj);
    r.append(el("td", null, d.service));
    const dem = el("td"); dem.append(el("span", null, d.demandeur_nom));
    if (d.dispositif) dem.append(el("small", null, d.dispositif));
    r.append(dem);
    r.append(el("td", "sup", texteSupports(d)));
    const ech = el("td", "date", d.echeance ? fmtCourt.format(lireDate(d.echeance)) : "—");
    if (d.echeance && d.echeance < auj && !["diffusion", "archivee", "refusee"].includes(d.statut)) {
      ech.classList.add("retard"); ech.title = "Échéance dépassée";
    }
    r.append(ech);
    const st = el("td"); st.append(pastilleStatut(d.statut)); r.append(st);
    const dv = el("td", "devis-cel"); dv.append(choixStatutDevis(d)); r.append(dv);
    r.append(el("td", "date", d.depose_le ? fmtCourtParis.format(new Date(d.depose_le)) : ""));
    const av = el("td", "avis-cel");
    av.append(pastilleAvis("Responsable", d.avis_resp), pastilleAvis("Chargé", d.avis_charge));
    r.append(av);
    corps.append(r);
  }
  const n = lignes.length, total = etat.demandes.length;
  $("t-compte").textContent = `${n} demande${n > 1 ? "s" : ""}` + (n !== total ? ` sur ${total}` : "");
  $("t-vide").hidden = n > 0;
  $("t-table").hidden = n === 0;
  $("t-export").disabled = n === 0;
}

// Export des lignes affichées (filtres et tri appliqués), lisible par Excel.
function exporterCsv() {
  const lib = a => (AVIS[a] || AVIS.en_attente).libelle;
  const champs = [
    ["Référence", d => d.reference], ["Étape", d => (STATUTS[d.statut] || {}).libelle || d.statut],
    ["Avis du responsable", d => lib(d.avis_resp)], ["Motif du responsable", d => d.avis_resp_motif],
    ["Avis du chargé", d => lib(d.avis_charge)], ["Commentaires du chargé", d => d.avis_charge_motif],
    ["Décision", d => d.decision === "validee" ? "validée" : d.decision === "refusee" ? "refusée" : ""],
    ["Devis", d => (DEVIS_STATUTS[d.devis_statut] || DEVIS_STATUTS.non_demande).long],
    ["Objet", d => d.objet], ["Service", d => d.service], ["Dispositif", d => d.dispositif],
    ["Demandeur", d => d.demandeur_nom], ["Courriel", d => d.demandeur_email],
    ["Supports", texteSupports], ["Diffusion", d => (d.diffusion || []).join(", ")],
    ["Public visé", d => d.public_cible], ["Quantité", d => d.quantite],
    ["Échéance", d => d.echeance ? fmtCourt.format(lireDate(d.echeance)) : ""], ["Urgence", d => d.urgence],
    ["Budget", d => d.budget], ["Mentions", d => d.mentions], ["Description", d => d.description],
    ["Éléments fournis", d => d.elements], ["Contraintes", d => d.contraintes],
    ["Déposée le", d => d.depose_le ? fmtHorodatage.format(new Date(d.depose_le)) : ""]
  ];
  const cellule = v => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;          // pas de formule exécutée à l'ouverture
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const lignes = [champs.map(c => cellule(c[0])).join(";"),
    ...lignesTableau().map(d => champs.map(c => cellule(c[1](d))).join(";"))];
  const blob = new Blob(["﻿" + lignes.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `demandes-communication-${cle(new Date())}.csv`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ── Calendrier des publications (lundi, mercredi, vendredi) ──
const fmtNb = new Intl.NumberFormat("fr-FR");
const fmtTaux = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const fmtMoisCourt = new Intl.DateTimeFormat("fr-FR", { month: "short" });
const fmtDateCourte = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const MESURES = [
  ["impressions", "Impressions", "nb"], ["vues", "Vues (vidéo)", "nb"], ["clics", "Clics", "nb"],
  ["taux_clics", "Taux de clics (%)", "taux"], ["reactions", "Réactions", "nb"], ["commentaires", "Commentaires", "nb"],
  ["partages", "Partages / republications", "nb"], ["enregistrements", "Enregistrements", "nb"],
  ["taux_engagement", "Taux d'engagement (%)", "taux"], ["abonnes_gagnes", "Abonnés gagnés", "nb"],
  ["vues_hors_site", "Vues hors site", "nb"]
];

function grouperParJour(liste) {
  const parJour = new Map();
  for (const p of liste) { if (!parJour.has(p.jour)) parJour.set(p.jour, []); parJour.get(p.jour).push(p); }
  const ordreP = Object.keys(PLATEFORMES);
  for (const l of parJour.values()) l.sort((a, b) => ordreP.indexOf(a.plateforme) - ordreP.indexOf(b.plateforme));
  return parJour;
}

async function rendrePublications() {
  const semestre = etat.pubEchelle === "semestre";
  const d0 = semestre ? debutSemestre(etat.mois) : etat.mois;
  $("pub-titre").textContent = semestre ? titreSemestre(d0) : fmtMois.format(etat.mois);
  rendreLegendePublications($("pub-legende"));
  const debut = semestre ? d0 : new Date(d0.getFullYear(), d0.getMonth(), -6);
  const fin = semestre ? new Date(d0.getFullYear(), d0.getMonth() + 6, 0) : new Date(d0.getFullYear(), d0.getMonth() + 1, 7);
  const demande = cle(etat.mois) + etat.pubEchelle + etat.pubMode;
  try {
    // Marge d'un mois : une publication peut sortir quelques jours avant ou après sa plage.
    etat.publications = await chargerPublications(ajouterJours(cle(debut), -31), ajouterJours(cle(fin), 31));
    $("pub-erreur").hidden = true;
  } catch (e) {
    $("pub-erreur").textContent = "Les publications n'ont pas pu être lues : " + e.message;
    $("pub-erreur").hidden = false;
    etat.publications = [];
  }
  if (demande !== cle(etat.mois) + etat.pubEchelle + etat.pubMode || etat.vue !== "publications") return;  // l'affichage a changé entre-temps
  dessinerPublications();
  if (etat.indic.suivreAnnee !== false) etat.indic.annee = d0.getFullYear();
}

// Dessine le calendrier des publications à partir des lignes déjà chargées (sans relire la base).
function dessinerPublications() {
  const semestre = etat.pubEchelle === "semestre";
  const d0 = semestre ? debutSemestre(etat.mois) : etat.mois;
  const peinture = !!etat.peinture;
  const parJour = grouperParJour(lignesSelonMode(etat.publications, etat.pubMode));
  $("pub-grille").classList.toggle("peinture", peinture);
  $("pub-semestre").classList.toggle("peinture", peinture);
  if (peinture) rendrePalette();

  $("pub-grille").hidden = semestre; $("pub-agenda").hidden = semestre; $("pub-semestre").hidden = !semestre;
  if (semestre) {
    $("pub-vide").hidden = true;
    rendreSemestre($("pub-semestre"), d0, parJour, { surClic: peinture ? null : ouvrirPlagesJour });
  } else {
    // Lundi, mercredi, vendredi, plus tout autre jour du mois qui porte une publication
    // (en saisie rapide : du lundi au vendredi, pour pouvoir placer une plage n'importe quel jour ouvré).
    const js = new Set(peinture ? [1, 2, 3, 4, 5] : JOURS_PUBLICATION);
    for (const k of parJour.keys()) if (k.slice(0, 7) === cle(etat.mois).slice(0, 7)) js.add(lireDate(k).getDay());
    const joursAffiches = [1, 2, 3, 4, 5, 6, 0].filter(j => js.has(j));
    $("pub-grille").style.gridTemplateColumns = joursAffiches.length === 3 ? "" : `repeat(${joursAffiches.length}, minmax(0, 1fr))`;
    grilleMois($("pub-grille"), etat.mois, (c, jour, k) => {
      for (const p of parJour.get(k) || []) c.append(puceePublication(p));
    }, {
      joursSemaine: joursAffiches,
      ajout: peinture ? null : (jour, k) => {
        const b = el("button", "pub-ajout", "+");
        b.type = "button";
        b.title = "Réserver des plages le " + fmtJourLong.format(jour);
        b.setAttribute("aria-label", b.title);
        b.addEventListener("click", () => ouvrirPlagesJour(jour, k));
        return b;
      }
    });
    const ol = $("pub-agenda");
    ol.replaceChildren();
    const jours = [...parJour.keys()].filter(k => k.slice(0, 7) === cle(etat.mois).slice(0, 7)).sort();
    for (const k of jours) {
      const li = el("li", "jour");
      const t = el("button", "date pub-date", fmtJourLong.format(lireDate(k)));
      t.type = "button";
      t.addEventListener("click", () => ouvrirPlagesJour(lireDate(k), k));
      li.append(t);
      for (const p of parJour.get(k)) li.append(puceePublication(p));
      ol.append(li);
    }
    $("pub-vide").textContent = etat.pubMode === "effectif" ? "Aucune publication publiée ce mois-ci." : "Aucune plage prévue ce mois-ci.";
    $("pub-vide").hidden = jours.length > 0 || peinture;
  }
}

// ── Saisie rapide du prévisionnel : choisir un service, puis cliquer ou glisser sur les jours ──
// Pinceaux : un service (recliquer un jour qui l'a déjà retire la plage), « Importante » (bascule),
// « Effacer » (retire la plage prévue ; une publication déjà parue est gardée, hors prévision).
// Chaque jour touché est enregistré aussitôt, l'un après l'autre.
const PINCEAUX_SPECIAUX = { importante: "Importante", gomme: "Effacer" };
function basculerPeinture(actif) {
  etat.peinture = actif ? (etat.peinture || { pinceau: "CAFOC", plateforme: "LinkedIn", file: Promise.resolve(), erreurs: 0, enCours: 0 }) : null;
  if (actif && etat.pubMode !== "prevu") {
    etat.pubMode = "prevu";
    $("pub-mode-prevu").setAttribute("aria-pressed", "true"); $("pub-mode-effectif").setAttribute("aria-pressed", "false");
  }
  $("pub-peinture-btn").setAttribute("aria-pressed", String(!!actif));
  $("pub-peinture").hidden = !actif;
  $("pub-mode-effectif").disabled = !!actif;
  rendrePublications();
}
function periodeAffichee() {
  const semestre = etat.pubEchelle === "semestre";
  const d0 = semestre ? debutSemestre(etat.mois) : etat.mois;
  const fin = semestre ? new Date(d0.getFullYear(), d0.getMonth() + 6, 0) : new Date(d0.getFullYear(), d0.getMonth() + 1, 0);
  return [cle(d0), cle(fin), semestre ? "sur le semestre" : "sur le mois"];
}
function rendrePalette() {
  const P = etat.peinture, [du, au, libPeriode] = periodeAffichee();
  const plages = etat.publications.filter(p => p.prevue && p.plateforme === P.plateforme && p.jour >= du && p.jour <= au);
  const compte = c => plages.filter(p => (p.categorie_prevue || p.categorie) === c).length;
  const z = $("pub-peinture-pinceaux");
  const boutons = [];
  let n = 0;
  for (const [c, def] of Object.entries(CATEGORIES)) {
    n++;
    const b = el("button", "pinceau");
    b.type = "button"; b.dataset.pinceau = c;
    b.setAttribute("aria-pressed", String(P.pinceau === c));
    b.title = `${def.libelle} : ${compte(c)} plage${compte(c) > 1 ? "s" : ""} ${libPeriode} (touche ${n})`;
    const pt = el("span", "pt"); pt.style.background = def.c;
    b.append(pt, el("span", null, def.court || def.libelle), el("small", "pinceau-nb", String(compte(c))));
    boutons.push(b);
  }
  for (const [k, lib] of Object.entries(PINCEAUX_SPECIAUX)) {
    const b = el("button", "pinceau special " + k, lib);
    b.type = "button"; b.dataset.pinceau = k;
    b.setAttribute("aria-pressed", String(P.pinceau === k));
    b.title = k === "importante" ? "Marquer ou démarquer une publication importante (touche I)" : "Retirer la plage prévue (touche E)";
    if (k === "importante") b.append(el("small", "pinceau-nb", String(plages.filter(p => p.importante).length)));
    boutons.push(b);
  }
  z.replaceChildren(...boutons);
  $("pub-peinture-total").textContent = `${plages.length} plage${plages.length > 1 ? "s" : ""} ${P.plateforme} ${libPeriode}`;
  $("pub-peinture-plateforme").value = P.plateforme;
  const etatS = $("pub-peinture-etat");
  etatS.textContent = P.enCours ? "Enregistrement…" : P.erreur ? P.erreur : "Enregistré";
  etatS.className = "plage-etat " + (P.enCours ? "" : P.erreur ? "ko" : "ok");
}
function peindre(k) {
  const P = etat.peinture;
  if (!P) return;
  const pf = P.plateforme, pin = P.pinceau;
  const ligne = etat.publications.find(p => p.plateforme === pf && p.jour === k);
  const prevue = ligne && ligne.prevue;
  let v;
  if (pin === "importante") { if (!prevue) return; v = { prevue: true, categorie_prevue: ligne.categorie_prevue || ligne.categorie, importante: !ligne.importante }; }
  else if (pin === "gomme" || (prevue && (ligne.categorie_prevue || ligne.categorie) === pin && P.trait.premier)) {
    if (!prevue) return;
    v = { prevue: false, categorie_prevue: null, importante: false };
  } else {
    if (prevue && (ligne.categorie_prevue || ligne.categorie) === pin) return;   // déjà ce service
    v = { prevue: true, categorie_prevue: pin, importante: !!(ligne && ligne.importante) };
  }
  P.trait.premier = false;
  // Le reste de la ligne (publication éventuelle) est conservé.
  const publie = ligne && ligne.statut === "publie";
  const complet = { ...v, statut: publie ? "publie" : "non_publie", publie_le: ligne && ligne.publie_le,
    categorie: publie ? ligne.categorie : v.categorie_prevue, lien: ligne && ligne.lien };
  // Mise à jour immédiate de l'affichage.
  if (ligne) {
    if (!v.prevue && !publie) etat.publications = etat.publications.filter(p => p !== ligne);
    else Object.assign(ligne, { prevue: v.prevue, categorie_prevue: v.categorie_prevue, importante: v.importante, categorie: complet.categorie },
      !v.prevue && publie ? { jour: ligne.publie_le || ligne.jour } : {});
  } else etat.publications.push({ id: null, jour: k, plateforme: pf, categorie: pin, categorie_prevue: pin, prevue: true, importante: false, statut: "non_publie", lien: null, publie_le: null, texte: null, _nouveau: true });
  const cible = ligne && etat.publications.includes(ligne) ? ligne : etat.publications.find(p => p.plateforme === pf && p.jour === k && p._nouveau) || null;
  P.enCours++; P.erreur = "";
  dessinerPublications();
  P.file = P.file.then(async () => {
    try {
      const obj = ligne || cible;   // l'identifiant est lu au moment d'enregistrer (une création précédente a pu le fixer)
      const id = await enregistrerPlage(obj ? obj.id : null, k, pf, complet);
      if (obj) { obj.id = id; delete obj._nouveau; }
    } catch (e) {
      P.erreur = `${fmtCourt.format(lireDate(k))} : ${e.message}`;
      P.recharger = true;
    } finally {
      P.enCours--;
      if (!P.enCours && P.recharger) { P.recharger = false; await rendrePublications(); }
      else if (etat.peinture) rendrePalette();
    }
  });
}
function brancherPeinture() {
  $("pub-peinture-btn").addEventListener("click", () => basculerPeinture(!etat.peinture));
  $("pub-peinture-fin").addEventListener("click", () => basculerPeinture(false));
  $("pub-peinture-plateforme").addEventListener("change", e => { etat.peinture.plateforme = e.target.value; dessinerPublications(); });
  $("pub-peinture-pinceaux").addEventListener("click", e => {
    const b = e.target.closest("[data-pinceau]");
    if (b) { etat.peinture.pinceau = b.dataset.pinceau; rendrePalette(); }
  });
  // Cliquer ou glisser sur les jours du mois ou du semestre.
  for (const id of ["pub-grille", "pub-semestre"]) {
    const g = $(id);
    g.addEventListener("pointerdown", e => {
      if (!etat.peinture) return;
      const c = e.target.closest("[data-k]");
      if (!c || c.classList.contains("vide")) return;
      e.preventDefault();
      etat.peinture.trait = { premier: true, vus: new Set([c.dataset.k]) };
      peindre(c.dataset.k);
    });
    g.addEventListener("pointerover", e => {
      const P = etat.peinture;
      if (!P || !P.trait || !(e.buttons & 1)) return;
      const c = e.target.closest("[data-k]");
      if (!c || c.classList.contains("vide") || P.trait.vus.has(c.dataset.k)) return;
      P.trait.vus.add(c.dataset.k);
      peindre(c.dataset.k);
    });
  }
  addEventListener("pointerup", () => { if (etat.peinture) etat.peinture.trait = null; });
  document.addEventListener("keydown", e => {
    if (!etat.peinture || etat.vue !== "publications" || e.target.closest("input, select, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
    const cats = Object.keys(CATEGORIES);
    if (/^[1-9]$/.test(e.key) && cats[+e.key - 1]) etat.peinture.pinceau = cats[+e.key - 1];
    else if (e.key === "i" || e.key === "I") etat.peinture.pinceau = "importante";
    else if (e.key === "e" || e.key === "E") etat.peinture.pinceau = "gomme";
    else if (e.key === "Escape") return basculerPeinture(false);
    else return;
    e.preventDefault(); rendrePalette();
  });
}

function puceePublication(p) {
  const b = etiquettePublication(p, { bouton: true });
  b.addEventListener("click", () => ouvrirPlagesJour(lireDate(p.jour), p.jour));
  return b;
}

// ── Indicateurs par service, par mois et par an ──
// Données de l'année choisie (filtres communs au tableau de bord et au tableau).
// Prévisionnel : plages prévues de l'année (date et service prévus).
// Effectif : publications publiées dans l'année (date réelle, service qui a publié).
async function donneesAnnee() {
  const an = etat.indic.annee, pf = etat.indic.plateforme;
  const sel = $("indic-annee");
  const annees = []; for (let a = new Date().getFullYear() + 1; a >= 2024; a--) annees.push(a);
  if (!annees.includes(an)) annees.push(an);
  sel.replaceChildren(...annees.sort((a, b) => b - a).map(a => { const o = el("option", null, String(a)); o.value = a; o.selected = a === an; return o; }));
  sel.onchange = e => { etat.indic.annee = +e.target.value; etat.indic.suivreAnnee = false; rendreVuePublications(); };
  $("indic-titre").textContent = (etat.pubOnglet === "bord" ? "Tableau de bord " : "Indicateurs ") + an;
  let pubs = [], mesures = [];
  try {
    pubs = (await chargerPublications(`${an - 1}-12-01`, `${an + 1}-01-31`)).filter(p => !pf || p.plateforme === pf);
    mesures = await chargerMesures(pubs.map(p => p.id));
    $("indic-erreur").hidden = true;
  } catch (e) {
    $("indic-erreur").textContent = "Les indicateurs n'ont pas pu être calculés : " + e.message; $("indic-erreur").hidden = false;
  }
  if (an !== etat.indic.annee || pf !== etat.indic.plateforme) return null;
  const dansAn = k => k && +k.slice(0, 4) === an;
  const prevues = pubs.filter(p => p.prevue && dansAn(p.jour)).map(p => ({ ...p, categorie: p.categorie_prevue || p.categorie }));
  const publiees = pubs.filter(p => p.statut === "publie" && dansAn(p.publie_le || p.jour)).map(p => ({ ...p, jour: p.publie_le || p.jour }));
  // Dernier relevé de chaque publication de l'année.
  const ids = new Set(publiees.map(p => p.id)), dernier = new Map();
  for (const m of mesures) { if (!ids.has(m.publication_id)) continue; const d = dernier.get(m.publication_id); if (!d || m.releve_le >= d.releve_le) dernier.set(m.publication_id, m); }
  return { an, pf, prevues, publiees, dernier };
}
const moyenne = (liste, k) => { const v = liste.map(m => m[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + Number(b), 0) / v.length : null; };

function rendreVuePublications() {
  const o = etat.pubOnglet;
  for (const [v, id] of [["bord", "bord"], ["calendrier", "calendrier"], ["tableau", "tableau"], ["annees", "annees"]]) {
    $("pub-onglet-" + id).setAttribute("aria-selected", String(o === v));
    $("pub-panneau-" + id).hidden = o !== v;
  }
  $("pub-filtres").hidden = o === "calendrier";
  $("indic-annee").hidden = o === "annees";   // la comparaison couvre toutes les années
  if (o === "calendrier") return rendrePublications();
  if (o === "annees") { $("indic-titre").textContent = "Comparaison des années"; return rendreComparaison(); }
  if (o === "tableau") return rendreIndicateurs();
  return rendreBord();
}
// Après une saisie de relevé : met à jour ce qui est affiché.
function rafraichirIndicateurs() { if (etat.pubOnglet === "calendrier") return; return rendreVuePublications(); }

async function rendreIndicateurs() {
  const D = await donneesAnnee();
  if (!D || etat.pubOnglet !== "tableau") return;
  const { an, prevues, publiees, dernier } = D;
  const cats = Object.keys(CATEGORIES);
  const moisActif = etat.mois.getFullYear() === an ? etat.mois.getMonth() : -1;
  const compte = (liste) => {
    const t = Object.fromEntries(cats.map(c => [c, Array(12).fill(0)]));
    for (const p of liste) if (t[p.categorie]) t[p.categorie][lireDate(p.jour).getMonth()]++;
    return t;
  };
  const tableMois = (table, titre, t) => {
    const cap = el("caption", null, titre);
    const thead = el("thead"), tr = el("tr");
    tr.append(el("th", null, "Service"));
    for (let m = 0; m < 12; m++) { const th = el("th", m === moisActif ? "mois-actif" : null, fmtMoisCourt.format(new Date(an, m, 1)).replace(".", "")); th.scope = "col"; tr.append(th); }
    const thT = el("th", "total", "Année"); thT.scope = "col"; tr.append(thT); thead.append(tr);
    const tbody = el("tbody");
    const totaux = Array(13).fill(0);
    for (const c of cats) {
      const r = el("tr"), th = el("th"); th.scope = "row";
      const pt = el("span", "pt"); pt.style.background = CATEGORIES[c].c; th.append(pt, CATEGORIES[c].libelle); r.append(th);
      let tot = 0;
      t[c].forEach((n, m) => { tot += n; totaux[m] += n; r.append(el("td", (n ? "" : "zero") + (m === moisActif ? " mois-actif" : ""), n)); });
      totaux[12] += tot; r.append(el("td", "total" + (tot ? "" : " zero"), tot));
      tbody.append(r);
    }
    const rt = el("tr", "total"), tht = el("th", null, "Total"); tht.scope = "row"; rt.append(tht);
    totaux.forEach((n, i) => rt.append(el("td", "total" + (i === moisActif ? " mois-actif" : ""), n)));
    tbody.append(rt);
    table.replaceChildren(cap, thead, tbody);
  };
  tableMois($("indic-prevues"), "Prévisionnel : plages prévues par service", compte(prevues));
  tableMois($("indic-nombre"), "Effectif : publications publiées par service", compte(publiees));
  tableMois($("indic-importantes"), "Prévisionnel : publications importantes prévues par service", compte(prevues.filter(p => p.importante)));

  const totalImp = [...dernier.values()].reduce((s, m) => s + (m.impressions || 0), 0);
  const auj = cle(new Date());
  const sauf = c => c !== "Republication";
  const cartes = [
    [fmtNb.format(prevues.length), "plages prévues", `dont ${fmtNb.format(prevues.filter(p => sauf(p.categorie)).length)} attribuées à un service`],
    [fmtNb.format(publiees.length), "publications publiées"],
    [fmtNb.format(publiees.filter(p => p.prevue).length), "publiées sur une plage prévue",
      `dont ${fmtNb.format(publiees.filter(p => p.prevue && p.jour !== p.publie_le && p.publie_le).length)} à une autre date, ${fmtNb.format(publiees.filter(p => p.prevue && p.categorie_prevue && p.categorie_prevue !== p.categorie).length)} par un autre service`],
    [fmtNb.format(publiees.filter(p => !p.prevue).length), "publications hors prévision"],
    [fmtNb.format(prevues.filter(p => p.jour < auj && p.statut !== "publie" && sauf(p.categorie)).length), "plages de service passées non utilisées", "hors republications"],
    [fmtNb.format(totalImp), "impressions (derniers relevés)"]
  ];
  $("indic-cartes").replaceChildren(...cartes.map(([v, l, x]) => { const d = el("div", "indic-carte"); d.append(el("b", null, v), el("span", null, l)); if (x) d.append(el("small", null, x)); return d; }));

  const perf = $("indic-perf");
  const cap = el("caption", null, "Performances par service sur l'année");
  const thead = el("thead"), tr = el("tr");
  for (const [i, h] of ["Service", "Publiées", "Mesurées", "Impressions", "Clics", "Taux de clics moyen", "Réactions", "Commentaires", "Partages", "Taux d'engagement moyen"].entries()) {
    const th = el("th", null, h); th.scope = "col"; if (!i) th.style.textAlign = "left"; tr.append(th);
  }
  thead.append(tr);
  const tbody = el("tbody");
  for (const c of cats) {
    const ps = publiees.filter(p => p.categorie === c), ms = ps.map(p => dernier.get(p.id)).filter(Boolean);
    const somme = k => ms.reduce((s, m) => s + (m[k] || 0), 0);
    const r = el("tr"), th = el("th"); th.scope = "row";
    const pt = el("span", "pt"); pt.style.background = CATEGORIES[c].c; th.append(pt, CATEGORIES[c].libelle); r.append(th);
    const tc = moyenne(ms, "taux_clics"), te = moyenne(ms, "taux_engagement");
    for (const v of [ps.length, ms.length, somme("impressions"), somme("clics"),
      tc == null ? "–" : fmtTaux.format(tc) + " %", somme("reactions"), somme("commentaires"), somme("partages"),
      te == null ? "–" : fmtTaux.format(te) + " %"])
      r.append(el("td", v === 0 || v === "–" ? "zero" : null, typeof v === "number" ? fmtNb.format(v) : v));
    tbody.append(r);
  }
  perf.replaceChildren(cap, thead, tbody);
}

// ── Tableau de bord : chiffres clés et graphiques de performance de l'année ──
const fmtCompact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });
const fmtPct = v => v == null ? "–" : fmtTaux.format(v) + " %";
const C_PUBLIEES = "#3563C9", C_PREVUES = "#E08600";   // bleu et orange voisins de la charte, contrôlés pour le daltonisme

async function rendreBord() {
  const D = await donneesAnnee();
  if (!D || etat.pubOnglet !== "bord") return;
  const { an, prevues, publiees, dernier } = D;
  const mes = publiees.map(p => ({ p, m: dernier.get(p.id) })).filter(x => x.m);
  const somme = (liste, k) => liste.reduce((t, x) => t + (x.m[k] || 0), 0);
  const impr = somme(mes, "impressions");
  const auj = cle(new Date());
  const plagesService = prevues.filter(p => p.categorie !== "Republication");
  const passees = plagesService.filter(p => p.jour < auj), utilisees = passees.filter(p => p.statut === "publie").length;
  const hors = publiees.filter(p => !p.prevue).length;
  const cartes = [
    [fmtNb.format(publiees.length), "publications publiées", hors ? `dont ${fmtNb.format(hors)} hors prévision` : "toutes sur une plage prévue"],
    [fmtNb.format(impr), "impressions", `${fmtNb.format(mes.length)} publication${mes.length > 1 ? "s" : ""} mesurée${mes.length > 1 ? "s" : ""}`],
    [mes.length ? fmtNb.format(Math.round(impr / mes.length)) : "–", "impressions par publication", "en moyenne"],
    [fmtPct(moyenne(mes.map(x => x.m), "taux_engagement")), "taux d'engagement moyen"],
    [fmtPct(moyenne(mes.map(x => x.m), "taux_clics")), "taux de clics moyen"],
    [passees.length ? fmtTaux.format(Math.round(utilisees / passees.length * 100)) + " %" : "–", "des plages de service passées utilisées",
      `${fmtNb.format(utilisees)} sur ${fmtNb.format(passees.length)}, hors republications`]
  ];
  $("bord-cartes").replaceChildren(...cartes.map(([v, l, x]) => { const d = el("div", "indic-carte"); d.append(el("b", null, v), el("span", null, l)); if (x) d.append(el("small", null, x)); return d; }));

  const mois = [...Array(12).keys()].map(i => fmtMoisCourt.format(new Date(an, i, 1)).replace(".", ""));
  const parMois = liste => { const t = Array(12).fill(0); for (const x of liste) t[lireDate(x.jour || x.p.jour).getMonth()]++; return t; };
  const imprMois = Array(12).fill(0), nbMes = Array(12).fill(0);
  for (const x of mes) { const i = lireDate(x.p.jour).getMonth(); imprMois[i] += x.m.impressions || 0; nbMes[i]++; }
  barresVerticales($("gr-impressions"), {
    titre: `Impressions par mois, ${an}`, sousTitre: "Somme des derniers relevés des publications sorties dans le mois",
    categories: mois, series: [{ nom: "impressions", couleur: C_PUBLIEES, valeurs: imprMois }],
    format: v => fmtNb.format(v), formatAxe: v => fmtCompact.format(v),
    detail: i => [{ valeur: fmtNb.format(nbMes[i]), nom: "publication" + (nbMes[i] > 1 ? "s" : "") + " mesurée" + (nbMes[i] > 1 ? "s" : "") }],
    vide: "Aucun relevé de performance pour cette année."
  });
  barresVerticales($("gr-prevu-publie"), {
    titre: `Plages prévues et publications par mois, ${an}`, sousTitre: "Plages attribuées à un service (hors republications) et publications réellement publiées",
    categories: mois,
    series: [{ nom: "plages prévues", couleur: C_PREVUES, valeurs: parMois(plagesService) }, { nom: "publiées", couleur: C_PUBLIEES, valeurs: parMois(publiees) }],
    format: v => fmtNb.format(v), vide: "Aucune plage ni publication pour cette année."
  });

  const services = Object.keys(CATEGORIES).map(c => {
    const ms = mes.filter(x => x.p.categorie === c);
    return { c, n: publiees.filter(p => p.categorie === c).length, ms, impr: somme(ms, "impressions") };
  }).filter(x => x.n);
  const lignes = (valeur, fmt) => services.map(x => ({
    libelle: CATEGORIES[x.c].libelle, couleur: CATEGORIES[x.c].c, valeur: valeur(x),
    detail: [{ valeur: fmtNb.format(x.n), nom: "publiée" + (x.n > 1 ? "s" : "") }, { valeur: fmtNb.format(x.ms.length), nom: "mesurée" + (x.ms.length > 1 ? "s" : "") }]
  })).sort((a, b) => (b.valeur ?? -1) - (a.valeur ?? -1));
  barresHorizontales($("gr-service-impressions"), {
    titre: "Impressions moyennes par publication", sousTitre: "Par service qui a publié",
    lignes: lignes(x => x.ms.length ? Math.round(x.impr / x.ms.length) : null), format: v => fmtNb.format(v),
    vide: "Aucun relevé de performance pour cette année."
  });
  barresHorizontales($("gr-service-engagement"), {
    titre: "Taux d'engagement moyen", sousTitre: "Par service qui a publié",
    lignes: lignes(x => moyenne(x.ms.map(y => y.m), "taux_engagement")), format: fmtPct,
    vide: "Aucun relevé de performance pour cette année."
  });

  // Les publications les plus vues.
  const top = [...mes].sort((a, b) => (b.m.impressions || 0) - (a.m.impressions || 0)).slice(0, 5);
  const z = $("bord-top");
  const t = el("figure", "gr");
  const cap = el("figcaption", "gr-titre"); cap.append(el("b", null, `Les 5 publications les plus vues en ${an}`), el("span", null, "Classées par impressions (dernier relevé)"));
  t.append(cap);
  if (!top.length) t.append(el("p", "gr-vide", "Aucun relevé de performance pour cette année."));
  else {
    const table = el("table", "bord-top");
    const thead = el("thead"), tr = el("tr");
    for (const [h, c] of [["Date"], ["Service"], ["Publication"], ["Impressions", "nb"], ["Engagement", "nb"], [""]]) { const th = el("th", c || null, h); th.scope = "col"; tr.append(th); }
    thead.append(tr);
    const tbody = el("tbody");
    for (const { p, m } of top) {
      const r = el("tr");
      r.append(el("td", "date", fmtDateCourte.format(lireDate(p.jour))));
      const ts = el("td"); const pt = el("span", "pt"); pt.style.background = (CATEGORIES[p.categorie] || CATEGORIES.Republication).c;
      ts.append(pt, (CATEGORIES[p.categorie] || { libelle: p.categorie }).libelle); r.append(ts);
      const tx = (p.texte || "").replace(/\s+/g, " ");
      r.append(el("td", null, tx ? (tx.length > 110 ? tx.slice(0, 110) + "…" : tx) : p.plateforme));
      r.append(el("td", "nb", fmtNb.format(m.impressions || 0)), el("td", "nb", fmtPct(m.taux_engagement)));
      const tl = el("td", "nb");
      if (p.lien) { const a = el("a", null, "↗ Voir"); a.href = p.lien; a.target = "_blank"; a.rel = "noopener noreferrer"; tl.append(a); }
      r.append(tl);
      tbody.append(r);
    }
    table.append(thead, tbody);
    const w = el("div", "bord-top-wrap"); w.append(table);
    t.append(w);
  }
  z.replaceChildren(t);
}

// ── Comparaison des années (même filtre de plateforme) ──
// Couleurs des années : une seule teinte, de la plus claire (la plus ancienne) à la plus foncée.
function rampeAnnees(n) {
  const de = [167, 188, 233], a = [21, 65, 148];
  return [...Array(n).keys()].map(i => { const t = n === 1 ? 1 : i / (n - 1); return `rgb(${de.map((v, k) => Math.round(v + (a[k] - v) * t)).join(", ")})`; });
}
async function rendreComparaison() {
  const pf = etat.indic.plateforme, anChoisi = etat.indic.annee;
  const anFin = Math.max(new Date().getFullYear(), anChoisi), annees = [];
  for (let a = 2024; a <= anFin; a++) annees.push(a);
  let pubs = [], mesures = [];
  try {
    pubs = (await chargerPublications(`${annees[0] - 1}-12-01`, `${anFin + 1}-01-31`)).filter(p => !pf || p.plateforme === pf);
    mesures = await chargerMesures(pubs.filter(p => p.statut === "publie").map(p => p.id));
  } catch (e) {
    $("bord-comparaison").replaceChildren(el("p", "gr-vide", "La comparaison n'a pas pu être calculée : " + e.message)); return;
  }
  if (pf !== etat.indic.plateforme || etat.pubOnglet !== "annees") return;
  const dernier = new Map();
  for (const m of mesures) { const d = dernier.get(m.publication_id); if (!d || m.releve_le >= d.releve_le) dernier.set(m.publication_id, m); }
  const auj = cle(new Date()), anAuj = new Date().getFullYear();
  const stats = annees.map(an => {
    const dans = k => k && +k.slice(0, 4) === an;
    const publiees = pubs.filter(p => p.statut === "publie" && dans(p.publie_le || p.jour)).map(p => ({ ...p, jour: p.publie_le || p.jour }));
    const plages = pubs.filter(p => p.prevue && dans(p.jour) && (p.categorie_prevue || p.categorie) !== "Republication");
    const passees = plages.filter(p => p.jour < auj);
    const ms = publiees.map(p => dernier.get(p.id)).filter(Boolean);
    const impr = ms.reduce((t, m) => t + (m.impressions || 0), 0);
    const parMois = Array(12).fill(0), imprMois = Array(12).fill(0);
    for (const p of publiees) { const i = lireDate(p.jour).getMonth(); parMois[i]++; const m = dernier.get(p.id); if (m) imprMois[i] += m.impressions || 0; }
    return { an, publiees: publiees.length, plages: plages.length, utilisation: passees.length ? passees.filter(p => p.statut === "publie").length / passees.length * 100 : null,
      hors: publiees.filter(p => !p.prevue).length, mesurees: ms.length, impr, imprMoy: ms.length ? impr / ms.length : null,
      eng: moyenne(ms, "taux_engagement"), clics: moyenne(ms, "taux_clics"), parMois, imprMois };
  });

  // Tableau : chaque indicateur par année, avec l'évolution sur l'année précédente.
  const lignes = [
    ["Publications publiées", s => s.publiees, v => fmtNb.format(v), "pct"],
    ["dont hors prévision", s => s.hors, v => fmtNb.format(v), null],
    ["Plages prévues (hors republications)", s => s.plages, v => fmtNb.format(v), "pct"],
    ["Plages passées utilisées", s => s.utilisation, v => fmtTaux.format(Math.round(v)) + " %", "pts"],
    ["Impressions", s => s.impr, v => fmtNb.format(v), "pct"],
    ["Impressions par publication", s => s.imprMoy, v => fmtNb.format(Math.round(v)), "pct"],
    ["Taux d'engagement moyen", s => s.eng, v => fmtTaux.format(v) + " %", "pts"],
    ["Taux de clics moyen", s => s.clics, v => fmtTaux.format(v) + " %", "pts"]
  ];
  const fig = el("figure", "gr");
  const cap = el("figcaption", "gr-titre");
  cap.append(el("b", null, "Indicateurs par année"),
    el("span", null, `Évolution par rapport à l'année précédente.${annees.includes(anAuj) ? ` ${anAuj} : année en cours (au ${fmtDateCourte.format(new Date())}).` : ""}`));
  fig.append(cap);
  const table = el("table", "bord-comp");
  const thead = el("thead"), trh = el("tr"); trh.append(el("th", null, ""));
  for (const s of stats) { const th = el("th", null, s.an === anAuj ? `${s.an} (en cours)` : String(s.an)); th.scope = "col"; trh.append(th); }
  thead.append(trh);
  const tbody = el("tbody");
  for (const [nom, val, fmt, evol] of lignes) {
    const tr = el("tr"); const th = el("th", null, nom); th.scope = "row"; tr.append(th);
    stats.forEach((s, i) => {
      const v = val(s), td = el("td", null, v == null ? "–" : fmt(v));
      const prec = i ? val(stats[i - 1]) : null;
      if (evol && v != null && prec != null && (evol === "pts" || prec > 0)) {
        const d = evol === "pct" ? (v - prec) / prec * 100 : v - prec;
        const sens = Math.abs(d) < 0.05 ? "stable" : d > 0 ? "hausse" : "baisse";
        td.append(el("small", sens, (d > 0 ? "+" : d < 0 ? "−" : "") + fmtTaux.format(Math.abs(Math.round(d * 10) / 10)) + (evol === "pct" ? " %" : " pt")));
      }
      tr.append(td);
    });
    tbody.append(tr);
  }
  table.append(thead, tbody);
  const w = el("div", "bord-top-wrap"); w.append(table);
  fig.append(w);
  $("bord-comparaison").replaceChildren(fig);

  const couleurs = rampeAnnees(stats.length);
  const mois = [...Array(12).keys()].map(i => fmtMoisCourt.format(new Date(2026, i, 1)).replace(".", ""));
  barresVerticales($("gr-annees-publications"), {
    titre: "Publications publiées par mois, année par année", sousTitre: "Date réelle de publication",
    categories: mois, series: stats.map((s, i) => ({ nom: String(s.an), couleur: couleurs[i], valeurs: s.parMois })),
    format: v => fmtNb.format(v), vide: "Aucune publication."
  });
  barresVerticales($("gr-annees-impressions"), {
    titre: "Impressions par mois, année par année", sousTitre: "Somme des derniers relevés des publications sorties dans le mois",
    categories: mois, series: stats.map((s, i) => ({ nom: String(s.an), couleur: couleurs[i], valeurs: s.imprMois })),
    format: v => fmtNb.format(v), formatAxe: v => fmtCompact.format(v), vide: "Aucun relevé de performance."
  });
}

// ── Fiche d'un jour : par plateforme, la plage prévue (prévisionnel) et la publication (effectif) ──
const optionsServices = (sel, vide) => {
  if (vide) { const o = el("option", null, vide); o.value = ""; sel.append(o); }
  for (const [c, def] of Object.entries(CATEGORIES)) { const o = el("option", null, def.libelle); o.value = c; sel.append(o); }
};
async function ouvrirPlagesJour(jour, k) {
  const effectif = etat.pubMode === "effectif";
  $("volet-ref").textContent = "Publications sur les réseaux sociaux";
  const corps = $("volet-corps");
  corps.replaceChildren();
  const h = el("h3", "jour-titre", fmtJourLong.format(jour)); h.id = "volet-titre";
  corps.append(h, el("p", "aide", effectif
    ? "Calendrier effectif : les publications sorties ce jour-là. Pour chaque plateforme, la plage prévue à laquelle la publication se rattache et la publication elle-même. Chaque choix est enregistré aussitôt."
    : "Calendrier prévisionnel : la plage attribuée ce jour-là. Pour chaque plateforme, le service prévu et, une fois publiée, la publication réelle (date, service, lien). Chaque choix est enregistré aussitôt."));
  const liste = el("div", "plages");
  corps.append(liste);
  if (!$("volet").open) $("volet").showModal();
  // La ligne de chaque plateforme : en effectif, la publication sortie ce jour (sinon la ligne du jour) ; en prévisionnel, la ligne du jour.
  const ligneDe = pf => (effectif && etat.publications.find(p => p.plateforme === pf && p.statut === "publie" && (p.publie_le || p.jour) === k))
    || etat.publications.find(p => p.plateforme === pf && p.jour === k) || null;
  const lignes = Object.keys(PLATEFORMES).map(ligneDe);
  let mesures = [];
  try { mesures = await chargerMesures(lignes.filter(Boolean).map(p => p.id)); } catch (e) { /* les relevés restent vides */ }

  for (const [n, plateforme] of Object.keys(PLATEFORMES).entries()) {
    const actuelle = lignes[n];
    const bloc = el("div", "plage");
    const nom = el("span", "plage-nom"); nom.append(pastillePlateforme(plateforme));
    bloc.append(nom);

    // Prévisionnel
    const sPrev = el("div", "plage-section");
    sPrev.append(el("h4", null, actuelle && actuelle.prevue && actuelle.jour !== k
      ? "Plage prévue le " + fmtJourLong.format(lireDate(actuelle.jour)) : "Plage prévue"));
    const labS = el("label", "plage-ligne"); labS.append(el("span", null, "Service prévu"));
    const selPrev = el("select"); optionsServices(selPrev, "Pas de plage prévue");
    selPrev.value = actuelle && actuelle.prevue ? (actuelle.categorie_prevue || actuelle.categorie) : "";
    labS.append(selPrev);
    const labI = el("label", "plage-imp");
    const imp = el("input"); imp.type = "checkbox"; imp.checked = !!(actuelle && actuelle.importante);
    labI.append(imp, el("span", null, "Publication importante"));
    sPrev.append(labS, labI);

    // Effectif
    const sPub = el("div", "plage-section");
    sPub.append(el("h4", null, "Publication"));
    const labSt = el("label", "plage-ligne"); labSt.append(el("span", null, "Statut"));
    const statut = el("select");
    for (const [v, t] of [["non_publie", "Non publiée"], ["publie", "Publiée"]]) { const o = el("option", null, t); o.value = v; statut.append(o); }
    statut.value = (actuelle && actuelle.statut) || (effectif ? "publie" : "non_publie");
    labSt.append(statut);
    const labD = el("label", "plage-ligne"); labD.append(el("span", null, "Publiée le"));
    const date = el("input"); date.type = "date"; date.value = (actuelle && actuelle.publie_le) || (effectif ? k : (actuelle ? actuelle.jour : k));
    labD.append(date);
    const labC = el("label", "plage-ligne"); labC.append(el("span", null, "Service qui a publié"));
    const selPub = el("select"); optionsServices(selPub);
    selPub.value = actuelle && actuelle.statut === "publie" ? actuelle.categorie : (selPrev.value || "GIP FCIP");
    labC.append(selPub);
    const labL = el("label", "plage-ligne"); labL.append(el("span", null, "Lien vers la publication"));
    const lien = el("input"); lien.type = "url"; lien.placeholder = "https://www.linkedin.com/feed/update/…"; lien.value = (actuelle && actuelle.lien) || "";
    labL.append(lien);
    sPub.append(labSt, labD, labC, labL);

    const etatEnr = el("span", "plage-etat");
    etatEnr.setAttribute("aria-live", "polite");
    const majChamps = () => {
      imp.disabled = !selPrev.value; if (!selPrev.value) imp.checked = false;
      const pub = statut.value === "publie";
      date.disabled = !pub; selPub.disabled = !pub;
      labD.hidden = !pub; labC.hidden = !pub;
    };
    majChamps();
    const tous = [selPrev, imp, statut, date, selPub, lien];
    const enregistrer = async () => {
      const v = { prevue: !!selPrev.value, categorie_prevue: selPrev.value || null, importante: imp.checked,
        statut: statut.value, publie_le: date.value, categorie: selPub.value, lien: lien.value };
      if (!v.prevue && v.statut !== "publie" && actuelle && mesures.some(m => m.publication_id === actuelle.id) &&
          !confirm("Sans plage prévue ni publication, cette ligne est supprimée avec ses relevés de performance. Continuer ?")) {
        selPrev.value = actuelle.prevue ? (actuelle.categorie_prevue || actuelle.categorie) : ""; statut.value = actuelle.statut; majChamps(); return;
      }
      for (const c of tous) c.disabled = true;
      etatEnr.textContent = "Enregistrement…"; etatEnr.className = "plage-etat";
      try {
        await enregistrerPlage(actuelle ? actuelle.id : null, k, plateforme, v);
        etatEnr.textContent = "Enregistré"; etatEnr.className = "plage-etat ok";
        await rendrePublications();
        ouvrirPlagesJour(jour, k);   // la fiche se met à jour (performances disponibles une fois la ligne créée)
        return;
      } catch (e) {
        etatEnr.textContent = e.message; etatEnr.className = "plage-etat ko";
      }
      for (const c of tous) c.disabled = false;
      majChamps();
    };
    selPrev.addEventListener("change", () => { majChamps(); enregistrer(); });
    statut.addEventListener("change", () => {
      if (statut.value === "publie") {
        if (!date.value) date.value = k;
        if (!selPub.value || !(actuelle && actuelle.statut === "publie")) selPub.value = selPrev.value || selPub.value || "GIP FCIP";
      }
      majChamps(); enregistrer();
    });
    for (const c of [imp, date, selPub, lien]) c.addEventListener("change", enregistrer);
    bloc.append(sPrev, sPub, etatEnr);
    if (actuelle && actuelle.texte) {
      const info = el("div", "plage-publiee");
      info.append(el("p", null, actuelle.texte.length > 320 ? actuelle.texte.slice(0, 320) + "…" : actuelle.texte));
      bloc.append(info);
    }
    if (actuelle && actuelle.statut === "publie") bloc.append(blocPerformances(actuelle, mesures.filter(m => m.publication_id === actuelle.id), () => ouvrirPlagesJour(jour, k)));
    liste.append(bloc);
  }
}

function blocPerformances(pub, mesures, rafraichir) {
  const z = el("div", "perf");
  z.append(el("h4", null, "Résultats de la publication"));
  if (mesures.length) {
    const ul = el("ul", "perf-liste");
    for (const m of [...mesures].sort((a, b) => b.releve_le.localeCompare(a.releve_le))) {
      const li = el("li"), txt = el("div");
      const b = el("b", null, "Relevé du " + fmtDateCourte.format(lireDate(m.releve_le)) + (m.source === "export_linkedin" ? " (export LinkedIn)" : ""));
      const vals = MESURES.filter(([k]) => m[k] != null).map(([k, l, t]) => `${l.replace(" (%)", "")} : ${t === "taux" ? fmtTaux.format(m[k]) + " %" : fmtNb.format(m[k])}`);
      txt.append(b, el("br"), document.createTextNode(vals.join(" · ") || "Aucune valeur"));
      if (m.note) txt.append(el("br"), el("em", null, m.note));
      const sup = el("button", "perf-supp", "Supprimer"); sup.type = "button";
      sup.addEventListener("click", async () => {
        if (!confirm("Supprimer ce relevé ?")) return;
        try { await supprimerMesure(m.id); await rafraichirIndicateurs(); rafraichir(); } catch (e) { alert(e.message); }
      });
      li.append(txt, sup); ul.append(li);
    }
    z.append(ul);
  } else z.append(el("p", "aide", "Aucun relevé pour l'instant."));

  const form = el("form", "perf-form");
  const labD = el("label"); labD.append(el("span", null, "Date du relevé"));
  const date = el("input"); date.type = "date"; date.value = cle(new Date()); date.max = cle(new Date()); date.required = true; labD.append(date);
  form.append(labD);
  const entrees = {};
  for (const [k, l, t] of MESURES) {
    const lab = el("label"); lab.append(el("span", null, l));
    const i = el("input"); i.type = "number"; i.min = 0; i.step = t === "taux" ? "0.01" : "1"; if (t === "taux") i.max = 100;
    i.inputMode = t === "taux" ? "decimal" : "numeric";
    entrees[k] = i; lab.append(i); form.append(lab);
  }
  const labN = el("label", "large"); labN.append(el("span", null, "Remarque (facultatif)"));
  const note = el("textarea"); note.maxLength = 500; labN.append(note); form.append(labN);
  const msg = el("span", "plage-etat large");
  const btn = el("button", "bouton petit", "Ajouter ce relevé"); btn.type = "submit";
  const ligneBtn = el("div", "large"); ligneBtn.append(btn, document.createTextNode(" "), msg);
  form.append(ligneBtn);
  // Taux de clics calculé si impressions et clics sont saisis sans taux.
  const calcul = () => {
    const im = parseFloat(entrees.impressions.value), cl = parseFloat(entrees.clics.value);
    entrees.taux_clics.placeholder = im > 0 && cl >= 0 ? fmtTaux.format(cl / im * 100) + " (calculé)" : "";
  };
  entrees.impressions.addEventListener("input", calcul); entrees.clics.addEventListener("input", calcul);
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const m = { releve_le: date.value };
    for (const [k, , t] of MESURES) {
      const v = entrees[k].value.trim();
      if (v !== "") m[k] = t === "taux" ? Math.round(parseFloat(v.replace(",", ".")) * 100) / 100 : parseInt(v, 10);
    }
    if (m.taux_clics == null && m.impressions > 0 && m.clics != null) m.taux_clics = Math.round(m.clics / m.impressions * 10000) / 100;
    if (note.value.trim()) m.note = note.value.trim();
    if (Object.keys(m).length < 2) { msg.textContent = "Saisissez au moins une valeur."; msg.className = "plage-etat ko large"; return; }
    btn.disabled = true; msg.textContent = "Enregistrement…"; msg.className = "plage-etat large";
    try { await ajouterMesure(pub.id, m); await rafraichirIndicateurs(); rafraichir(); }
    catch (e) { msg.textContent = e.message; msg.className = "plage-etat ko large"; btn.disabled = false; }
  });
  z.append(form);
  return z;
}

// ── Import de l'export LinkedIn (onglet « Tous les posts ») ──
const fmtJourCourt = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
const CONFIANCE = { certaine: "Certaine", forte: "Forte", moyenne: "Moyenne", faible: "Faible" };
const jc = k => fmtJourCourt.format(lireDate(k));

async function ouvrirImport(fichier) {
  const dlg = $("dialogue-import"), corps = $("import-corps");
  const fermer = el("button", "rond import-fermer", "×"); fermer.type = "button"; fermer.setAttribute("aria-label", "Fermer");
  fermer.addEventListener("click", () => dlg.close());
  const h = el("h2", null, "Import de l'export LinkedIn"); h.id = "import-titre";
  corps.replaceChildren(fermer, h, el("p", "aide", "Lecture de « " + fichier.name + " »…"));
  if (!dlg.open) dlg.showModal();
  let lu, plages;
  try {
    lu = await lireExportLinkedIn(fichier);
    if (!lu.posts.length) throw new Error("Aucun post n'a été trouvé dans le fichier.");
    const jours = lu.posts.map(p => p.jour).sort();
    plages = (await chargerPublications(ajouterJours(jours[0], -40), ajouterJours(jours[jours.length - 1], 40))).filter(p => p.plateforme === "LinkedIn");
  } catch (e) {
    const a = el("div", "alerte erreur", e.message); a.setAttribute("role", "alert");
    corps.replaceChildren(fermer, h, a);
    return;
  }
  const lignes = rapprocher(lu.posts, plages).map(r => ({
    ...r,
    choix: r.plage ? r.plage.id : "creer",
    categorie: r.plage ? r.plage.categorie : r.post.devine.categorie,   // le calendrier fait foi ; le service deviné n'est qu'une suggestion
    etat: null
  }));
  rendreImport(corps, fermer, h, lu, plages, lignes);
}

function rendreImport(corps, fermer, h, lu, plages, lignes) {
  const parId = new Map(plages.map(p => [p.id, p]));
  const parJourLi = new Map(plages.map(p => [p.jour, p]));
  const lienDe = new Map(plages.filter(p => cleLien(p.lien)).map(p => [p.id, p.lien]));   // plages déjà liées à un post LinkedIn
  const nb = f => lignes.filter(f).length;
  const resume = el("p", "import-resume");
  resume.textContent = `${lu.posts.length} post${lu.posts.length > 1 ? "s" : ""} lu${lu.posts.length > 1 ? "s" : ""} dans l'onglet « ${lu.feuille} » : ` +
    `${nb(l => l.confiance === "certaine")} déjà liés au calendrier, ${nb(l => l.plage && l.confiance !== "certaine")} rapprochés d'une plage par la date (± ${FENETRE} jours), ` +
    `${nb(l => !l.plage)} sans plage (enregistrés comme publications hors prévision).` +
    (lu.ignores.length ? ` ${lu.ignores.length} ligne${lu.ignores.length > 1 ? "s" : ""} ignorée${lu.ignores.length > 1 ? "s" : ""} (${lu.ignores.map(i => "ligne " + i.ligne + " : " + i.raison).join(" ; ")}).` : "");
  const note = el("p", "aide", "La date de publication est celle du post LinkedIn (heure de Paris), lue dans son lien ; « Publiée par » ne sert qu'à deviner le service, que vous pouvez corriger. Les résultats sont enregistrés comme un relevé à la date ci-dessous ; un nouvel import à la même date remplace ce relevé.");
  const barre = el("div", "import-barre");
  const labD = el("label", "import-date"); labD.append(el("span", null, "Date du relevé"));
  const date = el("input"); date.type = "date"; date.value = lu.dateReleve; date.max = cle(new Date()); labD.append(date);
  const labF = el("label", "import-filtre");
  const filtre = el("input"); filtre.type = "checkbox";
  labF.append(filtre, el("span", null, "Seulement les lignes à vérifier"));
  barre.append(labD, labF);

  const table = el("table", "import-table");
  const thead = el("thead"), trh = el("tr");
  for (const t of ["Publication", "Texte", "Résultats", "Plage du calendrier", "Service", "Rapprochement"]) trh.append(el("th", null, t));
  thead.append(trh);
  const tbody = el("tbody");
  table.append(thead, tbody);
  const wrap = el("div", "import-wrap"); wrap.append(table);

  const aVerifier = l => l.choix !== "ignorer" && (["moyenne", "faible"].includes(l.confiance) || l.choix === "creer" ||
    (l.plage && l.choix !== l.plage.id) || (l.post.devine.sur && l.post.devine.categorie !== l.categorie));
  const doublons = () => {
    const vus = new Map(), d = new Set();
    for (const l of lignes) if (l.choix !== "ignorer" && l.choix !== "creer") { if (vus.has(l.choix)) { d.add(l.choix); } vus.set(l.choix, l); }
    return d;
  };

  const ligneTr = (l) => {
    const p = l.post, tr = el("tr");
    if (l.etat === "ok") tr.className = "ok"; else if (l.etat) tr.className = "ko";
    const c1 = el("td", "import-pub");
    c1.append(el("b", null, jc(p.jour)), el("span", null, (p.heure ? p.heure : "") + (p.creation && p.creation !== p.jour ? " · rédigé le " + fmtCourt.format(lireDate(p.creation)) : "")));
    if (p.publiePar) c1.append(el("span", "import-par", "par " + p.publiePar));
    const c2 = el("td", "import-texte");
    const t = p.texte.replace(/\s+/g, " ");
    c2.append(el("span", null, t.length > 140 ? t.slice(0, 140) + "…" : t || "(sans texte)"));
    const a = el("a", "import-lien", "↗ Voir le post"); a.href = p.lien; a.target = "_blank"; a.rel = "noopener noreferrer";
    c2.append(a);
    const c3 = el("td", "import-res");
    const m = p.mesures;
    c3.textContent = [m.impressions != null && fmtNb.format(m.impressions) + " impr.", m.clics != null && fmtNb.format(m.clics) + " clics", m.reactions != null && fmtNb.format(m.reactions) + " j'aime"].filter(Boolean).join(" · ");
    const c4 = el("td", "import-plage");
    const sel = el("select"); sel.setAttribute("aria-label", "Plage pour le post du " + jc(p.jour));
    const cands = plages.filter(x => Math.abs(ecartJours(x.jour, p.jour)) <= 7 && (!lienDe.has(x.id) || x.id === (l.confiance === "certaine" && l.plage.id)))
      .sort((x, y) => x.jour.localeCompare(y.jour));
    if (l.confiance === "certaine" && !cands.includes(l.plage)) cands.unshift(l.plage);
    for (const x of cands) {
      const o = el("option", null, `Plage du ${jc(x.jour)} · ${(CATEGORIES[x.categorie] || {}).libelle || x.categorie}`); o.value = x.id; sel.append(o);
    }
    const occupe = parJourLi.get(p.jour);
    const oc = el("option", null, occupe ? `Hors prévision le ${jc(p.jour)} (jour déjà pris)` : `Hors prévision, le ${jc(p.jour)}`); oc.value = "creer"; oc.disabled = !!occupe; sel.append(oc);
    const oi = el("option", null, "Ne pas importer"); oi.value = "ignorer"; sel.append(oi);
    if (l.choix === "creer" && occupe) l.choix = "ignorer";
    sel.value = l.choix;
    c4.append(sel);
    const plage = parId.get(l.choix);
    if (plage && plage.jour !== p.jour) c4.append(el("span", "import-motif", `La plage garde sa date prévue ; la publication est enregistrée au ${jc(p.jour)}.`));
    sel.addEventListener("change", () => {
      l.choix = sel.value;
      const x = parId.get(l.choix);
      l.categorie = x ? x.categorie : l.post.devine.categorie;
      dessiner();
    });
    const c5 = el("td");
    const sc = el("select"); sc.setAttribute("aria-label", "Service");
    for (const [k, def] of Object.entries(CATEGORIES)) { const o = el("option", null, def.libelle); o.value = k; sc.append(o); }
    sc.value = l.categorie; sc.disabled = l.choix === "ignorer";
    sc.addEventListener("change", () => { l.categorie = sc.value; });
    c5.append(sc);
    if (p.devine.categorie !== l.categorie) c5.append(el("span", "import-indice", "Texte : " + ((CATEGORIES[p.devine.categorie] || {}).libelle || p.devine.categorie) + (p.devine.sur ? "" : " ?")));
    const c6 = el("td", "import-conf");
    if (l.choix === "ignorer") c6.append(el("span", "conf conf-ignore", "Ignoré"));
    else if (l.choix === "creer") c6.append(el("span", "conf conf-nouveau", "Hors prévision"));
    else if (l.plage && l.choix === l.plage.id) { c6.append(el("span", "conf conf-" + l.confiance, CONFIANCE[l.confiance])); c6.append(el("span", "import-motif", l.motif)); }
    else c6.append(el("span", "conf conf-manuel", "Choix manuel"));
    if (l.etat && l.etat !== "ok") c6.append(el("span", "import-erreur", l.etat));
    if (l.etat === "ok") c6.append(el("span", "import-ok", "✓ Enregistré"));
    if (doublons().has(l.choix)) c6.append(el("span", "import-erreur", "Plage choisie pour deux posts"));
    tr.append(c1, c2, c3, c4, c5, c6);
    return tr;
  };

  const pied = el("div", "import-pied");
  const msg = el("span", "plage-etat"); msg.setAttribute("aria-live", "polite");
  const annuler = el("button", "bouton secondaire petit", "Fermer"); annuler.type = "button";
  annuler.addEventListener("click", () => $("dialogue-import").close());
  const valider = el("button", "bouton petit"); valider.type = "button";
  pied.append(msg, annuler, valider);

  function dessiner() {
    tbody.replaceChildren(...lignes.filter(l => !filtre.checked || aVerifier(l) || (l.etat && l.etat !== "ok")).map(ligneTr));
    const n = lignes.filter(l => l.choix !== "ignorer" && l.etat !== "ok").length;
    valider.textContent = `Enregistrer ${n} publication${n > 1 ? "s" : ""}`;
    valider.disabled = n === 0;
  }
  filtre.addEventListener("change", dessiner);
  valider.addEventListener("click", async () => {
    if (!date.value) { msg.textContent = "Indiquez la date du relevé."; msg.className = "plage-etat ko"; return; }
    if (doublons().size) { msg.textContent = "Une même plage est choisie pour plusieurs posts : corrigez les lignes signalées."; msg.className = "plage-etat ko"; dessiner(); return; }
    const aFaire = lignes.filter(l => l.choix !== "ignorer" && l.etat !== "ok");
    valider.disabled = true; annuler.disabled = true; date.disabled = true;
    let ok = 0, ko = 0;
    for (const [i, l] of aFaire.entries()) {
      msg.textContent = `Enregistrement ${i + 1} / ${aFaire.length}…`; msg.className = "plage-etat";
      try {
        const id = await importerPublicationLinkedIn({
          plageId: l.choix === "creer" ? null : l.choix, categorie: l.categorie, lien: l.post.lien,
          publie_le: l.post.jour, texte: l.post.texte, mesures: l.post.mesures
        }, date.value);
        l.etat = "ok"; ok++;
        if (l.choix === "creer") { const np = { id, jour: l.post.jour, plateforme: "LinkedIn", categorie: l.categorie, lien: l.post.lien, prevue: false }; parId.set(id, np); parJourLi.set(np.jour, np); l.choix = id; }
      } catch (e) { l.etat = e.message; ko++; }
    }
    msg.textContent = `${ok} publication${ok > 1 ? "s" : ""} enregistrée${ok > 1 ? "s" : ""}` + (ko ? `, ${ko} en erreur (voir les lignes signalées).` : ".");
    msg.className = "plage-etat " + (ko ? "ko" : "ok");
    annuler.disabled = false; date.disabled = false;
    if (ko) filtre.checked = true;
    dessiner();
    rendrePublications();
  });
  corps.replaceChildren(fermer, h, resume, note, barre, wrap, pied);
  dessiner();
}

demarrer();
