import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, configurado } from './lib/supabase.js';
import { puede, puedeConfigurar } from './lib/permisos.js';
import Login from './components/Login.jsx';
import Recepcion from './components/Recepcion.jsx';
// Pestañas pesadas: se descargan solo al abrirlas (Recepción carga de inmediato)
const Tablero = lazy(() => import('./components/Tablero.jsx'));
const Consultas = lazy(() => import('./components/Consultas.jsx'));
const Reportes = lazy(() => import('./components/Reportes.jsx'));
const Configuracion = lazy(() => import('./components/Configuracion.jsx'));
import { Dialogo, Mensaje, useToast } from './components/ui.jsx';
import Avatar from './components/Avatar.jsx';
import Campana from './components/Campana.jsx';
import Proteccion from './components/Proteccion.jsx';
import PiePagina from './components/PiePagina.jsx';
import Ayuda from './components/Ayuda.jsx';
import VerReporte from './components/VerReporte.jsx';
import VerificarIdentidad from './components/VerificarIdentidad.jsx';
import CampoContrasena from './components/CampoContrasena.jsx';
import { ActivarMfa, NuevaContrasena, VerificarMfa } from './components/acceso/Acceso.jsx';
import { fijarMarcaAgua, registrarVerificador } from './lib/seguridad.js';
import { aplicarTema } from './lib/tema.js';
import { observarIconos } from '../../public/iconos.js';
import { evaluarContrasena } from './lib/contrasenas.js';
import { invocar } from './lib/supabase.js';
import { quitarFotoUsuario, subirFotoUsuario } from './lib/usuarios.js';

const PESTANAS = [
  { id: 'recepcion', texto: 'Recepción', icono: 'door-open', permitido: (p) => puede(p, 'recepcion') },
  { id: 'tablero', texto: 'Dashboard', icono: 'layout-dashboard', permitido: (p) => puede(p, 'tablero') },
  { id: 'consultas', texto: 'Consultas', icono: 'search', permitido: (p) => puede(p, 'consultas') },
  { id: 'reportes', texto: 'Reportes', icono: 'file-chart-column', permitido: (p) => puede(p, 'reportes') },
  { id: 'configuracion', texto: 'Configuración', icono: 'settings', permitido: puedeConfigurar },
];
// Celular: estas secciones van en la barra inferior fija (si el rol las tiene); el resto, en el menú
const EN_BARRA = ['recepcion', 'tablero', 'consultas'];
const LOGO_BLANCO = '/img/logo-hixsa-blanco.png';

