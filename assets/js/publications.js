// Calendrier public des publications sur les réseaux sociaux (lecture seule).
// Lecture anonyme de public.calendrier_publications, autorisée par la base.

import { SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, SUPABASE_JS } from "./config.js";
import { CATEGORIES, PLATEFORMES, JOURS_PUBLICATION, puceePublication, rendreLegende, rendreSemestre, debutSemestre, titreSemestre, lignesSelonMode } from "./publications-commun.js?v=20261211c";

const DEMO = !SUPABASE_URL;
const NOMS_JOURS = { 1: "Lundi", 2: "Mardi", 3: "Mercredi", 4: "Jeudi", 5: "Vendredi", 6: "Samedi", 0: "Dimanche" };
const $ = id => document.getElementById(id);
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };
const p2 = n => String(n).padStart(2, "0");
const cle = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const lireDate = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const fmtJourLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const etat = { mois: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(), service: "", echelle: "mois", mode: "prevu" };

let client = null;
async function lire(du, au) {
  if (DEMO) {
    const { publicationsDemo } = await import("./demo.js?v=20261211c");
    return publicationsDemo().filter(p => p.jour >= du && p.jour <= au);
  }
  if (!client) {
    const { createClient } = await import(SUPABASE_JS);
    client = createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, {
      auth: { persistSession: false, autoRefreshToken: false, storageKey: "gipfcip-com-publications" }
    });
  }
  const { data, error } = await client.from("calendrier_publications").select("jour, plateforme, categorie, importante, lien, statut, prevue, categorie_prevue, publie_le")
    .gte("jour", du).lte("jour", au).order("jour");
  if (error) throw new Error(error.message);
  return data || [];
}
const ajouter = (k, n) => { const d = lireDate(k); d.setDate(d.getDate() + n); return cle(d); };
// Prévisionnel : plages prévues (service prévu) ; effectif : publications parues, à leur date réelle.
const selonMode = liste => lignesSelonMode(liste, etat.mode, { notes: etat.mode === "effectif" });

const pucee = p => puceePublication(p, { estompe: !!etat.service && p.categorie !== etat.service });

async function rendre() {
  const m = etat.mois, semestre = etat.echelle === "semestre", d0 = semestre ? debutSemestre(m) : m;
  $("titre").textContent = semestre ? titreSemestre(d0) : fmtMois.format(m);
  const debut = semestre ? d0 : new Date(m.getFullYear(), m.getMonth(), -6);
  const fin = semestre ? new Date(d0.getFullYear(), d0.getMonth() + 6, 0) : new Date(m.getFullYear(), m.getMonth() + 1, 7);
  let liste = [];
  const mode = etat.mode;
  // Marge d'un mois : une publication peut sortir quelques jours avant ou après sa plage.
  try { liste = selonMode(await lire(ajouter(cle(debut), -31), ajouter(cle(fin), 31))); $("erreur").hidden = true; }
  catch (e) { $("erreur").textContent = "Le calendrier n'a pas pu être lu : " + e.message; $("erreur").hidden = false; }
  if (m !== etat.mois || semestre !== (etat.echelle === "semestre") || mode !== etat.mode) return;
  const parJour = new Map();
  for (const p of liste) { if (!parJour.has(p.jour)) parJour.set(p.jour, []); parJour.get(p.jour).push(p); }
  const ordre = Object.keys(PLATEFORMES);
  for (const l of parJour.values()) l.sort((a, b) => ordre.indexOf(a.plateforme) - ordre.indexOf(b.plateforme));
  $("grille").hidden = semestre; $("agenda").hidden = semestre; $("semestre").hidden = !semestre;
  if (semestre) {
    $("vide").hidden = true;
    rendreSemestre($("semestre"), d0, parJour, { estompe: p => !!etat.service && p.categorie !== etat.service });
    return;
  }

  // Lundi, mercredi, vendredi, plus tout autre jour du mois qui porte une publication.
  const set = new Set(JOURS_PUBLICATION);
  for (const k of parJour.keys()) if (k.slice(0, 7) === cle(m).slice(0, 7)) set.add(lireDate(k).getDay());
  const colonnes = [1, 2, 3, 4, 5, 6, 0].filter(j => set.has(j));
  const g = $("grille");
  g.style.gridTemplateColumns = colonnes.length === 3 ? "" : `repeat(${colonnes.length}, minmax(0, 1fr))`;
  g.replaceChildren(...colonnes.map(js => { const h = el("div", "jsem", NOMS_JOURS[js]); h.setAttribute("role", "columnheader"); return h; }));
  const lundi0 = new Date(m.getFullYear(), m.getMonth(), 1 - ((m.getDay() + 6) % 7));
  const finMois = new Date(m.getFullYear(), m.getMonth() + 1, 0);
  const auj = cle(new Date());
  for (let s = lundi0; s <= finMois; s = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7)) {
    const jours = colonnes.map(js => new Date(s.getFullYear(), s.getMonth(), s.getDate() + (js + 6) % 7));
    if (!jours.some(j => j.getMonth() === m.getMonth())) continue;
    for (const jour of jours) {
      const k = cle(jour);
      const c = el("div", "case"); c.setAttribute("role", "gridcell");
      if (jour.getMonth() !== m.getMonth()) c.classList.add("hors");
      if (k === auj) { c.classList.add("auj"); c.setAttribute("aria-current", "date"); }
      c.setAttribute("aria-label", fmtJourLong.format(jour));
      const t = el("div", "tete-case"); t.append(el("span", "num", jour.getDate())); c.append(t);
      for (const p of parJour.get(k) || []) c.append(pucee(p));
      g.append(c);
    }
  }
  const ol = $("agenda"); ol.replaceChildren();
  const jours = [...parJour.keys()].filter(k => k.slice(0, 7) === cle(m).slice(0, 7)).sort();
  for (const k of jours) {
    const li = el("li", "jour");
    li.append(el("div", "date", fmtJourLong.format(lireDate(k))));
    for (const p of parJour.get(k)) li.append(pucee(p));
    ol.append(li);
  }
  $("vide").textContent = etat.mode === "effectif" ? "Aucune publication parue ce mois-ci." : "Aucune plage réservée ce mois-ci.";
  $("vide").hidden = jours.length > 0;
}

