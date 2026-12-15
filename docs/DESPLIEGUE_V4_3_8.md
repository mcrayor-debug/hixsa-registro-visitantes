# Despliegue de la versión 4.3.8

Requiere la 4.3.7 desplegada. Lleva **migración** y **una función**. Sin dependencias ni secretos nuevos. Ejecuta los comandos uno por uno.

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
Copia el contenido de `v4.3.8-archivos.zip` encima de la carpeta del proyecto, reemplazando archivos. Incluye un archivo nuevo: `panel/src/components/SelectorMes.jsx`.

## 3. Base de datos
Supabase → **SQL Editor → New query** → pega `supabase/migrations/20261218_v4_3_8.sql` → **Run**.

**Qué deberías ver:** una fila `true | true | true | 2` (alertas habilitadas, alerta y recordatorio activos, plazo de 2 días). Si cambiaste algo en la 4.3.7, verás tus valores; lo importante es que la primera columna sea `true`.

## 4. Función
```powershell
npx supabase functions deploy alerta-salidas --no-verify-jwt --use-api
```
**Qué deberías ver:** `Deployed Functions on project …`.

> Despliega la función **después** de la migración: la función lee la columna nueva.

## 5. Publicar el sitio
```powershell
npm run build
```
```powershell
git add -A
git commit -m "feat: versión 4.3.8"
git push
```
**Qué deberías ver:** `✔ Build listo` y `main -> main`. Cuando Cloudflare termine, recarga con **Ctrl + F5**.

## 6. Verificación
1. **Configuración → Correos y avisos:** debajo de los correos aparece **Alertas de salidas sin registrar** con **Habilitar alertas** marcado y tus horas, destinatarios y WhatsApp como estaban.
2. Desmarca **Habilitar alertas**: se ocultan las opciones. **Guardar alertas** → mensaje *Alertas apagadas*. Vuelve a marcarla y guarda (o déjala apagada si así lo quieres).
3. **Enviar alerta de prueba** (sin salidas pendientes): llega a recepción un correo **PRUEBA · …** con el aviso amarillo *Correo de ejemplo*, una visita ficticia y los botones *Registrar salidas* y *Enviar por WhatsApp*. Los supervisores y anfitriones no lo reciben.
4. **Configuración → Calendario laboral:** el apartado **Plazo para registrar salidas** (2 días hábiles) con **Guardar plazo**.
5. **Dashboard:** **Elegir mes…** abre una lista redondeada; con flechas y Enter también se elige. El mes elegido queda en azul.
6. **Reportes → Mensual:** **Este mes**, **Mes anterior** y **Elegir mes…**. Elige, por ejemplo, septiembre y luego pulsa **Mes anterior**: el periodo debe ser **noviembre 2026** (el anterior a hoy), no agosto.
7. **Celular:** *Elegir mes…* abre el selector del teléfono (es lo esperado).
8. **Recepción:** con las alertas apagadas, *Salidas pendientes* sigue mostrando **Enviar por WhatsApp** y **Copiar lista**.

## Notas
- Con las alertas apagadas, la tarea programada sigue corriendo cada 10 minutos pero no envía nada; no hace falta tocar `programar-alertas.sql`.
- Pendiente: manuales, documentación técnica y las arquitecturas (sistema, seguridad y base de datos), cuando los pidas.
