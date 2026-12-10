// Fonction Edge « annuaire » : seule porte d'accès public à l'annuaire.
//
// POST { action: "lister", code }                     → { contacts }
// POST { action: "lien", code, numeros, champs }      → { url, nombre }
// GET  ?n=1-4,9&c=etp&s=signature                     → fichier .vcf (contacts)
//
// Sans le bon code (table public.annuaire_reglages), rien n'est renvoyé.
// Le lien du QR code est signé : il ne contient pas le code, ne peut pas être
// modifié pour ajouter des contacts, et cesse de fonctionner si le code change.
// Le portable n'est donné que s'il est « diffusable », sauf lien préparé par
// un administrateur connecté qui a choisi d'inclure tous les portables.

import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const URL_PROJET = Deno.env.get("SUPABASE_URL")!;
const CLE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CLE_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const base = () => createClient(URL_PROJET, CLE_SERVICE, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (o: unknown, statut = 200) =>
  new Response(JSON.stringify(o), { status: statut, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Contact = {
  numero: number; type: string; civilite: string | null; prenom: string | null; nom: string;
  service: string | null; fonction: string | null; site: string | null; email: string | null; email2: string | null;
  fixe: string | null; portable: string | null; portable_public: string | null; fax: string | null;
};
const COLONNES = "numero, type, civilite, prenom, nom, service, fonction, site, email, email2, fixe, portable, portable_public, fax";

async function codeActuel(): Promise<string> {
  const { data, error } = await base().from("annuaire_reglages").select("code_acces").eq("id", true).maybeSingle();
  if (error || !data) throw new Error("Réglages de l'annuaire introuvables.");
  return String(data.code_acces);
}
const memeCode = (a: string, b: string) => {
  const x = new TextEncoder().encode(String(a || "").trim().toUpperCase()), y = new TextEncoder().encode(String(b || "").trim().toUpperCase());
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
};
async function signature(code: string, message: string): Promise<string> {
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(CLE_SERVICE + "|" + code.toUpperCase()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(message)));
  return btoa(String.fromCharCode(...s)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 22);
}
// 1,2,3,4,9 → "1-4,9"
function plages(numeros: number[]): string {
  const n = [...new Set(numeros.filter((x) => Number.isInteger(x) && x > 0))].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < n.length; i++) {
    let j = i;
    while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++;
    out.push(j > i ? n[i] + "-" + n[j] : String(n[i]));
    i = j;
  }
  return out.join(",");
}
function depuisPlages(t: string): number[] {
  const n: number[] = [];
  for (const p of String(t || "").split(",")) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(p.trim());
    if (!m) continue;
    const a = +m[1], b = m[2] ? +m[2] : a;
    for (let i = a; i <= b && n.length < 2000; i++) n.push(i);
  }
  return n;
}
const CHAMPS = "edtpxfsl"; // e mail, d 2e mail, t fixe, p portable, x fax, f fonction, s service, l site

