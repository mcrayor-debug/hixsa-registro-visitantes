import { useEffect, useState } from 'react';
import { supabase, invocar } from '../../lib/supabase.js';
import { mensajeError } from '../../lib/archivos.js';
import { limpiarPlazo } from '../../lib/salidas.js';
import { normalizarNumero } from '../../../../supabase/functions/_shared/whatsapp.js';
import { Mensaje, useToast } from '../ui.jsx';

const CAMPOS = 'correo_recepcion, salida_plazo_dias, alertas_salidas_habilitadas, alerta_salidas_activa, alerta_salidas_hora, recordatorio_salidas_activo, recordatorio_salidas_hora, alerta_salidas_supervisores, alerta_salidas_anfitriones, whatsapp_recepcion, whatsapp_boton, alerta_salidas_whatsapp';

/**
 * Salidas y alertas (v4.3.6; dividido en v4.3.8):
 *  - parte="plazo": Calendario laboral → días hábiles para registrar una salida atrasada.
 *  - parte="alertas": Correos y avisos → alertas de salidas sin registrar, con el interruptor general.
 */
export default function SalidasAlertas({ esAdmin, parte = 'alertas' }) {
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const toast = useToast();
  const [llave, setLlave] = useState(null); // ¿existe CALLMEBOT_APIKEY en Supabase?
  useEffect(() => { if (esAdmin && parte === 'alertas') invocar('alerta-salidas', { estado: true }).then((r) => setLlave(Boolean(r.callmebot_configurada))).catch(() => setLlave(null)); }, [esAdmin, parte]);
  useEffect(() => {
    supabase.from('configuracion').select(CAMPOS).eq('id', 1).maybeSingle().then(({ data }) => data && setC({
      ...data, alerta_salidas_hora: data.alerta_salidas_hora.slice(0, 5), recordatorio_salidas_hora: data.recordatorio_salidas_hora.slice(0, 5),
    }));
  }, []);
  if (!c) return null;
  const cambiar = (k) => (e) => setC({ ...c, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function guardar(e) {
    e.preventDefault();
    if (parte === 'plazo') {
      const dias = Number(c.salida_plazo_dias);
      if (!Number.isInteger(dias) || dias < 1 || dias > 10) return setError('El plazo debe ser de 1 a 10 días hábiles.');
      setOcupado(true);
      const { error: err } = await supabase.from('configuracion').update({ salida_plazo_dias: dias }).eq('id', 1);
      setOcupado(false);
      if (err) return setError(mensajeError(err));
      setError(''); limpiarPlazo(); return toast('Plazo de salidas guardado.');
    }
    if (!c.alerta_salidas_hora || !c.recordatorio_salidas_hora) return setError('Escribe las dos horas.');
    const numero = c.whatsapp_recepcion ? normalizarNumero(c.whatsapp_recepcion) : '';
    if (c.whatsapp_recepcion && !numero) return setError('Revisa el número de WhatsApp: 10 dígitos o con lada de país.');
    if (c.alerta_salidas_whatsapp && !numero) return setError('Para los avisos automáticos por WhatsApp, escribe el número de recepción.');
    setOcupado(true);
    const { error: err } = await supabase.from('configuracion').update({
      alertas_salidas_habilitadas: c.alertas_salidas_habilitadas, alerta_salidas_activa: c.alerta_salidas_activa, alerta_salidas_hora: c.alerta_salidas_hora,
      recordatorio_salidas_activo: c.recordatorio_salidas_activo, recordatorio_salidas_hora: c.recordatorio_salidas_hora,
      alerta_salidas_supervisores: c.alerta_salidas_supervisores, alerta_salidas_anfitriones: c.alerta_salidas_anfitriones,
      whatsapp_recepcion: numero || null, whatsapp_boton: c.whatsapp_boton, alerta_salidas_whatsapp: c.alerta_salidas_whatsapp,
    }).eq('id', 1);
    setOcupado(false);
    if (err) return setError(mensajeError(err));
    setError(''); toast(c.alertas_salidas_habilitadas ? 'Alertas guardadas.' : 'Alertas apagadas. La configuración se conserva.');
  }
  async function probar(tipo = 'alerta') {
    setOcupado(true); setError('');
    try {
      const r = await invocar('alerta-salidas', { prueba: true, tipo });
      if (tipo === 'whatsapp') { toast('WhatsApp de prueba enviado. Revisa el celular de recepción.'); return; }
      const n = r.resultados?.alerta ?? 0;
      toast(n ? `Alerta de prueba enviada con ${n} ${n === 1 ? 'visita' : 'visitas'}.`
        : `No hay visitas sin salida: se envió un correo de ejemplo marcado PRUEBA a recepción${r.copia ? ` y la versión con el botón de WhatsApp a ${r.copia}` : ''}.`);
    } catch (e2) { setError(e2.message); } finally { setOcupado(false); }
  }

  if (parte === 'plazo') {
    return (
      <section className="card" aria-labelledby="pla-titulo">
        <h2 id="pla-titulo">Plazo para registrar salidas</h2>
        <p className="muted">Las salidas atrasadas se registran con su hora real. Pasado el plazo, la visita queda como <strong>Sin salida registrada</strong> en las estadísticas. Las alertas se configuran en <strong>Correos y avisos</strong>.</p>
        <form className="salidas-form salidas-plazo" onSubmit={guardar} noValidate>
        <div className="field"><label htmlFor="sa-plazo">Días hábiles para registrar una salida atrasada</label>
          <input id="sa-plazo" type="number" min="1" max="10" step="1" value={c.salida_plazo_dias} onChange={cambiar('salida_plazo_dias')} />
          <span className="hint">Se cuentan desde el último día de la visita.</span></div>
          <Mensaje>{error}</Mensaje>
          <button className="btn btn-compact" type="submit" disabled={ocupado} aria-busy={ocupado}>Guardar plazo</button>
        </form>
      </section>
    );
  }
  return (
    <section className="card" aria-labelledby="sal-titulo">
      <h2 id="sal-titulo">Alertas de salidas sin registrar</h2>
      <form className="salidas-form" onSubmit={guardar} noValidate>
        <label className="check interruptor-alertas"><input type="checkbox" checked={c.alertas_salidas_habilitadas} onChange={cambiar('alertas_salidas_habilitadas')} />
          <span><strong>Habilitar alertas</strong><span className="muted small">{c.alertas_salidas_habilitadas
            ? 'Correo, recordatorio y WhatsApp automático de las salidas pendientes.'
            : 'Apagadas: no se envía ningún aviso automático. La configuración se conserva y Recepción sigue mostrando las salidas pendientes.'}</span></span></label>
        {c.alertas_salidas_habilitadas && <>
        <div className="salidas-linea">
          <label className="check"><input type="checkbox" checked={c.alerta_salidas_activa} onChange={cambiar('alerta_salidas_activa')} /><span>Alerta de salidas pendientes (días hábiles)</span></label>
          <input type="time" aria-label="Hora de la alerta" value={c.alerta_salidas_hora} onChange={cambiar('alerta_salidas_hora')} disabled={!c.alerta_salidas_activa} />
        </div>
        <div className="salidas-linea">
          <label className="check"><input type="checkbox" checked={c.recordatorio_salidas_activo} onChange={cambiar('recordatorio_salidas_activo')} /><span>Recordatorio al día hábil siguiente</span></label>
          <input type="time" aria-label="Hora del recordatorio" value={c.recordatorio_salidas_hora} onChange={cambiar('recordatorio_salidas_hora')} disabled={!c.recordatorio_salidas_activo} />
        </div>
        <fieldset className="salidas-dest">
          <legend>Destinatarios</legend>
          <p className="small">Siempre: correo de recepción {c.correo_recepcion ? <strong>{c.correo_recepcion}</strong> : <span className="texto-peligro">(falta configurarlo arriba, en Correo de recepción)</span>}.</p>
          <label className="check"><input type="checkbox" checked={c.alerta_salidas_supervisores} onChange={cambiar('alerta_salidas_supervisores')} /><span>Usuarios con rol SUPERVISOR (lista completa)</span></label>
          <label className="check"><input type="checkbox" checked={c.alerta_salidas_anfitriones} onChange={cambiar('alerta_salidas_anfitriones')} /><span>Anfitriones (cada uno, solo sus visitas)</span></label>
        </fieldset>
        <fieldset className="salidas-dest salidas-wa">
          <legend><img src="/img/whatsapp.png" alt="" className="ico-wa" aria-hidden="true" /> WhatsApp</legend>
          <div className="field"><label htmlFor="sa-wa">Número de WhatsApp de recepción</label>
            <input id="sa-wa" type="tel" inputMode="tel" placeholder="55 1234 5678" value={c.whatsapp_recepcion ?? ''} onChange={cambiar('whatsapp_recepcion')} />
            <span className="hint">Celular de México: 10 dígitos (se guarda con 521, el formato que piden CallMeBot y WhatsApp). Otro país: con su lada.</span></div>
          <label className="check"><input type="checkbox" checked={c.whatsapp_boton} onChange={cambiar('whatsapp_boton')} /><span>Botón “Recordar a recepción por WhatsApp” <span className="muted small">(lo ven ADMIN, SUPERADMIN y SUPERVISOR en Recepción y en su correo de alerta; lo envía una persona desde su WhatsApp, sin costo)</span></span></label>
          <label className="check"><input type="checkbox" checked={c.alerta_salidas_whatsapp} onChange={cambiar('alerta_salidas_whatsapp')} /><span>Avisos automáticos por CallMeBot <span className="muted small">(servicio externo gratuito solo para uso personal; puede dejar de funcionar sin aviso)</span></span></label>
          {esAdmin && <p className="small">Llave de CallMeBot en Supabase: {llave === null ? <span className="muted">sin consultar</span> : llave ? <strong className="texto-ok">configurada</strong> : <strong className="texto-peligro">no configurada (ver la guía de despliegue)</strong>}</p>}
        </fieldset>
        </>}
        <Mensaje>{error}</Mensaje>
        <div className="dialog-actions">
          {esAdmin && c.alertas_salidas_habilitadas && <button type="button" className="btn btn-secondary btn-compact" data-icono="send" disabled={ocupado} onClick={() => probar('alerta')}>Enviar alerta de prueba</button>}
          {esAdmin && c.alertas_salidas_habilitadas && c.alerta_salidas_whatsapp && <button type="button" className="btn btn-secondary btn-compact btn-wa-sec" disabled={ocupado} onClick={() => probar('whatsapp')}><img src="/img/whatsapp.png" alt="" className="ico-wa" aria-hidden="true" />Enviar WhatsApp de prueba</button>}
          <button className="btn btn-compact" type="submit" disabled={ocupado} aria-busy={ocupado}>Guardar alertas</button>
        </div>
      </form>
    </section>
  );
}
