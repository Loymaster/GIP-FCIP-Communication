// Accès à Supabase : connexion, contrôle du statut d'administrateur, lecture
// des demandes. En mode démonstration (SUPABASE_URL vide), tout reste dans le
// navigateur : aucune requête réseau, données fictives.

import { SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, SUPABASE_JS } from "./config.js";

export const DEMO = !SUPABASE_URL;
export const DEMO_IDENTIFIANT = "demo@gip-fcip.fr";
export const DEMO_MOT_DE_PASSE = "demonstration";
const CLE_DEMO = "gipfcip-com-demo-admin";

let client = null;
async function supabase() {
  if (DEMO) return null;
  if (!client) {
    const { createClient } = await import(SUPABASE_JS);
    client = createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "gipfcip-com-auth" }
    });
  }
  return client;
}

// Client de la session, pour les modules qui parlent directement à la base (onglet Synthesia) :
// un seul client par page, pour ne pas avoir deux rafraîchissements de session concurrents. null en démonstration.
export async function clientSupabase() { return supabase(); }

function messageErreur(err) {
  const code = err && (err.code || "");
  const msg = (err && err.message) || "";
  if (code === "invalid_credentials" || /invalid login credentials/i.test(msg))
    return "Identifiant ou mot de passe incorrect.";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(msg))
    return "Ce compte n'est pas encore confirmé. Contactez le chargé de communication.";
  if (err && (err.status === 429 || /rate limit|too many/i.test(msg)))
    return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
  if (/fetch|network|failed to load/i.test(msg))
    return "Connexion au serveur impossible. Vérifiez votre accès à Internet.";
  return "La connexion a échoué. Réessayez, puis contactez le chargé de communication si le problème persiste.";
}

// Renvoie { ok: true, admin } ou { ok: false, erreur }.
export async function connecter(identifiant, motDePasse) {
  const email = String(identifiant || "").trim().toLowerCase();
  if (!email || !motDePasse) return { ok: false, erreur: "Renseignez l'identifiant et le mot de passe." };

  if (DEMO) {
    if (email === DEMO_IDENTIFIANT && motDePasse === DEMO_MOT_DE_PASSE) {
      sessionStorage.setItem(CLE_DEMO, "1");
      return { ok: true, admin: adminDemo() };
    }
    return { ok: false, erreur: "Identifiant ou mot de passe incorrect." };
  }

  try {
    const sb = await supabase();
    const { data, error } = await sb.auth.signInWithPassword({ email, password: motDePasse });
    if (error) return { ok: false, erreur: messageErreur(error) };
    const admin = await ficheAdministrateur(sb, data.user);
    if (!admin) {
      await sb.auth.signOut();
      return { ok: false, erreur: "Ce compte n'a pas accès à l'espace administrateur." };
    }
    return { ok: true, admin };
  } catch (e) {
    return { ok: false, erreur: messageErreur(e) };
  }
}

async function ficheAdministrateur(sb, user) {
  if (!user) return null;
  const { data, error } = await sb
    .from("administrateurs")
    .select("nom, fonction, role, lecture_seule")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error || !data) return null;
  return { nom: data.nom || user.email, fonction: data.fonction || "", email: user.email, role: data.lecture_seule ? "lecteur" : (data.role || "charge") };
}

// En démonstration, le rôle se choisit dans le bandeau pour essayer les deux côtés du circuit.
const CLE_ROLE_DEMO = "gipfcip-com-demo-role";
const ROLES_DEMO = ["charge", "responsable", "lecteur"];
export function roleDemo() { const r = sessionStorage.getItem(CLE_ROLE_DEMO); return ROLES_DEMO.includes(r) ? r : "charge"; }
export function choisirRoleDemo(role) { sessionStorage.setItem(CLE_ROLE_DEMO, ROLES_DEMO.includes(role) ? role : "charge"); }
function adminDemo() {
  const role = roleDemo();
  return { nom: "Compte de démonstration", fonction: role === "responsable" ? "Responsable de la communication" : role === "lecteur" ? "Consultation seule" : "Chargé de communication",
           email: DEMO_IDENTIFIANT, role };
}

// Administrateur connecté, ou null.
export async function adminCourant() {
  if (DEMO) return sessionStorage.getItem(CLE_DEMO) === "1" ? adminDemo() : null;
  try {
    const sb = await supabase();
    const { data } = await sb.auth.getUser();
    return await ficheAdministrateur(sb, data && data.user);
  } catch (e) {
    return null;
  }
}

