// Gestionnaire de demandes Synthesia : règles métier reprises du Gestionnaire v2
// (statuts, actions, jalons après l'envoi de la vidéo, variables des courriels, cartes du catalogue).
// Fonctions pures, sans accès au document : testables hors navigateur.

import { MODELES, DECLARATIONS_DEFAUT } from "./textes.js?v=20261219a";
import { PAGES } from "./adresses.js?v=20261219a";

export const STATUTS = {
  nouvelle:   { label: "Nouvelle demande",       court: "Nouvelle",     c: "#5A5E67", fond: "#EEF0F5" },
  production: { label: "En production",          court: "Production",   c: "#154194", fond: "#E4ECFB" },
  validation: { label: "À valider",              court: "À valider",    c: "#8A4F00", fond: "#FDF0DC" },
  modif:      { label: "Modification demandée",  court: "Modification", c: "#A12828", fond: "#FDE8E8" },
  validee:    { label: "Validée",                court: "Validée",      c: "#2E7D4F", fond: "#E3F3E8" },
  maj:        { label: "Mise à jour demandée",   court: "Mise à jour",  c: "#9A5A00", fond: "#FFF1DC" },
  supprimee:  { label: "Supprimée",              court: "Supprimée",    c: "#5A5E67", fond: "#ECECEC" }
};
export const ORDRE = ["nouvelle", "production", "validation", "modif", "validee", "maj", "supprimee"];

// Action principale proposée selon le statut (textes du Gestionnaire v2).
// courriel : modèle envoyé au demandeur quand l'action est faite (sauf « ne prévenir personne »).
export const ACTIONS = {
  nouvelle: {
    titre: "Lancer la production", label: "Marquer « en production »", action: "production", besoinLien: false, courriel: "prise_en_charge",
    texte: "Le script et le storyboard sont complets ? Passez la demande en production : le demandeur reçoit un courriel de prise en charge."
  },
  production: {
    titre: "Livrer la vidéo", label: "Envoyer pour validation", action: "livrer", besoinLien: true, courriel: "pret_a_valider",
    texte: "Collez le lien de partage Synthesia. Le demandeur reçoit un courriel avec le lien et le bouton de validation."
  },
  modif: {
    titre: "Livrer la nouvelle version", label: "Envoyer la nouvelle version", action: "livrer", besoinLien: true, courriel: "pret_a_valider",
    texte: "La modification demandée figure dans l'historique. Collez le lien de la version corrigée."
  },
  validation: {
    titre: "En attente du demandeur", label: "Relancer le demandeur", action: "relance", besoinLien: false, courriel: "relance",
    texte: "La vidéo a été envoyée. Le demandeur peut la valider ou demander une modification depuis son lien de suivi. Le champ ci-dessous permet de remplacer le lien si vous avez régénéré la vidéo entre-temps."
  },
  validee: {
    titre: "Vidéo validée", label: "", action: null,
    texte: "La vidéo est validée et signée. Le demandeur peut demander une mise à jour depuis son lien de suivi : une nouvelle version s'ouvrira alors, et celle-ci restera en ligne jusqu'à la validation de la nouvelle."
  },
  supprimee: {
    titre: "Demande supprimée", label: "", action: null,
    texte: "Aucune réponse 3 mois après l'envoi de la vidéo : la demande a été supprimée. Il n'en reste qu'une trace anonyme (référence, titre, dates). Le demandeur a été prévenu, et un courriel vous a demandé de supprimer la vidéo dans Synthesia."
  },
  maj: {
    titre: "Produire la nouvelle version", label: "Marquer « en production »", action: "production", besoinLien: false, courriel: "prise_en_charge",
    texte: "Le demandeur a demandé une mise à jour (voir l'historique). Passez la demande en production : il reçoit un courriel de prise en charge. La version validée précédente reste dans le catalogue."
  }
};

export const LIBELLES_COURRIELS = Object.assign(
  Object.fromEntries(MODELES.map(m => [m.id, m.nom])),
  { libre: "Message libre", jalon_relance: "Relance (jalon)", jalon_avert_mois: "Avertissement à un mois (jalon)",
    jalon_avert_semaine: "Avertissement à une semaine (jalon)", jalon_suppression: "Suppression (jalon)" }
);

const JOUR = 86400000;

