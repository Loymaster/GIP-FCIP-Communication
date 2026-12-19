// Gestionnaire de demandes Synthesia : couche de données de l'onglet administrateur.
//
// L'onglet n'est PAS encore relié à une base : SYNTHESIA_CONNECTE vaut false, et l'onglet travaille sur
// des demandes fictives (demo.js), gardées le temps de la session du navigateur.
//
// Pour le câbler (après la fusion des bases, voir l'étude du 17/12/2026) :
//   1. créer le schéma `synthesia` dans la base de la plateforme et l'exposer à l'API ;
//   2. compléter sourceSupabase() ci-dessous (chaque méthode indique la table ou la fonction visée) ;
//   3. passer SYNTHESIA_CONNECTE à true.
// L'interface (onglet.js) n'appelle QUE les méthodes listées dans CONTRAT : les deux sources les ont toutes.

import { demandesDemo, courrielsDemo, REGLAGES_DEMO } from "./demo.js?v=20261219a";
import { ACTIONS } from "./regles.js?v=20261219a";

export const SYNTHESIA_CONNECTE = false;

export const CONTRAT = [
  "charger", "action", "remplacerLien", "changerPhase", "corrigerIdentite", "archiver", "supprimer", "purgerPieces",
  "envoyerCourriel", "jalonFait", "prolonger", "enregistrerCarte", "enregistrerModeles", "enregistrerReglages",
  "definirAutomatisation", "tableauPublic", "ouvrirCle", "cleOuverte"
];

/*
 * Forme d'une demande telle que l'onglet l'utilise (« ticket »), construite à partir des tables
 * synthesia.demandes, versions, historique et pieces (cf. construireTicket du Gestionnaire v2) :
 *   id, ref, token, type ('classique' | 'syren'), statut, lien, archive, version, modifsUtilisees, modifsRestantes,
 *   titre, publicVise, duree, urgence, demandeur, email (déchiffrés avec la clé de l'administrateur),
 *   depose, derniereValidation, livreeLe, echeance, relanceAutoLe, avertMoisLe, avertSemaineLe, supprimeeLe,
 *   contactRobot, piecesPurgees, anonymise, catalogue,
 *   versions [{ numero, statut, lien, validee, nom, fonction }],
 *   pieces [{ nom, octets, chemin, version, supprime, url, type_mime }],
 *   historique [{ acteur: 'formateur'|'admin'|'systeme', quand, evenement, texte, version }],
 *   validation { nom, fonction, signeLe, engagements, version } | null,
 *   + les champs du contenu du formulaire (script, storyboard, avatars, precisions | sujet, objectif, voixOff, publics, ton, langue, info, documents).
 */

const CLE_SESSION = "gipfcip-synthesia-demo-v1";
const maintenant = () => new Date().toISOString();

