# Despliegue de la versión 4.3.6

Requiere la 4.3.5 desplegada. Lleva **migración**, **dos funciones** (una nueva), **una tarea programada nueva** y dependencias actualizadas. Ejecuta los comandos uno por uno.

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
Copia el contenido de `v4.3.6-archivos.zip` encima de la carpeta del proyecto, reemplazando archivos.

## 3. Base de datos
Supabase → **SQL Editor → New query** → pega `supabase/migrations/20261216_v4_3_6.sql` → **Run**.

**Qué deberías ver:** una fila con `2 | true | 18:50:00 | true | 09:15:00`.

## 4. Funciones
```powershell
npx supabase functions deploy registrar-acceso --no-verify-jwt --use-api
```
```powershell
npx supabase functions deploy alerta-salidas --no-verify-jwt --use-api
```
**Qué deberías ver:** `Deployed Functions on project …` dos veces. `alerta-salidas` es nueva; usa el mismo `REPORTES_SECRETO` que ya tienes, no hay secretos nuevos.

## 5. Tarea programada de las alertas
Requiere que `programar-reportes.sql` ya se haya ejecutado (usa el secreto `reportes_secreto` del Vault).

**SQL Editor → New query** → pega `supabase/programar-alertas.sql`. **En la consulta, no en el archivo**, reemplaza `TU_PROJECT_REF` por el project ref → **Run**.

**Qué deberías ver:** la lista de tareas con `hixsa-alerta-salidas` y `active = true`, además de las de reportes y respaldos.

> La tarea corre cada 10 minutos de 08:00 a 21:50; la función decide si ya es la hora configurada y envía cada aviso **una sola vez al día**, solo en días hábiles. No guardes el archivo con el valor real.

## 6. Publicar el sitio
Esta versión cambia dependencias (`package.json`), por eso primero:
```powershell
npm install
```
```powershell
npm audit --omit=dev
```
**Qué deberías ver:** `found 0 vulnerabilities`. No ejecutes `npm audit fix --force`.
```powershell
npm run build
```
```powershell
git add -A
git commit -m "feat: versión 4.3.6"
git push
```
**Qué deberías ver:** `✔ Build listo` y `main -> main` sin *rejected*. Cuando Cloudflare termine, recarga con **Ctrl + F5**.

## 7. Configurar
1. **Configuración → Correos y avisos:** confirma el **correo de recepción** (las alertas siempre van ahí).
2. **Configuración → Calendario laboral → Salidas y alertas:** revisa el plazo (2 días hábiles), las horas (18:50 y 09:15) y si también van a SUPERVISOR o a anfitriones → **Guardar salidas y alertas**.
3. Pulsa **Enviar alerta de prueba**. Si hay visitas sin salida, llega el correo a recepción; si no, el panel avisa que no se envió nada.

## 8. Verificación
1. **Dashboard:** *En sitio ahora* (verde) solo cuenta a quien está dentro de su horario; las entradas de días anteriores sin salida aparecen en *Sin salida registrada* (rojo) y en la lista de abajo. La lista **Elegir mes…** cambia el periodo.
2. **Recepción:** si hay salidas de días anteriores, aparece **Salidas pendientes**. Al abrir una, **Registrar salida** pide la **hora real** (sugiere el fin de la visita). Pasado el plazo, la ficha muestra *Plazo para registrar la salida vencido* y no deja registrarla.
3. **Reportes → Mensual:** **Mes anterior** y la lista de meses cambian el periodo.
4. **Configuración → Bitácora:** **Exportar esta pestaña** y **Exportar todo** piden tu código y descargan un Excel (todo junto: una hoja por bitácora, con la marca *Exportado por…* al final).
5. **Inicio de sesión de un SUPERADMIN o ADMIN:** el campo del código y el botón muestran el ícono de Google Authenticator.
6. Al día hábil siguiente, a las 18:50 y 09:15, llegan las alertas si hay salidas pendientes. En **Supabase → Database → Cron Jobs → hixsa-alerta-salidas** se ven las ejecuciones.

## Notas
- **WhatsApp:** aparece en *Salidas y alertas* desactivado. Para usarlo se necesita una cuenta de WhatsApp Business verificada por Meta, un número y plantillas aprobadas; tiene costo por mensaje. Queda en *Ideas para versiones futuras*.
- El servidor también valida el plazo y la hora real: aunque alguien intente registrar una salida vencida, se rechaza.
- Pendiente: manuales, documentación técnica y las arquitecturas (sistema, seguridad y base de datos), cuando los pidas.
