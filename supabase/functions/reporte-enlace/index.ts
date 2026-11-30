// =====================================================================
// Edge Function: reporte-enlace
// Abre un reporte enviado por correo (enlace seguro). Requiere sesión en el panel
// y que el usuario sea destinatario del reporte (o SUPERADMIN).
//   { id, accion: "ver" }                → contenido HTML y lista de archivos (registra la apertura)
//   { id, accion: "descargar", archivo } → archivo en base64; exige verificación reciente (contraseña o código MFA)
// Los enlaces vencen a los 90 días.
// =====================================================================
import { json, leerJson, prepararPeticion } from "../_shared/http.ts";
import { clienteServicio } from "../_shared/supabase.ts";
import { esSuperadmin, registrarCambio, usuarioActivo, verificacionReciente } from "../_shared/auth.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIGENCIA_DIAS = 90;

Deno.serve(async (req) => {
  const previo = prepararPeticion(req);
  if (previo) return previo;
  const db = clienteServicio();
  const yo = await usuarioActivo(req, db);
  if (!yo) return json({ error: "Inicia sesión para ver el reporte." }, 401);
  const p = await leerJson<{ id?: string; accion?: string; archivo?: number }>(req);
  if (!UUID_RE.test(String(p?.id ?? ""))) return json({ error: "El enlace no es válido." }, 400);

  const { data: r } = await db.from("reportes_enviados").select("*").eq("id", p!.id).maybeSingle();
  if (!r) return json({ error: "El reporte no existe." }, 404);
  if (Date.now() - new Date(r.created_at).getTime() > VIGENCIA_DIAS * 864e5) return json({ error: "Este enlace venció (90 días)." }, 410);
  const destinatario = (r.destinatarios as string[]).includes(yo.email.toLowerCase());
  if (!destinatario && !esSuperadmin(yo)) return json({ error: "Este reporte se envió a otros destinatarios." }, 403);
  const archivos = (r.archivos ?? []) as { nombre: string; tipo: string; b64: string }[];

  if (p?.accion === "descargar") {
    const a = archivos[Number(p.archivo ?? -1)];
    if (!a) return json({ error: "El archivo no existe." }, 404);
    if (!verificacionReciente(req)) return json({ error: "Confirma tu identidad para descargar.", requiere_verificacion: true }, 428);
    await registrarCambio(db, yo, "reportes_enviados", "exportacion", r.id, null, { reporte: r.titulo, archivo: a.nombre });
    return json({ ok: true, nombre: a.nombre, tipo: a.tipo, b64: a.b64 });
  }

  await registrarCambio(db, yo, "reportes_enviados", "apertura", r.id, null, { reporte: r.titulo });
  return json({
    ok: true, id: r.id, titulo: r.titulo, tipo: r.tipo, alcance: r.alcance, desde: r.desde, hasta: r.hasta, enviado: r.created_at,
    html: r.html, archivos: archivos.map((a, i) => ({ indice: i, nombre: a.nombre, tipo: a.tipo, tamano: Math.round(a.b64.length * 0.75) })),
  });
});
