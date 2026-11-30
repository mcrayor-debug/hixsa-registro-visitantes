import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { EMAIL_RE } from '../lib/formato.js';
import { Mensaje } from './ui.jsx';
import { invocar } from '../lib/supabase.js';

export default function Login({ error: errorInicial, onEntrar }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [recuperar, setRecuperar] = useState(false);
  const [aviso, setAviso] = useState('');
  const [espera, setEspera] = useState(0); // segundos para poder pedir otro enlace
  useEffect(() => {
    if (!espera) return undefined;
    const t = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function entrar(e) {
    e.preventDefault();
    setError('');
    if (!EMAIL_RE.test(email.trim()) || !password) return setError('Escribe tu correo y tu contraseña.');
    setEnviando(true);
    const { data, error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setEnviando(false);
    if (err) {
      if (/invalid/i.test(err.message)) invocar('registrar-evento', { accion: 'fallo_login', correo: email.trim() }).catch(() => {});
      return setError(/invalid/i.test(err.message) ? 'Correo o contraseña incorrectos.'
        : /banned/i.test(err.message) ? 'Tu cuenta está desactivada.' : 'No se pudo iniciar sesión. Intenta de nuevo.');
    }
    setPassword('');
    onEntrar(data.user);
  }

  async function enviarRecuperacion(e) {
    e.preventDefault();
    setError(''); setAviso('');
    if (!EMAIL_RE.test(email.trim())) return setError('Escribe el correo de tu cuenta.');
    setEnviando(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/admin/` });
    setEnviando(false);
    setEspera(60);
    // Si Supabase no pudo enviar el correo, se registra en Incidencias (en pantalla el mensaje es el mismo)
    if (err) invocar('registrar-evento', { accion: 'fallo_recuperacion', correo: email.trim(), estado: err.status ?? null, mensaje: String(err.message ?? '').slice(0, 200) }).catch(() => {});
    // Mismo mensaje exista o no la cuenta (no revela quién tiene usuario)
    setAviso('Si el correo pertenece a una cuenta del panel, te enviamos un enlace para crear una contraseña nueva. Revisa tu bandeja y la carpeta de spam.');
  }

  if (recuperar) {
    return (
      <section className="login" aria-labelledby="rec-titulo">
        <form className="card login-card" onSubmit={enviarRecuperacion} noValidate>
          <h1 id="rec-titulo">Recuperar contraseña</h1>
          <p className="muted">Te enviaremos un enlace para crear una contraseña nueva.</p>
          <div className="field"><label htmlFor="rec-email">Correo</label>
            <input id="rec-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <Mensaje>{error}</Mensaje>
          {aviso && <p className="status" data-tipo="ok" role="status">{aviso}</p>}
          <button className="btn" type="submit" disabled={enviando || espera > 0}>
            {enviando ? 'Enviando… (puede tardar unos segundos)' : espera > 0 ? `Puedes pedir otro enlace en ${espera} s` : 'Enviar enlace'}</button>
          <button type="button" className="link-btn back-link" onClick={() => { setRecuperar(false); setAviso(''); setError(''); }}>Volver a iniciar sesión</button>
        </form>
      </section>
    );
  }

  return (
    <section className="login" aria-labelledby="login-titulo">
      <form className="card login-card" onSubmit={entrar} noValidate>
        <h1 id="login-titulo">Acceso para personal</h1>
        <p className="muted">Recepción, dashboard, consultas y administración de visitas.</p>
        <div className="field"><label htmlFor="login-email">Correo</label>
          <input id="login-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label htmlFor="login-password">Contraseña</label>
          <input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <p className="olvide"><button type="button" className="link-btn" onClick={() => { setRecuperar(true); setError(''); }}>¿Olvidaste tu contraseña?</button></p>
        <Mensaje>{error || errorInicial}</Mensaje>
        <button className="btn" type="submit" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <a className="back-link" href="/">Volver al registro de visitantes</a>
      </form>
    </section>
  );
}
