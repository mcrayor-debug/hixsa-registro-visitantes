# Historial de versiones

## 4.3.9 (diciembre 2026)

### Nuevo
- **Incidencias de correo y WhatsApp** (*Bitácora → Incidencias*, filtro *Correo* / *WhatsApp*): todo correo que no se pudo enviar (pases, invitaciones, aprobaciones, reportes, alertas) y todo aviso de CallMeBot rechazado, con la posible causa en lenguaje normal y la respuesta completa del servicio (*Ver respuesta completa*). Las críticas avisan en la campana a ADMIN y SUPERADMIN, una vez cada 30 minutos por la misma causa.
- **Íconos en los botones de los correos:** *Registrar salidas*, *Recordar a recepción por WhatsApp*, *Aprobar visita*, *Rechazar* y *Ver reporte completo* (PNG blancos en `/img/correo/`).

### Cambios
- **Recordar a recepción por WhatsApp** (antes *Enviar por WhatsApp*): solo lo ven ADMIN, SUPERADMIN y SUPERVISOR, porque recepción se mandaría el aviso a sí misma. Recepción conserva la tarjeta y *Copiar lista*.
- **Correo de alerta:** recepción recibe su versión sin el botón de WhatsApp; los supervisores reciben un correo aparte con el botón. La prueba sin pendientes manda además la versión de supervisores a quien la pulsó.
- **Número de WhatsApp:** con 10 dígitos se guarda con **521** (formato que piden CallMeBot y WhatsApp para celulares de México).
- **Errores de CallMeBot** traducidos con la acción a seguir (por ejemplo, *APIKey is invalid* → usar 521 o pedir una llave nueva).

### Base de datos
- Migración `20261219_v4_3_9.sql`: tipos de incidencia `correo` y `whatsapp`; detalle hasta 1 500 caracteres.

## 4.3.8 (diciembre 2026)

### Cambios
- **Alertas de salidas sin registrar** pasan de *Calendario laboral* a **Correos y avisos**, con el interruptor general **Habilitar alertas**. Apagado: no sale ningún aviso automático (correo, recordatorio ni WhatsApp por CallMeBot); la configuración se conserva y Recepción sigue mostrando *Salidas pendientes* con sus botones manuales.
- El **plazo para registrar salidas** se queda en *Calendario laboral*, en su propio apartado.
- **Enviar alerta de prueba** sin salidas pendientes: manda a recepción un correo de ejemplo marcado **PRUEBA**, con una visita ficticia y el botón de WhatsApp. No crea visitas ni cambia estadísticas.
- **Reportes → Mensual:** *Este mes*, *Mes anterior* y *Elegir mes…*, igual que el Dashboard; solo el filtro activo queda en azul. *Mes anterior* siempre es el mes anterior a hoy.
- **Lista de meses** (Dashboard y Reportes): lista propia con esquinas redondeadas, mes elegido en azul y manejo con teclado. En celular se conserva el selector del teléfono.

### Base de datos
- Migración `20261218_v4_3_8.sql`: columna `alertas_salidas_habilitadas` (encendida por defecto).

## 4.3.7 (diciembre 2026)

### Nuevo
- **WhatsApp, opción A (sin costo):** botón **Enviar por WhatsApp** en *Salidas pendientes* de Recepción y en el correo de alerta. Abre WhatsApp con el mensaje ya escrito hacia el número de recepción; lo envía una persona desde su propio WhatsApp. También **Copiar lista**.
- **WhatsApp, opción B (automático, apagado por defecto):** avisos automáticos por CallMeBot al número de recepción junto con la alerta por correo. La llave va como secreto de Supabase (`CALLMEBOT_APIKEY`), nunca en la base ni en el panel. Botón **Enviar WhatsApp de prueba** y estado de la llave en la configuración. Si falla, se avisa a administración.
- **Configuración → Calendario laboral → Salidas y alertas:** nuevo apartado WhatsApp (número de recepción y las dos opciones).

### Cambios
- **Dashboard y Reportes:** la lista de meses es una píldora como los demás filtros y queda en azul al elegir un mes; **Mes anterior** con el mismo estilo. En Reportes, *Mes anterior* y el mes pasan al renglón de *Semanal / Mensual*.
- **Todo el panel:** campos con esquinas redondeadas.
- **Código de Google Authenticator:** más grande, en negritas y espaciado.

