// Données fictives du mode démonstration. Dates calculées autour du jour
// courant pour que le calendrier soit toujours garni. Noms et adresses
// inventés ; aucune donnée réelle. Les actions (avis, arbitrage, étapes,
// publications) suivent les mêmes règles que la base et restent en mémoire
// le temps de la page.

function jour(decalage) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + decalage);
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function horodatage(decalage) { return jour(decalage) + "T09:30:00+01:00"; }

// Scénarios : attente (aucun avis), resp_ok (responsable favorable),
// arbitrage (responsable favorable, chargé défavorable), refus,
// et les étapes de production d'une demande validée.
const MODELES = [
  [-24, "attente", "CFA", "Camille Martin", "Affiche des journées portes ouvertes du CFA", ["Affiche"], ["Impression externe (imprimeur)", "Affichage dans les locaux"], "Normale", "200 exemplaires A3"],
  [-12, "diffusion", "DAVA", "Julien Petit", "Flyer VAE : réunions d'information du premier trimestre", ["Flyer / dépliant"], ["Impression interne", "Emailing"], "Normale", "500 exemplaires A5"],
  [-3, "arbitrage", "CAFOC", "Sophie Bernard", "Plaquette de l'offre de formation de formateurs", ["Plaquette / brochure"], ["Site web GIP FCIP", "Salon / événement"], "Normale", "300 exemplaires"],
  [0, "resp_ok", "GIP FCIP", "Thomas Robert", "Visuels LinkedIn pour la rétrospective de l'année", ["Visuel réseaux sociaux"], ["Réseaux sociaux"], "Urgente", "4 visuels"],
  [2, "conception", "CFA", "Camille Martin", "Kakémono pour le salon de l'apprentissage", ["Kakemono / roll-up"], ["Salon / événement"], "Normale", "1 exemplaire 85 × 200 cm"],
  [2, "en_etude", "DABM", "Nadia Lefèvre", "Carton d'invitation au conseil de perfectionnement", ["Autre support"], ["Emailing"], "Normale", "1 carton numérique"],
  [6, "attente", "PEI", "Hugo Moreau", "Bannière de signature électronique du pôle", ["Visuel réseaux sociaux"], ["Emailing"], "Normale", "1 bannière"],
  [9, "refus", "GRETA", "Léa Garnier", "Objets promotionnels pour le forum des métiers", ["Objets promotionnels"], ["Salon / événement"], "Normale", "500 stylos"],
  [13, "revision", "DAVA", "Julien Petit", "Vidéo courte de témoignages de candidats VAE", ["Vidéo / motion design"], ["Réseaux sociaux", "Site web GIP FCIP"], "Normale", "1 vidéo de 60 secondes"],
  [18, "attente", "PMSG", "Claire Dubois", "Affiche des permanences de la plateforme", ["Affiche"], ["Affichage dans les locaux"], "Normale", "30 exemplaires A3"],
  [27, "en_etude", "CAFOC", "Sophie Bernard", "Dépliant du parcours certifiant 2027", ["Flyer / dépliant"], ["Impression externe (imprimeur)"], "Normale", "1 000 exemplaires"],
  [41, "attente", "CFA", "Antoine Roux", "Signalétique des nouvelles salles de formation", ["Signalétique"], ["Affichage dans les locaux"], "Normale", "12 panneaux"],
  [-35, "archivee", "GIP FCIP", "Thomas Robert", "Rapport d'activité : mise en page", ["Plaquette / brochure"], ["Site web GIP FCIP"], "Normale", "PDF interactif"],
  [null, "attente", "GRETA", "Léa Garnier", "Charte des visuels pour les réseaux du GRETA", ["Logo / identité visuelle"], ["Réseaux sociaux"], "Normale", ""]
];

let DEMANDES = null;
const JOURNAL = new Map();
const COURRIELS = new Map();

