// Mesure d'usage ANONYME des outils de communication (onglet admin
// « Indicateurs outils »). Script classique, à inclure dans chaque outil :
//   <script src="…/assets/js/mesure.js" data-outil="mailing" defer></script>
//
// Ce qui est envoyé (table public.usages_outils, insertion seule) : l'outil,
// un nom d'événement, éventuellement un détail choisi par le code (modèle,
// format, service…, jamais un texte saisi), une valeur (secondes, nombre),
// le type d'appareil et le fait qu'un administrateur est connecté sur ce
// navigateur (pour pouvoir écarter ses propres essais). Aucun cookie, aucune
// adresse IP enregistrée, aucun identifiant persistant : « visite » est tiré
// au hasard par l'onglet (sessionStorage) et oublié à sa fermeture.
//
// Mesuré automatiquement : l'ouverture (avec la provenance), le temps actif
// (onglet visible et usager actif dans les 2 dernières minutes), les
// téléchargements (lien avec l'attribut download), les impressions,
// les clics sur un élément portant data-mesure="evenement:detail" et sur un
// lien vers un autre outil du site. Les outils notent leurs actions clés avec
//   window.gipMesure("mail_copie", detail, valeur, { attente: ms, unique: true })
//
// Rien n'est envoyé hors du site en ligne (essais locaux, aperçus) : les
// mesures sont alors seulement gardées dans window.gipMesures (contrôle).

