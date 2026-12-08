// Calendrier public des publications sur les réseaux sociaux (lecture seule),
// au format du service communication. Lecture anonyme de
// public.calendrier_publications, autorisée par la base.

import { SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, SUPABASE_JS } from "./config.js";
import {
  rendreSemestre, rendreLegende, semestreDe, decalerSemestre, bornesSemestre, titreSemestre, CATEGORIES
} from "./semestre.js";

const DEMO = !SUPABASE_URL;
const $ = id => document.getElementById(id);
const etat = { semestre: semestreDe(new Date()), plateforme: "", miseEnAvant: "" };

let client = null;
async function lire(du, au) {
  if (DEMO) {
    const { publicationsDemo } = await import("./demo.js");
    return publicationsDemo().filter(p => p.jour >= du && p.jour <= au);
  }
  if (!client) {
    const { createClient } = await import(SUPABASE_JS);
    client = createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, {
      auth: { persistSession: false, autoRefreshToken: false, storageKey: "gipfcip-com-publications" }
    });
  }
  const { data, error } = await client.from("calendrier_publications")
    .select("jour, plateforme, categorie, importante").gte("jour", du).lte("jour", au).order("jour");
  if (error) throw new Error(error.message);
  return data || [];
}

async function rendre() {
  const sem = etat.semestre;
  $("titre").textContent = "Calendrier de publications" + (etat.plateforme ? " - " + etat.plateforme : "");
  $("sous-titre").textContent = titreSemestre(sem);
  const { du, au } = bornesSemestre(sem);
  let liste = [];
  try { liste = await lire(du, au); $("erreur").hidden = true; }
  catch (e) { $("erreur").textContent = "Le calendrier n'a pas pu être lu : " + e.message; $("erreur").hidden = false; }
  if (sem !== etat.semestre) return;
  rendreSemestre($("grille"), sem, { entrees: liste, plateforme: etat.plateforme, miseEnAvant: etat.miseEnAvant });
}

function changer(delta) { etat.semestre = decalerSemestre(etat.semestre, delta); rendre(); }

if (DEMO) $("bandeau-demo").hidden = false;
rendreLegende($("legende"));
for (const [c, def] of Object.entries(CATEGORIES)) {
  const o = document.createElement("option"); o.value = c; o.textContent = def.libelle; $("service").append(o);
}
$("service").addEventListener("change", e => { etat.miseEnAvant = e.target.value; rendre(); });
for (const b of $("plateformes").querySelectorAll("button"))
  b.addEventListener("click", () => {
    etat.plateforme = b.dataset.pf;
    for (const x of $("plateformes").querySelectorAll("button")) x.setAttribute("aria-pressed", String(x === b));
    rendre();
  });
$("prec").addEventListener("click", () => changer(-1));
$("suiv").addEventListener("click", () => changer(1));
$("auj").addEventListener("click", () => { etat.semestre = semestreDe(new Date()); rendre(); });
$("imprimer").addEventListener("click", () => window.print());
document.addEventListener("keydown", e => {
  if (e.target.closest("input, select, textarea")) return;
  if (e.key === "ArrowLeft") changer(-1);
  if (e.key === "ArrowRight") changer(1);
});
rendre();
