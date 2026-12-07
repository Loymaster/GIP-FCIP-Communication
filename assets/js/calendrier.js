// Tableau de bord administrateur : demandes de production de communication,
// en calendrier mensuel (à l'échéance souhaitée) ou en tableau triable et filtrable.
// Les textes saisis par les demandeurs sont insérés par textContent
// uniquement (jamais en HTML).

import { adminCourant, deconnecter, chargerDemandes, DEMO } from "./session.js";

export const STATUTS = {
  attente_resp: { libelle: "Avis du responsable attendu", c: "#F39200", f: "#FDF0DC" },
  attente_tech: { libelle: "Avis technique attendu",      c: "#154194", f: "#E6ECF8" },
  validee:      { libelle: "Validée",                     c: "#2E7D4F", f: "#E3F3E8" },
  refusee:      { libelle: "Non retenue",                 c: "#C0392B", f: "#FDE8E8" },
  archivee:     { libelle: "Archivée",                    c: "#8A8F9C", f: "#EEEFF3" }
};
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
const fmtJourLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fmtHorodatage = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

const etat = {
  demandes: [],
  mois: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),
  service: "",
  statuts: new Set(Object.keys(STATUTS)),
  vue: "calendrier",
  t: { recherche: "", support: "", urgence: "", du: "", au: "", tri: "echeance", sens: 1 }
};
const T_DEFAUT = JSON.stringify({ recherche: "", support: "", urgence: "", du: "", au: "", tri: "echeance", sens: 1 });

function restaurerFiltres() {
  try {
    const f = JSON.parse(sessionStorage.getItem(CLE_FILTRES) || "null");
    if (!f) return;
    if (typeof f.service === "string") etat.service = f.service;
    if (Array.isArray(f.statuts)) etat.statuts = new Set(f.statuts.filter(s => STATUTS[s]));
    if (typeof f.mois === "string" && /^\d{4}-\d{2}$/.test(f.mois)) etat.mois = lireDate(f.mois + "-01");
    if (f.vue === "tableau" || f.vue === "calendrier") etat.vue = f.vue;
    if (f.t && typeof f.t === "object") for (const k of Object.keys(etat.t))
      if (typeof f.t[k] === typeof etat.t[k]) etat.t[k] = f.t[k];
    if (!COLONNES.some(c => c.id === etat.t.tri)) etat.t.tri = "echeance";
    if (etat.t.sens !== -1) etat.t.sens = 1;
  } catch (e) { /* filtres par défaut */ }
}
function memoriserFiltres() {
  try {
    sessionStorage.setItem(CLE_FILTRES, JSON.stringify({
      service: etat.service, statuts: [...etat.statuts], mois: cle(etat.mois).slice(0, 7),
      vue: etat.vue, t: etat.t
    }));
  } catch (e) { /* stockage indisponible : sans conséquence */ }
}

const visible = d => etat.statuts.has(d.statut) && (!etat.service || d.service === etat.service);

// ── Démarrage ──
async function demarrer() {
  const admin = await adminCourant();
  if (!admin) { location.replace("index.html"); return; }

  if (DEMO) $("bandeau-demo").hidden = false;
  const nom = $("compte-nom");
  nom.textContent = admin.nom;
  if (admin.fonction) nom.append(el("small", null, admin.fonction));
  $("compte").hidden = false;
  $("deconnexion").addEventListener("click", async () => { await deconnecter(); location.replace("../index.html"); });

  restaurerFiltres();
  brancherCommandes();

  try {
    etat.demandes = await chargerDemandes();
    $("pied-maj").textContent = "Données lues le " + fmtHorodatage.format(new Date());
  } catch (e) {
    const err = $("erreur-chargement");
    err.textContent = "Les demandes n'ont pas pu être lues : " + e.message;
    err.hidden = false;
  }
  remplirServices();
  rendre();
  document.body.classList.remove("attente");
}

