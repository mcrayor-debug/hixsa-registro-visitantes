-- =====================================================================
-- HIXSA - Registro de visitantes
-- Migración v4.3.2: tema del panel (claro, oscuro o automático) por usuario.
-- Requiere: 20261127_v4_3_0.sql ya ejecutada. Idempotente.
-- =====================================================================
alter table public.perfiles add column if not exists tema text not null default 'claro';
alter table public.perfiles drop constraint if exists perfiles_tema;
alter table public.perfiles add constraint perfiles_tema check (tema in ('claro', 'oscuro', 'auto'));
-- Cada usuario cambia solo su propio tema (política "Usuario cambia su foto": su propia fila)
grant update (tema) on table public.perfiles to authenticated;

select count(*) filter (where tema = 'claro') as usuarios_en_claro from public.perfiles;
