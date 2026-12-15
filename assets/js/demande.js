// Formulaire public de demande de production de communication.
// Dépôt anonyme dans public.demandes : la base n'autorise que l'insertion,
// sur les seules colonnes du formulaire (migration 3). Le statut, la
// référence et les dates sont fixés par la base.

import { SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, SUPABASE_JS } from "./config.js";
import { FORMULAIRE_DEFAUT, completerFormulaire } from "./configuration-defaut.js?v=20261215a";

const DEMO = !SUPABASE_URL;

// Listes et textes du formulaire : réglés dans l'espace administrateur
// (Production de communication › Configuration), lus dans public.configuration.
let reglages = FORMULAIRE_DEFAUT;

const $ = (s) => document.querySelector(s);
const form = $("#formulaire");

function puces(conteneur, nom, valeurs) {
  for (const v of valeurs) {
    const l = document.createElement("label");
    l.className = "puce";
    const i = document.createElement("input");
    i.type = "checkbox"; i.name = nom; i.value = v;
    const s = document.createElement("span");
    s.textContent = v;
    l.append(i, s);
    conteneur.append(l);
  }
}
async function lireReglages() {
  if (DEMO) {
    try { return completerFormulaire(JSON.parse(sessionStorage.getItem("gipfcip-com-demo-config") || "{}").formulaire); } catch (e) { return FORMULAIRE_DEFAUT; }
  }
  try {
    const sb = await supabase();
    const { data, error } = await sb.from("configuration").select("valeur").eq("cle", "formulaire").maybeSingle();
    if (error || !data) throw error || new Error("configuration absente");
    return completerFormulaire(data.valeur);
  } catch (e) { console.warn("Configuration du formulaire indisponible : valeurs par défaut.", e); return FORMULAIRE_DEFAUT; }
}
function appliquerReglages(r) {
  reglages = r;
  if (r.introduction) $("#introduction").textContent = r.introduction;
  const coches = new Set([...form.querySelectorAll("input[name=supports]:checked, input[name=diffusion]:checked")].map(i => i.name + "|" + i.value));
  const sel = form.service, choisi = sel.value;
  sel.replaceChildren(Object.assign(document.createElement("option"), { value: "", textContent: "Choisir…" }));
  for (const v of r.services) sel.append(Object.assign(document.createElement("option"), { value: v, textContent: v }));
  $("#puces-supports").replaceChildren(); $("#puces-diffusion").replaceChildren();
  puces($("#puces-supports"), "supports", r.supports.concat(r.autre_support === false ? [] : ["Autre support"]));
  puces($("#puces-diffusion"), "diffusion", r.diffusion);
  sel.value = r.services.includes(choisi) ? choisi : "";
  form.querySelectorAll("input[name=supports], input[name=diffusion]").forEach(i => { i.checked = coches.has(i.name + "|" + i.value); });
  $("#champ-autre").hidden = !form.querySelector('input[name=supports][value="Autre support"]:checked');
  verifierDelai();
}
appliquerReglages(FORMULAIRE_DEFAUT);

// Délai conseillé : simple avertissement, la demande reste possible.
function verifierDelai() {
  const z = $("#delai-court"), n = Number(reglages.delai_conseille_jours) || 0, v = form.echeance.value;
  const court = n > 0 && v && v >= form.echeance.min && v < dansJours(n);
  z.hidden = !court;
  if (court) z.textContent = `Délai court (moins de ${n} jours) : cochez « Urgente » si la date ne peut pas être décalée.`;
}

// ── Fichiers joints : 5 Mo par fichier, 20 Mo et 10 fichiers en tout (mêmes limites dans la base) ──
const PJ_MAX_FICHIER = 5 * 1024 * 1024, PJ_MAX_TOTAL = 20 * 1024 * 1024, PJ_MAX_NOMBRE = 10;
const PJ_TYPES = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text", ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation"
};
let fichiers = [];   // { file, ext, type, erreur }
const tailleLisible = o => o < 1024 * 1024 ? Math.max(1, Math.round(o / 1024)) + " Ko" : (Math.round(o / 104857.6) / 10).toLocaleString("fr-FR") + " Mo";
$("#fichiers").accept = Object.keys(PJ_TYPES).map(e => "." + e).join(",");

