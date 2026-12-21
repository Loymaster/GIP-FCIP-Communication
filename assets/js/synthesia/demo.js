// Demandes Synthesia FICTIVES pour l'onglet non encore relié à la base.
// Les dates sont calculées à partir d'aujourd'hui, pour que les jalons (relance, avertissements) soient parlants.
// Noms et adresses inventés (domaine exemple.test).

const J = 86400000;
const il_y_a = j => new Date(Date.now() - j * J).toISOString();
const dans = j => new Date(Date.now() + j * J).toISOString();
const uuid = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const an = new Date().getFullYear();

const VIDEO = n => "https://share.synthesia.io/exemple-" + n;

function base(n, o) {
  const t = Object.assign({
    id: uuid(n), ref: "VID-" + an + "-" + String(n).padStart(3, "0"), token: uuid(900 + n), type: "classique",
    statut: "nouvelle", lien: "", archive: false, version: 1, modifsUtilisees: 0,
    urgence: "Normal", duree: "2 min", publicVise: "Formateurs du réseau", storyboard: [], avatars: [], documents: [],
    contactRobot: true, catalogue: null, validation: null, pieces: [], historique: [], versions: []
  }, o);
  t.modifsRestantes = t.type === "syren" ? Math.max(0, 2 - t.modifsUtilisees) : null;
  t.titre = t.titre || t.sujet || "(sans titre)";
  if (!t.versions.length) t.versions = [{ numero: t.version, statut: t.statut === "validee" ? "validee" : "en_cours", lien: t.lien, validee: t.validation ? t.validation.signeLe : null }];
  if (!t.historique.length) t.historique = [{ acteur: "formateur", quand: t.depose, evenement: "depot", texte: "Demande déposée.", version: 1 }];
  return t;
}

const SB = [
  { plan: "1", schema: "Titre de la formation et logo GRETA", presence: "Schéma + Avatar" },
  { plan: "2", schema: "Les trois étapes du parcours", presence: "Schéma seul" },
  { plan: "3", schema: "Contacts et inscription", presence: "Avatar seul" }
];
const SCRIPT = "Bonjour et bienvenue. Dans cette courte vidéo, nous allons découvrir les étapes du parcours, de l'inscription à la certification.\n\nPremière étape : le positionnement. …";