// Changement du mot de passe de l'administrateur connecté. Renvoie { ok, erreur }.
export async function changerMotDePasse(nouveau) {
  if (DEMO) return { ok: false, erreur: "Indisponible en démonstration." };
  try {
    const sb = await supabase();
    const { error } = await sb.auth.updateUser({ password: nouveau });
    if (!error) return { ok: true };
    if (error.code === "same_password") return { ok: false, erreur: "Choisissez un mot de passe différent de l'actuel." };
    if (error.code === "weak_password") return { ok: false, erreur: "Mot de passe trop faible : allongez-le ou variez les caractères." };
    if (error.code === "reauthentication_needed") return { ok: false, erreur: "Reconnectez-vous puis recommencez." };
    return { ok: false, erreur: messageErreur(error) };
  } catch (e) {
    return { ok: false, erreur: messageErreur(e) };
  }
}

export async function deconnecter() {
  if (DEMO) { sessionStorage.removeItem(CLE_DEMO); return; }
  const sb = await supabase();
  await sb.auth.signOut();
}

const COLONNES = "id, reference, demandeur_nom, demandeur_email, service, dispositif, objet, description, " +
  "supports, autre_support, diffusion, public_cible, quantite, echeance, urgence, budget, mentions, " +
  "elements, contraintes, statut, depose_le, maj_le, avis_resp, avis_resp_motif, avis_resp_le, " +
  "avis_charge, avis_charge_motif, avis_charge_le, arbitrage_demande_le, decision, decision_le, " +
  "decision_motif, motif_visible, commentaires_charge_visibles, devis_statut";

// Toutes les demandes lisibles par l'administrateur (volume : quelques
// dizaines par an), triées par échéance. Lève une erreur en cas d'échec.
export async function chargerDemandes() {
  if (DEMO) {
    const { demandesDemo } = await import("./demo.js?v=20261215a");
    return demandesDemo().map(d => ({ ...d }));
  }
  const sb = await supabase();
  const { data, error } = await sb
    .from("demandes")
    .select(COLONNES)
    .order("echeance", { ascending: true, nullsFirst: false })
    .order("depose_le", { ascending: true });
  if (error) throw new Error(error.message || "Lecture des demandes impossible.");
  return data || [];
}

// ── Circuit de validation ──
// Les règles sont appliquées par la base (fonctions donner_avis, arbitrer,
// changer_statut). En démonstration, demo.js reproduit les mêmes règles.

function erreurAction(error) {
  const msg = (error && error.message) || "";
  if (/fetch|network|failed to load/i.test(msg)) return new Error("Connexion au serveur impossible. Vérifiez votre accès à Internet.");
  return new Error(msg || "L'opération a échoué.");
}

async function rpc(nom, args) {
  if (DEMO) {
    const demo = await import("./demo.js?v=20261215a");
    return demo.actionDemo(nom, args, roleDemo());
  }
  const sb = await supabase();
  const { error } = await sb.rpc(nom, args);
  if (error) throw erreurAction(error);
}

export const donnerAvis = (id, avis, motif, motifVisible) =>
  rpc("donner_avis", { p_demande: id, p_avis: avis, p_motif: motif || "", p_motif_visible: !!motifVisible });
export const arbitrer = (id, decision, motif, motifVisible, commentairesVisibles) =>
  rpc("arbitrer", { p_demande: id, p_decision: decision, p_motif: motif || "", p_motif_visible: !!motifVisible,
                    p_commentaires_charge_visibles: !!commentairesVisibles });
export const changerStatut = (id, statut) => rpc("changer_statut", { p_demande: id, p_statut: statut });
export const changerStatutDevis = (id, statut) => rpc("changer_statut_devis", { p_demande: id, p_statut: statut });

// Journal et mails d'une demande.
export async function chargerSuivi(id) {
  if (DEMO) {
    const demo = await import("./demo.js?v=20261215a");
    return demo.suiviDemo(id);
  }
  const sb = await supabase();
  const [j, c] = await Promise.all([
    sb.from("demandes_journal").select("le, auteur, action").eq("demande_id", id).order("le", { ascending: true }),
    sb.from("courriels").select("nature, destinataire, statut, cree_le, envoye_le, erreur").eq("demande_id", id).order("cree_le", { ascending: true })
  ]);
  if (j.error) throw erreurAction(j.error);
  if (c.error) throw erreurAction(c.error);
  return { journal: j.data || [], courriels: c.data || [] };
}

