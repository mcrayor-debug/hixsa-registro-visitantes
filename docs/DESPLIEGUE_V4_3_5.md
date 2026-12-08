# Despliegue de la versión 4.3.5

Requiere la 4.3.4 desplegada. **Sin migración ni cambios en funciones**: solo se publica el sitio. Ejecuta los comandos uno por uno.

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
Copia el contenido de `v4.3.5-archivos.zip` encima de la carpeta del proyecto, reemplazando archivos (incluye `public/img/socios/att.webp`, ahora en blanco).

## 3. Publicar el sitio
```powershell
npm run build
```
```powershell
git add -A
git commit -m "feat: versión 4.3.5"
git push
```
**Qué deberías ver:** `✔ Build listo` y `main -> main` sin *rejected*. Cuando Cloudflare termine, recarga con **Ctrl + F5** (en el celular, cierra y vuelve a abrir la pestaña).

## 4. Verificación
1. **Configuración en escritorio:** los apartados aparecen en una columna a la izquierda, con ícono y nombre; el elegido se marca en azul.
2. **Ventana más angosta (o tableta):** la columna muestra solo íconos; al pasar el cursor aparece el nombre. La barra superior sigue en un solo renglón.
3. **Configuración en celular:** arriba aparece un botón con el apartado actual; al tocarlo se abre el menú desde la izquierda y se cierra al elegir uno (o con ×).
4. **Pie de página:** los íconos de empresas van en el renglón final, entre la dirección y el copyright; en celular, encima de la dirección. AT&T aparece en blanco. En modo auditoría ese renglón muestra solo dirección y copyright.
5. **Ayuda:** muestra la versión y ya no la lista de novedades.

## Notas
- Pendiente: manuales y documentación técnica (cuando lo autorices).
