# Despliegue de la versión 4.3.3

Requiere la 4.3.2 desplegada. **Sin funciones nuevas ni cambios en las existentes.** Ejecuta los comandos uno por uno.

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
Copia el contenido de `v4.3.3-archivos.zip` encima de la carpeta del proyecto, reemplazando archivos.

## 3. Base de datos
Supabase, proyecto **hixsa-visitantes** (la dirección contiene `ziqfcmgufkeydulgtnvl`) → **SQL Editor → New query** → pega `supabase/migrations/20261208_v4_3_3.sql` → **Run**.

**Qué deberías ver:** una tabla con cada tema (`claro`, `oscuro`, …) y cuántos usuarios lo usan. Quien tenía **Oscuro** pasa solo al nuevo diseño grafito.

## 4. Publicar el sitio
```powershell
npm run build
```
```powershell
git add -A
git commit -m "feat: versión 4.3.3"
git push
```
**Qué deberías ver:** `✔ Build listo` y `main -> main` sin *rejected*. Cuando Cloudflare termine, recarga con **Ctrl + F5** (en el celular, cierra y vuelve a abrir la pestaña).

## 5. Verificación
1. **Íconos:** las pestañas, los botones (Guardar, Buscar, Exportar, Enviar…), el menú de tu nombre y el menú hamburguesa llevan ícono. También el formulario de visitantes.
2. **Celular:** abajo aparece una barra fija con **Recepción**, **Dashboard** y **Consultas**; el menú ☰ muestra **Reportes**, **Configuración**, **Mi perfil**, **Ayuda** y **Salir**. Un rol sin esas secciones no ve la barra.
3. **Inicio de sesión** de un SUPERADMIN o ADMIN: el botón dice **Verificar con Google Authenticator**.
4. **Mi perfil → Contraseña:** se despliega dentro de la misma ventana. Escribe la nueva dos veces y **Guardar contraseña**: aparece *Contraseña actualizada* y *Mi perfil* sigue abierto. En el menú de tu nombre ya no está *Cambiar contraseña*.
5. **Mi perfil → Apariencia:** prueba **Oscuro** (grafito) y **Azul noche**; se conservan al volver a entrar. **Automático** con el equipo en oscuro usa grafito.
6. **Pie de página** (inicio, panel, aprobar y cancelar): ya no hay fila clara ni leyenda; los íconos de HIXSA e INSITECH van en blanco, al centro de la franja azul. En modo auditoría, solo HIXSA.

## Notas
- Los íconos se asignan por el texto del botón (`public/iconos.js`). Un botón nuevo con un texto conocido (*Guardar…*, *Eliminar…*, *Exportar…*) recibe su ícono solo. Para un ícono nuevo: agrégalo en `scripts/generar-iconos.py` y en las reglas de `public/iconos.js`, y corre `npm i --no-save lucide-static` y `python scripts/generar-iconos.py`.
- Las listas desplegables nativas (por ejemplo *Diario / Semanal*) no pueden mostrar íconos dentro de sus opciones en ningún navegador; se dejaron como están.
- Si cambian colores de `public/styles.css` o `panel/src/panel.css`, vuelve a generar los temas oscuros: `python scripts/generar-tema-oscuro.py`.
- Pendiente: manuales y documentación técnica (cuando lo autorices).
