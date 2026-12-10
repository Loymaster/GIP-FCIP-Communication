// Tableau de bord administrateur : demandes de production de communication
// (calendrier mensuel ou annuel, tableau triable et filtrable, fiche avec
// avis, arbitrage et suivi de production) et calendrier des publications sur
// les réseaux sociaux. Les textes saisis par les demandeurs sont insérés par
// textContent uniquement (jamais en HTML).

import {
  adminCourant, deconnecter, chargerDemandes, DEMO, roleDemo, choisirRoleDemo,
  donnerAvis, arbitrer, changerStatut, chargerSuivi, chargerPublications, enregistrerPublication,
  chargerMesures, ajouterMesure, supprimerMesure, importerPublicationLinkedIn,
  changerMotDePasse
} from "./session.js?v=20261210a";
import { lireExportLinkedIn, rapprocher, ajouterJours, ecartJours, cleLien, FENETRE } from "./import-linkedin.js?v=20261210b";
import {
  CATEGORIES, PLATEFORMES, JOURS_PUBLICATION, puceePublication as etiquettePublication, rendreLegende as rendreLegendePublications,
  pastillePlateforme, rendreSemestre, debutSemestre, titreSemestre
} from "./publications-commun.js?v=20261210a";

export const STATUTS = {
  avis_en_attente: { libelle: "Avis en attente",   c: "#F39200", f: "#FDF0DC", t: "#8A4F00" },
  refusee:         { libelle: "Demande refusée",   c: "#C0392B", f: "#FDE8E8", t: "#A12828" },
  en_etude:        { libelle: "Demande en étude",  c: "#154194", f: "#E6ECF8", t: "#154194" },
  conception:      { libelle: "Conception",        c: "#3D6BC4", f: "#E9EFFA", t: "#2B55A6" },
  revision:        { libelle: "Révision",          c: "#1F6E85", f: "#E3F4FA", t: "#1F6E85" },
  diffusion:       { libelle: "Diffusion",         c: "#2E7D4F", f: "#E3F3E8", t: "#2E7D4F" },
  archivee:        { libelle: "Archivé",           c: "#8A8F9C", f: "#EEEFF3", t: "#5A5E67" }
};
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
  indic: { annee: new Date().getFullYear(), plateforme: "" },
  mois: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),
  echelle: "mois",
  service: "",
  statuts: new Set(Object.keys(STATUTS)),
  vue: "calendrier",
  t: { recherche: "", support: "", urgence: "", avis: "", du: "", au: "", tri: "echeance", sens: 1 },
  ficheOuverte: null
};
const T_DEFAUT = JSON.stringify(etat.t);

