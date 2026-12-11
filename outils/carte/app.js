/* Cartes de l'académie de Reims : générateur de cartes des sites GRETA.
   Rendu en SVG (unités de la carte), export SVG ou PNG, cartes enregistrées dans le navigateur. */
import { FORMES, VILLES, geoVersCarte } from "./donnees.js?v=20261209a";

const $ = (id) => document.getElementById(id);
const clone = (o) => JSON.parse(JSON.stringify(o));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n1 = (v) => Math.round(v * 10) / 10;

/* ---------- Données fixes ---------- */
const DEPS = [
  { id: "ardennes", nom: "Ardennes", greta: "ardennes", lx: 212, ly: 172 },
  { id: "marne", nom: "Marne", greta: "marne", lx: 168, ly: 400 },
  { id: "aube", nom: "Aube", greta: "sud", lx: 136, ly: 596 },
  { id: "haute-marne", nom: "Haute-Marne", greta: "sud", lx: 374, ly: 624 },
];
const DEP = Object.fromEntries(DEPS.map((d) => [d.id, d]));
const GRETAS = [
  { id: "ardennes", nom: "GRETA des Ardennes", titre: ["GRETA", "des", "ARDENNES"], deps: ["ardennes"] },
  { id: "marne", nom: "GRETA de la Marne", titre: ["GRETA", "de la", "MARNE"], deps: ["marne"] },
  { id: "sud", nom: "GRETA Sud Champagne", titre: ["GRETA", "SUD", "CHAMPAGNE"], deps: ["aube", "haute-marne"] },
];
const GRETA = Object.fromEntries(GRETAS.map((g) => [g.id, g]));

const THEMES = {
  origine: {
    deps: {
      ardennes: { t: "degrade", c1: "#259086", c2: "#5BDC9A", n: "#5CE5D5" },
      marne: { t: "degrade", c1: "#1C5390", c2: "#5BCDDC", n: "#5BCFE0" },
      aube: { t: "degrade", c1: "#3A2290", c2: "#4637AB", n: "#7B55E6" },
      "haute-marne": { t: "degrade", c1: "#4231A3", c2: "#5B5DDC", n: "#A693F2" },
    },
    gretas: { ardennes: "#006837", marne: "#312783", sud: "#F39207" },
    contour: "#FFFFFF", couleurVilles: "greta",
  },
  clair: {
    deps: {
      ardennes: { t: "aplat", c1: "#CDEBF4", c2: "#E3F4FA", n: "#1F6E85" },
      marne: { t: "aplat", c1: "#D3DEF3", c2: "#E6ECF8", n: "#154194" },
      aube: { t: "aplat", c1: "#FBE3BF", c2: "#FDF0DC", n: "#8A4F00" },
      "haute-marne": { t: "aplat", c1: "#FDEFD9", c2: "#FDF0DC", n: "#8A4F00" },
    },
    gretas: { ardennes: "#1F6E85", marne: "#154194", sud: "#D97F00" },
    contour: "#FFFFFF", couleurVilles: "greta",
  },
  bleu: {
    deps: {
      ardennes: { t: "degrade", c1: "#5BC1DC", c2: "#9ED8EA", n: "#FFFFFF" },
      marne: { t: "degrade", c1: "#154194", c2: "#3D6BC4", n: "#FFFFFF" },
      aube: { t: "degrade", c1: "#0F3478", c2: "#154194", n: "#FFFFFF" },
      "haute-marne": { t: "degrade", c1: "#3D6BC4", c2: "#7C9FDF", n: "#FFFFFF" },
    },
    gretas: { ardennes: "#F39200", marne: "#F39200", sud: "#F39200" },
    contour: "#FFFFFF", couleurVilles: "fixe", cVilles: "#154194",
  },
  gris: {
    deps: {
      ardennes: { t: "aplat", c1: "#D9DCE6", c2: "#E3E5F1", n: "#5A5E67" },
      marne: { t: "aplat", c1: "#C9CDDA", c2: "#E3E5F1", n: "#5A5E67" },
      aube: { t: "aplat", c1: "#E3E5F1", c2: "#F3F4FA", n: "#5A5E67" },
      "haute-marne": { t: "aplat", c1: "#CFD3E0", c2: "#E3E5F1", n: "#5A5E67" },
    },
    gretas: { ardennes: "#1F6E85", marne: "#154194", sud: "#D97F00" },
    contour: "#FFFFFF", couleurVilles: "greta",
  },
};

/* ---------- Géométrie des départements ---------- */
const GEO = {};
for (const d of DEPS) {
  const nums = FORMES[d.id].match(/-?\d+(?:\.\d+)?/g).map(Number);
  const pts = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  GEO[d.id] = { pts, x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys), path: new Path2D(FORMES[d.id]) };
}
const ctxTest = document.createElement("canvas").getContext("2d");
function depDuPoint(x, y) {
  for (const d of DEPS) if (ctxTest.isPointInPath(GEO[d.id].path, x, y)) return d.id;
  return null;
}
/* Bord droit des départements affichés dans une bande horizontale. */
function bordDroit(deps, yA, yB) {
  let m = -Infinity;
  for (const id of deps) for (const [x, y] of GEO[id].pts) if (y >= yA && y <= yB && x > m) m = x;
  return m;
}

/* ---------- Mesure du texte ---------- */
const ctxMesure = document.createElement("canvas").getContext("2d");
function largeur(txt, taille, graisse = 700, espacement = 0) {
  ctxMesure.font = `${graisse} ${taille}px Marianne, Arial, sans-serif`;
  return ctxMesure.measureText(txt).width + espacement * taille * Math.max(0, [...txt].length - 1);
}

