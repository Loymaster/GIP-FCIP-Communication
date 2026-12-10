// Calendrier public des publications sur les réseaux sociaux (lecture seule).
// Lecture anonyme de public.calendrier_publications, autorisée par la base.

import { SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, SUPABASE_JS } from "./config.js";
import { CATEGORIES, PLATEFORMES, JOURS_PUBLICATION, puceePublication, rendreLegende, rendreSemestre, debutSemestre, titreSemestre } from "./publications-commun.js?v=20261210d";

const DEMO = !SUPABASE_URL;
const NOMS_JOURS = { 1: "Lundi", 3: "Mercredi", 5: "Vendredi" };
const $ = id => document.getElementById(id);
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };
const p2 = n => String(n).padStart(2, "0");
const cle = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const lireDate = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const fmtJourLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const etat = { mois: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(), service: "", echelle: "mois" };

let client = null;
async function lire(du, au) {
  if (DEMO) {
    const { publicationsDemo } = await import("./demo.js?v=20261210d");
    return previsionnel(publicationsDemo().filter(p => p.jour >= du && p.jour <= au));
  }
  if (!client) {
    const { createClient } = await import(SUPABASE_JS);
    client = createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, {
      auth: { persistSession: false, autoRefreshToken: false, storageKey: "gipfcip-com-publications" }
    });
  }
  const { data, error } = await client.from("calendrier_publications").select("jour, plateforme, categorie, importante, lien, statut, prevue, categorie_prevue")
    .gte("jour", du).lte("jour", au).order("jour");
  if (error) throw new Error(error.message);
  return previsionnel(data || []);
}

// Page publique : le calendrier prévisionnel (plages attribuées, service prévu).
function previsionnel(liste) {
  return liste.filter(p => p.prevue !== false).map(p => ({ ...p, categorie: p.categorie_prevue || p.categorie }));
}

const pucee = p => puceePublication(p, { estompe: !!etat.service && p.categorie !== etat.service });

async function rendre() {
  const m = etat.mois, semestre = etat.echelle === "semestre", d0 = semestre ? debutSemestre(m) : m;
  $("titre").textContent = semestre ? titreSemestre(d0) : fmtMois.format(m);
  const debut = semestre ? d0 : new Date(m.getFullYear(), m.getMonth(), -6);
  const fin = semestre ? new Date(d0.getFullYear(), d0.getMonth() + 6, 0) : new Date(m.getFullYear(), m.getMonth() + 1, 7);
  let liste = [];
  try { liste = await lire(cle(debut), cle(fin)); $("erreur").hidden = true; }
  catch (e) { $("erreur").textContent = "Le calendrier n'a pas pu être lu : " + e.message; $("erreur").hidden = false; }
  if (m !== etat.mois || semestre !== (etat.echelle === "semestre")) return;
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

  const g = $("grille");
  g.replaceChildren(...JOURS_PUBLICATION.map(js => { const h = el("div", "jsem", NOMS_JOURS[js]); h.setAttribute("role", "columnheader"); return h; }));
  const lundi0 = new Date(m.getFullYear(), m.getMonth(), 1 - ((m.getDay() + 6) % 7));
  const finMois = new Date(m.getFullYear(), m.getMonth() + 1, 0);
  const auj = cle(new Date());
  for (let s = lundi0; s <= finMois; s = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7)) {
    const jours = JOURS_PUBLICATION.map(js => new Date(s.getFullYear(), s.getMonth(), s.getDate() + (js + 6) % 7));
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
  $("vide").hidden = jours.length > 0;
}

function changer(delta) {
  const pas = etat.echelle === "semestre" ? 6 : 1, d = etat.echelle === "semestre" ? debutSemestre(etat.mois) : etat.mois;
  etat.mois = new Date(d.getFullYear(), d.getMonth() + pas * delta, 1); rendre();
}
for (const [id, v] of [["echelle-mois", "mois"], ["echelle-semestre", "semestre"]])
  $(id).addEventListener("click", () => {
    etat.echelle = v;
    $("echelle-mois").setAttribute("aria-pressed", String(v === "mois"));
    $("echelle-semestre").setAttribute("aria-pressed", String(v === "semestre"));
    rendre();
  });

if (DEMO) $("bandeau-demo").hidden = false;
rendreLegende($("legende"));
for (const [c, def] of Object.entries(CATEGORIES)) { const o = el("option", null, def.libelle); o.value = c; $("service").append(o); }
$("service").addEventListener("change", e => { etat.service = e.target.value; rendre(); });
$("prec").addEventListener("click", () => changer(-1));
$("suiv").addEventListener("click", () => changer(1));
$("auj").addEventListener("click", () => { const d = new Date(); etat.mois = new Date(d.getFullYear(), d.getMonth(), 1); rendre(); });
document.addEventListener("keydown", e => {
  if (e.target.closest("input, select, textarea")) return;
  if (e.key === "ArrowLeft") changer(-1);
  if (e.key === "ArrowRight") changer(1);
});
rendre();
