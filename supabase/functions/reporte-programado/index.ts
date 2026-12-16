// =====================================================================
// Edge Function: reporte-programado
// La llama pg_cron (Supabase) con el encabezado x-cron-secret:
//   { tipo: "diario" }  → lunes a viernes 07:00: día hábil anterior + agenda del siguiente día hábil
//   { tipo: "semanal" } → lunes 07:05: semana anterior (lunes a viernes)
// También se lanza desde el panel (Reportes → Enviar reporte ahora).
// Modo auditoría: puede enviar "Solo HIXSA" (destinatarios) y "Todas las empresas"
// (destinatarios internos). El correo lleva un resumen y el enlace seguro al reporte completo.
// =====================================================================
import { json, leerJson, prepararPeticion } from "../_shared/http.ts";
import { clienteServicio } from "../_shared/supabase.ts";
import { esSuperadmin, filtroAuditoria, usuarioActivo } from "../_shared/auth.ts";
// Envío manual: SUPERADMIN o roles con permiso de exportar (Reportes → Enviar reporte ahora)
import { enviarCorreo, escapar, logoCorreo, plantilla } from "../_shared/correo.ts";
import { base64Texto } from "../_shared/calendario.ts";
import { botonReporte, guardarReporte } from "../_shared/reportes.ts";
import * as E from "../_shared/estadisticas.js";
import { cargarFestivos } from "../_shared/habiles.ts";
import { notificar } from "../_shared/notificaciones.ts";

const CAMPOS = "folio, persona_id, correo, nombre_completo, empresa, persona_visita, motivo, entrada, salida, llegada_at, salida_real_at, " +
  "estado_aprobacion, entrada_fuera_horario, origen, correo_error, cancelada_at, cancelacion_motivo, empresas(nombre)";