/* ---------- Réglages ---------- */
function reglagesDefaut() {
  const t = THEMES.origine;
  return {
    version: 1,
    perimetre: "academie", selGretas: GRETAS.map((g) => g.id), selDeps: DEPS.map((d) => d.id), hors: "masque",
    villes: Object.fromEntries(VILLES.map((v) => [v.id, { on: true, libelle: v.libelle, pos: v.pos }])),
    lieux: [],
    theme: "origine", deps: clone(t.deps), gretas: clone(t.gretas), contour: t.contour, contourEp: 1.5,
    fond: "transparent", cFond: "#F3F4FA",
    villesMode: "colonne", tailleVilles: 16, couleurVilles: "greta", cVilles: "#1A2444", halo: true, cHalo: "#FFFFFF",
    ecartColonne: 0, titresGreta: true, legende: true, rayon: 6,
    nomsDeps: true, tailleDeps: 22, posDeps: {}, titre: "", cTitre: "#154194", tailleTitre: 28,
  };
}
function normaliser(r) {
  const d = reglagesDefaut();
  const o = Object.assign(d, r || {});
  o.villes = Object.assign(reglagesDefaut().villes, (r && r.villes) || {});
  o.deps = Object.assign(clone(THEMES.origine.deps), (r && r.deps) || {});
  o.gretas = Object.assign(clone(THEMES.origine.gretas), (r && r.gretas) || {});
  o.lieux = Array.isArray(o.lieux) ? o.lieux : [];
  o.posDeps = o.posDeps && typeof o.posDeps === "object" ? o.posDeps : {};
  for (const l of o.lieux) if (!o.villes[l.id]) o.villes[l.id] = { on: true, libelle: l.nom, pos: "droite" };
  return o;
}

let R = reglagesDefaut();
let courant = { id: null, nom: "" };

function depsActifs() {
  if (R.perimetre === "greta") return DEPS.map((d) => d.id).filter((id) => R.selGretas.includes(DEP[id].greta));
  if (R.perimetre === "departement") return DEPS.map((d) => d.id).filter((id) => R.selDeps.includes(id));
  return DEPS.map((d) => d.id);
}
function toutesVilles() {
  const l = R.lieux.map((p) => ({ id: p.id, nom: p.nom, dep: p.dep, x: p.x, y: p.y, perso: true }));
  return [...VILLES, ...l].sort((a, b) => a.y - b.y);
}
function villesVisibles() {
  const deps = depsActifs();
  return toutesVilles().filter((v) => deps.includes(v.dep) && R.villes[v.id] && R.villes[v.id].on);
}
const posDep = (id) => (R.posDeps && R.posDeps[id]) || [DEP[id].lx, DEP[id].ly];
const gretaDe = (v) => DEP[v.dep].greta;
const couleurTexte = (gid) => (R.couleurVilles === "fixe" ? R.cVilles : R.gretas[gid]);

