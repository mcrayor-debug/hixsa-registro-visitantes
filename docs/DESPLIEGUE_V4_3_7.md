# Despliegue de la versión 4.3.7

Requiere la 4.3.6 desplegada. Lleva **migración**, **una función** y, solo si activas la opción B, **un secreto nuevo**. Sin dependencias nuevas. Ejecuta los comandos uno por uno.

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
Copia el contenido de `v4.3.7-archivos.zip` encima de la carpeta del proyecto, reemplazando archivos.

## 3. Base de datos
Supabase → **SQL Editor → New query** → pega `supabase/migrations/20261217_v4_3_7.sql` → **Run**.

**Qué deberías ver:** una fila `NULL | true | false` (número vacío, botón activo, automático apagado).

## 4. Función
```powershell
npx supabase functions deploy alerta-salidas --no-verify-jwt --use-api
```
**Qué deberías ver:** `Deployed Functions on project …`.

## 5. Publicar el sitio
```powershell
npm run build
```
```powershell
git add -A
git commit -m "feat: versión 4.3.7"
git push
```
**Qué deberías ver:** `✔ Build listo` y `main -> main`. Cuando Cloudflare termine, recarga con **Ctrl + F5**.

## 6. Configurar WhatsApp — opción A (sin costo)
**Configuración → Calendario laboral → Salidas y alertas → WhatsApp:**
1. Escribe el **número de WhatsApp de recepción** (10 dígitos; se guarda con lada 52).
2. Deja marcado **Botón “Enviar por WhatsApp”** → **Guardar salidas y alertas**.

Con eso aparece el botón en *Salidas pendientes* y en el correo de alerta. Quien lo pulsa envía el mensaje desde **su** WhatsApp (celular o WhatsApp Web).

## 7. Opción B — avisos automáticos por CallMeBot (opcional)
Antes de activarla:
- CallMeBot es un servicio de terceros, **gratuito solo para uso personal**; el mensaje llega desde el número de CallMeBot, no desde uno de HIXSA, y puede dejar de funcionar sin aviso. Para uso formal/empresarial la vía oficial es WhatsApp Business (con costo).
- La llave queda ligada al número de recepción: si cambia el número, hay que sacar otra llave.

**En el celular de recepción:**
1. Agrega el contacto de CallMeBot con el número que indica su página oficial (callmebot.com → *WhatsApp API*; el número cambia de vez en cuando, tómalo de ahí).
2. Envíale por WhatsApp: `I allow callmebot to send me messages`
3. Responde con un mensaje que incluye tu **apikey**. No la compartas por chat ni correo.

**En tu computadora** (escribe tú la llave en lugar de `LA_LLAVE`, directo en PowerShell):
```powershell
npx supabase secrets set CALLMEBOT_APIKEY=LA_LLAVE
```
**Qué deberías ver:** `Finished supabase secrets set.` (no hace falta volver a desplegar la función). Borra el comando del historial si lo deseas: `Clear-History`.

**En el panel:** recarga *Salidas y alertas*; debe decir **Llave de CallMeBot en Supabase: configurada**. Marca **Avisos automáticos por CallMeBot** → **Guardar** → **Enviar WhatsApp de prueba**. Debe llegar un mensaje al celular de recepción.

## 8. Verificación
1. **Dashboard:** la lista de meses es una píldora; al elegir un mes queda azul. Revisa también en tema oscuro y azul noche.
2. **Reportes → Mensual:** junto a *Semanal / Mensual* aparecen **Mes anterior** y el mes (en azul).
3. **Inicio de sesión con código:** el código se ve grande y en negritas; los campos tienen esquinas redondeadas.
4. **Recepción → Salidas pendientes:** **Enviar por WhatsApp** abre WhatsApp con la lista; **Copiar lista** la copia.
5. **Enviar alerta de prueba:** el correo incluye el botón verde **Enviar por WhatsApp**; con la opción B activa, además llega el WhatsApp automático.

## Notas
- Si CallMeBot rechaza un envío, la alerta por correo sale igual y administración recibe una notificación en el panel.
- Para apagar la opción B basta desmarcarla; para retirarla por completo: `npx supabase secrets unset CALLMEBOT_APIKEY`.
- Pendiente: manuales, documentación técnica y las arquitecturas (sistema, seguridad y base de datos), cuando los pidas.
