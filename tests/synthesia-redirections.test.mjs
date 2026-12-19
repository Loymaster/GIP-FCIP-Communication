// Tests des redirections des anciennes adresses du Gestionnaire Synthesia.
// Lancer depuis la racine du dépôt : node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGES as PAGES_MODULE, SITE } from "../assets/js/synthesia/adresses.js";

const require = createRequire(import.meta.url);
const R = require("../assets/js/synthesia/redirection.js");
const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");

const A = "https://loymaster.github.io/Gestionnaire-Synthesia";
const N = "https://loymaster.github.io/GIP-FCIP-Communication";
const UUID = "3f2a9c1e-8b7d-4e6f-9a01-23456789abcd";
const va = url => R.correspondance(url).adresse;

test("les adresses de redirection.js et de adresses.js sont identiques", () => {
  assert.deepEqual(R.PAGES, PAGES_MODULE);
  assert.equal(R.NOUVEAU, SITE);
});

test("liens de suivi envoyés par la v2 (v2/suivi.html)", () => {
  for (const k of ["suivi", "valider", "modifier", "mise-a-jour", "attestation"])
    assert.equal(va(`${A}/v2/suivi.html?${k}=${UUID}`), `${N}/outils/synthesia/suivi.html?${k}=${UUID}`);
  assert.equal(va(`${A}/v2/suivi.html?attestation=${UUID}&v=2`), `${N}/outils/synthesia/suivi.html?attestation=${UUID}&v=2`);
  // priorité de l'ancienne page : la vue la plus précise l'emporte sur « suivi »
  assert.equal(va(`${A}/v2/suivi.html?suivi=${UUID}&mise-a-jour=${UUID}`), `${N}/outils/synthesia/suivi.html?mise-a-jour=${UUID}`);
  // « id » n'était pas lu par v2/suivi.html
  assert.equal(va(`${A}/v2/suivi.html?id=${UUID}`), `${N}/outils/synthesia/suivi.html`);
  assert.equal(va(`${A}/v2/suivi.html`), `${N}/outils/synthesia/suivi.html`);
  // paramètre vide : ignoré comme dans l'ancien outil
  assert.equal(va(`${A}/v2/suivi.html?suivi=`), `${N}/outils/synthesia/suivi.html`);
});

test("liens de l'outil Google Sheets (racine, jetons anciens, en requête ou en ancre)", () => {
  assert.equal(va(`${A}/?valider=abc123XYZ`), `${N}/outils/synthesia/suivi.html?valider=abc123XYZ`);
  assert.equal(va(`${A}/?modifier=abc123XYZ`), `${N}/outils/synthesia/suivi.html?modifier=abc123XYZ`);
  assert.equal(va(`${A}/?id=abc123XYZ`), `${N}/outils/synthesia/suivi.html?modifier=abc123XYZ`);
  assert.equal(va(`${A}/index.html?suivi=abc123XYZ`), `${N}/outils/synthesia/suivi.html?suivi=abc123XYZ`);
  assert.equal(va(`${A}/#valider=abc123XYZ`), `${N}/outils/synthesia/suivi.html?valider=abc123XYZ`);
  assert.equal(va(`${A}/v2/index.html#modifier=abc123XYZ`), `${N}/outils/synthesia/suivi.html?modifier=abc123XYZ`);
  assert.equal(va(`${A}/v2/?attestation=${UUID}`), `${N}/outils/synthesia/suivi.html?attestation=${UUID}`);
  assert.equal(va(`${A}/?mise-a-jour=${UUID}`), `${N}/outils/synthesia/suivi.html?mise-a-jour=${UUID}`);
  // priorité de v2/index.html : valider, puis modifier/id, puis suivi, puis attestation
  assert.equal(va(`${A}/?suivi=aaa111&valider=bbb222`), `${N}/outils/synthesia/suivi.html?valider=bbb222`);
  assert.equal(va(`${A}/?attestation=aaa111&suivi=bbb222`), `${N}/outils/synthesia/suivi.html?suivi=bbb222`);
  // jeton illisible : page de suivi sans jeton (elle affiche « demande introuvable »), rien n'est recopié
  assert.equal(va(`${A}/?valider=<script>`), `${N}/outils/synthesia/suivi.html`);
  assert.equal(va(`${A}/?valider=${"a".repeat(101)}`), `${N}/outils/synthesia/suivi.html`);
});

test("intégrations Moodle", () => {
  assert.equal(va(`${A}/?formulaire`), `${N}/outils/synthesia/studio.html?integre`);
  assert.equal(va(`${A}/v2/index.html?formulaire`), `${N}/outils/synthesia/studio.html?integre`);
  assert.equal(va(`${A}/?tableau`), `${N}/outils/synthesia/avancement.html?integre`);
  assert.equal(va(`${A}/v2/index.html?tableau`), `${N}/outils/synthesia/avancement.html?integre`);
  assert.equal(va(`${A}/#formulaire`), `${N}/outils/synthesia/studio.html?integre`);
});