function construire() {
  const annee = new Date().getFullYear();
  return MODELES.map((m, i) => {
    const [decalage, scenario, service, nom, objet, supports, diffusion, urgence, quantite] = m;
    const depot = Math.min(decalage === null ? -5 : decalage, 0) - 21;
    const [prenom, ...reste] = nom.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(" ");
    const valide = ["en_etude", "conception", "revision", "diffusion", "archivee"].includes(scenario);
    const d = {
      id: "demo-" + i,
      reference: `COM-${annee}-${String(i + 1).padStart(3, "0")}`,
      demandeur_nom: nom,
      demandeur_email: `${prenom}.${reste.join("-")}@exemple.fr`,
      service,
      dispositif: service === "CFA" ? "CFA académique" : "",
      objet,
      description: "Demande fictive du mode démonstration. Le texte saisi par le demandeur dans le formulaire apparaîtra ici.",
      supports,
      autre_support: supports.includes("Autre support") ? "Carton d'invitation numérique" : "",
      diffusion,
      public_cible: "Apprenants, entreprises partenaires",
      quantite,
      echeance: decalage === null ? null : jour(decalage),
      urgence,
      budget: "",
      mentions: "Région Grand Est",
      elements: "Logos partenaires, photos fournies",
      contraintes: "",
      statut: valide ? scenario : scenario === "refus" ? "refusee" : "avis_en_attente",
      depose_le: horodatage(depot),
      maj_le: horodatage(depot + 2),
      avis_resp: valide || scenario === "resp_ok" || scenario === "arbitrage" ? "favorable" : scenario === "refus" ? "defavorable" : "en_attente",
      avis_resp_motif: scenario === "refus" ? "Le budget objets promotionnels de l'année est épuisé." : "",
      avis_resp_le: scenario === "attente" ? null : horodatage(depot + 1),
      avis_charge: valide ? "favorable" : scenario === "arbitrage" ? "defavorable" : scenario === "refus" ? "favorable" : "en_attente",
      avis_charge_motif: scenario === "arbitrage" ? "Le délai de trois semaines n'est pas tenable avec l'impression externe." : "",
      avis_charge_le: valide || scenario === "arbitrage" || scenario === "refus" ? horodatage(depot + 1) : null,
      arbitrage_demande_le: scenario === "arbitrage" ? horodatage(depot + 1) : null,
      decision: valide ? "validee" : scenario === "refus" ? "refusee" : null,
      decision_le: valide || scenario === "refus" ? horodatage(depot + 2) : null,
      decision_motif: "",
      motif_visible: scenario === "refus",
      commentaires_charge_visibles: false,
      devis_statut: ["non_demande", "en_attente", "recu", "nc"][i % 4]
    };
    JOURNAL.set(d.id, [{ le: d.depose_le, auteur: "Formulaire public", action: "Demande déposée par " + nom }]);
    COURRIELS.set(d.id, [
      { nature: "nouvelle_demande", destinataire: "responsable@exemple.fr", statut: "envoye", cree_le: d.depose_le, envoye_le: d.depose_le, erreur: "" },
      { nature: "nouvelle_demande", destinataire: "charge@exemple.fr", statut: "envoye", cree_le: d.depose_le, envoye_le: d.depose_le, erreur: "" }
    ]);
    return d;
  });
}

export function demandesDemo() {
  if (!DEMANDES) DEMANDES = construire();
  return DEMANDES;
}

export function suiviDemo(id) {
  return { journal: [...(JOURNAL.get(id) || [])], courriels: [...(COURRIELS.get(id) || [])] };
}

function noter(d, action, role) {
  const auteur = role === "responsable" ? "Responsable (démonstration)" : "Chargé (démonstration)";
  JOURNAL.get(d.id).push({ le: new Date().toISOString(), auteur, action });
}
function mail(d, nature, destinataire) {
  COURRIELS.get(d.id).push({ nature, destinataire, statut: "en_attente", cree_le: new Date().toISOString(), envoye_le: null, erreur: "" });
}

