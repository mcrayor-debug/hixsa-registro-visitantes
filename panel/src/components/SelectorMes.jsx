import { useEffect, useRef, useState } from 'react';
import { mesesRecientes } from '../lib/formato.js';

// Lista de meses en forma de píldora (v4.3.8). En escritorio es una lista propia con esquinas
// redondeadas; en celular (pantalla táctil o angosta) se usa el selector nativo del teléfono.
// value: 'YYYY-MM' o '' (sin mes elegido). onChange recibe 'YYYY-MM'.
function usaNativo() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(max-width: 860px), (pointer: coarse)').matches;
}

export default function SelectorMes({ value, onChange, etiqueta = 'Elegir mes', id }) {
  const meses = mesesRecientes(12);
  const [nativo, setNativo] = useState(usaNativo);
  const [abierto, setAbierto] = useState(false);
  const [foco, setFoco] = useState(0);
  const raiz = useRef(null);
  const lista = useRef(null);
  const actual = meses.find((m) => m.ym === value);
  const texto = actual ? actual.texto : 'Elegir mes…';

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(max-width: 860px), (pointer: coarse)');
    const f = () => setNativo(mq.matches);
    mq.addEventListener?.('change', f);
    return () => mq.removeEventListener?.('change', f);
  }, []);

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (raiz.current && !raiz.current.contains(e.target)) setAbierto(false); };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto]);

  useEffect(() => { if (abierto) lista.current?.children[foco]?.focus(); }, [abierto, foco]);

  if (nativo) {
    return (
      <label className="tablero-mes"><span className="sr-only">{etiqueta}</span>
        <select id={id} className="chip-select" data-activo={actual ? true : undefined} value={actual ? value : ''}
          onChange={(e) => e.target.value && onChange(e.target.value)} aria-label={etiqueta}>
          <option value="">Elegir mes…</option>
          {meses.map((m) => <option key={m.ym} value={m.ym}>{m.texto}</option>)}
        </select>
      </label>
    );
  }

  function abrir() {
    const i = meses.findIndex((m) => m.ym === value);
    setFoco(i >= 0 ? i : 0);
    setAbierto(true);
  }
  function elegir(ym) { setAbierto(false); onChange(ym); raiz.current?.querySelector('button')?.focus(); }
  function tecla(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setFoco((f) => Math.min(meses.length - 1, f + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setFoco((f) => Math.max(0, f - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setFoco(0); }
    else if (e.key === 'End') { e.preventDefault(); setFoco(meses.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(meses[foco].ym); }
    else if (e.key === 'Escape' || e.key === 'Tab') { setAbierto(false); if (e.key === 'Escape') raiz.current?.querySelector('button')?.focus(); }
  }

  return (
    <div className="selector-mes" ref={raiz}>
      <button type="button" id={id} className="chip-btn chip-mes" aria-pressed={Boolean(actual)} aria-haspopup="listbox" aria-expanded={abierto}
        aria-label={`${etiqueta}: ${texto}`} data-icono=""
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && !abierto) { e.preventDefault(); abrir(); } }}>
        <span>{texto}</span>
        <svg className="chip-mes-flecha" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {abierto && (
        <ul className="selector-mes-lista" role="listbox" aria-label={etiqueta} ref={lista} onKeyDown={tecla}>
          {meses.map((m, i) => (
            <li key={m.ym} role="option" tabIndex={i === foco ? 0 : -1} aria-selected={m.ym === value}
              onClick={() => elegir(m.ym)} onMouseEnter={() => setFoco(i)}>{m.texto}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
