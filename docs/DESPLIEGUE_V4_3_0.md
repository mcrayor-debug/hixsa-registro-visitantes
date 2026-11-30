# Despliegue de la versión 4.3.0

Requiere la 4.2.2 desplegada. **Ejecuta los comandos uno por uno.** Esta versión exige verificación en dos pasos a SUPERADMIN y ADMIN: sigue el orden.

## 0. Antes de empezar (importante)
1. **Cada SUPERADMIN y ADMIN debe tener Google Authenticator instalado** en su celular. Al entrar después del despliegue, el panel les mostrará un código QR para activarlo; sin eso no podrán usar el panel.
2. **Cada destinatario de reportes debe tener usuario en el panel** (los reportes ahora se abren con sesión). Da de alta con el rol **CONSULTA** a quien no lo tenga (por ejemplo, Dirección).

## 1. Correo de Supabase por Resend (recuperar contraseña)
Sin este paso, la recuperación de contraseña solo llega a los miembros de tu equipo de Supabase.

1. En **Resend → Domains**, confirma que tu dominio de envío esté **Verified** (pendiente desde versiones anteriores: `visitas.hixsa.com`).
2. En **Resend → API Keys**, crea una llave con permiso **Sending access** (no pegues la llave en ningún chat ni archivo).
3. En **Supabase → Authentication → Emails → SMTP Settings**, activa **Enable custom SMTP** y llena:
   - **Sender email:** `recepcion@visitas.hixsa.com` · **Sender name:** `HIXSA Visitas`
   - **Host:** `smtp.resend.com` · **Port:** `465` · **Username:** `resend` · **Password:** la llave del paso 2
4. En **Supabase → Authentication → URL Configuration**:
   - **Site URL:** `https://hixsa-registro-visitantes.mcrayor.workers.dev`
   - **Redirect URLs:** agrega `https://hixsa-registro-visitantes.mcrayor.workers.dev/admin/`
5. (Opcional) En **Authentication → Emails → Templates → Reset Password**, traduce el asunto a "Recupera tu contraseña del panel de visitas".

## 2. Preparar la carpeta (antes de copiar el zip)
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

## 3. Copiar los archivos
Copia el contenido de `v4.3.0-archivos.zip` encima de la carpeta del proyecto, reemplazando archivos.

## 4. Base de datos
Supabase, proyecto **hixsa-visitantes** (la dirección contiene `ziqfcmgufkeydulgtnvl`) → **SQL Editor → New query** → pega `supabase/migrations/20261127_v4_3_0.sql` → **Run**.

**Qué deberías ver:** `usuarios_con_mfa_obligatorio` (cuántos SUPERADMIN y ADMIN activos hay) y `superadmin_principal = mario.rivera@hixsa.com`.

> Desde este momento, los SUPERADMIN y ADMIN con la sesión abierta verán el panel vacío hasta activar la verificación. Es normal: sigue con los pasos 5 y 6 y vuelvan a entrar.

## 5. Funciones (todas)
Esta versión cambia el módulo de autenticación que comparten casi todas las funciones, así que se despliegan todas con un solo comando:
```powershell
npx supabase functions deploy --no-verify-jwt --use-api
```
**Qué deberías ver:** la lista de funciones desplegadas, incluidas las nuevas `reporte-enlace` y `registrar-evento` (17 en total), y al final `Deployed Functions on project ziqfcmgufkeydulgtnvl`.

## 6. Publicar el sitio
```powershell
npm install
```
```powershell
npm run build
```
```powershell
git add -A
git commit -m "feat: versión 4.3.0"
git push
```
**Qué deberías ver:** `✔ Build listo` y `main -> main` sin *rejected*. Cuando Cloudflare termine, recarga con **Ctrl + F5**.

## 7. Primer acceso de cada SUPERADMIN y ADMIN
1. Entra con correo y contraseña.
2. Aparece **Activa la verificación en dos pasos**: en Google Authenticator toca **+ → Escanear código QR** y escanea.
3. Escribe el código de 6 dígitos y toca **Activar verificación**.
4. En adelante, cada inicio de sesión pedirá el código.

## 8. Configuración inicial
1. **Configuración → Correos y avisos:** revisa el aviso de destinatarios sin usuario. En **Modo auditoría: reporte de todas las empresas**, escribe los **destinatarios internos** y marca qué reportes diarios automáticos quieres.
2. **Configuración → Usuarios:** confirma que Mario aparezca como **SUPERADMIN principal**.

## 9. Verificación
1. **Inicio de sesión → ¿Olvidaste tu contraseña?** con tu correo: llega el enlace; al abrirlo, el panel pide la contraseña nueva.
2. **Consultas → CSV o PDF:** pide tu código; el archivo trae al final "Exportado por… Confidencial"; en **Bitácora** aparece *Exportación*.
3. **Reportes → Enviar reporte ahora:** el correo llega **sin adjuntos** y con el botón **Ver reporte completo**; al abrirlo, entra al panel y muestra el reporte.
4. Con el modo auditoría activo, marca **Todas las empresas** y envía: llegan dos correos.
5. **Configuración → Bitácora → Incidencias:** aparece tu inicio de sesión si fue fuera de horario o desde un dispositivo nuevo.
6. **Recepción:** un sábado muestra **Día inhábil**; **Sincronizar próximas** funciona.
7. El pie de página aparece en el formulario y en el panel; **Ayuda** muestra la versión 4.3.0.

## Si alguien pierde su celular
- **Un ADMIN o un SUPERADMIN (no el único):** otro SUPERADMIN entra a **Usuarios → Editar → Restablecer verificación en dos pasos**. La persona la vuelve a activar al entrar.
- **Si el único SUPERADMIN pierde el acceso:** en el SQL Editor (reemplaza el correo):
  ```sql
  delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'mario.rivera@hixsa.com');
  ```
  Al entrar, el panel pedirá activarla de nuevo.

## Notas
- Los enlaces de reportes vencen a los **90 días**. Los correos enviados antes de esta versión conservan sus adjuntos.
- El aviso de intentos fallidos se activa con 5 intentos en 10 minutos para el mismo correo.
- Pendiente: manuales y documentación técnica de la 4.3.0 (cuando lo autorices).