function regles(d, role) {
  if (d.decision) return;
  const maintenant = new Date().toISOString();
  if (d.avis_resp === "defavorable") {
    Object.assign(d, { decision: "refusee", decision_le: maintenant, statut: "refusee" });
    noter(d, "Demande refusée (avis défavorable du responsable)", role); mail(d, "refus", d.demandeur_email);
  } else if (d.avis_resp === "favorable" && d.avis_charge === "favorable") {
    Object.assign(d, { decision: "validee", decision_le: maintenant, statut: "en_etude" });
    noter(d, "Demande validée (deux avis favorables)", role); mail(d, "validation", d.demandeur_email);
  } else if (d.avis_resp === "favorable" && d.avis_charge === "defavorable" && !d.arbitrage_demande_le) {
    d.arbitrage_demande_le = maintenant;
    noter(d, "Arbitrage du responsable demandé", role); mail(d, "arbitrage", "responsable@exemple.fr");
  }
}

const ETAPES_VALIDEE = ["en_etude", "conception", "revision", "diffusion", "archivee"];
const LIBELLES_DEVIS = { non_demande: "Non demandé", en_attente: "En attente", recu: "Reçu", nc: "NC (non concerné)" };
const LIBELLES = { en_etude: "Demande en étude", conception: "Conception", revision: "Révision", diffusion: "Diffusion", archivee: "Archivé", refusee: "Demande refusée" };

// Mêmes contrôles et mêmes messages que les fonctions de la base.
export function actionDemo(nom, a, role) {
  const d = demandesDemo().find(x => x.id === a.p_demande);
  if (!d) throw new Error("Demande introuvable.");
  const motif = String(a.p_motif || "").trim();
  const maintenant = new Date().toISOString();
  if (nom === "changer_statut_devis") {
    if (role === "lecteur") throw new Error("Votre accès permet de consulter les demandes, pas de changer le statut des devis.");
    if (!LIBELLES_DEVIS[a.p_statut]) throw new Error("Statut de devis inconnu.");
    if (d.devis_statut === a.p_statut) return;
    d.devis_statut = a.p_statut; d.maj_le = maintenant;
    noter(d, "Devis : " + LIBELLES_DEVIS[a.p_statut], role);
    return;
  }
  if (role === "lecteur" && nom !== "arbitrer") throw new Error(nom === "donner_avis" ? "Votre accès permet de consulter les demandes, pas de donner un avis." : "Votre accès permet de consulter les demandes, pas de changer leur étape.");
  if (nom === "donner_avis") {
    if (d.decision) throw new Error("La décision est déjà prise pour cette demande.");
    if (role === "charge") {
      if (a.p_avis === "defavorable" && !motif) throw new Error("Un avis défavorable du chargé doit être motivé.");
      Object.assign(d, { avis_charge: a.p_avis, avis_charge_motif: motif, avis_charge_le: maintenant });
      noter(d, "Avis du chargé : " + (a.p_avis === "defavorable" ? "défavorable" : "favorable"), role);
    } else {
      Object.assign(d, { avis_resp: a.p_avis, avis_resp_motif: motif, avis_resp_le: maintenant,
        motif_visible: a.p_avis === "defavorable" && !!a.p_motif_visible && !!motif });
      noter(d, "Avis du responsable : " + (a.p_avis === "defavorable" ? "défavorable" : "favorable"), role);
    }
    regles(d, role);
  } else if (nom === "arbitrer") {
    if (role !== "responsable") throw new Error("L'arbitrage revient au responsable de la communication.");
    if (d.decision) throw new Error("La décision est déjà prise pour cette demande.");
    if (!(d.avis_resp === "favorable" && d.avis_charge === "defavorable")) throw new Error("Pas d'arbitrage à faire pour cette demande.");
    if (a.p_decision === "validee") {
      Object.assign(d, { decision: "validee", decision_le: maintenant, decision_motif: motif, statut: "en_etude" });
      noter(d, "Demande validée par arbitrage du responsable", role); mail(d, "validation", d.demandeur_email);
    } else {
      Object.assign(d, { decision: "refusee", decision_le: maintenant, decision_motif: motif, statut: "refusee",
        motif_visible: !!a.p_motif_visible && !!motif, commentaires_charge_visibles: !!a.p_commentaires_charge_visibles });
      noter(d, "Demande refusée par arbitrage du responsable", role); mail(d, "refus", d.demandeur_email);
    }
  } else if (nom === "changer_statut") {
    if (!d.decision) throw new Error("Les avis sont encore attendus pour cette demande.");
    if (d.decision === "validee" && !ETAPES_VALIDEE.includes(a.p_statut)) throw new Error("Étape impossible pour une demande validée.");
    if (d.decision === "refusee" && !["refusee", "archivee"].includes(a.p_statut)) throw new Error("Une demande refusée ne peut qu'être archivée.");
    if (d.statut === a.p_statut) return;
    d.statut = a.p_statut;
    noter(d, "Étape : " + LIBELLES[a.p_statut], role);
  } else {
    throw new Error("Action inconnue.");
  }
  d.maj_le = maintenant;
}

