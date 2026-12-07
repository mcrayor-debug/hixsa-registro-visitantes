// Tema del panel: claro, oscuro (grafito), azul noche o automático (sigue al equipo; en oscuro usa grafito).
// Las páginas públicas no usan este módulo: siempre se ven en claro.
const CLAVE = 'hixsa-tema';
let preferido = 'claro';
const medio = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

const TEMAS = ['claro', 'oscuro', 'azul', 'auto'];
function resolver(t) { return t === 'auto' ? (medio?.matches ? 'oscuro' : 'claro') : ['oscuro', 'azul'].includes(t) ? t : 'claro'; }

/** Aplica el tema a la página y lo recuerda en este navegador (para la pantalla de inicio de sesión). */
export function aplicarTema(t) {
  preferido = TEMAS.includes(t) ? t : 'claro';
  document.documentElement.dataset.tema = resolver(preferido);
  try { localStorage.setItem(CLAVE, preferido); } catch { /* sin almacenamiento */ }
}
export const temaGuardado = () => { try { return localStorage.getItem(CLAVE) ?? 'claro'; } catch { return 'claro'; } };

// "Automático": si el equipo cambia entre claro y oscuro, el panel lo sigue
medio?.addEventListener?.('change', () => { if (preferido === 'auto') document.documentElement.dataset.tema = resolver('auto'); });
// Al cargar, antes de dibujar: el último tema usado en este navegador (evita el destello blanco)
if (typeof document !== 'undefined') aplicarTema(temaGuardado());