function tel(t: string): string {
  const c = t.replace(/[^\d+]/g, "");
  if (/^0\d{9}$/.test(c)) return "+33 " + c[1] + " " + c.slice(2).replace(/(\d{2})(?=\d)/g, "$1 ");
  return t.trim();
}
const ech = (s: string) => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
function vcard(c: Contact, champs: string, tousPortables: boolean): string {
  const L = ["BEGIN:VCARD", "VERSION:3.0"];
  const standard = c.type === "standard";
  const prenom = standard ? "" : (c.prenom || "").trim();
  L.push("N:" + ech(c.nom.trim()) + ";" + ech(prenom) + ";;" + (standard ? "" : ech(c.civilite || "")) + ";");
  L.push("FN:" + ech([prenom, c.nom.trim()].filter(Boolean).join(" ")));
  L.push("ORG:GIP FCIP de l'académie de Reims" + (champs.includes("s") && c.service ? ";" + ech(c.service) : ""));
  if (champs.includes("f") && c.fonction) L.push("TITLE:" + ech(c.fonction));
  if (champs.includes("e") && c.email) L.push("EMAIL;TYPE=INTERNET,WORK:" + c.email.trim());
  if (champs.includes("d") && c.email2) L.push("EMAIL;TYPE=INTERNET:" + c.email2.trim());
  if (champs.includes("t") && c.fixe) L.push("TEL;TYPE=WORK,VOICE:" + tel(c.fixe));
  const port = tousPortables ? c.portable : c.portable_public;
  if (champs.includes("p") && port) L.push("TEL;TYPE=CELL:" + tel(port));
  if (champs.includes("x") && c.fax) L.push("TEL;TYPE=WORK,FAX:" + tel(c.fax));
  if (champs.includes("l") && c.site) L.push("ADR;TYPE=WORK:;;;" + ech(c.site) + ";;;France");
  L.push("CATEGORIES:GIP FCIP", "END:VCARD");
  return L.join("\r\n");
}
async function estAdministrateur(req: Request): Promise<boolean> {
  const auth = req.headers.get("Authorization") || "";
  if (!/^Bearer\s+ey/.test(auth)) return false;
  const sb = createClient(URL_PROJET, CLE_ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return false;
  const { data } = await sb.from("administrateurs").select("user_id").eq("user_id", u.user.id).maybeSingle();
  return !!data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (req.method === "GET") {
      const u = new URL(req.url);
      const n = u.searchParams.get("n") || "", c = (u.searchParams.get("c") || "").replace(new RegExp("[^" + CHAMPS + "]", "g"), ""), a = u.searchParams.get("a") === "1", s = u.searchParams.get("s") || "";
      const code = await codeActuel();
      if (!n || s !== await signature(code, n + "|" + c + "|" + (a ? "1" : "0"))) {
        await attendre(400);
        return new Response("Lien d'annuaire non valable ou périmé : demandez un nouveau QR code.", { status: 403, headers: { ...CORS, "Content-Type": "text/plain; charset=utf-8" } });
      }
      const { data, error } = await base().from("annuaire_contacts").select(COLONNES).in("numero", depuisPlages(n)).order("nom");
      if (error) throw error;
      const corps = (data as Contact[]).map((x) => vcard(x, c, a)).join("\r\n") + "\r\n";
      return new Response(corps, { headers: { ...CORS, "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": 'attachment; filename="contacts-gip-fcip.vcf"', "Cache-Control": "no-store" } });
    }
    if (req.method !== "POST") return json({ erreur: "Méthode non prise en charge." }, 405);
    const corps = await req.json().catch(() => ({}));
    const code = await codeActuel();
    if (!memeCode(corps.code, code)) { await attendre(700); return json({ erreur: "Code d'accès incorrect." }, 401); }
    if (corps.action === "lister") {
      const { data, error } = await base().from("annuaire_contacts").select(COLONNES).order("nom");
      if (error) throw error;
      const contacts = (data as Contact[]).map(({ portable_public, portable: _p, ...x }) => ({ ...x, portable: portable_public }));
      return json({ contacts });
    }
    if (corps.action === "lien") {
      const n = plages(Array.isArray(corps.numeros) ? corps.numeros.map(Number) : []);
      if (!n) return json({ erreur: "Aucun contact choisi." }, 400);
      const c = String(corps.champs || "").replace(new RegExp("[^" + CHAMPS + "]", "g"), "");
      const a = corps.tousPortables === true && await estAdministrateur(req);
      const s = await signature(code, n + "|" + c + "|" + (a ? "1" : "0"));
      const url = URL_PROJET + "/functions/v1/annuaire?n=" + encodeURIComponent(n) + "&c=" + c + (a ? "&a=1" : "") + "&s=" + s;
      return json({ url, tousPortables: a });
    }
    return json({ erreur: "Action inconnue." }, 400);
  } catch (e) {
    console.error(e);
    return json({ erreur: "Annuaire indisponible pour le moment." }, 500);
  }
});