/* ---------- Rendu SVG ---------- */
function construire(polices = "") {
  const deps = depsActifs();
  const contexte = R.hors === "grise" ? DEPS.map((d) => d.id).filter((id) => !deps.includes(id)) : [];
  const dessines = [...deps, ...contexte];
  const boite = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  const etend = (x1, y1, x2, y2) => {
    boite.x1 = Math.min(boite.x1, x1); boite.y1 = Math.min(boite.y1, y1);
    boite.x2 = Math.max(boite.x2, x2); boite.y2 = Math.max(boite.y2, y2);
  };
  const carte = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  for (const id of dessines) {
    const g = GEO[id];
    carte.x1 = Math.min(carte.x1, g.x1); carte.y1 = Math.min(carte.y1, g.y1);
    carte.x2 = Math.max(carte.x2, g.x2); carte.y2 = Math.max(carte.y2, g.y2);
  }
  if (!dessines.length) Object.assign(carte, { x1: 0, y1: 0, x2: 100, y2: 100 });
  etend(carte.x1 - R.contourEp, carte.y1 - R.contourEp, carte.x2 + R.contourEp, carte.y2 + R.contourEp);

  const defs = [], fonds = [], traits = [], points = [], textes = [];
  /* Départements */
  for (const id of dessines) {
    const c = R.deps[id];
    let fill;
    if (contexte.includes(id)) fill = "#E3E5F1";
    else if (c.t === "degrade") {
      defs.push(`<linearGradient id="g-${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c.c1}"/><stop offset="1" stop-color="${c.c2}"/></linearGradient>`);
      fill = `url(#g-${id})`;
    } else fill = c.c1;
    fonds.push(`<path d="${FORMES[id]}" fill="${fill}"${R.contourEp > 0 ? ` stroke="${R.contour}" stroke-width="${R.contourEp}" stroke-linejoin="round"` : ""}/>`);
  }
  /* Noms des départements */
  if (R.nomsDeps) {
    const t = R.tailleDeps;
    for (const id of deps) {
      const [lx, ly] = posDep(id), txt = DEP[id].nom.toUpperCase(), w = largeur(txt, t, 800, 0.04);
      textes.push(`<text data-dep="${id}" x="${lx}" y="${n1(ly + t * 0.36)}" text-anchor="middle" font-weight="800" font-size="${t}" letter-spacing="${n1(t * 0.04)}" fill="${R.deps[id].n}">${esc(txt)}</text>`);
      etend(lx - w / 2, ly - t * 0.5, lx + w / 2, ly + t * 0.5);
    }
  }

  const villes = villesVisibles();
  const fs = R.tailleVilles, r = R.rayon;
  const traitEp = n1(Math.max(0.8, fs * 0.075));

  if (R.villesMode === "colonne" && villes.length) {
    /* Groupes de GRETA, du nord au sud */
    const groupes = GRETAS.map((g) => ({ g, v: villes.filter((v) => gretaDe(v) === g.id) })).filter((x) => x.v.length);
    groupes.sort((a, b) => Math.min(...a.v.map((v) => v.y)) - Math.min(...b.v.map((v) => v.y)));
    const lignes = [];
    for (const gr of groupes) gr.v.forEach((v, i) => lignes.push({ v, g: gr.g.id, debut: i === 0 }));
    const pas = fs * 1.45, saut = fs * 1.1;
    const haut = carte.y1 + fs * 1.1, bas = carte.y2;
    /* Lignes au plus près de leur point (régression isotone sous contrainte d'écart minimal),
       puis échanges de voisins d'un même GRETA quand un trait passerait sur un autre point ou en croiserait un autre. */
    const disposer = (ls) => {
      let cumul = 0;
      ls.forEach((l, i) => { l.ecart = i === 0 ? 0 : pas + (l.debut ? saut : 0); cumul += l.ecart; l.o = cumul; });
      const blocs = [];
      for (const l of ls) {
        blocs.push({ s: l.v.y - l.o, n: 1 });
        while (blocs.length > 1 && blocs[blocs.length - 2].s / blocs[blocs.length - 2].n > blocs[blocs.length - 1].s / blocs[blocs.length - 1].n) {
          const b2 = blocs.pop(); blocs[blocs.length - 1].s += b2.s; blocs[blocs.length - 1].n += b2.n;
        }
      }
      let k = 0;
      for (const bl of blocs) for (let j = 0; j < bl.n; j++, k++) ls[k].z = bl.s / bl.n;
      const zMax = bas - ls[ls.length - 1].o, zMin = haut - ls[0].o;
      for (const l of ls) l.y = l.o + Math.max(zMin, Math.min(l.z, zMax));
    };
    const loin = carte.x2 + 400;
    const segments = (l) => {
      const xk = Math.max(l.v.x, l.v.x + Math.abs(l.y - l.v.y));
      return [[l.v.x, l.v.y, xk, l.y], [xk, l.y, loin, l.y]];
    };
    const distSeg = (px, py, [x1, y1, x2, y2]) => {
      const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L)) : 0;
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    };
    const croise = ([a, b, c, d], [e, f, g, h]) => {
      const o = (x1, y1, x2, y2, x3, y3) => Math.sign((x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1));
      return o(a, b, c, d, e, f) * o(a, b, c, d, g, h) < 0 && o(e, f, g, h, a, b) * o(e, f, g, h, c, d) < 0;
    };
    const cout = (ls) => {
      disposer(ls);
      let c = 0;
      const segs = ls.map(segments);
      ls.forEach((l, i) => {
        for (const m of ls) if (m !== l) for (const sg of segs[i]) if (distSeg(m.v.x, m.v.y, sg) < r + traitEp + 1.5) c += 1000;
        for (let j = i + 1; j < ls.length; j++) for (const a of segs[i]) for (const b of segs[j]) if (croise(a, b)) c += 1000;
        c += Math.abs(l.y - l.v.y);
      });
      return c;
    };
    let meilleur = cout(lignes);
    for (let tour = 0, mieux = true; mieux && tour < 30; tour++) {
      mieux = false;
      for (let i = 0; i + 1 < lignes.length; i++) {
        if (lignes[i].g !== lignes[i + 1].g) continue;
        const essai = lignes.slice();
        [essai[i], essai[i + 1]] = [essai[i + 1], essai[i]];
        essai.forEach((l, k) => { l.debut = k === 0 || essai[k - 1].g !== l.g; });
        const c = cout(essai);
        if (c < meilleur - 0.01) { meilleur = c; lignes.splice(0, lignes.length, ...essai); mieux = true; }
        else lignes.forEach((l, k) => { l.debut = k === 0 || lignes[k - 1].g !== l.g; });
      }
    }
    lignes.forEach((l, k) => { l.debut = k === 0 || lignes[k - 1].g !== l.g; });
    disposer(lignes);
    /* Bord droit de la colonne : chaque nom doit passer à droite du dessin à sa hauteur */
    let droite = -Infinity;
    for (const l of lignes) {
      l.txt = R.villes[l.v.id].libelle || l.v.nom;
      l.w = largeur(l.txt, fs, 700);
      const b = bordDroit(dessines, l.y - fs * 1.15, l.y + 2);
      const xMin = Math.max(b === -Infinity ? carte.x1 : b, l.v.x + r) + fs * 0.6;
      droite = Math.max(droite, xMin + l.w);
    }
    droite += R.ecartColonne;
    for (const l of lignes) {
      const coul = R.gretas[l.g];
      const dy = Math.abs(l.y - l.v.y);
      const xk = Math.min(l.v.x + dy, droite - 4);
      traits.push(`<polyline points="${n1(droite)},${n1(l.y)} ${n1(Math.max(xk, l.v.x))},${n1(l.y)} ${l.v.x},${l.v.y}" fill="none" stroke="${coul}" stroke-width="${traitEp}" stroke-linejoin="round"/>`);
      textes.push(`<text x="${n1(droite)}" y="${n1(l.y - fs * 0.28)}" text-anchor="end" font-weight="700" font-size="${fs}" fill="${couleurTexte(l.g)}">${esc(l.txt)}</text>`);
      etend(droite - l.w, l.y - fs * 1.05, droite, l.y + traitEp);
    }
    /* Accolades et noms des GRETA */
    if (R.titresGreta) {
      const xb = droite + fs * 2, tick = fs * 0.45, ft = Math.round(fs * 1.65);
      for (const gr of groupes) {
        const ls = lignes.filter((l) => l.g === gr.g.id);
        const yA = ls[0].y - fs * 1.2, yB = ls[ls.length - 1].y;
        const coul = R.gretas[gr.g.id];
        traits.push(`<polyline points="${n1(xb - tick)},${n1(yA)} ${n1(xb)},${n1(yA)} ${n1(xb)},${n1(yB)} ${n1(xb - tick)},${n1(yB)}" fill="none" stroke="${coul}" stroke-width="${traitEp}"/>`);
        const xt = xb + fs * 0.9, lh = ft * 1.12;
        const y0 = (yA + yB) / 2 - (gr.g.titre.length * lh) / 2 + ft * 0.82;
        const tsp = gr.g.titre.map((t, i) => `<tspan x="${n1(xt)}" y="${n1(y0 + i * lh)}">${esc(t)}</tspan>`).join("");
        textes.push(`<text font-weight="800" font-size="${ft}" fill="${coul}">${tsp}</text>`);
        const wt = Math.max(...gr.g.titre.map((t) => largeur(t, ft, 800)));
        etend(xb - tick, Math.min(yA, y0 - ft), xt + wt, Math.max(yB, y0 + (gr.g.titre.length - 1) * lh + ft * 0.25));
      }
    }
  } else if (R.villesMode === "cote") {
    const halo = R.halo ? ` stroke="${R.cHalo}" stroke-width="${n1(fs * 0.24)}" stroke-linejoin="round" paint-order="stroke"` : "";
    for (const v of villes) {
      const st = R.villes[v.id], txt = st.libelle || v.nom, w = largeur(txt, fs, 700);
      let x = v.x, y = v.y + fs * 0.35, ancre = "start";
      if (st.pos === "gauche") { x = v.x - r - fs * 0.3; ancre = "end"; }
      else if (st.pos === "haut") { y = v.y - r - fs * 0.35; ancre = "middle"; }
      else if (st.pos === "bas") { y = v.y + r + fs * 0.95; ancre = "middle"; }
      else x = v.x + r + fs * 0.3;
      textes.push(`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${ancre}" font-weight="700" font-size="${fs}" fill="${couleurTexte(gretaDe(v))}"${halo}>${esc(txt)}</text>`);
      const xg = ancre === "start" ? x : ancre === "end" ? x - w : x - w / 2;
      etend(xg - fs * 0.15, y - fs * 0.95, xg + w + fs * 0.15, y + fs * 0.3);
    }
    if (R.legende) {
      const gs = GRETAS.filter((g) => villes.some((v) => gretaDe(v) === g.id));
      const fl = Math.round(fs * 0.95);
      let y = Math.max(boite.y2, carte.y2) + fl * 1.8;
      const x0 = carte.x1;
      for (const g of gs) {
        points.push(`<circle cx="${n1(x0 + r)}" cy="${n1(y - fl * 0.35)}" r="${r}" fill="${R.gretas[g.id]}" stroke="#FFFFFF" stroke-width="${n1(Math.max(1, r * 0.22))}"/>`);
        textes.push(`<text x="${n1(x0 + r * 2 + fl * 0.5)}" y="${n1(y)}" font-weight="700" font-size="${fl}" fill="${couleurTexte(g.id)}">${esc(g.nom)}</text>`);
        etend(x0, y - fl, x0 + r * 2 + fl * 0.5 + largeur(g.nom, fl, 700), y + fl * 0.3);
        y += fl * 1.6;
      }
    }
  }
  /* Points (au-dessus des traits) */
  for (const v of villes) {
    points.push(`<circle cx="${v.x}" cy="${v.y}" r="${r}" fill="${R.gretas[gretaDe(v)]}" stroke="#FFFFFF" stroke-width="${n1(Math.max(1, r * 0.22))}"/>`);
    etend(v.x - r, v.y - r, v.x + r, v.y + r);
  }
  /* Titre */
  let titre = "";
  if (R.titre.trim()) {
    const t = R.tailleTitre, y = boite.y1 - t * 0.7;
    titre = `<text x="${n1(boite.x1)}" y="${n1(y)}" font-weight="800" font-size="${t}" fill="${R.cTitre}">${esc(R.titre.trim())}</text>`;
    etend(boite.x1, y - t, boite.x1 + largeur(R.titre.trim(), t, 800), y);
  }
  const marge = 16;
  const vx = Math.floor(boite.x1 - marge), vy = Math.floor(boite.y1 - marge);
  const w = Math.ceil(boite.x2 + marge - vx), h = Math.ceil(boite.y2 + marge - vy);
  const fond = R.fond === "transparent" ? "" : `<rect x="${vx}" y="${vy}" width="${w}" height="${h}" fill="${R.fond === "blanc" ? "#FFFFFF" : R.cFond}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${w} ${h}" width="${w}" height="${h}" font-family="Marianne, Arial, sans-serif">` +
    `<title>${esc(R.titre.trim() || "Carte de l'académie de Reims")}</title>` +
    `<defs>${polices}${defs.join("")}</defs>${fond}<g id="departements">${fonds.join("")}</g><g id="liaisons">${traits.join("")}</g>` +
    `<g id="villes">${points.join("")}</g><g id="textes">${textes.join("")}${titre}</g></svg>`;
  return { svg, w, h };
}

