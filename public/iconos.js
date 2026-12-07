// Íconos en botones y menús (v4.3.3). Se asignan por el texto del botón, así cualquier botón
// nuevo con un texto conocido recibe su ícono sin tocar el componente. Un elemento puede fijar
// el suyo con data-icono="nombre" (o data-icono="" para no llevar ícono).
// El dibujo de cada ícono está en iconos.css (generado por scripts/generar-iconos.py).

const REGLAS = [
  [/^(verificar|verificando|activar verificacion)/, 'shield-check'],
  [/^(entrar|entrando)/, 'log-in'],
  [/^(salir|cerrar sesion|volver a iniciar)/, 'log-out'],
  [/^registrar entrada/, 'door-open'],
  [/^registrar salida/, 'door-closed'],
  [/^(registrar|registrando)/, 'user-plus'],
  [/^recuperar mis datos/, 'user-search'],
  [/^acceso para personal/, 'lock'],
  [/^(guardar|guardando)/, 'save'],
  [/^(cancelar visita|rechazar)/, 'calendar-x'],
  [/^(cancelar|cerrar)/, 'x'],
  [/^marcar como leidas/, 'check-check'],
  [/^(aprobar|confirmar|listo)/, 'check'],
  [/^(enviarme|enviar por correo|correo$)/, 'mail'],
  [/^(enviar invitacion|nueva invitacion)/, 'mail-plus'],
  [/^(enviar|enviando|reenviar)/, 'send'],
  [/^(descargar|exportar|pdf$|csv$|excel)/, 'download'],
  [/^(elegir|subir foto|importar|restaurar)/, 'upload'],
  [/^(abrir camara|tomar|cambiar foto|agregar foto|cambiar selfie|subir selfie)/, 'camera'],
  [/^(cambiar logo|subir logo|usar el logo)/, 'image'],
  [/^(quitar|eliminar|borrar|depurar)/, 'trash-2'],
  [/^(agregar|nuevo|nueva|crear)/, 'plus'],
  [/^editar/, 'pencil'],
  [/^buscar/, 'search'],
  [/^ocultar/, 'eye-off'],
  [/^(vista previa|ver |mostrar)/, 'eye'],
  [/^(recargar|actualizar|sincronizar)/, 'refresh-cw'],
  [/^(abrir google calendar|agregar al calendario)/, 'calendar-plus'],
  [/^(anterior|mes anterior|volver)/, 'chevron-left'],
  [/^(siguiente|mes siguiente)/, 'chevron-right'],
  [/^cambiar empresa/, 'building-2'],
  [/^cambiar contrasena/, 'key-round'],
  [/^mi perfil/, 'circle-user'],
  [/^ayuda/, 'circle-help'],
  [/^sugerir/, 'sparkles'],
  [/^copiar/, 'copy'],
  [/^desactivar/, 'shield-off'],
  [/^activar/, 'shield-check'],
  [/^restablecer/, 'rotate-ccw'],
  [/^transferir/, 'arrow-left-right'],
  [/^(diario|semanal|mensual)$/, 'calendar'],
  [/^respald/, 'database'],
  [/^imprimir/, 'printer'],
  [/^desbloquear/, 'lock-open'],
  [/^bloquear/, 'ban'],
  [/^(aplicar|filtrar)/, 'filter'],
  [/^limpiar/, 'eraser'],
];

// Elementos que reciben ícono automático; los enlaces de texto (link-btn) y los botones de solo ícono no.
const OBJETIVOS = '.btn, .cajon-item, .usuario-desplegable button, [data-icono]';

const normalizar = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^[^a-z0-9]+/, '').trim();

export function iconoPara(texto) {
  const t = normalizar(texto ?? '');
  if (!t) return '';
  for (const [re, ico] of REGLAS) if (re.test(t)) return ico;
  return '';
}

/** Asigna data-ico a los botones dentro de raiz (por defecto, todo el documento). */
export function iconizar(raiz = document) {
  raiz.querySelectorAll(OBJETIVOS).forEach((el) => {
    // Si el botón ya trae su propio dibujo (svg o imagen), no se le agrega otro
    const ico = el.hasAttribute('data-icono') ? el.getAttribute('data-icono')
      : el.querySelector('svg, img') ? '' : iconoPara(el.textContent);
    if (ico) { if (el.getAttribute('data-ico') !== ico) el.setAttribute('data-ico', ico); }
    else if (el.hasAttribute('data-ico')) el.removeAttribute('data-ico');
  });
}

/** Mantiene los íconos al día cuando la página cambia (botones nuevos o con otro texto). */
let observando = false;
export function observarIconos() {
  if (observando) return;
  observando = true;
  let pendiente = false;
  const correr = () => { pendiente = false; iconizar(); };
  iconizar();
  new MutationObserver(() => { if (!pendiente) { pendiente = true; requestAnimationFrame(correr); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
}
