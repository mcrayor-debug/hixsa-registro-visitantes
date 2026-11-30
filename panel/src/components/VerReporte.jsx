import { useEffect, useState } from 'react';
import { invocar } from '../lib/supabase.js';
import { confirmarIdentidad } from '../lib/seguridad.js';
import { fmtFechaHora } from '../lib/formato.js';
import { Dialogo, Mensaje, useToast } from './ui.jsx';

/** Reporte recibido por correo (enlace seguro): se ve en el panel y los archivos se descargan con verificación. */
export default function VerReporte({ id, onCerrar }) {
  const [r, setR] = useState(null);
  const [error, setError] = useState('');
  const toast = useToast();
  useEffect(() => {
    invocar('reporte-enlace', { id, accion: 'ver' }).then(setR).catch((e) => setError(e.message));
  }, [id]);
  async function descargar(a) {
    const pedir = () => invocar('reporte-enlace', { id, accion: 'descargar', archivo: a.indice });
    let res;
    try { res = await pedir(); }
    catch (e) {
      if (e.estado !== 428) return toast(e.message);
      if (!(await confirmarIdentidad({ titulo: 'Confirma para descargar', descripcion: a.nombre }))) return;
      try { res = await pedir(); } catch (e2) { return toast(e2.message); }
    }
    const bytes = Uint8Array.from(atob(res.b64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: res.tipo }));
    const el = Object.assign(document.createElement('a'), { href: url, download: res.nombre });
    document.body.append(el); el.click(); el.remove(); URL.revokeObjectURL(url);
  }
  return (
    <Dialogo abierto onCerrar={onCerrar} titulo={r?.titulo ?? 'Reporte'} ancho={820}>
      {error ? <Mensaje>{error}</Mensaje> : !r ? <p className="muted">Cargando el reporte…</p> : <>
        <p className="muted small">Enviado el {fmtFechaHora.format(new Date(r.enviado))}{r.alcance === 'todas' ? ' · Todas las empresas' : r.alcance === 'principal' ? ' · Solo empresa principal' : ''}</p>
        {r.html && <iframe className="reporte-marco" title="Contenido del reporte" sandbox="" srcDoc={r.html} />}
        {r.archivos.length > 0 && <div className="reporte-archivos">
          {r.archivos.map((a) => (
            <button key={a.indice} type="button" className="btn btn-secondary btn-compact" onClick={() => descargar(a)}>Descargar {a.nombre} ({Math.max(1, Math.round(a.tamano / 1024))} KB)</button>
          ))}
        </div>}
      </>}
    </Dialogo>
  );
}
