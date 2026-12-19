// Textes repris du Gestionnaire Synthesia v2 (v2/index.html : MODELES, DECLARATIONS_DEFAUT, VARIABLES),
// à l’identique, le 19/12/2026. Ce sont les textes par défaut : ceux modifiés dans l’onglet « Modèles de courriels »
// sont rangés dans la base et les remplacent.

export const MODELES = [
  {
    "id": "attestation",
    "nom": "Attestation de validation",
    "dest": "Le demandeur",
    "quand": "Dès qu'une validation est signée, en accompagnement de l'attestation.",
    "objet": "Attestation de validation · {{ref}}",
    "corps": "Bonjour {{demandeur}},\n\nNous accusons réception de votre validation pour la vidéo « {{titre}} », produite avec l'outil Synthesia dans le cadre du projet de création de vidéos de l'académie de Reims.\n\nVotre accord a été enregistré et horodaté. Vous trouverez ci-joint l'attestation correspondante, au format PDF, reproduisant les déclarations que vous avez acceptées. Elle reste également consultable et imprimable à l'adresse suivante :\n{{lienAttestation}}\n\nNous vous invitons à en conserver un exemplaire. Ce document atteste que vous avez visionné la vidéo dans son intégralité et autorisé sa diffusion en l'état au sein du réseau des GRETA de l'académie de Reims.\n\nSi le contenu de votre vidéo doit évoluer plus tard, vous pourrez demander une nouvelle version depuis ce lien :\n{{lienMiseAJour}}\nLa version validée aujourd'hui restera en ligne jusqu'à la validation de la nouvelle.\n\nNous vous remercions pour votre collaboration,\n{{signature}}"
  },
  {
    "id": "modif_confirmation",
    "nom": "Accusé de demande de modification",
    "dest": "Le demandeur",
    "quand": "Dès qu'un demandeur transmet une demande de modification.",
    "objet": "Votre demande de modification a bien été reçue · {{ref}}",
    "corps": "Bonjour {{demandeur}},\n\nNous vous confirmons la réception de votre demande de modification concernant la vidéo « {{titre}} », produite avec l'outil Synthesia dans le cadre du projet de création de vidéos de l'académie de Reims.\n\nVoici ce que vous nous avez transmis :\n{{commentaire}}\n{{compteurModifs}}\nNous allons produire une nouvelle version en tenant compte de ces éléments, et vous serez informé par courriel dès qu'elle sera prête à valider. Vous pouvez suivre l'avancement à tout moment :\n{{lienSuivi}}\n\nNous vous remercions pour votre vigilance,\n{{signature}}"
  },
  {
    "id": "depot_admin",
    "nom": "Nouvelle demande reçue",
    "dest": "Vous (administrateur)",
    "quand": "Au dépôt d'une demande par un formateur.",
    "objet": "Nouvelle demande de vidéo Synthesia · {{ref}}",
    "corps": "Bonjour,\n\nUne nouvelle demande vient d'être déposée dans le cadre du projet de création de vidéos Synthesia de l'académie de Reims.\n\nDemandeur : {{demandeur}} ({{email}})\nTitre : {{titre}}\nPublic visé : {{public}}\nDurée souhaitée : {{duree}}\nUrgence : {{urgence}}\nStoryboard : {{plans}}\n\nLe ticket {{ref}} est disponible dans l'espace administrateur, avec le script et les visuels transmis.\n\nBonne journée."
  },
  {
    "id": "depot_confirmation",
    "nom": "Confirmation au demandeur",
    "dest": "Le demandeur",
    "quand": "Au dépôt, en accusé de réception.",
    "objet": "Votre demande de vidéo Synthesia a bien été reçue · {{ref}}",
    "corps": "Bonjour {{demandeur}},\n\nNous vous remercions pour votre demande de vidéo, déposée dans le cadre du projet de création de vidéos Synthesia de l'académie de Reims. Elle a bien été enregistrée sous la référence {{ref}}.\n\nVotre projet « {{titre}} » va être étudié dans les meilleurs délais. Vous serez informé par courriel dès que la production sera lancée, puis dès que la vidéo sera prête à être visionnée.\n\nVous pouvez suivre l'avancement de votre demande et, le moment venu, valider la vidéo depuis ce lien personnel :\n{{lienSuivi}}\n\nNous vous invitons à conserver ce courriel : ce lien est votre unique accès au suivi de votre demande.\n\nEn vous remerciant de votre confiance,\n{{signature}}"
  },
  {
    "id": "prise_en_charge",
    "nom": "Demande prise en charge",
    "dest": "Le demandeur",
    "quand": "Quand la demande passe en production.",
    "objet": "Votre vidéo Synthesia {{ref}} est en cours de réalisation",
    "corps": "Bonjour {{demandeur}},\n\nNous avons le plaisir de vous informer que votre demande « {{titre}} » ({{ref}}) est désormais prise en charge : la production de votre vidéo Synthesia est lancée.\n\nNous reviendrons vers vous dès que la première version sera disponible, afin que vous puissiez la visionner et nous faire part de votre avis.\n\nVous pouvez suivre l'avancement à tout moment depuis votre lien personnel :\n{{lienSuivi}}\n\nRestant à votre disposition,\n{{signature}}"
  },
  {
    "id": "pret_a_valider",
    "nom": "Vidéo prête à valider",
    "dest": "Le demandeur",
    "quand": "À la livraison de la vidéo.",
    "objet": "Votre vidéo Synthesia {{ref}} est prête à être validée",
    "corps": "Bonjour {{demandeur}},\n\nNous avons le plaisir de vous annoncer que la vidéo « {{titre}} », réalisée avec Synthesia dans le cadre du projet académique, est terminée et disponible à cette adresse :\n{{lienVideo}}\n\nNous vous invitons à la visionner puis, si elle vous convient, à la valider en signant le formulaire prévu à cet effet :\n{{lienValidation}}\n\nSi vous souhaitez au contraire y apporter des modifications, ce formulaire est prérempli avec la référence de votre vidéo :\n{{lienModification}}\n{{compteurModifs}}\nVos remarques sont précieuses : n'hésitez pas à être précis (minutage, formulation, visuels), afin que la version suivante réponde pleinement à vos attentes.\n\nEn vous remerciant par avance pour votre retour,\n{{signature}}"
  },
  {
    "id": "relance",
    "nom": "Relance du demandeur",
    "dest": "Le demandeur",
    "quand": "Sur clic de « Relancer le demandeur ».",
    "objet": "Rappel · votre vidéo Synthesia {{ref}} attend votre validation",
    "corps": "Bonjour {{demandeur}},\n\nNous nous permettons de revenir vers vous au sujet de la vidéo « {{titre}} » ({{ref}}), réalisée avec Synthesia et actuellement en attente de votre validation.\n\nDès réception de votre retour, nous pourrons finaliser votre projet.\n\nValider la vidéo :\n{{lienValidation}}\n\nDemander une modification :\n{{lienModification}}\n{{compteurModifs}}\nSi vous avez besoin d'un délai supplémentaire ou d'un échange préalable, n'hésitez pas à nous le faire savoir.\n\nAvec nos remerciements,\n{{signature}}"
  },
  {
    "id": "lien_remplace",
    "nom": "Lien de la vidéo remplacé",
    "dest": "Le demandeur",
    "quand": "Sur clic de « Remplacer le lien et renvoyer ».",
    "objet": "Nouvelle version de votre vidéo Synthesia {{ref}}",
    "corps": "Bonjour {{demandeur}},\n\nNous avons pris en compte vos remarques : une nouvelle version de la vidéo « {{titre}} » ({{ref}}) est disponible à cette adresse :\n{{lienVideo}}\n\nNous vous invitons à la visionner, puis à la valider en signant le formulaire :\n{{lienValidation}}\n\nSi un dernier ajustement reste nécessaire, le formulaire de modification demeure à votre disposition :\n{{lienModification}}\n{{compteurModifs}}\nEn vous remerciant pour votre patience,\n{{signature}}"
  },
  {
    "id": "validee",
    "nom": "Vidéo validée",
    "dest": "Vous (administrateur)",
    "quand": "Quand le demandeur valide sa vidéo.",
    "objet": "{{ref}} · vidéo validée par {{demandeur}}",
    "corps": "Bonjour,\n\n{{demandeur}} vient de valider la vidéo « {{titre}} » ({{ref}}), réalisée avec Synthesia.\n\nLe projet est terminé : la vidéo peut être diffusée auprès du public visé ({{public}}).\n\nBonne journée."
  },
  {
    "id": "avert_suppression",
    "nom": "Avertissement avant suppression",
    "dest": "Le demandeur",
    "quand": "Envoyé automatiquement un mois, puis une semaine avant la suppression d'une vidéo restée sans réponse (ou plus tôt depuis la fiche).",
    "objet": "Votre vidéo {{ref}} sera supprimée le {{dateSuppression}} sans nouvelle de votre part",
    "corps": "Bonjour {{demandeur}},\n\nLa vidéo « {{titre}} » ({{ref}}) vous a été envoyée pour validation, et nous n'avons pas encore reçu votre réponse.\n\nSans nouvelle de votre part, votre vidéo sera supprimée {{delaiSuppression}}, le {{dateSuppression}}.\n\nPour la conserver, il vous suffit de la valider ou de demander une modification :\nValider la vidéo : {{lienValidation}}\nDemander une modification : {{lienModification}}\n{{compteurModifs}}\nSi vous avez besoin d'un délai supplémentaire, répondez simplement à ce courriel.\n\nAvec nos remerciements,\n{{signature}}"
  },
  {
    "id": "video_supprimee",
    "nom": "Vidéo supprimée",
    "dest": "Le demandeur",
    "quand": "Envoyé automatiquement à la suppression d'une vidéo restée sans réponse 3 mois après son envoi.",
    "objet": "Votre vidéo {{ref}} a été supprimée",
    "corps": "Bonjour {{demandeur}},\n\nSans réponse de votre part 3 mois après son envoi, la vidéo « {{titre}} » ({{ref}}) a été supprimée, ainsi que votre demande et les documents transmis.\n\nSi vous avez toujours besoin de cette vidéo, vous pouvez déposer une nouvelle demande.\n\nNous vous remercions de votre compréhension,\n{{signature}}"
  },
  {
    "id": "suppression_concepteur",
    "nom": "Vidéo à supprimer dans Synthesia",
    "dest": "Vous (administrateur)",
    "quand": "Envoyé automatiquement quand une demande est supprimée après 3 mois sans réponse.",
    "objet": "À supprimer dans Synthesia · {{ref}}",
    "corps": "Bonjour,\n\nLa demande {{ref}} « {{titre}} » est restée sans réponse 3 mois après l'envoi de la vidéo : elle vient d'être supprimée de l'outil (il n'en reste qu'une trace anonyme).\n\nMerci de supprimer la vidéo dans Synthesia :\n{{lienVideo}}\n\nLe demandeur a été prévenu."
  },
  {
    "id": "maj_confirmation",
    "nom": "Accusé de demande de mise à jour",
    "dest": "Le demandeur",
    "quand": "Dès qu'un demandeur demande une nouvelle version d'une vidéo validée.",
    "objet": "Votre demande de mise à jour a bien été reçue · {{ref}}",
    "corps": "Bonjour {{demandeur}},\n\nNous vous confirmons la réception de votre demande de mise à jour de la vidéo « {{titre}} ». Une nouvelle version est ouverte : {{ref}}.\n\nVoici ce que vous nous avez transmis :\n{{commentaire}}\n\nLa version validée précédemment reste en ligne jusqu'à la validation de la nouvelle. Vous serez informé par courriel dès que celle-ci sera prête à valider. Vous pouvez suivre l'avancement à tout moment :\n{{lienSuivi}}\n\nNous vous remercions,\n{{signature}}"
  },
  {
    "id": "maj_admin",
    "nom": "Mise à jour demandée",
    "dest": "Vous (administrateur)",
    "quand": "Quand le demandeur demande une nouvelle version d'une vidéo validée.",
    "objet": "Mise à jour demandée · {{ref}}",
    "corps": "Bonjour,\n\n{{demandeur}} demande une nouvelle version de la vidéo « {{titre}} » ({{ref}}).\n{{compteurModifs}}\nDescription de la mise à jour :\n{{commentaire}}\n\nLa demande est au statut « Mise à jour demandée » dans l'espace administrateur."
  },
  {
    "id": "modif_demandee",
    "nom": "Modification demandée",
    "dest": "Vous (administrateur)",
    "quand": "Quand le demandeur demande une modification.",
    "objet": "Modification demandée sur la vidéo {{ref}}",
    "corps": "Bonjour,\n\n{{demandeur}} a visionné la vidéo « {{titre}} » ({{ref}}) et souhaite une modification avant validation.\n\nRemarques transmises :\n{{commentaire}}\n\nLa demande est repassée au statut « Modification demandée » dans l'espace administrateur, où figure l'historique complet.\n\nBonne journée."
  }
];

