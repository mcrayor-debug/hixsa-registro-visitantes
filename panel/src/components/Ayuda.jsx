import { Dialogo } from './ui.jsx';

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
    </Dialogo>
  );
}
