// =====================================================================
// Edge Function: alerta-salidas (v4.3.6)
// La llama pg_cron cada 10 minutos, de lunes a viernes, con el encabezado x-cron-secret.
// En cada llamada revisa la configuración (Configuración → Calendario laboral → Salidas y alertas):
//   · alerta       → a la hora configurada (18:50 por defecto): visitas de hoy o anteriores que siguen sin salida
//   · recordatorio → al día hábil siguiente (09:15 por defecto): visitas de días anteriores sin salida, aún en plazo
// Cada una sale como máximo una vez por día (tabla alertas_salidas).
// Destinatarios: correo de recepción (siempre); SUPERVISOR y anfitriones (opcionales; cada anfitrión, solo sus visitas).
// WhatsApp queda pendiente: la columna existe pero no se puede encender hasta conectar WhatsApp Business.
// Un SUPERADMIN o ADMIN puede enviar una prueba desde el panel: { prueba: true, tipo: "alerta" | "recordatorio" }.
// =====================================================================
import { json, leerJson, prepararPeticion } from "../_shared/http.ts";
import { clienteServicio } from "../_shared/supabase.ts";
import { esSuperadmin, filtroAuditoria, usuarioActivo } from "../_shared/auth.ts";
import { botonCorreo, EMAIL_RE, enviarCorreo, escapar, logoCorreo, plantilla } from "../_shared/correo.ts";
import { cargarFestivos } from "../_shared/habiles.ts";
import * as E from "../_shared/estadisticas.js";
import { notificar } from "../_shared/notificaciones.ts";