test("formulaires en accès direct", () => {
  assert.equal(va(`${A}/v2/index.html`), `${N}/outils/synthesia/studio.html`);
  assert.equal(va(`${A}/v2/`), `${N}/outils/synthesia/studio.html`);
  assert.equal(va(`${A}/v2`), `${N}/outils/synthesia/studio.html`);
  assert.equal(va(`${A}/v2/syren.html`), `${N}/outils/synthesia/syren.html`);
  assert.equal(va(`${A}/v2/syren.html?admin`), `${N}/outils/synthesia/syren.html?admin`);
  assert.equal(va(`${A}/v2/syren.html?suivi=${UUID}`), `${N}/outils/synthesia/suivi.html?suivi=${UUID}`);
});

test("espace administrateur", () => {
  const adm = `${N}/admin/tableau-de-bord.html?vue=synthesia`;
  assert.equal(va(`${A}/v2/index.html?admin`), adm);
  assert.equal(va(`${A}/index.html?admin`), adm);
  assert.equal(va(`${A}/v2/index.html#admin`), adm);
  assert.equal(va(`${A}/v2/index.html?admin#admin/relances`), adm + "&sous=relances");
  assert.equal(va(`${A}/v2/index.html?admin#admin/mails`), adm + "&sous=courriels");
  assert.equal(va(`${A}/v2/index.html?admin#admin/tableau`), adm + "&sous=avancement");
  assert.equal(va(`${A}/v2/index.html?admin#admin/config`), adm + "&sous=configuration");
  assert.equal(va(`${A}/v2/index.html?admin#admin/ticket/${UUID}`), adm + `&sous=demandes&demande=${UUID}`);
  assert.equal(va(`${A}/v2/index.html?admin#admin/ticket/pas-un-uuid`), adm + "&sous=demandes");
  assert.equal(va(`${A}/v2/index.html?admin#admin/inconnu`), adm);
  for (const p of ["v2/reprise.html", "v2/cles.html", "base.html"])
    assert.equal(va(`${A}/${p}`), adm + "&sous=configuration");
  // lien de connexion ou de récupération Supabase : jamais recopié
  const r = va(`${A}/v2/index.html#access_token=secret&type=recovery`);
  assert.equal(r, adm);
  assert.ok(!r.includes("secret"));
});

test("pages inconnues (404) et casse de l'adresse", () => {
  assert.equal(va(`${A}/`), `${N}/outils/synthesia/index.html`);
  assert.equal(va(`${A}/v2/autre.html`), `${N}/outils/synthesia/index.html`);
  assert.equal(R.correspondance(`${A}/v2/autre.html`).motif, "page inconnue (v2/autre)");
  assert.equal(va(`https://loymaster.github.io/gestionnaire-synthesia/V2/Suivi.html?suivi=${UUID}`), `${N}/outils/synthesia/suivi.html?suivi=${UUID}`);
});

test("toutes les adresses produites restent sur la plateforme", () => {
  const essais = ["/", "/?x=<a>", "/#javascript:alert(1)", "/v2/suivi.html?suivi=a\"b", "//evil.example/", "/v2/index.html?admin#admin/ticket/../../x"];
  for (const e of essais) assert.ok(va(A + e).startsWith(N + "/"), e);
});

test("pages de redirection préparées pour l'ancien dépôt", () => {
  const dossier = join(RACINE, "preparation/redirections-gestionnaire-synthesia/depot");
  const pages = [];
  const parcourir = d => { for (const f of readdirSync(d)) { const c = join(d, f); if (statSync(c).isDirectory()) parcourir(c); else pages.push(c.slice(dossier.length + 1)); } };
  parcourir(dossier);
  for (const attendu of ["index.html", "404.html", "base.html", "v2/index.html", "v2/suivi.html", "v2/syren.html", "v2/reprise.html", "v2/cles.html"])
    assert.ok(pages.includes(attendu), "page manquante : " + attendu);
  for (const p of pages.filter(x => x.endsWith(".html"))) {
    const html = readFileSync(join(dossier, p), "utf8");
    assert.match(html, new RegExp(`<script src="${N.replace(/\./g, "\\.")}/assets/js/synthesia/redirection\\.js\\?v=\\d+[a-z]?" data-lancer></script>`), p);
    assert.match(html, /<meta name="robots" content="noindex">/, p);
    assert.match(html, /id="nouvelle-adresse"/, p);
  }
});