// Jalons d'une vidéo en attente de validation : mêmes règles que la base (robot_jalons) et que le Gestionnaire v2.
// Relance à 15 jours, avertissements à 1 mois et 1 semaine de l'échéance, suppression à l'échéance (3 mois après l'envoi).
export function etatJalons(t, maintenant = Date.now()) {
  if (!["validation", "supprimee"].includes(t.statut) || !t.livreeLe || !t.echeance) return null;
  const livree = new Date(t.livreeLe).getTime(), echeance = new Date(t.echeance).getTime();
  const m = new Date(echeance); m.setMonth(m.getMonth() - 1); const moisAvant = m.getTime();
  const semaineAvant = echeance - 7 * JOUR, relancePrevue = livree + 15 * JOUR;
  const relanceSansObjet = !t.relanceAutoLe && !!(t.avertMoisLe || t.avertSemaineLe || Math.max(relancePrevue, maintenant) >= moisAvant - 7 * JOUR);
  const etape = (cle, court, nom, prevue, faite, modele, sansObjet) => ({
    cle, court, nom, prevue, modele, faite: faite ? new Date(faite).getTime() : null, sansObjet: !!sansObjet,
    du: t.statut === "validation" && !faite && !sansObjet && maintenant >= prevue
  });
  const etapes = [
    etape("livraison", "Vidéo", "Vidéo envoyée au demandeur", livree, t.livreeLe, null),
    etape("relance", "Relance", "Relance (15 jours sans réponse)", relancePrevue, t.relanceAutoLe, "relance", relanceSansObjet),
    etape("avert_mois", "J-30", "Avertissement un mois avant", moisAvant, t.avertMoisLe, "avert_suppression"),
    etape("avert_semaine", "J-7", "Avertissement une semaine avant", semaineAvant, t.avertSemaineLe, "avert_suppression"),
    etape("suppression", "Suppr.", "Suppression de la demande", echeance, t.supprimeeLe, null)
  ];
  // Seul le jalon le plus avancé part (comme le script) : relance < J-30 < J-7 < suppression.
  const dus = etapes.filter(e => e.du);
  return { etapes, du: dus.length ? dus[dus.length - 1] : null, echeance, joursRestants: Math.ceil((echeance - maintenant) / JOUR) };
}

export function derniereRelance(t) {
  const l = [t.relanceAutoLe].concat((t.historique || []).filter(h => h.evenement === "relance").map(h => h.quand))
    .filter(Boolean).map(x => new Date(x).getTime());
  return l.length ? Math.max(...l) : null;
}

export function compteurModifs(t) {
  if (t.type !== "syren") return "";
  const reste = t.modifsRestantes;
  if (reste > 0) return "Il vous reste " + reste + " demande" + (reste > 1 ? "s" : "") + " de modification pour cette vidéo.\n";
  if (reste === 0) return "Les 2 demandes de modification prévues pour cette vidéo ont été utilisées : elle peut être validée telle quelle. Pour toute situation particulière, répondez à ce courriel.\n";
  return "";
}

function delaiAvant(iso, maintenant = Date.now()) {
  const j = Math.ceil((new Date(iso).getTime() - maintenant) / JOUR);
  return j <= 0 ? "aujourd'hui" : j === 1 ? "demain" : "dans " + j + " jours";
}

// Variables des modèles de courriels. Les liens pointent vers les nouvelles pages de la plateforme.
export function variables(t, reglages = {}, extra = {}) {
  const n = (t.storyboard || []).length;
  const lien = k => PAGES.suivi + "?" + k + "=" + encodeURIComponent(t.token || "");
  return Object.assign({
    ref: t.ref + (t.version > 1 ? " v" + t.version : ""),
    titre: t.titre, demandeur: t.demandeur, email: t.email,
    duree: t.duree, urgence: t.urgence, public: t.publicVise,
    plans: n ? (n === 1 ? "1 plan" : n + " plans") : "aucun plan",
    lienVideo: t.lien || "",
    lienSuivi: lien("suivi"), lienValidation: lien("valider"), lienModification: lien("modifier"),
    lienMiseAJour: lien("mise-a-jour"), lienAttestation: lien("attestation"),
    compteurModifs: compteurModifs(t),
    dateSuppression: t.echeance ? new Date(t.echeance).toLocaleDateString("fr-FR") : "",
    delaiSuppression: t.echeance ? delaiAvant(t.echeance) : "",
    commentaire: "",
    signature: reglages.signature || "Le CAFOC\nGIP FCIP de l'académie de Reims"
  }, extra);
}

