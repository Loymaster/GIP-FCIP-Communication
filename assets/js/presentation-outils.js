// Page « Outils de communication » : un clic sur une vignette ouvre d'abord
// une fenêtre de présentation (aperçu, résumé, « En savoir plus »), puis le
// bouton de la fenêtre mène à l'outil.
//
// Chaque vignette porte data-presentation="cle" ; le contenu de la fenêtre
// est dans <template id="presentation-cle"> (même page), avec :
//   .p-resume (un ou deux paragraphes), .p-detail (sections <section><h3>),
//   et les attributs data-apercu (image), data-action (texte du bouton).
// Un clic avec Ctrl/Cmd/Maj ou le bouton du milieu ouvre l'outil directement.
(function () {
  "use strict";
  var fenetre = document.getElementById("presentation");
  if (!fenetre || typeof fenetre.showModal !== "function") return; // navigateur ancien : liens directs

  var $ = function (s) { return fenetre.querySelector(s); };
  var titre = $("#presentation-titre"), nature = $(".f-titres .nature"),
      apercu = $(".p-apercu img"), resume = $(".p-resume-zone"),
      plus = $(".p-plus"), detail = $(".p-detail"), aller = $(".bouton.aller");
  var origine = null;

  function ouvrir(carte) {
    var cle = carte.getAttribute("data-presentation");
    var modele = document.getElementById("presentation-" + cle);
    if (!modele) return false;
    var c = modele.content;
    var et = carte.querySelector(".illu .nature");
    titre.textContent = carte.querySelector(".nom").textContent;
    nature.className = et ? et.className : "nature";
    nature.textContent = et ? et.textContent : "";
    apercu.src = modele.getAttribute("data-apercu") || "";
    apercu.alt = "Aperçu : " + titre.textContent;
    resume.replaceChildren.apply(resume, Array.prototype.map.call(c.querySelectorAll(".p-resume"), function (n) { return n.cloneNode(true); }));
    detail.replaceChildren.apply(detail, Array.prototype.map.call(c.querySelectorAll(".p-detail > section"), function (n) { return n.cloneNode(true); }));
    detail.hidden = true;
    plus.setAttribute("aria-expanded", "false");
    aller.href = carte.getAttribute("href");
    aller.textContent = modele.getAttribute("data-action") || "Ouvrir";
    origine = carte;
    fenetre.showModal();
    $(".f-corps").scrollTop = 0;
    plus.focus();
    return true;
  }

  document.addEventListener("click", function (ev) {
    var carte = ev.target.closest && ev.target.closest("a.carte[data-presentation]");
    if (!carte || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    if (ouvrir(carte)) ev.preventDefault();
  });

  plus.addEventListener("click", function () {
    var ouvert = plus.getAttribute("aria-expanded") === "true";
    plus.setAttribute("aria-expanded", ouvert ? "false" : "true");
    detail.hidden = ouvert;
    if (!ouvert) {
      if (window.gipMesure) window.gipMesure("en_savoir_plus", origine && origine.getAttribute("data-presentation"));
      detail.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  fenetre.querySelectorAll("[data-fermer]").forEach(function (b) {
    b.addEventListener("click", function () { fenetre.close(); });
  });
  // Clic sur le fond assombri : fermeture.
  fenetre.addEventListener("click", function (ev) { if (ev.target === fenetre) fenetre.close(); });
  fenetre.addEventListener("close", function () { if (origine) origine.focus(); });
})();
