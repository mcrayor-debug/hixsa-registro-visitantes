import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { Dialogo, Mensaje } from './ui.jsx';

/** Confirma la identidad (código MFA o contraseña) antes de exportar o de acciones sensibles. */
export default function VerificarIdentidad({ solicitud, perfil, onResultado }) {
  const [factor, setFactor] = useState(null);
  const [valor, setValor] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!solicitud) return;
    setValor(''); setError('');
    supabase.auth.mfa.listFactors().then(({ data }) => setFactor(data?.totp?.[0] ?? null));
  }, [solicitud]);
  async function confirmar(e) {
    e.preventDefault();
    setOcupado(true); setError('');
    const r = factor
      ? await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: valor })
      : await supabase.auth.signInWithPassword({ email: perfil.email, password: valor });
    setOcupado(false);
    if (r.error) return setError(factor ? 'El código no es correcto o ya venció.' : 'La contraseña no es correcta.');
    onResultado(true);
  }
  return (
    <Dialogo abierto={Boolean(solicitud)} onCerrar={() => onResultado(false)} titulo={solicitud?.titulo ?? 'Confirma tu identidad'}>
      <form onSubmit={confirmar} noValidate>
        {solicitud?.descripcion && <p className="muted">{solicitud.descripcion}</p>}
        <div className="field"><label htmlFor="vi-valor">{factor ? 'Código de Google Authenticator' : 'Tu contraseña'}</label>
          <div className={factor ? 'campo-ga' : undefined}>{factor && <img src="/img/google-authenticator.png" alt="" className="ico-ga" aria-hidden="true" />}<input id="vi-valor" type={factor ? 'text' : 'password'} inputMode={factor ? 'numeric' : undefined} autoComplete={factor ? 'one-time-code' : 'current-password'}
            className={factor ? 'codigo-mfa' : ''} maxLength={factor ? 6 : undefined} value={valor} autoFocus
            onChange={(e) => setValor(factor ? e.target.value.replace(/\D/g, '') : e.target.value)} /></div></div>
        <p className="hint">Los archivos exportados llevan una marca con tu nombre y la fecha, y la exportación queda en la bitácora.</p>
        <Mensaje>{error}</Mensaje>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary btn-compact" onClick={() => onResultado(false)}>Cancelar</button>
          <button className="btn btn-compact" type="submit" disabled={ocupado || !valor}>{ocupado ? 'Verificando…' : 'Confirmar'}</button>
        </div>
      </form>
    </Dialogo>
  );
}
