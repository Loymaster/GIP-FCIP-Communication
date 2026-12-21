// Source Supabase de l'onglet Synthesia, avec un faux client : correspondance des données, droits, envois.
// node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { sourceSupabase, sourceDemo, CONTRAT } from "../assets/js/synthesia/donnees.js";

const ID = "4c8ac2ee-8b9d-4731-888d-800bf19eef1d";
function lecture(peut) {
  return {
    peut_agir: peut,
    demandes: [{
      id: ID, ref: "VID-2026-058", type: "syren", token: "11111111-1111-4111-8111-111111111111", statut: "production", lien: null, archive: false,
      version: 1, modifs_utilisees: 2, catalogue: null, depose_le: "2026-11-19T15:45:50Z", livree_le: null, echeance_suppression: null,
      identite_chiffree: "xxxxxxxxxxxxxxxxxxxxxxxx", contact_robot: null, anonymise_le: null,
      contenu: { sujet: "Gestion des apprenants", duree: "3 min", publicVise: "Formateurs" },
      versions: [{ numero: 1, statut: "validee", lien: "https://share.synthesia.io/a", valide_le: "2026-12-18T15:25:46Z",
        validation: { nom: "N", fonction: "F", signe_le: "2026-12-18T15:25:46Z", declarations: ["d1"] } }],
      historique: [{ acteur: "formateur", quand: "2026-11-19T15:45:50Z", evenement: "depot", texte: "Demande déposée.", version: 1 }],
      pieces: [{ nom: "a.pdf", chemin: ID + "/a.pdf", taille: 10, version: 1, type_mime: "application/pdf", supprime_le: null },
               { nom: "b.pdf", chemin: ID + "/b.pdf", taille: 10, version: 1, type_mime: "application/pdf", supprime_le: "2026-12-01T00:00:00Z" }],
      attestations: [{ chemin: ID + "/VID-2026-058-v1.pdf", version: 1, signe_le: "2026-12-18T15:25:46Z", conserver_jusqua: "2031-12-18T15:25:46Z" }]
    }],
    courriels: [{ id: 1, demande_id: ID, modele: "attestation", envoye_le: "2026-12-18T15:26:00Z", resultat: "envoyé" }],
    reglages: { modeles: { __reglages: { signature: "Sig", adresseExpediteur: "rep@exemple.test" }, relance: { objet: "R {{ref}}", corps: "C" } },
      automatisation: { actif: true }, cle_robot: { publique: "x", empreinte: "34FC-723D-D1C6-C0B3" } },
    attestations_orphelines: [], rappels: [{ id: 1, echeance: "2027-01-20T07:00:00Z", sujet: "Supprimer l'ancienne base", envoye_le: null }]
  };
}
function fauxClient(peut = true) {
  const appels = [];
  const client = {
    appels,
    async rpc(nom, args) { appels.push(["rpc", nom, args]); return nom === "sy_admin_lire" ? { data: lecture(peut), error: null } : { data: { ok: true }, error: null }; },
    storage: { from: b => ({
      async createSignedUrls(ch) { appels.push(["urls", b, ch]); return { data: ch.map(p => ({ path: p, signedUrl: "https://signe/" + p })) }; },
      async remove(ch) { appels.push(["remove", b, ch]); return { error: null }; },
      async createSignedUrl(ch, s, o) { appels.push(["url", b, ch, o]); return { data: { signedUrl: "https://signe/" + ch }, error: null }; }
    }) },
    functions: { async invoke(nom, { body }) { appels.push(["fn", nom, body]); return { data: { ok: true }, error: null }; } }
  };
  return client;
}

test("les deux sources ont toutes les méthodes du contrat", () => {
  const demo = sourceDemo(), sb = sourceSupabase(async () => fauxClient());
  for (const m of CONTRAT) { assert.equal(typeof demo[m], "function", "démo : " + m); assert.equal(typeof sb[m], "function", "supabase : " + m); }
});

test("lecture : demandes, pièces signées, attestations, réglages", async () => {
  const c = fauxClient(); const src = sourceSupabase(async () => c);
  const d = await src.charger();
  const t = d.demandes[0];
  assert.equal(t.titre, "Gestion des apprenants");
  assert.equal(t.modifsRestantes, 0);
  assert.equal(t.identiteVerrouillee, true);
  assert.equal(t.email, "");
  assert.deepEqual(c.appels.find(a => a[0] === "urls"), ["urls", "synthesia-pieces", [ID + "/a.pdf"]]);
  assert.equal(t.pieces[0].url, "https://signe/" + ID + "/a.pdf");
  assert.equal(t.pieces[1].supprime, true);
  assert.equal(t.validation.nom, "N"); assert.deepEqual(t.validation.engagements, ["d1"]);
  assert.equal(t.attestations[0].conserverJusqua, "2031-12-18T15:25:46Z");
  assert.equal(d.courriels[0].ref, "VID-2026-058");
  assert.equal(d.reglages.adresseReponse, "rep@exemple.test");
  assert.equal(d.automatisation.actif, true);
  assert.equal(d.rappels.length, 1);
  assert.equal(src.peutAgir(), true);
});

