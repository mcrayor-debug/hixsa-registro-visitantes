-- =====================================================================
-- Programar la alerta de salidas sin registrar (v4.3.6) en Supabase.
-- Se ejecuta UNA vez en: Supabase > SQL Editor. Requiere programar-reportes.sql
-- ya ejecutado (usa el mismo secreto "reportes_secreto" del Vault).
-- Reemplaza TU_PROJECT_REF y ejecuta (no guardes el archivo con valores reales).
--   La tarea corre cada 10 minutos de 08:00 a 21:50 CDMX ('*/10 0-3,14-23 * * *' en UTC).
--   La función decide si ya es la hora configurada y envía cada aviso una sola vez al día;
--   los días inhábiles no envía nada. Las horas se cambian en el panel
--   (Configuración → Calendario laboral → Salidas y alertas), sin tocar esta tarea.
-- =====================================================================
do $$
declare
  v_url text := 'https://TU_PROJECT_REF.supabase.co/functions/v1/alerta-salidas';
  v_id  uuid;
begin
  if v_url like '%TU_PROJECT_REF%' then raise exception 'Reemplaza TU_PROJECT_REF antes de ejecutar.'; end if;
  select id into v_id from vault.secrets where name = 'alerta_salidas_url';
  if v_id is null then perform vault.create_secret(v_url, 'alerta_salidas_url', 'URL de la función alerta-salidas');
  else perform vault.update_secret(v_id, v_url); end if;
end $$;

select cron.unschedule(jobid) from cron.job where jobname = 'hixsa-alerta-salidas';

select cron.schedule('hixsa-alerta-salidas', '*/10 0-3,14-23 * * *', $job$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_salidas_url'),
    headers := jsonb_build_object('Content-Type', 'application/json',
                 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'reportes_secreto')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000);
$job$);

select jobname, schedule, active from cron.job where jobname like 'hixsa-%' order by jobname;