// ── Calendrier des publications (table calendrier_publications) ──
const COLS_PUB = "id, jour, plateforme, categorie, importante, lien, statut, publie_le, texte, prevue, categorie_prevue";
export async function chargerPublications(du, au) {
  if (DEMO) {
    const demo = await import("./demo.js?v=20261215a");
    return demo.publicationsDemo().filter(p => p.jour >= du && p.jour <= au);
  }
  const sb = await supabase();
  const { data, error } = await sb.from("calendrier_publications").select(COLS_PUB)
    .gte("jour", du).lte("jour", au).order("jour");
  if (error) throw erreurAction(error);
  return data || [];
}

// Enregistre une ligne du calendrier : la plage prévue (prévisionnel) et la publication (effectif).
// id : ligne existante, ou null pour en créer une le jour k.
// v = { prevue, categorie_prevue, importante, statut, categorie, publie_le, lien }
// Une ligne sans plage prévue ni publication est supprimée (avec ses relevés).
export async function enregistrerPlage(id, k, plateforme, v) {
  const publie = v.statut === "publie";
  const ligne = {
    prevue: !!v.prevue,
    categorie_prevue: v.prevue ? v.categorie_prevue : null,
    importante: !!v.importante,
    statut: publie ? "publie" : "non_publie",
    publie_le: publie ? (v.publie_le || k) : null,
    categorie: publie ? (v.categorie || v.categorie_prevue) : v.categorie_prevue,
    lien: (v.lien || "").trim() || null
  };
  if (ligne.lien && !/^https:\/\/\S+$/.test(ligne.lien)) throw new Error("Le lien doit commencer par https:// et ne pas contenir d'espace.");
  if (ligne.prevue && !ligne.categorie_prevue) throw new Error("Choisissez le service de la plage prévue.");
  const supprimer = !ligne.prevue && !publie;
  if (!supprimer && !ligne.categorie) throw new Error("Choisissez le service qui a publié.");
  // Une publication hors prévision est rangée à sa date de publication.
  if (!ligne.prevue && publie) ligne.jour = ligne.publie_le;
  else if (!id) ligne.jour = k;
  if (DEMO) {
    const demo = await import("./demo.js?v=20261215a");
    return demo.enregistrerPlageDemo(id, plateforme, ligne, supprimer);
  }
  const sb = await supabase();
  if (supprimer) {
    if (id) { const { error } = await sb.from("calendrier_publications").delete().eq("id", id); if (error) throw erreurAction(error); }
    return null;
  }
  if (id) {
    const { error } = await sb.from("calendrier_publications").update(ligne).eq("id", id);
    if (error) throw erreurImport(error);
    return id;
  }
  const { data, error } = await sb.from("calendrier_publications").insert({ plateforme, ...ligne }).select("id").single();
  if (error) throw erreurImport(error);
  return data.id;
}

// Relevés de performance (administrateurs seulement).
export async function chargerMesures(ids) {
  if (!ids.length) return [];
  if (DEMO) { const demo = await import("./demo.js?v=20261215a"); return demo.mesuresDemo().filter(m => ids.includes(m.publication_id)); }
  const sb = await supabase();
  const res = [];
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await sb.from("publications_mesures").select("*").in("publication_id", ids.slice(i, i + 150)).order("releve_le");
    if (error) throw erreurAction(error);
    res.push(...(data || []));
  }
  return res;
}
export async function ajouterMesure(publicationId, m) {
  if (DEMO) { const demo = await import("./demo.js?v=20261215a"); return demo.ajouterMesureDemo(publicationId, m); }
  const sb = await supabase();
  const { error } = await sb.from("publications_mesures").insert({ publication_id: publicationId, ...m });
  if (error) throw erreurAction(error);
}
export async function supprimerMesure(id) {
  if (DEMO) { const demo = await import("./demo.js?v=20261215a"); return demo.supprimerMesureDemo(id); }
  const sb = await supabase();
  const { error } = await sb.from("publications_mesures").delete().eq("id", id);
  if (error) throw erreurAction(error);
}