### Base de datos
- Migración `20261217_v4_3_7.sql`: `whatsapp_recepcion` (solo dígitos, 10 a 15) y `whatsapp_boton`; habilita `alerta_salidas_whatsapp`.

## 4.3.6 (diciembre 2026)

### Nuevo
- **Salidas no registradas:** plazo configurable para registrar una salida atrasada (2 días hábiles por defecto, contados desde el último día de la visita) con su **hora real**. Pasado el plazo el botón se bloquea y la visita queda como **Sin salida registrada** en las estadísticas (también lo valida el servidor).
- **Alertas por correo** (función nueva `alerta-salidas` + tarea programada): a la hora configurada (18:50) y recordatorio al día hábil siguiente (09:15). Siempre al correo de recepción; opcional a SUPERVISOR y a anfitriones (cada uno, solo sus visitas). WhatsApp queda preparado y apagado hasta conectar WhatsApp Business.
- **Recepción:** lista *Salidas pendientes* de días anteriores (en plazo).
- **Bitácora:** exportar a Excel la pestaña actual o todo junto (una hoja por bitácora), con verificación de identidad, marca de agua y registro en la bitácora.
- **Reportes (mensual) y Dashboard:** botón *Mes anterior* y lista de los últimos 12 meses.
- **Google Authenticator:** su ícono en el inicio de sesión, en la activación y en la confirmación antes de exportar.

### Correcciones
- **Dashboard → En sitio ahora:** ya no cuenta las salidas que nunca se registraron; solo quien está dentro de su horario de visita en este momento (las de varios días cuentan hasta su último día), en verde. Las demás aparecen aparte, en rojo, como *Sin salida registrada*.
- Pantalla del código de verificación: la tarjeta ya no se sale de la pantalla en celular.
- Dependencias: `dompurify` actualizado a 3.5.1 (aviso de seguridad nuevo); `npm audit` en 0.

### Base de datos
- Migración `20261216_v4_3_6.sql`: configuración de salidas y alertas, tabla `alertas_salidas` y permiso para que Recepción vea las salidas pendientes de días anteriores.

## 4.3.5 (diciembre 2026)

### Cambios
- **Configuración:** los apartados pasan a la izquierda. Escritorio: menú lateral con ícono y nombre; tableta (861–1099 px): solo íconos (el nombre aparece al pasar el cursor); celular: botón que abre los apartados desde la izquierda.
- **Pie de página:** los íconos de empresas se integran al renglón final, entre la dirección y el copyright (en celular, encima de la dirección).
- **AT&T** en blanco («AT&T Distribuidor Autorizado») en lugar del logo a color.
- **Ayuda:** se quitó la lista de novedades; se conserva la versión.
- Pantallas medianas: la barra superior ya no se parte en dos renglones.

## 4.3.4 (diciembre 2026)

### Nuevo
- **Borrar notificaciones** de la campana: ✕ en cada una y *Borrar todas*. Solo se ocultan para quien lo pide; las incidencias siguen en *Bitácora*.
- **Bitácora:** filtro rápido *Mes pasado*.
- Íconos en los apartados de *Configuración*, en las pestañas de *Bitácora*, en *Acceso para personal* y en *Cerrar sesión*.

### Cambios
- Pie de página: íconos blancos de ELOTHE, ACUYO, AXOKEN y SYS INTANGIBLES (antes salían como cuadros blancos). Un logo con fondo se muestra con el nombre de la empresa en lugar de un cuadro. En modo auditoría no se muestra la fila de empresas. Línea bajo el logo de HIXSA en celular y espacios más parejos.
- *Salir* ahora dice **Cerrar sesión** (menú de la foto, menú hamburguesa, *Mi perfil* y pantalla del código).
- Formulario de visitantes: se quitó la dirección bajo la hora de entrada (sigue en el pie).
- Celular: la ventana de notificaciones se ajusta al ancho de la pantalla.
- Migración `20261209_v4_3_4.sql`.

## 4.3.3 (diciembre 2026)