// deno-lint-ignore no-explicit-any
type V = any;
type Tipo = "alerta" | "recordatorio";
const hhmm = (iso: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: E.TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const fechaCorta = (ymd: string) =>
  new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${ymd}T12:00:00Z`));
const sitio = () => (Deno.env.get("PUBLIC_SITE_URL") ?? "").replace(/\/$/, "");

function tabla(vs: V[], plazo: number, festivos: Set<string>, conAnfitrion: boolean) {
  const th = (t: string) => `<th style="text-align:left;padding:6px;border-bottom:2px solid #0047BA;color:#5B6B7F">${t}</th>`;
  const td = (t: string) => `<td style="padding:6px;border-bottom:1px solid #E3E9EF">${escapar(t)}</td>`;
  return `<table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse">
    <tr>${th("Visitante")}${th("Empresa")}${conAnfitrion ? th("Visita a") : ""}${th("Entró")}${th("Registrar a más tardar")}</tr>
    ${vs.map((v) => `<tr>${td(v.nombre_completo)}${td(v.empresa)}${conAnfitrion ? td(v.persona_visita ?? "") : ""}
      ${td(`${fechaCorta(E.diaCDMX(v.llegada_at))} ${hhmm(v.llegada_at)}`)}${td(fechaCorta(E.limiteSalida(v, plazo, festivos)))}</tr>`).join("")}
  </table>`;
}

Deno.serve(async (req) => {
  const previo = prepararPeticion(req);
  if (previo) return previo;
  const db = clienteServicio();
  const secreto = Deno.env.get("REPORTES_SECRETO") ?? "";
  const porCron = secreto.length >= 20 && req.headers.get("x-cron-secret") === secreto;
  const p = await leerJson<{ prueba?: boolean; tipo?: string }>(req);
  if (!porCron) {
    const yo = await usuarioActivo(req, db);
    if (!yo || !(esSuperadmin(yo) || yo.rol === "admin")) return json({ error: "Solo SUPERADMIN o ADMIN pueden enviar una prueba." }, 403);
    if (!p?.prueba) return json({ error: "Solicitud inválida." }, 422);
  }

  const { data: cfgData } = await db.from("configuracion").select(
    "correo_recepcion, salida_plazo_dias, alerta_salidas_activa, alerta_salidas_hora, recordatorio_salidas_activo, recordatorio_salidas_hora, " +
    "alerta_salidas_supervisores, alerta_salidas_anfitriones",
  ).eq("id", 1).maybeSingle();
  const cfg = cfgData as V;
  if (!cfg) return json({ error: "Sin configuración." }, 500);
  const plazo = cfg.salida_plazo_dias ?? 2;
  const festivos = await cargarFestivos(db);
  const ahora = Date.now();
  const hoy = E.hoyCDMX(ahora);
  const horaAhora = hhmm(new Date(ahora));

  // ¿Qué toca enviar en esta llamada?
  let tipos: Tipo[] = [];
  if (porCron) {
    if (!E.esDiaHabil(hoy, festivos)) return json({ ok: true, omitido: "Hoy no es día hábil." });
    if (cfg.alerta_salidas_activa && horaAhora >= String(cfg.alerta_salidas_hora).slice(0, 5)) tipos.push("alerta");
    if (cfg.recordatorio_salidas_activo && horaAhora >= String(cfg.recordatorio_salidas_hora).slice(0, 5)) tipos.push("recordatorio");
    if (!tipos.length) return json({ ok: true, omitido: "Aún no es la hora." });
    const { data: hechos } = await db.from("alertas_salidas").select("tipo").eq("fecha", hoy);
    const ya = new Set((hechos ?? []).map((h: { tipo: string }) => h.tipo));
    tipos = tipos.filter((t) => !ya.has(t));
    if (!tipos.length) return json({ ok: true, omitido: "Ya se envió hoy." });
  } else tipos = [p?.tipo === "recordatorio" ? "recordatorio" : "alerta"];

  if (!cfg.correo_recepcion || !EMAIL_RE.test(cfg.correo_recepcion)) {
    if (!porCron) return json({ error: "Falta el correo de recepción (Configuración → Correos y avisos)." }, 422);
    return json({ ok: true, omitido: "Sin correo de recepción." });
  }

  // Visitas abiertas: con llegada, sin salida, no importadas, terminadas hasta hoy y aún dentro del plazo
  const solo = await filtroAuditoria(db);
  let q = db.from("visitantes")
    .select("folio, nombre_completo, empresa, persona_visita, entrada, salida, llegada_at, origen, anfitriones(correo)")
    .not("llegada_at", "is", null).is("salida_real_at", null).is("cancelada_at", null)
    .lte("salida", `${hoy}T23:59:59.999-06:00`).gte("salida", new Date(ahora - (plazo * 2 + 4) * 864e5).toISOString())
    .order("llegada_at").limit(500);
  if (solo) q = q.eq("empresa_visita_id", solo);
  const { data, error } = await q;
  if (error) return json({ error: "No se pudieron consultar las visitas." }, 500);
  const abiertas = ((data ?? []) as V[]).filter((v) => !E.esImportada(v) && !E.salidaVencida(v, plazo, festivos, ahora));

  const logo = await logoCorreo(db);
  const enlace = `${sitio()}/admin/#recepcion`;
  const supervisores: string[] = [];
  if (cfg.alerta_salidas_supervisores) {
    const { data: s } = await db.from("perfiles").select("email").eq("rol", "supervisor").eq("activo", true);
    (s ?? []).forEach((x: { email: string }) => x.email && supervisores.push(x.email.toLowerCase()));
  }
  const resultados: Record<string, unknown> = {};

  for (const tipo of tipos) {
    // Alerta: hoy y días anteriores. Recordatorio: solo días anteriores (las de hoy ya se avisaron en la tarde).
    const lista = tipo === "alerta" ? abiertas : abiertas.filter((v) => E.diaCDMX(v.salida) < hoy);
    // Se reserva el envío del día antes de mandar (evita duplicados si dos llamadas coinciden)
    if (porCron) {
      const { error: dup } = await db.from("alertas_salidas").insert({ fecha: hoy, tipo, visitas: lista.length });
      if (dup) { resultados[tipo] = "ya enviado"; continue; }
    }
    if (!lista.length) { resultados[tipo] = 0; continue; }

    const titulo = tipo === "alerta"
      ? `${lista.length} ${lista.length === 1 ? "visita sigue" : "visitas siguen"} sin salida registrada`
      : `Recordatorio: ${lista.length} ${lista.length === 1 ? "visita quedó" : "visitas quedaron"} sin salida`;
    const nota = `<p style="margin:12px 0 0;color:#5B6B7F">Registra la salida con su hora real. Pasado el plazo de ${plazo} ${plazo === 1 ? "día hábil" : "días hábiles"}, la visita queda como <b>Sin salida registrada</b> en las estadísticas.</p>`;
    const cuerpo = (vs: V[], conAnf: boolean) =>
      `<p style="margin:0 0 12px">${escapar(titulo)}${tipo === "alerta" ? ` (corte de las ${horaAhora} h)` : ""}.</p>${tabla(vs, plazo, festivos, conAnf)}${nota}
       <p style="margin:16px 0 0">${botonCorreo(enlace, "Registrar salidas")}</p>`;

    const para = [...new Set([cfg.correo_recepcion.toLowerCase(), ...supervisores])];
    const enviados: string[] = [];
    try {
      await enviarCorreo({ para, asunto: `${titulo} · HIXSA`, html: plantilla({ titulo, logo, cuerpo: cuerpo(lista, true) }) });
      enviados.push(...para);
      if (cfg.alerta_salidas_anfitriones) {
        const porAnf = new Map<string, V[]>();
        for (const v of lista) {
          const c = String(v.anfitriones?.correo ?? "").toLowerCase();
          if (c && EMAIL_RE.test(c) && !para.includes(c)) porAnf.set(c, [...(porAnf.get(c) ?? []), v]);
        }
        for (const [correo, vs] of porAnf) {
          const t = `${vs.length} ${vs.length === 1 ? "visita tuya sigue" : "visitas tuyas siguen"} sin salida registrada`;
          await enviarCorreo({ para: [correo], asunto: `${t} · HIXSA`, html: plantilla({ titulo: t, logo,
            cuerpo: `<p style="margin:0 0 12px">Si tu visita ya se retiró, avisa a Recepción para registrar su salida.</p>${tabla(vs, plazo, festivos, false)}` }) });
          enviados.push(correo);
        }
      }
      if (porCron) await db.from("alertas_salidas").update({ destinatarios: enviados }).eq("fecha", hoy).eq("tipo", tipo);
      await notificar(db, { tipo: "salida", titulo: `${titulo}. Se avisó por correo.` });
      resultados[tipo] = lista.length;
    } catch (e) {
      console.error("alerta de salidas", e);
      if (porCron) await db.from("alertas_salidas").delete().eq("fecha", hoy).eq("tipo", tipo); // se reintenta en la siguiente llamada
      await notificar(db, { tipo: "reporte", audiencia: "administracion", titulo: "No se pudo enviar la alerta de salidas", detalle: String(e).slice(0, 200) });
      return json({ error: "No se pudo enviar la alerta. Revisa la configuración de Resend." }, 502);
    }
  }
  return json({ ok: true, prueba: !porCron, resultados });
});
