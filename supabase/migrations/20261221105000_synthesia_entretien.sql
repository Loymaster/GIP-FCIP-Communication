-- Synthesia : clé de l'entretien quotidien. Les actions « quotidien » et « cle » de la fonction Edge synthesia-courriels
-- ne répondent qu'à un appel portant cette clé (en-tête x-cle-entretien), envoyé par la tâche pg_cron ci-dessous.
-- La clé est tirée au hasard dans la base et rangée dans le Vault : elle n'apparaît nulle part ailleurs.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'synthesia_cle_entretien') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'synthesia_cle_entretien', 'Clé de l''entretien quotidien Synthesia');
  end if;
end $$;

create or replace function public.sy_srv_cle_entretien() returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'synthesia_cle_entretien'; $$;
revoke all on function public.sy_srv_cle_entretien() from public, anon, authenticated;
grant execute on function public.sy_srv_cle_entretien() to service_role;
