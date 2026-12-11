// Impressions du calendrier des publications (page publique, mode prévisionnel) :
// - calendrier semestriel, portrait A4 (avec les règles de publication) ou paysage A4 / A3
//   (affichage), mis en page comme les calendriers Word du service communication ;
// - « Les publications de mon service » : échéancier des dates du ou des services choisis,
//   avec le nombre de jours restants au moment de l'impression.
// Le navigateur imprime ou enregistre en PDF (« Enregistrer au format PDF »).

import { CATEGORIES } from "./publications-commun.js?v=20261211n";

const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };
const p2 = n => String(n).padStart(2, "0");
const cle = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const lireDate = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long" });
const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fmtCourt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
const majuscule = t => t.charAt(0).toUpperCase() + t.slice(1);
const LETTRES = { 1: "L", 2: "Ma", 3: "Me", 4: "J", 5: "V", 6: "S", 0: "D" };
const RACINE = new URL("../../", import.meta.url);   // racine du site, pour les logos

// Teinte d'impression : couleur du service mêlée de blanc (lisible, proche des calendriers Word) ;
// GIP FCIP en aplat foncé, texte blanc, comme sur l'original.
function teinte(hex, part) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = v => Math.round(v * part + 255 * (1 - part));
  return `rgb(${m(r)}, ${m(g)}, ${m(b)})`;
}
function couleurs(cat) {
  const def = CATEGORIES[cat] || CATEGORIES.Republication;
  if (cat === "GIP FCIP") return { fond: def.c, texte: "#fff" };
  if (cat === "Republication") return { fond: "#D9D9D9", texte: "#1C2541" };
  return { fond: teinte(def.c, 0.5), texte: "#1C2541" };
}

export const REGLES_PAR_DEFAUT = [
  "Chaque service publie sur LinkedIn le jour de sa plage (lundi et vendredi). Le mercredi est réservé aux republications ou mobilisable selon l'actualité.",
  "Les dates soulignées en rouge sont des publications importantes : à préparer en priorité avec le service communication.",
  "Transmettez votre contenu (texte, visuel, liens, mentions) au service communication avant la date de votre plage.",
  "Pour échanger ou libérer une plage, prévenez le service communication.",
  "Pour plus d'informations, consultez la charte éditoriale du GIP FCIP."
].join("\n");

function zone() {
  let z = document.getElementById("impression");
  if (!z) { z = el("div"); z.id = "impression"; document.body.append(z); }
  z.className = "";
  return z;
}
function lancer(page, classe) {
  let st = document.getElementById("impression-page");
  if (!st) { st = el("style"); st.id = "impression-page"; document.head.append(st); }
  st.textContent = `@page { size: ${page}; margin: 9mm; }`;
  const z = document.getElementById("impression");
  z.className = classe;
  document.body.classList.add("impression-active");
  const fin = () => { document.body.classList.remove("impression-active"); removeEventListener("afterprint", fin); };
  addEventListener("afterprint", fin);
  // Laisse les logos se charger avant l'impression.
  const imgs = [...z.querySelectorAll("img")].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })).filter(Boolean);
  Promise.all(imgs).then(() => setTimeout(() => print(), 50));
}

function entete(titre, sousTitre) {
  const h = el("header", "imp-entete");
  const rf = el("img", "imp-rf"); rf.src = new URL("assets/img/bloc-republique-francaise.svg", RACINE).href; rf.alt = "République française";
  const gip = el("img", "imp-gip"); gip.src = new URL("assets/img/gip-fcip.svg", RACINE).href; gip.alt = "GIP FCIP";
  const t = el("div", "imp-titres");
  t.append(el("h1", null, titre), el("p", null, sousTitre));
  h.append(rf, t, gip);
  return h;
}
function pied(texte) {
  const f = el("footer", "imp-pied");
  const l = el("div", "imp-pied-ligne");
  l.append(el("span", null, "Service Communication"), el("span", null, "Màj le " + fmtCourt.format(new Date())));
  f.append(el("div", "imp-filet"), l);
  if (texte) f.append(el("p", null, texte));
  return f;
}
function legende() {
  const l = el("div", "imp-legende");
  l.append(el("span", "imp-legende-titre", "Légende"));
  const rang = el("div", "imp-legende-services");
  for (const c of Object.keys(CATEGORIES).filter(c => c !== "Republication")) {
    const { fond, texte } = couleurs(c);
    const s = el("span", null, CATEGORIES[c].libelle); s.style.background = fond; s.style.color = texte;
    rang.append(s);
  }
  const bas = el("div", "imp-legende-bas");
  bas.append(el("span", "imp-importante", "Publication importante"));
  const r = el("span", "imp-republi", CATEGORIES.Republication.libelle); r.style.background = couleurs("Republication").fond;
  bas.append(r);
  l.append(rang, bas);
  return l;
}

