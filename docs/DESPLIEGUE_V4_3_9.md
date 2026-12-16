# Despliegue de la versión 4.3.9

Requiere la 4.3.8 desplegada. Lleva **migración**, **todas las funciones** (cambió el módulo compartido de correo) e **íconos nuevos** del sitio. Sin secretos ni dependencias nuevas. Ejecuta los comandos uno por uno.

## 1. Preparar la carpeta (antes de copiar el zip)
```powershell
cd "C:\Users\mario.rivera\Documents\MARIO\HIXSA\APP REG VISITAS CLAUDE\PROYECTO CLAUDE\VERSION_QR_ADMIN\files_regitro hixsa_2\hixsa-registro-visitantes\hixsa-registro-visitantes"
```
```powershell
git status --short
```
**Qué deberías ver:** nada. Si muestra cambios: `git add -A`, `git commit -m "cambios pendientes"`. Luego:
```powershell
git pull --rebase origin main
```

## 2. Copiar los archivos
Copia el contenido de `v4.3.9-archivos.zip` encima de la carpeta del proyecto, reemplazando archivos. Archivos nuevos: `supabase/functions/_shared/incidencias.ts` y la carpeta `public/img/correo/` (6 íconos).

## 3. Base de datos
Supabase → **SQL Editor → New query** → pega `supabase/migrations/20261219_v4_3_9.sql` → **Run**.

**Qué deberías ver:** tres filas: `incidencias_severidad`, `incidencias_textos`, `incidencias_tipo`.

> Corre la migración **antes** de desplegar las funciones: sin ella, las incidencias de correo y WhatsApp no se pueden guardar (el envío no se afecta, pero no queda registro).

## 4. Funciones
Todas usan el módulo de correo, así que se despliegan todas:
```powershell
npx supabase functions deploy --no-verify-jwt --use-api
```
**Qué deberías ver:** la lista de las 18 funciones y `Deployed Functions on project …`. Tarda unos minutos.

## 5. Publicar el sitio
```powershell
npm run build
```
```powershell
git add -A
git commit -m "feat: versión 4.3.9"
git push
```
**Qué deberías ver:** `✔ Build listo` y `main -> main`. Cuando Cloudflare termine, recarga con **Ctrl + F5**.

> Los íconos de los correos se cargan desde el sitio publicado (`PUBLIC_SITE_URL`). Si ese secreto no está configurado, los botones salen sin ícono (funcionan igual).

## 6. Número de WhatsApp
Tu número ya está guardado como `5215551098445` y no hay que tocarlo. Si en el futuro capturas uno de 10 dígitos, el panel lo guarda con 521.

## 7. Verificación
1. **Recepción** con tu usuario: la tarjeta *Salidas pendientes* muestra **Recordar a recepción por WhatsApp** (con ícono) y **Copiar lista**.
2. **Recepción** con el usuario de recepción: solo **Copiar lista**.
3. **Correos y avisos → Enviar alerta de prueba** (sin pendientes): el mensaje dice que se envió el ejemplo a recepción *y la versión con el botón de WhatsApp a* tu correo.
   - Correo de recepción: solo **Registrar salidas**, con ícono.
   - Tu correo: **Registrar salidas** y **Recordar a recepción por WhatsApp**, con íconos.
4. **Bitácora → Incidencias → Tipo:** aparecen **Correo** y **WhatsApp**.
5. **Prueba de incidencia (opcional):** en *Correos y avisos → WhatsApp* cambia un dígito del número, guarda y pulsa **Enviar WhatsApp de prueba**. El panel dice que la llave no corresponde al número; en *Incidencias* aparece un **Aviso · WhatsApp** con *Ver respuesta completa*. **Regresa el número a `5215551098445` y guarda.**

## Notas
- Las incidencias se conservan 90 días, igual que las de acceso.
- La guía `Guia_WhatsApp_Alertas_Registro_Visitas_HIXSA.pdf` está actualizada a esta versión.
- Pendiente: manuales, documentación técnica y las arquitecturas (sistema, seguridad y base de datos), cuando los pidas.
