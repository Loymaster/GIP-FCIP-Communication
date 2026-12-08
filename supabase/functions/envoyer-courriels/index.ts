// Fonction Edge « envoyer-courriels » : envoie les mails préparés par la base
// (table public.courriels) au moyen de l'API transactionnelle de Brevo.
//
// Appelée par la base à chaque nouveau mail (pg_net) et toutes les 5 minutes
// (pg_cron) pour les reprises. Sans risque si quelqu'un l'appelle : elle ne
// fait qu'envoyer les mails déjà en file, et chaque mail est réservé avant
// envoi (pas de double envoi).
//
// Secrets à définir dans Supabase (Edge Functions → Secrets) :
//   BREVO_API_KEY        clé d'API Brevo (jamais dans le code ni sur GitHub)
//   EXPEDITEUR_EMAIL     adresse d'expédition validée dans Brevo
//   EXPEDITEUR_NOM       facultatif, par défaut « Service communication GIP FCIP »
//   REPONSE_A            facultatif, adresse de réponse

import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const MAX_TENTATIVES = 5;
const LOT = 20;

type Courriel = { id: number; destinataire: string; sujet: string; corps: string; tentatives: number };

const echapper = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Texte brut → HTML sobre aux couleurs du GIP FCIP ; les adresses web deviennent des liens.
function enHtml(sujet: string, corps: string): string {
  const paragraphes = echapper(corps).split(/\n{2,}/).map((p) =>
    "<p style=\"margin:0 0 14px;font-size:15px;line-height:1.55;color:#1C2541\">" +
    p.replace(/\n/g, "<br>").replace(/(https:\/\/[^\s<]+)/g,
      "<a href=\"$1\" style=\"color:#154194;font-weight:bold\">$1</a>") + "</p>").join("");
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${echapper(sujet)}</title></head>
<body style="margin:0;background:#F5F6FB;font-family:Marianne,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F6FB;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#154194;height:6px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:22px 28px 6px;font-size:12px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:#154194">Service communication · GIP FCIP de l'académie de Reims</td></tr>
<tr><td style="padding:6px 28px 4px;font-size:20px;font-weight:bold;color:#154194">${echapper(sujet)}</td></tr>
<tr><td style="padding:12px 28px 18px">${paragraphes}</td></tr>
<tr><td style="padding:14px 28px;background:#F5F6FB;font-size:12px;color:#5A5E67">Message envoyé automatiquement par la plateforme de communication du GIP FCIP.</td></tr>
</table></td></tr></table></body></html>`;
}

Deno.serve(async () => {
  const url = Deno.env.get("SUPABASE_URL")!;
  const cleService = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const cleBrevo = Deno.env.get("BREVO_API_KEY")?.trim();
  const expediteur = Deno.env.get("EXPEDITEUR_EMAIL")?.trim();
  const nom = Deno.env.get("EXPEDITEUR_NOM") || "Service communication GIP FCIP";
  const reponseA = Deno.env.get("REPONSE_A");
  const sb = createClient(url, cleService, { auth: { persistSession: false } });

  if (!cleBrevo || !expediteur) {
    const manquants = [!cleBrevo && "BREVO_API_KEY", !expediteur && "EXPEDITEUR_EMAIL"].filter(Boolean);
    return Response.json({ envoyes: 0, manquants,
      message: "Service d'envoi non configuré : les mails restent en file." });
  }

  const { data, error } = await sb.rpc("reserver_courriels", { p_limite: LOT });
  if (error) return Response.json({ erreur: error.message }, { status: 500 });
  const lot = (data || []) as Courriel[];

  let envoyes = 0;
  for (const c of lot) {
    const corps: Record<string, unknown> = {
      sender: { name: nom, email: expediteur },
      to: [{ email: c.destinataire }],
      subject: c.sujet,
      htmlContent: enHtml(c.sujet, c.corps),
      tags: ["circuit-demandes"],
    };
    if (reponseA) corps.replyTo = { email: reponseA };
    let ok = false, detail = "";
    try {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": cleBrevo, "accept": "application/json", "content-type": "application/json" },
        body: JSON.stringify(corps),
      });
      ok = r.ok;
      if (!ok) detail = `Brevo ${r.status} : ${(await r.text()).slice(0, 300)}`;
    } catch (e) {
      detail = "Brevo injoignable : " + String(e).slice(0, 200);
    }
    const tentatives = c.tentatives + 1;
    const maj = ok
      ? { statut: "envoye", envoye_le: new Date().toISOString(), erreur: "", tentatives, reserve_le: null }
      : { statut: tentatives >= MAX_TENTATIVES ? "erreur" : "en_attente", erreur: detail, tentatives, reserve_le: null };
    await sb.from("courriels").update(maj).eq("id", c.id);
    if (ok) envoyes++;
  }
  return Response.json({ envoyes, traites: lot.length });
});