function examiner(file) {
  const ext = ((file.name || "").match(/\.([A-Za-z0-9]{1,5})$/) || [])[1]?.toLowerCase();
  const type = ext && PJ_TYPES[ext];
  let erreur = "";
  if (!type) erreur = "format non accepté";
  else if (!file.size) erreur = "fichier vide";
  else if (file.size > PJ_MAX_FICHIER) erreur = `${tailleLisible(file.size)}, au-delà de 5 Mo`;
  return { file, ext: ext === "jpeg" ? "jpg" : ext, type, erreur };
}
function ajouterFichiers(liste) {
  for (const f of liste) {
    if (fichiers.some(x => x.file.name === f.name && x.file.size === f.size && x.file.lastModified === f.lastModified)) continue;
    fichiers.push(examiner(f));
  }
  afficherFichiers();
}
const fichiersValides = () => fichiers.filter(f => !f.erreur);
function afficherFichiers() {
  const ul = $("#liste-fichiers");
  ul.replaceChildren();
  for (const f of fichiers) {
    const li = document.createElement("li");
    if (f.erreur) li.className = "refuse";
    const nom = document.createElement("span"); nom.className = "nom";
    nom.textContent = f.erreur ? `${f.file.name} : ${f.erreur}` : f.file.name;
    const t = document.createElement("span"); t.className = "taille"; t.textContent = f.erreur ? "" : tailleLisible(f.file.size);
    const b = document.createElement("button"); b.type = "button"; b.textContent = "×";
    b.setAttribute("aria-label", "Retirer " + f.file.name); b.title = "Retirer ce fichier";
    b.addEventListener("click", () => { fichiers = fichiers.filter(x => x !== f); afficherFichiers(); });
    li.append(nom, t, b);
    ul.append(li);
  }
  ul.hidden = !fichiers.length;
  const v = fichiersValides(), total = v.reduce((n, f) => n + f.file.size, 0);
  const z = $("#total-fichiers");
  z.hidden = !v.length;
  z.textContent = `${v.length} fichier${v.length > 1 ? "s" : ""} · ${tailleLisible(total)} sur 20 Mo`;
  effacerErreur($("#fichiers"));
}
$("#fichiers").addEventListener("change", e => { ajouterFichiers([...e.target.files]); e.target.value = ""; });
const depot = $("#depot");
depot.addEventListener("dragover", e => { e.preventDefault(); depot.classList.add("survol"); });
depot.addEventListener("dragleave", () => depot.classList.remove("survol"));
depot.addEventListener("drop", e => {
  e.preventDefault(); depot.classList.remove("survol");
  if (e.dataTransfer?.files?.length) ajouterFichiers([...e.dataTransfer.files]);
});

// Envoie les fichiers d'une demande déjà enregistrée ; renvoie les noms non reçus.
async function envoyerFichiers(sb, demandeId, liste, bouton) {
  const echecs = [];
  for (let i = 0; i < liste.length; i++) {
    const f = liste[i];
    bouton.textContent = `Envoi des fichiers (${i + 1} sur ${liste.length})…`;
    const chemin = `${demandeId}/${crypto.randomUUID()}.${f.ext}`;
    try {
      const envoi = await sb.storage.from("pieces-jointes").upload(chemin, f.file, { contentType: f.type, upsert: false });
      if (envoi.error) throw envoi.error;
      const { error } = await sb.from("demandes_pieces").insert({ demande_id: demandeId, chemin, nom_fichier: f.file.name.slice(0, 200) });
      if (error) throw error;
    } catch (e) {
      console.error(e);
      echecs.push(f.file.name);
    }
  }
  return echecs;
}

