import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { fmtFechaHora, fmtHora } from '../../lib/formato.js';

const TABLAS = { reportes_enviados: 'Reporte enviado', roles: 'Rol', empresas: 'Empresa', anfitriones: 'Anfitrión', anfitrion_empresas: 'Empresa de anfitrión', configuracion: 'Configuración', perfiles: 'Usuario', personas: 'Visitante', visitantes: 'Visitas', dias_festivos: 'Día festivo' };
const ACCIONES = { alta: 'Alta', edicion: 'Edición', baja: 'Baja', reenvio: 'Reenvío de pase', invitacion: 'Nueva invitación', depuracion: 'Depuración', cancelacion: 'Cancelación', respaldo: 'Respaldo', restauracion: 'Restauración', apertura: 'Apertura de reporte', exportacion: 'Exportación', mfa: 'Verificación en dos pasos', contrasena: 'Contraseña', transferencia: 'Transferencia de SUPERADMIN principal' };
const ORIGEN = { panel: 'Envío manual', automatico: 'Reporte automático', programado: 'Reporte automático', 'claude-code': 'Claude Code' };
const POR_PAGINA = 25;
const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(d);
const fmtDiaLargo = new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const etiqueta = (b) => {
  const f = b.despues ?? b.antes ?? {};
  if (b.accion === 'reenvio' || b.accion === 'invitacion') return `${f.folio ?? ''} · ${f.nombre ?? ''} → ${f.correo ?? ''}`;
  if (b.accion === 'cancelacion') return `${f.folio ?? ''} · ${f.nombre ?? ''} (${f.motivo ?? ''})`;
  if (b.accion === 'respaldo') return `${f.tipo ?? ''}, ${((f.tamano ?? 0) / 1048576).toFixed(1)} MB${f.cifrado ? ', con contraseña' : ''}`;
  if (b.accion === 'restauracion') return 'registros que faltaban';
  if (b.accion === 'depuracion') return `${f.visitas ?? 0} visitas (modo ${f.modo}${f.tipo_visitante && f.tipo_visitante !== 'todos' ? `, ${f.tipo_visitante}` : ''})`;
  return f.nombre ?? f.email ?? f.correo ?? (b.tabla === 'configuracion' ? 'General' : b.registro_id ?? '');
};
const cambios = (b) => {
  if (b.accion !== 'edicion' || !b.antes || !b.despues) return '';
  const ignorar = new Set(['updated_at', 'updated_by', 'created_at']);
  return Object.keys(b.despues).filter((k) => !ignorar.has(k) && JSON.stringify(b.antes[k]) !== JSON.stringify(b.despues[k])).join(', ');
};

const TIPOS_INC = { fuera_horario: 'Fuera de horario', dispositivo_nuevo: 'Dispositivo nuevo', intento_fallido: 'Intento fallido', intentos_fallidos: 'Intentos fallidos', red: 'Red o Internet', aplicacion: 'Aplicación' };
const SEVERIDAD = { critico: 'Sospechoso', aviso: 'Aviso', info: 'Informativo' };


const PESTANAS = [['cambios', 'Cambios en la configuración'], ['reportes', 'Reportes enviados'], ['incidencias', 'Incidencias']];
const hoyCdmx = () => ymd(new Date());
const RAPIDOS = {
  hoy: () => ({ desde: hoyCdmx(), hasta: hoyCdmx() }),
  ayer: () => { const d = ymd(new Date(Date.now() - 864e5)); return { desde: d, hasta: d }; },
  mes: () => ({ desde: `${hoyCdmx().slice(0, 7)}-01`, hasta: hoyCdmx() }),
  pasado: () => {
    const [a, m] = hoyCdmx().slice(0, 7).split('-').map(Number);
    const [pa, pm] = m === 1 ? [a - 1, 12] : [a, m - 1];
    const ultimo = new Date(Date.UTC(pa, pm, 0)).getUTCDate();
    const mm = String(pm).padStart(2, '0');
    return { desde: `${pa}-${mm}-01`, hasta: `${pa}-${mm}-${ultimo}` };
  },
};
const capital = (t) => t.replace(/^./, (c) => c.toUpperCase());

/** Filtros comunes: Hoy, Ayer, Este mes, Desde y Hasta, más un selector propio de cada pestaña. */
function Filtros({ f, setF, children }) {
  const activo = Object.entries(RAPIDOS).find(([, fn]) => { const r = fn(); return r.desde === f.desde && r.hasta === f.hasta; })?.[0];
  return (
    <div className="bit-filtros">
      <div className="bit-rapidos" role="group" aria-label="Periodo rápido">
        {[['hoy', 'Hoy'], ['ayer', 'Ayer'], ['mes', 'Este mes'], ['pasado', 'Mes pasado']].map(([k, t]) => (
          <button key={k} type="button" className="chip-btn" aria-pressed={activo === k} onClick={() => setF({ ...f, ...RAPIDOS[k]() })}>{t}</button>
        ))}
      </div>
      <div className="filtros-grid filtros-bitacora">
        <div className="field"><label>Desde<input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></label></div>
        <div className="field"><label>Hasta<input type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></label></div>
        {children}
      </div>
    </div>
  );
}

