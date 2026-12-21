// Gestionnaire de demandes Synthesia : couche de données de l'onglet administrateur.
//
// Deux sources aux mêmes méthodes (CONTRAT) :
//   - sourceSupabase : la base de la plateforme (schéma `synthesia`, fusionné le 21/12/2026) ;
//   - sourceDemo : demandes fictives gardées le temps de la session, quand la plateforme tourne en démonstration
//     (config.js sans adresse Supabase) ou si SYNTHESIA_CONNECTE repasse à false.

import { demandesDemo, courrielsDemo, REGLAGES_DEMO } from "./demo.js?v=20261219a";
import { ACTIONS, modele, variables, remplir } from "./regles.js?v=20261219a";
import { CLE_PUBLIQUE, EMPREINTE } from "./cle-publique.js?v=20261221a";

export const SYNTHESIA_CONNECTE = true;

export const CONTRAT = [
  "charger", "action", "remplacerLien", "changerPhase", "corrigerIdentite", "archiver", "supprimer", "purgerPieces",
  "envoyerCourriel", "jalonFait", "prolonger", "enregistrerCarte", "enregistrerModeles", "enregistrerReglages",
  "definirAutomatisation", "tableauPublic", "ouvrirCle", "cleOuverte", "oublierCle", "lienAttestation", "peutAgir"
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
    async oublierCle() { cle = false; },
    cleOuverte: () => cle,
    async lienAttestation() { throw new Error("Démonstration : pas d'attestation PDF enregistrée."); },
    peutAgir: () => null,   // null : l'onglet suit le rôle choisi dans le bandeau de démonstration
    reinitialiser() { sessionStorage.removeItem(CLE_SESSION); }
  };
}