export function demandesDemo() {
  return [
    base(41, { statut: "nouvelle", titre: "Présenter le parcours CléA numérique", demandeur: "Camille Martin", email: "camille.martin@exemple.test",
      depose: il_y_a(1), urgence: "Urgent", duree: "1 min 30", publicVise: "Demandeurs d'emploi", script: SCRIPT, storyboard: SB,
      nbAvatars: "1", avatars: ["Avatar du formateur"], precisions: "Ton chaleureux, sous-titres souhaités.",
      pieces: [{ nom: "logo-greta.png", octets: 48211, chemin: "demo/41/logo-greta.png", version: 1, type_mime: "image/png" },
               { nom: "parcours-clea.pdf", octets: 812004, chemin: "demo/41/parcours-clea.pdf", version: 1, type_mime: "application/pdf" }] }),
    base(40, { type: "syren", statut: "nouvelle", sujet: "L'habilitation électrique BS et BE Manœuvres", demandeur: "Julien Legrand", email: "julien.legrand@exemple.test",
      depose: il_y_a(3), duree: "3 min", voixOff: "Voix masculine posée", objectif: "Expliquer les deux niveaux d'habilitation et leurs limites, avec des exemples de chantier.",
      publics: ["Salariés", "Apprentis"], publicVise: "Salariés, Apprentis", ton: "Pédagogique", langue: "Français", info: "Deux parties souhaitées si la durée dépasse 3 min." }),
    base(39, { statut: "production", titre: "Accueillir un apprenant en situation de handicap", demandeur: "Inès Arnaud", email: "ines.arnaud@exemple.test",
      depose: il_y_a(9), publicVise: "Formateurs du réseau", script: SCRIPT, storyboard: SB.slice(0, 2), nbAvatars: "2", avatars: ["Avatar du formateur", "Avatar féminin"],
      historique: [
        { acteur: "formateur", quand: il_y_a(9), evenement: "depot", texte: "Demande déposée.", version: 1 },
        { acteur: "admin", quand: il_y_a(6), evenement: "production", texte: "Production lancée sur Synthesia.", version: 1 }] }),
    base(38, { statut: "validation", titre: "Sécurité sur les plateaux techniques", demandeur: "Romain Faure", email: "romain.faure@exemple.test",
      depose: il_y_a(30), lien: VIDEO(38), livreeLe: il_y_a(5), echeance: dans(85), script: SCRIPT, storyboard: SB,
      historique: [
        { acteur: "formateur", quand: il_y_a(30), evenement: "depot", texte: "Demande déposée.", version: 1 },
        { acteur: "admin", quand: il_y_a(20), evenement: "production", texte: "Production lancée sur Synthesia.", version: 1 },
        { acteur: "admin", quand: il_y_a(5), evenement: "livraison", texte: "Vidéo livrée, en attente de validation.", version: 1 }] }),
    base(37, { type: "syren", statut: "validation", sujet: "Le contrat d'apprentissage en 5 points", demandeur: "Pauline Faure", email: "pauline.faure@exemple.test",
      depose: il_y_a(45), lien: VIDEO(37), livreeLe: il_y_a(19), echeance: dans(71), modifsUtilisees: 1, objectif: "Rappeler les droits et devoirs de l'apprenti.",
      publics: ["Apprentis"], publicVise: "Apprentis", voixOff: "Voix féminine dynamique", ton: "Dynamique", langue: "Français",
      historique: [
        { acteur: "formateur", quand: il_y_a(45), evenement: "depot", texte: "Demande déposée.", version: 1 },
        { acteur: "admin", quand: il_y_a(40), evenement: "production", texte: "Production lancée sur Synthesia.", version: 1 },
        { acteur: "admin", quand: il_y_a(30), evenement: "livraison", texte: "Vidéo livrée, en attente de validation.", version: 1 },
        { acteur: "formateur", quand: il_y_a(27), evenement: "modification", texte: "Raccourcir l'introduction et corriger « OPCO ».", version: 1 },
        { acteur: "admin", quand: il_y_a(19), evenement: "livraison", texte: "Nouvelle version livrée, en attente de validation.", version: 1 }] }),
    base(36, { statut: "validation", titre: "Bien utiliser l'espace numérique de formation", demandeur: "Damien Duval", email: "damien.duval@exemple.test",
      depose: il_y_a(80), lien: VIDEO(36), livreeLe: il_y_a(62), echeance: dans(28), relanceAutoLe: il_y_a(47),
      historique: [
        { acteur: "formateur", quand: il_y_a(80), evenement: "depot", texte: "Demande déposée.", version: 1 },
        { acteur: "admin", quand: il_y_a(62), evenement: "livraison", texte: "Vidéo livrée, en attente de validation.", version: 1 },
        { acteur: "systeme", quand: il_y_a(47), evenement: "relance", texte: "Relance automatique envoyée.", version: 1 }] }),
    base(35, { statut: "validation", titre: "Préparer son entretien VAE", demandeur: "Sarah Colin", email: "sarah.colin@exemple.test",
      depose: il_y_a(100), lien: VIDEO(35), livreeLe: il_y_a(86), echeance: dans(4), relanceAutoLe: il_y_a(71), avertMoisLe: il_y_a(27), urgence: "Urgent" }),
    base(34, { statut: "modif", titre: "Les gestes barrières en atelier", demandeur: "Hugo Denis", email: "hugo.denis@exemple.test",
      depose: il_y_a(25), lien: VIDEO(34), livreeLe: il_y_a(12), modifsUtilisees: 1,
      historique: [
        { acteur: "formateur", quand: il_y_a(25), evenement: "depot", texte: "Demande déposée.", version: 1 },
        { acteur: "admin", quand: il_y_a(12), evenement: "livraison", texte: "Vidéo livrée, en attente de validation.", version: 1 },
        { acteur: "formateur", quand: il_y_a(8), evenement: "modification", texte: "Plan 2 : remplacer la photo de l'atelier par le schéma fourni. Ralentir la voix à la fin.", version: 1 }] }),
    base(33, { statut: "maj", titre: "Le CPF expliqué aux salariés", demandeur: "Laura Lambert", email: "laura.lambert@exemple.test",
      depose: il_y_a(150), lien: VIDEO(33), version: 2, derniereValidation: il_y_a(120),
      validation: { nom: "Laura Lambert", fonction: "Ingénieure de formation", signeLe: il_y_a(120), version: 1 },
      versions: [{ numero: 1, statut: "validee", lien: VIDEO(33), validee: il_y_a(120), nom: "Laura Lambert", fonction: "Ingénieure de formation" },
                 { numero: 2, statut: "en_cours", lien: "", validee: null }],
      historique: [
        { acteur: "formateur", quand: il_y_a(150), evenement: "depot", texte: "Demande déposée.", version: 1 },
        { acteur: "formateur", quand: il_y_a(120), evenement: "validation", texte: "Vidéo validée.", version: 1 },
        { acteur: "formateur", quand: il_y_a(2), evenement: "mise_a_jour", texte: "Les plafonds 2027 ont changé : mettre à jour le plan 3.", version: 2 }] }),
    ...[32, 31, 30, 29].map((n, i) => base(n, {
      statut: "validee", titre: ["Découvrir le métier d'aide-soignant", "Réussir sa période en entreprise", "Les bases de la comptabilité", "Accueil des nouveaux stagiaires"][i],
      demandeur: ["Lucie Chevalier", "Mehdi François", "Céline Dumont", "Antoine Renaud"][i],
      email: ["lucie.chevalier", "mehdi.francois", "celine.dumont", "antoine.renaud"][i] + "@exemple.test",
      depose: il_y_a(200 - i * 20), lien: VIDEO(n), derniereValidation: il_y_a(150 - i * 20), duree: ["2 min", "1 min 30", "3 min", "1 min"][i],
      publicVise: ["Demandeurs d'emploi", "Apprentis", "Salariés", "Stagiaires"][i],
      validation: { nom: ["Lucie Chevalier", "Mehdi François", "Céline Dumont", "Antoine Renaud"][i], fonction: "Formateur", signeLe: il_y_a(150 - i * 20), version: 1 },
      catalogue: i === 0 ? { titre: "Découvrir le métier d'aide-soignant", description: "Missions, qualités attendues et parcours de formation, en deux minutes.", theme: "Sanitaire et social", duree: "2 min", auteur: "Lucie Chevalier" } : null,
      historique: [
        { acteur: "formateur", quand: il_y_a(200 - i * 20), evenement: "depot", texte: "Demande déposée.", version: 1 },
        { acteur: "formateur", quand: il_y_a(150 - i * 20), evenement: "validation", texte: "Vidéo validée.", version: 1 }]
    })),
    base(28, { statut: "validee", archive: true, titre: "Ancienne présentation du réseau", demandeur: "Valérie Girard", email: "valerie.girard@exemple.test",
      depose: il_y_a(300), lien: VIDEO(28), derniereValidation: il_y_a(280),
      validation: { nom: "Valérie Girard", fonction: "Directrice", signeLe: il_y_a(280), version: 1 } }),
    base(27, { statut: "supprimee", titre: "Tutoriel plateforme de positionnement", demandeur: "(anonymisé)", email: "", contactRobot: false,
      depose: il_y_a(160), livreeLe: il_y_a(120), echeance: il_y_a(30), supprimeeLe: il_y_a(30), relanceAutoLe: il_y_a(105), avertMoisLe: il_y_a(60), avertSemaineLe: il_y_a(37) })
  ].map(t => {
    if (t.validation) t.validation.engagements = null;
    return t;
  });
}

