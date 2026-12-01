# Despliegue de la versión 4.3.2

Requiere la 4.3.1 desplegada. **Sin funciones nuevas ni cambios en las existentes.** Ejecuta los comandos uno por uno.

## 1. Preparar la carpeta (antes de copiar el zip)
```powershell
cd "C:\Users\mario.rivera\Documents\MARIO\HIXSA\APP REG VISITAS CLAUDE\PROYECTO CLAUDE\VERSION_QR_ADMIN\files_regitro hixsa_2\hixsa-registro-visitantes\hixsa-registro-visitantes"
```
```powershell
git status --short
```
Si muestra cambios, guárdalos (`git add -A` y `git commit -m "cambios pendientes"`). Con la carpeta limpia:
```powershell
git pull --rebase origin main
```

## 2. Copiar los archivos
Copia el contenido de `v4.3.2-archivos.zip` encima de la carpeta del proyecto, reemplazando archivos.

## 3. Base de datos
Supabase, proyecto **hixsa-visitantes** (la dirección contiene `ziqfcmgufkeydulgtnvl`) → **SQL Editor → New query** → pega `supabase/migrations/20261201_v4_3_2.sql` → **Run**.

**Qué deberías ver:** `usuarios_en_claro` con el número de usuarios del panel (todos empiezan en claro).

## 4. Publicar el sitio
```powershell
npm run build
```
```powershell
git add -A
git commit -m "feat: versión 4.3.2"
git push
```
**Qué deberías ver:** `✔ Build listo` y `main -> main` sin *rejected*. Cuando Cloudflare termine, recarga con **Ctrl + F5**.

## 5. Verificación
1. **Inicio:** al final de la bienvenida ya no aparece la dirección sobre fondo blanco; sigue en el pie de página.
2. **Pie de página:** primero el ícono de HIXSA, luego el árbol de INSITECH y las demás empresas. En modo auditoría, solo HIXSA.
3. **Configuración → Bitácora:** tres pestañas; al elegir una solo se ve esa. Prueba **Hoy**, **Ayer** y **Este mes**.
4. **Configuración → Usuarios → Editar:** al escribir una contraseña nueva aparece **Confirma la contraseña**; si no coinciden, no deja guardar. Ya no hay botón **Copiar**.
5. **Tu nombre (arriba a la derecha) → Mi perfil → Apariencia:** elige **Oscuro**; el panel cambia al instante y se conserva al volver a entrar, incluso desde otro equipo. **Automático** sigue la configuración del equipo.
6. El formulario de visitantes y las páginas de aprobación y cancelación siguen en claro.

## Notas
- Si en el futuro cambian colores de `public/styles.css` o `panel/src/panel.css`, vuelve a generar la hoja oscura: `python scripts/generar-tema-oscuro.py`.
- El ícono de INSITECH en el pie se reconoce por el nombre de la empresa (*INSITECH*); si se renombra, se mostrará su logo normal.
- Pendiente: manuales y documentación técnica (cuando lo autorices).