(function () {
  "use strict";
  if (window.gipMesure) return;

  var URL_SUPABASE = "https://cggkewyxjhghzabhlmmk.supabase.co"; // comme assets/js/config.js
  var CLE = "sb_publishable_4Xnu-7A5au-s0TtohN1n0w_0enb13se";
  var EN_LIGNE = location.hostname === "loymaster.github.io";
  var OUTILS = ["accueil", "portail", "demande", "mailing", "reseaux", "supports", "annuaire", "carte", "publications", "synthesia"];

  var script = document.currentScript;
  var outil = script && script.getAttribute("data-outil");
  if (OUTILS.indexOf(outil) < 0) return;

  var journal = window.gipMesures = [];

  function hasard() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); crypto.getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  var visite;
  try {
    visite = sessionStorage.getItem("gipfcip-visite");
    if (!/^[0-9a-f-]{36}$/.test(visite || "")) { visite = hasard(); sessionStorage.setItem("gipfcip-visite", visite); }
  } catch (e) { visite = hasard(); }

  function appareil() {
    var tactile = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    var cote = Math.min(screen.width || 9999, screen.height || 9999);
    if (tactile && cote < 600) return "mobile";
    if (tactile && cote < 1100) return "tablette";
    return "ordinateur";
  }
  function adminConnecte() {
    try { return !!localStorage.getItem("gipfcip-com-auth"); } catch (e) { return false; }
  }

  function envoyer(evenement, detail, valeur) {
    if (!/^[a-z][a-z0-9_]{1,39}$/.test(evenement)) return;
    var ligne = {
      outil: outil, evenement: evenement,
      detail: detail == null || detail === "" ? null : String(detail).trim().slice(0, 80),
      valeur: valeur == null || !isFinite(valeur) ? null : Math.max(0, Math.min(86400, Math.round(valeur))),
      visite: visite, appareil: appareil(), admin: adminConnecte()
    };
    journal.push(ligne);
    if (!EN_LIGNE) return;
    try {
      fetch(URL_SUPABASE + "/rest/v1/usages_outils", {
        method: "POST", keepalive: true, credentials: "omit",
        headers: { "apikey": CLE, "Authorization": "Bearer " + CLE, "Content-Type": "application/json", "Prefer": "return=minimal" },
        body: JSON.stringify(ligne)
      }).catch(function () {});
    } catch (e) { /* la mesure ne doit jamais gêner l'outil */ }
  }

  // Une action notée explicitement fait taire, 3 s durant, la mesure
  // automatique de même nature (ex. : impression avec son mode).
  var recents = {}, attentes = {}, uniques = {};
  function noter(evenement, detail, valeur, options) {
    options = options || {};
    if (options.unique) { if (uniques[evenement]) return; uniques[evenement] = 1; }
    recents[evenement] = Date.now();
    if (options.attente) {
      clearTimeout(attentes[evenement]);
      attentes[evenement] = setTimeout(function () { envoyer(evenement, detail, valeur); }, options.attente);
      return;
    }
    envoyer(evenement, detail, valeur);
  }
  function automatique(evenement, detail) {
    if (Date.now() - (recents[evenement] || 0) < 3000) return;
    envoyer(evenement, detail);
  }
  window.gipMesure = function (evenement, detail, valeur, options) {
    try { noter(evenement, detail, valeur, options); } catch (e) {}
  };

  // ── Provenance de l'ouverture ──
  function outilDeChemin(chemin) {
    var m = /\/outils\/([a-z]+)\//.exec(chemin);
    if (m && OUTILS.indexOf(m[1]) >= 0) return m[1];
    if (/\/outils\/(index\.html)?$/.test(chemin)) return "portail";
    if (/\/admin\//.test(chemin)) return "admin";
    if (/\/GIP-FCIP-Communication\/(index\.html)?$/i.test(chemin)) return "accueil";
    return null;
  }
  function provenance() {
    var r = document.referrer;
    if (!r) return "direct";
    try {
      var u = new URL(r);
      if (u.origin !== location.origin) return "externe";
      if (u.pathname === location.pathname) return "rechargement";
      return outilDeChemin(u.pathname) || "autre page";
    } catch (e) { return "direct"; }
  }
  envoyer("ouverture", provenance());

  // ── Temps actif ──
  var actifJusque = Date.now() + 120000, cumul = 0, dernier = Date.now();
  function activite() { actifJusque = Date.now() + 120000; }
  ["pointerdown", "keydown", "wheel", "touchstart", "input", "scroll"].forEach(function (t) {
    addEventListener(t, activite, { passive: true, capture: true });
  });
  function compter() {
    var t = Date.now();
    if (t < actifJusque) cumul += Math.min(t - dernier, 6000);
    dernier = t;
  }
  setInterval(function () { if (document.visibilityState === "visible") compter(); }, 5000);
  function solderTemps() {
    if (document.visibilityState === "visible" || Date.now() - dernier < 6000) compter();
    var s = Math.round(cumul / 1000);
    if (s >= 2) { envoyer("temps", null, s); cumul = 0; }
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") solderTemps();
    else { dernier = Date.now(); activite(); }
  });
  addEventListener("pagehide", solderTemps);

  // ── Téléchargements ──
  function extension(a) {
    var nom = a.getAttribute("download") || "";
    var m = /\.([a-z0-9]{2,5})$/i.exec(nom);
    return m ? m[1].toLowerCase() : "fichier";
  }
  var clicOrigine = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    try { if (this.hasAttribute("download")) { this.__gipNote = 1; automatique("telechargement", extension(this)); } } catch (e) {}
    return clicOrigine.apply(this, arguments);
  };
  document.addEventListener("click", function (ev) {
    var cible = ev.target && ev.target.closest ? ev.target : null;
    if (!cible) return;
    var a = cible.closest("a");
    if (a && a.hasAttribute("download")) {
      if (a.__gipNote) { a.__gipNote = 0; } else automatique("telechargement", extension(a));
    }
    var m = cible.closest("[data-mesure]");
    if (m) {
      var p = m.getAttribute("data-mesure").split(":");
      noter(p[0], p.slice(1).join(":") || null);
    } else if (a && a.href && !a.hasAttribute("download")) {
      try {
        var u = new URL(a.href, location.href);
        if (u.origin === location.origin && u.pathname !== location.pathname) {
          var o = outilDeChemin(u.pathname);
          if (o) noter("lien", o);
        }
      } catch (e) {}
    }
  }, true);

  // ── Impressions (et PDF par impression) ──
  var imprimerOrigine = window.print;
  window.print = function () {
    automatique("impression", null);
    return imprimerOrigine.apply(window, arguments);
  };
})();