### Nuevo
- **Íconos** en pestañas, botones, menú de usuario, menú hamburguesa y selector de apariencia (panel y páginas públicas). Se asignan por el texto del botón (`public/iconos.js`); los dibujos (Lucide, licencia ISC) están en `public/iconos.css`, generado con `scripts/generar-iconos.py`.
- **Barra inferior fija en celular** con *Recepción*, *Dashboard* y *Consultas* (según el rol). El menú hamburguesa conserva el resto.
- **Tema Azul noche** y **Oscuro grafito** (reemplaza al negro): *Claro / Oscuro / Azul noche / Automático*. Automático usa grafito.
- Botones de verificación: *Verificar con Google Authenticator* y *Activar con Google Authenticator*.

### Correcciones
- *Cambiar contraseña* no funcionaba desde *Mi perfil* (al cerrarse Mi perfil se cerraba también la ventana de contraseña). Ahora es una sección desplegable dentro de *Mi perfil* y se quitó de los menús.

### Cambios
- Pie de página: sin la fila clara de empresas ni la leyenda de distribuidores; los íconos de las empresas van en blanco al centro de la franja azul (en auditoría, solo HIXSA).
- Migración `20261208_v4_3_3.sql` (tema `azul`).

## 4.3.2 (diciembre 2026)

### Nuevo
- **Modo oscuro** del panel (negro, botones neutros): selector *Claro / Oscuro / Automático* en *Mi perfil*, guardado en el usuario. Las páginas públicas, los PDF, los correos y el pase siguen en claro. La hoja oscura se genera con `scripts/generar-tema-oscuro.py`.
- **Bitácora en pestañas**: *Cambios en la configuración*, *Reportes enviados* e *Incidencias*, cada una con su paginación (25) en el servidor y filtros rápidos *Hoy*, *Ayer* y *Este mes*.
- **Confirmar contraseña** al asignarla desde *Usuarios → Editar*.

### Cambios
- Se quitó el botón *Copiar* de todos los campos de contraseña.
- Inicio: se quitó la dirección repetida sobre fondo blanco (queda en el pie de página).
- Pie de página: ícono de HIXSA al inicio e ícono de INSITECH (árbol) en lugar de su logo con nombre.
- Migración `20261201_v4_3_2.sql` (columna `tema` en perfiles).

## 4.3.1 (noviembre 2026)

### Correcciones
- Recuperar contraseña: el aviso salía con el estilo de error; ahora es verde.
- Espera de 60 segundos entre envíos (Supabase también lo limita) y botón que explica que el envío puede tardar.
- Si Supabase no puede enviar el correo de recuperación, se registra en *Bitácora → Incidencias* con la causa probable (en pantalla el mensaje no cambia, para no revelar qué correos tienen cuenta).

## 4.3.0 (noviembre 2026)

### Seguridad
- **Verificación en dos pasos** (Google Authenticator): obligatoria para SUPERADMIN y ADMIN, aplicada en la base de datos y en las Edge Functions; opcional para los demás desde *Mi perfil*. Un SUPERADMIN puede restablecerla.
- **Contraseñas robustas**: generador y medidor (12+ caracteres, mayúsculas, minúsculas, número y símbolo, sin nombre ni correo). Un administrador puede asignar una contraseña y pedir que se cambie al entrar.
- **Recuperar contraseña** desde el inicio de sesión (requiere SMTP propio en Supabase).
- **SUPERADMIN principal**: no se puede desactivar ni borrar; solo él lo transfiere, con verificación.
- **Exportaciones** con verificación (código MFA o contraseña), marca de agua en PDF y CSV, y registro en la bitácora.
- **Reportes por correo con enlace seguro**: el correo lleva solo un resumen; el detalle y los archivos se abren en el panel, con sesión y solo para sus destinatarios (usuarios del panel). Vencen a los 90 días.
- **Incidencias**: inicios de sesión fuera del horario de recepción o desde dispositivos nuevos, intentos fallidos (5 en 10 min avisan en la campana), errores de red y de la aplicación con su posible causa.

