// Contraseñas robustas: mismas reglas que el servidor (_shared/contrasenas.ts)
const PALABRAS = ['Rio', 'Nube', 'Faro', 'Lago', 'Pino', 'Cobre', 'Monte', 'Brisa', 'Roble', 'Coral', 'Vela', 'Trigo', 'Puerto', 'Cedro', 'Ambar', 'Delta', 'Jade', 'Nopal', 'Volcan', 'Ola'];
const SIMBOLOS = '!#$%&*+?@';
const azar = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

/** Tres palabras, número de dos dígitos y símbolo: fácil de leer, difícil de adivinar (p. ej. Faro-Cedro-Jade-47!). */
export function generarContrasena() {
  const p = []; while (p.length < 3) { const w = PALABRAS[azar(PALABRAS.length)]; if (!p.includes(w)) p.push(w); }
  return `${p.join('-')}-${10 + azar(90)}${SIMBOLOS[azar(SIMBOLOS.length)]}`;
}

export function evaluarContrasena(pw, datos = {}) {
  const reglas = [
    ['Mínimo 12 caracteres', pw.length >= 12],
    ['Mayúsculas y minúsculas', /[a-záéíóúñ]/.test(pw) && /[A-ZÁÉÍÓÚÑ]/.test(pw)],
    ['Al menos un número', /\d/.test(pw)],
    ['Al menos un símbolo', /[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]/.test(pw)],
    ['Sin tu nombre ni tu correo', !([...(datos.nombre ?? '').toLowerCase().split(/\s+/), (datos.email ?? '').toLowerCase().split('@')[0]]
      .filter((x) => x.length >= 4).some((x) => pw.toLowerCase().includes(x)))],
  ];
  const cumplidas = reglas.filter(([, ok]) => ok).length;
  const nivel = !pw ? 0 : cumplidas <= 2 ? 1 : cumplidas <= 4 ? 2 : pw.length >= 16 ? 4 : 3;
  return { reglas, valida: cumplidas === reglas.length, nivel, texto: ['', 'Débil', 'Regular', 'Segura', 'Muy segura'][nivel] };
}