function changer(delta) {
  const pas = etat.echelle === "semestre" ? 6 : 1, d = etat.echelle === "semestre" ? debutSemestre(etat.mois) : etat.mois;
  etat.mois = new Date(d.getFullYear(), d.getMonth() + pas * delta, 1); rendre();
}
for (const [id, v] of [["echelle-mois", "mois"], ["echelle-semestre", "semestre"]])
  $(id).addEventListener("click", () => {
    etat.echelle = v;
    if (window.gipMesure) window.gipMesure("vue", v === "semestre" ? "semestre" : "mois");
    $("echelle-mois").setAttribute("aria-pressed", String(v === "mois"));
    $("echelle-semestre").setAttribute("aria-pressed", String(v === "semestre"));
    rendre();
  });

for (const [id, v] of [["mode-prevu", "prevu"], ["mode-effectif", "effectif"]])
  $(id).addEventListener("click", () => {
    etat.mode = v;
    if (window.gipMesure) window.gipMesure("vue", v === "effectif" ? "effectif" : "prévisionnel");
    $("mode-prevu").setAttribute("aria-pressed", String(v === "prevu"));
    $("mode-effectif").setAttribute("aria-pressed", String(v === "effectif"));
    $("exporter").hidden = v !== "prevu";   // les exports portent sur le calendrier prévisionnel
    rendre();
  });

