// Petits graphiques en SVG pour le tableau de bord des publications :
// barres verticales (par mois, une ou deux séries) et barres horizontales
// (par service). Textes insérés par textContent uniquement. Chaque barre a
// une bulle au survol et au clavier ; les mêmes valeurs figurent dans
// l'onglet « Tableau ».

const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };

// Graduation lisible : 0, puis 4 paliers ronds.
function graduation(max) {
  if (!(max > 0)) return [0, 1];
  const brut = max / 4, p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= brut);
  const fin = Math.ceil(max / pas) * pas;
  const t = []; for (let v = 0; v <= fin + 1e-9; v += pas) t.push(+v.toFixed(6));
  return t;
}

function cadre(conteneur, titre, sousTitre) {
  const fig = el("figure", "gr");
  const cap = el("figcaption", "gr-titre");
  cap.append(el("b", null, titre));
  if (sousTitre) cap.append(el("span", null, sousTitre));
  fig.append(cap);
  const zone = el("div", "gr-zone");
  const bulle = el("div", "gr-bulle"); bulle.hidden = true; bulle.setAttribute("role", "status");
  zone.append(bulle);
  fig.append(zone);
  conteneur.replaceChildren(fig);
  return { fig, zone, bulle };
}

function montrer(zone, bulle, cible, titre, lignes) {
  bulle.replaceChildren(el("span", "gr-bulle-titre", titre));
  for (const { valeur, nom, couleur } of lignes) {
    const r = el("span", "gr-bulle-ligne");
    if (couleur) { const k = el("i"); k.style.background = couleur; r.append(k); }
    r.append(el("b", null, valeur));
    if (nom) r.append(el("span", null, nom));
    bulle.append(r);
  }
  bulle.hidden = false;
  const z = zone.getBoundingClientRect(), c = cible.getBoundingClientRect();
  const x = Math.min(Math.max(c.left - z.left + c.width / 2, 70), z.width - 70);
  bulle.style.left = x + "px";
  bulle.style.top = Math.max(c.top - z.top - 8, 0) + "px";
}

// series : [{ nom, couleur, valeurs: [n par catégorie] }] ; detail(i) : lignes de bulle en plus.
// entiers : graduation en nombres entiers (comptages).
export function barresVerticales(conteneur, { titre, sousTitre, categories, series, format = String, formatAxe = null, detail = null, vide = "Aucune donnée.", entiers = false }) {
  const fAxe = formatAxe || format;
  const { fig, zone, bulle } = cadre(conteneur, titre, sousTitre);
  const max = Math.max(0, ...series.flatMap(s => s.valeurs));
  if (!(max > 0)) { zone.append(el("p", "gr-vide", vide)); return; }
  if (series.length > 1) {
    const leg = el("div", "gr-legende");
    for (const s of series) { const l = el("span"); const k = el("i"); k.style.background = s.couleur; l.append(k, s.nom); leg.append(l); }
    fig.insertBefore(leg, zone);
  }
  // Largeur réelle du cadre : textes à taille constante, quel que soit l'écran.
  const L = Math.max(300, Math.round(zone.clientWidth || 640)), H = 240, g = 44, d = 8, h = 22, b = 26;   // marges gauche, droite, haut, bas
  const ticks = graduation(entiers ? Math.max(max, 4) : max), top = ticks[ticks.length - 1];
  const y = v => h + (H - h - b) * (1 - v / top);
  const s = svg("svg", { viewBox: `0 0 ${L} ${H}`, class: "gr-svg", role: "img", "aria-label": titre });
  for (const t of ticks) {
    s.append(svg("line", { x1: g, x2: L - d, y1: y(t), y2: y(t), class: t ? "gr-grille" : "gr-base" }));
    const tx = svg("text", { x: g - 8, y: y(t) + 4, class: "gr-axe", "text-anchor": "end" }); tx.textContent = fAxe(t); s.append(tx);
  }
  const larg = (L - g - d) / categories.length;
  const bande = larg * 0.72, barre = Math.max(2, (bande - 2 * (series.length - 1)) / series.length);
  categories.forEach((cat, i) => {
    const x0 = g + i * larg + (larg - bande) / 2;
    series.forEach((se, k) => {
      const v = se.valeurs[i];
      if (!(v > 0)) return;
      const x = x0 + k * (barre + 2), y1 = y(v), haut = y(0) - y1, r = Math.min(4, barre / 2, haut);
      // Barre arrondie en haut, posée sur la ligne de base.
      s.append(svg("path", { d: `M${x},${y(0)} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + barre - r} Q${x + barre},${y1} ${x + barre},${y1 + r} V${y(0)} Z`, fill: se.couleur, class: "gr-barre" }));
    });
    if (larg >= 34 || i % 2 === 0) { const tx = svg("text", { x: g + i * larg + larg / 2, y: H - 8, class: "gr-axe", "text-anchor": "middle" }); tx.textContent = cat; s.append(tx); }
    // Zone de survol : toute la colonne du mois.
    const cible = svg("rect", { x: g + i * larg, y: h, width: larg, height: H - h - b, class: "gr-cible", tabindex: "0" });
    cible.setAttribute("aria-label", cat + " : " + series.map(se => `${se.nom} ${format(se.valeurs[i] || 0)}`).join(", "));
    const voir = () => {
      cible.classList.add("actif");
      montrer(zone, bulle, cible, cat, [...series.map(se => ({ valeur: format(se.valeurs[i] || 0), nom: se.nom, couleur: se.couleur })), ...(detail ? detail(i) : [])]);
    };
    const cacher = () => { cible.classList.remove("actif"); bulle.hidden = true; };
    cible.addEventListener("pointerenter", voir); cible.addEventListener("focus", voir);
    cible.addEventListener("pointerleave", cacher); cible.addEventListener("blur", cacher);
    s.append(cible);
  });
  zone.prepend(s);
}

// lignes : [{ libelle, valeur, couleur, detail: [lignes de bulle] }] ; valeur null = non mesuré.
export function barresHorizontales(conteneur, { titre, sousTitre, lignes, format = String, vide = "Aucune donnée." }) {
  const { zone, bulle } = cadre(conteneur, titre, sousTitre);
  const max = Math.max(0, ...lignes.map(l => l.valeur || 0));
  if (!(max > 0)) { zone.append(el("p", "gr-vide", vide)); return; }
  const liste = el("div", "gr-hbarres");
  for (const l of lignes) {
    const r = el("div", "gr-hligne");
    r.tabIndex = 0;
    r.setAttribute("aria-label", `${l.libelle} : ${l.valeur == null ? "non mesuré" : format(l.valeur)}`);
    const nom = el("span", "gr-hnom", l.libelle);
    const piste = el("span", "gr-hpiste");
    const b = el("span", "gr-hbarre");
    b.style.width = l.valeur ? Math.max(0.5, l.valeur / max * 100) + "%" : "0";
    b.style.background = l.couleur;
    piste.append(b);
    const val = el("span", "gr-hval", l.valeur == null ? "–" : format(l.valeur));
    r.append(nom, piste, val);
    const voir = () => { r.classList.add("actif"); montrer(zone, bulle, b.offsetWidth ? b : piste, l.libelle, [{ valeur: l.valeur == null ? "non mesuré" : format(l.valeur), couleur: l.couleur }, ...(l.detail || [])]); };
    const cacher = () => { r.classList.remove("actif"); bulle.hidden = true; };
    r.addEventListener("pointerenter", voir); r.addEventListener("focus", voir);
    r.addEventListener("pointerleave", cacher); r.addEventListener("blur", cacher);
    liste.append(r);
  }
  zone.prepend(liste);
}
