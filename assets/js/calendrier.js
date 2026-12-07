// Tableau de bord administrateur : calendrier mensuel des demandes de
// production de communication, placées à leur échéance souhaitée.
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
  statuts: new Set(Object.keys(STATUTS))
};

function restaurerFiltres() {
  try {
    const f = JSON.parse(sessionStorage.getItem(CLE_FILTRES) || "null");
    if (!f) return;
    if (typeof f.service === "string") etat.service = f.service;
    if (Array.isArray(f.statuts)) etat.statuts = new Set(f.statuts.filter(s => STATUTS[s]));
    if (typeof f.mois === "string" && /^\d{4}-\d{2}$/.test(f.mois)) etat.mois = lireDate(f.mois + "-01");
  } catch (e) { /* filtres par défaut */ }
}
function memoriserFiltres() {
  try {
    sessionStorage.setItem(CLE_FILTRES, JSON.stringify({
      service: etat.service, statuts: [...etat.statuts], mois: cle(etat.mois).slice(0, 7)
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
  $("volet-fermer").addEventListener("click", () => $("volet").close());
  $("volet").addEventListener("click", e => { if (e.target === $("volet")) $("volet").close(); });
  document.addEventListener("keydown", e => {
    if ($("volet").open || e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") changerMois(-1);
    if (e.key === "ArrowRight") changerMois(1);
  });
}

function changerMois(delta) {
  etat.mois = new Date(etat.mois.getFullYear(), etat.mois.getMonth() + delta, 1);
  rendre();
}

function remplirServices() {
  const sel = $("filtre-service");
  const presents = new Set(etat.demandes.map(d => d.service).filter(Boolean));
  const liste = [...ORDRE_SERVICES.filter(s => presents.has(s)),
                 ...[...presents].filter(s => !ORDRE_SERVICES.includes(s)).sort((a, b) => a.localeCompare(b, "fr"))];
  for (const s of liste) { const o = el("option", null, s); o.value = s; sel.append(o); }
  if (etat.service && !presents.has(etat.service)) etat.service = "";
  sel.value = etat.service;
}

// ── Rendu ──
function rendre() {
  memoriserFiltres();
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

function rendreLegende() {
  const leg = $("legende");
  leg.replaceChildren();
  const debut = cle(etat.mois), fin = cle(new Date(etat.mois.getFullYear(), etat.mois.getMonth() + 1, 0));
  for (const [s, def] of Object.entries(STATUTS)) {
    const n = etat.demandes.filter(d => d.statut === s && d.echeance && d.echeance >= debut && d.echeance <= fin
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

demarrer();