/* ---------- Aperçu ---------- */
let zoom = 1;
function rendre() {
  const { svg, w, h } = construire();
  const f = $("feuille");
  f.innerHTML = svg;
  const sc = $("scene");
  const dispoL = sc.clientWidth - 48, dispoH = sc.clientHeight - 48;
  const ajuste = Math.max(120, Math.min(dispoL, dispoH * (w / h)));
  f.style.width = Math.round(ajuste * zoom) + "px";
  f.dataset.w = w; f.dataset.h = h;
}

/* Noms des départements déplaçables à la souris dans l'aperçu */
let glisse = null;
function pointSvg(e) {
  const svg = $("feuille").querySelector("svg");
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
}
$("feuille").addEventListener("pointerdown", (e) => {
  const t = e.target.closest("text[data-dep]"); if (!t) return;
  const p = pointSvg(e), [x, y] = posDep(t.dataset.dep);
  glisse = { id: t.dataset.dep, el: t, dx: p.x - x, dy: p.y - y, t: R.tailleDeps };
  $("feuille").setPointerCapture(e.pointerId); e.preventDefault();
});
$("feuille").addEventListener("pointermove", (e) => {
  if (!glisse) return;
  const p = pointSvg(e), x = n1(p.x - glisse.dx), y = n1(p.y - glisse.dy);
  glisse.pos = [x, y];
  glisse.el.setAttribute("x", x); glisse.el.setAttribute("y", n1(y + glisse.t * 0.36));
});
const finGlisse = () => {
  if (!glisse) return;
  if (glisse.pos) { R.posDeps[glisse.id] = glisse.pos; $("replacer-deps").hidden = false; }
  glisse = null; changement();
};
$("feuille").addEventListener("pointerup", finGlisse);
$("feuille").addEventListener("pointercancel", finGlisse);
$("replacer-deps").addEventListener("click", () => { R.posDeps = {}; $("replacer-deps").hidden = true; changement(); });

