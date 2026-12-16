// Reportes con enlace seguro: el contenido se guarda en reportes_enviados y el correo
// solo lleva un resumen sin datos personales y un botón que abre el reporte en el panel
// (con sesión y solo para sus destinatarios; lo entrega la Edge Function reporte-enlace).
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";
import { botonCorreo } from "./correo.ts";

export interface Archivo { nombre: string; tipo: string; b64: string }

export async function guardarReporte(db: SupabaseClient, r: {
  tipo: "diario" | "semanal" | "manual"; titulo: string; alcance?: "normal" | "principal" | "todas";
  desde?: string | null; hasta?: string | null; destinatarios: string[]; html?: string | null; archivos?: Archivo[]; creado_por?: string | null;
}): Promise<{ id: string; enlace: string }> {
  const { data, error } = await db.from("reportes_enviados").insert({
    tipo: r.tipo, titulo: r.titulo.slice(0, 200), alcance: r.alcance ?? "normal", desde: r.desde ?? null, hasta: r.hasta ?? null,
    destinatarios: r.destinatarios.map((d) => d.toLowerCase()), html: r.html ?? null, archivos: r.archivos ?? [], creado_por: r.creado_por ?? null,
  }).select("id").single();
  if (error || !data) throw new Error(`No se pudo guardar el reporte: ${error?.message ?? ""}`);
  return { id: data.id, enlace: enlaceReporte(data.id) };
}

export const enlaceReporte = (id: string) => `${(Deno.env.get("PUBLIC_SITE_URL") ?? "").replace(/\/$/, "")}/admin/#reporte=${id}`;

/** Bloque del correo con el botón al reporte y la nota de seguridad. */
export const botonReporte = (enlace: string) =>
  `<p style="margin:20px 0 6px">${botonCorreo(enlace, "Ver reporte completo", undefined, "reporte")}</p>
   <p style="margin:0;font-size:12px;color:#5B6B7F">Por seguridad, el detalle no viaja en el correo: se abre en el panel de visitas con tu usuario y contraseña. El enlace solo funciona para los destinatarios de este correo.</p>`;
