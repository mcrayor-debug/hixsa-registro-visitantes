// =====================================================================
// Edge Function: registrar-evento
//   sesion       (con sesión)  → inicio de sesión: dispositivo nuevo y fuera del horario de recepción
//   fallo_login  (sin sesión)  → intento fallido; 5 en 10 minutos para el mismo correo = incidencia crítica
//   error        (con sesión)  → error de red o de la aplicación, con mensaje en lenguaje normal y posible causa
//   exportacion  (con sesión)  → registra una exportación (exige verificación reciente)
// Las incidencias críticas avisan en la campana a ADMIN y SUPERADMIN. Se conservan 90 días.
// =====================================================================
import { json, leerJson, prepararPeticion } from "../_shared/http.ts";
import { clienteServicio } from "../_shared/supabase.ts";
import { registrarCambio, usuarioActivo, usuarioSesion, verificacionReciente } from "../_shared/auth.ts";
import { EMAIL_RE } from "../_shared/correo.ts";
import { notificar } from "../_shared/notificaciones.ts";
import { cargarFestivos, cargarHorario } from "../_shared/habiles.ts";
import { hoyCDMX } from "../_shared/estadisticas.js";
import { dispositivo, fueraDeHorario } from "../_shared/eventos.ts";
import { sha256Hex } from "../_shared/tokens.ts";

// deno-lint-ignore no-explicit-any
type Db = any;
const corto = (s: unknown, n: number) => String(s ?? "").slice(0, n);

async function incidencia(db: Db, i: { tipo: string; severidad: string; usuario_id?: string | null; correo?: string | null; titulo: string; detalle?: string; causa?: string; contexto?: unknown }) {
  await db.from("incidencias").insert({ ...i, titulo: corto(i.titulo, 200), detalle: i.detalle ? corto(i.detalle, 500) : null, causa: i.causa ? corto(i.causa, 300) : null });
  if (i.severidad === "critico") await notificar(db, { tipo: "acceso", audiencia: "administracion", titulo: corto(i.titulo, 200), detalle: i.causa ?? null });
  if (Math.random() < 0.05) await db.from("incidencias").delete().lt("created_at", new Date(Date.now() - 90 * 864e5).toISOString());
}