// ── Impressions et PDF (mode prévisionnel) ──
const CLE_REGLES = "gipfcip-com-regles-publication";
const CLE_SERVICES = "gipfcip-com-services-imprimes";
function ouvrirExport() {
  const dlg = $("dialogue-export");
  // Semestres proposés : du 1er semestre 2024 au semestre suivant l'actuel ; par défaut celui affiché.
  const sel = $("ex-semestre"), d0 = debutSemestre(etat.mois);
  sel.replaceChildren();
  const fin = debutSemestre(new Date()); fin.setMonth(fin.getMonth() + 6);
  for (let d = new Date(2024, 0, 1); d <= fin; d = new Date(d.getFullYear(), d.getMonth() + 6, 1)) {
    const o = el("option", null, titreSemestre(d)); o.value = cle(d); o.selected = cle(d) === cle(d0); sel.prepend(o);
  }
  if (!$("ex-regles").value) $("ex-regles").value = localStorage.getItem(CLE_REGLES) || REGLES_PAR_DEFAUT;
  const choisis = new Set(JSON.parse(localStorage.getItem(CLE_SERVICES) || "[]"));
  if (etat.service) choisis.add(etat.service);
  $("ex-services").replaceChildren(...Object.entries(CATEGORIES).filter(([c]) => c !== "Republication").map(([c, def]) => {
    const l = el("label"); const i = el("input"); i.type = "checkbox"; i.value = c; i.checked = choisis.has(c);
    l.append(i, def.libelle); return l;
  }));
  const auj = new Date();
  $("ex-du").value = cle(auj);
  $("ex-au").value = cle(new Date(d0 > auj ? d0.getFullYear() : auj.getFullYear(), (d0 > auj ? d0 : debutSemestre(auj)).getMonth() + 6, 0));
  $("ex-erreur").hidden = true;
  majChampsExport();
  dlg.showModal();
}
function majChampsExport() {
  const doc = $("form-export").doc.value;
  for (const n of document.querySelectorAll("[data-pour]")) n.hidden = !n.dataset.pour.split(" ").includes(doc);
}
async function imprimerExport(ev) {
  ev.preventDefault();
  const doc = $("form-export").doc.value, err = $("ex-erreur");
  err.hidden = true;
  const { imprimerSemestre, imprimerEcheancier } = await import("./impression-publications.js?v=20261211c");
  try {
    if (doc === "service") {
      const services = [...document.querySelectorAll("#ex-services input:checked")].map(i => i.value);
      const du = $("ex-du").value, au = $("ex-au").value;
      if (!services.length) throw new Error("Cochez au moins un service.");
      if (!du || !au || au < du) throw new Error("Vérifiez les dates.");
      localStorage.setItem(CLE_SERVICES, JSON.stringify(services));
      const lignes = lignesSelonMode(await lire(du, au), "prevu", { notes: false })
        .filter(p => services.includes(p.categorie)).sort((a, b) => a.jour.localeCompare(b.jour) || a.plateforme.localeCompare(b.plateforme));
      $("dialogue-export").close();
      if (window.gipMesure) window.gipMesure("impression", "échéancier de service", services.length);
      imprimerEcheancier({ lignes, services, du, au });
    } else {
      const debut = lireDate($("ex-semestre").value), plateforme = $("ex-plateforme").value;
      const fin = new Date(debut.getFullYear(), debut.getMonth() + 6, 0);
      const plages = lignesSelonMode(await lire(cle(debut), cle(fin)), "prevu", { notes: false }).filter(p => p.plateforme === plateforme);
      if (doc === "portrait") localStorage.setItem(CLE_REGLES, $("ex-regles").value);
      $("dialogue-export").close();
      if (window.gipMesure) window.gipMesure("impression", "semestre " + doc + " · " + plateforme);
      imprimerSemestre({ debut, plages, plateforme, orientation: doc, format: doc === "paysage" ? $("ex-format").value : "A4", regles: $("ex-regles").value });
    }
  } catch (e) { err.textContent = e.message; err.hidden = false; }
}
let REGLES_PAR_DEFAUT = "";
import("./impression-publications.js?v=20261211c").then(m => { REGLES_PAR_DEFAUT = m.REGLES_PAR_DEFAUT; });
$("exporter").addEventListener("click", ouvrirExport);
$("form-export").addEventListener("change", e => { if (e.target.name === "doc") majChampsExport(); });
$("form-export").addEventListener("submit", imprimerExport);
$("ex-annuler").addEventListener("click", () => $("dialogue-export").close());

if (DEMO) $("bandeau-demo").hidden = false;
rendreLegende($("legende"));
for (const [c, def] of Object.entries(CATEGORIES)) { const o = el("option", null, def.libelle); o.value = c; $("service").append(o); }
$("service").addEventListener("change", e => { etat.service = e.target.value; rendre(); if (etat.service && window.gipMesure) window.gipMesure("filtre_service", etat.service, null, { attente: 1500 }); });
$("prec").addEventListener("click", () => changer(-1));
$("suiv").addEventListener("click", () => changer(1));
$("auj").addEventListener("click", () => { const d = new Date(); etat.mois = new Date(d.getFullYear(), d.getMonth(), 1); rendre(); });
document.addEventListener("keydown", e => {
  if (e.target.closest("input, select, textarea")) return;
  if (e.key === "ArrowLeft") changer(-1);
  if (e.key === "ArrowRight") changer(1);
});
rendre();
