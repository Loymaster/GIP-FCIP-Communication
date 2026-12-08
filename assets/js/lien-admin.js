// Pages publiques : si un administrateur est connecté sur ce navigateur, affiche
// un raccourci vers le tableau de bord. Simple repère d'affichage, sans appel
// réseau : le tableau de bord vérifie lui-même la session et le rôle.
(function () {
  try {
    var connecte = !!localStorage.getItem("gipfcip-com-auth") ||
      sessionStorage.getItem("gipfcip-com-demo-admin") === "1";
    if (!connecte) return;
    var script = document.currentScript;
    var hero = document.querySelector(".hero .conteneur");
    if (!script || !hero) return;
    var lien = document.createElement("a");
    lien.className = "raccourci";
    lien.href = script.getAttribute("data-tableau-de-bord");
    lien.textContent = "Tableau de bord administrateur";
    var retour = hero.querySelector(".retour");
    var ligne = document.createElement("div");
    ligne.className = "ligne-raccourcis";
    if (retour) { hero.insertBefore(ligne, retour); ligne.appendChild(retour); }
    else hero.insertBefore(ligne, hero.firstChild);
    ligne.appendChild(lien);
  } catch (e) { /* stockage inaccessible : pas de raccourci */ }
})();
