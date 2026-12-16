// WhatsApp para las alertas de salidas (v4.3.7). JavaScript puro compartido con el panel.
//   · enlaceWhatsApp: opción A, abre WhatsApp con el mensaje escrito (lo envía una persona).
//   · mensajeSalidas: el mismo texto para el botón, el correo y CallMeBot (opción B).
import { diaCDMX, limiteSalida, TZ } from './estadisticas.js';

const hhmm = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
const diaCorto = (ymd) => new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', weekday: 'short', day: 'numeric' }).format(new Date(`${ymd}T12:00:00Z`));

/**
 * Solo dígitos, con lada de país. 10 dígitos sin lada → celular de México con 521 (v4.3.9):
 * CallMeBot registra los celulares mexicanos como +52 1 y WhatsApp abre el chat igual con ese formato.
 */
export function normalizarNumero(n) {
  const d = String(n ?? '').replace(/\D/g, '');
  if (d.length === 10) return `521${d}`;
  return /^\d{11,15}$/.test(d) ? d : '';
}

export const enlaceWhatsApp = (numero, texto) => `https://wa.me/${normalizarNumero(numero)}?text=${encodeURIComponent(texto)}`;

/**
 * Texto de la alerta: hasta 15 visitas (WhatsApp no es para listas largas).
 * @param {any[]} lista
 * @param {{ plazo?: number, festivos?: Set<string>, titulo?: string }} [o]
 */
export function mensajeSalidas(lista, o = {}) {
  const { plazo = 2, festivos = new Set(), titulo } = o;
  const lineas = lista.slice(0, 15).map((v) =>
    `• ${v.nombre_completo} (${v.empresa}) · entró ${diaCorto(diaCDMX(v.llegada_at))}, ${hhmm(v.llegada_at)} · registrar antes del ${diaCorto(limiteSalida(v, plazo, festivos))}`);
  const resto = lista.length > 15 ? `\n…y ${lista.length - 15} más (ver el panel).` : '';
  const encabezado = titulo ?? `${lista.length} ${lista.length === 1 ? 'visita sigue' : 'visitas siguen'} sin salida registrada`;
  return `*HIXSA · Salidas pendientes*\n${encabezado}:\n${lineas.join('\n')}${resto}\nRegístralas en el panel con su hora real.`;
}
