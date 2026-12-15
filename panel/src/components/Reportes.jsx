import { useEffect, useMemo, useState } from 'react';
import SelectorMes from './SelectorMes.jsx';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { supabase, consultaVisitas, invocar } from '../lib/supabase.js';
import { descargarCsv, fmtFechaHora } from '../lib/formato.js';
import { puedeExportar } from '../lib/permisos.js';
import * as E from '../../../supabase/functions/_shared/estadisticas.js';
import EnviarReporte from './EnviarReporte.jsx';
import Dona from './Dona.jsx';
import { estadoVisita } from '../lib/formato.js';
import { usePaginacion } from '../lib/paginacion.jsx';
import { verificarExportacion } from '../lib/seguridad.js';
import { useToast } from './ui.jsx';

const AZUL = '#0047BA', CIAN = '#00A9E0', NARANJA = '#F38A00';

// Mes 'YYYY-MM' relativo a hoy (CDMX): 0 = este mes, -1 = mes anterior
function mesRelativo(n) {
  const [y, m] = E.hoyCDMX().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 15)).toISOString().slice(0, 7);
}

export default function Reportes({ config, perfil, empresas = [] }) {
  const [tipo, setTipo] = useState('semanal');
  const [semana, setSemana] = useState(() => E.semanaDe(E.hoyCDMX()).desde);
  const [fechaMes, setFechaMes] = useState(() => E.hoyCDMX());
  const [modoMes, setModoMes] = useState('este'); // 'este' | 'anterior' | 'elegido' (v4.3.8)
  const [detalle, setDetalle] = useState(false);
  const [empresa, setEmpresa] = useState('');
  const [visitas, setVisitas] = useState(null);
  const [historial, setHistorial] = useState(new Set());
  const [correo, setCorreo] = useState(false);
  const [envio, setEnvio] = useState(() => ({ tipo: 'diario', fecha: E.diaHabilAnterior(E.hoyCDMX()), enviando: false, detalle: false, principal: true, todas: false }));
  const [festivos, setFestivos] = useState(new Set());
  useEffect(() => {
    supabase.from('dias_festivos').select('fecha').eq('tipo', 'inhabil').then(({ data }) => {
      const f = new Set((data ?? []).map((x) => x.fecha));
      setFestivos(f); setEnvio((x) => ({ ...x, fecha: E.diaHabilAnterior(E.hoyCDMX(), f) }));
    });
  }, []);
  const exporta = puedeExportar(perfil);
  const toast = useToast();
  // Semanal: lunes a viernes (igual que el reporte por correo)
  const rango = tipo === 'semanal' ? E.semanaLaboralDe(semana) : E.mesDe(fechaMes.slice(0, 7));
  const auditoria = Boolean(config?.modo_auditoria);
  const tolerancia = config?.tolerancia_min ?? 15;

  useEffect(() => {
    let vivo = true;
    setVisitas(null);
    (async () => {
      const { data } = await consultaVisitas({ ...rango, empresa_visita_id: empresa || undefined }).order('entrada').limit(10000);
      const vs = data ?? [];
      const ids = [...new Set(vs.map((v) => v.persona_id).filter(Boolean))];
      const h = new Set();
      for (let i = 0; i < ids.length; i += 200) {
        const { data: prev } = await supabase.from('visitantes').select('persona_id').in('persona_id', ids.slice(i, i + 200)).lt('entrada', `${rango.desde}T00:00:00-06:00`).limit(5000);
        (prev ?? []).forEach((x) => h.add(x.persona_id));
      }
      if (vivo) { setHistorial(h); setVisitas(vs); }
    })();
    return () => { vivo = false; };
  }, [tipo, semana, fechaMes, empresa]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = useMemo(() => {
    if (!visitas) return null;
    const r = E.resumen(visitas, { tolerancia });
    return {
      r, nr: E.nuevosVsRecurrentes(visitas, historial), porDia: E.porDiaLaboral(visitas), pico: E.horasPico(visitas),
      expiradas: visitas.filter((v) => E.sinUso(v)), top: E.topVisitantes(visitas, 10),
      ocupacion: E.ocupacionPorFranja(visitas, E.diasHabiles(rango.desde, rango.hasta, festivos)), anfitriones: E.porAnfitrion(visitas),
    };
  }, [visitas, historial, tolerancia]); // eslint-disable-line react-hooks/exhaustive-deps

  const titulo = `Reporte ${tipo} de visitas`;
  const nombre = `reporte_${tipo}${detalle ? '_detalle' : ''}_${rango.desde}_${rango.hasta}`;
  async function pdf() {
    const { crearPdf } = await import('../lib/pdf.js');
    const { r, nr } = d;
    const secciones = tipo === 'semanal' ? [
      { titulo: 'Visitas por día (lunes a viernes)', barras: d.porDia.map((x) => ({ etiqueta: x.dia, valor: x.visitas })) },
      { titulo: 'Horas pico de acceso', barras: d.pico.filter((x) => x.llegadas).map((x) => ({ etiqueta: x.hora, valor: x.llegadas, color: [0, 169, 224] })) },
      { titulo: 'Visitantes nuevos contra recurrentes', barras: [{ etiqueta: 'Nuevos', valor: nr.nuevos }, { etiqueta: 'Recurrentes', valor: nr.recurrentes, color: [0, 169, 224] }] },
      { titulo: `Invitaciones vencidas sin uso (${d.expiradas.length})`, columnas: ['Folio', 'Visitante', 'Empresa', 'Entrada'],
        filas: d.expiradas.map((v) => [v.folio, v.nombre_completo, v.empresa, fmtFechaHora.format(new Date(v.entrada))]) },
    ] : [
      { titulo: 'Resumen consolidado del mes', columnas: ['Indicador', 'Valor'], filas: [['Visitas', r.total], ['Visitantes únicos', r.unicos], ['Empresas de origen', r.empresas],
        ['Llegaron', r.llegaron], ['Puntualidad', r.puntualidad === null ? '—' : `${r.puntualidad} %`], ['Duración real promedio', r.duracionPromedio === null ? '—' : `${r.duracionPromedio} h`],
        ['Entradas autorizadas fuera de horario', r.autorizadas], ['Vencidas sin uso', r.sinUso], ['Rechazadas', r.rechazadas], ['Nuevos / recurrentes', `${nr.nuevos} / ${nr.recurrentes}`]] },
      { titulo: 'Top 10 visitantes frecuentes', columnas: ['#', 'Visitante', 'Empresa', 'Visitas'], filas: d.top.map((x, i) => [i + 1, x.nombre, x.empresa, x.visitas]) },
      { titulo: 'Ocupación por franja horaria (visitantes presentes en promedio por día hábil)', barras: d.ocupacion.map((x) => ({ etiqueta: x.franja, valor: x.promedio })) },
      { titulo: 'Visitas por anfitrión y área', columnas: ['Anfitrión', 'Área', 'Visitas'], filas: d.anfitriones.map((x) => [x.anfitrion, x.area, x.visitas]) },
    ];
    if (detalle) {
      secciones.push({ titulo: `Detalle de visitantes (${visitas.length})`,
        columnas: ['Folio', 'Visitante', 'Empresa de origen', ...(auditoria ? [] : ['Empresa a visitar']), 'Visita a', 'Entrada', 'Llegada', 'Salida', 'Estado'],
        filas: visitas.map((v) => [v.folio, v.nombre_completo, v.empresa, ...(auditoria ? [] : [v.empresas?.nombre ?? '']), v.persona_visita,
          fmtFechaHora.format(new Date(v.entrada)), v.llegada_at ? fmtFechaHora.format(new Date(v.llegada_at)) : '—',
          v.salida_real_at ? fmtFechaHora.format(new Date(v.salida_real_at)) : '—', estadoVisita(v).texto]) });
    }
    const doc = await crearPdf({
      titulo, subtitulo: `${rango.desde} a ${rango.hasta}${empresa ? ` · ${empresas.find((e) => e.id === empresa)?.nombre}` : ''}. Generado por ${perfil.nombre}.`,
      kpis: [['visitas en el periodo', r.total], ['visitantes distintos', r.unicos], ['acceso en horario', r.puntualidad === null ? '—' : `${r.puntualidad} %`], ['vencidas sin uso', r.sinUso]],
      secciones, pie: titulo,
    });
    return { doc, nombre: `${nombre}.pdf`, base64: doc.base64() };
  }

  return (
    <div className="reportes">
      {exporta && (
        <div className="card envio-manual">
          <div><strong>Enviar reporte a los destinatarios ahora</strong>
            <p className="muted small">Diario: el día hábil elegido (el lunes se envía el del viernes). Semanal: lunes a viernes de la semana elegida.</p></div>
          <div className="envio-manual-campos">
            <select aria-label="Tipo de reporte" value={envio.tipo} onChange={(e) => setEnvio({ ...envio, tipo: e.target.value })}>
              <option value="diario">Diario</option><option value="semanal">Semanal</option></select>
            <input type="date" aria-label={envio.tipo === 'diario' ? 'Día del reporte' : 'Semana que contiene'} value={envio.fecha} max={E.hoyCDMX()} onChange={(e) => setEnvio({ ...envio, fecha: e.target.value })} />
            {auditoria && <>
              <label className="check envio-detalle"><input type="checkbox" checked={envio.principal} onChange={(e) => setEnvio({ ...envio, principal: e.target.checked })} /><span>Solo {empresas.find((x) => x.es_principal)?.nombre ?? 'HIXSA'}</span></label>
              <label className="check envio-detalle"><input type="checkbox" checked={envio.todas} onChange={(e) => setEnvio({ ...envio, todas: e.target.checked })} /><span>Todas las empresas (destinatarios internos)</span></label>
            </>}
            <label className="check envio-detalle"><input type="checkbox" checked={envio.detalle} onChange={(e) => setEnvio({ ...envio, detalle: e.target.checked })} /><span>Con detalle de visitantes</span></label>
            <button type="button" className="btn btn-compact" disabled={envio.enviando} aria-busy={envio.enviando} onClick={async () => {
              if (auditoria && !envio.principal && !envio.todas) { toast('Elige al menos un reporte.'); return; }
              setEnvio({ ...envio, enviando: true });
              try {
                const r = await invocar('reporte-programado', { tipo: envio.tipo, fecha: envio.fecha, detalle: envio.detalle,
                  alcances: auditoria ? [envio.principal && 'principal', envio.todas && 'todas'].filter(Boolean) : undefined });
                toast(`${r.envios?.length > 1 ? `${r.envios.length} reportes enviados` : `Reporte ${r.tipo} enviado`} (${r.desde}${r.hasta !== r.desde ? ` a ${r.hasta}` : ''}).`);
              }
              catch (e) { toast(e.message); } finally { setEnvio((x) => ({ ...x, enviando: false })); }
            }}>{envio.enviando ? 'Enviando…' : 'Enviar ahora'}</button>
          </div>
        </div>
      )}

      <div className="card filtros reportes-filtros">
        <div className="filtros-rapidos" role="tablist" aria-label="Tipo de reporte">
          <button type="button" className="chip-btn chip-grupo" aria-pressed={tipo === 'semanal'} onClick={() => setTipo('semanal')}>Semanal</button>
          <button type="button" className="chip-btn chip-grupo" aria-pressed={tipo === 'mensual'} onClick={() => setTipo('mensual')}>Mensual</button>
          {tipo === 'mensual' && <>
            <span className="filtros-separador" aria-hidden="true" />
            <button type="button" className="chip-btn" data-icono="" aria-pressed={modoMes === 'este'} onClick={() => { setModoMes('este'); setFechaMes(`${mesRelativo(0)}-01`); }}>Este mes</button>
            <button type="button" className="chip-btn" data-icono="" aria-pressed={modoMes === 'anterior'} onClick={() => { setModoMes('anterior'); setFechaMes(`${mesRelativo(-1)}-01`); }}>Mes anterior</button>
            <SelectorMes id="rp-mes" etiqueta="Mes del reporte" value={modoMes === 'elegido' ? fechaMes.slice(0, 7) : ''} onChange={(ym) => { setModoMes('elegido'); setFechaMes(`${ym}-01`); }} />
          </>}
        </div>
        <div className="filtros-grid">
          {tipo === 'semanal'
            ? <div className="field"><label htmlFor="rp-semana">Semana (lunes a viernes) que contiene</label><input id="rp-semana" type="date" value={semana} onChange={(e) => e.target.value && setSemana(e.target.value)} /></div>
            : null}
          {config?.modo_auditoria ? <p className="empresa-fija field">Empresa a visitar: <strong>{empresas[0]?.nombre ?? 'HIXSA'}</strong></p> : (
          <div className="field"><label htmlFor="rp-emp">Empresa a visitar</label>
            <select id="rp-emp" value={empresa} onChange={(e) => setEmpresa(e.target.value)}>
              {!config?.modo_auditoria && <option value="">Todas</option>}
              {empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select></div>
          )}
          <label className="check incluir-detalle"><input type="checkbox" checked={detalle} onChange={(e) => setDetalle(e.target.checked)} /><span>Incluir detalle de visitantes</span></label>
          <p className="muted small reportes-periodo">Periodo: <strong>{rango.desde}</strong> a <strong>{rango.hasta}</strong></p>
        </div>
      </div>

      {!d ? <p className="muted">Calculando…</p> : (
        <>
          <div className="kpis kpis-4">
            <div className="card kpi kpi-color" style={{ '--kpi': CIAN }}><span className="kpi-valor">{d.r.total}</span><span className="kpi-texto">Total</span><span className="hint">visitas en el periodo</span></div>
            <div className="card kpi kpi-color" style={{ '--kpi': AZUL }}><span className="kpi-valor">{d.r.unicos}</span><span className="kpi-texto">Únicos</span><span className="hint">visitantes distintos</span></div>
            <div className="card kpi kpi-color" style={{ '--kpi': '#5BB3D6' }}><span className="kpi-valor">{d.r.puntualidad === null ? '—' : `${d.r.puntualidad} %`}</span><span className="kpi-texto">Puntual</span><span className="hint">acceso en horario (tolerancia {tolerancia} min)</span></div>
            <div className="card kpi kpi-color kpi-export" style={{ '--kpi': NARANJA }}>
              <span className="kpi-texto">Exportar</span>
              {exporta ? <div className="acciones">
                <button type="button" className="btn btn-secondary btn-compact" disabled={!visitas.length} onClick={async () => { if (await verificarExportacion({ formato: 'CSV', descripcion: `Reporte ${tipo} ${rango.desde} a ${rango.hasta}`, registros: visitas.length })) descargarCsv(visitas, `${nombre}.csv`); }}>CSV</button>
                <button type="button" className="btn btn-secondary btn-compact" disabled={!visitas.length} onClick={async () => { if (!(await verificarExportacion({ formato: 'PDF', descripcion: `Reporte ${tipo} ${rango.desde} a ${rango.hasta}`, registros: visitas.length }))) return; try { const p = await pdf(); p.doc.descargar(p.nombre); } catch { toast('No se pudo generar el PDF.'); } }}>PDF</button>
                <button type="button" className="btn btn-compact" disabled={!visitas.length} onClick={() => setCorreo(true)}>Correo</button>
              </div> : <span className="hint">Tu rol no exporta.</span>}
            </div>
          </div>

          {tipo === 'semanal' ? (
            <div className="graficas">
              <Grafica titulo="Visitas por día (lunes a viernes)"><BarChart data={d.porDia}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E9EF" />
                <XAxis dataKey="dia" tick={{ fontSize: 12 }} /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} /><Tooltip /><Bar isAnimationActive={false} dataKey="visitas" name="Visitas" fill={AZUL} radius={[4, 4, 0, 0]} /></BarChart></Grafica>
              <Dona titulo={`Cancelaciones por motivo (${d.r.canceladas})`} datos={E.contar(visitas.filter((v) => v.cancelada_at), (v) => v.cancelacion_motivo).map(([nombre, valor]) => ({ nombre, valor }))} />
              <Grafica titulo="Horas pico de acceso"><BarChart data={d.pico}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E9EF" />
                <XAxis dataKey="hora" tick={{ fontSize: 11 }} interval={1} /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} /><Tooltip /><Bar isAnimationActive={false} dataKey="llegadas" name="Llegadas" fill={CIAN} radius={[4, 4, 0, 0]} /></BarChart></Grafica>
              <section className="card grafica"><h2>Visitantes nuevos contra recurrentes</h2>
                <div className="duo"><div><span className="kpi-valor">{d.nr.nuevos}</span><span className="kpi-texto">nuevos</span></div>
                  <div><span className="kpi-valor" style={{ color: CIAN }}>{d.nr.recurrentes}</span><span className="kpi-texto">recurrentes</span></div></div>
                <div className="barra-duo" aria-hidden="true"><span style={{ flex: d.nr.nuevos || 0.001, background: AZUL }} /><span style={{ flex: d.nr.recurrentes || 0.001, background: CIAN }} /></div>
                <p className="hint">Recurrente: ya había visitado antes de este periodo.</p></section>
              <section className="card grafica"><h2>Invitaciones vencidas sin uso ({d.expiradas.length})</h2>
                <ul className="hoy-lista">{d.expiradas.slice(0, 8).map((v) => <li key={v.folio} className="hoy-item"><span className="hoy-hora">{fmtFechaHora.format(new Date(v.entrada)).split(',')[0]}</span>
                  <span className="hoy-datos"><strong>{v.nombre_completo}</strong><span className="muted small">{v.empresa}</span></span><span className="mono small">{v.folio}</span></li>)}</ul>
                {!d.expiradas.length && <p className="vacio">Ninguna.</p>}</section>
            </div>
          ) : (
            <div className="graficas">
              <Dona titulo={`Cancelaciones por motivo (${d.r.canceladas})`} datos={E.contar(visitas.filter((v) => v.cancelada_at), (v) => v.cancelacion_motivo).map(([nombre, valor]) => ({ nombre, valor }))} />
              <section className="card grafica"><h2>Resumen consolidado del mes</h2>
                <dl className="resumen-mes">
                  {[['Visitas', d.r.total], ['Visitantes únicos', d.r.unicos], ['Empresas de origen', d.r.empresas], ['Llegaron', d.r.llegaron],
                    ['Puntualidad', d.r.puntualidad === null ? '—' : `${d.r.puntualidad} %`], ['Duración real promedio', d.r.duracionPromedio === null ? '—' : `${d.r.duracionPromedio} h`],
                    ['Autorizadas fuera de horario', d.r.autorizadas], ['Vencidas sin uso', d.r.sinUso], ['Canceladas', d.r.canceladas], ['Nuevos / recurrentes', `${d.nr.nuevos} / ${d.nr.recurrentes}`]]
                    .map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl></section>
              <section className="card grafica"><h2>Top 10 visitantes frecuentes</h2>
                <ol className="ranking">{d.top.map((x) => <li key={`${x.nombre}${x.empresa}`}><span>{x.nombre}<span className="muted small"> · {x.empresa}</span></span>
                  <span className="ranking-barra"><span style={{ width: `${(x.visitas / d.top[0].visitas) * 100}%` }} /></span><strong>{x.visitas}</strong></li>)}</ol>
                {!d.top.length && <p className="vacio">Sin datos.</p>}</section>
              <Grafica titulo="Ocupación por franja horaria"><BarChart data={d.ocupacion}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E9EF" />
                <XAxis dataKey="franja" tick={{ fontSize: 11 }} interval={1} /><YAxis tick={{ fontSize: 12 }} /><Tooltip formatter={(v) => [`${v} visitantes en promedio`, 'Ocupación']} />
                <Bar isAnimationActive={false} dataKey="promedio" name="Visitantes presentes" fill={AZUL} radius={[4, 4, 0, 0]} /></BarChart></Grafica>
              <section className="card grafica"><h2>Visitas por anfitrión y área</h2>
                <div className="table-wrap"><table className="tabla"><thead><tr><th>Anfitrión</th><th>Área</th><th>Visitas</th></tr></thead>
                  <tbody>{d.anfitriones.slice(0, 15).map((x) => <tr key={`${x.anfitrion}${x.area}`}><td>{x.anfitrion}</td><td>{x.area || '—'}</td><td><strong>{x.visitas}</strong></td></tr>)}</tbody></table></div></section>
            </div>
          )}
          {detalle && <DetalleVisitantes visitas={visitas} auditoria={auditoria} />}
          <EnviarReporte abierto={correo} onCerrar={() => setCorreo(false)} filtros={{ ...rango, empresa_visita_id: empresa || undefined }} n={visitas.length}
            titulo={titulo} destinatarios={config?.destinatarios_reporte ?? []} crearPdf={pdf} />
        </>
      )}
    </div>
  );
}

function Grafica({ titulo, children }) {
  return <section className="card grafica"><h2>{titulo}</h2><div className="grafica-cuerpo"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div></section>;
}

/** Detalle de visitantes del periodo (mismas columnas que Consultas), paginado. */
function DetalleVisitantes({ visitas, auditoria }) {
  const pag = usePaginacion([...visitas].sort((a, b) => b.entrada.localeCompare(a.entrada)), 25);
  return (
    <section className="card" aria-labelledby="detalle-titulo">
      <h2 id="detalle-titulo">Detalle de visitantes ({visitas.length})</h2>
      <div className="table-wrap">
        <table className="tabla">
          <thead><tr><th>Folio</th><th>Visitante</th>{!auditoria && <th>Empresa a visitar</th>}<th>Visita a</th><th>Entrada</th><th>Llegada</th><th>Salida</th><th>Estado</th></tr></thead>
          <tbody>{pag.visibles.map((v) => (
            <tr key={v.folio}>
              <td className="mono">{v.folio}</td>
              <td><strong>{v.nombre_completo}</strong><br /><span className="muted small">{v.empresa}</span></td>
              {!auditoria && <td>{v.empresas?.nombre ?? '—'}</td>}
              <td>{v.persona_visita}</td>
              <td className="nowrap">{fmtFechaHora.format(new Date(v.entrada))}</td>
              <td className="nowrap">{v.llegada_at ? fmtFechaHora.format(new Date(v.llegada_at)) : '—'}</td>
              <td className="nowrap">{v.salida_real_at ? fmtFechaHora.format(new Date(v.salida_real_at)) : '—'}</td>
              <td>{estadoVisita(v).texto}</td>
            </tr>
          ))}</tbody>
        </table>
        {!visitas.length && <p className="vacio">Sin visitas en el periodo.</p>}
      </div>
      {pag.controles}
    </section>
  );
}