export default function App() {
  const [perfil, setPerfil] = useState(null);
  const [config, setConfig] = useState(null);
  const [empresas, setEmpresas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(configurado ? '' : 'El panel no está configurado: falta config.js (SUPABASE_URL y SUPABASE_ANON_KEY).');
  const pase = useMemo(() => {
    const p = new URLSearchParams(location.search);
    return p.get('pase') ? { folio: p.get('pase').toUpperCase(), h: p.get('h') } : null;
  }, []);
  const [tab, setTab] = useState(() => (pase ? 'recepcion' : /^[a-z]+$/.test(location.hash.slice(1)) ? location.hash.slice(1) : 'recepcion'));
  const [menu, setMenu] = useState(false);
  const [menuUsuario, setMenuUsuario] = useState(false);
  const [dialogo, setDialogo] = useState(null);
  // Acceso por pasos: login → (código MFA | activar MFA) → (cambio de contraseña) → listo
  const [acceso, setAcceso] = useState(null);
  const [pendiente, setPendiente] = useState(null);
  const [verif, setVerif] = useState(null);
  const [reporteId, setReporteId] = useState(() => /^reporte=([0-9a-f-]{36})$/i.exec(location.hash.slice(1))?.[1] ?? null);
  useEffect(() => { registrarVerificador((info) => new Promise((resolve) => setVerif({ ...info, resolve }))); }, []);
  // Errores no controlados: se registran como incidencias en lenguaje normal
  useEffect(() => {
    const alError = async (e) => {
      const { mensajeAmigable, reportarIncidencia } = await import('./lib/errores.js');
      const err = e.reason ?? e.error ?? e.message;
      reportarIncidencia({ ...mensajeAmigable(err), detalle: String(err?.stack ?? err).slice(0, 400) });
    };
    window.addEventListener('error', alError); window.addEventListener('unhandledrejection', alError);
    return () => { window.removeEventListener('error', alError); window.removeEventListener('unhandledrejection', alError); };
  }, []);

  const pestanas = PESTANAS.filter((t) => perfil && t.permitido(perfil));
  const enBarra = pestanas.filter((t) => EN_BARRA.includes(t.id));
  const enMenu = pestanas.filter((t) => !EN_BARRA.includes(t.id));

  /** Configuración general y empresas visibles (en modo auditoría, solo la principal). */
  const recargarContexto = useCallback(async () => {
    const [{ data: c }, { data: e }] = await Promise.all([
      supabase.from('configuracion').select('*').eq('id', 1).maybeSingle(),
      supabase.from('empresas').select('id, nombre, logo_url, mostrar_como, orden, activa, es_principal').order('orden').order('nombre'),
    ]);
    setConfig(c);
    setEmpresas(e ?? []);
  }, []);

  useEffect(() => {
    if (!supabase) { setCargando(false); return undefined; }
    supabase.auth.getSession().then(({ data }) => (data.session ? entrar(data.session.user) : setCargando(false)));
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') { setPerfil(null); setPendiente(null); setAcceso(null); }
      if (evento === 'PASSWORD_RECOVERY') setAcceso('recuperar'); // llegó desde el correo de recuperación
    });
    return () => data.subscription.unsubscribe();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const alCambiar = () => { const m = /^reporte=([0-9a-f-]{36})$/i.exec(location.hash.slice(1)); if (m) setReporteId(m[1]); };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);
  useEffect(() => {
    if (!perfil) return;
    if (reporteId) return; // conserva #reporte=… mientras se muestra
    if (!pestanas.some((t) => t.id === tab) && pestanas.length) setTab(pestanas[0].id);
    else history.replaceState(null, '', `${location.pathname}${location.search}#${tab}`);
  }, [tab, perfil, reporteId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function entrar(user, opciones = {}) {
    const { data: p } = await supabase.from('perfiles')
      .select('id, email, nombre, rol, activo, celular, foto_path, notificaciones_leidas_at, notificaciones_borradas_at, debe_cambiar_password, tema, roles(id, nombre, secciones, alcance, puede_exportar)')
      .eq('id', user.id).maybeSingle();
    if (!p || !p.activo) {
      await supabase.auth.signOut();
      setError('Tu cuenta no tiene acceso al panel. Pide a un administrador que la active.');
      setCargando(false);
      return;
    }
    if (opciones.nuevo) invocar('registrar-evento', { accion: 'sesion' }).catch(() => {}); // incidencias de inicio de sesión
    setPendiente(p);
    await continuarAcceso(p);
  }

  /** Decide el siguiente paso del acceso: verificación en dos pasos, cambio de contraseña o entrar. */
  async function continuarAcceso(p) {
    const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const requiereMfa = ['superadmin', 'admin'].includes(p.rol);
    const paso = nivel?.currentLevel !== 'aal2' && nivel?.nextLevel === 'aal2' ? 'mfa'
      : requiereMfa && nivel?.currentLevel !== 'aal2' ? 'mfa_alta'
        : acceso === 'recuperar' ? 'recuperar' : p.debe_cambiar_password ? 'password' : 'listo';
    if (paso !== 'listo') { setAcceso(paso); setCargando(false); return; }
    const { data: fresco } = await supabase.from('perfiles')
      .select('id, email, nombre, rol, activo, celular, foto_path, notificaciones_leidas_at, notificaciones_borradas_at, debe_cambiar_password, tema, roles(id, nombre, secciones, alcance, puede_exportar)')
      .eq('id', p.id).maybeSingle();
    await recargarContexto();
    fijarMarcaAgua((fresco ?? p).nombre);
    aplicarTema((fresco ?? p).tema ?? 'claro'); // el tema elegido por el usuario, en cualquier dispositivo
    setPerfil(fresco ?? p);
    setAcceso('listo');
    setError('');
    setCargando(false);
  }

  async function salir() {
    await supabase.auth.signOut();
    history.replaceState(null, '', location.pathname);
    setPerfil(null); setPendiente(null); setAcceso(null);
  }

  const principal = empresas.find((e) => e.es_principal);
  const logoBarra = config?.logo_url || null;
  const actual = pestanas.find((t) => t.id === tab);
  const irA = (id) => { setTab(id); setMenu(false); };

  // Tablas → tarjetas en celular: cada celda recibe el título de su columna
  useEffect(() => {
    const etiquetar = () => document.querySelectorAll('table.tabla').forEach((t) => {
      const titulos = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim());
      t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => {
        if (titulos[i] && td.getAttribute('data-label') !== titulos[i]) td.setAttribute('data-label', titulos[i]);
      }));
    });
    etiquetar();
    const obs = new MutationObserver(etiquetar);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
  useEffect(() => { document.body.classList.toggle('menu-abierto', menu); }, [menu]);
  useEffect(() => { document.body.classList.toggle('con-barra-inferior', Boolean(perfil && enBarra.length)); }, [perfil, enBarra.length]);
  // Íconos en botones y menús (se asignan por el texto de cada botón)
  useEffect(() => { observarIconos(); }, []);

  return (
    <>
      <header className="topbar">
        {perfil && (
          <button type="button" className="hamburguesa" aria-label="Abrir menú" aria-expanded={menu} onClick={() => setMenu(true)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        )}
        <div className="topbar-brand">
          <a href="/" className="topbar-logo" aria-label="Ir al registro de visitantes">
            {logoBarra ? <span className="logo-chip"><img src={logoBarra} alt="HIXSA" /></span>
              : <img src={LOGO_BLANCO} alt="HIXSA" />}
          </a>
          <span className="topbar-title">Panel de visitas</span>
          {config?.modo_auditoria && <span className="punto-auditoria" role="img" aria-label="Modo auditoría activo" />}
        </div>
        {perfil && <span className="topbar-seccion">{actual?.texto}</span>}
        {perfil && (
          <>
            <nav className="tabs" role="tablist" aria-label="Secciones">
              {pestanas.map((t) => (
                <button key={t.id} className="tab" data-icono={t.icono} role="tab" aria-selected={tab === t.id} aria-controls={`vista-${t.id}`}
                  onClick={() => setTab(t.id)}>{t.texto}</button>
              ))}
            </nav>
            <Campana perfil={perfil} onLeidas={(t) => setPerfil({ ...perfil, notificaciones_leidas_at: t })}
              onBorradas={(t) => setPerfil({ ...perfil, notificaciones_leidas_at: t, notificaciones_borradas_at: t })} />
            <div className="usuario-menu">
              <button type="button" className="usuario-boton" aria-haspopup="menu" aria-expanded={menuUsuario} onClick={() => setMenuUsuario(!menuUsuario)}>
                <span className="usuario-textos"><span className="usuario-nombre">{perfil.nombre}</span><span className="usuario-rol">{perfil.roles?.nombre ?? perfil.rol}</span></span>
                <Avatar usuario={perfil} tamano={34} />
              </button>
              {menuUsuario && (
                <div className="usuario-desplegable" role="menu" onMouseLeave={() => setMenuUsuario(false)}>
                  <button type="button" role="menuitem" onClick={() => { setMenuUsuario(false); setDialogo('perfil'); }}>Mi perfil</button>
                  <button type="button" role="menuitem" onClick={() => { setMenuUsuario(false); setDialogo('ayuda'); }}>Ayuda</button>
                  <button type="button" role="menuitem" className="peligro" onClick={salir}>Cerrar sesión</button>
                </div>
              )}
            </div>
            <button type="button" className="avatar-movil" aria-label="Mi perfil" onClick={() => setDialogo('perfil')}><Avatar usuario={perfil} tamano={32} /></button>
          </>
        )}
      </header>

      {perfil && menu && (
        <div className="cajon-fondo" onClick={() => setMenu(false)} role="presentation">
          <nav className="cajon" aria-label="Menú" onClick={(e) => e.stopPropagation()}>
            <div className="cajon-usuario">
              <Avatar usuario={perfil} tamano={44} />
              <span><strong>{perfil.nombre}</strong><br /><span className="muted small">{perfil.roles?.nombre ?? perfil.rol}</span></span>
              <button type="button" className="cajon-cerrar" aria-label="Cerrar menú" onClick={() => setMenu(false)}>×</button>
            </div>
            {enMenu.map((t) => (
              <button key={t.id} type="button" className="cajon-item" data-icono={t.icono} aria-current={tab === t.id ? 'page' : undefined} onClick={() => irA(t.id)}>{t.texto}</button>
            ))}
            <div className="cajon-pie">
              <button type="button" className="cajon-item secundario" onClick={() => { setMenu(false); setDialogo('perfil'); }}>Mi perfil</button>
              <button type="button" className="cajon-item secundario" onClick={() => { setMenu(false); setDialogo('ayuda'); }}>Ayuda</button>
              <button type="button" className="cajon-item peligro" onClick={salir}>Cerrar sesión</button>
            </div>
          </nav>
        </div>
      )}

      <main className="admin-main">
        {cargando ? <p className="muted cargando">Cargando…</p>
          : acceso === 'mfa' && pendiente ? <VerificarMfa onListo={() => continuarAcceso(pendiente)} onSalir={salir} />
          : acceso === 'mfa_alta' && pendiente ? <ActivarMfa obligatorio onListo={() => continuarAcceso(pendiente)} onSalir={salir} />
          : (acceso === 'password' || acceso === 'recuperar') && pendiente ? (
            <NuevaContrasena perfil={pendiente} motivo={acceso} onSalir={salir}
              onListo={() => { const p = { ...pendiente, debe_cambiar_password: false }; setAcceso('verificado'); setPendiente(p); continuarAcceso(p); }} />)
          : !perfil ? <Login error={error} onEntrar={(u) => entrar(u, { nuevo: true })} />
            : !pestanas.length ? <p className="status">Tu rol no tiene secciones asignadas. Pide a un SUPERADMIN que lo configure.</p>
              : (
                <Proteccion key={tab} nombre={tab}>
                <Suspense fallback={<p className="muted cargando">Cargando…</p>}>
                <section id={`vista-${tab}`} role="tabpanel" className="panel-section">
                  {tab === 'recepcion' && <Recepcion paseInicial={pase} rol={perfil?.rol} />}
                  {tab === 'tablero' && <Tablero empresas={empresas} auditoria={config?.modo_auditoria} />}
                  {tab === 'consultas' && <Consultas config={config} perfil={perfil} empresas={empresas} />}
                  {tab === 'reportes' && <Reportes config={config} perfil={perfil} empresas={empresas} />}
                  {tab === 'configuracion' && (
                    <Configuracion perfil={perfil} config={config} empresas={empresas} recargar={recargarContexto} />
                  )}
                </section>
                </Suspense>
                </Proteccion>
              )}
      </main>
      {perfil && enBarra.length > 0 && !acceso?.startsWith?.('mfa') && (
        <nav className="barra-inferior" aria-label="Secciones principales">
          {enBarra.map((t) => (
            <button key={t.id} type="button" data-icono={t.icono} aria-current={tab === t.id ? 'page' : undefined} onClick={() => irA(t.id)}>{t.texto}</button>
          ))}
        </nav>
      )}
      <PiePagina empresas={empresas} auditoria={Boolean(config?.modo_auditoria)} />
      <Ayuda abierto={dialogo === 'ayuda'} onCerrar={() => setDialogo(null)} />
      {perfil && reporteId && <VerReporte id={reporteId} onCerrar={() => { setReporteId(null); history.replaceState(null, '', `${location.pathname}#${tab}`); }} />}
      {perfil && <VerificarIdentidad solicitud={verif} perfil={perfil} onResultado={(ok) => { verif?.resolve(ok); setVerif(null); }} />}
      {perfil && <MiPerfil abierto={dialogo === 'perfil'} perfil={perfil} onCerrar={() => setDialogo(null)}
        onCambio={(foto_path) => setPerfil({ ...perfil, foto_path })} onTema={(tema) => setPerfil({ ...perfil, tema })} salir={salir} />}
    </>
  );
}

/** Mi perfil → contraseña: sección desplegable dentro de la misma ventana (v4.3.3).
 *  Antes abría otra ventana encima y, al cerrarse Mi perfil, se cerraba también la de contraseña. */
function SeccionContrasena({ perfil }) {
  const [abierta, setAbierta] = useState(false);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const toast = useToast();
  function cerrar() { setAbierta(false); setA(''); setB(''); setError(''); }
  async function guardar(e) {
    e.preventDefault();
    if (!evaluarContrasena(a, perfil ?? {}).valida) return setError('La contraseña aún no cumple todas las reglas.');
    if (a !== b) return setError('Las contraseñas no coinciden.');
    setOcupado(true); setError('');
    const { error: err } = await supabase.auth.updateUser({ password: a });
    setOcupado(false);
    if (err) {
      const texto = String(err.message ?? '');
      if (/reauthenticat|recent/i.test(texto)) return setError('Por seguridad, cierra sesión, vuelve a entrar y cambia tu contraseña enseguida.');
      if (/same|different/i.test(texto)) return setError('La nueva contraseña debe ser distinta de la actual.');
      return setError('No se pudo cambiar la contraseña. Intenta con otra.');
    }
    cerrar();
    toast('Contraseña actualizada.');
  }
  return (
    <div className="contrasena-perfil">
      <button type="button" className="contrasena-cabeza" data-icono="key-round" aria-expanded={abierta} onClick={() => (abierta ? cerrar() : setAbierta(true))}>
        <span><strong>Contraseña</strong><br /><span className="small muted">Cámbiala cuando quieras; se pide la nueva dos veces.</span></span>
        <span className="contrasena-flecha" aria-hidden="true">{abierta ? '▴' : '▾'}</span>
      </button>
      {abierta && (
        <form onSubmit={guardar} noValidate className="contrasena-form">
          <CampoContrasena id="p-nueva" valor={a} onCambio={setA} datos={perfil ?? {}} />
          <div className="field"><label htmlFor="p-conf">Confirma la contraseña</label>
            <input id="p-conf" type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} /></div>
          <Mensaje>{error}</Mensaje>
          <div className="dialog-actions">
            <button className="btn btn-secondary btn-compact" type="button" onClick={cerrar}>Cancelar</button>
            <button className="btn btn-compact" type="submit" disabled={ocupado} aria-busy={ocupado}>{ocupado ? 'Guardando…' : 'Guardar contraseña'}</button>
          </div>
        </form>
      )}
    </div>
  );
}

/** Mi perfil: cada usuario cambia su propia foto. */
function MiPerfil({ abierto, perfil, onCerrar, onCambio, onTema, salir }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();
  async function cambiar(file) {
    setOcupado(true); setError('');
    try {
      const ruta = await subirFotoUsuario(perfil.id, file);
      const { error: err } = await supabase.from('perfiles').update({ foto_path: ruta }).eq('id', perfil.id);
      if (err) throw new Error('No se pudo guardar la foto.');
      await quitarFotoUsuario(perfil.foto_path);
      onCambio(ruta); toast('Foto actualizada.');
    } catch (e) { setError(e.message); } finally { setOcupado(false); }
  }
  async function quitar() {
    const { error: err } = await supabase.from('perfiles').update({ foto_path: null }).eq('id', perfil.id);
    if (err) return setError('No se pudo quitar la foto.');
    await quitarFotoUsuario(perfil.foto_path); onCambio(null); toast('Foto eliminada.');
  }
  return (
    <Dialogo abierto={abierto} onCerrar={onCerrar} titulo="Mi perfil">
      <div className="mi-perfil">
        <Avatar usuario={perfil} tamano={88} />
        <div>
          <p className="mi-perfil-nombre">{perfil.nombre}</p>
          <p className="muted small">{perfil.email}{perfil.celular ? ` · ${perfil.celular}` : ''}</p>
          <span className="badge">{perfil.roles?.nombre ?? perfil.rol}</span>
        </div>
      </div>
      <div className="mi-perfil-acciones">
        <label className="btn btn-secondary btn-compact">{ocupado ? 'Subiendo…' : perfil.foto_path ? 'Cambiar foto' : 'Agregar foto'}
          <input type="file" accept="image/*" className="sr-only" disabled={ocupado} onChange={(e) => e.target.files?.[0] && cambiar(e.target.files[0])} /></label>
        {perfil.foto_path && <button type="button" className="link-btn" onClick={quitar}>Quitar foto</button>}
      </div>
      <SeccionTema perfil={perfil} onCambio={onTema} />
      <SeccionMfa perfil={perfil} />
      <SeccionContrasena perfil={perfil} />
      <p className="hint">Tu nombre, correo y celular los cambia un administrador en Configuración → Usuarios.</p>
      <Mensaje>{error}</Mensaje>
      <div className="dialog-actions mi-perfil-pie">
        <button type="button" className="btn btn-secondary btn-compact" onClick={salir}>Cerrar sesión</button>
      </div>
    </Dialogo>
  );
}

/** Mi perfil → verificación en dos pasos: activar (opcional para roles sin obligación) o desactivar. */
function SeccionMfa({ perfil }) {
  const [estado, setEstado] = useState(null);
  const [activando, setActivando] = useState(false);
  const toast = useToast();
  const obligatorio = ['superadmin', 'admin'].includes(perfil.rol);
  const cargar = () => supabase.auth.mfa.listFactors().then(({ data }) => setEstado(data?.totp?.[0] ?? false));
  useEffect(() => { cargar(); }, []);
  if (estado === null) return null;
  return (
    <div className="mfa-perfil">
      <p><strong>Verificación en dos pasos</strong> <span className={`pill ${estado ? 'ok' : 'aviso'}`}>{estado ? 'Activa' : 'Sin activar'}</span><br />
        <span className="small muted">{estado ? 'Al iniciar sesión se pide el código de Google Authenticator.' : 'Protege tu cuenta con un código de Google Authenticator.'}{obligatorio ? ' Tu rol la requiere.' : ''}</span></p>
      {activando ? <ActivarMfa onListo={() => { setActivando(false); cargar(); toast('Verificación en dos pasos activada.'); }} onCancelar={() => setActivando(false)} />
        : !estado ? <button type="button" className="btn btn-secondary btn-compact btn-ga" onClick={() => setActivando(true)}><img src="/img/google-authenticator.png" alt="" className="ico-ga" aria-hidden="true" />Activar</button>
          : !obligatorio && <button type="button" className="btn btn-secondary btn-compact" onClick={async () => {
            if (!confirm('¿Desactivar la verificación en dos pasos?')) return;
            const { error } = await supabase.auth.mfa.unenroll({ factorId: estado.id });
            if (error) return toast('Para desactivarla, primero verifica tu código al iniciar sesión.');
            cargar(); toast('Verificación en dos pasos desactivada.');
          }}>Desactivar</button>}
    </div>
  );
}

/** Mi perfil → apariencia del panel: Claro, Oscuro o Automático (se guarda en el usuario). */
function SeccionTema({ perfil, onCambio }) {
  const toast = useToast();
  const actual = perfil.tema ?? 'claro';
  async function elegir(t) {
    if (t === actual) return;
    aplicarTema(t); onCambio(t);
    const { error } = await supabase.from('perfiles').update({ tema: t }).eq('id', perfil.id);
    if (error) toast('El tema se aplicó en este equipo, pero no se pudo guardar en tu usuario.');
  }
  return (
    <div className="tema-perfil">
      <p><strong>Apariencia</strong><br /><span className="small muted">Automático sigue la configuración de tu equipo (en oscuro usa Grafito). Se guarda en tu usuario.</span></p>
      <div className="segmentado" role="radiogroup" aria-label="Apariencia del panel">
        {[['claro', 'Claro', 'sun'], ['oscuro', 'Oscuro', 'moon'], ['azul', 'Azul noche', 'moon-star'], ['auto', 'Automático', 'sun-moon']].map(([k, t, ico]) => (
          <button key={k} type="button" role="radio" data-icono={ico} aria-checked={actual === k} onClick={() => elegir(k)}>{t}</button>
        ))}
      </div>
    </div>
  );
}