/* ---------- Interface ---------- */
function segment(id, valeur) {
  for (const b of $(id).querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.v === valeur));
}
function remplirPerimetre() {
  const zone = $("choix-perimetre");
  zone.innerHTML = "";
  if (R.perimetre === "academie") { zone.hidden = true; $("ligne-hors").hidden = true; return; }
  zone.hidden = false; $("ligne-hors").hidden = false;
  const liste = R.perimetre === "greta" ? GRETAS.map((g) => [g.id, g.nom, R.selGretas]) : DEPS.map((d) => [d.id, d.nom, R.selDeps]);
  for (const [id, nom, sel] of liste) {
    const lab = document.createElement("label");
    lab.className = "case";
    lab.innerHTML = `<input type="checkbox" value="${id}"${sel.includes(id) ? " checked" : ""}> ${esc(nom)}`;
    lab.querySelector("input").addEventListener("change", (e) => {
      const arr = R.perimetre === "greta" ? R.selGretas : R.selDeps;
      const i = arr.indexOf(id);
      if (e.target.checked && i < 0) arr.push(id);
      if (!e.target.checked && i >= 0) arr.splice(i, 1);
      changement({ villes: true });
    });
    zone.appendChild(lab);
  }
}
const FLECHES = { droite: "▶", gauche: "◀", haut: "▲", bas: "▼" };
function remplirVilles() {
  const zone = $("liste-villes");
  zone.innerHTML = "";
  const deps = depsActifs();
  const toutes = toutesVilles().filter((v) => deps.includes(v.dep));
  if (!toutes.length) { zone.innerHTML = `<p class="vide">Aucun département dans le périmètre.</p>`; return; }
  for (const g of GRETAS) {
    const vs = toutes.filter((v) => gretaDe(v) === g.id);
    if (!vs.length) continue;
    const bloc = document.createElement("div");
    bloc.className = "groupe";
    bloc.innerHTML = `<div class="groupe-tete"><span class="pastille" style="background:${R.gretas[g.id]}"></span>${esc(g.nom)}
      <span class="pousse" style="margin-left:auto;display:flex;gap:4px"><button class="btn mini" type="button" data-tout="1">Toutes</button><button class="btn mini" type="button" data-tout="0">Aucune</button></span></div>`;
    for (const b of bloc.querySelectorAll("[data-tout]")) b.addEventListener("click", () => {
      for (const v of vs) R.villes[v.id].on = b.dataset.tout === "1";
      changement({ villes: true });
    });
    for (const v of vs) {
      const st = R.villes[v.id];
      const ligne = document.createElement("div");
      ligne.className = "ville";
      ligne.innerHTML = `<input type="checkbox" aria-label="Afficher ${esc(v.nom)}"${st.on ? " checked" : ""}>
        <input type="text" value="${esc(st.libelle)}" title="${esc(v.nom)} : nom affiché sur la carte" aria-label="Nom affiché pour ${esc(v.nom)}">
        ${v.nouveau ? `<span class="neuf" title="Ajoutée à la carte d'origine">ajout</span>` : ""}
        <select title="Position du nom par rapport au point" aria-label="Position du nom de ${esc(v.nom)}"${R.villesMode === "cote" ? "" : " hidden"}>
          ${Object.entries(FLECHES).map(([k, f]) => `<option value="${k}"${st.pos === k ? " selected" : ""}>${f}</option>`).join("")}</select>
        ${v.perso ? `<button class="suppr" type="button" title="Retirer ce lieu" aria-label="Retirer ${esc(v.nom)}">×</button>` : ""}`;
      const [cb, tx] = ligne.querySelectorAll("input");
      cb.addEventListener("change", () => { st.on = cb.checked; changement(); });
      tx.addEventListener("input", () => { st.libelle = tx.value; changement(); });
      ligne.querySelector("select").addEventListener("change", (e) => { st.pos = e.target.value; changement(); });
      const sup = ligne.querySelector(".suppr");
      if (sup) sup.addEventListener("click", () => {
        R.lieux = R.lieux.filter((l) => l.id !== v.id);
        delete R.villes[v.id];
        changement({ villes: true });
      });
      bloc.appendChild(ligne);
    }
    zone.appendChild(bloc);
  }
}
function remplirCouleurs() {
  const zd = $("couleurs-deps");
  zd.innerHTML = "";
  for (const d of DEPS) {
    const c = R.deps[d.id];
    const l = document.createElement("div");
    l.className = "couleur-dep";
    l.innerHTML = `<span>${esc(d.nom)}</span>
      <select aria-label="Remplissage ${esc(d.nom)}"><option value="aplat"${c.t === "aplat" ? " selected" : ""}>Aplat</option><option value="degrade"${c.t === "degrade" ? " selected" : ""}>Dégradé</option></select>
      <span style="display:flex;gap:3px"><input type="color" value="${c.c1}" title="Couleur${c.t === "degrade" ? " de gauche" : ""}"><input type="color" value="${c.c2}" title="Couleur de droite"${c.t === "degrade" ? "" : " hidden"}></span>
      <input type="color" value="${c.n}" title="Couleur du nom du département">`;
    const [sel] = l.querySelectorAll("select");
    const [c1, c2, cn] = l.querySelectorAll("input");
    sel.addEventListener("change", () => { c.t = sel.value; perso(); remplirCouleurs(); changement(); });
    c1.addEventListener("input", () => { c.c1 = c1.value; perso(); changement(); });
    c2.addEventListener("input", () => { c.c2 = c2.value; perso(); changement(); });
    cn.addEventListener("input", () => { c.n = cn.value; perso(); changement(); });
    zd.appendChild(l);
  }
  const zg = $("couleurs-gretas");
  zg.innerHTML = "";
  for (const g of GRETAS) {
    const l = document.createElement("label");
    l.className = "ligne";
    l.innerHTML = `<span style="font-size:13.5px">${esc(g.nom)}</span><input type="color" class="pousse" value="${R.gretas[g.id]}" aria-label="Couleur du ${esc(g.nom)}">`;
    const inp = l.querySelector("input");
    inp.addEventListener("input", () => {
      R.gretas[g.id] = inp.value; perso(); changement();
      for (const p of document.querySelectorAll(".groupe-tete .pastille")) void p;
    });
    inp.addEventListener("change", () => remplirVilles());
    zg.appendChild(l);
  }
}
function perso() { R.theme = "perso"; $("theme").value = "perso"; }

