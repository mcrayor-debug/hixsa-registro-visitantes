-- =====================================================================
-- v4.3.6: salidas no registradas (plazo y alertas)
--   · Plazo para registrar una salida atrasada (días hábiles después del último día de la visita).
--   · Alerta por correo a la hora configurada y recordatorio al día hábil siguiente.
--   · WhatsApp queda preparado y apagado hasta conectar una cuenta de WhatsApp Business.
-- Se puede ejecutar más de una vez.
-- =====================================================================

alter table public.configuracion
  add column if not exists salida_plazo_dias          integer not null default 2,
  add column if not exists alerta_salidas_activa      boolean not null default true,
  add column if not exists alerta_salidas_hora        time    not null default '18:50',
  add column if not exists recordatorio_salidas_activo boolean not null default true,
  add column if not exists recordatorio_salidas_hora  time    not null default '09:15',
  add column if not exists alerta_salidas_supervisores boolean not null default false,
  add column if not exists alerta_salidas_anfitriones boolean not null default false,
  add column if not exists alerta_salidas_whatsapp    boolean not null default false;

alter table public.configuracion drop constraint if exists configuracion_salida_plazo;
alter table public.configuracion add constraint configuracion_salida_plazo check (salida_plazo_dias between 1 and 10);
-- WhatsApp no se puede encender hasta que exista la integración
alter table public.configuracion drop constraint if exists configuracion_whatsapp_pendiente;
alter table public.configuracion add constraint configuracion_whatsapp_pendiente check (alerta_salidas_whatsapp = false);

grant update (salida_plazo_dias, alerta_salidas_activa, alerta_salidas_hora, recordatorio_salidas_activo, recordatorio_salidas_hora,
              alerta_salidas_supervisores, alerta_salidas_anfitriones)
  on table public.configuracion to authenticated;

-- Control de envíos: una alerta y un recordatorio por día como máximo
create table if not exists public.alertas_salidas (
  fecha       date        not null,
  tipo        text        not null check (tipo in ('alerta', 'recordatorio')),
  enviado_at  timestamptz not null default now(),
  visitas     integer     not null default 0,
  destinatarios text[]    not null default '{}',
  primary key (fecha, tipo)
);
alter table public.alertas_salidas enable row level security;
revoke all on table public.alertas_salidas from anon, authenticated;
grant select on table public.alertas_salidas to authenticated;
drop policy if exists "Administración lee alertas de salidas" on public.alertas_salidas;
create policy "Administración lee alertas de salidas" on public.alertas_salidas for select to authenticated
  using ((select public.es_admin()));

-- Recepción (alcance "hoy") necesita ver las visitas de días anteriores que siguen sin salida
-- mientras corre el plazo. Solo esas: con llegada, sin salida y terminadas hace poco.
drop policy if exists "Recepción ve salidas pendientes" on public.visitantes;
create policy "Recepción ve salidas pendientes" on public.visitantes for select to authenticated
  using ((select public.es_usuario_activo())
         and (select public.tiene_permiso('recepcion'))
         and llegada_at is not null and salida_real_at is null
         and salida >= now() - make_interval(days => (select c.salida_plazo_dias * 2 + 4 from public.configuracion c where c.id = 1))
         and public.empresa_visible(empresa_visita_id));

-- Comprobación
select salida_plazo_dias, alerta_salidas_activa, alerta_salidas_hora, recordatorio_salidas_activo, recordatorio_salidas_hora
  from public.configuracion where id = 1;
