# Despliegue de la versión 4.3.4

Requiere la 4.3.3 desplegada. **Sin funciones nuevas ni cambios en las existentes.** Ejecuta los comandos uno por uno.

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
Copia el contenido de `v4.3.4-archivos.zip` encima de la carpeta del proyecto, reemplazando archivos.

## 3. Base de datos
Supabase, proyecto **hixsa-visitantes** (la dirección contiene `ziqfcmgufkeydulgtnvl`) → **SQL Editor → New query** → pega `supabase/migrations/20261209_v4_3_4.sql` → **Run**.

**Qué deberías ver:** `columna_borradas = 1` y `politicas_ocultas = 3`.

## 4. Publicar el sitio
```powershell
npm run build
```
```powershell
git add -A
git commit -m "feat: versión 4.3.4"
git push
```
**Qué deberías ver:** `✔ Build listo` y `main -> main` sin *rejected*. Cuando Cloudflare termine, recarga con **Ctrl + F5** (en el celular, cierra y vuelve a abrir la pestaña).

## 5. Verificación
1. **Pie de página:** en la fila de empresas ya no hay cuadros blancos; aparecen los íconos de ELOTHE, ACUYO, AXOKEN y SYS INTANGIBLES. En celular hay una línea bajo el logo de HIXSA.
2. **Modo auditoría** (Configuración → Empresas): la fila de empresas desaparece por completo, incluido el ícono de HIXSA.
3. **Formulario de visitantes:** bajo la hora de entrada ya no aparece la dirección. *Acceso para personal* lleva candado.
4. **Campana:** la ✕ quita una notificación; **Borrar todas** las quita todas. Al recargar siguen ocultas solo para ti; otro usuario las sigue viendo.
5. **Configuración → Bitácora:** el filtro **Mes pasado** pone del día 1 al último del mes anterior.
6. **Menú de tu foto, menú ☰, Mi perfil y pantalla del código:** dice **Cerrar sesión**.

## Notas
- Un logo de empresa con fondo (por ejemplo CEFIDI si se activa) se muestra en el pie con el nombre de la empresa, no como cuadro blanco. Para que salga como ícono, agrega su PNG blanco en `public/img/pie/` y su nombre en `public/pie.js`.
- La carpeta `IMG_LOGOS` (junto a la carpeta del proyecto) tiene un PNG por cada logo del pie; no forma parte del sitio ni del repositorio.
- Pendiente: manuales y documentación técnica (cuando lo autorices).