function brancherCommandes() {
  $("mois-prec").addEventListener("click", () => changerMois(-1));
  $("mois-suiv").addEventListener("click", () => changerMois(1));
  $("aujourdhui").addEventListener("click", () => {
    const d = new Date(); etat.mois = new Date(d.getFullYear(), d.getMonth(), 1); rendre();
  });
  $("filtre-service").addEventListener("change", e => { etat.service = e.target.value; rendre(); });
  $("onglet-calendrier").addEventListener("click", () => { etat.vue = "calendrier"; rendre(); });
  $("onglet-tableau").addEventListener("click", () => { etat.vue = "tableau"; rendre(); });
  $("t-service").addEventListener("change", e => { etat.service = e.target.value; rendre(); });
  $("t-recherche").addEventListener("input", e => { etat.t.recherche = e.target.value; rendre(); });
  for (const k of ["support", "urgence", "du", "au"])
    $("t-" + k).addEventListener("change", e => { etat.t[k] = e.target.value; rendre(); });
  $("t-reinit").addEventListener("click", () => {
    etat.t = JSON.parse(T_DEFAUT); etat.service = ""; etat.statuts = new Set(Object.keys(STATUTS)); rendre();
  });
  $("t-export").addEventListener("click", exporterCsv);
  $("volet-fermer").addEventListener("click", () => $("volet").close());
  $("volet").addEventListener("click", e => { if (e.target === $("volet")) $("volet").close(); });
  document.addEventListener("keydown", e => {
    if ($("volet").open || etat.vue !== "calendrier" || e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") changerMois(-1);
    if (e.key === "ArrowRight") changerMois(1);
  });
}

function changerMois(delta) {
  etat.mois = new Date(etat.mois.getFullYear(), etat.mois.getMonth() + delta, 1);
  rendre();
}

function remplirServices() {
  remplirListe($("t-support"), [...new Set(etat.demandes.flatMap(d => d.supports || []))].sort((a, b) => a.localeCompare(b, "fr")));
  const sel = $("filtre-service");
  const tsel = $("t-service");
  const presents = new Set(etat.demandes.map(d => d.service).filter(Boolean));
  const liste = [...ORDRE_SERVICES.filter(s => presents.has(s)),
                 ...[...presents].filter(s => !ORDRE_SERVICES.includes(s)).sort((a, b) => a.localeCompare(b, "fr"))];
  for (const s of liste) { const o = el("option", null, s); o.value = s; sel.append(o); tsel.append(o.cloneNode(true)); }
  if (etat.service && !presents.has(etat.service)) etat.service = "";
  sel.value = etat.service;
}

function remplirListe(sel, valeurs) {
  for (const v of valeurs) { const o = el("option", null, v); o.value = v; sel.append(o); }
}

// ── Rendu ──
function rendre() {
  memoriserFiltres();
  const tab = etat.vue === "tableau";
  $("onglet-calendrier").setAttribute("aria-selected", String(!tab));
  $("onglet-tableau").setAttribute("aria-selected", String(tab));
  $("vue-calendrier").hidden = tab;
  $("vue-tableau").hidden = !tab;
  $("filtre-service").value = etat.service;
  if (tab) { $("bloc-sans-echeance").hidden = true; rendreTableau(); return; }

  $("titre-mois").textContent = fmtMois.format(etat.mois);
  rendreLegende();

  const parJour = new Map();
  for (const d of etat.demandes) {
    if (!d.echeance || !visible(d)) continue;
    if (!parJour.has(d.echeance)) parJour.set(d.echeance, []);
    parJour.get(d.echeance).push(d);
  }
  for (const l of parJour.values()) l.sort((a, b) => (b.urgence === "Urgente") - (a.urgence === "Urgente") || a.reference.localeCompare(b.reference));

  rendreGrille(parJour);
  const nbMois = rendreAgenda(parJour);
  $("vide").hidden = nbMois > 0;
  rendreSansEcheance();
}

function rendreLegende(leg = $("legende"), compter) {
  leg.replaceChildren();
  const debut = cle(etat.mois), fin = cle(new Date(etat.mois.getFullYear(), etat.mois.getMonth() + 1, 0));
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
  b.title = `${d.reference} · ${d.objet} · ${d.service} · ${def.libelle}${d.urgence === "Urgente" ? " · urgente" : ""}`;
  b.append(el("span", "t", d.objet));
  if (d.urgence === "Urgente") { const u = el("span", "urg", "!"); u.setAttribute("aria-label", "Urgente"); b.append(u); }
  b.addEventListener("click", () => ouvrirFiche(d));
  return b;
}

function rendreGrille(parJour) {
  const g = $("grille");
  g.replaceChildren();
  for (const j of JOURS) { const h = el("div", "jsem", j); h.setAttribute("role", "columnheader"); g.append(h); }

  const premier = etat.mois;
  const decal = (premier.getDay() + 6) % 7;               // lundi = 0
  const debut = new Date(premier.getFullYear(), premier.getMonth(), 1 - decal);
  const dernier = new Date(premier.getFullYear(), premier.getMonth() + 1, 0);
  const nbCases = Math.ceil((decal + dernier.getDate()) / 7) * 7;
  const auj = cle(new Date());

  for (let i = 0; i < nbCases; i++) {
    const jour = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + i);
    const k = cle(jour);
    const c = el("div", "case");
    c.setAttribute("role", "gridcell");
    if (jour.getMonth() !== premier.getMonth()) c.classList.add("hors");
    if (jour.getDay() === 0 || jour.getDay() === 6) c.classList.add("we");
    if (k === auj) { c.classList.add("auj"); c.setAttribute("aria-current", "date"); }
    c.setAttribute("aria-label", fmtJourLong.format(jour));
    c.append(el("span", "num", jour.getDate()));

    const liste = parJour.get(k) || [];
    liste.slice(0, MAX_PAR_CASE).forEach(d => c.append(boutonDemande(d)));
    if (liste.length > MAX_PAR_CASE) {
      const plus = el("button", "plus", `+ ${liste.length - MAX_PAR_CASE} autre${liste.length - MAX_PAR_CASE > 1 ? "s" : ""}`);
      plus.type = "button";
      plus.addEventListener("click", () => ouvrirJour(jour, liste));
      c.append(plus);
    }
    g.append(c);
  }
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
    const t = el("div", "date" + (k === auj ? " auj" : ""), fmtJourLong.format(lireDate(k)));
    li.append(t);
    for (const d of parJour.get(k)) { li.append(boutonDemande(d)); total++; }
    ol.append(li);
  }
  return total;
}

