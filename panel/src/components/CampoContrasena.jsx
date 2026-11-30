import { useState } from 'react';
import { evaluarContrasena, generarContrasena } from '../lib/contrasenas.js';

/** Campo de contraseña con generador, copiar, medidor de fortaleza y reglas. */
export default function CampoContrasena({ id, etiqueta = 'Nueva contraseña', valor, onCambio, datos = {}, autoComplete = 'new-password' }) {
  const [ver, setVer] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const ev = evaluarContrasena(valor, datos);
  return (
    <div className="field campo-contrasena">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="contrasena-fila">
        <input id={id} type={ver ? 'text' : 'password'} autoComplete={autoComplete} value={valor} onChange={(e) => onCambio(e.target.value)} spellCheck="false" />
        <button type="button" className="icon-btn" aria-label={ver ? 'Ocultar' : 'Mostrar'} onClick={() => setVer(!ver)}>{ver ? '🙈' : '👁'}</button>
        <button type="button" className="btn btn-secondary btn-compact" onClick={() => { onCambio(generarContrasena()); setVer(true); setCopiado(false); }}>Sugerir</button>
        {valor && <button type="button" className="btn btn-secondary btn-compact" onClick={async () => { try { await navigator.clipboard.writeText(valor); setCopiado(true); } catch { /* sin portapapeles */ } }}>{copiado ? 'Copiada' : 'Copiar'}</button>}
      </div>
      {valor && <>
        <div className={`fortaleza nivel-${ev.nivel}`} aria-hidden="true"><span /><span /><span /><span /></div>
        <p className={`small fortaleza-texto nivel-${ev.nivel}`}>{ev.texto}</p>
      </>}
      <ul className="reglas-contrasena">
        {ev.reglas.map(([t, ok]) => <li key={t} className={ok ? 'ok' : ''}>{ok ? '✓' : '·'} {t}</li>)}
      </ul>
    </div>
  );
}
