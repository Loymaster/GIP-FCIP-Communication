// Annuaire : choisir des contacts, puis les mettre dans un téléphone (QR code,
// fichier .vcf) ou les imprimer. Les contacts restent dans Supabase : la page
// ne les reçoit qu'après vérification du code par la fonction Edge « annuaire »,
// et ne les garde qu'en mémoire (rien dans le stockage du navigateur).
// Un administrateur connecté lit et modifie directement la table.

import { SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, SUPABASE_JS } from "./config.js?v=20261211n";

const DEMO = !SUPABASE_URL;
const FONCTION = SUPABASE_URL + "/functions/v1/annuaire";
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const plur = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);

const CHAMPS = [
  { cle: "email", code: "e", lib: "Mail", def: true },
  { cle: "email2", code: "d", lib: "Deuxième mail", def: true },
  { cle: "fixe", code: "t", lib: "Fixe", def: true },
  { cle: "portable", code: "p", lib: "Portable", def: true },
  { cle: "fax", code: "x", lib: "Fax", def: false },
  { cle: "fonction", code: "f", lib: "Fonction", def: true },
  { cle: "service", code: "s", lib: "Service", def: true },
  { cle: "site", code: "l", lib: "Site", def: false }
];
const E = {
  code: "", contacts: [], admin: false, client: null,
  filtres: { q: "", type: "", service: new Set(), fonction: new Set(), site: new Set() },
  tri: "nom", choisis: new Set(), champs: new Set(CHAMPS.filter(c => c.def).map(c => c.cle)),
  lien: null, lienCle: "", tousPortables: false
};
let demo = null;

/* ---------- accès aux données ---------- */
async function client() {
  if (DEMO) return null;
  if (!E.client) {
    const { createClient } = await import(SUPABASE_JS);
    E.client = createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "gipfcip-com-auth" } });
  }
  return E.client;
}
async function sessionAdmin() {
  if (DEMO) return sessionStorage.getItem("gipfcip-com-demo-admin") === "1";
  try {
    const sb = await client();
    const { data } = await sb.auth.getSession();
    if (!data.session) return false;
    const r = await sb.from("administrateurs").select("user_id").eq("user_id", data.session.user.id).maybeSingle();
    return !!r.data;
  } catch (e) { return false; }
}
async function appel(corps, auth) {
  const h = { "Content-Type": "application/json" };
  if (auth) { const sb = await client(); const { data } = await sb.auth.getSession(); if (data.session) h.Authorization = "Bearer " + data.session.access_token; }
  const r = await fetch(FONCTION, { method: "POST", headers: h, body: JSON.stringify(corps) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.erreur || "Annuaire indisponible."); e.statut = r.status; throw e; }
  return j;
}
async function chargerAvecCode(code) {
  if (DEMO) {
    await new Promise(r => setTimeout(r, 250));
    if (code.trim().toUpperCase() !== "GIPREIMS") { const e = new Error("Code d'accès incorrect."); e.statut = 401; throw e; }
    if (!demo) demo = (await import("./annuaire-demo.js?v=20261211n")).CONTACTS_DEMO;
    return demo.map(c => ({ ...c, portable: c.portable_diffusable ? c.portable : null }));
  }
  return (await appel({ action: "lister", code })).contacts;
}
async function chargerAdmin() {
  if (DEMO) { if (!demo) demo = (await import("./annuaire-demo.js?v=20261211n")).CONTACTS_DEMO; return demo.map(c => ({ ...c })); }
  const sb = await client();
  const { data, error } = await sb.from("annuaire_contacts").select("id, numero, type, civilite, prenom, nom, service, fonction, site, email, email2, fixe, portable, fax, portable_diffusable, fictif").order("nom");
  if (error) throw error;
  return data;
}

/* ---------- entrée ---------- */
async function demarrer() {
  if (DEMO) $("bandeau-demo").hidden = false;
  E.admin = await sessionAdmin();
  if (E.admin) {
    try { E.contacts = await chargerAdmin(); ouvrirAnnuaire(); return; } catch (e) { console.error(e); E.admin = false; }
  }
  const memo = sessionStorage.getItem("gipfcip-annuaire-code");
  if (memo) { try { E.contacts = await chargerAvecCode(memo); E.code = memo; ouvrirAnnuaire(); return; } catch (e) { sessionStorage.removeItem("gipfcip-annuaire-code"); } }
  $("verrou").hidden = false; $("code").focus();
}
// Mesure d'usage anonyme (assets/js/mesure.js) : jamais un nom, un code ni un texte recherché.
const mesure = (...a) => { if (window.gipMesure) window.gipMesure(...a); };

