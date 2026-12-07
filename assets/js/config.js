// Connexion à Supabase (projet « gip-fcip-communication », région Paris).
// La clé publiable est faite pour figurer dans le code d'un site public :
// la sécurité repose sur les règles RLS de la base, pas sur ce secret.
// Laisser SUPABASE_URL vide fait tourner le site en mode démonstration
// (données fictives, aucune connexion réseau).
export const SUPABASE_URL = "https://cggkewyxjhghzabhlmmk.supabase.co";
export const SUPABASE_CLE_PUBLIABLE = "sb_publishable_4Xnu-7A5au-s0TtohN1n0w_0enb13se";

// Version figée de la bibliothèque, chargée sans étape de compilation.
export const SUPABASE_JS = "https://esm.sh/@supabase/supabase-js@2.120.0";