test("consultation seule : aucune écriture ne part", async () => {
  const c = fauxClient(false); const src = sourceSupabase(async () => c);
  await src.charger();
  assert.equal(src.peutAgir(), false);
  await assert.rejects(src.action(ID, "note", { texte: "x" }), /chargé de communication/);
  await assert.rejects(src.archiver(ID, true), /chargé de communication/);
  assert.equal(c.appels.filter(a => a[1] !== "sy_admin_lire" && a[0] !== "urls").length, 0);
});

test("action avec courriel : refusée tant que l'adresse est chiffrée, sauf sans prévenir", async () => {
  const c = fauxClient(); const src = sourceSupabase(async () => c);
  await src.charger();
  await assert.rejects(src.action(ID, "livrer", { lien: "https://share.synthesia.io/b" }), /fichier de clé/);
  assert.equal(c.appels.some(a => a[1] === "sy_admin_action"), false);
  await src.action(ID, "livrer", { lien: "https://share.synthesia.io/b", silencieux: true });
  assert.deepEqual(c.appels.find(a => a[1] === "sy_admin_action")[2], { p_id: ID, p_action: "livrer", p_lien: "https://share.synthesia.io/b", p_texte: null });
  assert.equal(c.appels.some(a => a[0] === "fn"), false);
});

test("envoi manuel : fonction Edge, action admin, texte déjà rempli", async () => {
  const c = fauxClient(); const src = sourceSupabase(async () => c);
  await src.charger();
  await src.envoyerCourriel(ID, "libre", "x@exemple.test", { objet: "O", corps: "C" });
  const f = c.appels.find(a => a[0] === "fn");
  assert.equal(f[1], "synthesia-courriels");
  assert.deepEqual(f[2], { action: "admin", id: ID, destinataire: "x@exemple.test", nom: "", objet: "O", corps: "C", modele: "libre", jalon: undefined });
  await assert.rejects(src.envoyerCourriel(ID, "libre", "pas-une-adresse", { objet: "O", corps: "C" }), /destinataire/);
});

test("réglages rangés dans modeles.__reglages, adresse de réponse reprise pour Brevo", async () => {
  const c = fauxClient(); const src = sourceSupabase(async () => c);
  await src.charger();
  await src.enregistrerReglages({ adresseReponse: "nouvelle@exemple.test", signature: "S2" });
  const a = c.appels.find(x => x[1] === "sy_admin_reglages")[2];
  assert.equal(a.p_cle, "modeles");
  assert.equal(a.p_valeur.__reglages.adresseExpediteur, "nouvelle@exemple.test");
  assert.equal(a.p_valeur.__reglages.signature, "S2");
  assert.deepEqual(a.p_valeur.relance, { objet: "R {{ref}}", corps: "C" });
  await assert.rejects(src.enregistrerReglages({ adresseNotif: "faux" }), /Adresse invalide/);
});

test("modèles enregistrés sans perdre les réglages", async () => {
  const c = fauxClient(); const src = sourceSupabase(async () => c);
  await src.charger();
  await src.enregistrerModeles({ relance: { objet: "A", corps: "B" } });
  const a = c.appels.find(x => x[1] === "sy_admin_reglages")[2];
  assert.equal(a.p_valeur.__reglages.signature, "Sig");
});

test("suppression : fichiers retirés avant la demande", async () => {
  const c = fauxClient(); const src = sourceSupabase(async () => c);
  await src.charger();
  await src.supprimer(ID);
  const i = c.appels.findIndex(a => a[0] === "remove"), j = c.appels.findIndex(a => a[1] === "sy_admin_supprimer");
  assert.ok(i >= 0 && j > i);
  assert.deepEqual(c.appels[i][2], [ID + "/a.pdf"]);
});

test("attestation PDF : lien temporaire du compartiment des attestations", async () => {
  const c = fauxClient(); const src = sourceSupabase(async () => c);
  const u = await src.lienAttestation(ID + "/VID-2026-058-v1.pdf", "VID-2026-058-v1.pdf");
  assert.equal(u, "https://signe/" + ID + "/VID-2026-058-v1.pdf");
  assert.equal(c.appels[0][1], "synthesia-attestations");
});
