// Calendrier des publications : couleurs des plages (charte GIP FCIP pour
// CAFOC, PEI et GIP FCIP ; couleurs hors charte pour DAVA/DABM, PMSG et CFA,
// choix de Loïs du 2026-12-08), pastilles de plateforme et repère
// « publication importante ». Partagé par le tableau de bord et la page publique.

export const CATEGORIES = {
  "CAFOC":         { libelle: "CAFOC",       c: "#F39200", t: "#8A4F00", f: "#FDF0DC" },  // orange de la charte
  "DAVA/DABM":     { libelle: "DAVA / DABM", court: "DAVA/DABM", c: "#B3261E", t: "#B3261E", f: "#FCE8E6" },  // rouge brique, hors charte
  "PMSG":          { libelle: "PMSG",        c: "#0F7B6C", t: "#0F7B6C", f: "#E0F3EF" },  // vert sarcelle, hors charte
  "PEI":           { libelle: "PEI",         c: "#5BC1DC", t: "#1F6E85", f: "#E3F4FA" },  // bleu clair de la charte
  "CFA-A":         { libelle: "CFA",         c: "#7B3FB5", t: "#7B3FB5", f: "#F1E8FA" },  // violet, hors charte
  "GIP FCIP":      { libelle: "GIP FCIP",    c: "#154194", t: "#154194", f: "#E6ECF8" },  // bleu foncé de la charte
  "Republication": { libelle: "Republication / plage mobilisable", court: "Republi.", c: "#6B7280", t: "#4B5161", f: "#F0F1F4" },
};
export const PLATEFORMES = {
  LinkedIn:  { couleur: "#0A66C2" },
  Instagram: { couleur: "#C13584" },
};
// Jours de publication : lundi, mercredi, vendredi (getDay).
export const JOURS_PUBLICATION = [1, 3, 5];

const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };

export function pastillePlateforme(plateforme) {
  const s = el("span", "pf", plateforme);
  s.style.setProperty("--pf", (PLATEFORMES[plateforme] || PLATEFORMES.LinkedIn).couleur);
  return s;
}

export function libelleCategorie(c) { return (CATEGORIES[c] || { libelle: c }).libelle; }

// Étiquette d'une plage : nom du service, pastille de plateforme, « Importante ».
export function puceePublication(p, { bouton = false, estompe = false } = {}) {
  const def = CATEGORIES[p.categorie] || CATEGORIES.Republication;
  const b = el(bouton ? "button" : "div", "pub" + (p.importante ? " importante" : "") + (estompe ? " estompe" : "") + (p.marque ? " " + p.marque : ""));
  if (bouton) b.type = "button";
  b.style.setProperty("--c", def.c); b.style.setProperty("--t", def.t); b.style.setProperty("--f", def.f);
  const bas = el("span", "pub-bas");
  bas.append(pastillePlateforme(p.plateforme));
  if (p.importante) bas.append(el("span", "pub-imp", "Importante"));
  if (p.statut === "publie") bas.append(el("span", "pub-ok", "✓ Publié"));
  if (p.note) bas.append(el("span", "pub-note", p.note));   // écart entre prévisionnel et effectif
  if (p.lien) {
    if (bouton) bas.append(el("span", "pub-lien", "↗ Lien"));
    else {
      const a = el("a", "pub-lien", "↗ Voir"); a.href = p.lien; a.target = "_blank"; a.rel = "noopener noreferrer";
      a.title = "Ouvrir la publication";
      bas.append(a);
    }
  }
  b.append(el("span", "pub-service", def.libelle), bas);
  b.title = `${def.libelle} · ${p.plateforme}${p.importante ? " · publication importante" : ""}${p.statut === "publie" ? " · publiée" : ""}${p.note ? " · " + p.note : ""}`;
  return b;
}

// ── Vue semestrielle : 6 mois en vignettes, colonnes lundi, mercredi, vendredi ──
const p2 = n => String(n).padStart(2, "0");
const cle = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const fmtMoisSeul = new Intl.DateTimeFormat("fr-FR", { month: "long" });
const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const debutSemestre = d => new Date(d.getFullYear(), d.getMonth() < 6 ? 0 : 6, 1);
export function titreSemestre(debut) {
  const fin = new Date(debut.getFullYear(), debut.getMonth() + 5, 1);
  const t = `${fmtMoisSeul.format(debut)} à ${fmtMoisSeul.format(fin)} ${debut.getFullYear()}`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}