// ── Publications sur les réseaux sociaux (démonstration) ──
let PUBLICATIONS = null;
// Plages fictives au rythme du calendrier du service communication : lundi,
// mercredi (republication) et vendredi sur LinkedIn, mercredi sur Instagram.
export function publicationsDemo() {
  if (!PUBLICATIONS) {
    const tour = ["CFA-A", "PEI", "DAVA/DABM", "PMSG", "CAFOC"];
    PUBLICATIONS = [];
    let n = 0;
    for (let k = -120; k <= 200; k++) {
      const j = jour(k);
      const d = new Date(j + "T12:00:00");
      const js = d.getDay();
      const premierLundi = js === 1 && d.getDate() <= 7;
      if (js === 1 || js === 5) {
        PUBLICATIONS.push({ id: "pub-" + n, jour: j, plateforme: "LinkedIn",
          categorie: premierLundi && d.getMonth() % 3 === 1 ? "GIP FCIP" : tour[n % tour.length], importante: premierLundi, lien: null, statut: "non_publie", prevue: true });
        n++;
      }
      if (js === 3 && d.getDate() > 7) PUBLICATIONS.push({ id: "pub-r" + k, jour: j, plateforme: "LinkedIn", categorie: "Republication", importante: false, lien: null, statut: "non_publie", prevue: true });
      if (js === 3 && d.getDate() % 14 < 7) PUBLICATIONS.push({ id: "pub-i" + k, jour: j, plateforme: "Instagram", categorie: tour[(((k + 2) % tour.length) + tour.length) % tour.length], importante: false, lien: null, statut: "non_publie", prevue: true });
    }
    for (const p of PUBLICATIONS) p.categorie_prevue = p.categorie;
    mesuresDemo();
    // Écarts entre prévisionnel et effectif : une publication décalée, une d'un autre service, une hors prévision.
    const publiees = PUBLICATIONS.filter(p => p.statut === "publie" && p.plateforme === "LinkedIn");
    if (publiees.length > 3) {
      const a = publiees[publiees.length - 2], b = publiees[publiees.length - 3];
      const d = new Date(a.jour + "T12:00:00"); d.setDate(d.getDate() + 1); a.publie_le = jour(Math.round((d - new Date(jour(0) + "T12:00:00")) / 864e5));
      b.categorie = b.categorie_prevue === "PEI" ? "CAFOC" : "PEI";
      const h = new Date(publiees[publiees.length - 1].jour + "T12:00:00"); h.setDate(h.getDate() + 1);
      const jh = jour(Math.round((h - new Date(jour(0) + "T12:00:00")) / 864e5));
      if (!PUBLICATIONS.some(p => p.jour === jh && p.plateforme === "LinkedIn"))
        PUBLICATIONS.push({ id: "pub-hors", jour: jh, plateforme: "LinkedIn", categorie: "GIP FCIP", categorie_prevue: null, importante: false, lien: "https://www.linkedin.com/company/gip-fcip-reims/", statut: "publie", publie_le: jh, prevue: false });
    }
  }
  return PUBLICATIONS;
}
export function enregistrerPlageDemo(id, plateforme, ligne, supprimer) {
  const liste = publicationsDemo();
  const i = id ? liste.findIndex(p => p.id === id) : -1;
  if (supprimer) { if (i >= 0) { liste.splice(i, 1); MESURES = mesuresDemo().filter(m => m.publication_id !== id); } return null; }
  const j = ligne.jour || liste[i].jour;
  if (liste.some((p, n) => n !== i && p.plateforme === plateforme && p.jour === j))
    throw new Error("Le calendrier a déjà une ligne pour cette plateforme ce jour-là : rattachez la publication à cette plage.");
  if (i >= 0) { Object.assign(liste[i], ligne); return liste[i].id; }
  const p = { id: "pub-" + Date.now(), plateforme, texte: null, ...ligne };
  liste.push(p); return p.id;
}
let MESURES = null;
export function mesuresDemo() {
  if (!MESURES) {
    MESURES = [];
    const passees = publicationsDemo().filter(p => p.jour < jour(0) && p.categorie !== "Republication").slice(-25);
    passees.forEach((p, n) => {
      p.statut = "publie"; p.publie_le = p.jour; p.lien = p.lien || "https://www.linkedin.com/company/gip-fcip-reims/";
      const imp = 400 + (n * 137) % 1600, clics = Math.round(imp * (0.01 + (n % 5) / 100));
      MESURES.push({ id: "m" + n, publication_id: p.id, releve_le: p.jour, impressions: imp, clics,
        taux_clics: Math.round(clics / imp * 10000) / 100, reactions: 5 + n % 30, commentaires: n % 6, partages: n % 4,
        taux_engagement: Math.round((2 + (n % 7)) * 100) / 100, abonnes_gagnes: n % 3 });
    });
  }
  return MESURES;
}
export function ajouterMesureDemo(id, m) { mesuresDemo().push({ id: "m" + Date.now(), publication_id: id, ...m }); }
export function supprimerMesureDemo(id) { MESURES = mesuresDemo().filter(m => m.id !== id); }
export function importerLinkedInDemo(l, maj, mesure) {
  const liste = publicationsDemo();
  let p = l.plageId ? liste.find(x => x.id === l.plageId) : null;
  if (l.plageId && !p) throw new Error("Plage introuvable.");
  const jourCible = p ? p.jour : l.publie_le;
  if (liste.some(x => x !== p && x.plateforme === "LinkedIn" && x.jour === jourCible))
    throw new Error("Le calendrier a déjà une plage LinkedIn ce jour-là : rattachez le post à cette plage.");
  if (liste.some(x => x !== p && x.lien && x.lien === maj.lien)) throw new Error("Ce lien est déjà enregistré sur une autre plage du calendrier.");
  if (p) Object.assign(p, maj, { jour: jourCible });
  else { p = { id: "pub-li-" + Date.now() + Math.random().toString(36).slice(2, 6), jour: jourCible, plateforme: "LinkedIn", importante: false, prevue: false, categorie_prevue: null, ...maj }; liste.push(p); }
  MESURES = mesuresDemo().filter(m => !(m.publication_id === p.id && m.releve_le === mesure.releve_le && m.source === "export_linkedin"));
  MESURES.push({ id: "m" + Date.now() + Math.random().toString(36).slice(2, 6), publication_id: p.id, ...mesure });
  return p.id;
}

