import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { evaluarContrasena } from '../../lib/contrasenas.js';
import { Mensaje } from '../ui.jsx';
import CampoContrasena from '../CampoContrasena.jsx';

/** El QR llega como "data:image/svg+xml;utf-8,<svg…>" (formato poco estándar): se normaliza para cualquier navegador. */
export function normalizarQr(qr) {
  const m = /^data:image\/svg\+xml;[^,]*,(.*)$/s.exec(qr ?? '');
  if (!m) return qr;
  let svg = m[1];
  try { if (/^%3C/i.test(svg)) svg = decodeURIComponent(svg); } catch { /* ya venía sin codificar */ }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const Tarjeta = ({ titulo, children, onSalir }) => (
  <section className="login" aria-labelledby="acc-titulo">
    <div className="card login-card acceso-card">
      <h1 id="acc-titulo">{titulo}</h1>
      {children}
      {onSalir && <button type="button" className="link-btn acceso-salir" data-icono="log-out" onClick={onSalir}>Cerrar sesión</button>}
    </div>
  </section>
);

/** Paso 2 del inicio de sesión: código de 6 dígitos de Google Authenticator. */
export function VerificarMfa({ onListo, onSalir }) {
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  async function verificar(e) {
    e.preventDefault();
    if (!/^\d{6}$/.test(codigo)) return setError('Escribe los 6 dígitos de tu app autenticadora.');
    setOcupado(true); setError('');
    const { data: f } = await supabase.auth.mfa.listFactors();
    const factor = f?.totp?.[0];
    if (!factor) { setOcupado(false); return setError('No encontramos tu verificación en dos pasos. Pide a un SUPERADMIN que la restablezca.'); }
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: codigo });
    setOcupado(false);
    if (err) return setError('El código no es correcto o ya venció. Usa el código actual de la app.');
    onListo();
  }
  return (
    <Tarjeta titulo="Verificación en dos pasos" onSalir={onSalir}>
      <p className="muted">Abre Google Authenticator y escribe el código de 6 dígitos de «HIXSA Visitas».</p>
      <form onSubmit={verificar} noValidate>
        <div className="field"><label htmlFor="mfa-codigo">Código</label>
          <div className="campo-ga"><img src="/img/google-authenticator.png" alt="" className="ico-ga" aria-hidden="true" /><input id="mfa-codigo" className="codigo-mfa" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} autoFocus /></div></div>
        <Mensaje>{error}</Mensaje>
        <button className="btn btn-ga" type="submit" disabled={ocupado}><img src="/img/google-authenticator.png" alt="" className="ico-ga" aria-hidden="true" />{ocupado ? 'Verificando…' : 'Verificar con Google Authenticator'}</button>
      </form>
    </Tarjeta>
  );
}

/** Activación con QR (obligatoria para SUPERADMIN y ADMIN; opcional para los demás desde Mi perfil). */
export function ActivarMfa({ obligatorio = false, onListo, onSalir, onCancelar }) {
  const [alta, setAlta] = useState(null);
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    (async () => {
      // Limpia intentos previos sin terminar y genera un QR nuevo
      const { data: f } = await supabase.auth.mfa.listFactors();
      for (const x of (f?.all ?? []).filter((x) => x.status !== 'verified')) await supabase.auth.mfa.unenroll({ factorId: x.id });
      const { data, error: err } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Google Authenticator ${new Date().toISOString().slice(0, 10)}`, issuer: 'HIXSA Visitas' });
      if (err) setError('No se pudo iniciar la activación. Recarga la página.'); else setAlta(data);
    })();
  }, []);
  async function activar(e) {
    e.preventDefault();
    if (!/^\d{6}$/.test(codigo)) return setError('Escribe los 6 dígitos que muestra la app.');
    setOcupado(true); setError('');
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: alta.id, code: codigo });
    setOcupado(false);
    if (err) return setError('El código no coincide. Revisa que la hora del celular sea automática y usa el código actual.');
    onListo();
  }
  const contenido = (
    <>
      <p className="muted">{obligatorio ? 'Tu rol requiere verificación en dos pasos. ' : ''}Instala <strong>Google Authenticator</strong> en tu celular, toca <strong>+</strong> y escanea el código.</p>
      {alta ? (
        <div className="mfa-qr">
          <img src={normalizarQr(alta.totp.qr_code)} alt="Código QR para Google Authenticator" width="180" height="180" />
          <p className="small muted">¿No puedes escanear? Escribe esta clave: <span className="mono">{alta.totp.secret.replace(/(.{4})/g, '$1 ').trim()}</span></p>
        </div>
      ) : !error && <p className="muted">Preparando el código…</p>}
      <form onSubmit={activar} noValidate>
        <div className="field"><label htmlFor="mfa-alta">Código de 6 dígitos</label>
          <div className="campo-ga"><img src="/img/google-authenticator.png" alt="" className="ico-ga" aria-hidden="true" /><input id="mfa-alta" className="codigo-mfa" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} /></div></div>
        <Mensaje>{error}</Mensaje>
        <div className="dialog-actions">
          {onCancelar && <button type="button" className="btn btn-secondary btn-compact" onClick={onCancelar}>Cancelar</button>}
          <button className="btn btn-compact btn-ga" type="submit" disabled={ocupado || !alta}><img src="/img/google-authenticator.png" alt="" className="ico-ga" aria-hidden="true" />{ocupado ? 'Activando…' : 'Activar con Google Authenticator'}</button>
        </div>
      </form>
    </>
  );
  return obligatorio ? <Tarjeta titulo="Activa la verificación en dos pasos" onSalir={onSalir}>{contenido}</Tarjeta> : contenido;
}

/** Nueva contraseña: obligatoria (la pidió un administrador) o tras recuperar desde el correo. */
export function NuevaContrasena({ perfil, motivo, onListo, onSalir }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  async function guardar(e) {
    e.preventDefault();
    if (!evaluarContrasena(pw, perfil ?? {}).valida) return setError('La contraseña aún no cumple todas las reglas.');
    if (pw !== pw2) return setError('Las contraseñas no coinciden.');
    setOcupado(true); setError('');
    const { error: err } = await supabase.auth.updateUser({ password: pw });
    if (err) { setOcupado(false); return setError(/same|different/i.test(err.message) ? 'Usa una contraseña distinta a la anterior.' : 'No se pudo guardar. Intenta con otra contraseña.'); }
    if (perfil?.id) await supabase.from('perfiles').update({ debe_cambiar_password: false }).eq('id', perfil.id);
    setOcupado(false);
    onListo();
  }
  return (
    <Tarjeta titulo={motivo === 'recuperar' ? 'Crea tu nueva contraseña' : 'Cambia tu contraseña'} onSalir={onSalir}>
      <p className="muted">{motivo === 'recuperar' ? 'Escribe una contraseña nueva para tu cuenta.' : 'Un administrador pidió que cambies tu contraseña antes de continuar.'}</p>
      <form onSubmit={guardar} noValidate>
        <CampoContrasena id="nc-1" valor={pw} onCambio={setPw} datos={perfil ?? {}} />
        <div className="field"><label htmlFor="nc-2">Confirma la contraseña</label>
          <input id="nc-2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
        <Mensaje>{error}</Mensaje>
        <button className="btn" type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar contraseña'}</button>
      </form>
    </Tarjeta>
  );
}
