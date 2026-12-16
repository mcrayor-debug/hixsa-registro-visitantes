import { useCallback, useEffect, useState } from 'react';
import { consultaVisitas } from '../lib/supabase.js';
import { estadoVisita, fmtHora, hoyCDMX, parsearQR } from '../lib/formato.js';
import Escaner from './Escaner.jsx';
import FichaVisita from './FichaVisita.jsx';
import CalendarioRecepcion from './CalendarioRecepcion.jsx';
import { Estado, Mensaje } from './ui.jsx';
import { enSitioAhora } from '../../../supabase/functions/_shared/estadisticas.js';
import { plazoSalidas, salidaVencida } from '../lib/salidas.js';
import { supabase } from '../lib/supabase.js';
import { enlaceWhatsApp, mensajeSalidas, normalizarNumero } from '../../../supabase/functions/_shared/whatsapp.js';
import { useToast } from './ui.jsx';

// v4.3.9: el botón de WhatsApp es un recordatorio A recepción; recepción no se lo manda a sí misma
const RECUERDAN_A_RECEPCION = ['superadmin', 'admin', 'supervisor'];

export default function Recepcion({ paseInicial, rol }) {
  const [sel, setSel] = useState(paseInicial);
  const [escaneando, setEscaneando] = useState(false);
  const [folio, setFolio] = useState('');
  const [error, setError] = useState('');
  const [hoy, setHoy] = useState([]);
  const [pendientesSalida, setPendientesSalida] = useState([]);
  const [wa, setWa] = useState(null); // { numero, boton, plazo }
  const toast = useToast();
  useEffect(() => {
    Promise.all([supabase.from('configuracion').select('whatsapp_recepcion, whatsapp_boton').eq('id', 1).maybeSingle(), plazoSalidas()])
      .then(([{ data }, plazo]) => setWa({ numero: normalizarNumero(data?.whatsapp_recepcion), boton: data?.whatsapp_boton !== false, plazo }));
  }, []);

  const cargarHoy = useCallback(async () => {
    const { data } = await consultaVisitas({ desde: hoyCDMX(), hasta: hoyCDMX() },
      'folio, nombre_completo, empresa, persona_visita, entrada, salida, llegada_at, salida_real_at, estado_aprobacion, entrada_fuera_horario, cancelada_at, personas(estado_bloqueo)')
      .order('entrada', { ascending: true }).limit(300);
    setHoy(data ?? []);
    // Salidas pendientes de días anteriores que aún están en plazo (v4.3.6)
    const plazo = await plazoSalidas();
    const { data: prev } = await consultaVisitas({ desde: hoyCDMX(-20) },
      'folio, nombre_completo, empresa, persona_visita, entrada, salida, llegada_at, salida_real_at, estado_aprobacion, entrada_fuera_horario, cancelada_at, origen')
      .not('llegada_at', 'is', null).is('salida_real_at', null).is('cancelada_at', null)
      .lt('salida', `${hoyCDMX()}T00:00:00-06:00`).order('salida', { ascending: false }).limit(100);
    setPendientesSalida((prev ?? []).filter((v) => (!v.origen || v.origen === 'formulario') && !salidaVencida(v, plazo.dias, plazo.festivos)));
  }, []);
  useEffect(() => { cargarHoy(); }, [cargarHoy]);

  const alLeer = useCallback((texto) => {
    setEscaneando(false);
    const r = parsearQR(texto);
    if (!r?.folio) return setError('Ese código no es un pase de HIXSA.');
    setError('');
    setSel(r);
  }, []);

  function buscar(e) {
    e.preventDefault();
    const r = parsearQR(folio);
    if (!r) return setError('Escribe un folio como HX-261103-7F3A9.');
    setError('');
    setSel(r);
    setFolio('');
  }

  const enSitio = hoy.filter((v) => enSitioAhora(v)).length;
  const pendientes = hoy.filter((v) => !v.llegada_at && Date.now() <= new Date(v.salida).getTime()).length;

  return (
    <div className="recepcion">
      <div className="recepcion-izq">
        <section className="card" aria-labelledby="esc-titulo">
          <h2 id="esc-titulo">Escanear pase</h2>
          {escaneando
            ? <><Escaner onLeer={alLeer} /><button type="button" className="link-btn" onClick={() => setEscaneando(false)}>Cancelar</button></>
            : <button type="button" className="btn" onClick={() => { setError(''); setEscaneando(true); }}>Abrir cámara</button>}
          <form className="folio-form" onSubmit={buscar} noValidate>
            <label htmlFor="folio-manual">O escribe el folio</label>
            <div className="folio-row">
              <input id="folio-manual" type="text" value={folio} placeholder="HX-261103-7F3A9"
                autoCapitalize="characters" onChange={(e) => setFolio(e.target.value)} />
              <button className="btn btn-secondary btn-compact" type="submit">Buscar</button>
            </div>
          </form>
          <Mensaje>{error}</Mensaje>
        </section>

        {sel && <FichaVisita key={`${sel.folio}-${sel.h}`} folio={sel.folio} h={sel.h} onCambio={cargarHoy} />}
      </div>

      <div className="recepcion-der">
      <CalendarioRecepcion onElegir={(f) => setSel({ folio: f, h: null })} />
      {pendientesSalida.length > 0 && (
        <section className="card recepcion-pendientes" aria-labelledby="pend-titulo">
          <div className="hoy-head">
            <h2 id="pend-titulo">Salidas pendientes</h2>
            <p className="muted small">{pendientesSalida.length} de días anteriores; regístralas con su hora real</p>
          </div>
          {wa && (() => {
            const texto = mensajeSalidas(pendientesSalida, { plazo: wa.plazo.dias, festivos: wa.plazo.festivos });
            return (
              <div className="pendientes-acciones">
                {wa.boton && wa.numero && RECUERDAN_A_RECEPCION.includes(rol) && (
                  <a className="btn btn-compact btn-wa" href={enlaceWhatsApp(wa.numero, texto)} target="_blank" rel="noopener noreferrer">
                    <img src="/img/whatsapp.png" alt="" className="ico-wa" aria-hidden="true" />Recordar a recepción por WhatsApp</a>
                )}
                <button type="button" className="btn btn-secondary btn-compact" data-icono="copy"
                  onClick={async () => { try { await navigator.clipboard.writeText(texto); toast('Lista copiada.'); } catch { toast('No se pudo copiar.'); } }}>Copiar lista</button>
              </div>
            );
          })()}
          <ul className="hoy-lista">
            {pendientesSalida.map((v) => (
              <li key={v.folio}>
                <button type="button" className="hoy-item" aria-current={sel?.folio === v.folio} onClick={() => setSel({ folio: v.folio, h: null })}>
                  <span className="hoy-hora">{new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', weekday: 'short', day: 'numeric' }).format(new Date(v.llegada_at))} · {fmtHora.format(new Date(v.llegada_at))}</span>
                  <span className="hoy-datos"><strong>{v.nombre_completo}</strong><span className="muted small">{v.empresa}, visita a {v.persona_visita}</span></span>
                  <Estado {...estadoVisita(v)} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card recepcion-hoy" aria-labelledby="hoy-titulo">
        <div className="hoy-head">
          <h2 id="hoy-titulo">Visitas de hoy</h2>
          <p className="muted small">{enSitio} en sitio, {pendientes} por llegar</p>
        </div>
        {!hoy.length && <p className="vacio">No hay visitas registradas para hoy.</p>}
        <ul className="hoy-lista">
          {hoy.map((v) => (
            <li key={v.folio}>
              <button type="button" className="hoy-item" aria-current={sel?.folio === v.folio} onClick={() => setSel({ folio: v.folio, h: null })}>
                <span className="hoy-hora">{fmtHora.format(new Date(v.entrada))} – {fmtHora.format(new Date(v.salida))}</span>
                <span className="hoy-datos"><strong>{v.nombre_completo}{v.personas?.estado_bloqueo && v.personas.estado_bloqueo !== 'ninguno' && <span className="alerta-punto" title="Visitante con alerta" aria-label="Visitante con alerta"> ⚠</span>}</strong><span className="muted small">{v.empresa}, visita a {v.persona_visita}</span></span>
                <Estado {...estadoVisita(v)} />
              </button>
            </li>
          ))}
        </ul>
      </section>
      </div>
    </div>
  );
}