// ── Source Supabase : schéma `synthesia` de la base de la plateforme ──
// Le schéma n'est pas exposé à l'API : tout passe par les fonctions public.sy_admin_* (lecture : tout administrateur ;
// écriture : chargé de communication seulement, contrôlé par la base) et par la fonction Edge synthesia-courriels
// (envois Brevo, même contrôle). Les noms et adresses restent chiffrés en base : ils sont déchiffrés ici, avec le
// fichier de clé privée du chargé de communication, et ne quittent jamais le navigateur en clair (sauf vers Brevo,
// au moment d'un envoi, comme le faisait le script Google).
const FONCTION_COURRIELS = "synthesia-courriels";
const STATUTS_ACTIFS = ["nouvelle", "production", "validation", "modif", "maj"];
const COURRIEL_ACTION = { production: "prise_en_charge", livrer: "pret_a_valider", relance: "relance" };
const MODELE_JALON = { relance: "relance", avert_mois: "avert_suppression", avert_semaine: "avert_suppression" };
const ADRESSE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Clé mémorisée sur cet appareil : même base locale que le Gestionnaire v2 (même origine loymaster.github.io),
// pour qu'une clé déjà mémorisée là-bas serve ici sans rouvrir le fichier. CryptoKey NON exportable.
const BASE_LOCALE = "gestionnaire-synthesia-v2", MAGASIN = "cles", CLE_LOCALE = "admin";
function operationLocale(mode, action) {
  return new Promise((ok, ko) => {
    if (!globalThis.indexedDB) { ko(new Error("stockage local indisponible")); return; }
    const r = indexedDB.open(BASE_LOCALE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
    r.onerror = () => ko(r.error);
    r.onsuccess = () => {
      const db = r.result;
      try {
        const tx = db.transaction(MAGASIN, mode), req = action(tx.objectStore(MAGASIN));
        tx.oncomplete = () => { db.close(); ok(req && req.result); };
        tx.onerror = tx.onabort = () => { db.close(); ko(tx.error); };
      } catch (e) { db.close(); ko(e); }
    };
  });
}

function messageErreur(error, quoi) {
  const m = (error && error.message) || String(error || "");
  if (/fetch|network|failed to load/i.test(m)) return new Error("Connexion au serveur impossible. Vérifiez votre accès à Internet.");
  if (/jwt|session|not authenticated/i.test(m)) return new Error("Session expirée : reconnectez-vous à l'espace administrateur.");
  return new Error(m || ("Opération impossible" + (quoi ? " (" + quoi + ")" : "") + "."));
}

const empreinteContact = c => { try { return JSON.parse(atob(c)).e || null; } catch (e) { return null; } };

export function sourceSupabase(obtenirClient) {
  let sb = null, C = null, cle = null, essaiMemoire = false;
  let tickets = {}, lignes = {}, modelesCourants = {}, cleRobot = null, peut = false, synchro = null;

  const client = async () => { if (!sb) sb = await obtenirClient(); if (!sb) throw new Error("Base indisponible."); return sb; };
  const chiffrement = async () => {
    if (!C) { await import("./chiffrement.js?v=20261221a"); C = globalThis.Chiffrement; }
    if (!C) throw new Error("Module de chiffrement indisponible.");
    return C;
  };
  async function rpc(nom, args) {
    const { data, error } = await (await client()).rpc(nom, args);
    if (error) throw messageErreur(error, nom);
    return data;
  }
  const trouver = id => { const t = tickets[id]; if (!t) throw new Error("Demande introuvable : rechargez la page."); return t; };
  const exigerCle = () => { if (!cle) throw new Error("Ouvrez d'abord votre fichier de clé (Configuration) : l'adresse du demandeur est chiffrée."); };
  const exigerAgir = () => { if (!peut) throw new Error("Réservé au chargé de communication : votre accès permet de consulter."); };

  // Clé mémorisée : rechargée si elle correspond à la clé du site et déchiffre réellement
  async function chargerCleMemorisee() {
    essaiMemoire = true;
    try {
      const e = await operationLocale("readonly", m => m.get(CLE_LOCALE));
      if (!e || !e.cle || e.empreinte !== EMPREINTE) return false;
      const X = await chiffrement();
      const essai = await X.chiffrer({ essai: 1 }, CLE_PUBLIQUE);
      if ((await X.dechiffrer(essai, e.cle)).essai !== 1) return false;
      cle = e.cle; return true;
    } catch (e) { return false; }
  }

  async function dechiffrer(texte) {
    if (!texte || !cle) return null;
    try { return await (await chiffrement()).dechiffrer(texte, cle); } catch (e) { return { illisible: true }; }
  }

  // Envoi par la fonction Edge (Brevo). Le texte est rempli ici ; la fonction vérifie que l'appelant est le chargé de communication.
  async function envoyer(t, { modele, destinataire, objet, corps, jalon }) {
    const { data, error } = await (await client()).functions.invoke(FONCTION_COURRIELS, {
      body: { action: "admin", id: t.id, destinataire, nom: t.demandeur || "", objet, corps, modele: modele || "libre", jalon: jalon || undefined }
    });
    if (error) {
      let detail = "";
      try { const j = await error.context.json(); detail = j && j.erreur; } catch (e) { /* réponse sans corps */ }
      throw new Error("Courriel non envoyé : " + (detail || error.message || "erreur inconnue") + ".");
    }
    if (!data || data.ok !== true) throw new Error("Courriel non envoyé : " + ((data && data.erreur) || "réponse inattendue") + ".");
    return data;
  }
  function texteModele(id, t, extra) {
    const m = modele(id, modelesCourants);
    const v = variables(t, modelesCourants.__reglages || {}, extra);
    return { objet: remplir(m.objet, v), corps: remplir(m.corps, v) };
  }

  function construireTicket(d, ident, urls) {
    const c = d.contenu || {};
    const syren = d.type === "syren";
    const vs = (d.versions || []).slice().sort((a, b) => a.numero - b.numero);
    const vval = vs.slice().reverse().find(v => v.statut === "validee" || v.statut === "remplacee") || null;
    const anonyme = !!d.anonymise_le;
    const demandeur = anonyme ? "(anonymisé)" : ident && ident.illisible ? "(illisible)" : (ident && ident.demandeur) || "";
    const t = Object.assign({}, c, {
      id: d.id, ref: d.ref, token: d.token, type: d.type, statut: d.statut, lien: d.lien || "",
      archive: !!d.archive, version: d.version, modifsUtilisees: d.modifs_utilisees,
      modifsRestantes: syren ? Math.max(0, 2 - d.modifs_utilisees) : null,
      titre: c.titre || c.sujet || "(sans titre)",
      publicVise: c.publicVise || "", duree: c.duree || "", urgence: c.urgence || "Normal",
      demandeur, email: anonyme || !ident || ident.illisible ? "" : (ident.email || ""),
      identiteIllisible: !!(ident && ident.illisible), identiteVerrouillee: !anonyme && !!d.identite_chiffree && !ident,
      depose: d.depose_le, derniereValidation: d.derniere_validation_le,
      livreeLe: d.livree_le, echeance: d.echeance_suppression, relanceAutoLe: d.relance_auto_le,
      avertMoisLe: d.avert_mois_le, avertSemaineLe: d.avert_semaine_le, supprimeeLe: d.supprimee_le,
      contactRobot: !!d.contact_robot, piecesPurgees: d.pieces_purgees_le, anonymise: d.anonymise_le, accuse: d.accuse_envoye_le,
      catalogue: d.catalogue || null,
      versions: vs.map(v => ({ numero: v.numero, statut: v.statut, lien: v.lien, validee: v.valide_le,
        nom: v.validation && v.validation.nom, fonction: v.validation && v.validation.fonction })),
      pieces: (d.pieces || []).map(p => ({ nom: p.nom, octets: p.taille, chemin: p.chemin, version: p.version,
        supprime: !!p.supprime_le, url: p.supprime_le ? "" : (urls[p.chemin] || ""), type_mime: p.type_mime })),
      historique: (d.historique || []).map(h => ({ acteur: h.acteur, quand: h.quand, evenement: h.evenement, texte: h.texte || "", version: h.version })),
      attestations: (d.attestations || []).map(a => ({ chemin: a.chemin, version: a.version, signeLe: a.signe_le, creeLe: a.cree_le, conserverJusqua: a.conserver_jusqua })),
      validation: vval && vval.validation ? {
        nom: vval.validation.nom || "", fonction: vval.validation.fonction || "", signeLe: vval.validation.signe_le || vval.valide_le,
        engagements: vval.validation.declarations || [], version: vval.numero
      } : null
    });
    if (!Array.isArray(t.storyboard)) t.storyboard = [];
    return t;
  }

  // Adresse chiffrée pour les envois automatiques : (re)créée avec la clé robot du serveur pour les demandes en cours
  // dont l'adresse a été chiffrée avec l'ancienne clé du script Google, ou pas encore chiffrée (comme synchroniserContacts du v2).
  async function synchroniserContacts(liste) {
    if (!cleRobot || !cleRobot.publique || !cle) return 0;
    const X = await chiffrement();
    let n = 0;
    for (const { d, ident } of liste) {
      if (!STATUTS_ACTIFS.includes(d.statut) || !ident || ident.illisible || !ident.email) continue;
      if (d.contact_robot && empreinteContact(d.contact_robot) === cleRobot.empreinte) continue;
      try {
        const c = await X.chiffrerRobot({ email: ident.email, nom: ident.demandeur || "" }, cleRobot.publique);
        await rpc("sy_admin_maj", { p_id: d.id, p_patch: { contact_robot: c }, p_note: null });
        n++; if (tickets[d.id]) tickets[d.id].contactRobot = true;
      } catch (e) { console.warn("adresse chiffrée non mise à jour pour " + d.ref, e); }
    }
    return n;
  }

  async function charger() {
    if (!cle && !essaiMemoire) await chargerCleMemorisee();
    const r = await rpc("sy_admin_lire", {});
    peut = r.peut_agir === true;
    const regl = r.reglages || {};
    modelesCourants = regl.modeles && typeof regl.modeles === "object" ? regl.modeles : {};
    cleRobot = regl.cle_robot || null;
    const reglages = Object.assign({}, modelesCourants.__reglages || {});
    if (!reglages.adresseReponse && reglages.adresseExpediteur) reglages.adresseReponse = reglages.adresseExpediteur;

    const chemins = [];
    for (const d of r.demandes || []) for (const p of d.pieces || []) if (!p.supprime_le) chemins.push(p.chemin);
    const urls = {};
    if (chemins.length) {
      const su = await (await client()).storage.from("synthesia-pieces").createSignedUrls(chemins, 3600 * 8);
      for (const x of (su.data || [])) if (x.signedUrl) urls[x.path] = x.signedUrl;
    }
    const idents = await Promise.all((r.demandes || []).map(d => d.anonymise_le ? null : dechiffrer(d.identite_chiffree)));
    tickets = {}; lignes = {};
    const demandes = (r.demandes || []).map((d, i) => { lignes[d.id] = d; return (tickets[d.id] = construireTicket(d, idents[i], urls)); });
    const courriels = (r.courriels || []).map(c => ({ id: c.id, ref: (tickets[c.demande_id] || {}).ref || "", demandeId: c.demande_id,
      modele: c.modele, envoyeLe: c.envoye_le, resultat: c.resultat }));
    if (cle && !synchro) synchro = synchroniserContacts((r.demandes || []).map((d, i) => ({ d, ident: idents[i] }))).finally(() => { synchro = null; });
    return JSON.parse(JSON.stringify({
      demandes, courriels, modeles: modelesCourants, reglages,
      automatisation: { actif: !!(regl.automatisation || {}).actif, empreinte: (cleRobot && cleRobot.empreinte) || "" },
      peutAgir: peut, cleOuverte: !!cle,
      attestationsOrphelines: (r.attestations_orphelines || []).map(a => ({ chemin: a.chemin, ref: a.ref, version: a.version, signeLe: a.signe_le, conserverJusqua: a.conserver_jusqua })),
      rappels: r.rappels || []
    }));
  }

  return {
    demo: false,
    charger,
    peutAgir: () => peut,

    async action(id, nom, { lien = "", texte = "", silencieux = false } = {}) {
      exigerAgir();
      const t = trouver(id);
      const courriel = nom === "note" ? null : COURRIEL_ACTION[nom];
      if (courriel && !silencieux) { exigerCle(); if (!t.email) throw new Error("Adresse du demandeur illisible : corrigez-la, ou cochez « Ne pas prévenir le demandeur »."); }
      await rpc("sy_admin_action", { p_id: id, p_action: nom, p_lien: lien || null, p_texte: texte || null });
      if (courriel && !silencieux) {
        const m = texteModele(courriel, t, nom === "livrer" ? { lienVideo: lien } : {});
        try { await envoyer(t, { modele: courriel, destinataire: t.email, ...m }); }
        catch (e) { throw new Error("Action enregistrée. " + e.message + " Renvoyez-le depuis « Envoyer un courriel » de la fiche."); }
      }
      return { ok: true };
    },
    async remplacerLien(id, lien, { silencieux = false } = {}) {
      exigerAgir();
      const t = trouver(id);
      if (!silencieux) { exigerCle(); if (!t.email) throw new Error("Adresse du demandeur illisible : corrigez-la, ou cochez « Ne pas prévenir le demandeur »."); }
      await rpc("sy_admin_action", { p_id: id, p_action: "remplacer_lien", p_lien: lien, p_texte: null });
      if (!silencieux) {
        const m = texteModele("lien_remplace", t, { lienVideo: lien });
        try { await envoyer(t, { modele: "lien_remplace", destinataire: t.email, ...m }); }
        catch (e) { throw new Error("Lien remplacé. " + e.message); }
      }
      return { ok: true };
    },
    changerPhase: async (id, statut) => { exigerAgir(); return rpc("sy_admin_maj", { p_id: id, p_patch: { statut }, p_note: null }); },
    async corrigerIdentite(id, { demandeur, email }) {
      exigerAgir(); exigerCle();
      const t = trouver(id);
      const ident = { demandeur: demandeur !== undefined ? demandeur : (t.identiteIllisible ? "" : t.demandeur), email: email !== undefined ? email : t.email };
      if (!ADRESSE.test(ident.email || "")) throw new Error("Adresse invalide : la correction n'a pas été enregistrée.");
      const X = await chiffrement();
      const patch = { identite_chiffree: await X.chiffrer(ident, CLE_PUBLIQUE) };
      if (STATUTS_ACTIFS.includes(t.statut) && cleRobot && cleRobot.publique) patch.contact_robot = await X.chiffrerRobot({ email: ident.email, nom: ident.demandeur || "" }, cleRobot.publique);
      return rpc("sy_admin_maj", { p_id: id, p_patch: patch, p_note: null });
    },
    archiver: async (id, archive) => { exigerAgir(); return rpc("sy_admin_maj", { p_id: id, p_patch: { archive: !!archive }, p_note: null }); },
    // Fichiers d'abord (si le stockage refuse, rien n'est supprimé), puis la demande ; les attestations PDF restent 5 ans.
    async supprimer(id) {
      exigerAgir();
      const t = trouver(id);
      const chemins = (t.pieces || []).filter(p => !p.supprime).map(p => p.chemin);
      if (chemins.length) {
        const { error } = await (await client()).storage.from("synthesia-pieces").remove(chemins);
        if (error) throw messageErreur(error, "pièces jointes");
      }
      return rpc("sy_admin_supprimer", { p_id: id });
    },
    async purgerPieces(id) {
      exigerAgir();
      const chemins = (trouver(id).pieces || []).filter(p => !p.supprime).map(p => p.chemin);
      if (!chemins.length) return 0;
      const { error } = await (await client()).storage.from("synthesia-pieces").remove(chemins);
      if (error) throw messageErreur(error, "pièces jointes");
      return rpc("sy_admin_pieces_supprimees", { p_chemins: chemins });
    },
    async envoyerCourriel(id, modeleId, dest, { objet = "", corps = "" } = {}) {
      exigerAgir();
      const t = trouver(id);
      if (!ADRESSE.test(dest || "")) throw new Error(cle ? "Adresse du destinataire invalide." : "Indiquez un destinataire, ou ouvrez votre fichier de clé (Configuration) pour écrire au demandeur.");
      return envoyer(t, { modele: modeleId || "libre", destinataire: dest, objet, corps });
    },
    // Le jalon est envoyé puis noté par la fonction Edge (comme l'entretien quotidien, mais « envoi anticipé »).
    async jalonFait(id, jalon) {
      exigerAgir(); exigerCle();
      const t = trouver(id);
      const m = MODELE_JALON[jalon];
      if (!m) throw new Error("Jalon inconnu.");
      if (!t.email) throw new Error(t.ref + " : adresse du demandeur illisible.");
      return envoyer(t, { modele: m, destinataire: t.email, jalon, ...texteModele(m, t) });
    },
    prolonger: async (id, dateIso) => { exigerAgir(); return rpc("sy_admin_prolonger", { p_id: id, p_echeance: dateIso }); },
    enregistrerCarte: async (id, carte) => { exigerAgir(); return rpc("sy_admin_maj", { p_id: id, p_patch: { catalogue: carte }, p_note: null }); },
    async enregistrerModeles(modeles) {
      exigerAgir();
      const valeur = JSON.parse(JSON.stringify(modeles || {}));
      if (!("__reglages" in valeur) && modelesCourants.__reglages) valeur.__reglages = modelesCourants.__reglages;
      return rpc("sy_admin_reglages", { p_cle: "modeles", p_valeur: valeur });
    },
    // Réglages rangés avec les modèles (entrée __reglages, comme dans le Gestionnaire) ; la fonction Edge lit adresseExpediteur.
    async enregistrerReglages(reglages) {
      exigerAgir();
      for (const k of ["adresseReponse", "adresseNotif"]) {
        const v = String(reglages[k] || "").trim();
        if (v && !ADRESSE.test(v)) throw new Error("Adresse invalide : « " + v + " ».");
      }
      const r = Object.assign({}, modelesCourants.__reglages || {}, reglages);
      r.adresseExpediteur = String(r.adresseReponse || "").trim();
      return rpc("sy_admin_reglages", { p_cle: "modeles", p_valeur: Object.assign({}, modelesCourants, { __reglages: r }) });
    },
    definirAutomatisation: async actif => { exigerAgir(); return rpc("sy_admin_reglages", { p_cle: "automatisation", p_valeur: { actif: !!actif, maj_le: new Date().toISOString() } }); },
    async tableauPublic() {
      const L = await rpc("sy_tableau_public", {});
      return (L || []).map(d => ({ ref: d.ref + (d.version > 1 ? " v" + d.version : ""), type: d.type, titre: d.titre, publicVise: d.public_vise,
        duree: d.duree, urgence: d.urgence, statut: d.statut, depose: d.depose_le }));
    },
    async ouvrirCle(texte, phrase, memoriser = false) {
      if (!texte) throw new Error("Choisissez votre fichier de clé privée.");
      const o = await (await chiffrement()).ouvrirClePrivee(texte, phrase);
      if (o.empreinte !== EMPREINTE) throw new Error("Ce fichier ne correspond pas à la clé du site (empreinte " + o.empreinte + ", attendue " + EMPREINTE + ").");
      cle = o.cle;
      let memorisee = false;
      if (memoriser && !o.cle.extractable) {
        try { await operationLocale("readwrite", m => m.put({ cle: o.cle, empreinte: o.empreinte, le: new Date().toISOString() }, CLE_LOCALE)); memorisee = true; }
        catch (e) { console.warn("mémorisation de la clé impossible", e); }
      }
      return { empreinte: o.empreinte, memorisee };
    },
    async oublierCle() {
      cle = null; essaiMemoire = true;
      try { await operationLocale("readwrite", m => m.delete(CLE_LOCALE)); } catch (e) { /* rien à oublier */ }
    },
    cleOuverte: () => !!cle,
    // Attestation PDF conservée 5 ans : adresse temporaire (2 minutes) pour la télécharger
    async lienAttestation(chemin, nom) {
      const { data, error } = await (await client()).storage.from("synthesia-attestations").createSignedUrl(chemin, 120, { download: nom || true });
      if (error) throw messageErreur(error, "attestation");
      return data.signedUrl;
    }
  };
}

export function creerSource(obtenirClient) {
  return SYNTHESIA_CONNECTE && obtenirClient ? sourceSupabase(obtenirClient) : sourceDemo();
}

// Pour les textes d'aide : courriel envoyé par une action, selon le statut de départ.
export const courrielDeLAction = statut => (ACTIONS[statut] || {}).courriel || null;