export function remplir(texte, v) {
  return String(texte || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) =>
    v[k] === undefined || v[k] === null || v[k] === "" ? (k === "compteurModifs" ? "" : "—") : String(v[k]));
}

// Modèle effectif : texte personnalisé (rangé en base) sinon texte par défaut.
export function modele(id, personnalises = {}) {
  const base = MODELES.find(m => m.id === id) || { objet: "", corps: "" };
  const p = personnalises[id] || {};
  return { objet: p.objet ?? base.objet, corps: p.corps ?? base.corps };
}

export function declarations(personnalises = {}) {
  const d = personnalises.__declarations;
  const nettes = Array.isArray(d) ? d.filter(x => String(x).trim()) : [];
  return nettes.length ? nettes : DECLARATIONS_DEFAUT;
}

// ── Cartes du catalogue e-GRETA-CFA (code HTML autonome à coller dans Moodle) ──
// La vignette reste hébergée par l'ancien site (dossier vignettes/), conservé pour cette raison.
const VIGNETTES = "https://loymaster.github.io/Gestionnaire-Synthesia/vignettes/";
const POLICE_CARTE = "font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;";
export const echapper = v => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const nomPropre = n => String(n || "").trim().toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

export function carteDefaut(t) {
  const c = t.catalogue || {};
  return {
    titre: c.titre || t.titre || "", description: c.description || "", theme: c.theme || "",
    duree: c.duree || t.duree || "", auteur: c.auteur || nomPropre(t.demandeur),
    vignette: c.vignette || VIGNETTES + t.ref + ".gif"
  };
}

export function codeCarte(c, lien) {
  const e = echapper;
  const meta = [
    c.theme ? '<span style="padding: 4px 10px; border-radius: 999px; background: #e8eef9; color: #154194; font-weight: 600;">' + e(c.theme) + '</span>' : "",
    c.duree ? '<span style="color: #5b6578;">' + e(c.duree) + '</span>' : ""
  ].filter(Boolean).join("\n      ");
  return '<!-- Carte vidéo : ' + e(c.titre) + ' -->\n'
    + '<div style="display: flex; flex-wrap: wrap; max-width: 960px; margin: 0 auto 20px; border: 1px solid #d9e1ee; border-radius: 12px; overflow: hidden; background: #ffffff; ' + POLICE_CARTE + '">\n'
    + '  <a href="' + e(lien) + '" target="_blank" rel="noopener noreferrer" style="flex: 1 1 320px; max-width: 100%; display: block; background: #0b1837;">\n'
    + '    <img src="' + e(c.vignette) + '" alt="Voir la vidéo : ' + e(c.titre) + '" width="512" height="288" loading="lazy" style="display: block; width: 100%; height: 100%; aspect-ratio: 16 / 9; object-fit: cover;">\n'
    + '  </a>\n'
    + '  <div style="flex: 999 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 10px; padding: 20px 24px;">\n'
    + (meta ? '    <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; line-height: 1.3;">\n      ' + meta + '\n    </div>\n' : "")
    + '    <h3 style="margin: 0; color: #0b1837; font-size: 20px; font-weight: 700; line-height: 1.3;">' + e(c.titre) + '</h3>\n'
    + (c.description ? '    <p style="margin: 0; color: #3f4a5c; font-size: 15px; line-height: 1.55;">' + e(c.description) + '</p>\n' : "")
    + '    <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-top: auto; padding-top: 6px;">\n'
    + '      <span style="color: #5b6578; font-size: 13px;">' + (c.auteur ? "Par " + e(c.auteur) : "") + '</span>\n'
    + '      <a href="' + e(lien) + '" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 10px 18px; border-radius: 8px; background: #154194; color: #ffffff; font-size: 14px; font-weight: 700; line-height: 1.4; text-decoration: none;">&#9654;&nbsp; Regarder la vidéo<span class="sr-only visually-hidden"> (nouvel onglet)</span></a>\n'
    + '    </div>\n'
    + '  </div>\n'
    + '</div>';
}

export function codeEnteteCatalogue(titre) {
  return '<!-- En-tête de section -->\n'
    + '<div style="max-width: 960px; margin: 8px auto 18px; padding-bottom: 10px; border-bottom: 3px solid #f39200; ' + POLICE_CARTE + '">\n'
    + '  <h2 style="margin: 0; color: #0b1837; font-size: 24px; font-weight: 700; line-height: 1.25;">' + echapper(titre) + '</h2>\n'
    + '</div>';
}