// ── Devis (en mémoire, le temps de la page) ──
const DEVIS = [];
const FICHIERS_DEVIS = new Map();
export function devisDemo(demandeId) { return DEVIS.filter(v => v.demande_id === demandeId).map(v => ({ ...v })); }
export function joindreDevisDemo(demandeId, fichier, nom, type, infos, role) {
  const auteur = role === "responsable" ? "Responsable (démonstration)" : "Chargé (démonstration)";
  const id = "v" + Date.now() + Math.random().toString(36).slice(2, 6);
  const v = { id, demande_id: demandeId, chemin: id, nom_fichier: nom, type_mime: type, taille: fichier.size,
              fournisseur: infos.fournisseur, montant: infos.montant, ajoute_le: new Date().toISOString(), ajoute_par: auteur };
  DEVIS.push(v); FICHIERS_DEVIS.set(id, fichier);
  const j = JOURNAL.get(demandeId); if (j) j.push({ le: v.ajoute_le, auteur: v.ajoute_par, action: "Devis joint : " + nom });
  const d = demandesDemo().find(x => x.id === demandeId);
  if (d && d.devis_statut !== "recu") { d.devis_statut = "recu"; if (j) j.push({ le: v.ajoute_le, auteur: v.ajoute_par, action: "Devis : Reçu" }); }
  return { ...v };
}
export function modifierDevisDemo(id, details) {
  const v = DEVIS.find(x => x.id === id); if (!v) throw new Error("Devis introuvable.");
  v.fournisseur = details.fournisseur || null; v.montant = details.montant != null ? details.montant : null;
  return { ...v };
}
export function supprimerDevisDemo(id, role) {
  const auteur = role === "responsable" ? "Responsable (démonstration)" : "Chargé (démonstration)";
  const i = DEVIS.findIndex(x => x.id === id); if (i < 0) return;
  const [v] = DEVIS.splice(i, 1); FICHIERS_DEVIS.delete(id);
  const j = JOURNAL.get(v.demande_id); if (j) j.push({ le: new Date().toISOString(), auteur, action: "Devis retiré : " + v.nom_fichier });
}
export function lienDevisDemo(id) {
  const f = FICHIERS_DEVIS.get(id); if (!f) throw new Error("Fichier introuvable.");
  const url = URL.createObjectURL(f); setTimeout(() => URL.revokeObjectURL(url), 120000); return url;
}