### Nuevo
- Modo auditoría: reporte **Solo HIXSA** y reporte **Todas las empresas** (lista aparte de destinatarios internos), manual y diario automático.
- **Ayuda**: acerca de, versión, soporte y novedades.
- **Pie de página** con la identidad de HIXSA, socios tecnológicos y redes sociales (en modo auditoría no muestra las demás empresas).
- Recepción: leyenda **Día inhábil** y botón **Sincronizar próximas** (también para el rol Recepción).
- Correos y avisos: aviso de destinatarios sin usuario en el panel.

### Cambios
- Se retiraron los textos de "reporte automático / sin IA" de los correos.
- Nuevas Edge Functions `reporte-enlace` y `registrar-evento`; migración `20261127_v4_3_0.sql`.

## 4.2.2 (noviembre 2026)

### Correcciones
- **Celular: tarjetas encimadas** en Dashboard, Reportes y Configuración. Una regla del formulario público (`.card { margin-top: -1.5rem }`) se aplicaba también al panel; ahora solo afecta al formulario.
- **Reportes mensual**: el selector de mes nativo salía más pequeño y en inglés en Android; ahora usa el mismo campo de fecha que el semanal (*Mes que contiene*).
- Campos del envío manual de reportes en celular con altura normal.

### Nuevo
- **Detalle de visitantes** opcional en Reportes (pantalla paginada, PDF y correo) y en *Enviar reporte ahora*. Los reportes automáticos no cambian.
- Columna **Empresa a visitar** en Consultas y en el detalle (solo con varias empresas).
- *Consultas → Por visitante*: hasta 200 resultados, de 10 en 10.
- Iniciales sin foto con fondo de tono bajo: **azul** para usuarios, **naranja** para visitantes.
- Configuración en celular con **selector desplegable** de apartados; Dashboard con filtros en un renglón deslizable.

### Cambios
- **Modo auditoría**: solo un punto amarillo junto al logo; el texto solo aparece en Configuración → Empresas. En Dashboard, Consultas y Reportes se muestra *Empresa a visitar: HIXSA* como texto fijo. Se retiró la leyenda de los correos de reportes.

## 4.2.1 (noviembre 2026)

### Correcciones
- **Consultas → Por visitante** dejaba el panel en blanco (faltaba importar la paginación).
- **Protección por sección**: si una pantalla falla, solo esa sección muestra un aviso y el resto del panel sigue funcionando.

### Nuevo
- **Días con horario especial** en el calendario laboral (p. ej. *Cena de fin de año, 09:00 a 14:00*): se reciben visitas solo en ese horario (formulario, invitaciones y servidor); la última entrada guarda el margen del horario normal. Al agregarlo, avisa cuántas visitas registradas quedan fuera. Se marca en amarillo en el calendario de Recepción.
- **Notificaciones**: botón para cerrar (también con Esc o clic fuera) y *Marcar como leídas* como botón.

### Cambios
- Migración `20261120_v4_2_1.sql`. Los días "sin visitas" siguen igual; los especiales cuentan como hábiles para reportes.

## 4.2.0 (noviembre 2026)

### Nuevo
- **Horario de recepción** editable (apertura 09:00, última entrada 17:45, cierre 18:00): formulario, invitaciones del personal y servidor. Las visitas pueden durar varios días.
- **Campana de notificaciones** en el panel (se actualiza cada minuto): pendientes de aprobación, cancelaciones, accesos no permitidos y bloqueados que intentan entrar; ADMIN y SUPERADMIN también reciben reportes no enviados, respaldos fallidos y cambios de bloqueo.
- **Cancelar visita** desde la ficha (Recepción, SUPERVISOR, ADMIN, SUPERADMIN) y desde el correo del visitante y del anfitrión (enlaces de un solo uso), con motivo obligatorio. Avisa por correo, cancela en los calendarios y se refleja en Dashboard, Reportes y reporte por correo.
- **Calendario de Recepción**: mes con colores por cantidad de visitas, hoy, festivos y fines de semana; lista del día y botón para abrir Google Calendar.
- **Respaldos** (Configuración, solo SUPERADMIN): manual con contraseña y fotos opcionales; automáticos semanal (8) y mensual (12) en Supabase, desactivables; importación en modo seguro (solo agrega lo que falte) con vista previa.
- **Paginación** en todas las listas y registros.

