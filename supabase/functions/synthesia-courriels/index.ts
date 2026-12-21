// Fonction Edge « synthesia-courriels » : tous les courriels du Gestionnaire Synthesia, par Brevo,
// en remplacement du script Google (v2/courriels.gs du dépôt Gestionnaire-Synthesia).
//
// Actions (POST, JSON) :
//   depot      page publique, juste après un dépôt : accusé au demandeur + alerte à l'administrateur.
//              Une seule fois par demande, dans les 15 minutes (sy_srv_marquer_accuse).
//   formateur  page de suivi, juste après une validation, une demande de modification ou de mise à jour :
//              courriel au demandeur (attestation PDF jointe et conservée 5 ans pour une validation)
//              + copie à l'administrateur. Une fois par action, dans les 15 minutes.
//   admin      onglet admin (session vérifiée, chargé de communication seulement) : courriel déjà rédigé
//              dans le navigateur (qui seul peut lire l'adresse), éventuellement envoi anticipé d'un jalon.
//   quotidien  tâche planifiée (pg_cron) : jalons (relance, avertissements, suppression à 3 mois),
//              anonymisation à 2 ans, purge des pièces et des attestations de plus de 5 ans,
//              attestations PDF manquantes, rappels datés (suppression de l'ancienne base à J+30).
//   cle        crée la clé des envois automatiques si elle n'existe pas encore (partie privée dans le coffre).
//
// Les pages publiques n'envoient que des modèles fixes, avec une limite de 40 courriels par heure :
// personne ne peut se servir de la fonction pour envoyer un texte de son choix.
// Les adresses ne sont jamais stockées en clair : celle du demandeur est retapée sur la page, déchiffrée
// dans le navigateur de l'administrateur, ou déchiffrée ici avec la clé des envois automatiques.
//
// Secrets (déjà définis pour envoyer-courriels) : BREVO_API_KEY, EXPEDITEUR_EMAIL, REPONSE_A (facultatif).

import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import * as PDFLib from "npm:pdf-lib@1.17.1";
import { attestationDonnees, attestationPdf, paris } from "./attestation-pdf.js";
import { modele, remplir, texte, variables } from "./modeles.js";

const LIMITE_HORAIRE = 40;
const ADRESSE_NOTIF_DEFAUT = "lois.kerrouche@ac-reims.fr";
const ORIGINES = ["https://loymaster.github.io"];
const MODELES_FORMATEUR: Record<string, string> = { attestation: "validee", modif_confirmation: "modif_demandee", maj_confirmation: "maj_admin" };
const EVENEMENT_FORMATEUR: Record<string, string> = { attestation: "validation", modif_confirmation: "modification", maj_confirmation: "mise_a_jour" };

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

type Json = Record<string, any>;

class Refus extends Error {
  statut: number;
  constructor(message: string, statut = 400) { super(message); this.statut = statut; }
}

async function rpc(nom: string, params: Json = {}) {
  const { data, error } = await sb.rpc(nom, params);
  if (error) throw new Error(nom + " : " + error.message);
  return data;
}

const estUuid = (x: unknown) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x || ""));

const adresse = (x: unknown) => {
  const a = String(x || "").trim();
  return a.length <= 254 && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i.test(a) ? a : "";
};

// ── Réglages (onglet admin, « Réglages » : expéditeur, signature, adresses des alertes, attestation) ──
async function contexte() {
  const reg = (await rpc("sy_srv_reglages")) as Json;
  const modeles = (reg.modeles || {}) as Json;
  const r = (modeles.__reglages || {}) as Json;
  const notif = [r.adresseNotif || ADRESSE_NOTIF_DEFAUT, ...String(r.copieNotif || "").split(/[,;\s]+/)].map(adresse).filter(Boolean);
  return {
    reg, modeles, r,
    notif: [...new Set(notif)],
    signature: r.signature || "Le CAFOC\nGIP FCIP de l'académie de Reims",
    nomExpediteur: r.nomExpediteur || "CAFOC · GIP FCIP de Reims",
    repondreA: adresse(r.adresseExpediteur) || adresse(Deno.env.get("REPONSE_A")),
    basculeFaite: !!(reg.bascule && reg.bascule.faite),
  };
}
type Contexte = Awaited<ReturnType<typeof contexte>>;

