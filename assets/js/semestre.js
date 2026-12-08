// Calendrier des publications au format du service communication : un
// semestre (6 mois sur 2 rangées de 3), jours de publication lundi, mercredi
// et vendredi, case colorée selon la catégorie de la légende, pastille de
// plateforme (LinkedIn, Instagram), numéro rouge souligné pour une
// publication importante. Partagé par le tableau de bord et la page publique.

export const CATEGORIES = {
  "DAVA/DABM":     { fond: "#E8736F", texte: "#1C2541", libelle: "DAVA / DABM" },
  "PMSG":          { fond: "#86E3E6", texte: "#1C2541", libelle: "PMSG" },
  "CAFOC":         { fond: "#FFF2CC", texte: "#1C2541", libelle: "CAFOC" },
  "PEI":           { fond: "#BDD7EE", texte: "#1C2541", libelle: "PEI" },
  "CFA-A":         { fond: "#C39BE0", texte: "#1C2541", libelle: "CFA-A" },
  "GIP FCIP":      { fond: "#3D3D8F", texte: "#FFFFFF", libelle: "GIP FCIP" },
  "Republication": { fond: "#D9D9D9", texte: "#1C2541", libelle: "Republication / plage mobilisable" },
};
export const PLATEFORMES = {
  LinkedIn:  { court: "LinkedIn",  couleur: "#0A66C2" },
  Instagram: { court: "Instagram", couleur: "#C13584" },
};
const JOURS = [[1, "L", "lundi"], [3, "Me", "mercredi"], [5, "V", "vendredi"]];

const p2 = n => String(n).padStart(2, "0");
export const cle = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const lireDate = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long" });
export const fmtJourLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

