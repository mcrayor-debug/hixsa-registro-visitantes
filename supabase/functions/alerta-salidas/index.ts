// =====================================================================
// Edge Function: alerta-salidas (v4.3.6)
// La llama pg_cron cada 10 minutos, de lunes a viernes, con el encabezado x-cron-secret.
// En cada llamada revisa la configuración (Configuración → Calendario laboral → Salidas y alertas):
//   · alerta       → a la hora configurada (18:50 por defecto): visitas de hoy o anteriores que siguen sin salida
//   · recordatorio → al día hábil siguiente (09:15 por defecto): visitas de días anteriores sin salida, aún en plazo
// Cada una sale como máximo una vez por día (tabla alertas_salidas).
// Destinatarios: correo de recepción (siempre); SUPERVISOR y anfitriones (opcionales; cada anfitrión, solo sus visitas).
// WhatsApp (v4.3.7): el correo de recepción lleva el botón "Enviar por WhatsApp" (opción A) y, si está encendido
// y existe el secreto CALLMEBOT_APIKEY, el aviso también sale automático por CallMeBot al número de recepción (opción B).
// Un SUPERADMIN o ADMIN puede enviar una prueba desde el panel: { prueba: true, tipo: "alerta" | "recordatorio" | "whatsapp" },
// o consultar si la llave de CallMeBot existe: { estado: true }.
// v4.3.8: interruptor general alertas_salidas_habilitadas; la prueba sin pendientes manda un correo de ejemplo (solo a recepción).
// =====================================================================
import { json, leerJson, prepararPeticion } from "../_shared/http.ts";
import { clienteServicio } from "../_shared/supabase.ts";
import { esSuperadmin, filtroAuditoria, usuarioActivo } from "../_shared/auth.ts";
import { botonCorreo, EMAIL_RE, enviarCorreo, escapar, logoCorreo, plantilla } from "../_shared/correo.ts";
import { cargarFestivos } from "../_shared/habiles.ts";
import * as E from "../_shared/estadisticas.js";
import { notificar } from "../_shared/notificaciones.ts";
import { enlaceWhatsApp, mensajeSalidas, normalizarNumero } from "../_shared/whatsapp.js";
import { causaCallMeBot, registrarIncidencia } from "../_shared/incidencias.ts";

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
  const p = await leerJson<{ prueba?: boolean; tipo?: string; estado?: boolean }>(req);
  const llaveCallMeBot = Deno.env.get("CALLMEBOT_APIKEY") ?? "";
  let correoPrueba = ""; // quien pulsa la prueba recibe la versión para supervisores (con el botón de WhatsApp)
  if (!porCron) {
    const yo = await usuarioActivo(req, db);
    if (!yo || !(esSuperadmin(yo) || yo.rol === "admin")) return json({ error: "Solo SUPERADMIN o ADMIN pueden enviar una prueba." }, 403);
    if (p?.estado) return json({ ok: true, callmebot_configurada: llaveCallMeBot.length >= 4 });
    if (!p?.prueba) return json({ error: "Solicitud inválida." }, 422);
    correoPrueba = String(yo.email ?? "").toLowerCase();
  }

  const { data: cfgData } = await db.from("configuracion").select(
    "correo_recepcion, salida_plazo_dias, alertas_salidas_habilitadas, alerta_salidas_activa, alerta_salidas_hora, recordatorio_salidas_activo, recordatorio_salidas_hora, " +
    "alerta_salidas_supervisores, alerta_salidas_anfitriones, alerta_salidas_whatsapp, whatsapp_recepcion, whatsapp_boton",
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
  // Interruptor general (v4.3.8): apagado, no sale ningún aviso automático (correo ni WhatsApp)
  if (cfg.alertas_salidas_habilitadas === false) {
    if (porCron) return json({ ok: true, omitido: "Alertas deshabilitadas." });
    return json({ error: "Las alertas están apagadas (Configuración → Correos y avisos → Habilitar alertas)." }, 422);
  }
  if (porCron) {
    if (!E.esDiaHabil(hoy, festivos)) return json({ ok: true, omitido: "Hoy no es día hábil." });
    if (cfg.alerta_salidas_activa && horaAhora >= String(cfg.alerta_salidas_hora).slice(0, 5)) tipos.push("alerta");
    if (cfg.recordatorio_salidas_activo && horaAhora >= String(cfg.recordatorio_salidas_hora).slice(0, 5)) tipos.push("recordatorio");
    if (!tipos.length) return json({ ok: true, omitido: "Aún no es la hora." });
    const { data: hechos } = await db.from("alertas_salidas").select("tipo").eq("fecha", hoy);
    const ya = new Set((hechos ?? []).map((h: { tipo: string }) => h.tipo));
    tipos = tipos.filter((t) => !ya.has(t));
    if (!tipos.length) return json({ ok: true, omitido: "Ya se envió hoy." });
  } else if (p?.tipo === "whatsapp") {
    // Prueba de CallMeBot: un mensaje corto, sin visitas
    const numero = normalizarNumero(cfg.whatsapp_recepcion);
    if (!numero) return json({ error: "Falta el número de WhatsApp de recepción." }, 422);
    if (!llaveCallMeBot) return json({ error: "Falta el secreto CALLMEBOT_APIKEY en Supabase (ver la guía de despliegue)." }, 422);
    const r = await enviarCallMeBot(numero, "*HIXSA · Registro de visitas*\nPrueba de avisos por WhatsApp: llegan correctamente.", llaveCallMeBot);
    if (r.ok) return json({ ok: true, whatsapp: true });
    const causa = causaCallMeBot(r.detalle);
    await registrarIncidencia({ tipo: "whatsapp", severidad: "aviso", titulo: "Falló el WhatsApp de prueba (CallMeBot)", causa,
      detalle: `Número: +${numero} · Respuesta: ${r.detalle}`, correo: correoPrueba || null }, db);
    return json({ error: causa, detalle: r.detalle }, 502);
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
    const lista = tipo === "alerta" ? [...abiertas] : abiertas.filter((v) => E.diaCDMX(v.salida) < hoy);
    // Se reserva el envío del día antes de mandar (evita duplicados si dos llamadas coinciden)
    if (porCron) {
      const { error: dup } = await db.from("alertas_salidas").insert({ fecha: hoy, tipo, visitas: lista.length });
      if (dup) { resultados[tipo] = "ya enviado"; continue; }
    }
    // Prueba sin pendientes (v4.3.8): correo de ejemplo marcado PRUEBA, solo a recepción, con una visita ficticia
    const ejemplo = !porCron && !lista.length;
    if (!lista.length && !ejemplo) { resultados[tipo] = 0; continue; }
    if (ejemplo) {
      const dia = E.diaHabilAnterior(hoy, festivos);
      lista.push({ folio: "PRUEBA", nombre_completo: "Visitante de ejemplo", empresa: "Empresa de ejemplo", persona_visita: "Anfitrión de ejemplo",
        entrada: `${dia}T10:00:00-06:00`, salida: `${dia}T18:00:00-06:00`, llegada_at: `${dia}T10:05:00-06:00`, origen: "prueba" });
    }

    const titulo = (ejemplo ? "PRUEBA · " : "") + (tipo === "alerta"
      ? `${lista.length} ${lista.length === 1 ? "visita sigue" : "visitas siguen"} sin salida registrada`
      : `Recordatorio: ${lista.length} ${lista.length === 1 ? "visita quedó" : "visitas quedaron"} sin salida`);
    const avisoPrueba = ejemplo
      ? `<p style="margin:0 0 12px;padding:10px 12px;border-radius:8px;background:#FFF4D6;color:#7A4B00"><b>Correo de ejemplo.</b> No hay salidas pendientes reales; la visita de abajo es ficticia y solo sirve para revisar el formato.</p>`
      : "";
    const nota = `<p style="margin:12px 0 0;color:#5B6B7F">Registra la salida con su hora real. Pasado el plazo de ${plazo} ${plazo === 1 ? "día hábil" : "días hábiles"}, la visita queda como <b>Sin salida registrada</b> en las estadísticas.</p>`;
    const textoWa = mensajeSalidas(lista, { plazo, festivos, titulo });
    const numeroWa = normalizarNumero(cfg.whatsapp_recepcion);
    // v4.3.9: el botón de WhatsApp es un recordatorio A recepción, así que solo va en el correo de supervisores
    const botonWa = cfg.whatsapp_boton && numeroWa
      ? ` ${botonCorreo(enlaceWhatsApp(numeroWa, textoWa), "Recordar a recepción por WhatsApp", "#1E9E57", "whatsapp")}` : "";
    const cuerpo = (vs: V[], conWa: boolean) =>
      `${avisoPrueba}<p style="margin:0 0 12px">${escapar(titulo)}${tipo === "alerta" ? ` (corte de las ${horaAhora} h)` : ""}.</p>${tabla(vs, plazo, festivos, true)}${nota}
       <p style="margin:16px 0 0">${botonCorreo(enlace, "Registrar salidas", undefined, "salida")}${conWa ? botonWa : ""}</p>`;

    const recepcion = cfg.correo_recepcion.toLowerCase();
    const supers = ejemplo
      ? (correoPrueba && correoPrueba !== recepcion ? [correoPrueba] : [])
      : supervisores.filter((c) => c !== recepcion);
    const incidencia = { titulo: `No se pudo enviar ${tipo === "alerta" ? "la alerta" : "el recordatorio"} de salidas`, severidad: "critico" as const };
    const enviados: string[] = [];
    try {
      await enviarCorreo({ para: [recepcion], asunto: `${titulo} · HIXSA`, html: plantilla({ titulo, logo, cuerpo: cuerpo(lista, false) }), incidencia });
      enviados.push(recepcion);
      if (supers.length) {
        await enviarCorreo({ para: supers, asunto: `${titulo} · HIXSA`, html: plantilla({ titulo, logo, cuerpo: cuerpo(lista, true) }), incidencia });
        enviados.push(...supers);
      }
      if (ejemplo) { resultados[tipo] = 0; resultados.ejemplo = true; resultados.copia = supers[0] ?? null; continue; }
      const para = [recepcion, ...supers];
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
      // Opción B: además del correo, WhatsApp automático por CallMeBot (si falla, el correo ya salió)
      if (cfg.alerta_salidas_whatsapp && numeroWa && llaveCallMeBot) {
        const r = await enviarCallMeBot(numeroWa, textoWa, llaveCallMeBot);
        if (r.ok) enviados.push(`whatsapp:${numeroWa}`);
        else await registrarIncidencia({ tipo: "whatsapp", severidad: "critico", titulo: "No se pudo enviar el WhatsApp automático de salidas",
          causa: causaCallMeBot(r.detalle), detalle: `Número: +${numeroWa} · Respuesta: ${r.detalle}` }, db);
      } else if (cfg.alerta_salidas_whatsapp && (!numeroWa || !llaveCallMeBot)) {
        await registrarIncidencia({ tipo: "whatsapp", severidad: "aviso", titulo: "Avisos automáticos por WhatsApp activos, pero no se enviaron",
          causa: !numeroWa ? "Falta el número de WhatsApp de recepción." : "Falta el secreto CALLMEBOT_APIKEY en Supabase. El correo sí salió." }, db);
      }
      if (porCron) await db.from("alertas_salidas").update({ destinatarios: enviados }).eq("fecha", hoy).eq("tipo", tipo);
      await notificar(db, { tipo: "salida", titulo: `${titulo}. Se avisó por correo.` });
      resultados[tipo] = lista.length;
    } catch (e) {
      console.error("alerta de salidas", e);
      if (porCron) await db.from("alertas_salidas").delete().eq("fecha", hoy).eq("tipo", tipo); // se reintenta en la siguiente llamada
      // El correo fallido ya quedó como incidencia (Bitácora → Incidencias) y avisó a administración
      return json({ error: "No se pudo enviar la alerta. Revisa la configuración de Resend." }, 502);
    }
  }
  return json({ ok: true, prueba: !porCron, resultados });
});

/** Opción B: CallMeBot (servicio externo gratuito para uso personal). La llave nunca sale del servidor. */
async function enviarCallMeBot(numero: string, texto: string, llave: string): Promise<{ ok: boolean; detalle: string }> {
  const url = `https://api.callmebot.com/whatsapp.php?phone=%2B${numero}&text=${encodeURIComponent(texto)}&apikey=${encodeURIComponent(llave)}`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const cuerpo = (await r.text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1200);
    // CallMeBot responde 200 aun con errores; el texto dice si se encoló
    const ok = r.ok && /queued|sent|enviad/i.test(cuerpo) && !/error|invalid|apikey/i.test(cuerpo.replace(/apikey is valid/i, ""));
    return { ok, detalle: ok ? "" : cuerpo || `HTTP ${r.status}` };
  } catch (e) {
    return { ok: false, detalle: String(e).slice(0, 300) };
  }
}
