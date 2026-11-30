// Verificación de identidad antes de exportar o hacer acciones sensibles.
// App registra el diálogo; aquí solo se abre y, si se confirma, se registra la exportación.
import { invocar } from './supabase.js';

let abrirDialogo = null;
export const registrarVerificador = (fn) => { abrirDialogo = fn; };

/** Pide la contraseña o el código MFA. Devuelve true si se confirmó. */
export const confirmarIdentidad = (info = {}) => (abrirDialogo ? abrirDialogo(info) : Promise.resolve(false));

/** Verifica y registra la exportación en la bitácora; false si se canceló. */
export async function verificarExportacion({ formato, descripcion, registros = 0 }) {
  if (!(await confirmarIdentidad({ titulo: 'Confirma para exportar', descripcion: `${descripcion} · ${formato}` }))) return false;
  try { await invocar('registrar-evento', { accion: 'exportacion', formato, descripcion, registros }); } catch { /* el registro no bloquea la descarga */ }
  return true;
}

// Marca de agua para PDF y CSV
let marca = '';
export const fijarMarcaAgua = (nombre) => { marca = nombre; };
export const textoMarcaAgua = () => `Exportado por ${marca || 'usuario'} · ${new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'short', timeStyle: 'short' }).format(new Date())} · Confidencial`;