$("form-code").addEventListener("submit", async ev => {
  ev.preventDefault();
  const code = $("code").value.trim(), err = $("code-erreur"), b = $("code-ok");
  err.hidden = true; b.disabled = true; b.textContent = "Vérification…";
  try {
    E.contacts = await chargerAvecCode(code); E.code = code.toUpperCase();
    sessionStorage.setItem("gipfcip-annuaire-code", E.code);
    $("verrou").hidden = true; ouvrirAnnuaire();
    mesure("acces_ouvert");
  } catch (e) {
    mesure(e.statut === 401 ? "code_refuse" : "annuaire_indisponible");
    err.textContent = e.statut === 401 ? "Code incorrect. Vérifiez-le auprès du service communication." : "L'annuaire ne répond pas. Réessayez dans un instant.";
    err.hidden = false; $("code").select();
  } finally { b.disabled = false; b.textContent = "Ouvrir l'annuaire"; }
});
function ouvrirAnnuaire() {
  $("verrou").hidden = true; $("annuaire").hidden = false;
  $("admin-barre").hidden = !E.admin; $("opt-portables").hidden = !E.admin;
  rendreDonnees(); rendreTout();
}

/* ---------- filtres et liste ---------- */
const nomComplet = c => [c.type === "standard" ? "" : c.prenom, c.nom].filter(Boolean).join(" ");
const initiales = c => c.type === "standard" ? "☎" : ((c.prenom || "").charAt(0) + (c.nom || "").charAt(0)).toUpperCase();
function correspond(c, sauf) {
  const f = E.filtres;
  if (f.type && c.type !== f.type) return false;
  if (sauf !== "service" && f.service.size && !f.service.has(c.service || "")) return false;
  if (sauf !== "fonction" && f.fonction.size && !f.fonction.has(c.fonction || "")) return false;
  if (sauf !== "site" && f.site.size && !f.site.has(c.site || "")) return false;
  if (f.q) { const t = norm([c.prenom, c.nom, c.service, c.fonction, c.site, c.email, c.email2].join(" ")); if (!norm(f.q).split(/\s+/).every(m => t.includes(m))) return false; }
  return true;
}
const visibles = () => E.contacts.filter(c => correspond(c)).sort(comparer);
function comparer(a, b) {
  const k = E.tri, cle = c => norm(c.type === "standard" ? c.nom : (c.nom + " " + (c.prenom || "")));
  if (k !== "nom") { const d = norm(a[k]).localeCompare(norm(b[k])); if (d) return d; }
  if (a.type !== b.type) return a.type === "standard" ? -1 : 1;
  return cle(a).localeCompare(cle(b));
}
const ouverts = {};
function rendrePuces(id, cle) {
  const z = $(id); z.textContent = "";
  const comptes = new Map();
  E.contacts.forEach(c => { if (!c[cle]) return; if (!comptes.has(c[cle])) comptes.set(c[cle], 0); if (correspond(c, cle)) comptes.set(c[cle], comptes.get(c[cle]) + 1); });
  const valeurs = [...comptes.keys()].sort((a, b) => (!comptes.get(a)) - (!comptes.get(b)) || norm(a).localeCompare(norm(b)));
  const max = 8, tout = ouverts[id] || valeurs.length <= max + 2;
  const actifs = E.filtres[cle];
  valeurs.filter((v, i) => tout || i < max || actifs.has(v)).forEach(v => {
    const n = comptes.get(v), on = actifs.has(v);
    const b = document.createElement("button");
    b.type = "button"; b.className = "puce"; b.setAttribute("aria-pressed", on); b.disabled = !n && !on; b.title = v;
    b.innerHTML = "<span>" + esc(v) + "</span><i>" + n + "</i>";
    b.onclick = () => { on ? actifs.delete(v) : actifs.add(v); rendreTout(); };
    z.append(b);
  });
  if (!tout) { const p = document.createElement("button"); p.type = "button"; p.className = "plus-puces"; p.textContent = "+ " + (valeurs.length - max) + " autres"; p.onclick = () => { ouverts[id] = true; rendrePuces(id, cle); }; z.append(p); }
}
const ICONES = {
  voir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>',
  email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>',
  fixe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  portable: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>',
  fax: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="9" rx="2"/><path d="M7 15h10v6H7z"/></svg>'
};
function rendreListe() {
  const L = visibles(), z = $("contacts");
  z.textContent = "";
  if (!L.length) { z.innerHTML = '<li class="vide">Aucun contact ne correspond.</li>'; }
  const frag = document.createDocumentFragment();
  L.forEach(c => {
    const li = document.createElement("li");
    const on = E.choisis.has(c.numero);
    li.className = "contact" + (on ? " choisi" : "");
    const sous = [c.fonction, c.service, c.site].filter(Boolean).map((x, i) => i === 1 ? "<b>" + esc(x) + "</b>" : esc(x)).join(" · ");
    const ic = ["email", "fixe", "portable", "fax"].filter(k => c[k]).map(k => '<span class="ic" title="' + { email: "Mail", fixe: "Fixe", portable: "Portable", fax: "Fax" }[k] + '">' + ICONES[k] + "</span>").join("");
    const libre = c.portable && E.admin && !c.portable_diffusable ? ' title="Portable non diffusable"' : "";
    li.innerHTML = '<input type="checkbox" aria-label="Choisir ' + esc(nomComplet(c)) + '"' + (on ? " checked" : "") + '><span class="avatar' + (c.type === "standard" ? " standard" : "") + '" aria-hidden="true">' + esc(initiales(c)) + '</span>'
      + '<span class="contact-txt"><span class="contact-nom">' + esc(nomComplet(c)) + (c.fictif && E.admin ? ' <small style="color:#8A5300">(fictif)</small>' : "") + '</span><span class="contact-sous">' + sous + "</span></span>"
      + '<span class="contact-icones"' + libre + ">" + ic + (E.admin ? '<button type="button" class="modifier">Modifier</button>' : "") + "</span>"
      + '<button type="button" class="voir" title="Voir la fiche" aria-label="Voir la fiche de ' + esc(nomComplet(c)) + '">' + ICONES.voir + "</button>";
    const cb = li.querySelector("input");
    const basculer = () => { if (E.choisis.has(c.numero)) E.choisis.delete(c.numero); else E.choisis.add(c.numero); li.classList.toggle("choisi", E.choisis.has(c.numero)); cb.checked = E.choisis.has(c.numero); majSelection(); };
    li.addEventListener("click", ev => { if (ev.target.closest(".modifier")) { ouvrirFiche(c); return; } if (ev.target.closest(".voir")) { voirContact(c); return; } if (ev.target === cb) { basculer(); return; } basculer(); });
    cb.addEventListener("click", ev => ev.stopPropagation());
    cb.addEventListener("change", () => { if (cb.checked !== E.choisis.has(c.numero)) basculer(); });
    frag.append(li);
  });
  z.append(frag);
  $("compte").textContent = plur(L.length, "contact") + (L.length !== E.contacts.length ? " sur " + E.contacts.length : "");
  majTout(L);
}
function majTout(L) {
  L = L || visibles();
  const n = L.filter(c => E.choisis.has(c.numero)).length, t = $("tout");
  t.checked = L.length > 0 && n === L.length; t.indeterminate = n > 0 && n < L.length;
  $("tout-libelle").textContent = t.checked ? "Tout désélectionner" : (filtreActif() ? "Sélectionner les " + L.length : "Tout sélectionner");
  t.disabled = !L.length;
}
const filtreActif = () => { const f = E.filtres; return !!(f.q || f.type || f.service.size || f.fonction.size || f.site.size); };
function rendreTout() {
  rendrePuces("f-service", "service"); rendrePuces("f-fonction", "fonction"); rendrePuces("f-site", "site");
  document.querySelectorAll("#f-type button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === E.filtres.type));
  $("raz").hidden = !filtreActif();
  rendreListe(); majSelection();
  rendreListesSaisie();
}
$("recherche").addEventListener("input", e => { E.filtres.q = e.target.value; rendreTout(); if (e.target.value.trim()) mesure("recherche", null, null, { attente: 2500 }); });
document.querySelectorAll("#f-type button").forEach(b => b.addEventListener("click", () => { E.filtres.type = b.dataset.v; rendreTout(); }));
$("raz").addEventListener("click", () => { const f = E.filtres; f.q = ""; f.type = ""; f.service.clear(); f.fonction.clear(); f.site.clear(); $("recherche").value = ""; rendreTout(); });
$("tri").addEventListener("change", e => { E.tri = e.target.value; rendreListe(); });
$("tout").addEventListener("change", e => { const L = visibles(); L.forEach(c => e.target.checked ? E.choisis.add(c.numero) : E.choisis.delete(c.numero)); rendreListe(); majSelection(); });
$("vider").addEventListener("click", () => { E.choisis.clear(); rendreListe(); majSelection(); });

/* ---------- sélection, données, QR ---------- */
const selection = () => E.contacts.filter(c => E.choisis.has(c.numero)).sort(comparer);
function rendreDonnees() {
  const z = $("donnees"); z.textContent = "";
  CHAMPS.forEach(ch => {
    const l = document.createElement("label"); l.dataset.cle = ch.cle;
    l.innerHTML = '<input type="checkbox"' + (E.champs.has(ch.cle) ? " checked" : "") + "> " + ch.lib + " <i></i>";
    l.querySelector("input").addEventListener("change", e => { e.target.checked ? E.champs.add(ch.cle) : E.champs.delete(ch.cle); majSelection(); });
    z.append(l);
  });
  $("tous-portables").addEventListener("change", e => { E.tousPortables = e.target.checked; majSelection(); });
}
const portableDe = c => (E.admin && !E.tousPortables && !c.portable_diffusable) ? null : c.portable;
function majSelection() {
  const S = selection(), n = S.length;
  $("nb-sel").textContent = n; $("vider").hidden = !n;
  $("panier-mobile-txt").textContent = plur(n, "contact choisi", "contacts choisis");
  document.querySelectorAll("#donnees label").forEach(l => {
    const k = l.dataset.cle, m = S.filter(c => (k === "portable" ? portableDe(c) : c[k])).length;
    l.querySelector("i").textContent = n ? m + "/" + n : "";
    l.classList.toggle("vide-donnee", !!n && !m);
  });
  $("imprimer").disabled = !n; $("vcf").disabled = !n;
  majQr();
}
let tQr = null, jetonQr = 0;
function majQr() {
  const S = selection();
  clearTimeout(tQr); $("qr-erreur").hidden = true;
  if (!S.length) { $("qr").hidden = true; $("qr-vide").hidden = false; E.lien = null; return; }
  $("qr-vide").hidden = true; $("qr").hidden = false; $("qr").classList.add("attente");
  tQr = setTimeout(async () => {
    const j = ++jetonQr;
    try {
      const lien = await lienSelection(S);
      if (j !== jetonQr) return;
      $("qr-image").innerHTML = qrSvg(lien);
      mesure("qr_selection", null, S.length, { attente: 4000 });
      $("qr").classList.remove("attente");
      $("qr-legende").innerHTML = "Scannez avec l'appareil photo pour ajouter <b>" + plur(S.length, "contact") + "</b> à votre téléphone.";
    } catch (e) {
      if (j !== jetonQr) return;
      $("qr").hidden = true; $("qr-erreur").textContent = e.statut === 401 ? "Le code d'accès a changé : rechargez la page." : "QR code indisponible pour le moment."; $("qr-erreur").hidden = false;
    }
  }, 350);
}
const codesChamps = () => CHAMPS.filter(c => E.champs.has(c.cle)).map(c => c.code).join("");
async function lienSelection(S) {
  const numeros = S.map(c => c.numero), champs = codesChamps(), tous = E.admin && E.tousPortables;
  const cle = numeros.join(",") + "|" + champs + "|" + tous;
  if (E.lien && E.lienCle === cle) return E.lien;
  let url;
  if (DEMO) url = location.origin + "/demo-annuaire.vcf?n=" + numeros.join(",") + "&c=" + champs;
  else if (E.admin) {
    // un administrateur n'a pas besoin du code : il le lit dans la base
    const sb = await client(); const r = await sb.from("annuaire_reglages").select("code_acces").maybeSingle();
    url = (await appel({ action: "lien", code: r.data && r.data.code_acces, numeros, champs, tousPortables: tous }, true)).url;
  } else url = (await appel({ action: "lien", code: E.code, numeros, champs })).url;
  E.lien = url; E.lienCle = cle; return url;
}
function qrSvg(texte, marge = 2) {
  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
  const q = qrcode(0, "M"); q.addData(texte, "Byte"); q.make();
  const n = q.getModuleCount(), t = n + 2 * marge; let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += "M" + (c + marge) + " " + (r + marge) + "h1v1h-1z";
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + " " + t + '" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="' + t + '" height="' + t + '" fill="#fff"/><path d="' + d + '" fill="#1A2444"/></svg>';
}

/* ---------- vCard (fichier .vcf et QR individuels) ---------- */
function tel(t) { const c = String(t || "").replace(/[^\d+]/g, ""); return /^0\d{9}$/.test(c) ? "+33 " + c[1] + " " + c.slice(2).replace(/(\d{2})(?=\d)/g, "$1 ") : String(t || "").trim(); }
const ech = s => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
function vcard(c, k = E.champs, portable = portableDe(c)) {
  const std = c.type === "standard", prenom = std ? "" : (c.prenom || "").trim();
  const L = ["BEGIN:VCARD", "VERSION:3.0", "N:" + ech(c.nom.trim()) + ";" + ech(prenom) + ";;" + (std ? "" : ech(c.civilite || "")) + ";", "FN:" + ech(nomComplet(c)),
    "ORG:GIP FCIP de l'académie de Reims" + (k.has("service") && c.service ? ";" + ech(c.service) : "")];
  if (k.has("fonction") && c.fonction) L.push("TITLE:" + ech(c.fonction));
  if (k.has("email") && c.email) L.push("EMAIL;TYPE=INTERNET,WORK:" + c.email.trim());
  if (k.has("email2") && c.email2) L.push("EMAIL;TYPE=INTERNET:" + c.email2.trim());
  if (k.has("fixe") && c.fixe) L.push("TEL;TYPE=WORK,VOICE:" + tel(c.fixe));
  if (k.has("portable") && portable) L.push("TEL;TYPE=CELL:" + tel(portable));
  if (k.has("fax") && c.fax) L.push("TEL;TYPE=WORK,FAX:" + tel(c.fax));
  if (k.has("site") && c.site) L.push("ADR;TYPE=WORK:;;;" + ech(c.site) + ";;;France");
  L.push("CATEGORIES:GIP FCIP", "END:VCARD");
  return L.join("\r\n");
}
$("vcf").addEventListener("click", () => {
  const S = selection(); if (!S.length) return;
  mesure("telechargement", "vcf sélection", S.length);
  telecharger(S.map(c => vcard(c)).join("\r\n") + "\r\n", "contacts-gip-fcip.vcf");
  toast(plur(S.length, "contact") + " dans le fichier : ouvrez-le sur le téléphone ou envoyez-le par mail.");
});

/* ---------- téléchargement ---------- */
// Le lien est placé dans la fenêtre ouverte s'il y en a une : hors d'elle, la page est inerte
// (fenêtre modale) et certains navigateurs ignorent alors le clic.
function telecharger(texte, nom) {
  const url = URL.createObjectURL(new File([texte], nom, { type: "text/vcard;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = nom; a.rel = "noopener"; a.hidden = true;
  (document.querySelector("dialog[open]") || document.body).append(a);
  a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 60000);
}

/* ---------- fiche d'un contact ---------- */
let vu = null;
function voirContact(c) {
  mesure("fiche_vue");
  vu = c;
  $("voir-avatar").textContent = initiales(c); $("voir-avatar").className = "avatar grand" + (c.type === "standard" ? " standard" : "");
  $("voir-nom").textContent = nomComplet(c);
  $("voir-sous").textContent = [c.type === "standard" ? "" : c.civilite, c.fonction].filter(Boolean).join(" · ");
  const lien = (v, k) => k === "email" || k === "email2" ? '<a href="mailto:' + esc(v) + '">' + esc(v) + "</a>" : (k === "fixe" || k === "portable") ? '<a href="tel:' + esc(tel(v).replace(/\s/g, "")) + '">' + esc(v) + "</a>" : esc(v);
  const L = [["Service", c.service, "service"], ["Site", c.site, "site"], ["Mail", c.email, "email"], ["Deuxième mail", c.email2, "email2"], ["Fixe", c.fixe, "fixe"], ["Portable", c.portable, "portable"], ["Fax", c.fax, "fax"]].filter(l => l[1]);
  $("voir-infos").innerHTML = L.length ? L.map(([lib, v, k]) => "<dt>" + lib + "</dt><dd>" + lien(v, k) + (k === "portable" && E.admin && !c.portable_diffusable ? "<small>non diffusable</small>" : "") + "</dd>").join("") : "<dt>Aucune information</dt><dd></dd>";
  $("voir-qr").hidden = true; $("voir-qr-btn").textContent = "QR code";
  $("voir-modifier").hidden = !E.admin;
  majVoirChoix();
  if (!$("d-voir").open) $("d-voir").showModal();
}
const TOUT = new Set(CHAMPS.map(ch => ch.cle));
function majVoirChoix() { const on = vu && E.choisis.has(vu.numero); $("voir-choisir").textContent = on ? "Retirer de la sélection" : "Ajouter à la sélection"; $("voir-choisir").classList.toggle("secondaire", !!on); }
$("voir-fermer").addEventListener("click", () => $("d-voir").close());
$("voir-choisir").addEventListener("click", () => { if (!vu) return; E.choisis.has(vu.numero) ? E.choisis.delete(vu.numero) : E.choisis.add(vu.numero); rendreListe(); majSelection(); majVoirChoix(); });
$("voir-modifier").addEventListener("click", () => { const c = vu; $("d-voir").close(); ouvrirFiche(c); });
$("voir-qr-btn").addEventListener("click", () => {
  const z = $("voir-qr"), ouvrir = z.hidden;
  if (ouvrir) { $("voir-qr-image").innerHTML = qrSvg(vcard(vu, TOUT, vu.portable)); mesure("qr_contact"); }
  z.hidden = !ouvrir; $("voir-qr-btn").textContent = ouvrir ? "Masquer le QR code" : "QR code";
});
$("voir-vcf").addEventListener("click", () => {
  if (!vu) return;
  mesure("telechargement", "vcf contact", 1);
  telecharger(vcard(vu, TOUT, vu.portable) + "\r\n", (nomComplet(vu).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "contact") + ".vcf");
});

/* ---------- impression ---------- */
$("imprimer").addEventListener("click", () => $("d-impression").showModal());
$("d-impression").addEventListener("close", async () => {
  if ($("d-impression").returnValue !== "ok") return;
  const S = selection(), mode = document.querySelector('input[name="imp"]:checked').value, titre = $("imp-titre").value.trim() || "Annuaire GIP FCIP";
  const date = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const tete = '<div class="imp-tete"><img src="../../assets/img/bloc-republique-francaise.svg" alt=""><img src="../../assets/img/gip-fcip.svg" alt=""></div><div class="imp-titre">' + esc(titre) + '</div><div class="imp-date">' + plur(S.length, "contact") + " · " + date + "</div>";
  let corps = "";
  const colonnes = () => [["Nom", c => nomComplet(c)]].concat(CHAMPS.filter(ch => E.champs.has(ch.cle)).map(ch => [ch.lib, c => ch.cle === "portable" ? portableDe(c) : c[ch.cle]]));
  const tableau = cls => { const cols = colonnes(); return '<table class="imp-liste' + cls + '"><thead><tr>' + cols.map(c => "<th>" + c[0] + "</th>").join("") + "</tr></thead><tbody>" + S.map(c => "<tr>" + cols.map(k => "<td>" + esc(k[1](c) || "") + "</td>").join("") + "</tr>").join("") + "</tbody></table>"; };
  if (mode === "simple") corps = tableau(" sans-qr");
  else if (mode === "fiches") {
    corps = '<div class="imp-fiches">' + S.map(c => {
      const sous = ["fonction", "service", "site"].filter(k => E.champs.has(k) && c[k]).map(k => esc(c[k])).join(" · ");
      const lignes = CHAMPS.filter(ch => E.champs.has(ch.cle) && !["fonction", "service", "site"].includes(ch.cle)).map(ch => [ch.lib, ch.cle === "portable" ? portableDe(c) : c[ch.cle]]).filter(l => l[1]);
      return '<div class="imp-fiche"><b>' + esc(nomComplet(c)) + "</b>" + (sous ? '<span class="s">' + sous + "</span>" : "") + "<table>" + lignes.map(l => "<tr><th>" + l[0] + "</th><td>" + esc(l[1]) + "</td></tr>").join("") + "</table></div>";
    }).join("") + "</div>";
  } else if (mode === "cartes") {
    corps = '<div class="imp-cartes">' + S.map(c => '<div class="imp-carte">' + qrSvg(vcard(c), 1) + "<b>" + esc(nomComplet(c)) + "</b><span>" + esc([c.fonction, c.service].filter(Boolean).join(" · ")) + "</span></div>").join("") + "</div>";
  } else {
    let lien; try { lien = await lienSelection(S); } catch (e) { toast("QR code indisponible : impression annulée."); return; }
    corps = '<div class="imp-qr">' + qrSvg(lien) + "<div><p><b>Scannez ce QR code</b> avec l'appareil photo de votre téléphone pour ajouter " + plur(S.length, "contact") + " à votre carnet d'adresses.</p><p>Sur iPhone, touchez « Ajouter tous les contacts ». Sur Android, ouvrez le fichier téléchargé.</p></div></div>"
      + tableau("");
  }
  $("impression").innerHTML = tete + corps;
  mesure("impression", mode, S.length);
  const imgs = [...$("impression").querySelectorAll("img")];
  await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  window.print();
});
addEventListener("afterprint", () => { $("impression").innerHTML = ""; });

/* ---------- panneau sur téléphone ---------- */
$("panier-mobile").addEventListener("click", () => $("panier").classList.toggle("ouvert"));
$("filtres-bascule").addEventListener("click", e => { const o = document.querySelector(".filtres").classList.toggle("ouvert"); e.target.setAttribute("aria-expanded", o); e.target.textContent = o ? "Masquer les filtres" : "Afficher les filtres"; });

/* ---------- administration ---------- */
const CHAMPS_FICHE = ["civilite", "prenom", "nom", "service", "fonction", "site", "email", "email2", "fixe", "portable", "fax"];
let ficheCourante = null, typeFiche = "personne";
function rendreListesSaisie() {
  if (!E.admin) return;
  [["l-services", "service"], ["l-fonctions", "fonction"], ["l-sites", "site"]].forEach(([id, k]) => {
    $(id).innerHTML = [...new Set(E.contacts.map(c => c[k]).filter(Boolean))].sort().map(v => '<option value="' + esc(v) + '">').join("");
  });
}
function choisirTypeFiche(t) { typeFiche = t; document.querySelectorAll("#fiche-type button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === t)); $("d-fiche").classList.toggle("standard", t === "standard"); $("lib-nom").textContent = t === "standard" ? "Libellé (ex. Standard CAFOC)" : "Nom"; }
document.querySelectorAll("#fiche-type button").forEach(b => b.addEventListener("click", () => choisirTypeFiche(b.dataset.v)));
function ouvrirFiche(c) {
  ficheCourante = c || null;
  const f = $("form-fiche");
  CHAMPS_FICHE.forEach(k => { f.elements[k].value = c ? (c[k] || "") : ""; });
  f.elements.portable_diffusable.checked = !!(c && c.portable_diffusable);
  choisirTypeFiche(c ? c.type : "personne");
  $("fiche-titre").textContent = c ? "Modifier " + nomComplet(c) : "Nouveau contact";
  $("fiche-suppr").hidden = !c; $("fiche-erreur").hidden = true;
  $("fiche-suppr").textContent = "Supprimer"; delete $("fiche-suppr").dataset.arme;
  $("d-fiche").showModal(); f.elements[c ? "nom" : (typeFiche === "standard" ? "nom" : "prenom")].focus();
}
$("a-ajouter").addEventListener("click", () => ouvrirFiche(null));
$("form-fiche").addEventListener("submit", async ev => {
  ev.preventDefault();
  const f = ev.target, v = { type: typeFiche, portable_diffusable: f.elements.portable_diffusable.checked };
  CHAMPS_FICHE.forEach(k => { const x = f.elements[k].value.trim(); v[k] = x || null; });
  if (typeFiche === "standard") { v.civilite = null; v.prenom = null; }
  if (!v.nom) { $("fiche-erreur").textContent = "Le nom est obligatoire."; $("fiche-erreur").hidden = false; return; }
  try { await enregistrer(ficheCourante, v); $("d-fiche").close(); toast(ficheCourante ? "Contact modifié." : "Contact ajouté."); }
  catch (e) { $("fiche-erreur").textContent = "Enregistrement impossible : " + (e.message || e); $("fiche-erreur").hidden = false; }
});
$("fiche-suppr").addEventListener("click", async () => {
  const b = $("fiche-suppr");
  if (!b.dataset.arme) { b.dataset.arme = "1"; b.textContent = "Confirmer la suppression"; return; }
  try { await supprimer(ficheCourante); $("d-fiche").close(); toast("Contact supprimé."); }
  catch (e) { $("fiche-erreur").textContent = "Suppression impossible : " + (e.message || e); $("fiche-erreur").hidden = false; }
});
async function enregistrer(c, v) {
  if (DEMO) {
    if (c) Object.assign(c, v); else E.contacts.push(Object.assign({ id: "demo-" + Date.now(), numero: Math.max(0, ...E.contacts.map(x => x.numero)) + 1 }, v));
  } else {
    const sb = await client();
    const r = c ? await sb.from("annuaire_contacts").update(v).eq("id", c.id).select().single() : await sb.from("annuaire_contacts").insert(v).select().single();
    if (r.error) throw r.error;
    if (c) Object.assign(c, r.data); else E.contacts.push(r.data);
  }
  E.lien = null; rendreTout();
}
async function supprimer(c) {
  if (!DEMO) { const sb = await client(); const r = await sb.from("annuaire_contacts").delete().eq("id", c.id); if (r.error) throw r.error; }
  E.contacts = E.contacts.filter(x => x !== c); E.choisis.delete(c.numero); E.lien = null; rendreTout();
}

// import d'un tableur : colonnes reconnues par leur titre
const TITRES = { type: ["type"], civilite: ["civilite", "civ"], prenom: ["prenom"], nom: ["nom", "libelle"], service: ["service"], fonction: ["fonction", "metier", "poste"], site: ["site", "ville", "lieu"],
  email: ["mail", "email", "courriel", "mail 1", "email 1"], email2: ["mail 2", "email 2", "deuxieme mail", "second mail", "autre mail"], fixe: ["fixe", "telephone", "tel", "telephone fixe", "ligne directe"], portable: ["portable", "mobile", "telephone portable"], fax: ["fax", "telecopie"], portable_diffusable: ["portable diffusable", "diffusable"] };
let lignesImport = [];
function lireLignes(rangs) {
  if (!rangs.length) return [];
  const tete = rangs[0].map(t => norm(t).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim());
  const idx = {}; for (const k in TITRES) { const i = tete.findIndex(t => TITRES[k].includes(t)); if (i >= 0) idx[k] = i; }
  if (idx.nom == null) return null;
  return rangs.slice(1).map(r => {
    const v = {}; for (const k in idx) v[k] = String(r[idx[k]] == null ? "" : r[idx[k]]).trim() || null;
    v.type = /standard|accueil/i.test(v.type || "") ? "standard" : "personne";
    v.civilite = /^m(me|adame)/i.test(v.civilite || "") ? "Mme" : /^m(\.|onsieur)?$/i.test(v.civilite || "") ? "M." : null;
    v.portable_diffusable = /^(oui|o|x|1|vrai|true|yes)$/i.test(v.portable_diffusable || "");
    return v;
  }).filter(v => v.nom);
}
function bilanImport(L) {
  lignesImport = L || [];
  $("imp-bilan").textContent = L === null ? "Colonne « Nom » introuvable : vérifiez la première ligne (titres des colonnes)." : L.length ? plur(L.length, "contact prêt", "contacts prêts") + " à être ajouté" + (L.length > 1 ? "s." : ".") : "";
  $("imp-ajouter").disabled = !lignesImport.length; $("imp-ajouter").textContent = lignesImport.length ? "Ajouter " + plur(lignesImport.length, "contact") : "Ajouter";
}
$("a-importer").addEventListener("click", () => { $("imp-texte").value = ""; bilanImport([]); $("d-import").showModal(); });
$("imp-texte").addEventListener("input", e => bilanImport(lireLignes(e.target.value.replace(/\r/g, "").split("\n").filter(l => l.trim()).map(l => l.split("\t")))));
$("imp-fichier-btn").addEventListener("click", () => $("imp-fichier").click());
$("imp-fichier").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    if (!window.XLSX) await new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "../../assets/vendor/xlsx-0.18.5.full.min.js"; s.onload = ok; s.onerror = ko; document.head.append(s); });
    const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
    bilanImport(lireLignes(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" })));
  } catch (err) { $("imp-bilan").textContent = "Ce fichier n'a pas pu être lu."; }
});
$("imp-ajouter").addEventListener("click", async () => {
  const b = $("imp-ajouter"); b.disabled = true;
  try {
    if (DEMO) lignesImport.forEach(v => E.contacts.push(Object.assign({ id: "demo-" + Math.random(), numero: Math.max(0, ...E.contacts.map(x => x.numero)) + 1 }, v)));
    else { const sb = await client(); const r = await sb.from("annuaire_contacts").insert(lignesImport).select(); if (r.error) throw r.error; E.contacts.push(...r.data); }
    $("d-import").close(); toast(plur(lignesImport.length, "contact ajouté", "contacts ajoutés") + "."); E.lien = null; rendreTout();
  } catch (err) { $("imp-bilan").textContent = "Import impossible : " + (err.message || err); b.disabled = false; }
});

// code d'accès
$("a-code").addEventListener("click", async () => {
  $("code2-erreur").hidden = true; $("code-nouveau").value = "";
  if (DEMO) $("code-actuel").value = "GIPREIMS";
  else { const sb = await client(); const r = await sb.from("annuaire_reglages").select("code_acces").maybeSingle(); $("code-actuel").value = r.data ? r.data.code_acces : "?"; }
  $("d-code").showModal(); $("code-nouveau").focus();
});
$("code-changer").addEventListener("click", async () => {
  const v = $("code-nouveau").value.trim().toUpperCase(), err = $("code2-erreur");
  if (!/^[A-Z0-9]{4,32}$/.test(v)) { err.textContent = "4 à 32 lettres ou chiffres, sans espace."; err.hidden = false; return; }
  try {
    if (!DEMO) { const sb = await client(); const r = await sb.from("annuaire_reglages").update({ code_acces: v, modifie_le: new Date().toISOString() }).eq("id", true).select(); if (r.error) throw r.error; if (!r.data || !r.data.length) throw new Error("droits insuffisants"); }
    $("code-actuel").value = v; E.lien = null; majQr(); toast("Nouveau code : " + v + ". Les anciens QR codes ne fonctionnent plus.");
    $("d-code").close();
  } catch (e) { err.textContent = "Changement impossible : " + (e.message || e); err.hidden = false; }
});

let tToast = null;
function toast(t) { const z = $("toast"); z.textContent = t; z.hidden = false; clearTimeout(tToast); tToast = setTimeout(() => { z.hidden = true; }, 5000); }

demarrer();