function Paginacion({ pagina, setPagina, total }) {
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  if (total <= POR_PAGINA) return total ? <p className="muted small bit-total">{total} {total === 1 ? 'registro' : 'registros'}</p> : null;
  return (
    <div className="paginacion">
      <span className="muted small">{pagina * POR_PAGINA + 1}–{Math.min(total, (pagina + 1) * POR_PAGINA)} de {total}</span>
      <span><button type="button" className="btn btn-secondary btn-compact" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <span className="small">Página {pagina + 1} de {paginas}</span>
        <button type="button" className="btn btn-secondary btn-compact" disabled={pagina + 1 >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button></span>
    </div>
  );
}

/** Consulta paginada en el servidor para una tabla con created_at, según el periodo y un filtro extra. */
function usePaginado(tabla, f, columnas, extra) {
  const [pagina, setPagina] = useState(0);
  const [filas, setFilas] = useState(null);
  const [total, setTotal] = useState(0);
  useEffect(() => { setPagina(0); }, [f.desde, f.hasta, f.extra]);
  useEffect(() => {
    let vivo = true; setFilas(null);
    let q = supabase.from(tabla).select(columnas, { count: 'exact' })
      .gte('created_at', `${f.desde}T00:00:00-06:00`).lte('created_at', `${f.hasta}T23:59:59.999-06:00`)
      .order('created_at', { ascending: false }).range(pagina * POR_PAGINA, pagina * POR_PAGINA + POR_PAGINA - 1);
    if (extra) q = extra(q);
    q.then(({ data, count }) => { if (vivo) { setFilas(data ?? []); setTotal(count ?? 0); } });
    return () => { vivo = false; };
  }, [tabla, columnas, f.desde, f.hasta, f.extra, pagina]); // eslint-disable-line react-hooks/exhaustive-deps
  return { filas, total, pagina, setPagina };
}

/** Agrupa filas por día (fecha de Ciudad de México). */
function porDia(filas) {
  const grupos = [];
  for (const b of filas ?? []) {
    const dia = ymd(new Date(b.created_at));
    if (!grupos.length || grupos.at(-1).dia !== dia) grupos.push({ dia, fecha: new Date(b.created_at), filas: [] });
    grupos.at(-1).filas.push(b);
  }
  return grupos;
}

function Cambios({ f, setF }) {
  const { filas, total, pagina, setPagina } = usePaginado('bitacora_cambios', f, '*', f.extra ? (q) => q.eq('tabla', f.extra) : null);
  return (
    <>
      <Filtros f={f} setF={setF}>
        <div className="field"><label>Apartado<select value={f.extra} onChange={(e) => setF({ ...f, extra: e.target.value })}>
          <option value="">Todos</option>{Object.entries(TABLAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label></div>
      </Filtros>
      {filas === null ? <p className="muted">Cargando…</p> : !filas.length ? <p className="vacio">Sin cambios en estas fechas.</p> : porDia(filas).map((g) => (
        <div key={g.dia} className="bitacora-dia">
          <h3>{capital(fmtDiaLargo.format(g.fecha))}</h3>
          <ul>{g.filas.map((b) => (
            <li key={b.id}><span className="bit-hora">{fmtHora.format(new Date(b.created_at))}</span>
              <span><strong>{ACCIONES[b.accion]}</strong>{['reenvio', 'invitacion', 'depuracion', 'cancelacion', 'respaldo', 'restauracion', 'apertura', 'exportacion', 'mfa', 'contrasena', 'transferencia'].includes(b.accion) ? '' : ` de ${TABLAS[b.tabla] ?? b.tabla}`}: {etiqueta(b)}
                <span className="muted small"> · {b.usuario_email ?? 'Sistema'}{cambios(b) ? ` · cambió: ${cambios(b)}` : ''}</span></span></li>
          ))}</ul>
        </div>
      ))}
      <Paginacion pagina={pagina} setPagina={setPagina} total={total} />
    </>
  );
}

function Reportes({ f, setF }) {
  const origenes = { automatico: ['programado', 'automatico'], panel: ['panel'] };
  const { filas, total, pagina, setPagina } = usePaginado('bitacora_reportes', f, 'id, created_at, origen, destinatarios, total_registros, reporte_id, filtros',
    f.extra ? (q) => q.in('origen', origenes[f.extra]) : null);
  return (
    <>
      <Filtros f={f} setF={setF}>
        <div className="field"><label>Origen<select value={f.extra} onChange={(e) => setF({ ...f, extra: e.target.value })}>
          <option value="">Todos</option><option value="automatico">Reporte automático</option><option value="panel">Envío manual</option></select></label></div>
      </Filtros>
      {filas === null ? <p className="muted">Cargando…</p> : !filas.length ? <p className="vacio">Sin reportes enviados en estas fechas.</p> : porDia(filas).map((g) => (
        <div key={g.dia} className="bitacora-dia">
          <h3>{capital(fmtDiaLargo.format(g.fecha))}</h3>
          <ul>{g.filas.map((b, i) => (
            <li key={b.id ?? i}><span className="bit-hora">{fmtHora.format(new Date(b.created_at))}</span>
              <span><strong>{ORIGEN[b.origen] ?? b.origen}</strong>{b.filtros?.alcance === 'todas' ? ' (todas las empresas)' : b.filtros?.alcance === 'principal' ? ' (solo empresa principal)' : ''}: {b.total_registros} visitas
                <span className="muted small"> · {(b.destinatarios ?? []).join(', ')}</span>{b.reporte_id && <> · <a href={`#reporte=${b.reporte_id}`}>Ver</a></>}</span></li>
          ))}</ul>
        </div>
      ))}
      <Paginacion pagina={pagina} setPagina={setPagina} total={total} />
    </>
  );
}

function Incidencias({ f, setF }) {
  const { filas, total, pagina, setPagina } = usePaginado('incidencias', f, '*', f.extra ? (q) => q.eq('tipo', f.extra) : null);
  return (
    <>
      <p className="muted small">Accesos fuera del horario de recepción o desde dispositivos nuevos, intentos fallidos de inicio de sesión, y errores de red o de la aplicación con su posible causa. Se conservan 90 días.</p>
      <Filtros f={f} setF={setF}>
        <div className="field"><label>Tipo<select value={f.extra} onChange={(e) => setF({ ...f, extra: e.target.value })}>
          <option value="">Todos</option>{Object.entries(TIPOS_INC).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label></div>
      </Filtros>
      {filas === null ? <p className="muted">Cargando…</p> : !filas.length ? <p className="vacio">Sin incidencias en estas fechas.</p> : (
        <ul className="lista-incidencias">{filas.map((x) => (
          <li key={x.id} className={`inc-${x.severidad}`}>
            <span className="inc-tipo">{SEVERIDAD[x.severidad]}<br /><span className="small">{TIPOS_INC[x.tipo] ?? x.tipo}</span></span>
            <span className="inc-cuando small">{fmtFechaHora.format(new Date(x.created_at))}{x.correo ? <><br />{x.correo}</> : null}</span>
            <span><strong>{x.titulo}</strong>{x.causa && <><br /><span className="muted small">Posible causa: {x.causa}</span></>}
              {x.contexto?.dispositivo && <><br /><span className="muted small">{x.contexto.dispositivo}{x.contexto.ip ? ` · IP ${x.contexto.ip}` : ''}{x.contexto.seccion ? ` · ${x.contexto.seccion}` : ''}</span></>}
              {x.detalle && <><br /><span className="muted small mono">{x.detalle}</span></>}</span>
          </li>
        ))}</ul>
      )}
      <Paginacion pagina={pagina} setPagina={setPagina} total={total} />
    </>
  );
}

export default function Bitacora() {
  const [pestana, setPestana] = useState('cambios');
  // Cada pestaña guarda sus propios filtros (por omisión, el mes actual)
  const [filtros, setFiltros] = useState(() => Object.fromEntries(PESTANAS.map(([k]) => [k, { ...RAPIDOS.mes(), extra: '' }])));
  const f = filtros[pestana];
  const setF = (v) => setFiltros({ ...filtros, [pestana]: v });
  return (
    <section className="card bitacora-pestanas" aria-labelledby="bit-titulo">
      <h2 id="bit-titulo">Bitácora</h2>
      <div className="bit-pestanas" role="tablist" aria-label="Tipo de registro">
        {PESTANAS.map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={pestana === k} className="bit-pestana" data-icono={{ cambios: 'settings-2', reportes: 'send', incidencias: 'triangle-alert' }[k]} onClick={() => setPestana(k)}>{t}</button>
        ))}
      </div>
      <div role="tabpanel">
        {pestana === 'cambios' && <Cambios f={f} setF={setF} />}
        {pestana === 'reportes' && <Reportes f={f} setF={setF} />}
        {pestana === 'incidencias' && <Incidencias f={f} setF={setF} />}
      </div>
    </section>
  );
}