// ── Mémoire des filtres (le temps de la session) ──
function restaurerFiltres() {
  try {
    const f = JSON.parse(sessionStorage.getItem(CLE_FILTRES) || "null");
    if (!f) return;
    if (typeof f.service === "string") etat.service = f.service;
    if (Array.isArray(f.statuts)) etat.statuts = new Set(f.statuts.filter(s => STATUTS[s]));
    if (typeof f.mois === "string" && /^\d{4}-\d{2}$/.test(f.mois)) etat.mois = lireDate(f.mois + "-01");
    if (["calendrier", "tableau", "publications"].includes(f.vue)) etat.vue = f.vue;
    if (["mois", "annee"].includes(f.echelle)) etat.echelle = f.echelle;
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
      vue: etat.vue, echelle: etat.echelle, t: etat.t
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
  if (!admin) { location.replace("index.html"); return; }
  etat.admin = admin;

  if (DEMO) installerBandeauDemo();
  afficherCompte();
  $("compte").hidden = false;
  $("deconnexion").addEventListener("click", async () => { await deconnecter(); location.replace("../index.html"); });
  brancherMotDePasse();

  restaurerFiltres();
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
  nom.append(el("small", null, etat.admin.role === "responsable" ? "Responsable de la communication" : (etat.admin.fonction || "Chargé de communication")));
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
  for (const [v, l] of [["charge", "Chargé de communication"], ["responsable", "Responsable"]]) {
    const o = el("option", null, l); o.value = v; sel.append(o);
  }
  sel.value = roleDemo();
  // Changement de rôle sans recharger la page : les actions déjà faites sont conservées.
  sel.addEventListener("change", async () => {
    choisirRoleDemo(sel.value);
    etat.admin = await adminCourant();
    afficherCompte();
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
  for (const v of ["calendrier", "tableau", "publications"])
    $("onglet-" + v).addEventListener("click", () => { etat.vue = v; rendre(); });

  $("t-service").addEventListener("change", e => { etat.service = e.target.value; rendre(); });
  $("t-recherche").addEventListener("input", e => { etat.t.recherche = e.target.value; rendre(); });
  for (const k of ["support", "urgence", "avis", "du", "au"])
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
  $("indic-plateforme").addEventListener("change", e => { etat.indic.plateforme = e.target.value; rendreIndicateurs(); });
  $("pub-importer").addEventListener("click", () => { const f = $("pub-fichier"); f.value = ""; f.click(); });
  $("pub-fichier").addEventListener("change", e => { const f = e.target.files[0]; if (f) ouvrirImport(f); });

  $("volet-fermer").addEventListener("click", fermerVolet);
  $("volet").addEventListener("click", e => { if (e.target === $("volet")) fermerVolet(); });
  $("volet").addEventListener("close", () => {
    etat.ficheOuverte = null;
    if (/^#COM-/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  });
  document.addEventListener("keydown", e => {
    if ($("volet").open || etat.vue === "tableau" || e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") changerPeriode(-1);
    if (e.key === "ArrowRight") changerPeriode(1);
  });
}

function fermerVolet() { $("volet").close(); }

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
  for (const v of ["calendrier", "tableau", "publications"]) {
    $("onglet-" + v).setAttribute("aria-selected", String(etat.vue === v));
    $("vue-" + v).hidden = etat.vue !== v;
  }
  $("filtre-service").value = etat.service;
  const nb = etat.demandes.filter(aTraiter).length;
  const badge = $("badge-a-traiter");
  badge.textContent = nb ? `${nb} à traiter` : "";
  badge.hidden = !nb;
  badge.title = nb ? `${nb} demande${nb > 1 ? "s" : ""} attend${nb > 1 ? "ent" : ""} votre avis` : "";

  if (etat.vue === "tableau") { $("bloc-sans-echeance").hidden = true; rendreTableau(); return; }
  if (etat.vue === "publications") { $("bloc-sans-echeance").hidden = true; rendrePublications(); return; }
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

function ouvrirFiche(d) {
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

  const suivi = el("div", "bloc");
  suivi.append(el("h4", null, "Suivi"), el("p", "aide", "Chargement de l'historique…"));
  corps.append(suivi);
  chargerSuivi(d.id).then(s => remplirSuivi(suivi, s)).catch(e => {
    suivi.replaceChildren(el("h4", null, "Suivi"), el("p", "aide", "Historique indisponible : " + e.message));
  });

  const v = $("volet");
  if (!v.open) v.showModal();
  corps.scrollTop = 0;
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
  { id: "depose_le", libelle: "Dépôt", val: d => d.depose_le || "" },
  { id: "avis", libelle: "Avis", val: d => ORDRE_AVIS[d.avis_resp] * 3 + ORDRE_AVIS[d.avis_charge] }
];

function filtresTableau(d, ignorerStatut) {
  const t = etat.t;
  if (!ignorerStatut && !etat.statuts.has(d.statut)) return false;
  if (etat.service && d.service !== etat.service) return false;
  if (t.support && !(d.supports || []).includes(t.support)) return false;
  if (t.urgence && d.urgence !== t.urgence) return false;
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
  for (const k of ["support", "urgence", "avis", "du", "au"]) $("t-" + k).value = t[k];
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
  const demande = cle(etat.mois) + etat.pubEchelle;
  try {
    etat.publications = await chargerPublications(cle(debut), cle(fin));
    $("pub-erreur").hidden = true;
  } catch (e) {
    $("pub-erreur").textContent = "Les publications n'ont pas pu être lues : " + e.message;
    $("pub-erreur").hidden = false;
    etat.publications = [];
  }
  if (demande !== cle(etat.mois) + etat.pubEchelle || etat.vue !== "publications") return;  // l'affichage a changé entre-temps
  const parJour = grouperParJour(etat.publications);

  $("pub-grille").hidden = semestre; $("pub-agenda").hidden = semestre; $("pub-semestre").hidden = !semestre;
  if (semestre) {
    $("pub-vide").hidden = true;
    rendreSemestre($("pub-semestre"), d0, parJour, { surClic: ouvrirPlagesJour });
  } else {
    // Lundi, mercredi, vendredi, plus tout autre jour du mois qui porte une publication.
    const js = new Set(JOURS_PUBLICATION);
    for (const k of parJour.keys()) if (k.slice(0, 7) === cle(etat.mois).slice(0, 7)) js.add(lireDate(k).getDay());
    const joursAffiches = [1, 2, 3, 4, 5, 6, 0].filter(j => js.has(j));
    $("pub-grille").style.gridTemplateColumns = joursAffiches.length === 3 ? "" : `repeat(${joursAffiches.length}, minmax(0, 1fr))`;
    grilleMois($("pub-grille"), etat.mois, (c, jour, k) => {
      for (const p of parJour.get(k) || []) c.append(puceePublication(p));
    }, {
      joursSemaine: joursAffiches,
      ajout: (jour, k) => {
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
    $("pub-vide").hidden = jours.length > 0;
  }
  if (etat.indic.suivreAnnee !== false) etat.indic.annee = d0.getFullYear();
  rendreIndicateurs();
}

function puceePublication(p) {
  const b = etiquettePublication(p, { bouton: true });
  b.addEventListener("click", () => ouvrirPlagesJour(lireDate(p.jour), p.jour));
  return b;
}

// ── Indicateurs par service, par mois et par an ──
async function rendreIndicateurs() {
  const an = etat.indic.annee, pf = etat.indic.plateforme;
  const sel = $("indic-annee");
  const annees = []; for (let a = new Date().getFullYear() + 1; a >= 2024; a--) annees.push(a);
  if (!annees.includes(an)) annees.push(an);
  sel.replaceChildren(...annees.sort((a, b) => b - a).map(a => { const o = el("option", null, String(a)); o.value = a; o.selected = a === an; return o; }));
  sel.onchange = e => { etat.indic.annee = +e.target.value; etat.indic.suivreAnnee = false; rendreIndicateurs(); };
  $("indic-titre").textContent = `Indicateurs ${an}`;
  let pubs = [], mesures = [];
  try {
    pubs = (await chargerPublications(`${an}-01-01`, `${an}-12-31`)).filter(p => !pf || p.plateforme === pf);
    mesures = await chargerMesures(pubs.map(p => p.id));
    $("indic-erreur").hidden = true;
  } catch (e) {
    $("indic-erreur").textContent = "Les indicateurs n'ont pas pu être calculés : " + e.message; $("indic-erreur").hidden = false;
  }
  if (an !== etat.indic.annee || pf !== etat.indic.plateforme) return;
  const cats = Object.keys(CATEGORIES);
  const moisActif = etat.mois.getFullYear() === an ? etat.mois.getMonth() : -1;
  const compte = (filtre) => {
    const t = Object.fromEntries(cats.map(c => [c, Array(12).fill(0)]));
    for (const p of pubs) if (filtre(p) && t[p.categorie]) t[p.categorie][lireDate(p.jour).getMonth()]++;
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
  tableMois($("indic-nombre"), "Nombre de publications par service", compte(() => true));
  tableMois($("indic-importantes"), "Nombre de publications importantes par service", compte(p => p.importante));

  // Dernier relevé de chaque publication.
  const dernier = new Map();
  for (const m of mesures) { const d = dernier.get(m.publication_id); if (!d || m.releve_le >= d.releve_le) dernier.set(m.publication_id, m); }
  const totalImp = [...dernier.values()].reduce((s, m) => s + (m.impressions || 0), 0);
  const moy = (liste, k) => { const v = liste.map(m => m[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + Number(b), 0) / v.length : null; };
  const cartes = [
    [fmtNb.format(pubs.length), "publications prévues"],
    [fmtNb.format(pubs.filter(p => p.statut === "publie").length), "publications publiées"],
    [fmtNb.format(pubs.filter(p => p.importante).length), "publications importantes"],
    [fmtNb.format(totalImp), "impressions (derniers relevés)"]
  ];
  $("indic-cartes").replaceChildren(...cartes.map(([v, l]) => { const d = el("div", "indic-carte"); d.append(el("b", null, v), el("span", null, l)); return d; }));

  const perf = $("indic-perf");
  const cap = el("caption", null, "Performances par service sur l'année");
  const thead = el("thead"), tr = el("tr");
  for (const [i, h] of ["Service", "Publiées", "Mesurées", "Impressions", "Clics", "Taux de clics moyen", "Réactions", "Commentaires", "Partages", "Taux d'engagement moyen", "Abonnés gagnés"].entries()) {
    const th = el("th", null, h); th.scope = "col"; if (!i) th.style.textAlign = "left"; tr.append(th);
  }
  thead.append(tr);
  const tbody = el("tbody");
  for (const c of cats) {
    const ps = pubs.filter(p => p.categorie === c), ms = ps.map(p => dernier.get(p.id)).filter(Boolean);
    const somme = k => ms.reduce((s, m) => s + (m[k] || 0), 0);
    const r = el("tr"), th = el("th"); th.scope = "row";
    const pt = el("span", "pt"); pt.style.background = CATEGORIES[c].c; th.append(pt, CATEGORIES[c].libelle); r.append(th);
    const tc = moy(ms, "taux_clics"), te = moy(ms, "taux_engagement");
    for (const v of [ps.filter(p => p.statut === "publie").length, ms.length, somme("impressions"), somme("clics"),
      tc == null ? "–" : fmtTaux.format(tc) + " %", somme("reactions"), somme("commentaires"), somme("partages"),
      te == null ? "–" : fmtTaux.format(te) + " %", somme("abonnes_gagnes")])
      r.append(el("td", v === 0 || v === "–" ? "zero" : null, typeof v === "number" ? fmtNb.format(v) : v));
    tbody.append(r);
  }
  perf.replaceChildren(cap, thead, tbody);
}

// ── Fiche d'un jour : plage, lien, statut et performances par plateforme ──
async function ouvrirPlagesJour(jour, k) {
  $("volet-ref").textContent = "Publications sur les réseaux sociaux";
  const corps = $("volet-corps");
  corps.replaceChildren();
  const h = el("h3", "jour-titre", fmtJourLong.format(jour)); h.id = "volet-titre";
  corps.append(h, el("p", "aide", "Pour chaque plateforme : le service, le repère « importante », le lien vers la publication et son statut. Chaque choix est enregistré aussitôt. Les résultats ne sont visibles que des administrateurs."));
  const liste = el("div", "plages");
  corps.append(liste);
  if (!$("volet").open) $("volet").showModal();
  const actuelles = etat.publications.filter(p => p.jour === k);
  let mesures = [];
  try { mesures = await chargerMesures(actuelles.map(p => p.id)); } catch (e) { /* affiché plus bas si besoin */ }

  for (const plateforme of Object.keys(PLATEFORMES)) {
    const actuelle = etat.publications.find(p => p.jour === k && p.plateforme === plateforme);
    const bloc = el("div", "plage");
    const nom = el("span", "plage-nom"); nom.append(pastillePlateforme(plateforme));
    const sel = el("select");
    sel.setAttribute("aria-label", "Service " + plateforme);
    const vide = el("option", null, "Aucun service"); vide.value = ""; sel.append(vide);
    for (const [c, def] of Object.entries(CATEGORIES)) { const o = el("option", null, def.libelle); o.value = c; sel.append(o); }
    sel.value = actuelle ? actuelle.categorie : "";
    const lab = el("label", "plage-imp");
    const imp = el("input"); imp.type = "checkbox"; imp.checked = !!(actuelle && actuelle.importante);
    lab.append(imp, el("span", null, "Publication importante"));
    const labLien = el("label", "plage-ligne"); labLien.append(el("span", null, "Lien vers la publication"));
    const lien = el("input"); lien.type = "url"; lien.placeholder = "https://www.linkedin.com/feed/update/…"; lien.value = (actuelle && actuelle.lien) || "";
    labLien.append(lien);
    const labStatut = el("label", "plage-ligne"); labStatut.append(el("span", null, "Statut"));
    const statut = el("select");
    for (const [v, t] of [["non_publie", "Non publié"], ["publie", "Publié"]]) { const o = el("option", null, t); o.value = v; statut.append(o); }
    statut.value = (actuelle && actuelle.statut) || "non_publie";
    labStatut.append(statut);
    const etatEnr = el("span", "plage-etat");
    etatEnr.setAttribute("aria-live", "polite");
    const champs = [imp, lien, statut];
    const majChamps = () => { for (const c of champs) c.disabled = !sel.value; if (!sel.value) imp.checked = false; };
    majChamps();
    const enregistrer = async () => {
      majChamps();
      sel.disabled = true; for (const c of champs) c.disabled = true;
      etatEnr.textContent = "Enregistrement…"; etatEnr.className = "plage-etat";
      try {
        await enregistrerPublication(k, plateforme, { categorie: sel.value, importante: imp.checked, lien: lien.value, statut: statut.value });
        etatEnr.textContent = "Enregistré"; etatEnr.className = "plage-etat ok";
        await rendrePublications();
        ouvrirPlagesJour(jour, k);   // la fiche se met à jour (performances disponibles une fois la plage créée)
        return;
      } catch (e) {
        etatEnr.textContent = e.message; etatEnr.className = "plage-etat ko";
      }
      sel.disabled = false; majChamps();
    };
    sel.addEventListener("change", async () => {
      if (!sel.value && actuelle && mesures.some(m => m.publication_id === actuelle.id) &&
          !confirm("Libérer cette plage supprime aussi ses relevés de performance. Continuer ?")) { sel.value = actuelle.categorie; return; }
      enregistrer();
    });
    imp.addEventListener("change", enregistrer);
    statut.addEventListener("change", enregistrer);
    lien.addEventListener("change", enregistrer);
    bloc.append(nom, sel, lab, labLien, labStatut, etatEnr);
    if (actuelle && (actuelle.publie_le || actuelle.texte)) {
      const info = el("div", "plage-publiee");
      if (actuelle.publie_le) info.append(el("b", null, "Publiée le " + fmtJourLong.format(lireDate(actuelle.publie_le)) +
        (actuelle.publie_le !== actuelle.jour ? " (plage prévue le " + fmtDateCourte.format(lireDate(actuelle.jour)) + ")" : "")));
      if (actuelle.texte) info.append(el("p", null, actuelle.texte.length > 320 ? actuelle.texte.slice(0, 320) + "…" : actuelle.texte));
      bloc.append(info);
    }
    if (actuelle) bloc.append(blocPerformances(actuelle, mesures.filter(m => m.publication_id === actuelle.id), () => ouvrirPlagesJour(jour, k)));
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
        try { await supprimerMesure(m.id); await rendreIndicateurs(); rafraichir(); } catch (e) { alert(e.message); }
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
    try { await ajouterMesure(pub.id, m); await rendreIndicateurs(); rafraichir(); }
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
    deplacer: false, etat: null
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
    `${nb(l => !l.plage)} sans plage (une plage sera créée le jour de publication).` +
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
    const oc = el("option", null, occupe ? `Nouvelle plage le ${jc(p.jour)} (jour déjà pris)` : `Nouvelle plage le ${jc(p.jour)}`); oc.value = "creer"; oc.disabled = !!occupe; sel.append(oc);
    const oi = el("option", null, "Ne pas importer"); oi.value = "ignorer"; sel.append(oi);
    if (l.choix === "creer" && occupe) l.choix = "ignorer";
    sel.value = l.choix;
    c4.append(sel);
    const plage = parId.get(l.choix);
    if (plage && plage.jour !== p.jour) {
      const lab = el("label", "import-deplacer");
      const cb = el("input"); cb.type = "checkbox"; cb.checked = l.deplacer;
      const pris = parJourLi.get(p.jour);
      cb.disabled = !!(pris && pris.id !== plage.id);
      lab.append(cb, el("span", null, cb.disabled ? `Le ${jc(p.jour)} est déjà pris : la plage reste au ${jc(plage.jour)}` : `Déplacer la plage au ${jc(p.jour)}`));
      cb.addEventListener("change", () => { l.deplacer = cb.checked; });
      c4.append(lab);
    }
    sel.addEventListener("change", () => {
      l.choix = sel.value; l.deplacer = false;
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
    else if (l.choix === "creer") c6.append(el("span", "conf conf-nouveau", "Nouvelle plage"));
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
          publie_le: l.post.jour, texte: l.post.texte, deplacer: l.deplacer, mesures: l.post.mesures
        }, date.value);
        l.etat = "ok"; ok++;
        if (l.choix === "creer") { const np = { id, jour: l.post.jour, plateforme: "LinkedIn", categorie: l.categorie, lien: l.post.lien }; parId.set(id, np); parJourLi.set(np.jour, np); l.choix = id; }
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
