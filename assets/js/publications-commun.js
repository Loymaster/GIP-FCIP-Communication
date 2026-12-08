// Calendrier des publications : couleurs des plages (charte GIP FCIP pour
// CAFOC, PEI et GIP FCIP ; couleurs hors charte pour DAVA/DABM, PMSG et CFA,
// choix de Loïs du 2026-12-08), pastilles de plateforme et repère
// « publication importante ». Partagé par le tableau de bord et la page publique.

export const CATEGORIES = {
  "CAFOC":         { libelle: "CAFOC",       c: "#F39200", t: "#8A4F00", f: "#FDF0DC" },  // orange de la charte
  "DAVA/DABM":     { libelle: "DAVA / DABM", c: "#B3261E", t: "#B3261E", f: "#FCE8E6" },  // rouge brique, hors charte
  "PMSG":          { libelle: "PMSG",        c: "#0F7B6C", t: "#0F7B6C", f: "#E0F3EF" },  // vert sarcelle, hors charte
  "PEI":           { libelle: "PEI",         c: "#5BC1DC", t: "#1F6E85", f: "#E3F4FA" },  // bleu clair de la charte
  "CFA-A":         { libelle: "CFA",         c: "#7B3FB5", t: "#7B3FB5", f: "#F1E8FA" },  // violet, hors charte
  "GIP FCIP":      { libelle: "GIP FCIP",    c: "#154194", t: "#154194", f: "#E6ECF8" },  // bleu foncé de la charte
  "Republication": { libelle: "Republication / plage mobilisable", c: "#6B7280", t: "#4B5161", f: "#F0F1F4" },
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
  const b = el(bouton ? "button" : "div", "pub" + (p.importante ? " importante" : "") + (estompe ? " estompe" : ""));
  if (bouton) b.type = "button";
  b.style.setProperty("--c", def.c); b.style.setProperty("--t", def.t); b.style.setProperty("--f", def.f);
  const bas = el("span", "pub-bas");
  bas.append(pastillePlateforme(p.plateforme));
  if (p.importante) bas.append(el("span", "pub-imp", "Importante"));
  b.append(el("span", "pub-service", def.libelle), bas);
  b.title = `${def.libelle} · ${p.plateforme}${p.importante ? " · publication importante" : ""}`;
  return b;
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