const LIAISONS = [
  ["contour-ep", "contourEp", Number, (v) => v + ""], ["taille-villes", "tailleVilles", Number, (v) => v + ""],
  ["ecart-colonne", "ecartColonne", Number, (v) => (v > 0 ? "+" : "") + v], ["rayon", "rayon", Number, (v) => v + ""],
  ["taille-deps", "tailleDeps", Number, (v) => v + ""], ["taille-titre", "tailleTitre", Number, (v) => v + ""],
];
function syncUI() {
  segment("seg-perimetre", R.perimetre);
  segment("seg-villes", R.villesMode);
  $("hors").value = R.hors;
  $("theme").value = R.theme;
  $("c-contour").value = R.contour;
  $("fond").value = R.fond; $("c-fond").value = R.cFond; $("c-fond").hidden = R.fond !== "couleur";
  $("couleur-villes").value = R.couleurVilles; $("c-villes").value = R.cVilles; $("c-villes").hidden = R.couleurVilles !== "fixe";
  $("halo").checked = R.halo; $("c-halo").value = R.cHalo;
  $("titres-greta").checked = R.titresGreta; $("legende").checked = R.legende;
  $("noms-deps").checked = R.nomsDeps;
  $("replacer-deps").hidden = !Object.keys(R.posDeps).length;
  $("titre").value = R.titre; $("c-titre").value = R.cTitre;
  for (const [id, cle, , fmt] of LIAISONS) { $(id).value = R[cle]; $("v-" + id).textContent = fmt(R[cle]); }
  for (const el of document.querySelectorAll("[data-mode]")) el.hidden = el.dataset.mode !== R.villesMode;
  $("taille-villes").closest(".ligne").hidden = R.villesMode === "aucun";
  $("couleur-villes").closest(".ligne").hidden = R.villesMode === "aucun";
  $("nom-carte").value = courant.nom;
  remplirPerimetre(); remplirVilles(); remplirCouleurs();
}

let minuteur = null;
function changement(o = {}) {
  if (o.villes) { remplirPerimetre(); remplirVilles(); }
  rendre();
  clearTimeout(minuteur);
  minuteur = setTimeout(sauverCourant, 400);
}

/* ---------- Événements ---------- */
$("seg-perimetre").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  R.perimetre = b.dataset.v; segment("seg-perimetre", R.perimetre); changement({ villes: true });
});
$("seg-villes").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  R.villesMode = b.dataset.v; syncUI(); changement();
});
$("hors").addEventListener("change", (e) => { R.hors = e.target.value; changement(); });
$("theme").addEventListener("change", (e) => {
  const t = THEMES[e.target.value]; if (!t) return;
  R.theme = e.target.value; R.deps = clone(t.deps); R.gretas = clone(t.gretas); R.contour = t.contour;
  R.couleurVilles = t.couleurVilles; if (t.cVilles) R.cVilles = t.cVilles;
  syncUI(); changement();
});
$("c-contour").addEventListener("input", (e) => { R.contour = e.target.value; perso(); changement(); });
$("fond").addEventListener("change", (e) => { R.fond = e.target.value; $("c-fond").hidden = R.fond !== "couleur"; changement(); });
$("c-fond").addEventListener("input", (e) => { R.cFond = e.target.value; changement(); });
$("couleur-villes").addEventListener("change", (e) => { R.couleurVilles = e.target.value; $("c-villes").hidden = R.couleurVilles !== "fixe"; changement(); });
$("c-villes").addEventListener("input", (e) => { R.cVilles = e.target.value; changement(); });
$("halo").addEventListener("change", (e) => { R.halo = e.target.checked; changement(); });
$("c-halo").addEventListener("input", (e) => { R.cHalo = e.target.value; changement(); });
$("titres-greta").addEventListener("change", (e) => { R.titresGreta = e.target.checked; changement(); });
$("legende").addEventListener("change", (e) => { R.legende = e.target.checked; changement(); });
$("noms-deps").addEventListener("change", (e) => { R.nomsDeps = e.target.checked; changement(); });
$("titre").addEventListener("input", (e) => { R.titre = e.target.value; changement(); });
$("c-titre").addEventListener("input", (e) => { R.cTitre = e.target.value; changement(); });
for (const [id, cle, conv, fmt] of LIAISONS) $(id).addEventListener("input", (e) => {
  R[cle] = conv(e.target.value); $("v-" + id).textContent = fmt(R[cle]); changement();
});
$("nom-carte").addEventListener("input", (e) => { courant.nom = e.target.value; clearTimeout(minuteur); minuteur = setTimeout(sauverCourant, 400); });

/* Ajouter un lieu par ses coordonnées */
const nombre = (s) => Number(String(s).trim().replace(",", "."));
$("lieu-ajouter").addEventListener("click", () => {
  const nom = $("lieu-nom").value.trim(), lat = nombre($("lieu-lat").value), lon = nombre($("lieu-lon").value);
  const msg = $("lieu-msg");
  if (!nom) { msg.textContent = "Indiquez le nom du lieu."; return; }
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !$("lieu-lat").value.trim() || !$("lieu-lon").value.trim()) { msg.textContent = "Latitude et longitude en degrés décimaux, par exemple 49,2583 et 4,0317."; return; }
  const { x, y } = geoVersCarte(lat, lon);
  const dep = depDuPoint(x, y);
  if (!dep) { msg.textContent = "Ce point tombe hors de l'académie : vérifiez les coordonnées (latitude d'abord)."; return; }
  const id = "lieu-" + Date.now().toString(36);
  R.lieux.push({ id, nom, lat, lon, dep, x: n1(x), y: n1(y) });
  R.villes[id] = { on: true, libelle: nom, pos: "droite" };
  if (!depsActifs().includes(dep)) msg.textContent = `${nom} est placé en ${DEP[dep].nom}, hors du périmètre choisi.`;
  else msg.textContent = `${nom} est placé (${DEP[dep].nom}, ${GRETA[DEP[dep].greta].nom}).`;
  $("lieu-nom").value = ""; $("lieu-lat").value = ""; $("lieu-lon").value = "";
  changement({ villes: true });
});

/* Zoom */
$("zoom-moins").addEventListener("click", () => { zoom = Math.max(0.3, zoom / 1.25); rendre(); });
$("zoom-plus").addEventListener("click", () => { zoom = Math.min(4, zoom * 1.25); rendre(); });
$("zoom-ajuste").addEventListener("click", () => { zoom = 1; rendre(); });
window.addEventListener("resize", () => rendre());

