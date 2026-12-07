// Formulaire public de demande de production de communication.
// Dépôt anonyme dans public.demandes : la base n'autorise que l'insertion,
// sur les seules colonnes du formulaire (migration 3). Le statut, la
// référence et les dates sont fixés par la base.

import { SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, SUPABASE_JS } from "./config.js";

const DEMO = !SUPABASE_URL;

export const SUPPORTS = ["Affiche", "Flyer / dépliant", "Plaquette / brochure", "Kakemono / roll-up",
  "Visuel réseaux sociaux", "Vidéo / motion design", "Logo / identité visuelle", "Signalétique",
  "Objets promotionnels", "Autre support"];
export const DIFFUSION = ["Impression interne", "Impression externe (imprimeur)", "Réseaux sociaux",
  "Site web GIP FCIP", "Moodle / intranet", "Emailing", "Affichage dans les locaux",
  "Salon / événement", "Presse locale", "Diffusion partenaires"];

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
puces($("#puces-supports"), "supports", SUPPORTS);
puces($("#puces-diffusion"), "diffusion", DIFFUSION);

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

if (DEMO) $("#bandeau-demo").hidden = false;

form.addEventListener("change", (e) => {
  if (e.target.name === "supports") {
    const autre = form.querySelector('input[name=supports][value="Autre support"]').checked;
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

form.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  afficherErreur("");
  form.querySelectorAll(".champ.erreur, .groupe.erreur").forEach((b) => b.classList.remove("erreur"));
  form.querySelectorAll(".msg-champ").forEach((m) => m.remove());

  const d = lire();
  const erreurs = valider(d);
  if (erreurs.length) {
    for (const [bloc, msg] of erreurs) signaler(bloc, msg);
    afficherErreur(erreurs.length === 1 ? "Un champ est à compléter." : `${erreurs.length} champs sont à compléter.`);
    erreurs[0][0].querySelector("input, select, textarea")?.focus();
    return;
  }

  const bouton = $("#envoyer");
  bouton.disabled = true;
  bouton.textContent = "Envoi en cours…";
  try {
    // Champ piège rempli : envoi d'un robot, on n'enregistre rien.
    if (!DEMO && !form.site_web.value) {
      const sb = await supabase();
      const { error } = await sb.from("demandes").insert(d);
      if (error) throw error;
    }
    $("#merci-texte").textContent =
      `Le service communication a bien reçu votre demande « ${d.objet} ». ` +
      `Il reviendra vers vous à l'adresse ${d.demandeur_email}.` +
      (DEMO ? " (Démonstration : rien n'a été enregistré.)" : "");
    form.hidden = true;
    $("#merci").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    console.error(err);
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
  $("#champ-autre").hidden = true;
  $("#merci").hidden = true;
  form.hidden = false;
  form.demandeur_nom.focus();
});
