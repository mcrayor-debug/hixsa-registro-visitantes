// Pie de página: fila de íconos de las empresas del grupo (v4.3.4). Lo usan la página pública y el panel.
// · HIXSA primero; en modo auditoría no se muestra ninguna empresa (ni HIXSA).
// · Las empresas con ícono blanco propio (por su nombre) lo usan; las demás, su logo pasado a blanco.
// · Si un logo tiene fondo (se vería como un cuadro blanco), se muestra el nombre en su lugar: ver esOpaco().

const ICONOS_PIE = {
  'INSITECH': '/img/pie/insitech.png',
  'ELOTHE': '/img/pie/elothe.png',
  'ACUYO': '/img/pie/acuyo.png',
  'AXOKEN': '/img/pie/axoken.png',
  'SYS INTANGIBLES': '/img/pie/sys-intangibles.png',
};

const clave = (n) => String(n ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase().replace(/\s+/g, ' ');

/** Empresas para el pie: [{ id, nombre, logo_url, propio }] (propio = ícono blanco ya preparado). */
export function grupoPie(empresas = [], auditoria = false) {
  if (auditoria) return [];
  return [{ id: 'hixsa', nombre: 'HIXSA', logo_url: '/img/favicon.svg', propio: false },
    ...empresas.filter((e) => e.activa !== false && !e.es_principal).map((e) => {
      const propio = ICONOS_PIE[clave(e.nombre)];
      return { ...e, logo_url: propio ?? e.logo_url ?? null, propio: Boolean(propio) };
    })];
}

/** true si la imagen ya cargada tiene fondo (esquinas sin transparencia): pasada a blanco sería un cuadro. */
export function esOpaco(img) {
  try {
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) return false;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const esquinas = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
    return esquinas.every(([i, j]) => x.getImageData(i, j, 1, 1).data[3] > 200);
  } catch { return false; } // si el navegador no deja leerla, se deja como está
}

/** Página pública: llena el contenedor con los íconos. */
export function pintarPie(contenedor, empresas, auditoria) {
  const grupo = grupoPie(empresas, auditoria);
  contenedor.replaceChildren(...grupo.map((e) => {
    if (!e.logo_url) return Object.assign(document.createElement('span'), { textContent: e.nombre });
    const img = Object.assign(document.createElement('img'), { src: e.logo_url, alt: e.nombre, title: e.nombre, loading: 'lazy' });
    if (!e.propio && e.id !== 'hixsa') {
      img.crossOrigin = 'anonymous';
      img.addEventListener('load', () => { if (esOpaco(img)) img.replaceWith(Object.assign(document.createElement('span'), { textContent: e.nombre })); }, { once: true });
      // Si el servidor no permite revisarla, se vuelve a pedir de forma normal (se muestra como antes)
      img.addEventListener('error', () => { img.removeAttribute('crossorigin'); img.src = e.logo_url; }, { once: true });
    }
    return img;
  }));
  contenedor.hidden = !grupo.length;
}
