-- v4.3.9 · Incidencias de mensajería: correos que no se pudieron enviar y avisos de WhatsApp (CallMeBot)
-- Se ven en Configuración → Bitácora → Incidencias (filtro Correo / WhatsApp). Idempotente.

alter table public.incidencias drop constraint if exists incidencias_tipo;
alter table public.incidencias add constraint incidencias_tipo
  check (tipo in ('fuera_horario', 'dispositivo_nuevo', 'intento_fallido', 'intentos_fallidos', 'red', 'aplicacion', 'correo', 'whatsapp'));

-- El detalle guarda la respuesta completa del servicio (antes 500 caracteres)
alter table public.incidencias drop constraint if exists incidencias_textos;
alter table public.incidencias add constraint incidencias_textos
  check (char_length(titulo) <= 200 and char_length(coalesce(detalle, '')) <= 1500 and char_length(coalesce(causa, '')) <= 300);

create index if not exists incidencias_tipo_idx on public.incidencias (tipo, created_at desc);

select conname from pg_constraint where conrelid = 'public.incidencias'::regclass and contype = 'c' order by conname;
