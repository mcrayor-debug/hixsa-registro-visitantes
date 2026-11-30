-- =====================================================================
-- HIXSA - Registro de visitantes
-- Migración v4.3.0: MFA obligatorio para SUPERADMIN y ADMIN, SUPERADMIN
-- principal, cambio de contraseña obligatorio, reportes con enlace seguro,
-- reporte diario doble en modo auditoría, incidencias.
-- Requiere: 20261120_v4_2_1.sql ya ejecutada. Idempotente.
-- =====================================================================

-- 1) MFA: SUPERADMIN y ADMIN solo tienen acceso con sesión verificada en dos pasos (aal2).
--    El perfil propio se sigue pudiendo leer, para que el panel pida el código.
create or replace function public.mfa_cumplida()
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.perfiles p where p.id = (select auth.uid()) and p.rol in ('superadmin', 'admin'))
      or coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$$;
revoke execute on function public.mfa_cumplida() from public, anon;
grant execute on function public.mfa_cumplida() to authenticated;

create or replace function public.es_usuario_activo()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles p where p.id = (select auth.uid()) and p.activo) and public.mfa_cumplida();
$$;
create or replace function public.tiene_permiso(p_seccion text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfiles p join public.roles r on r.id = p.rol
     where p.id = (select auth.uid()) and p.activo
       and (r.id = 'superadmin' or p_seccion = any (r.secciones))
  ) and public.mfa_cumplida();
$$;
create or replace function public.es_superadmin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles p
                  where p.id = (select auth.uid()) and p.activo and p.rol = 'superadmin') and public.mfa_cumplida();
$$;
create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles p
                  where p.id = (select auth.uid()) and p.activo and p.rol in ('superadmin', 'admin')) and public.mfa_cumplida();
$$;

-- 2) Configuración: reporte diario en modo auditoría y SUPERADMIN principal
alter table public.configuracion
  add column if not exists destinatarios_reporte_todas text[]  not null default '{}',
  add column if not exists reporte_diario_principal   boolean not null default true,
  add column if not exists reporte_diario_todas       boolean not null default false,
  add column if not exists superadmin_principal       uuid references auth.users (id) on delete set null;
alter table public.configuracion drop constraint if exists configuracion_destinatarios_todas;
alter table public.configuracion add constraint configuracion_destinatarios_todas check (cardinality(destinatarios_reporte_todas) <= 10);
grant update (destinatarios_reporte_todas, reporte_diario_principal, reporte_diario_todas) on table public.configuracion to authenticated;
-- El principal inicial es el SUPERADMIN activo más antiguo (solo se cambia por transferencia)
update public.configuracion c set superadmin_principal = (
  select p.id from public.perfiles p where p.rol = 'superadmin' and p.activo order by p.created_at limit 1)
 where c.id = 1 and c.superadmin_principal is null;

-- 3) Cambio de contraseña obligatorio al entrar (lo marca un administrador)
alter table public.perfiles add column if not exists debe_cambiar_password boolean not null default false;
grant update (debe_cambiar_password) on table public.perfiles to authenticated;

-- 4) Reportes con enlace seguro: el correo ya no lleva adjuntos; el contenido se abre en el panel,
--    solo por sus destinatarios con sesión (lo entrega la Edge Function reporte-enlace).
create table if not exists public.reportes_enviados (
  id            uuid        primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  tipo          text        not null,
  titulo        text        not null,
  alcance       text        not null default 'normal',
  desde         date,
  hasta         date,
  destinatarios text[]      not null default '{}',
  html          text,
  archivos      jsonb       not null default '[]',
  creado_por    uuid        references auth.users (id) on delete set null,
  constraint reportes_enviados_tipo check (tipo in ('diario', 'semanal', 'manual')),
  constraint reportes_enviados_alcance check (alcance in ('normal', 'principal', 'todas'))
);
create index if not exists reportes_enviados_fecha_idx on public.reportes_enviados (created_at desc);
alter table public.reportes_enviados enable row level security;
revoke all on table public.reportes_enviados from anon, authenticated;
alter table public.bitacora_reportes add column if not exists reporte_id uuid references public.reportes_enviados (id) on delete set null;

-- 5) Incidencias (las registra la Edge Function registrar-incidencia; se conservan 90 días)
create table if not exists public.incidencias (
  id          bigint      generated always as identity primary key,
  created_at  timestamptz not null default now(),
  tipo        text        not null,
  severidad   text        not null default 'info',
  usuario_id  uuid        references auth.users (id) on delete set null,
  correo      text,
  titulo      text        not null,
  detalle     text,
  causa       text,
  contexto    jsonb,
  constraint incidencias_tipo check (tipo in ('fuera_horario', 'dispositivo_nuevo', 'intento_fallido', 'intentos_fallidos', 'red', 'aplicacion')),
  constraint incidencias_severidad check (severidad in ('info', 'aviso', 'critico')),
  constraint incidencias_textos check (char_length(titulo) <= 200 and char_length(coalesce(detalle, '')) <= 500 and char_length(coalesce(causa, '')) <= 300)
);
create index if not exists incidencias_fecha_idx on public.incidencias (created_at desc);
create index if not exists incidencias_correo_idx on public.incidencias (correo, created_at desc);
alter table public.incidencias enable row level security;
revoke all on table public.incidencias from anon, authenticated;
grant select on table public.incidencias to authenticated;
drop policy if exists "Bitácora ve incidencias" on public.incidencias;
create policy "Bitácora ve incidencias" on public.incidencias for select to authenticated
  using ((select public.tiene_permiso('config_bitacora')));

create table if not exists public.dispositivos_conocidos (
  usuario_id  uuid        not null references auth.users (id) on delete cascade,
  huella      text        not null,
  agente      text,
  primera_at  timestamptz not null default now(),
  ultima_at   timestamptz not null default now(),
  primary key (usuario_id, huella)
);
alter table public.dispositivos_conocidos enable row level security;
revoke all on table public.dispositivos_conocidos from anon, authenticated;

-- Destinatarios de reportes sin usuario activo en el panel (no podrían abrir el enlace seguro).
-- Solo responde a quien administra correos; a los demás les devuelve una lista vacía.
create or replace function public.correos_sin_usuario(p_correos text[])
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(c) filter (where public.tiene_permiso('config_correos')), '{}'::text[])
    from unnest(p_correos) as c
   where not exists (select 1 from public.perfiles p where lower(p.email) = lower(btrim(c)) and p.activo);
$$;
revoke execute on function public.correos_sin_usuario(text[]) from public, anon;
grant execute on function public.correos_sin_usuario(text[]) to authenticated;

-- 6) Bitácora: aperturas de reportes, exportaciones, MFA, contraseñas y transferencias
alter table public.bitacora_cambios drop constraint if exists bitacora_cambios_accion;
alter table public.bitacora_cambios add constraint bitacora_cambios_accion check (accion in (
  'alta', 'edicion', 'baja', 'reenvio', 'invitacion', 'depuracion', 'cancelacion', 'respaldo', 'restauracion',
  'apertura', 'exportacion', 'mfa', 'contrasena', 'transferencia'));

select (select count(*) from public.perfiles where rol in ('superadmin', 'admin') and activo) as usuarios_con_mfa_obligatorio,
       (select p.email from public.configuracion c join public.perfiles p on p.id = c.superadmin_principal where c.id = 1) as superadmin_principal;
