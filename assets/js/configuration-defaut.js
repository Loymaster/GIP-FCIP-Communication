// Configuration des demandes de production : valeurs de départ (les mêmes que la
// migration 20261211100000) et variables des modèles de mails. Sert au mode
// démonstration, à l'aperçu des mails et au formulaire si la base ne répond pas.

export const FORMULAIRE_DEFAUT = {
  introduction: "Décrivez votre besoin : le service communication l'examine, puis revient vers vous. Comptez au moins trois semaines entre la demande et l'échéance pour un support imprimé.",
  services: ["CAFOC", "DAVA", "DABM", "PMSG", "PEI", "CFA", "GRETA", "GIP FCIP"],
  supports: ["Affiche", "Flyer / dépliant", "Plaquette / brochure", "Kakemono / roll-up", "Visuel réseaux sociaux",
    "Vidéo / motion design", "Logo / identité visuelle", "Signalétique", "Objets promotionnels"],
  autre_support: true,
  diffusion: ["Impression interne", "Impression externe (imprimeur)", "Réseaux sociaux", "Site web GIP FCIP",
    "Moodle / intranet", "Emailing", "Affichage dans les locaux", "Salon / événement", "Presse locale", "Diffusion partenaires"],
  delai_conseille_jours: 21,
  confirmation: "Le service communication a bien reçu votre demande « {objet} ». Il reviendra vers vous à l'adresse {email_demandeur}."
};

export const COURRIELS_DEFAUT = {
  signature: "Le service communication du GIP FCIP de l'académie de Reims",
  copie_nouvelle_demande: [],
  modeles: {
    nouvelle_demande: { actif: true, sujet: "Nouvelle demande {reference} : {objet}",
      corps: "Une nouvelle demande de production de communication a été déposée.\n\nRéférence : {reference}\nObjet : {objet}\nService : {service}\nDispositif : {dispositif}\nDemandeur : {demandeur} ({email_demandeur})\nSupports : {supports}\nÉchéance souhaitée : {echeance}{urgence}\n\nDonnez votre avis (favorable ou défavorable) depuis la fiche de la demande :\n{lien}" },
    accuse_reception: { actif: false, sujet: "Votre demande {reference} est bien enregistrée",
      corps: "Bonjour,\n\nVotre demande de production de communication « {objet} » est bien enregistrée sous la référence {reference}.\n\nLe service communication l'examine et reviendra vers vous dès qu'une décision sera prise.\n\n{signature}" },
    arbitrage: { actif: true, sujet: "Arbitrage à faire : {reference} : {objet}",
      corps: "Votre avis sur la demande {reference} « {objet} » est favorable, celui du chargé de communication est défavorable.\n\n{commentaires_charge}\n\nIl vous revient de valider ou de refuser la demande, et de décider si ces commentaires sont communiqués au demandeur :\n{lien}" },
    validation: { actif: true, sujet: "Votre demande {reference} est validée",
      corps: "Bonjour,\n\nVotre demande de production de communication « {objet} » ({reference}) est validée et passe en production.\n\nÉchéance souhaitée : {echeance}\n\nLe service communication reviendra vers vous pour la conception et les relectures.\n\n{signature}" },
    refus: { actif: true, sujet: "Votre demande {reference} n'a pas été retenue",
      corps: "Bonjour,\n\nVotre demande de production de communication « {objet} » ({reference}) n'a pas été retenue par le service communication du GIP FCIP.\n\n{motif}\n\n{commentaires_charge}\n\nPour toute question, vous pouvez répondre à ce message.\n\n{signature}" }
  }
};

// Ordre d'affichage, destinataires et moment d'envoi de chaque mail.
export const MODELES = [
  ["nouvelle_demande", "Nouvelle demande", "Au responsable et au chargé (et aux adresses en copie), au dépôt d'une demande"],
  ["accuse_reception", "Accusé de réception", "Au demandeur, au dépôt de sa demande"],
  ["arbitrage", "Arbitrage à faire", "Au responsable, quand son avis est favorable et celui du chargé défavorable"],
  ["validation", "Demande validée", "Au demandeur, quand la demande est validée"],
  ["refus", "Demande refusée", "Au demandeur, quand la demande est refusée"]
];

export const VARIABLES = [
  ["reference", "Référence"], ["objet", "Objet"], ["service", "Service"], ["dispositif", "Dispositif"],
  ["demandeur", "Nom du demandeur"], ["email_demandeur", "Mail du demandeur"], ["supports", "Supports"],
  ["echeance", "Échéance"], ["urgence", "« · URGENTE » si urgente"], ["lien", "Lien vers la fiche (administrateurs)"],
  ["motif", "Ligne « Motif : … » si communiqué (refus)"], ["commentaires_charge", "Ligne « Commentaires du chargé… » (refus si communiqués, arbitrage)"],
  ["signature", "Signature"]
];

// Même remplacement que prive.remplir_modele, pour l'aperçu.
export function remplir(texte, d, nature, signature = "") {
  const dateFr = s => s ? s.split("-").reverse().join("/") : "non indiquée";
  let motif = "", com = "";
  if (nature === "refus") { motif = d.motif || ""; com = d.commentaires_charge || ""; }
  if (nature === "arbitrage") com = d.commentaires_charge || "";
  const v = {
    reference: d.reference || "", objet: d.objet || "", service: d.service || "", dispositif: (d.dispositif || "").trim() || "non indiqué",
    demandeur: d.demandeur_nom || "", email_demandeur: d.demandeur_email || "",
    supports: [...(d.supports || []).filter(s => s !== "Autre support"), d.autre_support].filter(Boolean).join(", "),
    echeance: dateFr(d.echeance), urgence: d.urgence === "Urgente" ? " · URGENTE" : "",
    lien: "https://loymaster.github.io/GIP-FCIP-Communication/admin/tableau-de-bord.html#" + (d.reference || ""),
    motif: motif ? "Motif : " + motif : "", commentaires_charge: com ? "Commentaires du chargé de communication : " + com : "",
    signature
  };
  const t = String(texte || "").replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  return t.replace(/\n[ \t]*\n([ \t]*\n)+/g, "\n\n").replace(/^[\s]+|[\s]+$/g, "");
}

// Fusion prudente avec les valeurs de départ (clés manquantes).
export function completerFormulaire(f) { return Object.assign({}, FORMULAIRE_DEFAUT, f || {}); }
export function completerCourriels(c) {
  const r = Object.assign({}, COURRIELS_DEFAUT, c || {});
  r.modeles = Object.assign({}, COURRIELS_DEFAUT.modeles);
  for (const k of Object.keys(COURRIELS_DEFAUT.modeles)) r.modeles[k] = Object.assign({}, COURRIELS_DEFAUT.modeles[k], (c && c.modeles && c.modeles[k]) || {});
  return r;
}
