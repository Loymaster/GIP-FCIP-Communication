// Rapport PDF des publications réseaux (espace administrateur) : même sélection
// et mêmes règles que l'export Excel (assets/js/export-publications.js), mis en
// page pour l'impression A4 portrait : couverture et chiffres clés, graphiques,
// comparaison des services ou respect du calendrier, publications les plus vues,
// liste de toutes les publications avec leur lien (cliquable dans le PDF).
// Le navigateur imprime ou enregistre en PDF (« Enregistrer au format PDF »).

import { indicateurs, situation, etatPlage, SERVICES } from "./export-publications.js?v=20261217c";
import { CATEGORIES } from "./publications-commun.js?v=20261215a";
import { barresVerticales, barresHorizontales } from "./graphiques.js?v=20261217c";

const RACINE = new URL("../../", import.meta.url);
const C_PUBLIEES = "#3563C9", C_PREVUES = "#E08600";   // mêmes couleurs que le tableau de bord
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };
const lireDate = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
// Espace fine insécable (U+202F) des nombres français remplacée par l'espace insécable : la fine manque à la police à l'impression.
const nbsp = f => ({ format: v => f.format(v).replace(/\u202F/g, "\u00A0") });
const fmtNb = nbsp(new Intl.NumberFormat("fr-FR"));
const fmtTaux = nbsp(new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const fmtCompact = nbsp(new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 }));
const fmtLong = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const fmtCourt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
const fmtMoisCourt = new Intl.DateTimeFormat("fr-FR", { month: "short" });
const fmtHorodatage = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const pct = v => v == null ? "–" : fmtTaux.format(v) + " %";
const nb = v => v == null ? "–" : fmtNb.format(Math.round(v));
const libelle = c => (CATEGORIES[c] || { libelle: c }).libelle;
const couleur = c => (CATEGORIES[c] || CATEGORIES.Republication).c;
const dateLongue = k => { const t = fmtLong.format(lireDate(k)); return t.replace(/^1 /, "1er "); };
const extrait = (t, n) => { const s = (t || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s; };

// Périodes des graphiques : mois, ou trimestres au-delà de 18 mois.
function periodes(du, au) {
  const mois = [];
  for (let d = new Date(+du.slice(0, 4), +du.slice(5, 7) - 1, 1); d <= lireDate(au); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) mois.push(d);
  const multiAn = mois[0].getFullYear() !== mois[mois.length - 1].getFullYear();
  if (mois.length <= 18) return mois.map(d => ({
    nom: fmtMoisCourt.format(d).replace(".", "") + (multiAn ? " " + String(d.getFullYear()).slice(2) : ""),
    contient: k => +k.slice(0, 4) === d.getFullYear() && +k.slice(5, 7) === d.getMonth() + 1
  }));
  const tri = [];
  for (const d of mois) {
    const a = d.getFullYear(), t = Math.floor(d.getMonth() / 3);
    if (!tri.some(x => x.a === a && x.t === t)) tri.push({ a, t, nom: `T${t + 1} ${String(a).slice(2)}`, contient: k => +k.slice(0, 4) === a && Math.floor((+k.slice(5, 7) - 1) / 3) === t });
  }
  return tri;
}

function entete(choix) {
  const h = el("header", "rp-entete");
  const rf = el("img", "rp-rf"); rf.src = new URL("assets/img/bloc-republique-francaise.svg", RACINE).href; rf.alt = "République française";
  const gip = el("img", "rp-gip"); gip.src = new URL("assets/img/gip-fcip.svg", RACINE).href; gip.alt = "GIP FCIP Académie de Reims";
  h.append(rf, gip);
  const t = el("div", "rp-titres");
  t.style.setProperty("--svc", choix.service ? couleur(choix.service) : "#154194");
  t.append(el("div", "rp-surtitre", "Bilan des publications sur les réseaux sociaux"),
    el("h1", null, choix.service ? libelle(choix.service) : "Tous les services"),
    el("p", null, `Du ${dateLongue(choix.du)} au ${dateLongue(choix.au)} · ${choix.plateforme || "LinkedIn et Instagram"}`));
  const bloc = el("div", "rp-haut"); bloc.append(h, t);
  return bloc;
}
function carte(valeur, libelleCarte, detail) {
  const d = el("div", "rp-carte");
  d.append(el("b", null, valeur), el("span", null, libelleCarte));
  if (detail) d.append(el("small", null, detail));
  return d;
}
function section(titre, sousTitre, cls = "") {
  const s = el("section", "rp-section " + cls);
  s.append(el("h2", null, titre));
  if (sousTitre) s.append(el("p", "rp-sous", sousTitre));
  return s;
}
function lienVoir(url) {
  if (!url) return el("span", "rp-gris", "–");
  const a = el("a", "rp-lien", "Voir ↗"); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
  return a;
}
function pastille(c) { const s = el("span", "rp-pt"); s.style.background = couleur(c); return s; }

export function construireRapport(z, sel, choix, auj) {
  const { publiees, plages, dernier } = sel;
  const k = indicateurs(publiees, plages, dernier, auj);
  const page1 = el("div", "rp-page");
  page1.append(entete(choix));

  // Chiffres clés
  const cartes = el("div", "rp-cartes");
  cartes.append(
    carte(nb(k.publiees), "publications publiées", k.hors ? `dont ${nb(k.hors)} hors prévision` : k.publiees ? "toutes sur une plage prévue" : null),
    carte(nb(k.impressions), "impressions", `${nb(k.mesurees)} publication${k.mesurees > 1 ? "s" : ""} mesurée${k.mesurees > 1 ? "s" : ""}`),
    carte(nb(k.imprMoy), "impressions par publication", "en moyenne"),
    carte(pct(k.taux_engagement), "taux d'engagement moyen"),
    carte(pct(k.taux_clics), "taux de clics moyen"),
    carte(k.utilisation == null ? "–" : fmtNb.format(Math.round(k.utilisation * 100)) + " %", "des plages passées utilisées",
      `${nb(k.utilisees)} sur ${nb(k.passees)}, hors republications`)
  );
  page1.append(cartes);

  // Graphiques par mois (ou trimestre)
  const per = periodes(choix.du, choix.au), parTri = per.length && per[0].nom.startsWith("T");
  const unite = parTri ? "trimestre" : "mois";
  const imprPer = per.map(p => publiees.filter(x => p.contient(x.date)).reduce((s, x) => s + ((dernier.get(x.id) || {}).impressions || 0), 0));
  const g1 = el("div", "rp-graphe rp-reduit"), g2 = el("div", "rp-graphe rp-reduit");
  page1.append(g1, g2);
  z.replaceChildren(page1);   // les graphiques prennent la largeur réelle de la page
  barresVerticales(g1, {
    titre: `Impressions par ${unite}`, sousTitre: "Somme des derniers relevés des publications sorties dans la période",
    categories: per.map(p => p.nom), series: [{ nom: "impressions", couleur: C_PUBLIEES, valeurs: imprPer }],
    format: v => fmtNb.format(v), formatAxe: v => fmtCompact.format(v), vide: "Aucun relevé de performance sur la période."
  });
  barresVerticales(g2, {
    titre: `Plages prévues et publications par ${unite}`, sousTitre: "Plages attribuées (hors republications) et publications réellement publiées",
    categories: per.map(p => p.nom),
    series: [
      { nom: "plages prévues", couleur: C_PREVUES, valeurs: per.map(p => plages.filter(x => x.service_prevu !== "Republication" && p.contient(x.jour)).length) },
      { nom: "publications", couleur: C_PUBLIEES, valeurs: per.map(p => publiees.filter(x => p.contient(x.date)).length) }
    ],
    format: v => fmtNb.format(v), entiers: true, vide: "Aucune plage ni publication sur la période."
  });

  // Page 2 : services ou calendrier, puis les plus vues
  const page2 = el("div", "rp-page rp-saut");
  z.append(page2);
  if (!choix.service) {
    const s = section("Comparaison des services", "Chaque publication compte pour le service qui l'a publiée ; résultats du dernier relevé.");
    const t = el("table", "rp-table rp-services");
    const tr = el("tr");
    for (const h of ["Service", "Publiées", "Mesurées", "Impressions", "Impr. / publication", "Engagement moyen", "Clics moyen", "Plages utilisées"]) tr.append(el("th", null, h));
    const thead = el("thead"); thead.append(tr);
    const tbody = el("tbody");
    const parSvc = SERVICES.map(c => ({ c, k: indicateurs(publiees.filter(p => p.categorie === c), plages.filter(p => p.service_prevu === c), dernier, auj) }));
    for (const { c, k: ks } of parSvc) {
      const r = el("tr"), th = el("td", "rp-svc"); th.append(pastille(c), libelle(c)); r.append(th);
      for (const v of [nb(ks.publiees), nb(ks.mesurees), nb(ks.impressions), nb(ks.imprMoy), pct(ks.taux_engagement), pct(ks.taux_clics),
        ks.utilisation == null ? "–" : `${fmtNb.format(Math.round(ks.utilisation * 100))} % (${ks.utilisees}/${ks.passees})`]) r.append(el("td", "rp-nb", v));
      tbody.append(r);
    }
    const rt = el("tr", "rp-total"); rt.append(el("td", null, "Ensemble"));
    for (const v of [nb(k.publiees), nb(k.mesurees), nb(k.impressions), nb(k.imprMoy), pct(k.taux_engagement), pct(k.taux_clics),
      k.utilisation == null ? "–" : `${fmtNb.format(Math.round(k.utilisation * 100))} % (${k.utilisees}/${k.passees})`]) rt.append(el("td", "rp-nb", v));
    tbody.append(rt);
    t.append(thead, tbody);
    s.append(t);
    const duo = el("div", "rp-duo"), h1 = el("div", "rp-graphe"), h2 = el("div", "rp-graphe");
    duo.append(h1, h2); s.append(duo);
    page2.append(s);
    const lignes = f => parSvc.filter(x => x.k.publiees).map(x => ({ libelle: libelle(x.c), couleur: couleur(x.c), valeur: f(x.k) })).sort((a, b) => (b.valeur ?? -1) - (a.valeur ?? -1));
    barresHorizontales(h1, { titre: "Publications publiées", lignes: lignes(x => x.publiees), format: v => fmtNb.format(v), vide: "Aucune publication." });
    barresHorizontales(h2, { titre: "Impressions moyennes par publication", lignes: lignes(x => x.imprMoy == null ? null : Math.round(x.imprMoy)), format: v => fmtNb.format(v), vide: "Aucun relevé." });
  } else {
    const s = section("Respect du calendrier", "Publications du service par rapport aux plages prévues, et utilisation des plages qui lui étaient attribuées.");
    const duo = el("div", "rp-duo"), h1 = el("div", "rp-graphe"), h2 = el("div", "rp-graphe");
    duo.append(h1, h2); s.append(duo); page2.append(s);
    const c = couleur(choix.service);
    barresHorizontales(h1, {
      titre: "Publications publiées", sousTitre: `${nb(k.publiees)} au total`,
      lignes: [
        { libelle: "Sur sa plage", valeur: k.surSaPlage, couleur: c },
        { libelle: "Plage d'un autre service", valeur: k.autrePlage, couleur: C_PREVUES },
        { libelle: "Hors prévision", valeur: k.hors, couleur: "#6B7280" }
      ], format: v => fmtNb.format(v), vide: "Aucune publication sur la période."
    });
    const etats = plages.filter(p => p.service_prevu !== "Republication").map(p => etatPlage(p, auj));
    barresHorizontales(h2, {
      titre: "Plages prévues", sousTitre: `${nb(k.plages)} au total`,
      lignes: [
        { libelle: "Utilisées", valeur: etats.filter(e => e === "Utilisée").length, couleur: c },
        { libelle: "Non utilisées", valeur: etats.filter(e => e === "Non utilisée").length, couleur: "#C0392B" },
        { libelle: "À venir", valeur: etats.filter(e => e === "À venir").length, couleur: "#9AA1B2" }
      ], format: v => fmtNb.format(v), vide: "Aucune plage sur la période."
    });
    if (k.decalees) s.append(el("p", "rp-note", `${nb(k.decalees)} publication${k.decalees > 1 ? "s" : ""} sortie${k.decalees > 1 ? "s" : ""} à une autre date que celle de la plage.`));
  }

  // Les plus vues
  const top = publiees.map(p => ({ p, m: dernier.get(p.id) })).filter(x => x.m && x.m.impressions != null)
    .sort((a, b) => b.m.impressions - a.m.impressions).slice(0, 5);
  const st = section(`Les ${top.length > 1 ? top.length + " " : ""}publications les plus vues`, "Classées par impressions (dernier relevé).", "rp-insecable");
  if (!top.length) st.append(el("p", "rp-gris", "Aucun relevé de performance sur la période."));
  const liste = el("ol", "rp-top");
  for (const { p, m } of top) {
    const li = el("li");
    const tete = el("div", "rp-top-tete");
    tete.append(el("span", "rp-top-date", fmtCourt.format(lireDate(p.date))));
    if (!choix.service) { const s = el("span", "rp-top-svc"); s.append(pastille(p.categorie), libelle(p.categorie)); tete.append(s); }
    tete.append(el("span", "rp-top-pf", p.plateforme), lienVoir(p.lien));
    const chiffres = el("div", "rp-top-chiffres");
    chiffres.append(el("span", null, `${nb(m.impressions)} impressions`), el("span", null, `engagement ${pct(m.taux_engagement)}`),
      el("span", null, `${nb(m.reactions)} réactions`), el("span", null, `${nb(m.clics)} clics`));
    li.append(tete, el("p", null, extrait(p.texte, 170) || "(texte non renseigné)"), chiffres);
    liste.append(li);
  }
  if (top.length) st.append(liste);
  page2.append(st);

  // Toutes les publications
  const page3 = el("div", "rp-page");   // la liste suit, sur la page en cours
  const sl = section("Toutes les publications", `${nb(publiees.length)} publication${publiees.length > 1 ? "s" : ""}, de la plus ancienne à la plus récente. Résultats du dernier relevé.`);
  if (!publiees.length) sl.append(el("p", "rp-gris", "Aucune publication sur la période."));
  else {
    const t = el("table", "rp-table rp-liste");
    const tr = el("tr");
    for (const [h, c] of [["Date", "c-date"], ...(choix.service ? [] : [["Service", "c-svc"]]), ["Publication", "c-texte"], ["Impressions", "c-impr"], ["Engagement", "c-eng"], ["Clics", "c-clics"], ["Lien", "c-lien"]]) tr.append(el("th", c, h));
    const thead = el("thead"); thead.append(tr);
    const tbody = el("tbody");
    for (const p of publiees) {
      const m = dernier.get(p.id), r = el("tr");
      const d = el("td", "rp-date"); d.append(el("b", null, fmtCourt.format(lireDate(p.date))), el("small", null, p.plateforme)); r.append(d);
      if (!choix.service) { const s = el("td", "rp-svc"); s.append(pastille(p.categorie), libelle(p.categorie)); r.append(s); }
      const tx = el("td", "rp-texte"); tx.append(el("span", null, extrait(p.texte, 150) || "(texte non renseigné)"));
      const sit = situation(p); if (sit !== "Sur sa plage") tx.append(el("small", null, sit));
      r.append(tx);
      r.append(el("td", "rp-nb", m ? nb(m.impressions) : "–"), el("td", "rp-nb", m ? pct(m.taux_engagement) : "–"), el("td", "rp-nb", m ? nb(m.clics) : "–"));
      const tl = el("td", "rp-nb"); tl.append(lienVoir(p.lien)); r.append(tl);
      tbody.append(r);
    }
    t.append(thead, tbody);
    sl.append(t);
  }
  page3.append(sl);
  const meth = el("section", "rp-methode");
  meth.append(el("h3", null, "Méthode"));
  const ul = el("ul");
  for (const l of [
    "Une publication compte pour le service qui l'a publiée, à sa date réelle de publication.",
    "Une plage prévue compte pour le service à qui elle était attribuée, à sa date prévue ; les plages « Republication / plage mobilisable » ne sont pas comptées. Une plage passée est utilisée si une publication y a été faite.",
    "Résultats : dernier relevé connu de chaque publication. Taux moyens : moyenne simple des taux des publications mesurées.",
    `Rapport établi le ${fmtHorodatage.format(new Date())} par le service communication du GIP FCIP de l'académie de Reims.`
  ]) ul.append(el("li", null, l));
  meth.append(ul);
  page3.append(meth);
  z.append(page3);
}

// Construit le rapport puis ouvre la fenêtre d'impression du navigateur.
export async function imprimerRapport(sel, choix, auj) {
  let z = document.getElementById("rapport");
  if (!z) { z = el("div"); z.id = "rapport"; document.body.append(z); }
  z.className = "rp-construction";
  construireRapport(z, sel, choix, auj);
  let st = document.getElementById("rapport-page");
  if (!st) { st = el("style"); st.id = "rapport-page"; document.head.append(st); }
  st.textContent = "@page { size: A4 portrait; margin: 12mm 12mm 14mm; }";
  const titre = document.title;
  document.title = `Bilan publications ${choix.service ? libelle(choix.service) : "tous services"} ${choix.du} au ${choix.au}`;
  const imgs = [...z.querySelectorAll("img")].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })).filter(Boolean);
  await Promise.all(imgs);
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  z.className = "";
  document.body.classList.add("rapport-actif");
  const fin = () => { document.body.classList.remove("rapport-actif"); document.title = titre; st.textContent = ""; removeEventListener("afterprint", fin); };
  addEventListener("afterprint", fin);
  setTimeout(() => print(), 50);
}