// ── Pièces jointes du demandeur (démonstration : deux fichiers sur la première demande) ──
let PIECES = null;
function piecesInitiales() {
  if (PIECES) return PIECES;
  const pdf = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";
  const d = demandesDemo()[0];
  const depot = new Date(d.depose_le), expire = new Date(depot.getTime() + 60 * 86400000);
  PIECES = [
    { id: "p1", demande_id: d.id, chemin: "p1", nom_fichier: "Logos partenaires.pdf", type_mime: "application/pdf", taille: 184320,
      depose_le: d.depose_le, expire_le: expire.toISOString(), blob: new Blob([pdf], { type: "application/pdf" }) },
    { id: "p2", demande_id: d.id, chemin: "p2", nom_fichier: "Texte de l'affiche.pdf", type_mime: "application/pdf", taille: 52224,
      depose_le: d.depose_le, expire_le: expire.toISOString(), blob: new Blob([pdf], { type: "application/pdf" }) }
  ];
  return PIECES;
}
export function piecesDemo(demandeId) {
  return piecesInitiales().filter(p => p.demande_id === demandeId).map(({ blob, ...p }) => ({ ...p }));
}
export function lienPieceDemo(id) {
  const p = piecesInitiales().find(x => x.id === id); if (!p) throw new Error("Fichier introuvable.");
  const url = URL.createObjectURL(p.blob); setTimeout(() => URL.revokeObjectURL(url), 120000); return url;
}
export function supprimerPieceDemo(id, role) {
  const i = piecesInitiales().findIndex(x => x.id === id); if (i < 0) return;
  const [p] = PIECES.splice(i, 1);
  const j = JOURNAL.get(p.demande_id);
  if (j) j.push({ le: new Date().toISOString(), auteur: role === "responsable" ? "Responsable (démonstration)" : "Chargé (démonstration)", action: "Pièce jointe retirée : " + p.nom_fichier });
}