export function courrielsDemo(demandes) {
  const l = [];
  let n = 1;
  for (const t of demandes) {
    if (t.statut === "supprimee") continue;
    l.push({ id: n++, ref: t.ref, demandeId: t.id, modele: "depot_confirmation", envoyeLe: t.depose, resultat: "envoyé" });
    if (t.livreeLe) l.push({ id: n++, ref: t.ref, demandeId: t.id, modele: "pret_a_valider", envoyeLe: t.livreeLe, resultat: "envoyé" });
    if (t.relanceAutoLe) l.push({ id: n++, ref: t.ref, demandeId: t.id, modele: "jalon_relance", envoyeLe: t.relanceAutoLe, resultat: "envoyé" });
    if (t.avertMoisLe) l.push({ id: n++, ref: t.ref, demandeId: t.id, modele: "jalon_avert_mois", envoyeLe: t.avertMoisLe, resultat: "envoyé" });
    if (t.validation) l.push({ id: n++, ref: t.ref, demandeId: t.id, modele: "attestation", envoyeLe: t.validation.signeLe, resultat: "envoyé" });
  }
  return l.sort((a, b) => new Date(b.envoyeLe) - new Date(a.envoyeLe));
}

export const REGLAGES_DEMO = {
  signature: "Le CAFOC\nGIP FCIP de l'académie de Reims",
  nomExpediteur: "CAFOC · GIP FCIP de Reims",
  adresseReponse: "",
  adresseNotif: "",
  organisme: "Réseau des GRETA de l'académie de Reims",
  entite: "GIP FCIP de l'académie de Reims",
  responsableNom: "", responsableFonction: "Responsable du service de création vidéo",
  conservation: "2 ans à compter de la dernière validation de la vidéo",
  contactDpo: "", outilNom: "Synthesia",
  mentionLegale: ""
};
