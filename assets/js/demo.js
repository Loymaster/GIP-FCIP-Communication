// Données fictives du mode démonstration. Dates calculées autour du jour
// courant pour que le calendrier soit toujours garni. Noms et adresses
// inventés ; aucune donnée réelle.

function jour(decalage) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + decalage);
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function horodatage(decalage) { return jour(decalage) + "T09:30:00+01:00"; }

const MODELES = [
  [-24, "attente_resp", "CFA", "Camille Martin", "Affiche des journées portes ouvertes du CFA", ["Affiche"], ["Impression externe (imprimeur)", "Affichage dans les locaux"], "Normale", "200 exemplaires A3"],
  [-12, "validee", "DAVA", "Julien Petit", "Flyer VAE : réunions d'information du premier trimestre", ["Flyer / dépliant"], ["Impression interne", "Emailing"], "Normale", "500 exemplaires A5"],
  [-3, "attente_tech", "CAFOC", "Sophie Bernard", "Plaquette de l'offre de formation de formateurs", ["Plaquette / brochure"], ["Site web GIP FCIP", "Salon / événement"], "Normale", "300 exemplaires"],
  [0, "attente_resp", "GIP FCIP", "Thomas Robert", "Visuels LinkedIn pour la rétrospective de l'année", ["Visuel réseaux sociaux"], ["Réseaux sociaux"], "Urgente", "4 visuels"],
  [2, "validee", "CFA", "Camille Martin", "Kakémono pour le salon de l'apprentissage", ["Kakemono / roll-up"], ["Salon / événement"], "Normale", "1 exemplaire 85 × 200 cm"],
  [2, "attente_tech", "DABM", "Nadia Lefèvre", "Carton d'invitation au conseil de perfectionnement", ["Autre support"], ["Emailing"], "Normale", "1 carton numérique"],
  [6, "attente_resp", "PEI", "Hugo Moreau", "Bannière de signature électronique du pôle", ["Visuel réseaux sociaux"], ["Emailing"], "Normale", "1 bannière"],
  [9, "refusee", "GRETA", "Léa Garnier", "Objets promotionnels pour le forum des métiers", ["Objets promotionnels"], ["Salon / événement"], "Normale", "500 stylos"],
  [13, "attente_tech", "DAVA", "Julien Petit", "Vidéo courte de témoignages de candidats VAE", ["Vidéo / motion design"], ["Réseaux sociaux", "Site web GIP FCIP"], "Normale", "1 vidéo de 60 secondes"],
  [18, "attente_resp", "PMSG", "Claire Dubois", "Affiche des permanences de la plateforme", ["Affiche"], ["Affichage dans les locaux"], "Normale", "30 exemplaires A3"],
  [27, "validee", "CAFOC", "Sophie Bernard", "Dépliant du parcours certifiant 2027", ["Flyer / dépliant"], ["Impression externe (imprimeur)"], "Normale", "1 000 exemplaires"],
  [41, "attente_resp", "CFA", "Antoine Roux", "Signalétique des nouvelles salles de formation", ["Signalétique"], ["Affichage dans les locaux"], "Normale", "12 panneaux"],
  [-35, "archivee", "GIP FCIP", "Thomas Robert", "Rapport d'activité : mise en page", ["Plaquette / brochure"], ["Site web GIP FCIP"], "Normale", "PDF interactif"],
  [null, "attente_resp", "GRETA", "Léa Garnier", "Charte des visuels pour les réseaux du GRETA", ["Logo / identité visuelle"], ["Réseaux sociaux"], "Normale", ""]
];

export function demandesDemo() {
  const annee = new Date().getFullYear();
  return MODELES.map((m, i) => {
    const [decalage, statut, service, nom, objet, supports, diffusion, urgence, quantite] = m;
    const depot = Math.min(decalage === null ? -5 : decalage, 0) - 21;
    const [prenom, ...reste] = nom.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(" ");
    return {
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
      statut,
      depose_le: horodatage(depot),
      maj_le: horodatage(depot + 2)
    };
  });
}
