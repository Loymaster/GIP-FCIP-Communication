// Onglet admin « Gestionnaire de demandes Synthesia » : reprend l'espace administrateur du Gestionnaire Synthesia v2
// (demandes, fiche et actions, relances et jalons, courriels, avancement, catalogue, attestations, modèles, configuration).
//
//   const sy = installerSynthesia(section, { admin, sous, demande });
//   sy.afficher();   // à chaque affichage de l'onglet (lecture au premier affichage)
//
// Données : voir donnees.js (base de la plateforme ; démonstration si la plateforme tourne sans Supabase).
// Agir (actions, courriels, réglages) : chargé de communication seulement ; les autres administrateurs consultent.
// Textes insérés par textContent ; le HTML des cartes et de l'attestation n'est montré que dans des cadres isolés (sandbox).

import { creerSource } from "./donnees.js?v=20261221a";
import { STATUTS, ORDRE, ACTIONS, LIBELLES_COURRIELS, etatJalons, derniereRelance, variables, remplir, modele,
  declarations, carteDefaut, codeCarte, codeEnteteCatalogue, nomPropre, echapper } from "./regles.js?v=20261219a";
import { MODELES, VARIABLES } from "./textes.js?v=20261219a";
import { PAGES } from "./adresses.js?v=20261219a";
import { attestationHtml, attestationDonnees } from "./attestation.js?v=20261219a";

const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = texte; return n; };
const bouton = (texte, cls, action, titre) => { const b = el("button", "bouton " + (cls || ""), texte); b.type = "button"; if (titre) b.title = titre; if (action) b.addEventListener("click", action); return b; };
const fmtJour = d => d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "–";
const fmtHeure = d => d ? new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "–";
const fmtLong = d => d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "–";
const poids = o => !o ? "" : o < 1024 * 1024 ? Math.max(1, Math.round(o / 1024)) + " Ko" : (o / 1048576).toFixed(1).replace(".", ",") + " Mo";
const pluriel = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);

const SOUS = [
  ["bord", "Tableau de bord"], ["demandes", "Demandes"], ["relances", "Relances et jalons"], ["courriels", "Courriels envoyés"],
  ["avancement", "Avancement"], ["catalogue", "Catalogue"], ["attestations", "Attestations"], ["modeles", "Modèles de courriels"],
  ["configuration", "Configuration"]
];
const TRIS = [["recentes", "Plus récentes"], ["anciennes", "Plus anciennes"], ["reference", "Référence"], ["titre", "Titre A → Z"],
  ["demandeur", "Demandeur"], ["statut", "Statut"], ["echeance", "Suppression la plus proche"]];
const ACTEURS = { formateur: "Demandeur", admin: "Administrateur", systeme: "Système" };

function pastilleStatut(statut) {
  const s = STATUTS[statut] || STATUTS.nouvelle;
  const p = el("span", "pastille sy-statut", s.label);
  p.style.color = s.c; p.style.background = s.fond;
  return p;
}

async function copier(texte) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(texte); return true; } } catch (e) { /* repli */ }
  try {
    const ta = el("textarea"); ta.value = texte; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.append(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
  } catch (e) { return false; }
}

// Cadre isolé (aucun script) pour montrer du HTML produit : carte du catalogue, attestation.
// imprimable : même origine (sans script) pour que la page puisse appeler print() sur le cadre ; réservé à l'attestation,
// dont tous les textes sont échappés par attestation.js. Le code des cartes, modifiable à la main, reste sans origine.
function cadre(html, titre, hauteur, imprimable) {
  const f = el("iframe", "sy-cadre"); f.title = titre; f.setAttribute("sandbox", imprimable ? "allow-modals allow-same-origin" : ""); f.srcdoc = html;
  if (hauteur) f.style.height = hauteur + "px";
  return f;
}