### Cambios
- *Tablero* ahora se llama **Dashboard**.
- Las visitas canceladas no cuentan como "vencidas sin uso" ni pueden registrar entrada.
- Nuevas Edge Functions `cancelar-visita` y `respaldos`; página `cancelar.html`; migración `20261118_v4_2_0.sql`; script `programar-respaldos.sql`.

## 4.1.1 (noviembre 2026)

### Nuevo
- Panel **totalmente responsivo**: en celular, menú hamburguesa con secciones, usuario, *Mi perfil*, *Cambiar contraseña* y *Salir*; las tablas se muestran como tarjetas.
- **Usuario en sesión** con foto y nombre (menú de usuario); **Mi perfil** para cambiar la propia foto. Los administradores también pueden cambiarla.
- **Calendario laboral** (Configuración): días festivos editables y carga de los días de descanso obligatorio de la LFT.
- Visitas **solo en días hábiles**: entrada y salida de lunes a viernes, sin festivos (se permite cruzar un fin de semana). Formulario, servidor y *Nueva invitación*.
- **Depurar información** (anonimiza, conserva estadísticas): más de 365 días, rango, tipo y completa (SUPERADMIN), filtros por tipo de visitante y motivo, vista previa, respaldo CSV y confirmación. Reemplaza al borrado de perfiles en el panel.
- **Bitácora**: reenvíos de pase, invitaciones del personal y depuraciones.

### Cambios
- **Reporte diario**: trae el día hábil anterior (el lunes llega el del viernes; corrige que el viernes no se reportaba); no se envía en festivo.
- **Reporte semanal** (correo y pestaña Reportes): solo lunes a viernes.
- Reportes: *Enviar reporte ahora* pasa arriba, con fondo suave.
- Nueva Edge Function `depurar-informacion`; migración `20261116_v4_1_1.sql`.

## 4.1.0 (noviembre 2026)

### Nuevo
- **Favicon e ícono de app** de HIXSA (SVG, con versiones PNG de 32, 180 y 512 px).
- **Nueva invitación desde el panel** (Consultas → Por visitante, Configuración → Visitantes): reutiliza los datos e identificación del visitante, queda aprobada, avisa al anfitrión y envía un QR nuevo. Visitante restringido: la aprueba el anfitrión.
- **Editar usuarios**: nombre, correo (también el de acceso) y celular.
- **Editar visitantes**: nombre, correo, teléfono, empresa, identificación y selfie; aplica al perfil y a sus visitas próximas. Si cambia el correo, se reenvían sus pases.
- **Bitácora** con filtro de fechas y apartado, páginas de 25 y agrupada por día.
- **Reportes**: botón *Enviar ahora* (diario o semanal, eligiendo la fecha) para roles con permiso de exportar.
- **Calendario**: el correo de recepción recibe todas las visitas automáticamente; botón *Sincronizar visitas próximas*.
- **Gráficas de dona**: estado de las visitas (Consultas) y motivo (Tablero).
- **Formulario**: logos pequeños en la lista de empresas; opción de mostrar solo el nombre del anfitrión; al escribir un correo con perfil se envía el código automáticamente (aviso genérico).
- **Importación**: vista previa del servidor (nuevas, a actualizar, omitidas) y opción de actualizar lo ya importado.
- **Recepción**: *Visitas de hoy* muestra el rango de horas.

### Cambios
- Nueva Edge Function `crear-invitacion`; migración `20261113_v4_1_0.sql`.
- Estilo del botón *Enviarme otro código* en el formulario.

## 4.0.0 (noviembre 2026)

Versión 4 completa (fases 1 a 4).

### Nuevo
- **Documentación**: guía de instalación desde cero, documentación técnica (arquitectura, modelo de datos, seguridad, funciones, cómo hacer cambios), manual del visitante (modo normal y auditoría) y manual del personal, en Markdown y PDF con la identidad de HIXSA.
- Diagramas editables en `docs/diagramas/` (Mermaid).

### Mantenimiento
- jsPDF 4.2.1, jspdf-autotable 5.0.9 y DOMPurify 3.4.17: **0 vulnerabilidades** en el código que llega al navegador.
- Panel dividido en partes que cargan bajo demanda: la carga inicial baja de ~1.6 MB a ~540 KB; PDF y gráficas solo se descargan al usarse.
- Vite se mantiene en 5.4: sus avisos solo afectan a su servidor de desarrollo, que el proyecto no usa.

