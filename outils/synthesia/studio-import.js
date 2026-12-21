/*
 * Formulaire Studio : lecture de la réponse d'une IA collée dans le formulaire (gabarit TITRE:, PUBLIC:, SCRIPT:…)
 * et des lignes de storyboard collées depuis un tableur. Code repris tel quel du Gestionnaire Synthesia v2
 * (v2/index.html : ETIQUETTES, neutre, etiquette, ligneStoryboard, analyser ; importerColler → lignesCollees).
 * Utilisable dans le navigateur (window.StudioImport) et dans les tests (module.exports).
 */
(function (global) {
'use strict';
const DUREES = ["30 s", "1 min", "1 min 30", "2 min", "2 min 30", "3 min", "3 min 30", "4 min", "4 min 30", "5 min"];
const PRESENCES = ["Avatar seul", "Schéma seul", "Schéma + Avatar"];

/* Les étiquettes du gabarit remis aux formateurs, dans l'ordre où l'IA les
 * produit. On accepte les variantes accentuées et la ponctuation flottante :
 * une IA respecte le gabarit à peu près, jamais au caractère près. */
const ETIQUETTES = [
  { cle: "demandeur", motifs: ["nom prenom", "prenom nom", "nom et prenom", "prenom et nom", "demandeur", "nom du demandeur"] },
  { cle: "email", motifs: ["mail", "email", "e mail", "adresse mail", "courriel", "adresse du demandeur"] },
  { cle: "titre", motifs: ["titre"] },
  { cle: "publicVise", motifs: ["public", "public vise", "public cible"] },
  { cle: "duree", motifs: ["duree", "duree souhaitee"] },
  { cle: "urgence", motifs: ["urgence", "niveau d urgence"] },
  { cle: "nbAvatars", motifs: ["avatars", "nombre d avatars", "nb avatars"] },
  { cle: "avatarUtilise", motifs: ["avatar utilise", "avatars utilises"] },
  { cle: "script", motifs: ["script", "script audio"] },
  { cle: "storyboard", motifs: ["storyboard", "story board"] },
  { cle: "precisions", motifs: ["precisions", "precisions supplementaires"] }
];

function neutre(s) {
  return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/* Reconnaît « TITRE: », « **TITRE :** », « ## Titre : » — les IA ajoutent
 * volontiers du gras ou des dièses malgré la consigne. */
function etiquette(ligne) {
  /* Les chiffres sont admis dans le libellé : « NOM AVATAR 2 ». Une ligne de
   * storyboard n'est jamais confondue avec une étiquette, faute de deux-points
   * avant sa première tabulation. */
  const m = String(ligne).match(/^\s*[#>*\-\s]*([A-Za-z0-9À-ÿ' ]{3,40}?)\s*[*\s]*:\s*(.*)$/);
  if (m && m[1].indexOf("\t") >= 0) return null;
  if (!m) return null;
  const n = neutre(m[1]);
  /* « NOM AVATAR 2 » : une étiquette par avatar, jusqu'à cinq. Le préfixe est
   * obligatoire, sans quoi les « Avatar 1 : » qui ouvrent les paragraphes du
   * script seraient pris pour des étiquettes et couperaient la rubrique. */
  const av = n.match(/^nom avatar (\d)$/);
  if (av) return { cle: "avatar" + av[1], reste: m[2] };
  for (const e of ETIQUETTES) if (e.motifs.indexOf(n) >= 0) return { cle: e.cle, reste: m[2] };
  return null;
}

/* Une ligne de storyboard : trois valeurs séparées par tabulations, ou à
 * défaut par des barres verticales — forme qu'une IA produit spontanément
 * quand elle pense « tableau ». */
function ligneStoryboard(ligne) {
  const brut = String(ligne);
  if (!brut.trim()) return null;
  if (/^\s*\|?\s*(-{3,}|:?-+:?)\s*\|/.test(brut)) return null;
  let parts;
  if (brut.indexOf("\t") >= 0) parts = brut.split("\t");
  else if (brut.indexOf("|") >= 0) parts = brut.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|");
  /* Point-virgule : certains environnements perdent les tabulations au
   * copier-coller. On ne l'accepte qu'après un numéro de plan en tête de
   * ligne, pour ne pas découper une phrase qui en contiendrait. */
  else if (/^\s*\d+\s*;/.test(brut)) parts = brut.split(";");
  else return null;
  parts = parts.map(p => p.trim());
  if (parts.length < 2) return null;
  const plan = parts[0].replace(/[^0-9]/g, "");
  if (!plan) return null;
  const derniere = neutre(parts[parts.length - 1]);
  const presence = PRESENCES.find(p => neutre(p) === derniere)
    || (derniere.indexOf("avatar seul") >= 0 ? "Avatar seul"
      : derniere.indexOf("schema seul") >= 0 ? "Schéma seul" : "Schéma + Avatar");
  const schema = parts.length >= 3 ? parts.slice(1, parts.length - 1).join(" ").trim() : "";
  return { plan, schema, presence };
}

/* Découpe le bloc collé en rubriques. Retourne null si aucune étiquette
 * connue n'apparaît : mieux vaut ne rien remplir que remplir de travers. */
function analyser(texte) {
  const lignes = String(texte).replace(/\r/g, "").split("\n");
  const blocs = {};
  let courant = null;
  for (const ligne of lignes) {
    const e = etiquette(ligne);
    if (e) {
      courant = e.cle;
      blocs[courant] = e.reste.trim() ? [e.reste] : [];
    } else if (courant) {
      blocs[courant].push(ligne);
    }
  }
  if (!Object.keys(blocs).length) return null;

  const val = c => (blocs[c] || []).join("\n").trim();
  const res = { champs: {}, storyboard: null, rubriques: [] };

  const dem = val("demandeur");
  if (dem) { res.champs.demandeur = dem.split("\n")[0].trim(); res.rubriques.push("nom"); }

  /* L'IA recopie parfois l'adresse en lien Markdown ou entre chevrons. */
  const mail = val("email");
  if (mail) {
    const m = mail.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
    if (m) { res.champs.email = m[0]; res.rubriques.push("adresse mail"); }
  }

  const titre = val("titre");
  if (titre) { res.champs.titre = titre.split("\n")[0].trim(); res.rubriques.push("titre"); }

  const pub = val("publicVise");
  if (pub) { res.champs.publicVise = pub.split("\n")[0].trim(); res.rubriques.push("public visé"); }

  /* La durée doit tomber sur une option existante du menu, sinon le champ
   * afficherait une valeur que le formulaire ne sait pas représenter. */
  const duree = val("duree");
  if (duree) {
    const n = neutre(duree);
    const exact = DUREES.find(d => neutre(d) === n);
    if (exact) { res.champs.duree = exact; res.rubriques.push("durée"); }
    else {
      const mm = n.match(/(\d+)\s*min(?:\s*(\d+))?/);
      const ss = n.match(/^(\d+)\s*s/);
      let secondes = null;
      if (mm) secondes = parseInt(mm[1], 10) * 60 + (mm[2] ? parseInt(mm[2], 10) : 0);
      else if (ss) secondes = parseInt(ss[1], 10);
      if (secondes) {
        const pas = Math.min(10, Math.max(1, Math.round(secondes / 30)));
        res.champs.duree = DUREES[pas - 1];
        res.rubriques.push("durée");
      }
    }
  }

  const urg = neutre(val("urgence"));
  if (urg) {
    const trouve = ["Urgent", "Normal", "Faible"].find(u => urg.indexOf(neutre(u)) >= 0);
    if (trouve) { res.champs.urgence = trouve; res.rubriques.push("urgence"); }
  }

  /* Premier nombre de la première ligne seulement : « 2 avatars principaux »
   * ne doit pas devenir 2 puis 5 par concaténation. */
  const nb = (val("nbAvatars").split("\n")[0].match(/\d+/) || [])[0];
  if (nb) { res.champs.nbAvatars = String(Math.min(5, Math.max(1, parseInt(nb, 10)))); res.rubriques.push("nombre d'avatars"); }

  /* Noms d'avatars : « AVATAR UTILISE » pour le cas à un seul avatar,
   * « NOM AVATAR n » quand la vidéo en compte plusieurs. */
  const noms = [];
  const seul = val("avatarUtilise");
  if (seul) noms[0] = seul.split("\n")[0].trim();
  for (let i = 1; i <= 5; i++) {
    const v = val("avatar" + i);
    if (v) noms[i - 1] = v.split("\n")[0].trim();
  }
  if (noms.filter(Boolean).length) {
    res.avatars = noms;
    res.rubriques.push(noms.filter(Boolean).length > 1 ? "noms des avatars" : "avatar");
  }

  const script = val("script");
  if (script) { res.champs.script = script; res.rubriques.push("script"); }

  const prec = val("precisions");
  if (prec) { res.champs.precisions = prec; res.rubriques.push("précisions"); }

  const sb = (blocs.storyboard || []).map(ligneStoryboard).filter(Boolean);
  if (sb.length) { res.storyboard = sb; res.rubriques.push(sb.length + " plan" + (sb.length > 1 ? "s" : "")); }

  return res.rubriques.length ? res : null;
}

/* Lignes collées dans « Coller un tableau » (importerColler du v2) : null si rien n'est collé */
function lignesCollees(texte) {
  const lignes = String(texte || "").split("\n").map(l => l.trim()).filter(Boolean);
  if (!lignes.length) return null;
  return lignes.map((l, i) => {
    const c = l.split(/\t|;|\|/).map(x => x.trim());
    const p = (c[2] || "").toLowerCase();
    const presence = p.includes("avatar") && p.includes("sch") ? "Schéma + Avatar"
      : p.includes("avatar") ? "Avatar seul"
      : p.includes("sch") ? "Schéma seul" : "Schéma + Avatar";
    return { plan: c[0] || String(i + 1), schema: c[1] || "", presence };
  }).filter(r => r.schema || r.plan);
}

const StudioImport = { DUREES, PRESENCES, analyser, ligneStoryboard, lignesCollees };
if (typeof module !== "undefined" && module.exports) module.exports = StudioImport;
global.StudioImport = StudioImport;
})(typeof window !== "undefined" ? window : globalThis);