export function installerSynthesia(section, { admin = null, sous = "bord", demande = null, client = null } = {}) {
  // client : fonction qui renvoie le client Supabase de la session (null en démonstration)
  const src = creerSource(client);
  const SYNTHESIA_CONNECTE = !src.demo;
  const E = {
    sous: SOUS.some(([k]) => k === sous) ? sous : (demande ? "demandes" : "bord"),
    d: null, charge: false, erreur: "",
    liste: { recherche: "", statut: "", type: "", urgence: false, periode: "tout", tri: "recentes", archives: false },
    rel: { filtre: "attente", coches: new Set() },
    crs: { modele: "", recherche: "" },
    cat: { formateur: "", ouverte: null },
    modeleOuvert: null, ficheId: demande
  };
  // Seul le chargé de communication agit (décision du 21/12/2026). Relié : la base le dit (peut_agir, contrôlé aussi
  // par chaque fonction). Démonstration : rôle choisi dans le bandeau (admin : objet ou fonction qui le renvoie).
  const peutAgir = () => {
    const p = src.peutAgir(); if (typeof p === "boolean") return p;
    const a = typeof admin === "function" ? admin() : admin; return !a || a.role === "charge";
  };

  section.replaceChildren();
  const bandeau = el("div", "sy-bandeau");
  const onglets = el("div", "sous-onglets sy-onglets"); onglets.setAttribute("role", "tablist"); onglets.setAttribute("aria-label", "Gestionnaire de demandes Synthesia");
  const msg = el("p", "alerte erreur"); msg.hidden = true; msg.setAttribute("role", "alert");
  const panneau = el("div", "sy-panneau"); panneau.setAttribute("role", "tabpanel");
  section.append(bandeau, onglets, msg, panneau);

  const fiche = el("dialog", "volet sy-fiche"); fiche.setAttribute("aria-label", "Fiche de la demande");
  const dlg = el("dialog", "sy-dialogue");
  document.body.append(fiche, dlg);
  fiche.addEventListener("close", () => { E.ficheId = null; });

  // ── Bandeau d'état ──
  function rendreBandeau() {
    bandeau.replaceChildren();
    if (SYNTHESIA_CONNECTE) {
      const verrou = E.charge && !src.cleOuverte() && demandes().some(t => t.identiteVerrouillee);
      bandeau.hidden = !verrou;
      if (verrou) {
        const t = el("div", "sy-bandeau-texte");
        t.append(el("strong", null, "Noms et adresses chiffrés."),
          el("span", null, " Ouvrez votre fichier de clé pour les lire" + (peutAgir() ? " et prévenir les demandeurs." : ".")));
        bandeau.append(t, bouton("Ouvrir la clé", "secondaire petit", () => { E.sous = "configuration"; rendre(); }));
      }
      return;
    }
    const t = el("div", "sy-bandeau-texte");
    t.append(el("strong", null, "Démonstration."),
      el("span", null, " Les demandes affichées sont fictives et aucun courriel n'est envoyé. Vos essais sont gardés jusqu'à la fermeture de l'onglet du navigateur."));
    const r = bouton("Réinitialiser la démonstration", "secondaire petit", async () => { src.reinitialiser(); location.reload(); });
    bandeau.append(t, r);
  }

  function rendreOnglets() {
    onglets.replaceChildren(...SOUS.map(([k, l]) => {
      const b = el("button", null, l); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(E.sous === k));
      b.addEventListener("click", () => { E.sous = k; rendre(); });
      return b;
    }));
  }

  function erreur(e) { msg.textContent = (e && e.message) || String(e); msg.hidden = false; setTimeout(() => { msg.hidden = true; }, 8000); }

  async function recharger() {
    try { E.d = await src.charger(); E.erreur = ""; }
    catch (e) { E.erreur = e.message; E.d = { demandes: [], courriels: [], modeles: {}, reglages: {}, automatisation: {} }; }
    E.charge = true;
  }

  // Exécute une écriture, recharge, réaffiche (et la fiche si elle est ouverte)
  async function faire(promesse, apres) {
    try { const r = await promesse; await recharger(); rendre(); if (E.ficheId) ouvrirFiche(E.ficheId, true); if (apres) apres(r); return r; }
    catch (e) { erreur(e); return null; }
  }

  const demandes = () => E.d ? E.d.demandes : [];
  const trouver = id => demandes().find(t => t.id === id);

  // ── Tableau de bord ──
  function rendreBord() {
    const L = demandes().filter(t => !t.archive);
    const infos = L.map(t => ({ t, j: etatJalons(t) }));
    const cartes = [
      [L.filter(t => t.statut === "nouvelle").length, "nouvelles demandes", "à mettre en production", { statut: "nouvelle" }],
      [L.filter(t => t.statut === "production").length, "en production", null, { statut: "production" }],
      [L.filter(t => t.statut === "validation").length, "en attente de validation", null, { statut: "validation" }],
      [L.filter(t => t.statut === "modif").length, "modifications à traiter", null, { statut: "modif" }],
      [L.filter(t => t.statut === "maj").length, "mises à jour demandées", null, { statut: "maj" }],
      [demandes().filter(t => t.statut === "validee").length, "vidéos validées", "archives comprises", { statut: "validee" }],
      [infos.filter(i => i.j && i.j.du).length, "jalons dus", "relance ou avertissement à envoyer", "dus"],
      [infos.filter(i => i.j && i.t.statut === "validation" && i.j.joursRestants <= 30).length, "suppressions sous 30 jours", null, "proches"]
    ];
    const grille = el("div", "indic-cartes sy-cartes");
    for (const [n, l, x, cible] of cartes) {
      const c = el("button", "indic-carte sy-carte"); c.type = "button";
      c.append(el("b", null, String(n)), el("span", null, l)); if (x) c.append(el("small", null, x));
      c.addEventListener("click", () => {
        if (typeof cible === "string") { E.sous = "relances"; E.rel.filtre = cible; }
        else { E.sous = "demandes"; Object.assign(E.liste, { statut: cible.statut, archives: false }); }
        rendre();
      });
      grille.append(c);
    }
    const afaire = infos.filter(i => ["nouvelle", "modif", "maj"].includes(i.t.statut) || (i.j && i.j.du))
      .sort((a, b) => (b.t.urgence === "Urgent") - (a.t.urgence === "Urgent") || new Date(a.t.depose) - new Date(b.t.depose));
    const bloc = el("div", "sy-bloc");
    bloc.append(el("h3", null, "À faire"));
    if (!afaire.length) bloc.append(el("p", "aide", "Rien à traiter pour le moment."));
    else bloc.append(tableDemandes(afaire.map(i => i.t), t => {
      const j = etatJalons(t);
      if (j && j.du) return "Jalon dû : " + j.du.nom.toLowerCase();
      return (ACTIONS[t.statut] || {}).titre || "";
    }, "Prochaine étape"));
    panneau.append(grille, bloc);
  }

  // Tableau de demandes réutilisé (bord, liste)
  function tableDemandes(L, colonneFin, titreFin) {
    const wrap = el("div", "indic-table-wrap");
    const t = el("table", "indic-table sy-table");
    const tete = el("tr");
    for (const h of ["Référence", "Type", "Titre", "Demandeur", "Statut", "Déposée", titreFin]) tete.append(el("th", null, h));
    t.append(el("thead")); t.tHead.append(tete);
    const corps = el("tbody");
    for (const d of L) {
      const tr = el("tr", "sy-ligne"); tr.tabIndex = 0;
      const ref = el("td", "sy-ref", d.ref + (d.version > 1 ? " v" + d.version : ""));
      if (d.urgence === "Urgent") ref.append(el("span", "sy-urgent", "Urgent"));
      tr.append(ref, el("td", null, d.type === "syren" ? "Syren" : "Studio"), el("td", "sy-titre", d.titre),
        el("td", null, d.demandeur || "–"), el("td"), el("td", null, fmtJour(d.depose)), el("td", "sy-fin", colonneFin(d) || ""));
      tr.children[4].append(pastilleStatut(d.statut));
      if (d.archive) tr.classList.add("sy-archivee");
      const ouvrir = () => ouvrirFiche(d.id);
      tr.addEventListener("click", ouvrir);
      tr.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } });
      corps.append(tr);
    }
    t.append(corps); wrap.append(t);
    return wrap;
  }

  // ── Liste des demandes ──
  function rendreDemandes() {
    const P = E.liste;
    const barre = el("div", "t-filtres sy-filtres");
    const champ = (libelle, input, large) => { const l = el("label", "t-champ" + (large ? " t-large" : "")); l.append(el("span", null, libelle), input); return l; };
    const rech = el("input"); rech.type = "search"; rech.placeholder = "Référence, titre, demandeur, adresse…"; rech.value = P.recherche;
    rech.addEventListener("input", () => { P.recherche = rech.value; majListe(); });
    const selStatut = el("select"); selStatut.append(new Option("Tous", ""), ...ORDRE.map(k => new Option(STATUTS[k].label, k))); selStatut.value = P.statut;
    selStatut.addEventListener("change", () => { P.statut = selStatut.value; majListe(); });
    const selType = el("select"); selType.append(new Option("Tous", ""), new Option("Studio (avatar)", "classique"), new Option("Syren", "syren")); selType.value = P.type;
    selType.addEventListener("change", () => { P.type = selType.value; majListe(); });
    const selPer = el("select"); selPer.append(new Option("Toute période", "tout"), new Option("30 derniers jours", "30"), new Option("3 derniers mois", "92"), new Option("12 derniers mois", "366")); selPer.value = P.periode;
    selPer.addEventListener("change", () => { P.periode = selPer.value; majListe(); });
    const selTri = el("select"); selTri.append(...TRIS.map(([k, l]) => new Option(l, k))); selTri.value = P.tri;
    selTri.addEventListener("change", () => { P.tri = selTri.value; majListe(); });
    const urg = el("label", "sy-case"); const cu = el("input"); cu.type = "checkbox"; cu.checked = P.urgence; urg.append(cu, el("span", null, "Urgentes seulement"));
    cu.addEventListener("change", () => { P.urgence = cu.checked; majListe(); });
    const arc = el("label", "sy-case"); const ca = el("input"); ca.type = "checkbox"; ca.checked = P.archives; arc.append(ca, el("span", null, "Archives"));
    ca.addEventListener("change", () => { P.archives = ca.checked; majListe(); });
    barre.append(champ("Rechercher", rech, true), champ("Statut", selStatut), champ("Type", selType), champ("Période", selPer), champ("Trier par", selTri), urg, arc);

    const saisie = el("div", "sy-saisie");
    const lien = (texte, href) => { const a = el("a", "bouton secondaire petit", texte); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };
    saisie.append(el("span", "aide", "Saisir une demande à la place d'un formateur :"),
      lien("Demande Studio", PAGES.studio + "?admin"), lien("Demande Syren", PAGES.syren + "?admin"));
    if (!SYNTHESIA_CONNECTE) saisie.append(el("small", "aide", "(pages créées au moment de la bascule)"));

    const resultat = el("p", "sy-resultat");
    const zone = el("div");
    panneau.append(barre, saisie, resultat, zone);

    function majListe() {
      const q = P.recherche.trim().toLowerCase();
      const depuis = P.periode === "tout" ? 0 : Date.now() - Number(P.periode) * 86400000;
      let L = demandes().filter(t => !!t.archive === P.archives)
        .filter(t => !P.statut || t.statut === P.statut).filter(t => !P.type || t.type === P.type)
        .filter(t => !P.urgence || t.urgence === "Urgent").filter(t => new Date(t.depose).getTime() >= depuis)
        .filter(t => !q || [t.ref, t.titre, t.demandeur, t.email, t.publicVise].some(x => String(x || "").toLowerCase().includes(q)));
      const cmp = {
        recentes: (a, b) => new Date(b.depose) - new Date(a.depose), anciennes: (a, b) => new Date(a.depose) - new Date(b.depose),
        reference: (a, b) => a.ref.localeCompare(b.ref, "fr", { numeric: true }), titre: (a, b) => a.titre.localeCompare(b.titre, "fr"),
        demandeur: (a, b) => String(a.demandeur).localeCompare(String(b.demandeur), "fr"), statut: (a, b) => ORDRE.indexOf(a.statut) - ORDRE.indexOf(b.statut),
        echeance: (a, b) => (a.echeance && a.statut === "validation" ? new Date(a.echeance) : Infinity) - (b.echeance && b.statut === "validation" ? new Date(b.echeance) : Infinity)
      }[P.tri];
      L = L.sort(cmp);
      resultat.textContent = pluriel(L.length, "demande") + (P.archives ? " archivée" + (L.length > 1 ? "s" : "") : "");
      zone.replaceChildren(L.length ? tableDemandes(L, t => {
        const j = etatJalons(t);
        if (t.statut === "validation" && j) return (j.du ? "Jalon dû · " : "") + "suppression le " + fmtJour(t.echeance);
        if (t.statut === "validee") return "validée le " + fmtJour(t.derniereValidation);
        return t.livreeLe ? "livrée le " + fmtJour(t.livreeLe) : "";
      }, "Suivi") : el("p", "aide", "Aucune demande ne correspond."));
    }
    majListe();
  }

  // ── Fiche d'une demande ──
  function ouvrirFiche(id, garderPosition) {
    const t = trouver(id);
    if (!t) { if (fiche.open) fiche.close(); return; }
    E.ficheId = id;
    const position = garderPosition && fiche.open ? (fiche.querySelector(".volet-corps") || {}).scrollTop : 0;
    fiche.replaceChildren();
    const tete = el("div", "volet-tete");
    const ref = el("div", "volet-ref", t.ref + (t.version > 1 ? " · version " + t.version : "") + " · " + (t.type === "syren" ? "Syren" : "Studio"));
    const fermer = el("button", "rond", "×"); fermer.type = "button"; fermer.setAttribute("aria-label", "Fermer"); fermer.addEventListener("click", () => fiche.close());
    tete.append(ref, fermer);
    const corps = el("div", "volet-corps");
    fiche.append(tete, corps);

    // En-tête : titre, statut, dates
    const h = el("div", "sy-f-entete");
    h.append(el("h2", null, t.titre));
    const ligne = el("div", "pastilles"); ligne.append(pastilleStatut(t.statut));
    if (t.urgence === "Urgent") ligne.append(el("span", "pastille sy-urgent-p", "Urgent"));
    if (t.archive) ligne.append(el("span", "pastille sy-archive-p", "Archivée"));
    h.append(ligne);
    const dates = el("dl", "sy-dl");
    const dd = (k, v) => { if (v) dates.append(el("dt", null, k), el("dd", null, v)); };
    dd("Déposée", fmtHeure(t.depose)); dd("Vidéo envoyée", t.livreeLe && fmtHeure(t.livreeLe)); dd("Dernière validation", t.derniereValidation && fmtHeure(t.derniereValidation));
    dd("Suppression prévue", t.statut === "validation" && t.echeance && fmtLong(t.echeance)); dd("Durée souhaitée", t.duree); dd("Public visé", t.publicVise);
    if (t.type === "syren") dd("Modifications restantes", String(t.modifsRestantes));
    h.append(dates);
    corps.append(h);

    // Demandeur (correction possible)
    corps.append(blocDemandeur(t));

    // Action principale
    corps.append(blocAction(t));

    // Jalons
    const j = etatJalons(t);
    if (j) corps.append(blocJalons(t, j));

    // Vidéo et versions
    corps.append(blocVersions(t));

    // Contenu de la demande
    corps.append(blocContenu(t));

    // Pièces jointes
    corps.append(blocPieces(t));

    // Envoi manuel d'un courriel
    if (peutAgir() && t.statut !== "supprimee") corps.append(blocEnvoiManuel(t));

    // Note et historique
    corps.append(blocHistorique(t));

    // Phase manuelle, archive, suppression
    if (peutAgir()) corps.append(blocGestion(t));

    if (!fiche.open) fiche.showModal();
    if (position) corps.scrollTop = position;
  }

  const bloc = (titre, cls) => { const b = el("section", "sy-f-bloc" + (cls ? " " + cls : "")); if (titre) b.append(el("h3", null, titre)); return b; };

  function blocDemandeur(t) {
    const b = bloc("Demandeur");
    if (t.anonymise || t.statut === "supprimee") { b.append(el("p", "aide", "Données personnelles supprimées (trace anonyme).")); return b; }
    const p = el("p", null, (t.demandeur || "Nom illisible") + " · " + (t.email || "adresse illisible"));
    b.append(p);
    if (t.identiteVerrouillee) { p.textContent = "Nom et adresse chiffrés"; b.append(el("small", "aide", "Ouvrez votre fichier de clé (Configuration) pour les lire.")); return b; }
    if (!SYNTHESIA_CONNECTE) b.append(el("small", "aide", "Démonstration : en vrai, le nom et l'adresse sont déchiffrés avec votre fichier de clé (Configuration)."));
    if (peutAgir()) {
      const f = el("div", "sy-ligne-form");
      const i = el("input"); i.type = "email"; i.value = t.email || ""; i.setAttribute("aria-label", "Adresse du demandeur");
      f.append(i, bouton("Corriger l'adresse", "secondaire petit", () => {
        const v = i.value.trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { erreur(new Error("Adresse invalide : la correction n'a pas été enregistrée.")); return; }
        if (v !== t.email) faire(src.corrigerIdentite(t.id, { email: v }));
      }));
      b.append(f);
    }
    return b;
  }

  function blocAction(t) {
    const a = ACTIONS[t.statut] || ACTIONS.nouvelle;
    const b = bloc(a.titre, "sy-action");
    b.append(el("p", "aide", a.texte));
    if (!peutAgir()) { b.append(el("p", "aide", "Consultation seule : actions réservées au chargé de communication.")); return b; }
    if (!a.action && t.statut !== "validation") return b;
    const silence = el("label", "sy-case"); const cs = el("input"); cs.type = "checkbox";
    silence.append(cs, el("span", null, "Ne pas prévenir le demandeur (reprise d'un dossier déjà engagé)"));
    let lien = null;
    if (a.besoinLien || t.statut === "validation") {
      lien = el("input"); lien.type = "url"; lien.placeholder = "https://share.synthesia.io/…"; lien.value = t.lien || ""; lien.setAttribute("aria-label", "Lien de partage Synthesia");
      b.append(lien);
    }
    const ligne = el("div", "sy-boutons");
    if (a.action) ligne.append(bouton(a.label, "", () => {
      if (a.besoinLien && !lien.value.trim()) { erreur(new Error("Collez d'abord le lien de partage Synthesia.")); return; }
      faire(src.action(t.id, a.action, { lien: lien ? lien.value.trim() : "", silencieux: cs.checked }));
    }));
    if (t.statut === "validation") ligne.append(bouton("Remplacer le lien", "secondaire", () => {
      if (!lien.value.trim() || lien.value.trim() === t.lien) { erreur(new Error("Collez le nouveau lien avant de le remplacer.")); return; }
      faire(src.remplacerLien(t.id, lien.value.trim(), { silencieux: cs.checked }));
    }, "Le demandeur reçoit le courriel « Lien de la vidéo remplacé »"));
    b.append(ligne, silence);
    if (a.courriel) b.append(el("small", "aide", "Courriel envoyé : « " + LIBELLES_COURRIELS[a.courriel] + " »."));
    return b;
  }

  function blocJalons(t, j) {
    const b = bloc("Relances et suppression");
    const auto = (E.d.automatisation || {}).actif;
    b.append(el("p", "aide", t.statut === "validation"
      ? (auto ? "Envois automatiques actifs : chaque jalon part seul à sa date. « Envoyer maintenant » l'envoie plus tôt sans changer l'échéance."
              : "Envois automatiques désactivés (Configuration) : les jalons sont calculés mais ne partent pas seuls.")
      : "Demande supprimée après 3 mois sans réponse."));
    const liste = el("ol", "sy-jalons");
    for (const e of j.etapes) {
      const li = el("li", e.faite ? "fait" : e.du ? "du" : e.sansObjet ? "sans-objet" : "prevu");
      const etat = e.faite ? (e.cle === "livraison" ? "Le " : "Fait le ") + fmtJour(e.faite)
        : e.sansObjet ? "Sans objet : les avertissements de suppression prennent le relais"
        : e.du ? "Dû depuis le " + fmtJour(e.prevue) : "Prévu le " + fmtJour(e.prevue);
      li.append(el("b", null, e.nom), el("span", null, etat));
      if (peutAgir() && t.statut === "validation" && e.modele && !e.faite && t.email)
        li.append(bouton(e.du ? "Envoyer" : "Envoyer maintenant", "secondaire petit", () => faire(src.jalonFait(t.id, e.cle))));
      liste.append(li);
    }
    b.append(liste);
    const dr = derniereRelance(t);
    b.append(el("small", "aide", dr ? "Dernière relance : le " + fmtJour(dr) : "Aucune relance envoyée pour le moment."));
    if (peutAgir() && t.statut === "validation") {
      const f = el("div", "sy-ligne-form");
      const d = el("input"); d.type = "date"; d.setAttribute("aria-label", "Nouvelle échéance");
      f.append(bouton("Prolonger d'un mois", "secondaire petit", () => {
        const x = new Date(Math.max(new Date(t.echeance).getTime(), Date.now())); x.setMonth(x.getMonth() + 1);
        faire(src.prolonger(t.id, x.toISOString()));
      }), d, bouton("Reporter à cette date", "secondaire petit", () => {
        if (!d.value) { erreur(new Error("Choisissez d'abord une date.")); return; }
        faire(src.prolonger(t.id, new Date(d.value + "T12:00:00").toISOString()));
      }));
      b.append(f);
    }
    return b;
  }

  function blocVersions(t) {
    const b = bloc("Vidéo et validation");
    if (t.lien) { const a = el("a", null, t.lien); a.href = t.lien; a.target = "_blank"; a.rel = "noopener"; const p = el("p"); p.append("Lien actuel : ", a); b.append(p); }
    const ul = el("ul", "sy-versions");
    for (const v of t.versions || []) {
      const li = el("li", null, "Version " + v.numero + " · " + ({ en_cours: "en cours", validee: "validée", remplacee: "remplacée" }[v.statut] || v.statut)
        + (v.validee ? " le " + fmtJour(v.validee) : "") + (v.nom ? " · signée par " + v.nom + (v.fonction ? ", " + v.fonction : "") : ""));
      ul.append(li);
    }
    b.append(ul);
    if (t.token && t.statut !== "supprimee") {
      const liens = el("div", "sy-boutons");
      const ouvrir = (texte, k) => { const a = el("a", "bouton secondaire petit", texte); a.href = PAGES.suivi + "?" + k + "=" + t.token; a.target = "_blank"; a.rel = "noopener"; return a; };
      liens.append(ouvrir("Page de suivi", "suivi"));
      if (t.statut === "validation") liens.append(ouvrir("Page de validation", "valider"), ouvrir("Page de modification", "modifier"));
      if (t.validation) liens.append(bouton("Attestation", "secondaire petit", () => montrerAttestation(t)));
      b.append(liens);
      b.append(el("small", "aide", "Pages du demandeur, ouvertes avec son lien personnel" + (SYNTHESIA_CONNECTE ? "." : " (créées au moment de la bascule).")));
    }
    return b;
  }

  function blocContenu(t) {
    const b = bloc("Contenu de la demande");
    const dl = el("dl", "sy-dl");
    const dd = (k, v) => { if (v && String(v).trim()) dl.append(el("dt", null, k), el("dd", "sy-pre", String(v))); };
    if (t.type === "syren") {
      dd("Sujet", t.sujet); dd("Objectif et contenu", t.objectif); dd("Voix off", t.voixOff);
      dd("Ton", [t.ton, t.tonAutre].filter(Boolean).join(" · ")); dd("Langue", [t.langue, t.langueAutre].filter(Boolean).join(" · ")); dd("Informations", t.info);
    } else {
      dd("Avatars", (t.avatars || []).filter(Boolean).join(", ") || (t.nbAvatars ? t.nbAvatars + " avatar(s)" : ""));
      dd("Script", t.script); dd("Précisions", t.precisions);
    }
    dd("Documents annoncés", (t.documents || []).join(", "));
    b.append(dl);
    if ((t.storyboard || []).length) {
      const w = el("div", "indic-table-wrap"); const tb = el("table", "indic-table");
      const tr = el("tr"); ["Plan", "Schéma ou visuel", "Présence"].forEach(x => tr.append(el("th", null, x))); tb.append(el("thead")); tb.tHead.append(tr);
      const tbody = el("tbody");
      for (const p of t.storyboard) { const r = el("tr"); r.append(el("td", null, p.plan), el("td", null, p.schema), el("td", null, p.presence)); tbody.append(r); }
      tb.append(tbody); w.append(tb); b.append(el("h4", null, "Storyboard"), w);
    }
    if (!dl.children.length && !(t.storyboard || []).length) b.append(el("p", "aide", "Aucun contenu (demande anonymisée ou reprise sans détail)."));
    return b;
  }

  function blocPieces(t) {
    const b = bloc("Pièces jointes");
    const actives = (t.pieces || []).filter(p => !p.supprime);
    if (!(t.pieces || []).length) { b.append(el("p", "aide", "Aucune pièce jointe.")); return b; }
    const ul = el("ul", "sy-pieces");
    for (const p of t.pieces) {
      const li = el("li");
      if (p.url) { const a = el("a", null, p.nom); a.href = p.url; a.target = "_blank"; a.rel = "noopener"; li.append(a); } else li.append(el("span", null, p.nom));
      li.append(el("small", null, " " + [poids(p.octets), p.version > 1 ? "v" + p.version : "", p.supprime ? "supprimée" : ""].filter(Boolean).join(" · ")));
      ul.append(li);
    }
    b.append(ul, el("small", "aide", "Supprimées automatiquement 30 jours après la validation de la vidéo."));
    if (peutAgir() && actives.length) b.append(bouton("Supprimer les pièces maintenant", "secondaire petit", () => {
      if (confirm("Supprimer définitivement " + pluriel(actives.length, "pièce jointe", "pièces jointes") + " de " + t.ref + " ?")) faire(src.purgerPieces(t.id));
    }));
    return b;
  }

  function blocEnvoiManuel(t) {
    const b = bloc("Envoyer un courriel");
    b.append(el("p", "aide", "N'importe quel modèle, sans changer le statut. Le texte est complété avec les informations de la demande."));
    const sel = el("select"); sel.setAttribute("aria-label", "Modèle");
    sel.append(new Option("Choisir un modèle…", ""), ...MODELES.map(m => new Option(m.nom + " (" + m.dest.toLowerCase() + ")", m.id)));
    const dest = el("input"); dest.type = "email"; dest.placeholder = "Destinataire (par défaut : le demandeur)"; dest.setAttribute("aria-label", "Destinataire");
    const apercu = el("pre", "sy-apercu"); apercu.hidden = true;
    sel.addEventListener("change", () => {
      if (!sel.value) { apercu.hidden = true; return; }
      const m = modele(sel.value, E.d.modeles); const v = variables(t, E.d.reglages);
      apercu.textContent = "Objet : " + remplir(m.objet, v) + "\n\n" + remplir(m.corps, v); apercu.hidden = false;
    });
    b.append(sel, dest, apercu, bouton("Envoyer", "secondaire petit", () => {
      if (!sel.value) { erreur(new Error("Choisissez un modèle.")); return; }
      const m = modele(sel.value, E.d.modeles); const v = variables(t, E.d.reglages);
      faire(src.envoyerCourriel(t.id, sel.value, dest.value.trim() || t.email, { objet: remplir(m.objet, v), corps: remplir(m.corps, v) }));
    }));
    return b;
  }

  function blocHistorique(t) {
    const b = bloc("Historique");
    if (peutAgir()) {
      const f = el("div", "sy-note");
      const ta = el("textarea"); ta.rows = 2; ta.placeholder = "Ajouter une note (visible du demandeur sur sa page de suivi)"; ta.setAttribute("aria-label", "Note");
      f.append(ta, bouton("Ajouter la note", "secondaire petit", () => { if (ta.value.trim()) faire(src.action(t.id, "note", { texte: ta.value.trim() })); }));
      b.append(f);
    }
    const ol = el("ol", "sy-histo");
    for (const x of (t.historique || []).slice().sort((a, b2) => new Date(b2.quand) - new Date(a.quand))) {
      const li = el("li", "sy-h-" + x.acteur);
      li.append(el("b", null, (ACTEURS[x.acteur] || x.acteur) + " · " + fmtHeure(x.quand) + (x.version > 1 ? " · v" + x.version : "")), el("span", "sy-pre", x.texte || x.evenement));
      ol.append(li);
    }
    b.append(ol);
    return b;
  }

  function blocGestion(t) {
    const b = bloc("Gestion", "sy-gestion");
    const f = el("div", "sy-ligne-form");
    const sel = el("select"); sel.setAttribute("aria-label", "Phase");
    sel.append(...ORDRE.filter(k => k !== "supprimee").map(k => new Option(STATUTS[k].label, k))); sel.value = t.statut;
    f.append(el("span", "aide", "Changer de phase à la main :"), sel, bouton("Appliquer", "secondaire petit", () => {
      if (sel.value !== t.statut) faire(src.changerPhase(t.id, sel.value));
    }, "Sans courriel : correction d'une erreur, reprise d'un dossier ancien"));
    const g = el("div", "sy-boutons");
    g.append(bouton(t.archive ? "Sortir des archives" : "Archiver", "secondaire petit", () => faire(src.archiver(t.id, !t.archive))),
      bouton("Supprimer la demande", "secondaire petit sy-danger", () => {
        if (confirm("Supprimer définitivement " + t.ref + " « " + t.titre + " », ses pièces jointes et son journal de courriels ? Cette action est sans retour."))
          faire(src.supprimer(t.id), () => fiche.close());
      }));
    b.append(f, g);
    return b;
  }

  // ── Attestation (même modèle que le Gestionnaire v2) ──
  function montrerAttestation(t) {
    const v = (t.versions || []).filter(x => x.statut === "validee" || x.statut === "remplacee").pop() || {};
    const val = t.validation || {};
    const s = { ref: t.ref, type: t.type, lien: t.lien, contenu: { titre: t.titre, publicVise: t.publicVise, duree: t.duree } };
    const donnees = attestationDonnees(s, {
      numero: val.version || v.numero || 1, nom: val.nom || v.nom, fonction: val.fonction || v.fonction, lien: v.lien || t.lien,
      declarations: val.engagements && val.engagements.length ? val.engagements : declarations(E.d.modeles), signe_le: val.signeLe || v.validee
    }, Object.assign({}, E.d.reglages, { contactRgpd: E.d.reglages.contactDpo }), new URL("../assets/img/synthesia-logo-attestation.jpg", location.href).href);
    const html = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Attestation ' + echapper(t.ref) + '</title></head><body style="margin:0">' + attestationHtml(donnees) + "</body></html>";
    dlg.replaceChildren();
    const tete = el("div", "sy-dlg-tete");
    tete.append(el("h2", null, "Attestation · " + t.ref));
    const f = cadre(html, "Attestation " + t.ref, 900, true);
    const pdf = pdfConserve(t);
    if (pdf) tete.append(bouton("Télécharger le PDF conservé", "petit", () => telechargerPdf(pdf.chemin, t.ref + "-v" + pdf.version + ".pdf")));
    tete.append(bouton(pdf ? "Imprimer cet aperçu" : "Imprimer ou enregistrer en PDF", pdf ? "secondaire petit" : "petit", () => { try { f.contentWindow.print(); } catch (e) { erreur(e); } }),
      bouton("Fermer", "secondaire petit", () => dlg.close()));
    dlg.append(tete, f);
    dlg.showModal();
  }

  // PDF de l'attestation enregistré à la signature (conservé 5 ans), pour la version validée affichée
  function pdfConserve(t) {
    const L = t.attestations || []; if (!L.length) return null;
    const n = t.validation && t.validation.version;
    return L.find(a => a.version === n) || L[L.length - 1];
  }
  async function telechargerPdf(chemin, nom) {
    try { const url = await src.lienAttestation(chemin, nom); const a = el("a"); a.href = url; a.rel = "noopener"; document.body.append(a); a.click(); a.remove(); }
    catch (e) { erreur(e); }
  }

  // ── Relances et jalons ──
  function rendreRelances() {
    const actives = demandes().filter(t => !t.archive && t.statut !== "supprimee");
    const infos = actives.map(t => ({ t, j: etatJalons(t), dr: derniereRelance(t) }));
    const FILTRES = [
      ["dus", "Jalon dû", i => !!(i.j && i.j.du)],
      ["attente", "En attente de validation", i => i.t.statut === "validation"],
      ["proches", "Suppression sous 30 jours", i => !!(i.j && i.t.statut === "validation" && i.j.joursRestants <= 30)],
      ["jamais", "Jamais relancées", i => i.t.statut === "validation" && !i.dr],
      ["encours", "Autres demandes en cours", i => i.t.statut !== "validation" && i.t.statut !== "validee"],
      ["toutes", "Toutes", () => true]
    ];
    const auto = (E.d.automatisation || {}).actif;
    panneau.append(el("p", "aide", auto
      ? "Envois automatiques actifs : la relance à 15 jours, les avertissements à un mois et à une semaine, puis la suppression à 3 mois partent seuls chaque matin."
      : "Envois automatiques désactivés : les jalons sont calculés mais ne partent pas seuls (Configuration)."));
    const puces = el("div", "pastilles sy-puces");
    for (const [k, l, f] of FILTRES) {
      const b = el("button", "sy-puce" + (E.rel.filtre === k ? " actif" : ""), l + " · " + infos.filter(f).length); b.type = "button";
      b.addEventListener("click", () => { E.rel.filtre = k; E.rel.coches.clear(); rendre(); });
      puces.append(b);
    }
    const filtre = (FILTRES.find(x => x[0] === E.rel.filtre) || FILTRES[1])[2];
    const L = infos.filter(filtre).sort((a, b) => (a.j ? a.j.echeance : Infinity) - (b.j ? b.j.echeance : Infinity));
    panneau.append(puces);

    const lot = el("div", "sy-lot");
    const nbC = el("span", "aide");
    const majLot = () => { nbC.textContent = pluriel(E.rel.coches.size, "demande cochée", "demandes cochées"); };
    if (peutAgir()) {
      lot.append(nbC,
        bouton("Envoyer le jalon dû", "secondaire petit", async () => {
          const cibles = L.filter(i => E.rel.coches.has(i.t.id) && i.j && i.j.du && i.j.du.modele && i.t.email);
          if (!cibles.length) { erreur(new Error("Aucune demande cochée n'a de jalon dû à envoyer.")); return; }
          for (const i of cibles) await src.jalonFait(i.t.id, i.j.du.cle).catch(erreur);
          E.rel.coches.clear(); await recharger(); rendre();
        }),
        bouton("Relancer", "secondaire petit", async () => {
          const cibles = L.filter(i => E.rel.coches.has(i.t.id) && i.t.statut === "validation");
          if (!cibles.length) { erreur(new Error("Cochez des vidéos en attente de validation.")); return; }
          for (const i of cibles) await src.action(i.t.id, "relance").catch(erreur);
          E.rel.coches.clear(); await recharger(); rendre();
        }));
      majLot();
      panneau.append(lot);
    }
    if (!L.length) { panneau.append(el("p", "aide", "Aucune demande dans cette sélection.")); return; }
    const w = el("div", "indic-table-wrap"); const tb = el("table", "indic-table sy-table");
    const tr = el("tr");
    if (peutAgir()) tr.append(el("th"));
    ["Référence", "Titre", "Demandeur", "Statut", "Vidéo", "Relance", "J-30", "J-7", "Suppression", "Dernière relance"].forEach(x => tr.append(el("th", null, x)));
    tb.append(el("thead")); tb.tHead.append(tr);
    const corps = el("tbody");
    for (const i of L) {
      const r = el("tr", "sy-ligne");
      if (peutAgir()) {
        const td = el("td"); const c = el("input"); c.type = "checkbox"; c.checked = E.rel.coches.has(i.t.id); c.setAttribute("aria-label", "Cocher " + i.t.ref);
        c.addEventListener("click", e => e.stopPropagation());
        c.addEventListener("change", () => { if (c.checked) E.rel.coches.add(i.t.id); else E.rel.coches.delete(i.t.id); majLot(); });
        td.append(c); r.append(td);
      }
      r.append(el("td", "sy-ref", i.t.ref), el("td", "sy-titre", i.t.titre), el("td", null, i.t.demandeur || "–"), el("td"));
      r.children[peutAgir() ? 4 : 3].append(pastilleStatut(i.t.statut));
      if (i.j) for (const e of i.j.etapes) {
        const td = el("td", "sy-etape " + (e.faite ? "fait" : e.du ? "du" : e.sansObjet ? "sans-objet" : "prevu"));
        td.append(el("span", "sy-point"), el("span", null, e.faite ? fmtJour(e.faite) : e.sansObjet ? "sans objet" : fmtJour(e.prevue)));
        td.title = e.nom + " : " + (e.faite ? "fait" : e.du ? "dû" : e.sansObjet ? "sans objet" : "prévu");
        r.append(td);
      } else for (let k = 0; k < 5; k++) r.append(el("td", "sy-etape", "–"));
      r.append(el("td", null, i.dr ? fmtJour(i.dr) : "jamais"));
      r.addEventListener("click", () => ouvrirFiche(i.t.id));
      corps.append(r);
    }
    tb.append(corps); w.append(tb); panneau.append(w);
  }

  // ── Courriels envoyés ──
  function rendreCourriels() {
    const C = E.crs;
    const barre = el("div", "t-filtres");
    const sel = el("select"); sel.append(new Option("Tous les courriels", ""), ...Object.entries(LIBELLES_COURRIELS).map(([k, l]) => new Option(l, k))); sel.value = C.modele;
    const rech = el("input"); rech.type = "search"; rech.placeholder = "Référence"; rech.value = C.recherche;
    const champ = (l, i) => { const x = el("label", "t-champ"); x.append(el("span", null, l), i); return x; };
    barre.append(champ("Modèle", sel), champ("Rechercher", rech));
    const zone = el("div");
    panneau.append(el("p", "aide", "Journal des envois, sans le contenu des messages (comme dans le Gestionnaire)."), barre, zone);
    const maj = () => {
      const L = E.d.courriels.filter(c => !C.modele || c.modele === C.modele).filter(c => !C.recherche || String(c.ref).toLowerCase().includes(C.recherche.toLowerCase()));
      if (!L.length) { zone.replaceChildren(el("p", "aide", "Aucun courriel.")); return; }
      const w = el("div", "indic-table-wrap"); const tb = el("table", "indic-table sy-table");
      const tr = el("tr"); ["Date", "Référence", "Courriel", "Résultat"].forEach(x => tr.append(el("th", null, x))); tb.append(el("thead")); tb.tHead.append(tr);
      const corps = el("tbody");
      for (const c of L.slice(0, 500)) {
        const r = el("tr", c.demandeId ? "sy-ligne" : "");
        r.append(el("td", null, fmtHeure(c.envoyeLe)), el("td", "sy-ref", c.ref || "–"), el("td", null, LIBELLES_COURRIELS[c.modele] || c.modele), el("td", null, c.resultat));
        if (c.demandeId && trouver(c.demandeId)) r.addEventListener("click", () => ouvrirFiche(c.demandeId));
        corps.append(r);
      }
      tb.append(corps); w.append(tb); zone.replaceChildren(w);
    };
    sel.addEventListener("change", () => { C.modele = sel.value; maj(); });
    rech.addEventListener("input", () => { C.recherche = rech.value; maj(); });
    maj();
  }

  // ── Avancement (ce que voit le public, intégré dans Moodle) ──
  async function rendreAvancement() {
    panneau.append(el("p", "aide", "Tableau d'avancement public, tel qu'il s'affiche dans Moodle : référence, titre, public, durée et statut, sans aucun nom. Les demandes archivées n'y figurent pas."));
    const lien = el("p", "aide"); const a = el("a", null, PAGES.avancement); a.href = PAGES.avancement; a.target = "_blank"; a.rel = "noopener";
    lien.append("Page publique : ", a, SYNTHESIA_CONNECTE ? "" : " (créée au moment de la bascule)"); panneau.append(lien);
    const zone = el("div"); panneau.append(zone);
    try {
      const L = await src.tableauPublic();
      const w = el("div", "indic-table-wrap"); const tb = el("table", "indic-table sy-table");
      const tr = el("tr"); ["Référence", "Type", "Titre", "Public visé", "Durée", "Statut", "Déposée"].forEach(x => tr.append(el("th", null, x))); tb.append(el("thead")); tb.tHead.append(tr);
      const corps = el("tbody");
      for (const d of L) {
        const r = el("tr"); r.append(el("td", "sy-ref", d.ref), el("td", null, d.type === "syren" ? "Syren" : "Studio"), el("td", "sy-titre", d.titre), el("td", null, d.publicVise || "–"), el("td", null, d.duree || "–"), el("td"), el("td", null, fmtJour(d.depose)));
        r.children[5].append(pastilleStatut(d.statut === "maj" ? "validee" : d.statut)); corps.append(r);
      }
      tb.append(corps); w.append(tb); zone.replaceChildren(w);
    } catch (e) { zone.replaceChildren(el("p", "alerte erreur", e.message)); }
  }

  // ── Catalogue e-GRETA-CFA ──
  function rendreCatalogue() {
    const valides = demandes().filter(t => t.validation && !t.archive).map(t => ({ ...t, lien: t.lien }));
    const noms = [...new Set(valides.map(t => t.demandeur).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
    const filtre = noms.includes(E.cat.formateur) ? E.cat.formateur : "";
    const liste = valides.filter(t => !filtre || t.demandeur === filtre);
    const avecLien = liste.filter(t => t.lien);
    const barre = el("div", "t-filtres");
    const sel = el("select"); sel.append(new Option("Tous les formateurs (" + valides.length + ")", ""), ...noms.map(n => new Option(n + " (" + valides.filter(t => t.demandeur === n).length + ")", n))); sel.value = filtre;
    sel.addEventListener("change", () => { E.cat.formateur = sel.value; E.cat.ouverte = null; rendre(); });
    const l = el("label", "t-champ"); l.append(el("span", null, "Formateur"), sel);
    const etat = el("span", "aide");
    barre.append(l, bouton("Copier le code des " + pluriel(avecLien.length, "carte"), "secondaire", async () => {
      if (!avecLien.length) { etat.textContent = "Aucune vidéo avec lien de partage dans cette sélection."; return; }
      const titre = filtre ? "Vidéos de " + nomPropre(filtre) : "Vidéos GRETA";
      const ok = await copier(codeEnteteCatalogue(titre) + "\n\n" + avecLien.map(t => codeCarte(carteDefaut(t), t.lien)).join("\n\n"));
      etat.textContent = ok ? "Code copié : collez-le dans e-GRETA-CFA." : "Copie refusée par le navigateur.";
    }), etat);
    panneau.append(el("p", "aide", "Vidéos validées et diffusables. Chaque carte produit un code HTML autonome à coller dans une page ou une étiquette Moodle."), barre);
    if (!liste.length) { panneau.append(el("p", "aide", "Aucune vidéo validée pour le moment.")); return; }
    const grille = el("div", "sy-catalogue");
    for (const t of liste) {
      const c = el("article", "sy-video");
      const prete = !!(t.catalogue && t.catalogue.description);
      const tete = el("div", "sy-video-tete");
      tete.append(el("span", "sy-ref", t.ref), el("span", "pastille " + (prete ? "sy-prete" : "sy-a-completer"), prete ? "Carte prête" : "Carte à compléter"));
      c.append(tete, el("h4", null, t.titre), el("p", "aide", [t.demandeur, t.publicVise, t.duree].filter(Boolean).join(" · ")),
        el("p", "aide", "Validée le " + fmtLong(t.validation.signeLe) + " par " + (t.validation.nom || "–")));
      const ouverte = E.cat.ouverte === t.id;
      const lb = el("div", "sy-boutons");
      lb.append(bouton(ouverte ? "Fermer la carte" : "Carte e-GRETA", "secondaire petit", () => { E.cat.ouverte = ouverte ? null : t.id; rendre(); }),
        bouton("Attestation", "secondaire petit", () => montrerAttestation(t)), bouton("Fiche", "secondaire petit", () => ouvrirFiche(t.id)));
      c.append(lb);
      if (ouverte) c.append(editeurCarte(t));
      grille.append(c);
    }
    panneau.append(grille);
  }

  function editeurCarte(t) {
    const cf = carteDefaut(t);
    const b = el("div", "sy-carte-edit");
    const zoneCode = el("textarea", "sy-code"); zoneCode.readOnly = true; zoneCode.rows = 8; zoneCode.setAttribute("aria-label", "Code HTML de la carte");
    const apercu = el("div", "sy-carte-apercu");
    const etat = el("small", "aide");
    const maj = () => { zoneCode.value = codeCarte(cf, t.lien || ""); apercu.replaceChildren(cadre('<!DOCTYPE html><html><body style="margin:12px">' + zoneCode.value + "</body></html>", "Aperçu de la carte", 400)); };
    const champs = [["titre", "Titre"], ["description", "Description (2 ou 3 phrases)"], ["theme", "Thème"], ["duree", "Durée"], ["auteur", "Auteur"], ["vignette", "Vignette (adresse de l'image)"]];
    for (const [k, l] of champs) {
      const lab = el("label", "t-champ"); const i = k === "description" ? el("textarea") : el("input");
      if (k === "description") i.rows = 3; i.value = cf[k] || "";
      i.addEventListener("input", () => { cf[k] = i.value; etat.textContent = ""; maj(); });
      lab.append(el("span", null, l), i); b.append(lab);
    }
    if (!t.lien) b.append(el("p", "alerte", "Cette vidéo n'a pas de lien de partage : la carte ne mènera nulle part."));
    const bt = el("div", "sy-boutons");
    bt.append(bouton("Copier le code", "petit", async () => { etat.textContent = (await copier(zoneCode.value)) ? "Code copié : collez-le dans e-GRETA-CFA." : "Copie refusée : copiez le code à la main."; }));
    if (peutAgir()) bt.append(bouton("Enregistrer la carte", "secondaire petit", () => faire(src.enregistrerCarte(t.id, cf), () => { etat.textContent = "Carte enregistrée."; })));
    b.append(bt, etat, apercu, zoneCode);
    maj();
    return b;
  }

  // ── Attestations ──
  function rendreAttestations() {
    const L = demandes().filter(t => !!t.validation).sort((a, b) => new Date(b.validation.signeLe) - new Date(a.validation.signeLe));
    panneau.append(el("p", "aide", "Attestations de validation signées par les demandeurs. Un PDF est enregistré sur la plateforme à chaque signature et conservé 5 ans, même si la demande est supprimée ensuite."));
    const orphelines = E.d.attestationsOrphelines || [];
    if (!L.length && !orphelines.length) { panneau.append(el("p", "aide", "Aucune attestation.")); return; }
    if (L.length) {
      const w = el("div", "indic-table-wrap"); const tb = el("table", "indic-table sy-table");
      const tr = el("tr"); ["Référence", "Titre", "Signée par", "Le", "PDF conservé", ""].forEach(x => tr.append(el("th", null, x))); tb.append(el("thead")); tb.tHead.append(tr);
      const corps = el("tbody");
      for (const t of L) {
        const r = el("tr", "sy-ligne"); const pdf = pdfConserve(t);
        r.append(el("td", "sy-ref", t.ref), el("td", "sy-titre", t.titre + (t.archive ? " (archivée)" : "")), el("td", null, t.validation.nom || "–"), el("td", null, fmtHeure(t.validation.signeLe)), el("td"), el("td"));
        if (pdf) r.children[4].append(bouton("PDF", "secondaire petit", e => { e.stopPropagation(); telechargerPdf(pdf.chemin, t.ref + "-v" + pdf.version + ".pdf"); }, "Jusqu'au " + fmtJour(pdf.conserverJusqua)));
        else r.children[4].textContent = SYNTHESIA_CONNECTE ? "en cours de création" : "–";
        r.children[5].append(bouton("Aperçu", "secondaire petit", e => { e.stopPropagation(); montrerAttestation(t); }));
        r.addEventListener("click", () => montrerAttestation(t));
        corps.append(r);
      }
      tb.append(corps); w.append(tb); panneau.append(w);
    }
    if (orphelines.length) {
      panneau.append(el("h3", null, "Attestations de demandes supprimées"), el("p", "aide", "La demande n'existe plus, mais son attestation reste conservée jusqu'à la date indiquée."));
      const ul = el("ul", "sy-pieces");
      for (const a of orphelines) {
        const li = el("li");
        li.append(bouton(a.ref + " v" + a.version, "secondaire petit", () => telechargerPdf(a.chemin, a.ref + "-v" + a.version + ".pdf")),
          el("small", null, " signée le " + fmtJour(a.signeLe) + " · conservée jusqu'au " + fmtJour(a.conserverJusqua)));
        ul.append(li);
      }
      panneau.append(ul);
    }
  }

  // ── Modèles de courriels ──
  function rendreModeles() {
    const perso = JSON.parse(JSON.stringify(E.d.modeles || {}));
    panneau.append(el("p", "aide", "Textes des courriels. Les mots entre accolades sont remplacés à l'envoi par les informations de la demande. Un texte modifié ici remplace le texte d'origine pour tous les envois."));
    const vars = el("p", "sy-variables"); vars.append(el("b", null, "Variables : "));
    VARIABLES.forEach(v => vars.append(el("code", null, "{{" + v + "}}"), " "));
    panneau.append(vars);
    const exemple = demandes().find(t => t.statut === "validation") || demandes()[0];
    for (const m of MODELES) {
      const d = el("details", "sy-modele"); d.open = E.modeleOuvert === m.id;
      d.addEventListener("toggle", () => { if (d.open) E.modeleOuvert = m.id; });
      const s = el("summary"); const change = !!perso[m.id];
      s.append(el("b", null, m.nom), el("span", "aide", " · " + m.dest + (change ? " · texte modifié" : "")));
      d.append(s, el("p", "aide", m.quand));
      const eff = modele(m.id, perso);
      const lo = el("label", "t-champ"); const io = el("input"); io.value = eff.objet; lo.append(el("span", null, "Objet"), io);
      const lc = el("label", "t-champ"); const ic = el("textarea"); ic.rows = 12; ic.value = eff.corps; lc.append(el("span", null, "Texte"), ic);
      const apercu = el("pre", "sy-apercu");
      const majApercu = () => { if (!exemple) return; const v = variables(exemple, E.d.reglages); apercu.textContent = "Aperçu avec " + exemple.ref + "\n\nObjet : " + remplir(io.value, v) + "\n\n" + remplir(ic.value, v); };
      io.addEventListener("input", majApercu); ic.addEventListener("input", majApercu); majApercu();
      d.append(lo, lc);
      if (peutAgir()) {
        const bt = el("div", "sy-boutons"); const etat = el("small", "aide");
        bt.append(bouton("Enregistrer", "petit", () => {
          perso[m.id] = { objet: io.value, corps: ic.value };
          faire(src.enregistrerModeles(perso), () => { E.modeleOuvert = m.id; });
        }), bouton("Rétablir le texte d'origine", "secondaire petit", () => {
          delete perso[m.id]; faire(src.enregistrerModeles(perso), () => { E.modeleOuvert = m.id; });
        }), etat);
        d.append(bt);
      }
      d.append(apercu);
      panneau.append(d);
    }
  }

  // ── Configuration ──
  function rendreConfiguration() {
    const R = Object.assign({}, E.d.reglages || {});
    const grille = el("div", "sy-config");

    const connexion = bloc("Connexion à la base");
    connexion.append(el("p", null, SYNTHESIA_CONNECTE ? "Relié à la base de la plateforme (schéma synthesia)." : "Non relié : données de démonstration."),
      el("p", "aide", SYNTHESIA_CONNECTE
        ? "Courriels envoyés par Brevo depuis la plateforme. " + (peutAgir() ? "Vous pouvez agir sur les demandes (chargé de communication)." : "Votre accès permet de consulter : seul le chargé de communication agit sur les demandes.")
        : "En démonstration, aucun courriel n'est envoyé."));
    grille.append(connexion);

    const cle = bloc("Clé de chiffrement");
    cle.append(el("p", "aide", "Les noms, adresses et signatures des demandeurs sont chiffrés dans leur navigateur. Pour les lire, ouvrez votre fichier de clé privée avec sa phrase secrète : la clé reste dans ce navigateur, rien n'est envoyé."));
    const fic = el("input"); fic.type = "file"; fic.accept = ".json,application/json"; fic.setAttribute("aria-label", "Fichier de clé privée");
    const phrase = el("input"); phrase.type = "password"; phrase.placeholder = "Phrase secrète"; phrase.autocomplete = "off"; phrase.setAttribute("aria-label", "Phrase secrète");
    const etatCle = el("small", "aide", src.cleOuverte() ? "Clé ouverte." : "Clé non ouverte.");
    const mem = el("label", "sy-case"); const cm = el("input"); cm.type = "checkbox";
    mem.append(cm, el("span", null, "Mémoriser la clé sur cet appareil (non copiable, à ne pas cocher sur un poste partagé)"));
    if (src.cleOuverte()) {
      cle.append(etatCle, bouton("Oublier la clé sur cet appareil", "secondaire petit", async () => { await src.oublierCle(); await recharger(); rendre(); }));
    } else {
      cle.append(fic, phrase, mem, bouton("Ouvrir la clé", "secondaire petit", async () => {
        try {
          const texte = fic.files && fic.files[0] ? await fic.files[0].text() : "";
          etatCle.textContent = "Ouverture…";
          const r = await src.ouvrirCle(texte, phrase.value, cm.checked);
          phrase.value = "";
          if (!SYNTHESIA_CONNECTE) { etatCle.textContent = "Clé ouverte (empreinte " + r.empreinte + ") : simulation, aucune donnée n'est chiffrée en démonstration."; return; }
          await recharger(); rendre();
        } catch (e) { etatCle.textContent = "Clé non ouverte."; erreur(e); }
      }), etatCle);
    }
    grille.append(cle);

    const auto = bloc("Envois automatiques");
    const actif = !!(E.d.automatisation || {}).actif;
    auto.append(el("p", null, actif ? "Actifs." : "Désactivés."),
      el("p", "aide", "Chaque matin : relance 15 jours après l'envoi de la vidéo, avertissements un mois et une semaine avant la suppression, suppression 3 mois après l'envoi (avec un courriel au demandeur et à vous)."));
    if (peutAgir()) auto.append(bouton(actif ? "Désactiver" : "Activer les envois automatiques", "secondaire petit", () => faire(src.definirAutomatisation(!actif))));
    grille.append(auto);

    const champ = (cleR, libelle, long) => {
      const l = el("label", "t-champ"); const i = long ? el("textarea") : el("input"); if (long) i.rows = 3;
      i.value = R[cleR] || ""; i.addEventListener("input", () => { R[cleR] = i.value; });
      if (!peutAgir()) i.disabled = true;
      l.append(el("span", null, libelle), i); return l;
    };
    const exp = bloc("Expéditeur et signature");
    exp.append(champ("nomExpediteur", "Nom de l'expéditeur"), champ("adresseReponse", "Adresse de réponse"), champ("adresseNotif", "Adresse qui reçoit les alertes"), champ("signature", "Signature", true));
    const att = bloc("Attestation et données personnelles");
    att.append(champ("entite", "Entité"), champ("organisme", "Organisme"), champ("responsableNom", "Responsable du traitement"), champ("responsableFonction", "Fonction du responsable"),
      champ("conservation", "Durée de conservation"), champ("contactDpo", "Contact pour l'exercice des droits"), champ("outilNom", "Nom de l'outil"), champ("mentionLegale", "Mention de l'attestation", true));
    if (peutAgir()) {
      const etat = el("small", "aide");
      const enr = () => faire(src.enregistrerReglages(R), () => { etat.textContent = "Réglages enregistrés."; });
      exp.append(bouton("Enregistrer", "petit", enr)); att.append(bouton("Enregistrer", "petit", enr), etat);
    }
    grille.append(exp, att);

    const dec = bloc("Déclarations du formulaire de validation");
    dec.append(el("p", "aide", "Cases que le demandeur coche avant de signer, reproduites sur l'attestation."));
    const liste = declarations(E.d.modeles).slice();
    const zone = el("div", "sy-declarations");
    const dessiner = () => {
      zone.replaceChildren(...liste.map((x, i) => {
        const l = el("div", "sy-declaration"); const ta = el("textarea"); ta.rows = 3; ta.value = x; ta.setAttribute("aria-label", "Déclaration " + (i + 1));
        ta.addEventListener("input", () => { liste[i] = ta.value; }); if (!peutAgir()) ta.disabled = true;
        l.append(ta); if (peutAgir()) l.append(bouton("Retirer", "secondaire petit", () => { liste.splice(i, 1); dessiner(); }));
        return l;
      }));
    };
    dessiner();
    dec.append(zone);
    if (peutAgir()) {
      const bt = el("div", "sy-boutons");
      bt.append(bouton("Ajouter une déclaration", "secondaire petit", () => { liste.push(""); dessiner(); }),
        bouton("Enregistrer", "petit", () => { const m = Object.assign({}, E.d.modeles, { __declarations: liste.filter(x => x.trim()) }); faire(src.enregistrerModeles(m)); }),
        bouton("Rétablir les déclarations d'origine", "secondaire petit", () => { const m = Object.assign({}, E.d.modeles); delete m.__declarations; faire(src.enregistrerModeles(m)); }));
      dec.append(bt);
    }
    grille.append(dec);

    const rappels = E.d.rappels || [];
    if (rappels.length) {
      const rb = bloc("Rappels programmés");
      rb.append(el("p", "aide", "Courriels de rappel envoyés automatiquement à leur date par l'entretien du matin."));
      const ul = el("ul", "sy-rappels");
      for (const x of rappels) {
        const li = el("li"); li.append(el("b", null, fmtLong(x.echeance) + " · "), el("span", null, x.sujet),
          el("small", "aide", x.envoye_le ? " (envoyé le " + fmtJour(x.envoye_le) + ")" : new Date(x.echeance) < new Date() ? " (part demain matin)" : " (à venir)"));
        ul.append(li);
      }
      rb.append(ul); grille.append(rb);
    }
    panneau.append(grille);
  }

  function rendre() {
    rendreBandeau();
    rendreOnglets();
    panneau.replaceChildren();
    if (!E.charge) { panneau.append(el("p", "aide", "Chargement…")); return; }
    if (E.erreur) panneau.append(el("p", "alerte erreur", "Lecture impossible : " + E.erreur));
    ({ bord: rendreBord, demandes: rendreDemandes, relances: rendreRelances, courriels: rendreCourriels, avancement: rendreAvancement,
       catalogue: rendreCatalogue, attestations: rendreAttestations, modeles: rendreModeles, configuration: rendreConfiguration })[E.sous]();
  }

  let premier = true;
  return {
    async afficher() {
      if (premier) {
        premier = false; rendre(); await recharger(); rendre();
        if (E.ficheId && trouver(E.ficheId)) ouvrirFiche(E.ficheId);
        return;
      }
      rendre();
    },
    ouvrirDemande: id => ouvrirFiche(id)
  };
}
