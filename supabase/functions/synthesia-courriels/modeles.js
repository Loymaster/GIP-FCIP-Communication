// Modèles de courriels par défaut du Gestionnaire Synthesia, repris à l'identique de v2/courriels.gs
// (dépôt Gestionnaire-Synthesia), sauf l'attestation, qui donne désormais aussi le lien de la vidéo
// (demande de Loïs du 21/12/2026). Un modèle personnalisé dans l'onglet admin remplace celui-ci.

export const PARAGRAPHE_VIDEO = "La vidéo validée reste consultable à cette adresse :\n{{lienVideo}}";

export const MODELES = {
  attestation: {
    objet: "Attestation de validation · {{ref}}",
    corps: "Bonjour {{demandeur}},\n\nNous accusons réception de votre validation pour la vidéo « {{titre}} », produite avec l'outil Synthesia dans le cadre du projet de création de vidéos de l'académie de Reims.\n\nVotre accord a été enregistré et horodaté. Vous trouverez ci-joint l'attestation correspondante, au format PDF, reproduisant les déclarations que vous avez acceptées. Elle reste également consultable et imprimable à l'adresse suivante :\n{{lienAttestation}}\n\n" + PARAGRAPHE_VIDEO + "\n\nNous vous invitons à en conserver un exemplaire. Ce document atteste que vous avez visionné la vidéo dans son intégralité et autorisé sa diffusion en l'état au sein du réseau des GRETA de l'académie de Reims.\n\nSi le contenu de votre vidéo doit évoluer plus tard, vous pourrez demander une nouvelle version depuis ce lien :\n{{lienMiseAJour}}\nLa version validée aujourd'hui restera en ligne jusqu'à la validation de la nouvelle.\n\nNous vous remercions pour votre collaboration,\n{{signature}}",
  },
  modif_confirmation: {
    objet: "Votre demande de modification a bien été reçue · {{ref}}",
    corps: "Bonjour {{demandeur}},\n\nNous vous confirmons la réception de votre demande de modification concernant la vidéo « {{titre}} », produite avec l'outil Synthesia dans le cadre du projet de création de vidéos de l'académie de Reims.\n\nVoici ce que vous nous avez transmis :\n{{commentaire}}\n{{compteurModifs}}\nNous allons produire une nouvelle version en tenant compte de ces éléments, et vous serez informé par courriel dès qu'elle sera prête à valider. Vous pouvez suivre l'avancement à tout moment :\n{{lienSuivi}}\n\nNous vous remercions pour votre vigilance,\n{{signature}}",
  },
  depot_admin: {
    objet: "Nouvelle demande de vidéo Synthesia · {{ref}}",
    corps: "Bonjour,\n\nUne nouvelle demande vient d'être déposée dans le cadre du projet de création de vidéos Synthesia de l'académie de Reims.\n\nDemandeur : {{demandeur}} ({{email}})\nTitre : {{titre}}\nPublic visé : {{public}}\nDurée souhaitée : {{duree}}\nUrgence : {{urgence}}\nStoryboard : {{plans}}\n\nLe ticket {{ref}} est disponible dans l'espace administrateur, avec le script et les visuels transmis.\n\nBonne journée.",
  },
  depot_confirmation: {
    objet: "Votre demande de vidéo Synthesia a bien été reçue · {{ref}}",
    corps: "Bonjour {{demandeur}},\n\nNous vous remercions pour votre demande de vidéo, déposée dans le cadre du projet de création de vidéos Synthesia de l'académie de Reims. Elle a bien été enregistrée sous la référence {{ref}}.\n\nVotre projet « {{titre}} » va être étudié dans les meilleurs délais. Vous serez informé par courriel dès que la production sera lancée, puis dès que la vidéo sera prête à être visionnée.\n\nVous pouvez suivre l'avancement de votre demande et, le moment venu, valider la vidéo depuis ce lien personnel :\n{{lienSuivi}}\n\nNous vous invitons à conserver ce courriel : ce lien est votre unique accès au suivi de votre demande.\n\nEn vous remerciant de votre confiance,\n{{signature}}",
  },
  prise_en_charge: {
    objet: "Votre vidéo Synthesia {{ref}} est en cours de réalisation",
    corps: "Bonjour {{demandeur}},\n\nNous avons le plaisir de vous informer que votre demande « {{titre}} » ({{ref}}) est désormais prise en charge : la production de votre vidéo Synthesia est lancée.\n\nNous reviendrons vers vous dès que la première version sera disponible, afin que vous puissiez la visionner et nous faire part de votre avis.\n\nVous pouvez suivre l'avancement à tout moment depuis votre lien personnel :\n{{lienSuivi}}\n\nRestant à votre disposition,\n{{signature}}",
  },
  pret_a_valider: {
    objet: "Votre vidéo Synthesia {{ref}} est prête à être validée",
    corps: "Bonjour {{demandeur}},\n\nNous avons le plaisir de vous annoncer que la vidéo « {{titre}} », réalisée avec Synthesia dans le cadre du projet académique, est terminée et disponible à cette adresse :\n{{lienVideo}}\n\nNous vous invitons à la visionner puis, si elle vous convient, à la valider en signant le formulaire prévu à cet effet :\n{{lienValidation}}\n\nSi vous souhaitez au contraire y apporter des modifications, ce formulaire est prérempli avec la référence de votre vidéo :\n{{lienModification}}\n{{compteurModifs}}\nVos remarques sont précieuses : n'hésitez pas à être précis (minutage, formulation, visuels), afin que la version suivante réponde pleinement à vos attentes.\n\nEn vous remerciant par avance pour votre retour,\n{{signature}}",
  },
  relance: {
    objet: "Rappel · votre vidéo Synthesia {{ref}} attend votre validation",
    corps: "Bonjour {{demandeur}},\n\nNous nous permettons de revenir vers vous au sujet de la vidéo « {{titre}} » ({{ref}}), réalisée avec Synthesia et actuellement en attente de votre validation.\n\nDès réception de votre retour, nous pourrons finaliser votre projet.\n\nValider la vidéo :\n{{lienValidation}}\n\nDemander une modification :\n{{lienModification}}\n{{compteurModifs}}\nSi vous avez besoin d'un délai supplémentaire ou d'un échange préalable, n'hésitez pas à nous le faire savoir.\n\nAvec nos remerciements,\n{{signature}}",
  },
  validee: {
    objet: "{{ref}} · vidéo validée par {{demandeur}}",
    corps: "Bonjour,\n\n{{demandeur}} vient de valider la vidéo « {{titre}} » ({{ref}}), réalisée avec Synthesia.\n\nLe projet est terminé : la vidéo peut être diffusée auprès du public visé ({{public}}).\n\nBonne journée.",
  },
  avert_suppression: {
    objet: "Votre vidéo {{ref}} sera supprimée le {{dateSuppression}} sans nouvelle de votre part",
    corps: "Bonjour {{demandeur}},\n\nLa vidéo « {{titre}} » ({{ref}}) vous a été envoyée pour validation, et nous n'avons pas encore reçu votre réponse.\n\nSans nouvelle de votre part, votre vidéo sera supprimée {{delaiSuppression}}, le {{dateSuppression}}.\n\nPour la conserver, il vous suffit de la valider ou de demander une modification :\nValider la vidéo : {{lienValidation}}\nDemander une modification : {{lienModification}}\n{{compteurModifs}}\nSi vous avez besoin d'un délai supplémentaire, répondez simplement à ce courriel.\n\nAvec nos remerciements,\n{{signature}}",
  },
  video_supprimee: {
    objet: "Votre vidéo {{ref}} a été supprimée",
    corps: "Bonjour {{demandeur}},\n\nSans réponse de votre part 3 mois après son envoi, la vidéo « {{titre}} » ({{ref}}) a été supprimée, ainsi que votre demande et les documents transmis.\n\nSi vous avez toujours besoin de cette vidéo, vous pouvez déposer une nouvelle demande.\n\nNous vous remercions de votre compréhension,\n{{signature}}",
  },
  suppression_concepteur: {
    objet: "À supprimer dans Synthesia · {{ref}}",
    corps: "Bonjour,\n\nLa demande {{ref}} « {{titre}} » est restée sans réponse 3 mois après l'envoi de la vidéo : elle vient d'être supprimée de l'outil (il n'en reste qu'une trace anonyme).\n\nMerci de supprimer la vidéo dans Synthesia :\n{{lienVideo}}\n\nLe demandeur a été prévenu.",
  },
  maj_confirmation: {
    objet: "Votre demande de mise à jour a bien été reçue · {{ref}}",
    corps: "Bonjour {{demandeur}},\n\nNous vous confirmons la réception de votre demande de mise à jour de la vidéo « {{titre}} ». Une nouvelle version est ouverte : {{ref}}.\n\nVoici ce que vous nous avez transmis :\n{{commentaire}}\n\nLa version validée précédemment reste en ligne jusqu'à la validation de la nouvelle. Vous serez informé par courriel dès que celle-ci sera prête à valider. Vous pouvez suivre l'avancement à tout moment :\n{{lienSuivi}}\n\nNous vous remercions,\n{{signature}}",
  },
  maj_admin: {
    objet: "Mise à jour demandée · {{ref}}",
    corps: "Bonjour,\n\n{{demandeur}} demande une nouvelle version de la vidéo « {{titre}} » ({{ref}}).\n{{compteurModifs}}\nDescription de la mise à jour :\n{{commentaire}}\n\nLa demande est au statut « Mise à jour demandée » dans l'espace administrateur.",
  },
  modif_demandee: {
    objet: "Modification demandée sur la vidéo {{ref}}",
    corps: "Bonjour,\n\n{{demandeur}} a visionné la vidéo « {{titre}} » ({{ref}}) et souhaite une modification avant validation.\n\nRemarques transmises :\n{{commentaire}}\n\nLa demande est repassée au statut « Modification demandée » dans l'espace administrateur, où figure l'historique complet.\n\nBonne journée.",
  },
};

