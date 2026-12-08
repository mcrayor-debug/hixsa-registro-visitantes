import { useState } from 'react';
import { grupoPie, esOpaco } from '../../../public/pie.js';
// Pie de página con la identidad de HIXSA (mismo diseño que public/index.html).
// En modo auditoría no se muestran las demás empresas del grupo.
export const SOCIOS = [
  ['mfiles', 'M-Files Premier Reseller', 30], ['att', 'AT&T Distribuidor Autorizado', 30], ['cloudflare', 'Cloudflare', 22], ['jumpcloud', 'JumpCloud', 20],
  ['navixy', 'Navixy', 20], ['tenable', 'Tenable', 20], ['qualys', 'Qualys', 22], ['tether', 'Tether', 22],
];
export const REDES = [
  ['Facebook', 'https://es-la.facebook.com/HIXSAMX', 'M14 8h3V4h-3c-2.8 0-4 1.7-4 4.3V10H7v4h3v8h4v-8h3l1-4h-4V8.6c0-.4.3-.6.7-.6z'],
  ['X', 'https://x.com/HIXSA/', 'M4 4l7.2 9.6L4.3 20H6l6.1-5.5L16.4 20H20l-7.5-10L19.2 4h-1.7l-5.7 5.1L8 4z'],
  ['YouTube', 'https://www.youtube.com/channel/UCfwK5UMBTiriQaH8_in1L3Q/', 'M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z'],
  ['Instagram', 'https://www.instagram.com/hixsamx/', 'M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3zm4 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm0 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM17.3 5.8a1 1 0 1 1 0 2 1 1 0 0 1 0-2z'],
  ['LinkedIn', 'https://mx.linkedin.com/company/hixsa/', 'M4.5 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM3 9h3v12H3zm6 0h2.9v1.7c.4-.8 1.5-1.9 3.4-1.9 3.6 0 4.2 2.4 4.2 5.4V21h-3v-6c0-1.4 0-3.2-2-3.2s-2.4 1.5-2.4 3.1V21H9z'],
];

export default function PiePagina({ empresas = [], auditoria = false }) {
  // Íconos blancos de las empresas al centro de la franja azul; en auditoría no se muestra la fila (v4.3.4)
  const grupo = grupoPie(empresas, auditoria);
  const [conFondo, setConFondo] = useState({});   // logos con fondo: se muestra el nombre en lugar de un cuadro blanco
  return (
    <footer className="pie-hixsa">
      <div className="pie-oscuro">
        <a className="pie-logo" href="https://www.hixsa.com" target="_blank" rel="noopener noreferrer" aria-label="HIXSA · www.hixsa.com">
          <img src="/img/logo-hixsa-blanco.png" alt="HIXSA" /><span>Think IT · Share IT · Believe IT</span>
        </a>
        <div className="pie-socios" aria-label="Socios tecnológicos">
          {SOCIOS.map(([k, t, h]) => <img key={k} src={`/img/socios/${k}.webp`} alt={t} style={{ height: h }} loading="lazy" />)}
        </div>
        <div className="pie-redes" aria-label="Redes sociales">
          {REDES.map(([t, url, d]) => (
            <a key={t} href={url} target="_blank" rel="noopener noreferrer" aria-label={`HIXSA en ${t}`}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d={d} /></svg>
            </a>
          ))}
        </div>
      </div>
      <div className="pie-legal">
        <span>Torre Mitikah, piso 17, CDMX · <a href="https://www.hixsa.com/sobre-nosotros/aviso-de-privacidad/" target="_blank" rel="noopener noreferrer">Aviso de privacidad</a></span>
        {grupo.length > 0 && (
          <div className="pie-empresas" aria-label="Empresas del grupo">
            {grupo.map((e) => (e.logo_url && !conFondo[e.id]
              ? <img key={e.id} src={e.logo_url} alt={e.nombre} title={e.nombre} loading="lazy"
                  crossOrigin={e.propio || e.id === 'hixsa' ? undefined : 'anonymous'}
                  onLoad={e.propio || e.id === 'hixsa' ? undefined : (ev) => { if (esOpaco(ev.currentTarget)) setConFondo((c) => ({ ...c, [e.id]: true })); }}
                  onError={(ev) => { const i = ev.currentTarget; if (i.crossOrigin) { i.removeAttribute('crossorigin'); i.src = e.logo_url; } }} />
              : <span key={e.id}>{e.nombre}</span>))}
          </div>
        )}
        <span>© {new Date().getFullYear()} HIXSA · Registro de visitas v{__VERSION__}</span>
      </div>
      <div className="pie-franja" aria-hidden="true"><span /><span /><span /><span /></div>
    </footer>
  );
}
