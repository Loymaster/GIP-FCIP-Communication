// Production de communication : tableau de bord (statistiques des demandes) et
// configuration (formulaire public et modèles des mails du circuit).
// Les textes saisis sont insérés par textContent ou value uniquement.

import { barresVerticales, barresHorizontales } from "./graphiques.js?v=20261211c";
import { chargerConfiguration, enregistrerConfiguration } from "./session.js?v=20261211c";
import { MODELES, VARIABLES, remplir } from "./configuration-defaut.js?v=20261211c";

const $ = id => document.getElementById(id);
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };
const fmtNb = new Intl.NumberFormat("fr-FR");
const fmtUn = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const fmtMoisCourt = new Intl.DateTimeFormat("fr-FR", { month: "short" });
const fmtHorodatage = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const BLEU = "#3563C9";
const EN_PRODUCTION = ["en_etude", "conception", "revision", "diffusion"];
const anneeDepot = d => d.depose_le ? Number(new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric" }).format(new Date(d.depose_le))) : null;
const moisDepot = d => Number(new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", month: "numeric" }).format(new Date(d.depose_le))) - 1;
const jours = (a, b) => (new Date(b) - new Date(a)) / 86400000;

// ── Tableau de bord ──
let anneeBord = new Date().getFullYear();

export function rendreBordProduction(demandes, statuts) {
  const annees = [...new Set([new Date().getFullYear(), ...demandes.map(anneeDepot).filter(Boolean)])].sort((a, b) => b - a);
  if (!annees.includes(anneeBord)) anneeBord = annees[0];
  const sel = $("prod-annee");
  sel.replaceChildren(...annees.map(a => { const o = el("option", null, String(a)); o.value = a; return o; }));
  sel.value = anneeBord;
  sel.onchange = () => { anneeBord = Number(sel.value); rendreBordProduction(demandes, statuts); };

  const L = demandes.filter(d => anneeDepot(d) === anneeBord);
  const nb = s => L.filter(d => (Array.isArray(s) ? s.includes(d.statut) : d.statut === s)).length;
  const decidees = L.filter(d => d.decision && d.decision_le && d.depose_le);
  const delai = decidees.length ? decidees.reduce((t, d) => t + jours(d.depose_le, d.decision_le), 0) / decidees.length : null;
  const validees = L.filter(d => d.decision === "validee").length, refusees = L.filter(d => d.decision === "refusee").length;
  const urgentes = L.filter(d => d.urgence === "Urgente").length;
  const cartes = [
    [fmtNb.format(L.length), "demandes déposées", urgentes ? `dont ${fmtNb.format(urgentes)} urgente${urgentes > 1 ? "s" : ""}` : null],
    [fmtNb.format(nb("avis_en_attente")), "en attente d'avis", null],
    [fmtNb.format(nb(EN_PRODUCTION)), "en production", "en étude, conception, révision ou diffusion"],
    [fmtNb.format(validees), "validées", validees + refusees ? `${fmtUn.format(validees / (validees + refusees) * 100)} % des demandes décidées` : null],
    [fmtNb.format(refusees), "refusées", null],
    [delai == null ? "–" : fmtUn.format(delai) + " j", "délai moyen de décision", "du dépôt à la validation ou au refus"]
  ];
  $("prod-cartes").replaceChildren(...cartes.map(([v, l, x]) => { const d = el("div", "indic-carte"); d.append(el("b", null, v), el("span", null, l)); if (x) d.append(el("small", null, x)); return d; }));
  $("prod-vide").hidden = L.length > 0;
  $("prod-vide").textContent = `Aucune demande déposée en ${anneeBord}. Les graphiques se rempliront au fil des demandes.`;

  const mois = [...Array(12).keys()].map(i => fmtMoisCourt.format(new Date(anneeBord, i, 1)).replace(".", ""));
  const parMois = Array(12).fill(0); for (const d of L) parMois[moisDepot(d)]++;
  barresVerticales($("prod-gr-mois"), {
    titre: `Demandes déposées par mois, ${anneeBord}`, categories: mois,
    series: [{ nom: "demandes", couleur: BLEU, valeurs: parMois }], format: v => fmtNb.format(v), vide: "Aucune demande pour cette année."
  });
  const compter = cles => { const m = new Map(); for (const k of cles) if (k) m.set(k, (m.get(k) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
  barresHorizontales($("prod-gr-service"), {
    titre: "Demandes par service", lignes: compter(L.map(d => d.service)).map(([k, n]) => ({ libelle: k, couleur: BLEU, valeur: n })),
    format: v => fmtNb.format(v), vide: "Aucune demande pour cette année."
  });
  barresHorizontales($("prod-gr-support"), {
    titre: "Supports demandés", sousTitre: "Une demande peut porter sur plusieurs supports",
    lignes: compter(L.flatMap(d => (d.supports || []).map(s => s === "Autre support" ? "Autre support" : s))).map(([k, n]) => ({ libelle: k, couleur: BLEU, valeur: n })),
    format: v => fmtNb.format(v), vide: "Aucune demande pour cette année."
  });
  barresHorizontales($("prod-gr-etape"), {
    titre: "Demandes par étape", sousTitre: "Étape actuelle des demandes déposées dans l'année",
    lignes: Object.keys(statuts).map(s => ({ libelle: statuts[s].libelle, couleur: statuts[s].c, valeur: nb(s) })).filter(x => x.valeur),
    format: v => fmtNb.format(v), vide: "Aucune demande pour cette année."
  });
}

// ── Configuration ──
const EXEMPLE = {
  reference: "COM-2026-012", objet: "Affiche des portes ouvertes", service: "CAFOC", dispositif: "Formation de formateurs",
  demandeur_nom: "Camille Martin", demandeur_email: "camille.martin@exemple.fr", supports: ["Affiche", "Visuel réseaux sociaux"],
  echeance: "2027-02-15", urgence: "Normale", motif: "le calendrier de production est complet sur cette période.",
  commentaires_charge: "le délai est trop court pour une impression externe."
};
let conf = null, admin = null, modifie = { formulaire: false, courriels: false };

const lignes = t => [...new Set(String(t || "").split("\n").map(x => x.trim()).filter(Boolean))];
const peutModifier = () => admin && admin.role !== "lecteur";

export async function rendreConfiguration(adminCourant) {
  admin = adminCourant;
  const z = $("config-contenu");
  if (!conf) {
    z.replaceChildren(el("p", "aide", "Chargement de la configuration…"));
    try { conf = await chargerConfiguration(); }
    catch (e) { z.replaceChildren(el("p", "alerte erreur", "La configuration n'a pas pu être lue : " + e.message)); return; }
  }
  if (z.dataset.pret) return;   // déjà construite : on garde la saisie en cours
  z.dataset.pret = "1";
  z.replaceChildren(blocFormulaire(), blocCourriels());
  if (!peutModifier()) {
    z.querySelectorAll("input, textarea, select").forEach(i => { i.disabled = true; });
    z.querySelectorAll(".cf-enregistrer, .cf-variables button").forEach(b => { b.hidden = true; });
    z.prepend(el("p", "cf-lecture", "Consultation seule : la configuration est modifiable par le chargé et le responsable de la communication."));
  }
}
// Changement de rôle (démonstration) : reconstruire.
export function oublierConfiguration() { const z = $("config-contenu"); if (z) delete z.dataset.pret; }

function champ(libelle, input, aide) {
  const l = el("label", "cf-champ");
  l.append(el("span", null, libelle));
  if (aide) l.append(el("small", null, aide));
  l.append(input);
  return l;
}
function zone(valeur, rangs = 3) { const t = el("textarea"); t.rows = rangs; t.value = valeur || ""; return t; }
function texte(valeur) { const i = el("input"); i.type = "text"; i.value = valeur || ""; return i; }
function etat(cle) { return $("cf-etat-" + cle); }
function signalerModif(cle) {
  modifie[cle] = true;
  const e = etat(cle); e.textContent = "Modifications non enregistrées"; e.className = "cf-etat modifie";
}
function dateModif(cle) {
  const c = conf[cle];
  return c && c.modifie_le ? `Enregistré le ${fmtHorodatage.format(new Date(c.modifie_le))}${c.modifie_par ? " par " + c.modifie_par : ""}` : "";
}
function pied(cle, enregistrer) {
  const p = el("div", "cf-pied");
  const e = el("span", "cf-etat", dateModif(cle)); e.id = "cf-etat-" + cle;
  const b = el("button", "bouton petit cf-enregistrer", "Enregistrer"); b.type = "button";
  b.addEventListener("click", async () => {
    b.disabled = true; const t = b.textContent; b.textContent = "Enregistrement…";
    try {
      const valeur = enregistrer();
      const r = await enregistrerConfiguration(cle, valeur);
      conf[cle] = { ...conf[cle], valeur, ...r };
      modifie[cle] = false; e.textContent = dateModif(cle) || "Enregistré"; e.className = "cf-etat ok";
    } catch (err) { e.textContent = err.message; e.className = "cf-etat erreur"; }
    finally { b.disabled = false; b.textContent = t; }
  });
  p.append(e, b);
  return p;
}

function blocFormulaire() {
  const f = conf.formulaire.valeur;
  const b = el("section", "cf-bloc");
  const tete = el("div", "cf-tete");
  tete.append(el("h3", null, "Formulaire de demande"));
  const lien = el("a", "lien", "Ouvrir le formulaire"); lien.href = "../outils/demande/index.html"; lien.target = "_blank"; lien.rel = "noopener";
  tete.append(lien);
  const intro = zone(f.introduction, 3);
  const services = zone(f.services.join("\n"), 11), supports = zone(f.supports.join("\n"), 11), diffusion = zone(f.diffusion.join("\n"), 11);
  const autre = el("input"); autre.type = "checkbox"; autre.checked = f.autre_support !== false;
  const lAutre = el("label", "cf-coche"); lAutre.append(autre, el("span", null, "Proposer « Autre support » (à préciser par le demandeur)"));
  const delai = el("input"); delai.type = "number"; delai.min = 0; delai.max = 365; delai.value = f.delai_conseille_jours ?? 21;
  const confirmation = zone(f.confirmation, 2);
  const listes = el("div", "cf-listes");
  listes.append(
    champ("Services", services, "Un par ligne"),
    champ("Supports", supports, "Un par ligne"),
    champ("Canaux de diffusion", diffusion, "Un par ligne"));
  const ligneDelai = el("div", "cf-ligne");
  ligneDelai.append(champ("Délai conseillé (jours)", delai, "En dessous, le formulaire invite à cocher « Urgente »"));
  const err = el("p", "alerte erreur"); err.hidden = true;
  b.append(tete,
    champ("Texte d'introduction", intro),
    listes, lAutre, ligneDelai,
    champ("Message affiché après l'envoi", confirmation, "Variables : {objet}, {demandeur}, {email_demandeur}"),
    err,
    pied("formulaire", () => {
      const v = {
        introduction: intro.value.trim(), services: lignes(services.value), supports: lignes(supports.value).filter(s => s !== "Autre support"),
        autre_support: autre.checked, diffusion: lignes(diffusion.value),
        delai_conseille_jours: Math.max(0, Math.min(365, parseInt(delai.value, 10) || 0)), confirmation: confirmation.value.trim()
      };
      const vides = [["services", "Services"], ["supports", "Supports"], ["diffusion", "Canaux de diffusion"]].filter(([k]) => !v[k].length).map(x => x[1]);
      if (vides.length) { err.textContent = "Chaque liste doit contenir au moins une valeur : " + vides.join(", ") + "."; err.hidden = false; throw new Error("Configuration incomplète."); }
      err.hidden = true;
      return v;
    }));
  b.addEventListener("input", () => signalerModif("formulaire"));
  return b;
}

function blocCourriels() {
  const c = conf.courriels.valeur;
  const b = el("section", "cf-bloc");
  const tete = el("div", "cf-tete"); tete.append(el("h3", null, "Mails du circuit de validation"));
  const signature = zone(c.signature, 2);
  const copie = texte((c.copie_nouvelle_demande || []).join(", "));
  copie.placeholder = "adresse@ac-reims.fr, autre@ac-reims.fr";
  const reglages = el("div", "cf-listes deux");
  reglages.append(champ("Signature", signature, "Remplace {signature} dans les modèles"),
    champ("Copie des nouvelles demandes", copie, "Adresses en plus du responsable et du chargé, séparées par des virgules"));
  b.append(tete, reglages);

  const champsModeles = {};
  for (const [cle, titre, quand] of MODELES) {
    const m = c.modeles[cle];
    const d = el("details", "cf-modele");
    const s = el("summary");
    const actif = el("input"); actif.type = "checkbox"; actif.checked = !!m.actif;
    actif.setAttribute("aria-label", "Envoyer le mail « " + titre + " »");
    const pastille = el("span", "cf-pastille" + (m.actif ? " on" : ""), m.actif ? "Envoyé" : "Désactivé");
    actif.addEventListener("change", () => { pastille.textContent = actif.checked ? "Envoyé" : "Désactivé"; pastille.classList.toggle("on", actif.checked); });
    actif.addEventListener("click", e => e.stopPropagation());
    const tx = el("span", "cf-modele-titre"); tx.append(el("b", null, titre), el("small", null, quand));
    s.append(actif, tx, pastille);
    const sujet = texte(m.sujet), corps = zone(m.corps, 10);
    const vars = el("div", "cf-variables");
    vars.append(el("span", null, "Insérer :"));
    let dernier = corps;
    sujet.addEventListener("focus", () => { dernier = sujet; }); corps.addEventListener("focus", () => { dernier = corps; });
    for (const [k, lib] of VARIABLES) {
      const v = el("button", null, "{" + k + "}"); v.type = "button"; v.title = lib;
      v.addEventListener("click", () => {
        const t = dernier, a = t.selectionStart ?? t.value.length, z = t.selectionEnd ?? a;
        t.value = t.value.slice(0, a) + "{" + k + "}" + t.value.slice(z);
        t.focus(); t.selectionStart = t.selectionEnd = a + k.length + 2;
        t.dispatchEvent(new Event("input", { bubbles: true }));
      });
      vars.append(v);
    }
    const apercu = el("div", "cf-apercu");
    const maj = () => {
      apercu.replaceChildren(el("span", "cf-apercu-titre", "Aperçu avec une demande fictive"),
        el("b", null, remplir(sujet.value, EXEMPLE, cle, signature.value)), el("pre", null, remplir(corps.value, EXEMPLE, cle, signature.value)));
    };
    sujet.addEventListener("input", maj); corps.addEventListener("input", maj); signature.addEventListener("input", maj);
    maj();
    const corpsModele = el("div", "cf-modele-corps");
    const gauche = el("div"); gauche.append(champ("Objet du mail", sujet), champ("Texte", corps), vars);
    corpsModele.append(gauche, apercu);
    d.append(s, corpsModele);
    b.append(d);
    champsModeles[cle] = { actif, sujet, corps };
  }
  const err = el("p", "alerte erreur"); err.hidden = true;
  b.append(err, pied("courriels", () => {
    const adresses = copie.value.split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
    const fausses = adresses.filter(a => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a));
    if (fausses.length) { err.textContent = "Adresse invalide : " + fausses.join(", "); err.hidden = false; throw new Error("Adresse invalide."); }
    const vides = MODELES.filter(([k]) => champsModeles[k].actif.checked && (!champsModeles[k].sujet.value.trim() || !champsModeles[k].corps.value.trim())).map(x => x[1]);
    if (vides.length) { err.textContent = "Objet et texte obligatoires pour un mail envoyé : " + vides.join(", ") + "."; err.hidden = false; throw new Error("Modèle incomplet."); }
    err.hidden = true;
    const modeles = {};
    for (const [k] of MODELES) modeles[k] = { actif: champsModeles[k].actif.checked, sujet: champsModeles[k].sujet.value.trim(), corps: champsModeles[k].corps.value.replace(/\s+$/, "") };
    return { signature: signature.value.trim(), copie_nouvelle_demande: [...new Set(adresses)], modeles };
  }));
  b.addEventListener("input", () => signalerModif("courriels"));
  b.addEventListener("change", () => signalerModif("courriels"));
  return b;
}

// Avant de quitter la page avec des modifications non enregistrées.
addEventListener("beforeunload", e => { if (modifie.formulaire || modifie.courriels) { e.preventDefault(); e.returnValue = ""; } });