function rendreSansEcheance() {
  const sans = etat.demandes.filter(d => !d.echeance && visible(d));
  $("bloc-sans-echeance").hidden = sans.length === 0;
  const box = $("sans-echeance");
  box.replaceChildren(...sans.map(boutonDemande));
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
  const def = STATUTS[d.statut] || STATUTS.archivee;
  $("volet-ref").textContent = d.reference;
  const corps = $("volet-corps");
  corps.replaceChildren();

  const tete = el("div", "entete-fiche");
  const pastilles = el("div", "pastilles");
  const ps = el("span", "pastille", def.libelle);
  ps.style.background = def.f; ps.style.color = def.c === "#F39200" ? "#8A4F00" : def.c;
  pastilles.append(ps);
  if (d.urgence === "Urgente") pastilles.append(el("span", "pastille p-orange", "Urgente"));
  pastilles.append(el("span", "pastille p-gris", d.service));
  tete.append(pastilles, Object.assign(el("h3", null, d.objet), { id: "volet-titre" }));
  corps.append(tete);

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

  const v = $("volet");
  if (!v.open) v.showModal();
  corps.scrollTop = 0;
}

function ouvrirJour(jour, liste) {
  $("volet-ref").textContent = "Échéances du jour";
  const corps = $("volet-corps");
  corps.replaceChildren();
  const h = el("h3", "jour-titre", fmtJourLong.format(jour)); h.id = "volet-titre";
  const l = el("div", "liste-jour");
  liste.forEach(d => l.append(boutonDemande(d)));
  corps.append(h, l);
  $("volet").showModal();
}