## 4.0.0-fase.3 (noviembre 2026)

### Nuevo
- **Consultas** en tres grupos: *por fecha* (con “quién estuvo”, “sin salida registrada” y duración promedio), *por visitante* (historial, estado actual de su invitación y **reenviar QR**) y *de seguridad* (activos ahora, QR usados fuera de horario, intentos con QR vencido y **log de auditoría** exportable).
- **Pestaña Reportes** semanal y mensual: Total, Únicos, Puntual y Exportar; visitas por día, horas pico, nuevos contra recurrentes, invitaciones vencidas sin uso, resumen del mes, top 10, ocupación por franja horaria y visitas por anfitrión y área.
- **PDF** con la identidad de HIXSA en consultas, reportes y log de auditoría; envío por correo con CSV y PDF.
- **Reportes automáticos desde Supabase** (pg_cron): diario de lunes a viernes 07:00 y semanal los lunes 07:05, con modo auditoría. Botón de prueba para el SUPERADMIN.
- **Calendario**: el pase incluye invitación `.ics` y enlace “Agregar a Google Calendar”; los correos configurados reciben **todas** las visitas como invitación (y la cancelación si el anfitrión rechaza).
- **Importación** de Glide (`visitantes.csv` y `Visitas.csv`) y de la plantilla HIXSA, con vista previa, sin duplicados y copia de fotos.
- **Borrado de perfiles** con filtros (solo SUPERADMIN): borra perfil y fotos y anonimiza el historial.
- Recepción ve **ACCESO NO PERMITIDO** también en pases de otro día (antes: “no encontrado”) y el intento queda registrado.
- Mensaje claro cuando una empresa no tiene anfitriones.

### Cambios
- Se retiraron el workflow de GitHub `reporte-diario.yml` y `scripts/reporte-diario.mjs`. **Ya no se usa la API de Claude.**
- Indicadores calculados en un solo módulo compartido: `supabase/functions/_shared/estadisticas.js` (panel y correos dan las mismas cifras).
- Visitas con `origen` (formulario, glide, importacion); las importadas no cuentan en puntualidad.

## 4.0.0-fase.2 (noviembre 2026)

### Nuevo
- **Validación de horario en el servidor**: la entrada solo se registra desde N minutos antes (configurable, 10 por defecto) hasta la tolerancia. Fuera de eso, Recepción ve **ACCESO NO PERMITIDO** con el motivo (llegada anticipada, tarde, fecha no asignada, pase caducado) y una sugerencia.
- **Entrada autorizada**: si el problema es autorizable (llegó antes o tarde el mismo día, o el anfitrión aún no aprueba), Recepción puede autorizar con **motivo obligatorio**; queda registrado y no cuenta como puntual. Las salidas siempre se permiten.
- **Intentos de acceso**: cada rechazo o autorización queda guardado (base de las consultas de seguridad de la fase 3).
- **Aprobación del anfitrión**: recibe un correo con **Aprobar / Rechazar** (página de confirmación, enlace de un solo uso). Sin anfitrión con correo, valida Recepción. Se avisa al visitante del resultado.
- **Visitantes recurrentes**: recuperan sus datos con su correo y un **código de 6 dígitos** (10 min, 5 intentos); se reutilizan sus fotos. Casilla “Guardar mis datos” para los nuevos.
- **Selfie obligatoria** para quien accede a salas de juntas.
- **Equipo de cómputo** opcional: tipo, marca y número de serie.
- **Perfiles de visitantes** y **bloqueos** (no deseado, restringido, bloqueado) en Configuración → Visitantes, con aviso por correo a los SUPERADMIN y a sus anfitriones.
- **Ficha de Recepción** con QR del pase, identificación, selfie, equipo, estado de aprobación, alertas e historial de intentos; diseño para celular y tablet con acciones siempre visibles.

### Cambios
- Los estados de visita ahora incluyen “Pendiente de aprobación”, “Rechazada” y “Vencido sin uso”.
- El botón de llegada se llama “Registrar entrada” y siempre valida en el servidor.
- Nuevas Edge Functions: `visitante-recurrente`, `aprobar-visita`, `gestionar-visitante`. Nueva página `aprobar.html`.