const fechaLarga = (ymd: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${ymd}T12:00:00Z`));
const hora = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: E.TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

// deno-lint-ignore no-explicit-any
type V = any;

function tablaHtml(titulo: string, encabezados: string[], filas: (string | number)[][]) {
  if (!filas.length) return `<h3 style="margin:18px 0 6px;font-size:15px;color:#0047BA">${titulo}</h3><p style="margin:0;color:#5B6B7F">Sin datos.</p>`;
  return `<h3 style="margin:18px 0 6px;font-size:15px;color:#0047BA">${titulo}</h3>
  <table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse">
    <tr>${encabezados.map((e) => `<th style="text-align:left;padding:6px;border-bottom:2px solid #0047BA;color:#5B6B7F">${e}</th>`).join("")}</tr>
    ${filas.map((f) => `<tr>${f.map((c) => `<td style="padding:6px;border-bottom:1px solid #E3E9EF">${escapar(String(c))}</td>`).join("")}</tr>`).join("")}
  </table>`;
}
function kpis(items: [string, string | number][]) {
  return `<table role="presentation" width="100%" cellspacing="6" style="margin:0 -6px"><tr>${items.map(([t, n]) =>
    `<td style="padding:12px 8px;background:#F4F7FA;border-radius:8px;text-align:center;border-top:3px solid #0047BA">
      <div style="font-size:24px;font-weight:700;color:#0047BA">${escapar(String(n))}</div><div style="font-size:12px;color:#5B6B7F">${t}</div></td>`).join("")}</tr></table>`;
}
function csv(visitas: V[]) {
  const cols: [string, (v: V) => unknown][] = [["Folio", (v) => v.folio], ["Visitante", (v) => v.nombre_completo], ["Empresa de origen", (v) => v.empresa],
    ["Empresa a visitar", (v) => v.empresas?.nombre], ["Visita a", (v) => v.persona_visita], ["Motivo", (v) => v.motivo],
    ["Entrada", (v) => v.entrada], ["Salida", (v) => v.salida], ["Llegada real", (v) => v.llegada_at ?? ""], ["Salida real", (v) => v.salida_real_at ?? ""],
    ["Aprobación", (v) => v.estado_aprobacion], ["Fuera de horario autorizada", (v) => (v.entrada_fuera_horario ? "Sí" : "No")], ["Origen", (v) => v.origen]];
  const celda = (x: unknown) => { const s = String(x ?? ""); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  return "\uFEFF" + [cols.map(([t]) => celda(t)).join(","), ...visitas.map((v) => cols.map(([, f]) => celda(f(v))).join(","))].join("\r\n");
}

Deno.serve(async (req) => {
  const previo = prepararPeticion(req);
  if (previo) return previo;
  const db = clienteServicio();
  const secreto = Deno.env.get("REPORTES_SECRETO") ?? "";
  const porCron = secreto.length >= 20 && req.headers.get("x-cron-secret") === secreto;
  let yoId: string | null = null;
  if (!porCron) {
    const yo = await usuarioActivo(req, db);
    if (!yo || !(esSuperadmin(yo) || yo.roles?.puede_exportar)) return json({ error: "Tu rol no puede enviar reportes." }, 403);
    yoId = yo.id;
  }
  const p = await leerJson<{ tipo?: string; fecha?: string; detalle?: boolean; alcances?: string[] }>(req);
  const conDetalle = !porCron && p?.detalle === true; // solo envíos manuales desde el panel
  const tipo = p?.tipo === "semanal" ? "semanal" : "diario";
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(p?.fecha ?? "")) ? String(p!.fecha) : null;

  const { data: cfg } = await db.from("configuracion")
    .select("destinatarios_reporte, destinatarios_reporte_todas, reporte_diario_principal, reporte_diario_todas, tolerancia_min, modo_auditoria")
    .eq("id", 1).maybeSingle();
  const destinatarios = (cfg?.destinatarios_reporte ?? []) as string[];
  const internos = (cfg?.destinatarios_reporte_todas ?? []) as string[];
  const tolerancia = cfg?.tolerancia_min ?? 15;
  const auditoria = Boolean(cfg?.modo_auditoria);

  // ¿Qué reportes se envían y a quién?
  //  · Sin modo auditoría: uno con todas las empresas, a los destinatarios.
  //  · Con modo auditoría: "Solo HIXSA" a los destinatarios y/o "Todas las empresas" a los destinatarios internos.
  //    Automático diario: según Configuración → Correos y avisos. Automático semanal: solo HIXSA. Manual: casillas del panel.
  type Envio = { alcance: "normal" | "principal" | "todas"; para: string[] };
  const envios: Envio[] = [];
  if (!auditoria) envios.push({ alcance: "normal", para: destinatarios });
  else {
    const quiere = porCron
      ? (tipo === "diario" ? { principal: cfg?.reporte_diario_principal !== false, todas: Boolean(cfg?.reporte_diario_todas) } : { principal: true, todas: false })
      : { principal: (p?.alcances ?? ["principal"]).includes("principal"), todas: (p?.alcances ?? []).includes("todas") };
    if (quiere.principal) envios.push({ alcance: "principal", para: destinatarios });
    if (quiere.todas) {
      if (!internos.length && !porCron) return json({ error: "No hay destinatarios internos para el reporte de todas las empresas (Configuración → Correos y avisos)." }, 422);
      if (internos.length) envios.push({ alcance: "todas", para: internos });
    }
  }
  if (!envios.length) return json({ error: "Elige al menos un reporte para enviar." }, 422);
  if (envios.some((e) => e.alcance !== "todas" && !e.para.length)) return json({ error: "No hay destinatarios configurados (Configuración → Correos y avisos)." }, 422);
  const { data: principal } = await db.from("empresas").select("id, nombre").eq("es_principal", true).maybeSingle();

  const hoy = E.hoyCDMX();
  // Días hábiles: lunes a viernes, sin festivos.
  const festivos = await cargarFestivos(db);
  if (porCron && tipo === "diario" && !E.esDiaHabil(hoy, festivos)) {
    return json({ ok: true, omitido: true, motivo: "Hoy no es día hábil; el reporte saldrá el siguiente día hábil." });
  }
  const dia = fecha ?? E.diaHabilAnterior(hoy, festivos);
  const rango = tipo === "diario" ? { desde: dia, hasta: dia } : fecha ? E.semanaLaboralDe(fecha) : E.semanaLaboralAnterior();
  const diaAgenda = E.siguienteDiaHabil(dia, festivos);
  const logo = await logoCorreo(db);

  const resultados: { alcance: string; total: number; para: string[]; id: string }[] = [];
  for (const envio of envios) {
    const solo = envio.alcance === "principal" ? principal?.id ?? null : null;
    const etiqueta = envio.alcance === "principal" ? ` · Solo ${principal?.nombre ?? "HIXSA"}` : envio.alcance === "todas" ? " · Todas las empresas" : "";
    const consulta = (desde: string, hasta: string) => {
      let q = db.from("visitantes").select(CAMPOS)
        .gte("entrada", `${desde}T00:00:00-06:00`).lte("entrada", `${hasta}T23:59:59.999-06:00`).order("entrada").limit(10000);
      if (solo) q = q.eq("empresa_visita_id", solo);
      return q;
    };
    const { data: visitas, error } = await consulta(rango.desde, rango.hasta);
    if (error) return json({ error: "No se pudieron consultar las visitas." }, 500);
    const vs = (visitas ?? []) as V[];
    const r = E.resumen(vs, { tolerancia });
    const { count: rechazos } = await db.from("intentos_acceso").select("id", { count: "exact", head: true }).eq("resultado", "rechazado")
      .gte("created_at", `${rango.desde}T00:00:00-06:00`).lte("created_at", `${rango.hasta}T23:59:59.999-06:00`);

    // cuerpo: reporte completo (se abre en el panel). resumen: lo que viaja en el correo (solo cifras, sin nombres).
    let cuerpo = "", resumen = "", asunto = "";
    if (tipo === "diario") {
      const { data: agenda } = await consulta(diaAgenda, diaAgenda);
      const ag = (agenda ?? []) as V[];
      const alertas: string[] = [];
      if (r.sinUso) alertas.push(`${r.sinUso} ${r.sinUso === 1 ? "invitación venció" : "invitaciones vencieron"} sin uso.`);
      if (r.sinSalida) alertas.push(`${r.sinSalida} ${r.sinSalida === 1 ? "visita no tiene" : "visitas no tienen"} salida registrada.`);
      if (r.autorizadas) alertas.push(`${r.autorizadas} ${r.autorizadas === 1 ? "entrada fue autorizada" : "entradas fueron autorizadas"} fuera de horario.`);
      if (r.canceladas) alertas.push(`${r.canceladas} ${r.canceladas === 1 ? "visita fue cancelada" : "visitas fueron canceladas"}.`);
      if (rechazos) alertas.push(`${rechazos} ${rechazos === 1 ? "intento de acceso fue rechazado" : "intentos de acceso fueron rechazados"}.`);
      const errCorreo = vs.filter((v) => v.correo_error).length;
      if (errCorreo) alertas.push(`${errCorreo} ${errCorreo === 1 ? "pase no se pudo" : "pases no se pudieron"} enviar por correo.`);
      asunto = `Reporte diario de visitas HIXSA (${rango.desde})${etiqueta}`;
      const intro = `<p style="margin:0 0 12px">Resumen del <b>${fechaLarga(rango.desde)}</b>: ${r.total} visitas de ${r.empresas} empresas; llegaron ${r.llegaron}${r.puntualidad !== null ? `, con ${r.puntualidad} % de puntualidad` : ""}. El ${fechaLarga(diaAgenda)} hay ${ag.length} visitas programadas.</p>
        ${kpis([["visitas", r.total], ["llegaron", r.llegaron], ["puntualidad", r.puntualidad === null ? "—" : `${r.puntualidad} %`], [diaAgenda === hoy ? "programadas hoy" : "programadas el siguiente día hábil", ag.length]])}
        ${alertas.length ? `<h3 style="margin:18px 0 6px;font-size:15px;color:#F38A00">Alertas</h3><ul style="margin:0;padding-left:20px">${alertas.map((a) => `<li>${a}</li>`).join("")}</ul>` : ""}`;
      resumen = intro;
      cuerpo = intro + tablaHtml(`Agenda del ${fechaLarga(diaAgenda)} (${ag.length})`, ["Horario", "Visitante", "Empresa", ...(solo ? [] : ["Empresa a visitar"]), "Visita a", "Aprobación"],
        ag.map((v) => [`${hora(v.entrada)} a ${hora(v.salida)}`, v.nombre_completo, v.empresa, ...(solo ? [] : [v.empresas?.nombre ?? ""]), v.persona_visita, v.estado_aprobacion]));
    } else {
      const claves = [...new Set(vs.map((v) => v.persona_id).filter(Boolean))];
      const historial = new Set<string>();
      if (claves.length) {
        const { data: previas } = await db.from("visitantes").select("persona_id").in("persona_id", claves).lt("entrada", `${rango.desde}T00:00:00-06:00`).limit(10000);
        (previas ?? []).forEach((x) => historial.add(x.persona_id));
      }
      const nr = E.nuevosVsRecurrentes(vs, historial);
      asunto = `Reporte semanal de visitas HIXSA (${rango.desde} a ${rango.hasta})${etiqueta}`;
      const intro = `<p style="margin:0 0 12px">Semana del <b>${fechaLarga(rango.desde)}</b> al <b>${fechaLarga(rango.hasta)}</b>: ${r.total} visitas, ${r.unicos} visitantes distintos (${nr.nuevos} nuevos y ${nr.recurrentes} recurrentes).</p>
        ${kpis([["visitas", r.total], ["únicos", r.unicos], ["puntualidad", r.puntualidad === null ? "—" : `${r.puntualidad} %`], ["vencidas sin uso", r.sinUso]])}`;
      resumen = intro;
      cuerpo = intro + `${tablaHtml("Visitas por día (lunes a viernes)", ["Día", "Visitas"], E.porDiaLaboral(vs).map((x) => [x.dia, x.visitas]))}
        ${tablaHtml("Horas pico de acceso", ["Hora", "Llegadas"], E.horasPico(vs).filter((x) => x.llegadas).map((x) => [x.hora, x.llegadas]))}
        ${tablaHtml("Empresas de origen con más visitas", ["Empresa", "Visitas"], E.contar(vs, (v: V) => v.empresa).slice(0, 8))}
        ${tablaHtml("Visitas por anfitrión", ["Anfitrión", "Área", "Visitas"], E.porAnfitrion(vs).slice(0, 10).map((x) => [x.anfitrion, x.area, x.visitas]))}
        ${tablaHtml(`Cancelaciones (${r.canceladas})`, ["Motivo", "Visitas"], E.contar(vs.filter((v: V) => v.cancelada_at), (v: V) => v.cancelacion_motivo))}
        <p style="margin:16px 0 0;color:#5B6B7F">Duración real promedio: ${r.duracionPromedio ?? "—"} h. Entradas autorizadas fuera de horario: ${r.autorizadas}. Intentos rechazados: ${rechazos ?? 0}.</p>`;
    }
    if (conDetalle) {
      const estado = (v: V) => v.cancelada_at ? "Cancelada" : v.salida_real_at ? "Concluida" : v.llegada_at ? "En sitio" : E.sinUso(v) ? "Vencida sin uso" : "Programada";
      cuerpo += tablaHtml(`Detalle de visitantes (${vs.length})`,
        ["Entrada", "Visitante", "Empresa de origen", ...(solo ? [] : ["Empresa a visitar"]), "Visita a", "Estado"],
        vs.map((v) => [`${fechaLarga(E.diaCDMX(v.entrada)).replace(/^\w+, /, "")} ${hora(v.entrada)}`, v.nombre_completo, v.empresa,
          ...(solo ? [] : [v.empresas?.nombre ?? ""]), v.persona_visita, estado(v)]));
    }
    const titulo = tipo === "diario" ? "Reporte diario de visitas" : "Reporte semanal de visitas";
    try {
      const guardado = await guardarReporte(db, {
        tipo: porCron ? tipo : "manual", titulo: asunto, alcance: envio.alcance, desde: rango.desde, hasta: rango.hasta, destinatarios: envio.para,
        html: plantilla({ titulo, logo, cuerpo }), creado_por: yoId,
        archivos: [{ nombre: `visitas_${rango.desde}_${rango.hasta}${envio.alcance === "todas" ? "_todas" : ""}.csv`, tipo: "text/csv", b64: base64Texto(csv(vs)) }],
      });
      await enviarCorreo({ para: envio.para, asunto, html: plantilla({ titulo, logo, cuerpo: resumen + botonReporte(guardado.enlace) }),
        incidencia: { titulo: `No se pudo enviar el reporte ${tipo} programado`, severidad: "critico" } });
      await db.from("bitacora_reportes").insert({ origen: porCron ? "programado" : "panel", destinatarios: envio.para,
        filtros: { tipo, alcance: envio.alcance, ...rango }, total_registros: vs.length, reporte_id: guardado.id });
      resultados.push({ alcance: envio.alcance, total: vs.length, para: envio.para, id: guardado.id });
    } catch (e) {
      console.error("reporte programado", e);
      await notificar(db, { tipo: "reporte", audiencia: "administracion", titulo: `No se pudo enviar el reporte ${tipo}${etiqueta}`, detalle: String(e).slice(0, 200) });
      return json({ error: "No se pudo enviar el reporte. Revisa la configuración de Resend.", enviados: resultados }, 502);
    }
  }
  return json({ ok: true, tipo, ...rango, total: resultados[0]?.total ?? 0, envios: resultados });
});
