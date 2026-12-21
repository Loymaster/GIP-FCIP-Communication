/*
 * Demandes de vidéo Synthesia : configuration publique des pages Studio, Syren, suivi et avancement.
 * Rien ici n'est secret : adresse et clé publiable de la base de la plateforme, clé publique de chiffrement
 * (la clé privée correspondante n'existe que dans le fichier du chargé de communication).
 * Même forme que window.CONFIG_V2 du Gestionnaire Synthesia v2, dont ces pages sont reprises.
 */
window.CONFIG_V2 = Object.freeze({
  supabaseUrl: 'https://cggkewyxjhghzabhlmmk.supabase.co',
  supabaseCle: 'sb_publishable_4Xnu-7A5au-s0TtohN1n0w_0enb13se',
  compartiment: 'synthesia-pieces',
  courrielsUrl: 'https://cggkewyxjhghzabhlmmk.supabase.co/functions/v1/synthesia-courriels',   // envois Brevo
  clePublique: 'MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEA+9P/8sYJyr9NHmDxkpOCl07ptRdCYehOVN51AQZgcut4zQpaOo+HhRxpgaezSXTZJaal2vqwdto6TRtlD0Huv442iLqw6m+Sgs3iqzSm0vaGSQC+2ugHx7AHl0p6//fMRkPPakXRSXJt8eU9OZVOCXWo+Rxd1j+q9uww1TLXXcztzG3LTpz/3cEQ4IFQx+wlhuGjFwZSZ5LyvsT/iHFDa1tFq3XOcWvcTb9fylYe3c2g4CyQFYjvnLXiglOYODBTWAmgeiC6O+RACs5uLV6vsV4056TD2n+mUelfWjQmh9EZWOtUbDRJR3IpyViEyntiCYKop/YYYhRzCjpyqndZmGgR8sS67rn0LaGzWJDyPVpYmMSxT8cxTfgSk4Hhg4DgbwotefSfvyIDV0n/mEGzGsYGnSjaJjk9M6Yn01rWfaXSdhKLSHDIDhUBd7Xnldx5HgcLU8FBjIEY38PHJNGb4CXcUK/L7abI+zRBDVuVrrcFC/W9JJVlgP6qgV5qNanVAgMBAAE=',
  contactRgpd: 'lois.kerrouche@gipfcip-reims.fr', // contact affiché dans la mention d'information des formulaires
  empreinte: '8BED-0074-E7A6-046D', // vérifiée au chargement : la page refuse de chiffrer si elle ne correspond pas
  admin: '../../admin/tableau-de-bord.html?vue=synthesia',
  sessionAdmin: 'gipfcip-com-auth'   // session de l'espace administrateur (même site), pour la saisie à la place d'un formateur
});
