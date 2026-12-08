// Calendrier public des publications sur les réseaux sociaux (lecture seule).
// Lecture anonyme de public.publications_reseaux, autorisée par la base.

import { SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, SUPABASE_JS } from "./config.js";

const DEMO = !SUPABASE_URL;
const SERVICES = ["CAFOC", "DAVA", "DABM", "PMSG", "PEI", "CFA", "GRETA", "GIP FCIP"];
const PLATEFORMES = {
  LinkedIn:  { c: "#154194", f: "#E6ECF8" },
  Instagram: { c: "#C2410C", f: "#FDF0DC" },
  Facebook:  { c: "#1F6E85", f: "#E3F4FA" }
};
const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const $ = id => document.getElementById(id);
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };
const p2 = n => String(n).padStart(2, "0");
const cle = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const lireDate = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const fmtJourLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const etat = { mois: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(), service: "" };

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
  const { data, error } = await client.from("publications_reseaux").select("jour, plateforme, service")
    .gte("jour", du).lte("jour", au).order("jour");
  if (error) throw new Error(error.message);
  return data || [];
}

function pucee(p) {
  const def = PLATEFORMES[p.plateforme] || PLATEFORMES.LinkedIn;
  const s = el("div", "pub");
  s.style.setProperty("--c", def.c); s.style.setProperty("--f", def.f);
  if (etat.service && p.service !== etat.service) s.classList.add("estompe");
  s.append(el("span", "pub-service", p.service), el("span", "pub-plateforme", p.plateforme));
  s.title = `${p.service} publie sur ${p.plateforme}`;
  return s;
}

async function rendre() {
  const m = etat.mois;
  $("titre").textContent = fmtMois.format(m);
  const debut = new Date(m.getFullYear(), m.getMonth(), -6), fin = new Date(m.getFullYear(), m.getMonth() + 1, 7);
  let liste = [];
  try { liste = await lire(cle(debut), cle(fin)); $("erreur").hidden = true; }
  catch (e) { $("erreur").textContent = "Le calendrier n'a pas pu être lu : " + e.message; $("erreur").hidden = false; }
  if (m !== etat.mois) return;
  const parJour = new Map();
  for (const p of liste) { if (!parJour.has(p.jour)) parJour.set(p.jour, []); parJour.get(p.jour).push(p); }
  const ordre = Object.keys(PLATEFORMES);
  for (const l of parJour.values()) l.sort((a, b) => ordre.indexOf(a.plateforme) - ordre.indexOf(b.plateforme));

  const g = $("grille");
  g.replaceChildren(...JOURS.map(j => { const h = el("div", "jsem", j); h.setAttribute("role", "columnheader"); return h; }));
  const decal = (m.getDay() + 6) % 7;
  const d0 = new Date(m.getFullYear(), m.getMonth(), 1 - decal);
  const nb = Math.ceil((decal + new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()) / 7) * 7;
  const auj = cle(new Date());
  for (let i = 0; i < nb; i++) {
    const jour = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i);
    const k = cle(jour);
    const c = el("div", "case"); c.setAttribute("role", "gridcell");
    if (jour.getMonth() !== m.getMonth()) c.classList.add("hors");
    if (jour.getDay() % 6 === 0) c.classList.add("we");
    if (k === auj) { c.classList.add("auj"); c.setAttribute("aria-current", "date"); }
    c.setAttribute("aria-label", fmtJourLong.format(jour));
    const t = el("div", "tete-case"); t.append(el("span", "num", jour.getDate())); c.append(t);
    for (const p of parJour.get(k) || []) c.append(pucee(p));
    g.append(c);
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

function changer(delta) { etat.mois = new Date(etat.mois.getFullYear(), etat.mois.getMonth() + delta, 1); rendre(); }

if (DEMO) $("bandeau-demo").hidden = false;
$("legende").replaceChildren(...Object.entries(PLATEFORMES).map(([p, def]) => {
  const s = el("span", "pub-leg"); const pt = el("span", "pt"); pt.style.background = def.c; s.append(pt, el("span", null, p)); return s;
}));
for (const s of SERVICES) { const o = el("option", null, s); o.value = s; $("service").append(o); }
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