// ── Envoi par Brevo ──
const echapper = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function enHtml(sujet: string, corps: string, entete: string): string {
  const paragraphes = echapper(corps).split(/\n{2,}/).map((p) =>
    "<p style=\"margin:0 0 14px;font-size:15px;line-height:1.55;color:#1C2541\">" +
    p.replace(/\n/g, "<br>").replace(/(https:\/\/[^\s<]+)/g, "<a href=\"$1\" style=\"color:#154194;font-weight:bold\">$1</a>") + "</p>").join("");
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${echapper(sujet)}</title></head>
<body style="margin:0;background:#F5F6FB;font-family:Marianne,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F6FB;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#154194;height:6px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:22px 28px 6px;font-size:12px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:#154194">${echapper(entete)}</td></tr>
<tr><td style="padding:6px 28px 4px;font-size:20px;font-weight:bold;color:#154194">${echapper(sujet)}</td></tr>
<tr><td style="padding:12px 28px 18px">${paragraphes}</td></tr>
<tr><td style="padding:14px 28px;background:#F5F6FB;font-size:12px;color:#5A5E67">Message envoyé par le service de création de vidéos Synthesia du GIP FCIP de l'académie de Reims.</td></tr>
</table></td></tr></table></body></html>`;
}

async function envoyer(ctx: Contexte, a: string | string[], m: { objet: string; corps: string }, v: Json, pj: { nom: string; octets: Uint8Array }[] = []) {
  const cle = Deno.env.get("BREVO_API_KEY")?.trim();
  const expediteur = Deno.env.get("EXPEDITEUR_EMAIL")?.trim();
  if (!cle || !expediteur) throw new Error("service d'envoi non configuré (BREVO_API_KEY ou EXPEDITEUR_EMAIL manquant)");
  const dest = (Array.isArray(a) ? a : [a]).map(adresse).filter(Boolean);
  if (!dest.length) throw new Error("adresse du destinataire invalide");
  const objet = remplir(m.objet, v), corps = remplir(m.corps, v);
  const charge: Json = {
    sender: { name: ctx.nomExpediteur, email: expediteur },
    to: dest.map((email) => ({ email })),
    subject: objet,
    textContent: corps,
    htmlContent: enHtml(objet, corps, ctx.nomExpediteur),
    tags: ["synthesia"],
  };
  if (ctx.repondreA) charge.replyTo = { email: ctx.repondreA };
  if (pj.length) charge.attachment = pj.map((p) => ({ name: p.nom, content: base64(p.octets) }));
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": cle, "accept": "application/json", "content-type": "application/json" },
    body: JSON.stringify(charge),
  });
  if (!r.ok) throw new Error("Brevo " + r.status + " : " + (await r.text()).slice(0, 200));
}

function base64(o: Uint8Array) {
  let s = "";
  for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000));
  return btoa(s);
}

// ── Attestation PDF : produite, rangée 5 ans dans synthesia-attestations, enregistrée ──
// Logo lu sur le site (plateforme, sinon ancien Gestionnaire) ; sans logo, l'attestation reste valable.
const LOGOS = [
  "https://loymaster.github.io/GIP-FCIP-Communication/assets/img/synthesia-logo-attestation.jpg",
  "https://loymaster.github.io/Gestionnaire-Synthesia/v2/logo-attestation.jpg",
];
let logo: Uint8Array | null = null;
async function lireLogo() {
  if (logo) return logo;
  for (const u of LOGOS) {
    try {
      const r = await fetch(u);
      if (r.ok && (r.headers.get("content-type") || "").includes("jpeg")) { logo = new Uint8Array(await r.arrayBuffer()); return logo; }
    } catch (e) { console.warn("logo", u, e); }
  }
  return null;
}

async function produireAttestation(ctx: Contexte, s: Json, numero: number) {
  const version = (s.versions || []).find((x: Json) => x.numero === numero);
  if (!version || !version.nom) throw new Error("version " + numero + " sans validation lisible");
  const donnees = attestationDonnees(s, version, ctx.r);
  const { octets } = await attestationPdf(PDFLib, donnees, await lireLogo());
  const nom = "Attestation " + donnees.ref + ".pdf";
  const chemin = s.id + "/" + s.ref + "-v" + numero + ".pdf";
  const { error } = await sb.storage.from("synthesia-attestations").upload(chemin, octets, { contentType: "application/pdf", upsert: true });
  if (error) throw new Error("rangement de l'attestation : " + error.message);
  await rpc("sy_srv_attestation_enregistree", { p_demande: s.id, p_ref: donnees.ref, p_version: numero, p_chemin: chemin, p_signe_le: version.signe_le || version.valide_le });
  return { nom, octets };
}

// ── 1. Dépôt ──
async function depot(c: Json) {
  const email = adresse(c.email), nom = texte(c.nom, 120);
  if (!email || !nom || !estUuid(c.token)) throw new Refus("adresse, nom ou jeton manquant");
  const s = await rpc("sy_srv_suivi", { p_token: c.token });
  if (!s) throw new Refus("demande introuvable", 404);
  if ((await rpc("sy_srv_envois_publics_heure")) >= LIMITE_HORAIRE) throw new Refus("limite horaire d'envoi atteinte, réessayez plus tard", 429);
  if ((await rpc("sy_srv_marquer_accuse", { p_token: c.token })) !== true) throw new Refus("accusé déjà envoyé ou délai dépassé", 409);
  const ctx = await contexte();
  const v = variables(s, s.token, ctx.signature, { demandeur: nom, email });
  let resultat = "envoyé";
  try { await envoyer(ctx, email, modele("depot_confirmation", ctx.modeles), v); } catch (e) { resultat = "échec : " + (e as Error).message; }
  await rpc("sy_srv_journal", { p_demande: s.id, p_modele: "depot_confirmation", p_resultat: resultat, p_public: true });
  try { await envoyer(ctx, ctx.notif, modele("depot_admin", ctx.modeles), v); } catch (e) { console.error("depot_admin", e); }
  if (resultat !== "envoyé") throw new Error(resultat);
  return { ok: true };
}

// ── 2. Action du formateur ──
async function formateur(c: Json) {
  const email = adresse(c.email), nom = texte(c.nom, 120);
  if (!email || !nom || !estUuid(c.token) || !MODELES_FORMATEUR[c.modele]) throw new Refus("paramètres manquants");
  if ((await rpc("sy_srv_envois_publics_heure")) >= LIMITE_HORAIRE) throw new Refus("limite horaire d'envoi atteinte, réessayez plus tard", 429);
  if ((await rpc("sy_srv_marquer_courriel_formateur", { p_token: c.token, p_modele: c.modele })) !== true)
    throw new Refus("aucune action récente correspondante, ou courriel déjà envoyé", 409);
  const s = await rpc("sy_srv_suivi", { p_token: c.token });
  const ctx = await contexte();
  const derniere = (s.historique || []).filter((h: Json) => h.acteur === "formateur" && h.evenement === EVENEMENT_FORMATEUR[c.modele]).pop();
  const v = variables(s, s.token, ctx.signature, { demandeur: nom, email, commentaire: (derniere && derniere.texte) || "" });
  if (c.modele === "modif_confirmation" && s.type === "syren" && s.modifs_restantes === 0)
    v.compteurModifs = "C'était votre dernière demande de modification pour cette vidéo.\n";

  const pj = [];
  if (c.modele === "attestation") {
    try { pj.push(await produireAttestation(ctx, s, s.version)); }
    catch (e) { console.error("attestation", e); }   // le courriel part quand même, avec le lien de l'attestation en ligne
  }
  let resultat = "envoyé";
  try { await envoyer(ctx, email, modele(c.modele, ctx.modeles), v, pj); } catch (e) { resultat = "échec : " + (e as Error).message; }
  if (c.modele === "attestation" && !pj.length && resultat === "envoyé") resultat = "envoyé sans PDF (production impossible)";
  await rpc("sy_srv_journal", { p_demande: s.id, p_modele: c.modele, p_resultat: resultat, p_public: true });
  try { await envoyer(ctx, ctx.notif, modele(MODELES_FORMATEUR[c.modele], ctx.modeles), v); } catch (e) { console.error("copie admin", e); }
  if (resultat.startsWith("échec")) throw new Error(resultat);
  return { ok: true, pdf: pj.length > 0 };
}

// ── 3. Envois de l'administrateur ──
async function admin(c: Json, req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) throw new Refus("session administrateur absente", 401);
  const utilisateur = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: "Bearer " + jwt } }, auth: { persistSession: false } });
  const { data: peut, error } = await utilisateur.rpc("sy_admin_peut_agir");
  if (error) throw new Refus("session administrateur invalide ou expirée", 401);
  if (peut !== true) throw new Refus("réservé au chargé de communication", 403);

  const email = adresse(c.destinataire), nom = texte(c.nom, 120);
  const objet = texte(c.objet, 300), corps = texte(c.corps, 20000);
  if (!estUuid(c.id) || !objet || !corps) throw new Refus("paramètres manquants");
  const jalon = c.jalon ? String(c.jalon) : "";
  if (jalon && !["relance", "avert_mois", "avert_semaine", "suppression"].includes(jalon)) throw new Refus("jalon inconnu");
  const s = await rpc("sy_srv_demande", { p_id: c.id });
  if (!s) throw new Refus("demande introuvable", 404);
  const ctx = await contexte();
  const v = variables(s, s.token, ctx.signature, { demandeur: nom, email });

  let resultat = "envoyé";
  if (email) {
    // Le texte est déjà rempli dans le navigateur : les {{…}} restants éventuels sont complétés ici
    try { await envoyer(ctx, email, { objet, corps }, v); } catch (e) { resultat = "échec : " + (e as Error).message; }
  } else if (jalon === "suppression") resultat = "adresse du demandeur indisponible : courriel au demandeur non envoyé";
  else throw new Refus("adresse du destinataire invalide");

  if (jalon) {
    if (resultat.startsWith("échec")) throw new Error(resultat);
    if (jalon === "suppression") {
      try { await envoyer(ctx, ctx.notif, modele("suppression_concepteur", ctx.modeles), v); } catch (e) { console.error("suppression_concepteur", e); }
    }
    await rpc("sy_srv_jalon_fait", { p_id: c.id, p_jalon: jalon, p_resultat: resultat, p_par: "admin" });
  } else {
    await rpc("sy_srv_journal", { p_demande: c.id, p_modele: texte(c.modele || "libre", 40), p_resultat: resultat, p_public: false });
  }
  if (resultat.startsWith("échec")) throw new Error(resultat);
  return { ok: true };
}

// ── Clé des envois automatiques ──
async function cleRobot() {
  return (await rpc("sy_srv_cle_robot")) as { publique: Json | null; privee: string | null };
}

async function empreinte(spkiB64: string) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", Uint8Array.from(atob(spkiB64), (x) => x.charCodeAt(0))));
  return Array.from(h.slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join("").match(/.{4}/g)!.join("-").toUpperCase();
}

async function creerCle() {
  const k = await cleRobot();
  if (k.publique && k.privee) return { ok: true, cree: false, empreinte: k.publique.empreinte };
  const paire = await crypto.subtle.generateKey({ name: "RSA-OAEP", hash: "SHA-256", modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["encrypt", "decrypt"]);
  const publique = base64(new Uint8Array(await crypto.subtle.exportKey("spki", paire.publicKey)));
  const privee = JSON.stringify(await crypto.subtle.exportKey("jwk", paire.privateKey));
  const e = await empreinte(publique);
  await rpc("sy_srv_definir_cle_robot", { p_publique: publique, p_empreinte: e, p_privee: privee });
  return { ok: true, cree: true, empreinte: e };
}

async function dechiffreur() {
  const k = await cleRobot();
  if (!k.publique || !k.privee) return null;
  const cle = await crypto.subtle.importKey("jwk", JSON.parse(k.privee), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["decrypt"]);
  const attendue = k.publique.empreinte;
  return async (contact: string | null) => {
    if (!contact) throw new Error("adresse non préparée (ouvrez l'onglet Synthesia avec votre clé)");
    const env = JSON.parse(atob(contact));
    if (env.e !== attendue) throw new Error("adresse chiffrée avec l'ancienne clé (ouvrez l'onglet Synthesia avec votre clé pour la mettre à jour)");
    const clair = await crypto.subtle.decrypt({ name: "RSA-OAEP" }, cle, Uint8Array.from(atob(env.c), (x) => x.charCodeAt(0)));
    return JSON.parse(new TextDecoder().decode(clair)) as { email: string; nom: string };
  };
}

// ── 4. Tâche quotidienne ──
async function quotidien() {
  const ctx = await contexte();
  const bilan: Json = { jalons: [], echecs: [] as string[] };

  // Jalons et rappels : seulement une fois la bascule faite (avant, le script Google les envoie encore)
  if (ctx.basculeFaite) {
    const r = await rpc("sy_srv_jalons");
    if (r && r.actif) {
      const lire = await dechiffreur();
      for (const j of r.jalons || []) {
        try {
          const s = { ref: j.ref, type: j.type, version: j.version, lien: j.lien, modifs_restantes: j.modifs_restantes, contenu: { titre: j.titre, duree: j.duree, publicVise: j.public_vise } };
          const extra = { dateSuppression: paris(new Date(j.echeance_suppression)).jour,
                          delaiSuppression: j.jalon === "avert_mois" ? "dans un mois" : j.jalon === "avert_semaine" ? "dans une semaine" : "" };
          let contact: { email: string; nom: string } | null = null, raison = "";
          try { contact = lire ? await lire(j.contact_robot) : null; if (!lire) raison = "clé des envois automatiques absente"; }
          catch (e) { raison = (e as Error).message; }
          const v = variables(s, j.token, ctx.signature, Object.assign({ demandeur: contact ? contact.nom : "", email: contact ? contact.email : "" }, extra));
          if (j.jalon === "suppression") {
            let resultat = "envoyé";
            if (contact && adresse(contact.email)) await envoyer(ctx, contact.email, modele("video_supprimee", ctx.modeles), v);
            else resultat = "adresse du demandeur indisponible : courriel au demandeur non envoyé";
            await envoyer(ctx, ctx.notif, modele("suppression_concepteur", ctx.modeles), v);
            await rpc("sy_srv_jalon_fait", { p_id: j.id, p_jalon: "suppression", p_resultat: resultat, p_par: "systeme" });
          } else {
            if (!contact || !adresse(contact.email)) throw new Error(raison || "adresse du demandeur indisponible");
            await envoyer(ctx, contact.email, modele(j.jalon === "relance" ? "relance" : "avert_suppression", ctx.modeles), v);
            await rpc("sy_srv_jalon_fait", { p_id: j.id, p_jalon: j.jalon, p_resultat: "envoyé", p_par: "systeme" });
          }
          bilan.jalons.push(j.ref + " " + j.jalon);
        } catch (e) {
          bilan.echecs.push(j.ref + " (" + j.jalon + ") : " + (e as Error).message);
        }
      }
    }
  }

  // Anonymisation à 2 ans
  try { bilan.anonymisation = await rpc("sy_srv_anonymiser"); } catch (e) { bilan.echecs.push("anonymisation : " + (e as Error).message); }

  // Purge des pièces jointes (30 jours après validation, ou demande supprimée) et des attestations de plus de 5 ans
  try {
    const p = await rpc("sy_srv_a_purger");
    const pieces: string[] = p.pieces || [], attest: string[] = p.attestations || [];
    if (pieces.length) { const { error } = await sb.storage.from("synthesia-pieces").remove(pieces); if (error) throw error; }
    if (attest.length) { const { error } = await sb.storage.from("synthesia-attestations").remove(attest); if (error) throw error; }
    if (pieces.length || attest.length) bilan.purge = await rpc("sy_srv_confirmer_purge", { p_pieces: pieces, p_attestations: attest });
  } catch (e) { bilan.echecs.push("purge : " + (e as Error).message); }

  // Attestations PDF manquantes (validations antérieures à la plateforme), par lots de 30
  try {
    const manquantes = ((await rpc("sy_srv_attestations_a_creer")) || []).slice(0, 30);
    let n = 0;
    for (const a of manquantes) {
      try { const s = await rpc("sy_srv_demande", { p_id: a.demande_id }); await produireAttestation(ctx, s, a.numero); n++; }
      catch (e) { bilan.echecs.push("attestation " + a.demande_id + " v" + a.numero + " : " + (e as Error).message); }
    }
    bilan.attestations_creees = n;
  } catch (e) { bilan.echecs.push("attestations : " + (e as Error).message); }

  // Rappels datés (ex. : supprimer l'ancienne base à J+30)
  if (ctx.basculeFaite) {
    try {
      for (const r of (await rpc("sy_srv_rappels_dus")) || []) {
        try {
          await envoyer(ctx, r.destinataire, { objet: r.sujet, corps: r.corps }, { lienAdmin: variables({ ref: "", contenu: {} }, "", "").lienAdmin });
          await rpc("sy_srv_rappel_envoye", { p_id: r.id });
          (bilan.rappels ||= []).push(r.sujet);
        } catch (e) { bilan.echecs.push("rappel " + r.id + " : " + (e as Error).message); }
      }
    } catch (e) { bilan.echecs.push("rappels : " + (e as Error).message); }
  }

  if (bilan.echecs.length) {
    try {
      await envoyer(ctx, ctx.notif, {
        objet: "Synthesia, envois automatiques : " + bilan.echecs.length + " échec(s)",
        corps: "Bonjour,\n\nCes opérations n'ont pas pu être faites ce matin. Elles seront retentées demain ; les jalons peuvent aussi être envoyés depuis la fiche de chaque demande :\n{{lienAdmin}}\n\n" + bilan.echecs.join("\n"),
      }, { lienAdmin: variables({ ref: "", contenu: {} }, "", "").lienAdmin });
    } catch (e) { console.error("rapport d'échecs", e); }
  }
  return bilan;
}

// Entretien et création de clé : réservés à la tâche pg_cron, qui envoie la clé rangée dans le Vault (x-cle-entretien)
async function exigerCleEntretien(req: Request) {
  const recue = req.headers.get("x-cle-entretien") || "";
  const attendue = await rpc("sy_srv_cle_entretien");
  if (!attendue || recue.length !== attendue.length) throw new Refus("non autorisé", 401);
  let ecart = 0;
  for (let i = 0; i < recue.length; i++) ecart |= recue.charCodeAt(i) ^ attendue.charCodeAt(i);
  if (ecart) throw new Refus("non autorisé", 401);
}

// ── Point d'entrée ──
Deno.serve(async (req) => {
  const origine = req.headers.get("origin") || "";
  const cors: Record<string, string> = {
    "Access-Control-Allow-Origin": ORIGINES.includes(origine) ? origine : ORIGINES[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return Response.json({ ok: false, erreur: "méthode non permise" }, { status: 405, headers: cors });
  let c: Json;
  try { c = await req.json(); } catch { return Response.json({ ok: false, erreur: "requête illisible" }, { status: 400, headers: cors }); }
  try {
    let r: Json;
    if (c.action === "depot") r = await depot(c);
    else if (c.action === "formateur") r = await formateur(c);
    else if (c.action === "admin") r = await admin(c, req);
    else if (c.action === "quotidien") { await exigerCleEntretien(req); r = await quotidien(); }
    else if (c.action === "cle") { await exigerCleEntretien(req); r = await creerCle(); }
    else throw new Refus("action inconnue");
    return Response.json(r, { headers: cors });
  } catch (e) {
    const statut = e instanceof Refus ? e.statut : 500;
    if (statut === 500) console.error(e);
    return Response.json({ ok: false, erreur: (e as Error).message }, { status: statut, headers: cors });
  }
});
