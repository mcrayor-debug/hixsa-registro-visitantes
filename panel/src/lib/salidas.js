// Plazo para registrar salidas atrasadas (v4.3.6). El servidor (registrar-acceso) es quien decide;
// aquí se calcula igual para mostrar el aviso y bloquear el botón a tiempo.
import { supabase } from './supabase.js';
import { hoyCDMX } from './formato.js';
import { limiteSalida, salidaVencida } from '../../../supabase/functions/_shared/estadisticas.js';

let cache = null;
export async function plazoSalidas() {
  if (cache) return cache;
  const [{ data: c }, { data: f }] = await Promise.all([
    supabase.from('configuracion').select('salida_plazo_dias').eq('id', 1).maybeSingle(),
    supabase.from('dias_festivos').select('fecha').eq('tipo', 'inhabil').gte('fecha', hoyCDMX(-45)).lte('fecha', hoyCDMX(30)),
  ]);
  cache = { dias: c?.salida_plazo_dias ?? 2, festivos: new Set((f ?? []).map((x) => x.fecha)) };
  return cache;
}
export const limpiarPlazo = () => { cache = null; };
export { limiteSalida, salidaVencida };

/** "YYYY-MM-DDTHH:mm" en hora de la Ciudad de México (para un input datetime-local). */
export function valorLocal(iso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
}
/** De "YYYY-MM-DDTHH:mm" (hora de la Ciudad de México) a ISO. */
export const isoDesdeLocal = (valor) => new Date(`${valor}:00-06:00`).toISOString();
