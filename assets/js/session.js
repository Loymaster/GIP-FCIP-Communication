// Accès à Supabase : connexion, contrôle du statut d'administrateur, lecture
// des demandes. En mode démonstration (SUPABASE_URL vide), tout reste dans le
// navigateur : aucune requête réseau, données fictives.

import { SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, SUPABASE_JS } from "./config.js";

export const DEMO = !SUPABASE_URL;
export const DEMO_IDENTIFIANT = "demo@gip-fcip.fr";
export const DEMO_MOT_DE_PASSE = "demonstration";
const CLE_DEMO = "gipfcip-com-demo-admin";

let client = null;
async function supabase() {
  if (DEMO) return null;
  if (!client) {
    const { createClient } = await import(SUPABASE_JS);
    client = createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIABLE, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "gipfcip-com-auth" }
    });
  }
  return client;
}

function messageErreur(err) {
  const code = err && (err.code || "");
  const msg = (err && err.message) || "";
  if (code === "invalid_credentials" || /invalid login credentials/i.test(msg))
    return "Identifiant ou mot de passe incorrect.";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(msg))
    return "Ce compte n'est pas encore confirmé. Contactez le chargé de communication.";
  if (err && (err.status === 429 || /rate limit|too many/i.test(msg)))
    return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
  if (/fetch|network|failed to load/i.test(msg))
    return "Connexion au serveur impossible. Vérifiez votre accès à Internet.";
  return "La connexion a échoué. Réessayez, puis contactez le chargé de communication si le problème persiste.";
}

// Renvoie { ok: true, admin } ou { ok: false, erreur }.
export async function connecter(identifiant, motDePasse) {
  const email = String(identifiant || "").trim().toLowerCase();
  if (!email || !motDePasse) return { ok: false, erreur: "Renseignez l'identifiant et le mot de passe." };

  if (DEMO) {
    if (email === DEMO_IDENTIFIANT && motDePasse === DEMO_MOT_DE_PASSE) {
      sessionStorage.setItem(CLE_DEMO, "1");
      return { ok: true, admin: adminDemo() };
    }
    return { ok: false, erreur: "Identifiant ou mot de passe incorrect." };
  }

  try {
    const sb = await supabase();
    const { data, error } = await sb.auth.signInWithPassword({ email, password: motDePasse });
    if (error) return { ok: false, erreur: messageErreur(error) };
    const admin = await ficheAdministrateur(sb, data.user);
    if (!admin) {
      await sb.auth.signOut();
      return { ok: false, erreur: "Ce compte n'a pas accès à l'espace administrateur." };
    }
    return { ok: true, admin };
  } catch (e) {
    return { ok: false, erreur: messageErreur(e) };
  }
}

async function ficheAdministrateur(sb, user) {
  if (!user) return null;
  const { data, error } = await sb
    .from("administrateurs")
    .select("nom, fonction")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error || !data) return null;
  return { nom: data.nom || user.email, fonction: data.fonction || "", email: user.email };
}

function adminDemo() {
  return { nom: "Compte de démonstration", fonction: "Chargé de communication", email: DEMO_IDENTIFIANT };
}

// Administrateur connecté, ou null.
export async function adminCourant() {
  if (DEMO) return sessionStorage.getItem(CLE_DEMO) === "1" ? adminDemo() : null;
  try {
    const sb = await supabase();
    const { data } = await sb.auth.getUser();
    return await ficheAdministrateur(sb, data && data.user);
  } catch (e) {
    return null;
  }
}

export async function deconnecter() {
  if (DEMO) { sessionStorage.removeItem(CLE_DEMO); return; }
  const sb = await supabase();
  await sb.auth.signOut();
}

const COLONNES = "id, reference, demandeur_nom, demandeur_email, service, dispositif, objet, description, " +
  "supports, autre_support, diffusion, public_cible, quantite, echeance, urgence, budget, mentions, " +
  "elements, contraintes, statut, depose_le, maj_le";

// Toutes les demandes lisibles par l'administrateur (volume : quelques
// dizaines par an), triées par échéance. Lève une erreur en cas d'échec.
export async function chargerDemandes() {
  if (DEMO) {
    const { demandesDemo } = await import("./demo.js");
    return demandesDemo();
  }
  const sb = await supabase();
  const { data, error } = await sb
    .from("demandes")
    .select(COLONNES)
    .order("echeance", { ascending: true, nullsFirst: false })
    .order("depose_le", { ascending: true });
  if (error) throw new Error(error.message || "Lecture des demandes impossible.");
  return data || [];
}