// Date du jour (heure de Paris) : borne basse de l'échéance.
function aujourdhui() {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
}
function dansJours(n) {
  const d = new Date(aujourdhui() + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
form.echeance.min = aujourdhui();
form.echeance.max = dansJours(730);
form.echeance.addEventListener("change", verifierDelai);

if (DEMO) $("#bandeau-demo").hidden = false;

form.addEventListener("change", (e) => {
  if (e.target.name === "supports") {
    const autre = !!form.querySelector('input[name=supports][value="Autre support"]:checked');
    $("#champ-autre").hidden = !autre;
  }
  effacerErreur(e.target);
});
form.addEventListener("input", (e) => effacerErreur(e.target));

function effacerErreur(el) {
  const bloc = el.closest(".champ, .groupe");
  if (!bloc) return;
  bloc.classList.remove("erreur");
  bloc.querySelector(".msg-champ")?.remove();
}
function signaler(bloc, message) {
  bloc.classList.add("erreur");
  if (!bloc.querySelector(".msg-champ")) {
    const m = document.createElement("span");
    m.className = "msg-champ";
    m.textContent = message;
    bloc.append(m);
  }
}

function lire() {
  const f = new FormData(form);
  const t = (k) => String(f.get(k) || "").trim();
  const supports = f.getAll("supports");
  return {
    demandeur_nom: t("demandeur_nom"),
    demandeur_email: t("demandeur_email").toLowerCase(),
    service: t("service"),
    dispositif: t("dispositif"),
    objet: t("objet"),
    description: t("description"),
    public_cible: t("public_cible"),
    supports,
    autre_support: supports.includes("Autre support") ? t("autre_support") : "",
    quantite: t("quantite"),
    diffusion: f.getAll("diffusion"),
    echeance: t("echeance") || null,
    urgence: t("urgence") === "Urgente" ? "Urgente" : "Normale",
    budget: t("budget"),
    mentions: t("mentions"),
    elements: t("elements"),
    contraintes: t("contraintes")
  };
}

function valider(d) {
  const erreurs = [];
  const champ = (nom) => form.querySelector(`[name="${nom}"]`).closest(".champ");
  if (d.demandeur_nom.length < 2) erreurs.push([champ("demandeur_nom"), "Indiquez votre nom."]);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.demandeur_email)) erreurs.push([champ("demandeur_email"), "Adresse électronique invalide."]);
  if (!d.service) erreurs.push([champ("service"), "Choisissez votre service."]);
  if (d.objet.length < 3) erreurs.push([champ("objet"), "Indiquez l'objet de la demande."]);
  if (!d.supports.length) erreurs.push([$("#groupe-supports"), "Cochez au moins un support."]);
  if (d.supports.includes("Autre support") && !d.autre_support) erreurs.push([champ("autre_support"), "Précisez le support."]);
  const v = fichiersValides(), total = v.reduce((n, f) => n + f.file.size, 0);
  if (fichiers.some(f => f.erreur)) erreurs.push([$("#champ-fichiers"), "Retirez les fichiers refusés (en rouge)."]);
  else if (v.length > PJ_MAX_NOMBRE) erreurs.push([$("#champ-fichiers"), "Dix fichiers au plus."]);
  else if (total > PJ_MAX_TOTAL) erreurs.push([$("#champ-fichiers"), `${tailleLisible(total)} au total : 20 Mo au plus.`]);
  if (!d.echeance) erreurs.push([champ("echeance"), "Indiquez une date."]);
  else if (d.echeance < form.echeance.min || d.echeance > form.echeance.max)
    erreurs.push([champ("echeance"), "Choisissez une date entre aujourd'hui et dans deux ans."]);
  return erreurs;
}

let client = null;
async function supabase() {
  if (!client) {
    const { createClient } = await import(SUPABASE_JS);
    // Client distinct de l'espace administrateur : toujours anonyme.
    client = createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, {
      auth: { persistSession: false, autoRefreshToken: false, storageKey: "gipfcip-com-demande" }
    });
  }
  return client;
}

function afficherErreur(texte) {
  const e = $("#erreur");
  e.textContent = texte;
  e.hidden = !texte;
}

