// Fonction Edge « purger-pieces-jointes » : efface les fichiers qui n'ont plus lieu d'être.
//   - pièces jointes du formulaire public déposées il y a plus de 60 jours ;
//   - fichiers sans fiche depuis plus d'un jour (dépôt interrompu, demande supprimée),
//     dans les compartiments « pieces-jointes » et « devis ».
// L'effacement d'un fichier passe obligatoirement par l'API Storage (la base refuse
// la suppression directe dans storage.objects) : d'où cette fonction.
//
// Lancée chaque nuit par pg_cron (prive.declencher_purge_pieces). Sans risque si
// quelqu'un l'appelle : la liste des fichiers vient de la base (fichiers_a_purger,
// réservée à la clé de service), jamais de la requête.

import { createClient } from "npm:@supabase/supabase-js@2.120.0";

type Fichier = { compartiment: string; chemin: string; motif: string };

Deno.serve(async () => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } });
  const bilan = { expires: 0, orphelins: 0, erreurs: [] as string[] };

  for (let tour = 0; tour < 10; tour++) {
    const { data, error } = await sb.rpc("fichiers_a_purger", { p_limite: 500 });
    if (error) return Response.json({ ...bilan, erreur: error.message }, { status: 500 });
    const lot = (data || []) as Fichier[];
    if (!lot.length) break;
    let progres = 0;

    for (const compartiment of ["pieces-jointes", "devis"]) {
      const chemins = lot.filter((f) => f.compartiment === compartiment).map((f) => f.chemin);
      for (let i = 0; i < chemins.length; i += 100) {
        const part = chemins.slice(i, i + 100);
        const { data: effaces, error: e } = await sb.storage.from(compartiment).remove(part);
        if (e) { bilan.erreurs.push(`${compartiment} : ${e.message}`); continue; }
        const faits = new Set((effaces || []).map((o: { name: string }) => o.name));
        // Un fichier déjà absent du stockage compte comme effacé (la fiche doit partir).
        const expires = lot.filter((f) => f.compartiment === compartiment && f.motif === "expire" && part.includes(f.chemin))
          .map((f) => f.chemin);
        if (expires.length) {
          const { data: n, error: e2 } = await sb.rpc("pieces_purgees", { p_chemins: expires });
          if (e2) bilan.erreurs.push("pieces_purgees : " + e2.message);
          else { bilan.expires += Number(n) || 0; progres += Number(n) || 0; }
        }
        const orphelins = part.filter((c) => faits.has(c) && !expires.includes(c)).length;
        bilan.orphelins += orphelins; progres += orphelins;
      }
    }
    if (!progres) break;   // rien n'a avancé : on s'arrête plutôt que de boucler
  }
  return Response.json(bilan, { status: bilan.erreurs.length ? 500 : 200 });
});