// ── Vue tableau ──
const fmtCourt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
const fmtCourtParis = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Paris" });
const ORDRE_STATUTS = Object.keys(STATUTS);
const sansAccent = v => String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const COLONNES = [
  { id: "reference", libelle: "Référence", val: d => d.reference || "" },
  { id: "objet", libelle: "Objet", val: d => d.objet || "" },
  { id: "service", libelle: "Service", val: d => d.service || "" },
  { id: "demandeur", libelle: "Demandeur", val: d => d.demandeur_nom || "" },
  { id: "supports", libelle: "Supports", val: d => [...(d.supports || []).filter(s => s !== "Autre support"), d.autre_support].filter(Boolean).join(", "), triable: false },
  { id: "echeance", libelle: "Échéance", val: d => d.echeance || "" },
  { id: "urgence", libelle: "Urgence", val: d => d.urgence === "Urgente" ? 0 : 1 },
  { id: "statut", libelle: "Étape", val: d => ORDRE_STATUTS.indexOf(d.statut) },
  { id: "depose_le", libelle: "Dépôt", val: d => d.depose_le || "" }
];

function filtresTableau(d, ignorerStatut) {
  const t = etat.t;
  if (!ignorerStatut && !etat.statuts.has(d.statut)) return false;
  if (etat.service && d.service !== etat.service) return false;
  if (t.support && !(d.supports || []).includes(t.support)) return false;
  if (t.urgence && d.urgence !== t.urgence) return false;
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
    // Les valeurs vides (échéance non indiquée) restent en fin de liste, quel que soit le sens.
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
  for (const k of ["support", "urgence", "du", "au"]) $("t-" + k).value = t[k];
  if ($("t-support").value !== t.support) { t.support = ""; $("t-support").value = ""; }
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
    const def = STATUTS[d.statut] || STATUTS.archivee;
    const r = el("tr");
    r.tabIndex = 0;
    r.title = "Ouvrir la fiche " + (d.reference || "");
    r.addEventListener("click", () => ouvrirFiche(d));
    r.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrirFiche(d); } });
    r.append(el("td", "ref", d.reference));
    r.append(el("td", "objet", d.objet));
    r.append(el("td", null, d.service));
    const dem = el("td"); dem.append(el("span", null, d.demandeur_nom));
    if (d.dispositif) dem.append(el("small", null, d.dispositif));
    r.append(dem);
    r.append(el("td", "sup", COLONNES[4].val(d)));
    const ech = el("td", "date", d.echeance ? fmtCourt.format(lireDate(d.echeance)) : "—");
    if (d.echeance && d.echeance < auj && (d.statut === "attente_resp" || d.statut === "attente_tech")) {
      ech.classList.add("retard"); ech.title = "Échéance dépassée";
    }
    r.append(ech);
    const urg = el("td");
    if (d.urgence === "Urgente") urg.append(el("span", "pastille p-orange", "Urgente")); else urg.textContent = "Normale";
    r.append(urg);
    const st = el("td");
    const ps = el("span", "pastille", def.libelle);
    ps.style.background = def.f; ps.style.color = def.c === "#F39200" ? "#8A4F00" : def.c;
    st.append(ps);
    r.append(st);
    r.append(el("td", "date", d.depose_le ? fmtCourtParis.format(new Date(d.depose_le)) : ""));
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
  const champs = [
    ["Référence", d => d.reference], ["Étape", d => (STATUTS[d.statut] || {}).libelle || d.statut],
    ["Objet", d => d.objet], ["Service", d => d.service], ["Dispositif", d => d.dispositif],
    ["Demandeur", d => d.demandeur_nom], ["Courriel", d => d.demandeur_email],
    ["Supports", d => COLONNES[4].val(d)], ["Diffusion", d => (d.diffusion || []).join(", ")],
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

demarrer();