## 4.0.0-fase.1 (noviembre 2026)

### Nuevo
- **Identidad oficial HIXSA**: paleta del Manual de Identidad (azul #0047BA, cian #00A9E0, naranja #F38A00, amarillo #FFCD00), tipografía Calibri y logotipo en formulario, panel y correos.
- **Bienvenida por empresa**: pantalla completa para elegir la empresa a visitar (botones con logo y lista). En **modo auditoría** solo aparece HIXSA.
- **Empresas a visitar** configurables (nombre, logo, botón o lista, orden, activa) y **logo del sistema** editable.
- **Modo auditoría** aplicado en la base de datos: el panel y los reportes solo muestran la empresa principal.
- **Roles con permisos**: SUPERADMIN, ADMIN, SUPERVISOR, RECEPCIÓN y CONSULTA, con secciones, alcance de consulta (hoy, semana, sin límite) y permiso de exportar. El SUPERADMIN crea, edita y borra roles y usuarios.
- **Nombre y apellidos** por separado; **empresa de origen** y **empresa a visitar** como campos distintos.
- **Anfitriones**: celular, foto (privada) y varias empresas; el formulario los filtra por la empresa elegida.
- **Tolerancia de llegada** configurable (minutos).
- **Bitácora de cambios**: quién cambió qué y cuándo en usuarios, roles, empresas, anfitriones y configuración.
- Botón visible **“Acceso para personal”** en la bienvenida y en el formulario.

### Cambios
- El rol `admin` se conserva como ADMIN y `consulta` como CONSULTA; CONSULTA ya no exporta ni envía reportes.
- El formulario obtiene empresas y anfitriones con la función pública `config_publica()` (sin acceso directo a tablas).
- Ya no se cargan fuentes de Google; las cabeceras de seguridad se ajustaron.
- Migraciones en `supabase/migrations/` (la primera: `20261110_v4_fase1.sql`).

## 3.0.0 (noviembre 2026)

### Nuevo
- Panel interno migrado a **React 18 + Vite**, publicado en `/admin/` (`admin.html` redirige).
- **Recepción**: lector de QR con la cámara, ficha de la visita y registro de **llegada y salida reales**.
- **Aviso al anfitrión** por correo cuando llega su visita (activable en Configuración).
- **Directorio de anfitriones** administrable; el formulario muestra solo nombre y área.
- **Identificación** en el registro: tipo (INE, licencia, pasaporte, ID de empresa, otro) y foto, guardada en un bucket privado.
- **Tablero de estadísticas**: asistencia, en sitio, duración real, visitas por día, hora de llegada, motivos, anfitriones y empresas.
- Nueva Edge Function `registrar-acceso`.
- Reporte diario: asistencia, visitas que no se presentaron y visitas sin salida registrada.

### Cambios
- Cloudflare publica la carpeta `dist` (antes `public`); requiere `npm install` en local.
- `scripts/build-config.js` pasa a `build-config.cjs`; nuevo `scripts/build.mjs`.
- Cabeceras: cámara permitida para el sitio e imágenes de Supabase Storage.

## 2.0.0 (octubre 2026)

### Nuevo
- Fecha y hora de entrada y salida elegidas por el visitante.
- Pase con código QR (folio + huella de datos y horario) enviado por correo y mostrado en pantalla.
- Panel interno con inicio de sesión: Consultas (filtros, CSV, reporte por correo) y Configuración (usuarios, roles, correos, bitácora).
- Validación del pase al escanear el QR.
- Edge Functions: `registrar-visita`, `admin-usuarios`, `enviar-reporte`.
- Reporte diario automático con API de Supabase y API de Claude (GitHub Actions, 07:00 CDMX).
- Conexión MCP a Supabase (solo lectura) y skill `reporte-visitas` para Claude Code.
- Verificación automática (CI) en cada push.

### Cambios
- El público ya no inserta directo en la base: todo pasa por `registrar-visita`.
- Modelo de datos v2 con migración segura desde la v1.

## 1.0.0
- Formulario público de registro con paleta HIXSA, Supabase con RLS y despliegue en Cloudflare Pages.
