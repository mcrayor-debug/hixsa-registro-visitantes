-- v4.3.3: nuevo tema "Azul noche" en Mi perfil → Apariencia.
-- Los usuarios con 'oscuro' pasan solos al nuevo oscuro grafito (mismo valor, nuevo diseño).
alter table public.perfiles drop constraint if exists perfiles_tema;
alter table public.perfiles add constraint perfiles_tema check (tema in ('claro', 'oscuro', 'azul', 'auto'));

-- Comprobación: cuántos usuarios hay en cada tema
select tema, count(*) as usuarios from public.perfiles group by tema order by tema;
