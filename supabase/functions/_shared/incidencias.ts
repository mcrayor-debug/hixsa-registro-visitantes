// Incidencias de mensajería (v4.3.9): correos que no se pudieron enviar y avisos de WhatsApp (CallMeBot).
// Se ven en Configuración → Bitácora → Incidencias. Las críticas avisan en la campana a ADMIN y SUPERADMIN
// (una vez cada 30 minutos por la misma causa, para no saturar). Registrar nunca rompe el envío que falló.
import { clienteServicio } from "./supabase.ts";
import { notificar } from "./notificaciones.ts";

export type Severidad = "info" | "aviso" | "critico";
export interface Incidencia {
  tipo: "correo" | "whatsapp";
  severidad: Severidad;
  titulo: string;
  causa?: string;
  detalle?: string;
  correo?: string | null;
  contexto?: Record<string, unknown>;
}

const corto = (s: unknown, n: number) => String(s ?? "").slice(0, n);

// deno-lint-ignore no-explicit-any
export async function registrarIncidencia(i: Incidencia, db?: any): Promise<void> {
  try {
    const c = db ?? clienteServicio();
    if (i.severidad === "critico") {
      const desde = new Date(Date.now() - 30 * 60_000).toISOString();
      const { count } = await c.from("incidencias").select("id", { count: "exact", head: true })
        .eq("tipo", i.tipo).eq("causa", corto(i.causa, 300)).gte("created_at", desde);
      if (!count) await notificar(c, { tipo: "acceso", audiencia: "administracion", titulo: corto(i.titulo, 200), detalle: i.causa ?? null });
    }
    await c.from("incidencias").insert({
      tipo: i.tipo, severidad: i.severidad, correo: i.correo ?? null,
      titulo: corto(i.titulo, 200), causa: i.causa ? corto(i.causa, 300) : null,
      detalle: i.detalle ? corto(i.detalle, 1500) : null, contexto: i.contexto ?? null,
    });
  } catch (e) {
    console.error("No se pudo registrar la incidencia:", e);
  }
}

/** Causa legible de un rechazo de Resend. config=true cuando el problema afecta a todos los correos. */
export function causaResend(status: number, cuerpo: string): { causa: string; config: boolean } {
  const t = cuerpo.toLowerCase();
  if (status === 0) return { causa: "Falta la llave RESEND_API_KEY en Supabase.", config: true };
  if (status === 401 || /api key is invalid|invalid api key/.test(t)) return { causa: "La llave de Resend no es válida o fue revocada (RESEND_API_KEY).", config: true };
  if (status === 403 || /domain is not verified|not verified/.test(t)) return { causa: "Resend rechazó el remitente: el dominio de envío no está verificado (EMAIL_FROM).", config: true };
  if (status === 429 || /rate limit|too many/.test(t)) return { causa: "Se alcanzó el límite de envíos de Resend; el siguiente intento puede funcionar.", config: false };
  if (status === 422 || /invalid .*(to|email)|validation/.test(t)) return { causa: "Algún destinatario tiene una dirección de correo inválida.", config: false };
  if (status >= 500) return { causa: "Resend no respondió correctamente (falla temporal del servicio).", config: false };
  return { causa: `Resend rechazó el envío (código ${status}).`, config: false };
}

/** Causa legible y acción a seguir para una respuesta de CallMeBot. */
export function causaCallMeBot(respuesta: string): string {
  const t = respuesta.toLowerCase();
  if (/can not be empty|invalid format/.test(t)) return "La llave guardada no es válida: deben ser solo los dígitos que mandó CallMeBot (secreto CALLMEBOT_APIKEY).";
  if (/apikey is invalid|invalid apikey/.test(t)) return "La llave no corresponde a este número. En México escribe el número con 521 (ejemplo: 5215512345678) o pide una llave nueva desde el celular de recepción.";
  if (/timeout|timed out|aborted/.test(t)) return "CallMeBot no respondió a tiempo; el servicio puede estar saturado.";
  if (/full|no slots|try again later/.test(t)) return "CallMeBot está saturado; vuelve a intentar más tarde.";
  return "CallMeBot rechazó el mensaje. Revisa el detalle de la respuesta.";
}
