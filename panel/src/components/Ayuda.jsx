import { Dialogo } from './ui.jsx';

const NOVEDADES = [
  'Verificación en dos pasos con Google Authenticator (obligatoria para SUPERADMIN y ADMIN).',
  'Recuperación de contraseña desde el inicio de sesión y sugerencia de contraseñas robustas.',
  'Reportes por correo con enlace seguro: el detalle se abre en el panel.',
  'En modo auditoría, reporte «Solo HIXSA» y reporte «Todas las empresas».',
  'Exportaciones con verificación, marca de agua y registro en la bitácora.',
  'Bitácora de incidencias: accesos fuera de horario, dispositivos nuevos, intentos fallidos y errores.',
];

export default function Ayuda({ abierto, onCerrar }) {
  const fecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeZone: 'America/Mexico_City' }).format(new Date(__COMPILADO__));
  return (
    <Dialogo abierto={abierto} onCerrar={onCerrar} titulo="Ayuda · Acerca de">
      <dl className="ayuda-datos">
        <dt>Sistema</dt><dd>Registro de visitas HIXSA</dd>
        <dt>Versión</dt><dd>{__VERSION__} · {fecha}</dd>
        <dt>Empresa</dt><dd>Consultoría y Servicios HIX SA de CV</dd>
        <dt>Soporte</dt><dd><a href="https://soporte.hixsa.com/es/support/tickets/create" target="_blank" rel="noopener noreferrer">soporte.hixsa.com</a></dd>
        <dt>Sitio</dt><dd><a href="https://www.hixsa.com" target="_blank" rel="noopener noreferrer">www.hixsa.com</a></dd>
      </dl>
      <h3 className="ayuda-sub">Novedades de esta versión</h3>
      <ul className="ayuda-novedades">{NOVEDADES.map((n) => <li key={n}>{n}</li>)}</ul>
    </Dialogo>
  );
}