/* ---------- Export ---------- */
let policesCache = null;
async function polices() {
  if (policesCache !== null) return policesCache;
  const enB64 = async (url) => {
    const b = new Uint8Array(await (await fetch(url)).arrayBuffer());
    let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  };
  try {
    const [b, eb] = await Promise.all([enB64("../../assets/fonts/Marianne-Bold.woff2"), enB64("../../assets/fonts/Marianne-ExtraBold.woff2")]);
    policesCache = `<style>@font-face{font-family:"Marianne";font-weight:700;src:url(data:font/woff2;base64,${b}) format("woff2")}@font-face{font-family:"Marianne";font-weight:800;src:url(data:font/woff2;base64,${eb}) format("woff2")}</style>`;
  } catch { policesCache = ""; }
  return policesCache;
}
function nomFichier(ext) {
  const base = (R.titre.trim() || courant.nom.trim() || "carte-academie-reims").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "carte";
  return `${base}.${ext}`;
}
function telecharger(blob, nom) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nom;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function enPNG(largeurPx) {
  const { svg, w, h } = construire(await polices());
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = url; });
    await new Promise((ok) => setTimeout(ok, 60));
    const e = largeurPx / w;
    const c = document.createElement("canvas");
    c.width = Math.round(w * e); c.height = Math.round(h * e);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob(ok, "image/png"));
  } finally { URL.revokeObjectURL(url); }
}
async function exporter(type) {
  $("menu-export").hidden = true; $("btn-exporter").setAttribute("aria-expanded", "false");
  try {
    if (window.gipMesure) window.gipMesure(type === "copier" ? "image_copiee" : "telechargement", type === "copier" ? null : type.replace("-", " ") + (type === "svg" ? "" : " px"));
    if (type === "svg") {
      const { svg } = construire(await polices());
      telecharger(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`], { type: "image/svg+xml" }), nomFichier("svg"));
      statut("SVG exporté.");
    } else if (type === "copier") {
      if (!navigator.clipboard || !window.ClipboardItem) { statut("Copie non prise en charge par ce navigateur : exportez en PNG."); return; }
      await navigator.clipboard.write([new ClipboardItem({ "image/png": enPNG(2000) })]);
      statut("Image copiée : collez-la dans votre document.");
    } else {
      const px = Number(type.split("-")[1]);
      telecharger(await enPNG(px), nomFichier("png"));
      statut(`PNG exporté (${px} px de large).`);
    }
  } catch (err) { statut("Export impossible : " + (err && err.message ? err.message : err)); }
}
$("btn-exporter").addEventListener("click", (e) => {
  e.stopPropagation();
  const m = $("menu-export"); m.hidden = !m.hidden; $("btn-exporter").setAttribute("aria-expanded", String(!m.hidden));
});
$("menu-export").addEventListener("click", (e) => { const b = e.target.closest("[data-export]"); if (b) exporter(b.dataset.export); });
document.addEventListener("click", (e) => { if (!e.target.closest(".menu")) { $("menu-export").hidden = true; $("btn-exporter").setAttribute("aria-expanded", "false"); } });

/* ---------- Enregistrement ---------- */
const CLE_LISTE = "gipfcip-cartes", CLE_COURANT = "gipfcip-carte-courante";
let minuteurStatut = null;
function statut(t) { $("statut").textContent = t; clearTimeout(minuteurStatut); minuteurStatut = setTimeout(() => ($("statut").textContent = ""), 5000); }
function lireListe() { try { const l = JSON.parse(localStorage.getItem(CLE_LISTE) || "[]"); return Array.isArray(l) ? l : []; } catch { return []; } }
function ecrireListe(l) { localStorage.setItem(CLE_LISTE, JSON.stringify(l)); }
function sauverCourant() { try { localStorage.setItem(CLE_COURANT, JSON.stringify({ id: courant.id, nom: courant.nom, r: R })); } catch { /* stockage plein */ } }
const nouvelId = () => "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const dateCourte = (iso) => new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

function enregistrer() {
  const l = lireListe();
  if (!courant.nom.trim()) courant.nom = R.titre.trim() || "Carte du " + new Date().toLocaleDateString("fr-FR");
  const fiche = { id: courant.id || nouvelId(), nom: courant.nom.trim(), majLe: new Date().toISOString(), r: clone(R) };
  courant.id = fiche.id;
  const i = l.findIndex((c) => c.id === fiche.id);
  if (i >= 0) l[i] = fiche; else l.unshift(fiche);
  ecrireListe(l); sauverCourant();
  $("nom-carte").value = courant.nom;
  statut("Carte enregistrée à " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ".");
}
$("btn-enregistrer").addEventListener("click", enregistrer);
document.addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); enregistrer(); } });

function ouvrir(fiche) {
  R = normaliser(clone(fiche.r)); courant = { id: fiche.id, nom: fiche.nom };
  syncUI(); rendre(); sauverCourant();
}
function nouvelle() { R = reglagesDefaut(); courant = { id: null, nom: "" }; syncUI(); rendre(); sauverCourant(); }

function fenetre(html) {
  const v = document.createElement("div");
  v.className = "voile";
  v.innerHTML = `<div class="fenetre" role="dialog" aria-modal="true">${html}</div>`;
  const fermer = () => { v.remove(); document.removeEventListener("keydown", esc_); };
  const esc_ = (e) => { if (e.key === "Escape") fermer(); };
  v.addEventListener("click", (e) => { if (e.target === v || e.target.closest("[data-fermer]")) fermer(); });
  document.addEventListener("keydown", esc_);
  document.body.appendChild(v);
  return { v, fermer };
}
function telechargerJson(obj, nom) { telecharger(new Blob([JSON.stringify(obj, null, 1)], { type: "application/json" }), nom); }

function mesCartes() {
  const { v, fermer } = fenetre(`<h2>Mes cartes</h2>
    <div class="ligne"><button class="btn" type="button" data-a="nouvelle">Nouvelle carte</button>
    <button class="btn" type="button" data-a="tout">Tout sauvegarder (.json)</button>
    <button class="btn" type="button" data-a="importer">Importer…</button></div>
    <div class="liste-cartes"></div>
    <div class="pied"><button class="btn" type="button" data-fermer>Fermer</button></div>`);
  const liste = v.querySelector(".liste-cartes");
  const dessiner = () => {
    const l = lireListe();
    liste.innerHTML = l.length ? "" : `<p class="vide">Aucune carte enregistrée dans ce navigateur.</p>`;
    for (const c of l) {
      const ligne = document.createElement("div");
      ligne.className = "carte-ligne" + (c.id === courant.id ? " courante" : "");
      ligne.innerHTML = `<input type="text" value="${esc(c.nom)}" aria-label="Nom de la carte"><small>${dateCourte(c.majLe)}</small>
        <button class="btn mini" data-a="ouvrir">Ouvrir</button><button class="btn mini" data-a="dupliquer">Dupliquer</button>
        <button class="btn mini" data-a="exporter">Exporter</button><button class="btn mini danger" data-a="supprimer">Supprimer</button>`;
      ligne.querySelector("input").addEventListener("change", (e) => {
        const l2 = lireListe(), f = l2.find((x) => x.id === c.id); if (!f) return;
        f.nom = e.target.value.trim() || f.nom; ecrireListe(l2);
        if (courant.id === c.id) { courant.nom = f.nom; $("nom-carte").value = f.nom; sauverCourant(); }
      });
      ligne.addEventListener("click", (e) => {
        const b = e.target.closest("[data-a]"); if (!b) return;
        const a = b.dataset.a;
        if (a === "ouvrir") { ouvrir(c); fermer(); statut(`« ${c.nom} » ouverte.`); }
        else if (a === "dupliquer") {
          const l2 = lireListe(); l2.unshift({ ...clone(c), id: nouvelId(), nom: c.nom + " (copie)", majLe: new Date().toISOString() });
          ecrireListe(l2); dessiner();
        } else if (a === "exporter") telechargerJson({ type: "cartes-gipfcip", version: 1, cartes: [c] }, `carte-${c.nom.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`);
        else if (a === "supprimer") {
          if (!b.classList.contains("confirme")) { b.classList.add("confirme"); b.textContent = "Confirmer"; setTimeout(() => { b.classList.remove("confirme"); b.textContent = "Supprimer"; }, 3500); return; }
          ecrireListe(lireListe().filter((x) => x.id !== c.id));
          if (courant.id === c.id) { courant.id = null; sauverCourant(); }
          dessiner();
        }
      });
      liste.appendChild(ligne);
    }
  };
  v.querySelector("[data-a=nouvelle]").addEventListener("click", () => { nouvelle(); fermer(); statut("Nouvelle carte."); });
  v.querySelector("[data-a=tout]").addEventListener("click", () => telechargerJson({ type: "cartes-gipfcip", version: 1, cartes: lireListe() }, "mes-cartes-gip-fcip.json"));
  v.querySelector("[data-a=importer]").addEventListener("click", () => {
    const inp = $("fichier-import"); inp.value = "";
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (!d || d.type !== "cartes-gipfcip" || !Array.isArray(d.cartes)) throw new Error("ce fichier n'est pas une sauvegarde de cartes");
        const l = lireListe(); let n = 0;
        for (const c of d.cartes) {
          if (!c || !c.r) continue;
          const ex = l.find((x) => x.id === c.id);
          if (ex && ex.majLe === c.majLe) continue;
          if (ex) l.unshift({ ...c, id: nouvelId(), nom: c.nom + " (importé)" }); else l.unshift(c);
          n++;
        }
        ecrireListe(l); dessiner(); statut(n ? `${n} carte${n > 1 ? "s" : ""} importée${n > 1 ? "s" : ""}.` : "Rien de nouveau à importer.");
      } catch (err) { statut("Import impossible : " + err.message); }
    };
    inp.click();
  });
  dessiner();
}
$("btn-mes-cartes").addEventListener("click", mesCartes);

$("btn-aide").addEventListener("click", () => fenetre(`<h2>Aide</h2>
  <h3>Périmètre et villes</h3>
  <ul><li>Choisissez toute l'académie, un ou plusieurs GRETA, ou un ou plusieurs départements. Les départements hors périmètre peuvent être masqués ou grisés.</li>
  <li>Cochez les villes à afficher. Le nom affiché se modifie directement dans la liste (par exemple « Romilly » ou « Romilly-sur-Seine »).</li>
  <li>Les villes sont placées d'après leurs coordonnées géographiques. « Ajouter un lieu » place tout autre lieu à partir de sa latitude et de sa longitude (relevées sur une carte en ligne) ; son département et son GRETA sont trouvés automatiquement.</li></ul>
  <h3>Couleurs</h3>
  <ul><li>La palette « Charte de la carte d'origine » reprend les dégradés et les couleurs des GRETA de la carte de référence. Toute couleur reste modifiable : la palette devient alors « Personnalisée ».</li>
  <li>Chaque GRETA a une couleur, utilisée pour ses points, ses traits, son accolade et, au choix, ses noms de villes.</li></ul>
  <h3>Étiquettes</h3>
  <ul><li>« En colonne » : les noms sont alignés à droite de la carte, reliés aux points, avec l'accolade de chaque GRETA, comme sur la carte d'origine.</li>
  <li>« À côté du point » : choisissez pour chaque ville le côté du nom (▶ ◀ ▲ ▼) dans la liste des villes.</li>
  <li>Les noms des départements se déplacent à la souris dans l'aperçu ; « Replacer » les remet à leur place.</li></ul>
  <h3>Export et enregistrement</h3>
  <ul><li>PNG pour les documents et les mails ; SVG pour retravailler la carte en vectoriel (Illustrator, Inkscape) ou l'insérer dans Word ou PowerPoint. Avec un fond transparent, le PNG est transparent.</li>
  <li>Les cartes sont enregistrées dans ce navigateur (⌘S ou Ctrl+S). « Mes cartes » permet de les rouvrir, de les dupliquer et de les sauvegarder dans un fichier .json, à réimporter sur un autre poste.</li></ul>
  <div class="pied"><button class="btn primaire" type="button" data-fermer>Fermer</button></div>`));

/* ---------- Démarrage ---------- */
try {
  const c = JSON.parse(localStorage.getItem(CLE_COURANT) || "null");
  if (c && c.r) { R = normaliser(c.r); courant = { id: c.id || null, nom: c.nom || "" }; }
} catch { /* réglages par défaut */ }
syncUI();
rendre();
Promise.all([document.fonts.load("700 16px Marianne"), document.fonts.load("800 16px Marianne")]).then(() => rendre()).catch(() => {});
window.__carte = { get R() { return R; }, construire, depDuPoint, VILLES, rendre, enPNG, normaliser, reglagesDefaut };