// Import de l'export LinkedIn : une ligne validée dans l'écran de vérification.
// l = { plageId (ou null : publication hors prévision), categorie, lien, publie_le, texte, mesures }
// La plage garde sa date prévue ; elle reçoit le post (lien, statut publié, date réelle, service, texte) ;
// le relevé importé du même jour est remplacé, pour qu'un ré-import ne crée pas de doublon.
export async function importerPublicationLinkedIn(l, dateReleve) {
  const maj = { categorie: l.categorie, lien: l.lien, statut: "publie", publie_le: l.publie_le, texte: l.texte || null };
  const mesure = { releve_le: dateReleve, source: "export_linkedin" };
  for (const [k, v] of Object.entries(l.mesures || {})) if (v != null) mesure[k] = v;
  if (DEMO) { const demo = await import("./demo.js?v=20261215a"); return demo.importerLinkedInDemo(l, maj, mesure); }
  const sb = await supabase();
  let id = l.plageId;
  if (id) {
    const { error } = await sb.from("calendrier_publications").update(maj).eq("id", id);
    if (error) throw erreurImport(error);
  } else {
    const { data, error } = await sb.from("calendrier_publications")
      .insert({ jour: l.publie_le, plateforme: "LinkedIn", importante: false, prevue: false, ...maj }).select("id").single();
    if (error) throw erreurImport(error);
    id = data.id;
  }
  const { error: e1 } = await sb.from("publications_mesures").delete()
    .eq("publication_id", id).eq("releve_le", dateReleve).eq("source", "export_linkedin");
  if (e1) throw erreurAction(e1);
  const { error: e2 } = await sb.from("publications_mesures").insert({ publication_id: id, ...mesure });
  if (e2) throw erreurAction(e2);
  return id;
}
function erreurImport(error) {
  if (error && error.code === "23505") {
    return new Error(/lien/.test(error.message || "") ? "Ce lien est déjà enregistré sur une autre plage du calendrier."
      : "Le calendrier a déjà une ligne pour cette plateforme ce jour-là : rattachez la publication à cette plage.");
  }
  return erreurAction(error);
}

// ── Configuration des demandes de production (formulaire et modèles de mails) ──
// Lecture : tout administrateur. Modification : chargé et responsable (la base
// refuse la consultation seule). En démonstration : gardée dans l'onglet.
const CLE_CONFIG_DEMO = "gipfcip-com-demo-config";
export async function chargerConfiguration() {
  const { completerFormulaire, completerCourriels } = await import("./configuration-defaut.js?v=20261215a");
  if (DEMO) {
    let c = {}; try { c = JSON.parse(sessionStorage.getItem(CLE_CONFIG_DEMO) || "{}"); } catch (e) { c = {}; }
    return {
      formulaire: { valeur: completerFormulaire(c.formulaire), modifie_le: null, modifie_par: null },
      courriels: { valeur: completerCourriels(c.courriels), modifie_le: null, modifie_par: null }
    };
  }
  const sb = await supabase();
  const { data, error } = await sb.from("configuration").select("cle, valeur, modifie_le, modifie_par");
  if (error) throw new Error(error.message || "Lecture de la configuration impossible.");
  const par = Object.fromEntries((data || []).map(r => [r.cle, r]));
  return {
    formulaire: { ...par.formulaire, valeur: completerFormulaire(par.formulaire && par.formulaire.valeur) },
    courriels: { ...par.courriels, valeur: completerCourriels(par.courriels && par.courriels.valeur) }
  };
}
export async function enregistrerConfiguration(cle, valeur) {
  if (DEMO) {
    if (roleDemo() === "lecteur") throw new Error("Votre accès permet de consulter la configuration, pas de la modifier.");
    let c = {}; try { c = JSON.parse(sessionStorage.getItem(CLE_CONFIG_DEMO) || "{}"); } catch (e) { c = {}; }
    c[cle] = valeur; sessionStorage.setItem(CLE_CONFIG_DEMO, JSON.stringify(c));
    return { modifie_le: new Date().toISOString(), modifie_par: "Compte de démonstration" };
  }
  const sb = await supabase();
  const { data, error } = await sb.from("configuration").update({ valeur }).eq("cle", cle).select("modifie_le, modifie_par");
  if (error) throw erreurAction(error);
  if (!data || !data.length) throw new Error("Votre accès permet de consulter la configuration, pas de la modifier.");
  return data[0];
}