// ── Source de démonstration : tout se passe dans le navigateur, rien n'est envoyé ──
export function sourceDemo() {
  let etat = null;
  try { etat = JSON.parse(sessionStorage.getItem(CLE_SESSION) || "null"); } catch (e) { etat = null; }
  if (!etat || !Array.isArray(etat.demandes)) {
    const demandes = demandesDemo();
    etat = { demandes, courriels: courrielsDemo(demandes), modeles: {}, reglages: { ...REGLAGES_DEMO }, automatisation: { actif: true, empreinte: "DEMO-0000-0000-0000" } };
  }
  const garder = () => { try { sessionStorage.setItem(CLE_SESSION, JSON.stringify(etat)); } catch (e) { /* stockage plein ou interdit : on reste en mémoire */ } };
  const trouver = id => { const t = etat.demandes.find(d => d.id === id); if (!t) throw new Error("demande introuvable"); return t; };
  const histo = (t, evenement, texte, acteur = "admin") => t.historique.push({ acteur, quand: maintenant(), evenement, texte, version: t.version });
  const journal = (t, modele, resultat = "envoyé (démonstration, aucun courriel réel)") =>
    etat.courriels.unshift({ id: Date.now() + Math.random(), ref: t ? t.ref : "", demandeId: t ? t.id : null, modele, envoyeLe: maintenant(), resultat });
  const fini = r => { garder(); return Promise.resolve(r === undefined ? { ok: true } : r); };
  let cle = false;

  return {
    demo: true,
    charger: async () => JSON.parse(JSON.stringify({
      demandes: etat.demandes, courriels: etat.courriels, modeles: etat.modeles, reglages: etat.reglages, automatisation: etat.automatisation
    })),

    // Même contrôle que la fonction admin_action du Gestionnaire (statuts de départ autorisés)
    async action(id, nom, { lien = "", texte = "", silencieux = false } = {}) {
      const t = trouver(id);
      if (nom === "production") {
        if (!["nouvelle", "modif", "maj"].includes(t.statut)) throw new Error("passage en production impossible depuis le statut " + t.statut);
        t.statut = "production"; histo(t, "production", texte || "Production lancée sur Synthesia.");
        if (!silencieux) journal(t, "prise_en_charge");
      } else if (nom === "livrer") {
        if (!["production", "modif", "validation"].includes(t.statut)) throw new Error("livraison impossible depuis le statut " + t.statut);
        if (!/^https:\/\//.test(lien)) throw new Error("lien de vidéo invalide (il doit commencer par https://)");
        const premiere = t.statut !== "validation";
        t.statut = "validation"; t.lien = lien;
        if (premiere) {   // comme le déclencheur calendrier_jalons : échéance à 3 mois, jalons remis à zéro
          t.livreeLe = maintenant(); const e = new Date(); e.setMonth(e.getMonth() + 3); t.echeance = e.toISOString();
          t.relanceAutoLe = t.avertMoisLe = t.avertSemaineLe = null;
        }
        const v = t.versions.find(x => x.numero === t.version); if (v) v.lien = lien;
        histo(t, "livraison", texte || "Vidéo livrée, en attente de validation.");
        if (!silencieux) journal(t, "pret_a_valider");
      } else if (nom === "relance") {
        if (t.statut !== "validation") throw new Error("relance possible seulement en attente de validation");
        histo(t, "relance", "Relance envoyée."); if (!silencieux) journal(t, "relance");
      } else if (nom === "note") {
        if (!String(texte).trim()) throw new Error("note vide");
        histo(t, "note", String(texte).slice(0, 10000));
      } else throw new Error("action inconnue");
      return fini();
    },
    async remplacerLien(id, lien, { silencieux = false } = {}) {
      const t = trouver(id);
      if (!/^https:\/\//.test(lien)) throw new Error("lien de vidéo invalide (il doit commencer par https://)");
      t.lien = lien; const v = t.versions.find(x => x.numero === t.version); if (v) v.lien = lien;
      histo(t, "note", "Lien de la vidéo remplacé."); if (!silencieux) journal(t, "lien_remplace");
      return fini();
    },
    async changerPhase(id, statut) {
      const t = trouver(id); const avant = t.statut;
      if (avant === statut) return fini();
      t.statut = statut; if (statut !== "validee" && t.validation) t.validation = null;   // comme forcerPhase du Gestionnaire
      histo(t, "phase", "Phase modifiée manuellement : « " + avant + " » → « " + statut + " ».");
      return fini();
    },
    async corrigerIdentite(id, { demandeur, email }) {
      const t = trouver(id); const avant = t.email;
      if (email !== undefined) t.email = email; if (demandeur !== undefined) t.demandeur = demandeur;
      histo(t, "note", "Coordonnées du demandeur corrigées" + (email !== undefined && email !== avant ? " : " + avant + " → " + email : "") + ".");
      return fini();
    },
    async archiver(id, archive) { const t = trouver(id); t.archive = !!archive; histo(t, "note", archive ? "Demande archivée." : "Demande sortie des archives."); return fini(); },
    async supprimer(id) { etat.demandes = etat.demandes.filter(d => d.id !== id); etat.courriels = etat.courriels.filter(c => c.demandeId !== id); return fini(); },
    async purgerPieces(id) {
      const t = trouver(id); let n = 0;
      for (const p of t.pieces) if (!p.supprime) { p.supprime = true; p.url = ""; n++; }
      t.piecesPurgees = maintenant(); histo(t, "purge_pieces", n + " pièce(s) jointe(s) supprimée(s) par l'administrateur.", "admin");
      return fini(n);
    },
    async envoyerCourriel(id, modeleId, dest, { objet = "", corps = "" } = {}) {
      const t = trouver(id);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(dest)) throw new Error("adresse du destinataire invalide");
      journal(t, modeleId || "libre");
      histo(t, "note", "Courriel « " + (objet || modeleId) + " » envoyé manuellement à " + dest + ".");
      return fini();
    },
    async jalonFait(id, jalon) {
      const t = trouver(id);
      const champ = { relance: "relanceAutoLe", avert_mois: "avertMoisLe", avert_semaine: "avertSemaineLe" }[jalon];
      if (!champ) throw new Error("jalon inconnu");
      t[champ] = maintenant(); histo(t, jalon === "relance" ? "relance" : "note", "Jalon « " + jalon + " » envoyé depuis la fiche.");
      journal(t, "jalon_" + jalon);
      return fini();
    },
    async prolonger(id, dateIso) {
      const t = trouver(id);
      if (new Date(dateIso) <= new Date()) throw new Error("la nouvelle échéance doit être dans le futur");
      t.echeance = dateIso; t.avertMoisLe = t.avertSemaineLe = null;
      histo(t, "note", "Échéance de suppression reportée au " + new Date(dateIso).toLocaleDateString("fr-FR") + ".");
      return fini();
    },
    async enregistrerCarte(id, carte) { trouver(id).catalogue = { ...carte }; return fini(); },
    async enregistrerModeles(modeles) { etat.modeles = JSON.parse(JSON.stringify(modeles || {})); return fini(); },
    async enregistrerReglages(reglages) { etat.reglages = { ...etat.reglages, ...reglages }; return fini(); },
    async definirAutomatisation(actif) { etat.automatisation.actif = !!actif; return fini(); },
    async tableauPublic() {
      return etat.demandes.filter(d => !d.archive && d.statut !== "supprimee")
        .map(d => ({ ref: d.ref + (d.version > 1 ? " v" + d.version : ""), type: d.type, titre: d.titre, publicVise: d.publicVise, duree: d.duree, urgence: d.urgence, statut: d.statut, depose: d.depose }))
        .sort((a, b) => new Date(b.depose) - new Date(a.depose));
    },
    async ouvrirCle() { cle = true; return { empreinte: "DEMO-0000-0000-0000" }; },
    cleOuverte: () => cle,
    reinitialiser() { sessionStorage.removeItem(CLE_SESSION); }
  };
}

// ── Source Supabase : à câbler après la fusion des bases ──
// Chaque méthode indique ce qu'elle devra appeler dans le schéma `synthesia` de la base de la plateforme
// (fonctions reprises du Gestionnaire v2, voir ses migrations). Tant qu'elle n'est pas écrite, elle refuse.
export function sourceSupabase(/* client supabase-js, déjà connecté avec double authentification */) {
  const nonCable = quoi => async () => { throw new Error("Non relié à la base (" + quoi + ") : onglet en préparation."); };
  return {
    demo: false,
    charger: nonCable("select sur synthesia.demandes, versions, historique, pieces, courriels, reglages ; déchiffrement des identités avec la clé ouverte"),
    action: nonCable("rpc synthesia.admin_action(p_id, p_action, p_lien, p_texte) puis courriel par la fonction Edge synthesia-courriels"),
    remplacerLien: nonCable("update synthesia.demandes.lien + versions.lien, puis courriel lien_remplace"),
    changerPhase: nonCable("update synthesia.demandes.statut + insert historique (evenement 'phase')"),
    corrigerIdentite: nonCable("rechiffrement avec la clé publique puis update synthesia.demandes.identite_chiffree"),
    archiver: nonCable("update synthesia.demandes.archive"),
    supprimer: nonCable("suppression des fichiers du compartiment synthesia-pieces puis delete synthesia.demandes"),
    purgerPieces: nonCable("storage.remove puis rpc synthesia.admin_pieces_supprimees(p_chemins)"),
    envoyerCourriel: nonCable("fonction Edge synthesia-courriels, action « admin » (session en double authentification)"),
    jalonFait: nonCable("rpc synthesia.admin_jalon_fait(p_id, p_jalon) après l'envoi du courriel"),
    prolonger: nonCable("rpc synthesia.admin_prolonger(p_id, p_echeance)"),
    enregistrerCarte: nonCable("update synthesia.demandes.catalogue"),
    enregistrerModeles: nonCable("upsert synthesia.reglages (cle 'modeles')"),
    enregistrerReglages: nonCable("upsert synthesia.reglages (cle 'modeles', entrée __reglages)"),
    definirAutomatisation: nonCable("upsert synthesia.reglages (cle 'automatisation')"),
    tableauPublic: nonCable("rpc synthesia.tableau_public()"),
    ouvrirCle: nonCable("Chiffrement.ouvrirClePrivee(fichier, phrase) — chiffrement.js, inchangé"),
    cleOuverte: () => false
  };
}

export function creerSource(client) {
  return SYNTHESIA_CONNECTE ? sourceSupabase(client) : sourceDemo();
}

// Pour les textes d'aide : courriel envoyé par une action, selon le statut de départ.
export const courrielDeLAction = statut => (ACTIONS[statut] || {}).courriel || null;