// Premier mois du semestre contenant la date (janvier ou juillet).
export function semestreDe(d) { return new Date(d.getFullYear(), d.getMonth() < 6 ? 0 : 6, 1); }
export function decalerSemestre(debut, delta) { return new Date(debut.getFullYear(), debut.getMonth() + 6 * delta, 1); }
export function bornesSemestre(debut) {
  return { du: cle(debut), au: cle(new Date(debut.getFullYear(), debut.getMonth() + 6, 0)) };
}
export function titreSemestre(debut) {
  const fin = new Date(debut.getFullYear(), debut.getMonth() + 5, 1);
  const t = `${fmtMois.format(debut)} à ${fmtMois.format(fin)} ${debut.getFullYear()}`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function pastille(plateforme) {
  const def = PLATEFORMES[plateforme] || PLATEFORMES.LinkedIn;
  const s = el("span", "pf", def.court);
  s.style.setProperty("--pf", def.couleur);
  return s;
}

// options : { entrees, plateforme ("" = toutes), miseEnAvant (catégorie ou ""), surClic(jour, k) }
export function rendreSemestre(conteneur, debut, options) {
  const { entrees = [], plateforme = "", miseEnAvant = "", surClic = null } = options || {};
  const ordre = Object.keys(PLATEFORMES);
  const parJour = new Map();
  for (const e of entrees) {
    if (plateforme && e.plateforme !== plateforme) continue;
    if (!parJour.has(e.jour)) parJour.set(e.jour, []);
    parJour.get(e.jour).push(e);
  }
  for (const l of parJour.values()) l.sort((a, b) => ordre.indexOf(a.plateforme) - ordre.indexOf(b.plateforme));
  const auj = cle(new Date());

  const mois = [];
  for (let i = 0; i < 6; i++) {
    const m = new Date(debut.getFullYear(), debut.getMonth() + i, 1);
    const bloc = el("section", "sem-mois" + (i % 3 === 1 ? " orange" : ""));
    const titre = el("h3", "sem-titre", fmtMois.format(m));
    bloc.append(titre);
    const table = el("table", "sem-table");
    table.setAttribute("aria-label", fmtMois.format(m) + " " + m.getFullYear());
    const tete = el("tr");
    for (const [, court, long] of JOURS) {
      const th = el("th", null, court); th.scope = "col"; th.title = long; tete.append(th);
    }
    const thead = el("thead"); thead.append(tete); table.append(thead);
    const tbody = el("tbody");

    // Semaines du mois qui contiennent au moins un lundi, mercredi ou vendredi du mois.
    const dernier = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const lundi0 = new Date(m.getFullYear(), m.getMonth(), 1 - ((m.getDay() + 6) % 7));
    const finMois = new Date(m.getFullYear(), m.getMonth(), dernier);
    for (let s = lundi0; s <= finMois; s = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7)) {
      const jours = JOURS.map(([js]) => new Date(s.getFullYear(), s.getMonth(), s.getDate() + js - 1));
      if (!jours.some(j => j.getMonth() === m.getMonth())) continue;
      const tr = el("tr");
      jours.forEach((j, n) => {
        const td = el("td", n === 1 ? "col-me" : n === 2 ? "col-v" : null);
        if (j.getMonth() !== m.getMonth()) { tr.append(td); return; }
        const k = cle(j);
        const liste = parJour.get(k) || [];
        const c = el(surClic ? "button" : "div", "sem-case");
        if (surClic) { c.type = "button"; c.addEventListener("click", () => surClic(j, k)); }
        const cats = liste.map(e => CATEGORIES[e.categorie] || CATEGORIES.Republication);
        if (cats.length === 1) {
          c.style.background = cats[0].fond; c.style.color = cats[0].texte;
        } else if (cats.length > 1) {
          c.style.background = `linear-gradient(90deg, ${cats[0].fond} 50%, ${cats[1].fond} 50%)`;
          c.classList.add("double");
        }
        if (cats.some(x => x.texte === "#FFFFFF") && cats.length === 1) c.classList.add("fonce");
        if (liste.some(e => e.importante)) c.classList.add("importante");
        if (k === auj) { c.classList.add("auj"); c.setAttribute("aria-current", "date"); }
        if (miseEnAvant && liste.length && !liste.some(e => e.categorie === miseEnAvant)) c.classList.add("estompe");
        if (miseEnAvant && !liste.length) c.classList.add("estompe");
        c.append(el("span", "num", j.getDate()));
        if (liste.length) {
          const pfs = el("span", "pfs");
          for (const e of liste) pfs.append(pastille(e.plateforme));
          c.append(pfs);
        }
        const desc = liste.map(e => `${e.plateforme} : ${(CATEGORIES[e.categorie] || {}).libelle || e.categorie}${e.importante ? ", publication importante" : ""}`);
        const lib = fmtJourLong.format(j) + (desc.length ? " · " + desc.join(" ; ") : " · aucune publication");
        c.title = lib; c.setAttribute("aria-label", lib);
        td.append(c); tr.append(td);
      });
      tbody.append(tr);
    }
    table.append(tbody);
    bloc.append(table);
    mois.push(bloc);
  }
  conteneur.replaceChildren(...mois);
}

export function rendreLegende(conteneur) {
  const cases = el("div", "sem-leg-cases");
  for (const [k, def] of Object.entries(CATEGORIES)) {
    if (k === "Republication") continue;
    const s = el("span", "sem-leg-case", def.libelle);
    s.style.background = def.fond; s.style.color = def.texte;
    cases.append(s);
  }
  const bas = el("div", "sem-leg-bas");
  bas.append(el("span", "sem-leg-imp", "Publication importante"));
  const rep = el("span", "sem-leg-rep", CATEGORIES.Republication.libelle);
  rep.style.background = CATEGORIES.Republication.fond;
  bas.append(rep);
  const pfs = el("span", "sem-leg-pfs");
  for (const p of Object.keys(PLATEFORMES)) pfs.append(pastille(p));
  bas.append(pfs);
  conteneur.replaceChildren(el("div", "sem-leg-titre", "Légende"), cases, bas);
}