// Modèle effectif : texte personnalisé (onglet admin) sinon texte par défaut.
// L'attestation contient toujours le lien de la vidéo : s'il manque au texte personnalisé, il est ajouté
// après le paragraphe du lien de l'attestation (ou avant la formule finale).
export function modele(id, personnalises = {}) {
  const p = personnalises[id] || {};
  const d = MODELES[id] || { objet: "", corps: "" };
  const m = { objet: p.objet || d.objet, corps: p.corps || d.corps };
  if (id === "attestation" && !/\{\{\s*lienVideo\s*\}\}/.test(m.corps)) m.corps = avecLienVideo(m.corps);
  return m;
}

export function avecLienVideo(corps) {
  const blocs = String(corps).split("\n\n");
  let i = blocs.findIndex((b) => /\{\{\s*lienAttestation\s*\}\}/.test(b));
  if (i < 0) i = Math.max(0, blocs.findIndex((b) => /\{\{\s*signature\s*\}\}/.test(b)) - 1);
  blocs.splice(i + 1, 0, PARAGRAPHE_VIDEO);
  return blocs.join("\n\n");
}

export function remplir(texte, v) {
  return String(texte).replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) =>
    v[k] === undefined || v[k] === null || v[k] === "" ? (k === "compteurModifs" ? "" : "—") : String(v[k]));
}