// plages : lignes prévues de la plateforme (categorie = service prévu, importante).
export function imprimerSemestre({ debut, plages, plateforme, orientation, format, regles }) {
  const z = zone();
  const parJour = new Map(plages.map(p => [p.jour, p]));
  const fin = new Date(debut.getFullYear(), debut.getMonth() + 5, 1);
  const sous = `${majuscule(fmtMois.format(debut))} à ${majuscule(fmtMois.format(fin))} ${debut.getFullYear()}`;
  // Colonnes : lundi, mercredi, vendredi, plus tout autre jour qui porte une plage dans le semestre.
  const js = new Set([1, 3, 5]);
  for (const p of plages) js.add(lireDate(p.jour).getDay());
  const colonnes = [1, 2, 3, 4, 5, 6, 0].filter(j => js.has(j));
  const feuille = el("div", "imp-feuille");
  feuille.append(entete(`Calendrier de publications - ${plateforme}`, sous));
  const grille = el("div", "imp-mois-grille");
  for (let i = 0; i < 6; i++) {
    const m = new Date(debut.getFullYear(), debut.getMonth() + i, 1);
    const bloc = el("section", "imp-mois");
    const h = el("h2", null, fmtMois.format(m).toUpperCase());
    h.style.background = i % 3 === 1 ? "#F39200" : "#3D3F91";   // en-têtes marine / orange, comme l'original
    bloc.append(h);
    const t = el("table");
    const tr0 = el("tr");
    for (const j of colonnes) tr0.append(el("th", null, LETTRES[j]));
    t.append(tr0);
    const finMois = new Date(m.getFullYear(), m.getMonth() + 1, 0);
    let lignes = 0;
    for (let s = new Date(m.getFullYear(), m.getMonth(), 1 - ((m.getDay() + 6) % 7)); s <= finMois; s = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7)) {
      const jours = colonnes.map(j => new Date(s.getFullYear(), s.getMonth(), s.getDate() + (j + 6) % 7));
      if (!jours.some(j => j.getMonth() === m.getMonth())) continue;
      const tr = el("tr");
      for (const j of jours) {
        const td = el("td");
        if (j.getMonth() === m.getMonth()) {
          const p = parJour.get(cle(j));
          const n = el("span", null, j.getDate());
          if (p) {
            const { fond, texte } = couleurs(p.categorie);
            td.style.background = fond; td.style.color = texte;
            td.title = (CATEGORIES[p.categorie] || {}).libelle || p.categorie;
            if (p.importante) n.className = "imp-imp" + (texte === "#fff" ? " sur-fonce" : "");
          }
          td.append(n);
        }
        tr.append(td);
      }
      t.append(tr); lignes++;
    }
    for (; lignes < 6; lignes++) { const tr = el("tr", "imp-vide"); for (const _ of colonnes) tr.append(el("td")); t.append(tr); }
    bloc.append(t);
    grille.append(bloc);
  }
  feuille.append(grille, legende());
  if (orientation === "portrait" && regles && regles.trim()) {
    const r = el("section", "imp-regles");
    r.append(el("h2", null, "Règles de publication"));
    const ul = el("ul");
    for (const l of regles.split("\n").map(x => x.trim()).filter(Boolean)) ul.append(el("li", null, l.replace(/^[-•]\s*/, "")));
    r.append(ul);
    feuille.append(r);
  }
  feuille.append(pied(orientation === "portrait" ? "" : "Pour plus d'informations sur le fonctionnement des publications, merci de consulter la charte éditoriale du GIP FCIP."));
  z.replaceChildren(feuille);
  const portrait = orientation === "portrait";
  lancer(`${format === "A3" ? "A3" : "A4"} ${portrait ? "portrait" : "landscape"}`, `imp-semestre ${portrait ? "imp-portrait" : "imp-paysage"} ${format === "A3" ? "imp-a3" : ""}`);
}

// lignes : plages prévues des services choisis, triées par date.
export function imprimerEcheancier({ lignes, services, du, au }) {
  const z = zone();
  const auj = lireDate(cle(new Date()));
  const noms = services.map(c => (CATEGORIES[c] || {}).libelle || c);
  const feuille = el("div", "imp-feuille");
  feuille.append(entete(`Les publications ${noms.length > 1 ? "de mes services" : "de mon service"}`,
    `${noms.join(", ")} · du ${fmtCourt.format(lireDate(du))} au ${fmtCourt.format(lireDate(au))}`));
  const info = el("p", "imp-info", `Échéancier imprimé le ${fmtJour.format(new Date())} : nombre de jours restants à cette date.`);
  feuille.append(info);
  if (!lignes.length) feuille.append(el("p", "imp-info", "Aucune plage prévue pour ce choix sur cette période."));
  else {
    const t = el("table", "imp-echeancier");
    const tr0 = el("tr");
    for (const h of ["Date", "Service", "Plateforme", "", "Jours restants", "Fait"]) tr0.append(el("th", null, h));
    const thead = el("thead"); thead.append(tr0);
    const tbody = el("tbody");
    for (const p of lignes) {
      const d = lireDate(p.jour), n = Math.round((d - auj) / 864e5);
      const tr = el("tr", p.importante ? "imp-ligne-imp" : null);
      tr.append(el("td", "imp-date", majuscule(fmtJour.format(d))));
      const ts = el("td"); const pt = el("span", "imp-pt"); const { fond } = couleurs(p.categorie);
      pt.style.background = fond; ts.append(pt, (CATEGORIES[p.categorie] || {}).libelle || p.categorie); tr.append(ts);
      tr.append(el("td", null, p.plateforme));
      tr.append(el("td", "imp-marque", p.importante ? "Importante" : ""));
      tr.append(el("td", "imp-restant", n < 0 ? "Passée" : n === 0 ? "Aujourd'hui" : n === 1 ? "Demain" : `J-${n}`));
      tr.append(el("td", "imp-case", "☐"));
      tbody.append(tr);
    }
    t.append(thead, tbody);
    feuille.append(t);
  }
  feuille.append(pied("Pour échanger ou libérer une plage, prévenez le service communication."));
  z.replaceChildren(feuille);
  lancer("A4 portrait", "imp-echeance");
}
