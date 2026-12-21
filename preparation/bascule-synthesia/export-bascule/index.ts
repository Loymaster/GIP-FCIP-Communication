// Fonction Edge TEMPORAIRE, déployée dans l'ANCIEN projet Supabase du Gestionnaire Synthesia
// (ybrivfxiepaabpjdnido) pour la bascule vers la plateforme de communication.
// Renvoie tout le contenu (demandes, versions, historique, pièces, journal des envois, compteurs,
// réglages) et les pièces jointes encore présentes, en base64. Les noms et adresses restent chiffrés.
// Protégée par un jeton dont seule l'empreinte SHA-256 figure ici (le jeton est dans le coffre de la
// plateforme). À SUPPRIMER avec l'ancien projet (rappel à J+30).
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const EMPREINTE = "e4e4a3b5a42be50ef65a1734a922d9345763d4fa2ec5c68177cfb2787aac46da";

async function sha256(t: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function enBase64(octets: Uint8Array) {
  let s = "";
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(s);
}

Deno.serve(async (req) => {
  const jeton = req.headers.get("x-jeton") || "";
  if (req.method !== "POST" || jeton.length < 32 || (await sha256(jeton)) !== EMPREINTE) {
    return new Response("refusé", { status: 403 });
  }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const lire = async (table: string, ordre: string) => {
    const { data, error } = await sb.from(table).select("*").order(ordre).range(0, 9999);
    if (error) throw new Error(table + " : " + error.message);
    return data;
  };
  try {
    const donnees: Record<string, unknown> = {
      demandes: await lire("demandes", "depose_le"),
      versions: await lire("versions", "cree_le"),
      historique: await lire("historique", "id"),
      pieces: await lire("pieces", "ajoute_le"),
      courriels: await lire("courriels", "id"),
      compteurs_ref: await lire("compteurs_ref", "annee"),
      reglages: (await lire("reglages", "cle")).filter((r: { cle: string }) => r.cle === "modeles" || r.cle === "automatisation"),
    };
    const fichiers = [];
    for (const p of donnees.pieces as { chemin: string; supprime_le: string | null; type_mime: string | null }[]) {
      if (p.supprime_le) continue;
      const { data, error } = await sb.storage.from("pieces").download(p.chemin);
      if (error || !data) { fichiers.push({ chemin: p.chemin, erreur: error?.message || "absent" }); continue; }
      fichiers.push({ chemin: p.chemin, type: p.type_mime || data.type || "application/octet-stream", base64: enBase64(new Uint8Array(await data.arrayBuffer())) });
    }
    donnees.fichiers = fichiers;
    return new Response(JSON.stringify(donnees), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ erreur: String(e) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