export const DECLARATIONS_DEFAUT = [
  "En cochant cette case, je confirme avoir visionné dans son intégralité la vidéo référencée ci-dessus, produite avec l'outil Synthesia à ma demande.",
  "Je certifie l'exactitude des informations pédagogiques, réglementaires et factuelles qu'elle contient, dont je demeure l'auteur et le responsable, et j'atteste qu'elle ne comporte aucun propos contraire aux valeurs du service public d'éducation.",
  "Je garantis détenir les droits d'usage sur l'ensemble des éléments que j'ai transmis (textes, visuels, captures, documents) et que leur intégration dans la vidéo ne porte atteinte à aucun droit de tiers, notamment aux droits d'auteur et au droit à l'image.",
  "J'ai été informé que la voix et le personnage présents à l'image sont générés artificiellement par l'outil Synthesia, qu'aucune personne réelle n'y est filmée, et que cette nature synthétique doit être portée à la connaissance du public destinataire.",
  "Je valide l'utilisation de cette vidéo et j'autorise sa mutualisation, sa diffusion et sa réutilisation à des fins de formation, sans limitation de durée, au sein du réseau des GRETA de l'académie de Reims et des services académiques, à l'exclusion de tout usage commercial."
];

export const VARIABLES = ["ref","titre","demandeur","email","duree","urgence","public","plans","lienVideo","lienSuivi","lienValidation","lienModification","lienMiseAJour","lienAttestation","compteurModifs","dateSuppression","delaiSuppression","commentaire","signature"];