// ── Indicateurs outils (table usages_outils, mesure anonyme, lecture admin) ──
// Toutes les lignes depuis « depuis » (ISO), lues par pages de 1 000. null en démonstration.
export async function chargerUsagesOutils(depuis) {
  if (DEMO) return null;
  const sb = await supabase();
  const lignes = [], PAGE = 1000;
  for (let i = 0; i < 200; i++) {
    let q = sb.from("usages_outils").select("id, cree_le, outil, evenement, detail, valeur, visite, appareil, admin").order("id").range(i * PAGE, i * PAGE + PAGE - 1);
    if (depuis) q = q.gte("cree_le", depuis);
    const { data, error } = await q;
    if (error) throw erreurAction(error);
    lignes.push(...(data || []));
    if (!data || data.length < PAGE) break;
  }
  return lignes;
}

// ── Devis joints aux demandes (table demandes_devis + compartiment Storage privé « devis ») ──
// Lecture et téléchargement : tout administrateur. Joindre, modifier, retirer : chargé et
// responsable (la base refuse la consultation seule). En démonstration : en mémoire.
export const DEVIS_TAILLE_MAX = 10 * 1024 * 1024;
export const DEVIS_TYPES = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  odt: "application/vnd.oasis.opendocument.text", ods: "application/vnd.oasis.opendocument.spreadsheet"
};
const COLS_DEVIS = "id, demande_id, chemin, nom_fichier, type_mime, taille, fournisseur, montant, ajoute_le, ajoute_par";
const REFUS_DEVIS = "Votre accès permet de consulter les devis, pas de les modifier.";

// Contrôle avant envoi : renvoie { ext, type } ou lève une erreur lisible.
export function verifierFichierDevis(f) {
  const ext = ((f.name || "").match(/\.([A-Za-z0-9]{1,5})$/) || [])[1];
  const type = ext && DEVIS_TYPES[ext.toLowerCase()];
  if (!type) throw new Error(`« ${f.name} » : format non accepté (PDF, image PNG/JPEG/WebP, Word, Excel ou OpenDocument).`);
  if (!f.size) throw new Error(`« ${f.name} » : le fichier est vide.`);
  if (f.size > DEVIS_TAILLE_MAX) throw new Error(`« ${f.name} » : ${Math.round(f.size / 1048576 * 10) / 10} Mo, au-delà de la limite de 10 Mo.`);
  return { ext: ext.toLowerCase() === "jpeg" ? "jpg" : ext.toLowerCase(), type };
}

export async function chargerDevis(demandeId) {
  if (DEMO) { const demo = await import("./demo.js?v=20261215a"); return demo.devisDemo(demandeId); }
  const sb = await supabase();
  const { data, error } = await sb.from("demandes_devis").select(COLS_DEVIS)
    .eq("demande_id", demandeId).order("ajoute_le", { ascending: true });
  if (error) throw erreurAction(error);
  return data || [];
}

// Dépose le fichier, puis enregistre la ligne ; si l'enregistrement échoue, le fichier est retiré.
export async function joindreDevis(demandeId, fichier, details) {
  const { ext, type } = verifierFichierDevis(fichier);
  const nom = String(fichier.name).trim().slice(0, 200);
  const infos = { fournisseur: (details && details.fournisseur) || null, montant: details && details.montant != null ? details.montant : null };
  if (DEMO) {
    if (roleDemo() === "lecteur") throw new Error(REFUS_DEVIS);
    const demo = await import("./demo.js?v=20261215a");
    return demo.joindreDevisDemo(demandeId, fichier, nom, type, infos, roleDemo());
  }
  const sb = await supabase();
  const chemin = `${demandeId}/${crypto.randomUUID()}.${ext}`;
  const envoi = await sb.storage.from("devis").upload(chemin, fichier, { contentType: type, upsert: false, cacheControl: "3600" });
  if (envoi.error) throw erreurStockage(envoi.error, nom);
  const { data, error } = await sb.from("demandes_devis")
    .insert({ demande_id: demandeId, chemin, nom_fichier: nom, type_mime: type, taille: fichier.size, ...infos })
    .select(COLS_DEVIS).single();
  if (error) {
    await sb.storage.from("devis").remove([chemin]);
    throw erreurAction(error);
  }
  return data;
}

export async function modifierDevis(id, details) {
  if (DEMO) {
    if (roleDemo() === "lecteur") throw new Error(REFUS_DEVIS);
    const demo = await import("./demo.js?v=20261215a"); return demo.modifierDevisDemo(id, details);
  }
  const sb = await supabase();
  const { data, error } = await sb.from("demandes_devis")
    .update({ fournisseur: details.fournisseur || null, montant: details.montant != null ? details.montant : null })
    .eq("id", id).select(COLS_DEVIS);
  if (error) throw erreurAction(error);
  if (!data || !data.length) throw new Error(REFUS_DEVIS);
  return data[0];
}