const SUIVI = "https://loymaster.github.io/GIP-FCIP-Communication/outils/synthesia/suivi.html";
export const ADMIN = "https://loymaster.github.io/GIP-FCIP-Communication/admin/tableau-de-bord.html?vue=synthesia";

const texte = (x, max) => String(x === undefined || x === null ? "" : x).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, max).trim();

// Variables des modèles (reprises de variables_ du script Google ; liens vers les pages de la plateforme)
export function variables(s, token, signature, extra = {}) {
  const c = s.contenu || {};
  const syren = s.type === "syren";
  const reste = s.modifs_restantes;
  const nbPlans = (c.storyboard || []).length;
  let compteur = "";
  if (syren && reste > 0) compteur = "Il vous reste " + reste + " demande" + (reste > 1 ? "s" : "") + " de modification pour cette vidéo.\n";
  if (syren && reste === 0) compteur = "Les 2 demandes de modification prévues pour cette vidéo ont été utilisées : elle peut être validée telle quelle. Pour toute situation particulière, répondez à ce courriel.\n";
  const lien = (k) => SUIVI + "?" + k + "=" + token;
  return Object.assign({
    ref: s.ref + (s.version > 1 ? " v" + s.version : ""),
    refVersion: s.ref + (s.version > 1 ? " v" + s.version : ""),
    type: syren ? "Syren" : "Studio",
    titre: texte(c.titre || c.sujet || "(sans titre)", 300),
    duree: texte(c.duree, 60), urgence: texte(c.urgence, 40), public: texte(c.publicVise, 300),
    plans: nbPlans ? (nbPlans === 1 ? "1 plan" : nbPlans + " plans") : "aucun plan",
    lienVideo: s.lien || "",
    lienSuivi: lien("suivi"), lienValidation: lien("valider"), lienModification: lien("modifier"),
    lienMiseAJour: lien("mise-a-jour"), lienAttestation: lien("attestation"),
    lienAdmin: ADMIN,
    compteurModifs: compteur,
    commentaire: "",
    signature,
  }, extra);
}

export { texte };