// Mesure d'usage anonyme (assets/js/mesure.js) : jamais le contenu saisi.
const mesure = (...a) => { if (window.gipMesure) window.gipMesure(...a); };
form.addEventListener("input", () => mesure("saisie_commencee", null, null, { unique: true }));

form.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  afficherErreur("");
  form.querySelectorAll(".champ.erreur, .groupe.erreur").forEach((b) => b.classList.remove("erreur"));
  form.querySelectorAll(".msg-champ").forEach((m) => m.remove());

  const d = lire();
  const erreurs = valider(d);
  if (erreurs.length) {
    for (const [bloc, msg] of erreurs) signaler(bloc, msg);
    mesure("formulaire_incomplet", null, erreurs.length);
    afficherErreur(erreurs.length === 1 ? "Un champ est à compléter." : `${erreurs.length} champs sont à compléter.`);
    erreurs[0][0].querySelector("input, select, textarea")?.focus();
    return;
  }

  const bouton = $("#envoyer");
  bouton.disabled = true;
  bouton.textContent = "Envoi en cours…";
  try {
    // Champ piège rempli : envoi d'un robot, on n'enregistre rien.
    let echecs = [];
    const aJoindre = fichiersValides();
    if (!DEMO && !form.site_web.value) {
      const sb = await supabase();
      // Identifiant tiré ici (aléatoire) : il relie les fichiers à la demande.
      const id = crypto.randomUUID();
      const { error } = await sb.from("demandes").insert({ ...d, id });
      if (error) throw error;
      if (aJoindre.length) echecs = await envoyerFichiers(sb, id, aJoindre, bouton);
    }
    const variables = { objet: d.objet, demandeur: d.demandeur_nom, email_demandeur: d.demandeur_email };
    $("#merci-texte").textContent =
      String(reglages.confirmation || FORMULAIRE_DEFAUT.confirmation).replace(/\{(\w+)\}/g, (m, k) => (k in variables ? variables[k] : m)) +
      (DEMO ? " (Démonstration : rien n'a été enregistré.)" : "");
    const avert = $("#merci-fichiers");
    avert.hidden = !echecs.length && !aJoindre.length;
    avert.className = echecs.length ? "avertissement" : "";
    avert.textContent = echecs.length
      ? `Votre demande est bien enregistrée, mais ${echecs.length === aJoindre.length ? "les fichiers n'ont pas pu être envoyés" : "certains fichiers n'ont pas pu être envoyés"} : ${echecs.join(", ")}. Transmettez-les par mail au service communication en rappelant l'objet de la demande.`
      : `${aJoindre.length} fichier${aJoindre.length > 1 ? "s" : ""} joint${aJoindre.length > 1 ? "s" : ""} à la demande.`;
    if (echecs.length) mesure("fichiers_echoues", null, echecs.length);
    else if (aJoindre.length && !DEMO) mesure("fichiers_joints", null, aJoindre.length);
    if (!form.site_web.value) {
      mesure("demande_envoyee", d.service, d.supports.length);
      for (const sup of d.supports) mesure("support_demande", sup);
      if (d.urgence === "Urgente") mesure("demande_urgente", d.service);
    }
    form.hidden = true;
    $("#merci").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    console.error(err);
    mesure("envoi_echoue");
    const msg = String((err && err.message) || "");
    afficherErreur(/fetch|network|failed to load/i.test(msg)
      ? "Envoi impossible : vérifiez votre accès à Internet, puis réessayez."
      : "La demande n'a pas pu être enregistrée. Vérifiez les champs, puis réessayez. Si le problème persiste, écrivez au service communication.");
  } finally {
    bouton.disabled = false;
    bouton.textContent = "Envoyer la demande";
  }
});

$("#nouvelle").addEventListener("click", () => {
  form.reset();
  fichiers = []; afficherFichiers();
  $("#champ-autre").hidden = true;
  $("#delai-court").hidden = true;
  $("#merci").hidden = true;
  form.hidden = false;
  form.demandeur_nom.focus();
});

// Réglages lus après le chargement du module (le client Supabase est déclaré plus haut).
lireReglages().then(appliquerReglages);
