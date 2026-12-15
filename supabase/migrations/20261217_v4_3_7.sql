-- =====================================================================
-- v4.3.7: WhatsApp para las alertas de salidas
--   · Opción A: botón "Enviar por WhatsApp" (abre WhatsApp con el mensaje escrito; sin costo).
--   · Opción B: avisos automáticos por CallMeBot (apagado por defecto; la llave va como secreto
--     CALLMEBOT_APIKEY en Supabase, nunca en la base de datos).
-- Se puede ejecutar más de una vez.
-- =====================================================================
alter table public.configuracion drop constraint if exists configuracion_whatsapp_pendiente;

alter table public.configuracion
  add column if not exists whatsapp_recepcion text,
  add column if not exists whatsapp_boton     boolean not null default true;

-- Número con lada de país, solo dígitos (por ejemplo 525512345678)
alter table public.configuracion drop constraint if exists configuracion_whatsapp_numero;
alter table public.configuracion add constraint configuracion_whatsapp_numero
  check (whatsapp_recepcion is null or whatsapp_recepcion ~ '^[0-9]{10,15}$');

grant update (whatsapp_recepcion, whatsapp_boton, alerta_salidas_whatsapp) on table public.configuracion to authenticated;

-- Comprobación
select whatsapp_recepcion, whatsapp_boton, alerta_salidas_whatsapp from public.configuracion where id = 1;
