// Fonction Edge « synthesia-reprise » : copie les données de l'ancien Gestionnaire Synthesia
// (projet ybrivfxiepaabpjdnido, fonction temporaire export-bascule) dans le schéma synthesia
// de la plateforme, puis les pièces jointes dans le compartiment synthesia-pieces (mêmes chemins).
// Rejouable : chaque passage remplace tout le contenu repris (resynchronisation le jour J).
// Protégée par le jeton rangé dans le coffre (synthesia_jeton_reprise), transmis par la base
// (net.http_post) et vérifié par l'ancien projet. À supprimer à J+30 avec l'ancien projet.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const SOURCE = "https://ybrivfxiepaabpjdnido.supabase.co/functions/v1/export-bascule";

function deBase64(b64: string) {
  const s = atob(b64);
  const o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return o;
}

Deno.serve(async (req) => {
  const jeton = req.headers.get("x-jeton") || "";
  if (req.method !== "POST" || jeton.length < 32) return new Response("refusé", { status: 403 });

  const rep = await fetch(SOURCE, { method: "POST", headers: { "x-jeton": jeton } });
  if (!rep.ok) return new Response("source : " + rep.status + " " + (await rep.text()).slice(0, 300), { status: 502 });
  const donnees = await rep.json();
  const fichiers = donnees.fichiers || [];
  delete donnees.fichiers;

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: comptes, error } = await sb.rpc("sy_srv_reprise", { p: donnees });
  if (error) return new Response(JSON.stringify({ erreur: error.message }), { status: 500 });

  const resultatFichiers = [];
  for (const f of fichiers) {
    if (!f.base64) { resultatFichiers.push({ chemin: f.chemin, erreur: f.erreur }); continue; }
    const octets = deBase64(f.base64);
    const { error: e } = await sb.storage.from("synthesia-pieces").upload(f.chemin, octets, { contentType: f.type, upsert: true });
    resultatFichiers.push({ chemin: f.chemin, octets: octets.length, erreur: e?.message || null });
  }
  return new Response(JSON.stringify({ comptes, fichiers: resultatFichiers }), { headers: { "Content-Type": "application/json" } });
});