// parJour : Map "AAAA-MM-JJ" → plages ; options : { surClic(jour, k), estompe(p) }
export function rendreSemestre(conteneur, debut, parJour, { surClic = null, estompe = null } = {}) {
  const auj = cle(new Date());
  const blocs = [];
  for (let i = 0; i < 6; i++) {
    const m = new Date(debut.getFullYear(), debut.getMonth() + i, 1);
    const bloc = el("section", "sm-mois");
    bloc.append(el("h3", "sm-titre", fmtMoisSeul.format(m)));
    const g = el("div", "sm-grille");
    for (const j of ["Lun", "Mer", "Ven"]) g.append(el("div", "sm-js", j));
    const finMois = new Date(m.getFullYear(), m.getMonth() + 1, 0);
    for (let s = new Date(m.getFullYear(), m.getMonth(), 1 - ((m.getDay() + 6) % 7)); s <= finMois; s = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7)) {
      const jours = JOURS_PUBLICATION.map(js => new Date(s.getFullYear(), s.getMonth(), s.getDate() + (js + 6) % 7));
      if (!jours.some(j => j.getMonth() === m.getMonth())) continue;
      for (const j of jours) {
        if (j.getMonth() !== m.getMonth()) { g.append(el("div", "sm-case vide")); continue; }
        const k = cle(j), liste = parJour.get(k) || [];
        const c = el(surClic ? "button" : "div", "sm-case" + (k === auj ? " auj" : ""));
        c.dataset.k = k;
        if (surClic) { c.type = "button"; c.addEventListener("click", () => surClic(j, k)); }
        c.append(el("span", "sm-num", j.getDate()));
        const zone = el("span", "sm-plages");
        for (const p of liste) {
          const def = CATEGORIES[p.categorie] || CATEGORIES.Republication;
          const t = el("span", "sm-plage" + (p.importante ? " importante" : "") + (estompe && estompe(p) ? " estompe" : "") + (p.marque ? " " + p.marque : ""),
            (p.plateforme === "Instagram" ? "IG" : "in") + " " + (def.court || def.libelle.split(" ")[0]));
          t.style.setProperty("--c", def.c); t.style.setProperty("--f", def.f); t.style.setProperty("--t", def.t);
          zone.append(t);
        }
        c.append(zone);
        c.title = fmtJour.format(j) + (liste.length ? " · " + liste.map(p => `${p.plateforme} : ${(CATEGORIES[p.categorie] || {}).libelle || p.categorie}${p.importante ? " (importante)" : ""}${p.note ? " (" + p.note + ")" : ""}`).join(" ; ") : "");
        g.append(c);
      }
    }
    bloc.append(g);
    blocs.push(bloc);
  }
  conteneur.replaceChildren(...blocs);
}

export function rendreLegende(conteneur) {
  const items = Object.values(CATEGORIES).map(def => {
    const s = el("span", "pub-leg"); const pt = el("span", "pt");
    pt.style.background = def.c; s.append(pt, el("span", null, def.libelle)); return s;
  });
  const pfs = el("span", "pub-leg");
  for (const p of Object.keys(PLATEFORMES)) pfs.append(pastillePlateforme(p));
  const imp = el("span", "pub-leg"); imp.append(el("span", "pub-imp", "Importante"), el("span", null, "publication importante"));
  conteneur.replaceChildren(...items, pfs, imp);
}

// ── Prévisionnel / effectif (partagé par le tableau de bord et la page publique) ──
// - prévisionnel : les plages prévues, à leur date, couleur du service prévu ; repère si la
//   publication est sortie un autre jour, par un autre service, ou si la plage passée n'a pas servi ;
// - effectif : les publications publiées, à leur date réelle, couleur du service qui a publié ;
//   repère si elle était prévue un autre jour, pour un autre service, ou hors prévision.
const fmtJM = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const dateDe = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
export function lignesSelonMode(liste, mode, { notes = true } = {}) {
  const auj = cle(new Date());
  const nomCat = c => c === "Republication" ? "republication" : (CATEGORIES[c] || {}).libelle || c;
  if (mode === "effectif") return liste.filter(p => p.statut === "publie").map(p => {
    const jour = p.publie_le || p.jour, n = [];
    let marque = "";
    if (p.prevue === false) { n.push("hors prévision"); marque = "hors-prevision"; }
    else {
      if (p.jour !== jour) { n.push("prévue le " + fmtJM.format(dateDe(p.jour))); marque = "decalee"; }
      if (p.categorie_prevue && p.categorie_prevue !== p.categorie) { n.push("plage " + nomCat(p.categorie_prevue)); marque = marque || "autre-service"; }
    }
    return { ...p, jour, statut: "", note: notes ? n.join(" · ") : "", marque };
  });
  return liste.filter(p => p.prevue !== false).map(p => {
    const n = [];
    let marque = "";
    if (p.statut === "publie") {
      if (p.publie_le && p.publie_le !== p.jour) { n.push("publiée le " + fmtJM.format(dateDe(p.publie_le))); marque = "decalee"; }
      if (p.categorie_prevue && p.categorie !== p.categorie_prevue) { n.push("par " + nomCat(p.categorie)); marque = marque || "autre-service"; }
    } else if (p.jour < auj) { n.push("non utilisée"); marque = "non-utilisee"; }
    return { ...p, categorie: p.categorie_prevue || p.categorie, note: notes ? n.join(" · ") : "", marque };
  });
}
