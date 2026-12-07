-- v4.3.4: borrar notificaciones de la campana.
-- Las notificaciones son compartidas entre usuarios, así que "borrar" solo las oculta para quien lo pide;
-- las incidencias siguen completas en Configuración → Bitácora.

-- "Borrar todas": cada usuario guarda la fecha; se ocultan las notificaciones anteriores a ella
alter table public.perfiles add column if not exists notificaciones_borradas_at timestamptz;
grant update (notificaciones_borradas_at) on table public.perfiles to authenticated;

-- ✕ en una notificación: se guarda cuál ocultó cada usuario (se limpia sola al depurarse la notificación)
create table if not exists public.notificaciones_ocultas (
  usuario_id      uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  notificacion_id bigint      not null references public.notificaciones (id) on delete cascade,
  created_at      timestamptz not null default now(),
  primary key (usuario_id, notificacion_id)
);
alter table public.notificaciones_ocultas enable row level security;
revoke all on table public.notificaciones_ocultas from anon, authenticated;
grant select, insert, delete on table public.notificaciones_ocultas to authenticated;

drop policy if exists "Usuario ve sus ocultas" on public.notificaciones_ocultas;
create policy "Usuario ve sus ocultas" on public.notificaciones_ocultas for select to authenticated
  using (usuario_id = (select auth.uid()));
drop policy if exists "Usuario oculta notificaciones" on public.notificaciones_ocultas;
create policy "Usuario oculta notificaciones" on public.notificaciones_ocultas for insert to authenticated
  with check (usuario_id = (select auth.uid()) and (select public.es_usuario_activo()));
drop policy if exists "Usuario limpia sus ocultas" on public.notificaciones_ocultas;
create policy "Usuario limpia sus ocultas" on public.notificaciones_ocultas for delete to authenticated
  using (usuario_id = (select auth.uid()));

-- Comprobación
select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'perfiles'
          and column_name = 'notificaciones_borradas_at') as columna_borradas,
       (select count(*) from pg_policies where tablename = 'notificaciones_ocultas') as politicas_ocultas;