Deno.serve(async (req) => {
  const previo = prepararPeticion(req);
  if (previo) return previo;
  const db: Db = clienteServicio();
  const p = await leerJson<Record<string, unknown>>(req);
  const accion = String(p?.accion ?? "");
  const ip = (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
  const ua = corto(req.headers.get("user-agent"), 300);
  const contexto = { ip, dispositivo: dispositivo(ua), seccion: p?.seccion ? corto(p.seccion, 60) : undefined };

  if (accion === "fallo_login") {
    const correo = corto(p?.correo, 254).trim().toLowerCase();
    if (!EMAIL_RE.test(correo)) return json({ ok: true });
    // Límite por IP: 30 registros por hora
    if (ip) {
      const { count } = await db.from("incidencias").select("id", { count: "exact", head: true }).eq("tipo", "intento_fallido")
        .eq("contexto->>ip", ip).gte("created_at", new Date(Date.now() - 3600e3).toISOString());
      if ((count ?? 0) >= 30) return json({ ok: true });
    }
    await db.from("incidencias").insert({ tipo: "intento_fallido", severidad: "info", correo, titulo: `Intento de inicio de sesión fallido: ${correo}`, contexto });
    const hace10 = new Date(Date.now() - 600e3).toISOString();
    const { count: fallos } = await db.from("incidencias").select("id", { count: "exact", head: true }).eq("tipo", "intento_fallido").eq("correo", correo).gte("created_at", hace10);
    const { count: avisado } = await db.from("incidencias").select("id", { count: "exact", head: true }).eq("tipo", "intentos_fallidos").eq("correo", correo).gte("created_at", hace10);
    if ((fallos ?? 0) >= 5 && !avisado) {
      await incidencia(db, { tipo: "intentos_fallidos", severidad: "critico", correo, titulo: `${fallos} intentos fallidos de inicio de sesión en 10 min: ${correo}`,
        causa: "Contraseña olvidada o alguien probando contraseñas. Si no fue la persona, cambia su contraseña.", contexto });
    }
    return json({ ok: true });
  }

  if (accion === "fallo_recuperacion") {
    // Supabase no pudo enviar el correo de recuperación: se registra para el administrador (límite 20 por hora por IP)
    const correo = corto(p?.correo, 254).trim().toLowerCase();
    if (!EMAIL_RE.test(correo)) return json({ ok: true });
    if (ip) {
      const { count } = await db.from("incidencias").select("id", { count: "exact", head: true }).eq("tipo", "aplicacion")
        .eq("contexto->>ip", ip).gte("created_at", new Date(Date.now() - 3600e3).toISOString());
      if ((count ?? 0) >= 20) return json({ ok: true });
    }
    const estado = Number(p?.estado ?? 0);
    const mensaje = corto(p?.mensaje, 200);
    const causa = estado === 429 || /seconds|rate limit/i.test(mensaje)
      ? "Límite de Supabase: solo se permite un enlace por minuto para el mismo correo (y pocos por hora sin SMTP propio)."
      : /smtp|sending|email/i.test(mensaje) || estado >= 500
        ? "El correo no salió: falta configurar el SMTP propio en Supabase (Authentication → Emails → SMTP Settings) o Resend lo rechazó (dominio de envío no verificado o llave incorrecta)."
        : "Supabase rechazó la solicitud. Revisa Authentication → Logs.";
    await incidencia(db, { tipo: "aplicacion", severidad: "aviso", correo, titulo: `No se pudo enviar el correo de recuperación a ${correo}`,
      detalle: `${estado ? `HTTP ${estado}: ` : ""}${mensaje}`, causa, contexto });
    return json({ ok: true });
  }

  if (accion === "exportacion") {
    const yo = await usuarioActivo(req, db);
    if (!yo) return json({ error: "Inicia sesión para continuar." }, 401);
    if (!verificacionReciente(req)) return json({ error: "Confirma tu identidad para exportar.", requiere_verificacion: true }, 428);
    await registrarCambio(db, yo, "visitantes", "exportacion", corto(p?.formato, 20), null,
      { formato: corto(p?.formato, 20), descripcion: corto(p?.descripcion, 200), registros: Number(p?.registros ?? 0) });
    return json({ ok: true });
  }

  const yo = await usuarioSesion(req, db);
  if (!yo) return json({ error: "Inicia sesión para continuar." }, 401);

  if (accion === "sesion") {
    const huella = await sha256Hex(`${yo.id}|${contexto.dispositivo}`);
    const { data: conocido } = await db.from("dispositivos_conocidos").select("huella").eq("usuario_id", yo.id).eq("huella", huella).maybeSingle();
    const { count: total } = await db.from("dispositivos_conocidos").select("huella", { count: "exact", head: true }).eq("usuario_id", yo.id);
    await db.from("dispositivos_conocidos").upsert({ usuario_id: yo.id, huella, agente: contexto.dispositivo, ultima_at: new Date().toISOString() });
    const nuevo = !conocido && (total ?? 0) > 0; // el primer dispositivo no cuenta como nuevo
    const hoy = hoyCDMX();
    const fuera = fueraDeHorario(new Date(), await cargarHorario(db), await cargarFestivos(db), hoy);
    if (nuevo || fuera) {
      const partes = [fuera ? "fuera del horario de oficina" : "", nuevo ? `desde un dispositivo nuevo (${contexto.dispositivo})` : ""].filter(Boolean).join(" y ");
      await incidencia(db, {
        tipo: nuevo ? "dispositivo_nuevo" : "fuera_horario", severidad: nuevo && fuera ? "critico" : "aviso", usuario_id: yo.id, correo: yo.email,
        titulo: `Inicio de sesión ${partes}: ${yo.nombre}`,
        causa: nuevo && fuera ? "Combinación poco común. Confirma con la persona que haya sido ella." : nuevo ? "Equipo o navegador distinto al habitual." : "Acceso fuera de días u horas de oficina.",
        contexto,
      });
    }
    return json({ ok: true, nuevo, fuera });
  }

  if (accion === "error") {
    const { count } = await db.from("incidencias").select("id", { count: "exact", head: true }).eq("usuario_id", yo.id)
      .in("tipo", ["red", "aplicacion"]).gte("created_at", new Date(Date.now() - 3600e3).toISOString());
    if ((count ?? 0) >= 30) return json({ ok: true }); // límite por usuario
    const tipo = p?.tipo === "red" ? "red" : "aplicacion";
    await incidencia(db, { tipo, severidad: tipo === "red" ? "info" : "aviso", usuario_id: yo.id, correo: yo.email,
      titulo: corto(p?.titulo || (tipo === "red" ? "Sin conexión con el servidor" : "Error de la aplicación"), 200),
      detalle: corto(p?.detalle, 500), causa: corto(p?.causa, 300), contexto });
    return json({ ok: true });
  }

  return json({ error: "Acción desconocida." }, 400);
});