// Retire la ligne (la base vérifie le droit), puis le fichier. Renvoie true si le fichier
// n'a pas pu être effacé (le devis n'apparaît plus, le fichier reste dans le compartiment).
export async function supprimerDevis(devis) {
  if (DEMO) {
    if (roleDemo() === "lecteur") throw new Error(REFUS_DEVIS);
    const demo = await import("./demo.js?v=20261215a"); demo.supprimerDevisDemo(devis.id, roleDemo()); return false;
  }
  const sb = await supabase();
  const { data, error } = await sb.from("demandes_devis").delete().eq("id", devis.id).select("id");
  if (error) throw erreurAction(error);
  if (!data || !data.length) throw new Error(REFUS_DEVIS);
  const r = await sb.storage.from("devis").remove([devis.chemin]);
  return !!r.error;
}

// Adresse temporaire (2 minutes) pour ouvrir ou télécharger le fichier.
export async function lienDevis(devis, telecharger) {
  if (DEMO) { const demo = await import("./demo.js?v=20261215a"); return demo.lienDevisDemo(devis.id); }
  const sb = await supabase();
  const { data, error } = await sb.storage.from("devis")
    .createSignedUrl(devis.chemin, 120, telecharger ? { download: devis.nom_fichier } : undefined);
  if (error) throw erreurStockage(error, devis.nom_fichier);
  return data.signedUrl;
}

function erreurStockage(error, nom) {
  const msg = (error && error.message) || "";
  const statut = String((error && (error.statusCode || error.status)) || "");
  if (/fetch|network|failed to load/i.test(msg)) return new Error("Connexion au serveur impossible. Vérifiez votre accès à Internet.");
  if (/exceeded the maximum allowed size|too large/i.test(msg) || statut === "413") return new Error(`« ${nom} » dépasse la limite de 10 Mo.`);
  if (/mime type|not supported/i.test(msg)) return new Error(`« ${nom} » : format non accepté.`);
  if (/row-level security|unauthorized|403/i.test(msg) || statut === "403") return new Error(REFUS_DEVIS);
  if (/not found/i.test(msg) || statut === "404") return new Error(`« ${nom} » : fichier introuvable.`);
  return new Error(msg || "L'opération sur le fichier a échoué.");
}

// ── Pièces jointes du demandeur (table demandes_pieces + compartiment privé « pieces-jointes ») ──
// Déposées par le formulaire public, supprimées automatiquement 60 jours après le dépôt.
// Lecture : tout administrateur ; retrait : chargé et responsable.
const COLS_PIECES = "id, demande_id, chemin, nom_fichier, type_mime, taille, depose_le, expire_le";
export async function chargerPieces(demandeId) {
  if (DEMO) { const demo = await import("./demo.js?v=20261215a"); return demo.piecesDemo(demandeId); }
  const sb = await supabase();
  const { data, error } = await sb.from("demandes_pieces").select(COLS_PIECES)
    .eq("demande_id", demandeId).order("depose_le", { ascending: true });
  if (error) throw erreurAction(error);
  return data || [];
}
export async function lienPiece(piece, telecharger) {
  if (DEMO) { const demo = await import("./demo.js?v=20261215a"); return demo.lienPieceDemo(piece.id); }
  const sb = await supabase();
  const { data, error } = await sb.storage.from("pieces-jointes")
    .createSignedUrl(piece.chemin, 120, telecharger ? { download: piece.nom_fichier } : undefined);
  if (error) throw erreurStockage(error, piece.nom_fichier);
  return data.signedUrl;
}
// Renvoie true si le fichier n'a pas pu être effacé du stockage (il le sera par le ménage de nuit).
export async function supprimerPiece(piece) {
  const refus = "Votre accès permet de consulter les pièces jointes, pas de les retirer.";
  if (DEMO) {
    if (roleDemo() === "lecteur") throw new Error(refus);
    const demo = await import("./demo.js?v=20261215a"); demo.supprimerPieceDemo(piece.id, roleDemo()); return false;
  }
  const sb = await supabase();
  const { data, error } = await sb.from("demandes_pieces").delete().eq("id", piece.id).select("id");
  if (error) throw erreurAction(error);
  if (!data || !data.length) throw new Error(refus);
  const r = await sb.storage.from("pieces-jointes").remove([piece.chemin]);
  return !!r.error;
}
