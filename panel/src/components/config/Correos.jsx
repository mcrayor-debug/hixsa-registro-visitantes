import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { EMAIL_RE, listaCorreos } from '../../lib/formato.js';
import { mensajeError } from '../../lib/archivos.js';
import { Mensaje, useToast } from '../ui.jsx';
import { invocar } from '../../lib/supabase.js';
import { esSuperadmin } from '../../lib/permisos.js';
import SalidasAlertas from './SalidasAlertas.jsx';

export default function Correos({ recargar, perfil }) {
  const [calendario, setCalendario] = useState('');
  const [probando, setProbando] = useState('');
  const [c, setC] = useState(null);
  const [dest, setDest] = useState('');
  const [internos, setInternos] = useState('');
  const [sinUsuario, setSinUsuario] = useState([]);
  const [error, setError] = useState('');
  const toast = useToast();
  useEffect(() => {
    supabase.from('configuracion').select('*').eq('id', 1).maybeSingle().then(({ data }) => {
      setC(data); setDest((data?.destinatarios_reporte ?? []).join('\n')); setCalendario((data?.correos_calendario ?? []).join('\n'));
      setInternos((data?.destinatarios_reporte_todas ?? []).join('\n'));
      revisarUsuarios([...(data?.destinatarios_reporte ?? []), ...(data?.destinatarios_reporte_todas ?? [])]);
    });
  }, []);
  // Destinatarios sin usuario en el panel: no podrían abrir el enlace seguro de los reportes
  async function revisarUsuarios(lista) {
    if (!lista.length) return setSinUsuario([]);
    const { data } = await supabase.rpc('correos_sin_usuario', { p_correos: lista });
    setSinUsuario(data ?? []);
  }
  if (!c) return <section className="card"><p className="muted">Cargando…</p></section>;

  async function guardar(e) {
    e.preventDefault();
    const recepcion = (c.correo_recepcion ?? '').trim().toLowerCase();
    const lista = listaCorreos(dest);
    const tolerancia = Number(c.tolerancia_min);
    const anticipacion = Number(c.minutos_anticipacion);
    if (recepcion && !EMAIL_RE.test(recepcion)) return setError('Revisa el correo de recepción.');
    const listaCal = listaCorreos(calendario);
    const listaInt = listaCorreos(internos);
    if (listaInt.length > 10) return setError('Máximo 10 destinatarios internos.');
    if (listaInt.some((d) => !EMAIL_RE.test(d))) return setError(`Revisa estos correos internos: ${listaInt.filter((d) => !EMAIL_RE.test(d)).join(', ')}`);
    const malos = [...lista, ...listaCal].filter((d) => !EMAIL_RE.test(d));
    if (listaCal.length > 10) return setError('Máximo 10 correos de calendario.');
    if (malos.length) return setError(`Revisa estos correos: ${malos.join(', ')}`);
    if (lista.length > 10) return setError('Máximo 10 destinatarios.');
    if (c.copia_recepcion && !recepcion) return setError('Para enviar copia, escribe el correo de recepción.');
    if (!Number.isInteger(tolerancia) || tolerancia < 0 || tolerancia > 240) return setError('La tolerancia debe ser de 0 a 240 minutos.');
    if (!Number.isInteger(anticipacion) || anticipacion < 0 || anticipacion > 240) return setError('La llegada temprana debe ser de 0 a 240 minutos.');
    const cambios = {
      correo_recepcion: recepcion || null, copia_recepcion: c.copia_recepcion, avisar_anfitrion: c.avisar_anfitrion,
      destinatarios_reporte: lista, correos_calendario: listaCal, tolerancia_min: tolerancia, minutos_anticipacion: anticipacion, updated_at: new Date().toISOString(),
      destinatarios_reporte_todas: listaInt, reporte_diario_principal: c.reporte_diario_principal !== false, reporte_diario_todas: Boolean(c.reporte_diario_todas),
    };
    const { error: err } = await supabase.from('configuracion').update(cambios).eq('id', 1);
    if (err) return setError(mensajeError(err, 'No se pudieron guardar los cambios.'));
    setError(''); toast('Configuración guardada.'); recargar(); revisarUsuarios([...lista, ...listaInt]);
  }
  return (
    <>
    <section className="card" aria-labelledby="correos-titulo">
      <h2 id="correos-titulo">Correos, avisos y tolerancia</h2>
      <form onSubmit={guardar} noValidate className="form-config">
        <div className="field"><label htmlFor="c-rec">Correo de recepción</label>
          <input id="c-rec" type="email" placeholder="recepcion@hixsa.com" value={c.correo_recepcion ?? ''} onChange={(e) => setC({ ...c, correo_recepcion: e.target.value })} /></div>
        <label className="check"><input type="checkbox" checked={c.copia_recepcion} onChange={(e) => setC({ ...c, copia_recepcion: e.target.checked })} /><span>Enviar a recepción una copia de cada pase</span></label>
        <label className="check"><input type="checkbox" checked={c.avisar_anfitrion !== false} onChange={(e) => setC({ ...c, avisar_anfitrion: e.target.checked })} /><span>Avisar al anfitrión cuando llega su visita</span></label>
        <div className="field"><label htmlFor="c-dest">Destinatarios de los reportes</label>
          <textarea id="c-dest" rows={3} placeholder="Un correo por línea" value={dest} onChange={(e) => setDest(e.target.value)} />
          <p className="hint">Se usan al enviar reportes y en los reportes automáticos. Máximo 10. Cada destinatario abre el reporte en el panel con su usuario.</p>
          {sinUsuario.length > 0 && <p className="status aviso" role="status">Sin usuario en el panel (no podrán abrir el reporte): <strong>{sinUsuario.join(', ')}</strong>. Dalos de alta con el rol CONSULTA.</p>}</div>
        <fieldset className="grupo-edicion">
          <legend>Modo auditoría: reporte de todas las empresas</legend>
          <div className="field"><label htmlFor="c-int">Destinatarios internos</label>
            <textarea id="c-int" rows={2} placeholder="Un correo por línea" value={internos} onChange={(e) => setInternos(e.target.value)} />
            <p className="hint">Reciben el reporte con <strong>todas las empresas</strong> mientras el modo auditoría está activo. Solo personal interno. Máximo 10.</p></div>
          <p className="small muted">Reporte diario automático en modo auditoría:</p>
          <label className="check"><input type="checkbox" checked={c.reporte_diario_principal !== false} onChange={(e) => setC({ ...c, reporte_diario_principal: e.target.checked })} /><span>Solo empresa principal, a los destinatarios</span></label>
          <label className="check"><input type="checkbox" checked={Boolean(c.reporte_diario_todas)} onChange={(e) => setC({ ...c, reporte_diario_todas: e.target.checked })} /><span>Todas las empresas, a los destinatarios internos</span></label>
        </fieldset>
        <div className="field"><label htmlFor="c-cal">Correos para Google Calendar</label>
          <textarea id="c-cal" rows={2} placeholder="Un correo por línea" value={calendario} onChange={(e) => setCalendario(e.target.value)} />
          <p className="hint">Reciben <strong>todas</strong> las visitas como invitación de calendario (.ics), junto con el correo de recepción, que se incluye automáticamente. Si el anfitrión rechaza, se cancela. Máximo 10.</p></div>
        <div className="field field-corto"><label htmlFor="c-ant">Llegada temprana permitida (minutos)</label>
          <input id="c-ant" type="number" min="0" max="240" step="1" value={c.minutos_anticipacion ?? 10} onChange={(e) => setC({ ...c, minutos_anticipacion: e.target.value })} />
          <p className="hint">Minutos antes de su hora en los que el visitante ya puede entrar. Antes de eso, Recepción verá ACCESO NO PERMITIDO.</p></div>
        <div className="field field-corto"><label htmlFor="c-tol">Tolerancia de llegada (minutos)</label>
          <input id="c-tol" type="number" min="0" max="240" step="1" value={c.tolerancia_min ?? 15} onChange={(e) => setC({ ...c, tolerancia_min: e.target.value })} />
          <p className="hint">Minutos después de su hora en los que todavía puede entrar y cuenta como puntual. Después, la entrada requiere autorización.</p></div>
        <Mensaje>{error}</Mensaje>
        <button className="btn btn-compact" type="submit">Guardar</button>
      </form>
      <div className="prueba-reportes">
        <h3>Calendario</h3>
        <p className="muted small">Envía a recepción y a los correos de calendario las invitaciones de las visitas próximas (útil después de agregar un correo). Máximo 40 por vez.</p>
        <button type="button" className="btn btn-secondary btn-compact" disabled={Boolean(probando)} aria-busy={probando === 'cal'} onClick={async () => {
          setProbando('cal');
          try { const r = await invocar('reenviar-pase', { accion: 'sincronizar_calendario' }); toast(`Calendario sincronizado: ${r.enviadas} de ${r.visitas} visitas próximas.`); }
          catch (e) { toast(e.message); } finally { setProbando(''); }
        }}>{probando === 'cal' ? 'Sincronizando…' : 'Sincronizar visitas próximas'}</button>
      </div>
      {esSuperadmin(perfil) && (
        <div className="prueba-reportes">
          <h3>Reportes automáticos</h3>
          <p className="muted small">Se envían solos a los destinatarios: diario (lunes a viernes 07:00) y semanal (lunes 07:05). Puedes enviar uno de prueba ahora.</p>
          {['diario', 'semanal'].map((t) => (
            <button key={t} type="button" className="btn btn-secondary btn-compact" disabled={Boolean(probando)} onClick={async () => {
              setProbando(t);
              try { const r = await invocar('reporte-programado', { tipo: t }); toast(`Reporte ${t} de prueba enviado (${r.total} visitas, ${r.desde} a ${r.hasta}).`); }
              catch (e) { toast(e.message); } finally { setProbando(''); }
            }}>{probando === t ? 'Enviando…' : `Enviar reporte ${t} de prueba`}</button>))}
        </div>
      )}
    </section>
    <SalidasAlertas esAdmin={['superadmin', 'admin'].includes(perfil?.rol)} parte="alertas" />
    </>
  );
}
