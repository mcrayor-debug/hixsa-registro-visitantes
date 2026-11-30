// Errores en lenguaje normal con su posible causa, y registro como incidencias (con límite y cola sin conexión).
import { supabase } from './supabase.js';

export function mensajeAmigable(err, estado) {
  const m = String(err?.message ?? err ?? '');
  if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed|FunctionsFetchError/i.test(m))
    return { tipo: 'red', mensaje: 'No hay conexión con el servidor.', causa: 'Internet o Wi-Fi inestable, o el servicio no responde. Revisa la conexión e intenta de nuevo.' };
  if (estado === 401) return { tipo: 'aplicacion', mensaje: 'Tu sesión terminó.', causa: 'La sesión venció o se cerró en otro equipo. Vuelve a iniciar sesión.' };
  if (estado === 403) return { tipo: 'aplicacion', mensaje: 'Tu rol no tiene permiso para esta acción.', causa: 'Pide a un SUPERADMIN que revise los permisos de tu rol.' };
  if (estado === 502) return { tipo: 'aplicacion', mensaje: 'El servicio de correo rechazó el envío.', causa: 'El dominio de envío no está verificado en Resend o se alcanzó su límite.' };
  if (estado >= 500) return { tipo: 'aplicacion', mensaje: 'El servidor tuvo un problema.', causa: 'Falla temporal de una función del sistema. Si se repite, avisa al administrador.' };
  return { tipo: 'aplicacion', mensaje: m || 'Ocurrió un error inesperado.', causa: 'Error de la aplicación. Si se repite, avisa al administrador.' };
}

const cola = [];
let ultimo = 0;
/** Registra la incidencia (máx. una cada 20 s; sin conexión, se guarda y se envía al volver). */
export async function reportarIncidencia(i) {
  if (Date.now() - ultimo < 20000) return;
  ultimo = Date.now();
  const cuerpo = { accion: 'error', tipo: i.tipo, titulo: i.mensaje ?? i.titulo, detalle: String(i.detalle ?? '').slice(0, 500), causa: i.causa, seccion: location.hash.slice(1, 40) };
  if (!navigator.onLine) { cola.push(cuerpo); return; }
  try { await supabase.functions.invoke('registrar-evento', { body: cuerpo }); } catch { /* sin registro no hay más que hacer */ }
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    const inicio = new Date().toLocaleTimeString('es-MX');
    while (cola.length) {
      const c = cola.shift();
      supabase?.functions.invoke('registrar-evento', { body: { ...c, detalle: `${c.detalle} (registrado al volver la conexión, ${inicio})` } }).catch(() => {});
    }
  });
}
