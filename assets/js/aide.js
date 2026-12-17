// « Besoin d'aide ? » : bouton fixe en bas à droite d'un outil, qui ouvre un
// tutoriel animé, étape par étape. Script classique, sans dépendance.
//
// Utilisation (voir assets/js/tutoriel-demande.js) :
//   GipAide.installer({
//     cle: "demande",                         // pour la mesure d'usage
//     nature: "formulaire",                   // formulaire | atelier | outil
//     titre: "Demande de création de support",
//     voir: "Voir dans le formulaire",        // texte du lien vers la page
//     etapes: [{ titre, texte, cible, scene, script }]
//   });
// · scene  : HTML de la maquette (classes s-… de assets/css/aide.css),
//            dans un cadre de 800 × 450 unités ajusté à la fenêtre ;
// · script : actions jouées en boucle sur la maquette :
//   ["pause", ms] · ["aller", sel] · ["clic", sel] · ["taper", sel, texte]
//   ["choisir", sel, texte] · ["montrer", sel] · ["defiler", y]
//   ["deposer", nomFichier, selZone, selAMontrer] · ["classe", sel, classe]
// · cible  : sélecteur de la partie correspondante de la vraie page.
// Si l'usager a demandé moins d'animations (prefers-reduced-motion), chaque
// étape s'affiche directement dans son état final, sans pointeur animé.
(function () {
  "use strict";
  var ARRET = {};
  var NATURES = { formulaire: "Formulaire", atelier: "Atelier", outil: "Outil" };
  var POINTEUR = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M3 2l17 9.5-7.4 1.7L9 20.5z" fill="#1C2541" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }

  function installer(t) {
    if (!t || !t.etapes || !t.etapes.length) return;
    var reduit = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var natureLib = NATURES[t.nature] || "";

    // ── Bouton ──
    var bouton = el("button", { type: "button", "class": "aide-bouton", "aria-haspopup": "dialog" },
      '<span class="q" aria-hidden="true">?</span>Besoin d\'aide ?');
    document.body.appendChild(bouton);

    // ── Fenêtre ──
    var d = el("dialog", { "class": "fenetre tutoriel", "aria-labelledby": "tutoriel-titre" });
    d.innerHTML =
      '<div class="f-entete"><div class="f-titres">' +
        (natureLib ? '<span class="nature n-' + t.nature + '">' + natureLib + '</span>' : '') +
        '<h2 id="tutoriel-titre"></h2></div>' +
        '<button class="f-fermer" type="button" aria-label="Fermer">×</button></div>' +
      '<div class="f-corps">' +
        '<div class="t-scene-cadre"><div class="t-scene" aria-hidden="true"></div>' +
          '<button class="t-rejouer" type="button">Rejouer</button></div>' +
        '<div class="t-legende" aria-live="polite"><span class="t-compteur"></span><h3></h3><p></p>' +
          '<button class="t-voir" type="button"></button></div>' +
      '</div>' +
      '<div class="f-pied"><div class="t-points pousse" role="group" aria-label="Étapes"></div>' +
        '<button class="bouton secondaire t-prec" type="button">Précédent</button>' +
        '<button class="bouton t-suiv" type="button">Suivant</button></div>';
    document.body.appendChild(d);
    var $ = function (s) { return d.querySelector(s); };
    $("#tutoriel-titre").textContent = t.titre;
    var cadre = $(".t-scene-cadre"), scene = $(".t-scene"), points = $(".t-points");
    var n = t.etapes.length, courante = 0, jeton = 0;
    $(".t-rejouer").hidden = reduit;

    t.etapes.forEach(function (e, i) {
      var p = el("button", { type: "button", "aria-label": "Étape " + (i + 1) + " : " + e.titre });
      p.addEventListener("click", function () { aller(i); });
      points.appendChild(p);
    });

    // Échelle de la maquette (800 unités de large).
    function ajuster() { scene.style.transform = "scale(" + (cadre.clientWidth / 800) + ")"; }
    if (window.ResizeObserver) new ResizeObserver(ajuster).observe(cadre);
    else addEventListener("resize", ajuster);

    // ── Lecture d'une étape ──
    function jouer() {
      var e = t.etapes[courante], moi = ++jeton;
      scene.innerHTML = '<div class="s-page">' + e.scene + '</div><div class="s-pointeur">' + POINTEUR + '</div>';
      var page = scene.querySelector(".s-page"), pointeur = scene.querySelector(".s-pointeur");
      pointeur.hidden = reduit;
      pointeur.style.transform = "translate(700px,420px)";
      ajuster();

      function pause(ms) {
        return new Promise(function (ok, ko) {
          if (reduit) return moi === jeton ? ok() : ko(ARRET);
          setTimeout(function () { moi === jeton ? ok() : ko(ARRET); }, ms);
        });
      }
      function trouver(sel) { return scene.querySelector(sel); }
      function centre(n) {
        var r = n.getBoundingClientRect(), s = scene.getBoundingClientRect(), k = cadre.clientWidth / 800 || 1;
        return { x: (r.left - s.left + Math.min(r.width / 2, 60)) / k, y: (r.top - s.top + r.height / 2) / k };
      }
      function viser(n) {
        if (!n || reduit) return pause(0);
        var c = centre(n);
        pointeur.style.transform = "translate(" + Math.round(c.x) + "px," + Math.round(c.y) + "px)";
        return pause(680);
      }
      function cliquer(n) {
        if (!n) return pause(0);
        return viser(n).then(function () {
          if (!reduit) { pointeur.classList.remove("clic"); void pointeur.offsetWidth; pointeur.classList.add("clic"); }
          scene.querySelectorAll(".s-input.focus").forEach(function (x) { if (x !== n) x.classList.remove("focus"); });
          if (n.classList.contains("s-puce")) {
            if (n.classList.contains("rond")) {
              n.parentNode.querySelectorAll(".s-puce.rond").forEach(function (x) { x.classList.remove("coche"); });
              n.classList.add("coche");
            } else n.classList.toggle("coche");
          }
          if (n.classList.contains("s-input")) n.classList.add("focus");
          if (n.classList.contains("s-bouton")) { n.classList.add("appui"); setTimeout(function () { n.classList.remove("appui"); }, 180); }
          return pause(350);
        });
      }
      var actions = {
        pause: function (ms) { return pause(ms); },
        aller: function (sel) { return viser(trouver(sel)); },
        clic: function (sel) { return cliquer(trouver(sel)); },
        taper: function (sel, texte) {
          var n = trouver(sel);
          return cliquer(n).then(function () {
            var v = n.querySelector(".val"), i = 0, pas = Math.max(18, Math.min(55, 1700 / texte.length));
            if (reduit) { v.textContent = texte; return; }
            return (function suite() {
              if (i >= texte.length) return pause(250);
              v.textContent = texte.slice(0, ++i);
              return pause(pas).then(suite);
            })();
          });
        },
        choisir: function (sel, texte) {
          var n = trouver(sel);
          return cliquer(n).then(function () { return pause(300); }).then(function () {
            var v = n.querySelector(".val"); v.textContent = texte; v.classList.remove("vide");
            n.classList.remove("focus"); n.classList.remove("s-flash"); void n.offsetWidth; n.classList.add("s-flash");
            return pause(300);
          });
        },
        montrer: function (sel) {
          scene.querySelectorAll(sel).forEach(function (x) { x.classList.remove("s-cache"); x.classList.add("s-montre"); x.hidden = false; });
          return pause(450);
        },
        classe: function (sel, cls) { var n = trouver(sel); if (n) n.classList.add(cls); return pause(350); },
        defiler: function (y) { page.style.transform = "translateY(" + (-y) + "px)"; return pause(700); },
        deposer: function (nom, zoneSel, aMontrer) {
          var zone = trouver(zoneSel);
          if (reduit) return actions.montrer(aMontrer);
          var puce = el("div", { "class": "s-fichier-vol" }, "");
          puce.textContent = nom;
          puce.style.left = "820px"; puce.style.top = "360px";
          scene.appendChild(puce);
          var c = centre(zone);
          return pause(60).then(function () {
            puce.style.left = Math.round(c.x - 40) + "px"; puce.style.top = Math.round(c.y - 20) + "px";
            pointeur.style.transform = "translate(" + Math.round(c.x + 30) + "px," + Math.round(c.y + 4) + "px)";
            return pause(700);
          }).then(function () {
            zone.classList.add("survol");
            return pause(450);
          }).then(function () {
            puce.style.opacity = "0"; zone.classList.remove("survol");
            return actions.montrer(aMontrer);
          });
        }
      };

      var etapes = e.script || [];
      (function boucle() {
        var k = 0;
        (function suivante() {
          if (k >= etapes.length) {
            if (reduit) return;
            return pause(2600).then(function () { if (moi === jeton) jouer(); }, function () {});
          }
          var a = etapes[k++];
          var f = actions[a[0]];
          (f ? f.apply(null, a.slice(1)) : pause(0)).then(suivante, function () {});
        })();
      })();
    }

    function aller(i) {
      courante = Math.max(0, Math.min(n - 1, i));
      var e = t.etapes[courante];
      $(".t-compteur").textContent = "Étape " + (courante + 1) + " sur " + n;
      $(".t-legende h3").textContent = e.titre;
      $(".t-legende p").textContent = e.texte;
      var voir = $(".t-voir");
      voir.hidden = !(e.cible && document.querySelector(e.cible));
      voir.textContent = t.voir || "Voir dans la page";
      points.querySelectorAll("button").forEach(function (b, j) {
        if (j === courante) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      });
      $(".t-prec").disabled = courante === 0;
      $(".t-suiv").textContent = courante === n - 1 ? "Terminer" : "Suivant";
      jouer();
    }

    function fermer() { jeton++; if (d.open) d.close(); }

    bouton.addEventListener("click", function () {
      if (typeof d.showModal !== "function") return;
      d.showModal();
      aller(courante);
      ajuster();
      if (window.gipMesure) window.gipMesure("aide_ouverte", t.cle || null);
    });
    $(".t-prec").addEventListener("click", function () { aller(courante - 1); });
    $(".t-suiv").addEventListener("click", function () { courante === n - 1 ? (fermer(), courante = 0) : aller(courante + 1); });
    $(".t-rejouer").addEventListener("click", function () { jouer(); });
    $(".f-fermer").addEventListener("click", fermer);
    d.addEventListener("click", function (ev) { if (ev.target === d) fermer(); });
    d.addEventListener("close", function () { jeton++; bouton.focus(); });
    d.addEventListener("keydown", function (ev) {
      if (ev.target.closest && ev.target.closest("input,textarea,select")) return;
      if (ev.key === "ArrowRight") { ev.preventDefault(); if (courante < n - 1) aller(courante + 1); }
      if (ev.key === "ArrowLeft") { ev.preventDefault(); if (courante > 0) aller(courante - 1); }
    });
    $(".t-voir").addEventListener("click", function () {
      var cible = document.querySelector(t.etapes[courante].cible);
      fermer();
      if (!cible) return;
      cible.scrollIntoView({ behavior: reduit ? "auto" : "smooth", block: "center" });
      cible.classList.remove("aide-repere"); void cible.offsetWidth; cible.classList.add("aide-repere");
      setTimeout(function () { cible.classList.remove("aide-repere"); }, 2600);
      var champ = cible.querySelector("input:not([type=hidden]):not([tabindex='-1']),select,textarea");
      if (champ) setTimeout(function () { champ.focus({ preventScroll: true }); }, reduit ? 0 : 500);
      if (window.gipMesure) window.gipMesure("aide_voir", t.cle || null);
    });
  }

  window.GipAide = { installer: installer };
})();
