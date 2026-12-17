// Tutoriel « Besoin d'aide ? » du formulaire « Demande de création de support »
// (outils/demande). Moteur et format des étapes : assets/js/aide.js.
// Les exemples saisis dans les maquettes sont fictifs.
(function () {
  "use strict";
  if (!window.GipAide) return;

  function champ(lib, requis, cle, opt) {
    opt = opt || {};
    return '<div class="s-champ"><span>' + lib + (requis ? ' <i>*</i>' : '') + '</span>' +
      '<div class="s-input' + (opt.select ? ' s-select' : '') + (opt.haut ? ' haut' : '') + '" data-s="' + cle + '">' +
      '<span class="val' + (opt.select ? ' vide' : '') + '">' + (opt.select ? 'Choisir…' : '') + '</span></div>' +
      (opt.aide ? '<small>' + opt.aide + '</small>' : '') + '</div>';
  }
  function puces(liste, prefixe, rond, cochee) {
    return '<div class="s-puces">' + liste.map(function (v, i) {
      return '<span class="s-puce' + (rond ? ' rond' : '') + (v === cochee ? ' coche' : '') + '" data-s="' + prefixe + i + '">' + v + '</span>';
    }).join("") + '</div>';
  }
  function bloc(num, titre, contenu) {
    return '<div class="s-bloc"><div class="s-leg"><b>' + num + '</b>' + titre + '</div>' + contenu + '</div>';
  }

  // Listes par défaut du formulaire (assets/js/configuration-defaut.js).
  var SUPPORTS = ["Affiche", "Flyer / dépliant", "Plaquette / brochure", "Kakemono / roll-up", "Visuel réseaux sociaux",
    "Vidéo / motion design", "Logo / identité visuelle", "Signalétique", "Objets promotionnels", "Autre support"];
  var DIFFUSION = ["Impression interne", "Impression externe (imprimeur)", "Réseaux sociaux", "Site web GIP FCIP",
    "Moodle / intranet", "Emailing", "Affichage dans les locaux", "Salon / événement", "Presse locale", "Diffusion partenaires"];

  window.GipAide.installer({
    cle: "demande",
    nature: "formulaire",
    titre: "Demande de création de support",
    voir: "Voir dans le formulaire",
    etapes: [
      {
        titre: "Vos coordonnées",
        texte: "Indiquez vos nom et prénom, votre adresse électronique et votre service. La réponse vous sera envoyée à cette adresse. Le dispositif ou l'action concernée est facultatif.",
        cible: "#formulaire > fieldset:nth-of-type(1)",
        scene: bloc(1, "Vous",
          '<div class="s-deux">' + champ("Nom et prénom", true, "nom") + champ("Adresse électronique", true, "mail") + '</div>' +
          '<div class="s-deux">' + champ("Service", true, "service", { select: true }) +
            champ("Dispositif ou action concernée", false, "dispositif", { aide: "Par exemple : VAE, forum de l'apprentissage." }) + '</div>'),
        script: [["pause", 500], ["taper", "[data-s=nom]", "Prénom Nom"], ["taper", "[data-s=mail]", "prenom.nom@ac-reims.fr"],
          ["choisir", "[data-s=service]", "CFA"], ["taper", "[data-s=dispositif]", "Portes ouvertes"]]
      },
      {
        titre: "Votre demande",
        texte: "Résumez en une ligne ce que vous souhaitez produire, et pour quoi. Dans la description, donnez le contexte, le message principal et les informations à faire figurer : dates, lieux, contacts.",
        cible: "#formulaire > fieldset:nth-of-type(2)",
        scene: bloc(2, "Votre demande",
          champ("Objet", true, "objet") +
          champ("Description du besoin", false, "description", { haut: true }) +
          champ("Public visé", false, "public")),
        script: [["pause", 500], ["taper", "[data-s=objet]", "Affiche des journées portes ouvertes du CFA"],
          ["taper", "[data-s=description]", "Journées portes ouvertes les 5 et 6 mars, de 9 h à 17 h. Faire figurer l'adresse et le lien d'inscription."],
          ["taper", "[data-s=public]", "Jeunes de 16 à 29 ans et leurs familles"]]
      },
      {
        titre: "Les supports",
        texte: "Cochez un ou plusieurs supports. « Autre support » ouvre un champ pour le préciser. Indiquez la quantité si vous la connaissez.",
        cible: "#formulaire > fieldset:nth-of-type(3)",
        scene: bloc(3, "Supports",
          '<div class="s-champ"><span>Supports souhaités <i>*</i></span></div>' + puces(SUPPORTS, "sup") +
          '<div class="s-deux"><div></div>' + champ("Quantité ou nombre d'exemplaires", false, "quantite") + '</div>'),
        script: [["pause", 500], ["clic", "[data-s=sup0]"], ["clic", "[data-s=sup1]"],
          ["taper", "[data-s=quantite]", "200 affiches A3, 1 000 flyers"]]
      },
      {
        titre: "Diffusion et échéance",
        texte: "Cochez les canaux de diffusion envisagés, puis la date souhaitée. Comptez au moins trois semaines pour un support imprimé : si le délai est plus court, le formulaire vous le signale et vous pouvez cocher « Urgente ».",
        cible: "#formulaire > fieldset:nth-of-type(4)",
        scene: bloc(4, "Diffusion", '<div class="s-champ"><span>Canaux de diffusion envisagés</span></div>' + puces(DIFFUSION, "dif")) +
          bloc(5, "Échéance", '<div class="s-deux">' +
            champ("Date souhaitée de réalisation", true, "date", { aide: "Au moins trois semaines pour un support imprimé." }) +
            '<div class="s-champ"><span>Degré d\'urgence</span>' + puces(["Normale", "Urgente"], "urg", true, "Normale") + '</div></div>'),
        script: [["pause", 500], ["clic", "[data-s=dif1]"], ["clic", "[data-s=dif6]"], ["defiler", 150],
          ["taper", "[data-s=date]", "05/03/2027"], ["aller", "[data-s=urg0]"], ["pause", 400]]
      },
      {
        titre: "Compléments et fichiers",
        texte: "Précisez si besoin le budget, les mentions obligatoires (financeurs, logos partenaires) et les contraintes particulières. Joignez vos textes, logos ou photos : 5 Mo au plus par fichier, 10 fichiers et 20 Mo au plus en tout.",
        cible: "#formulaire > fieldset:nth-of-type(6)",
        scene: bloc(6, "Compléments", '<div class="s-deux">' + champ("Budget prévu", false, "budget") +
            champ("Mentions obligatoires", false, "mentions", { aide: "Financeurs, logos partenaires, mentions légales." }) + '</div>') +
          bloc(7, "Fichiers", '<div class="s-depot" data-s="depot">Choisir des fichiers, ou les déposer ici<small>PDF, image, Word, Excel, PowerPoint ou OpenDocument · 5 Mo au plus par fichier</small></div>' +
            '<div class="s-fichier s-cache" data-s="fichier">programme-portes-ouvertes.pdf<span>1,2 Mo</span></div>'),
        script: [["pause", 500], ["taper", "[data-s=mentions]", "Logos des financeurs du projet"],
          ["deposer", "programme-portes-ouvertes.pdf", "[data-s=depot]", "[data-s=fichier]"], ["pause", 300]]
      },
      {
        titre: "Envoi et suite",
        texte: "Cliquez sur « Envoyer la demande ». Si un champ obligatoire manque, il est signalé en rouge. Une fois la demande transmise, le responsable et le chargé de communication donnent leur avis, puis la réponse vous parvient par courriel.",
        cible: "#formulaire .envoi",
        scene: '<div class="s-bloc"><div class="s-note">Les champs marqués <span style="color:var(--rouge)">*</span> sont obligatoires.</div>' +
            '<span class="s-bouton" data-s="envoyer">Envoyer la demande</span>' +
            '<div class="s-note">Vos coordonnées servent uniquement au suivi de cette demande par le service communication du GIP FCIP.</div></div>' +
          '<div class="s-merci s-cache" data-s="merci">' +
            '<div class="rond"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2E7D4F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></div>' +
            '<h4>Demande transmise</h4><p>Le service communication a bien reçu votre demande.</p>' +
            '<div class="s-circuit"><span data-s="c1">Avis du responsable et du chargé de communication</span>→<span data-s="c2">Décision</span>→<span data-s="c3">Réponse par mail</span></div></div>',
        script: [["pause", 500], ["clic", "[data-s=envoyer]"], ["montrer", "[data-s=merci]"], ["pause", 500],
          ["classe", "[data-s=c1]", "vu"], ["pause", 500], ["classe", "[data-s=c2]", "vu"], ["pause", 500], ["classe", "[data-s=c3]", "vu"], ["pause", 800]]
      }
    ]
  });
})();
