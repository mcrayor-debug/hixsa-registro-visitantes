import { useEffect, useState } from 'react';
import { puede } from '../lib/permisos.js';
import Proteccion from './Proteccion.jsx';
import Usuarios from './config/Usuarios.jsx';
import Roles from './config/Roles.jsx';
import Empresas from './config/Empresas.jsx';
import Anfitriones from './config/Anfitriones.jsx';
import Visitantes from './config/Visitantes.jsx';
import Datos from './config/Datos.jsx';
import Correos from './config/Correos.jsx';
import Bitacora from './config/Bitacora.jsx';
import Calendario from './config/Calendario.jsx';
import Respaldos from './config/Respaldos.jsx';

// Ícono de cada apartado (v4.3.4)
const ICONOS_APARTADO = { usuarios: 'users', roles: 'shield', empresas: 'building-2', anfitriones: 'id-card', visitantes: 'user-check', datos: 'database-zap', correos: 'mail', calendario: 'calendar', respaldos: 'database', bitacora: 'history' };
const APARTADOS = [
  ['usuarios', 'Usuarios', 'config_usuarios'],
  ['roles', 'Roles', 'config_roles'],
  ['empresas', 'Empresas', 'config_empresas'],
  ['anfitriones', 'Anfitriones', 'config_anfitriones'],
  ['visitantes', 'Visitantes', 'config_visitantes'],
  ['datos', 'Importar y depurar', 'config_visitantes'],
  ['correos', 'Correos y avisos', 'config_correos'],
  ['calendario', 'Calendario laboral', 'config_correos'],
  ['respaldos', 'Respaldos', 'config_roles'],
  ['bitacora', 'Bitácora', 'config_bitacora'],
];

export default function Configuracion({ perfil, config, empresas, recargar }) {
  const visibles = APARTADOS.filter(([, , permiso]) => puede(perfil, permiso));
  const [apartado, setApartado] = useState(visibles[0]?.[0]);
  const [menu, setMenu] = useState(false);
  const actual = visibles.find(([id]) => id === apartado);
  useEffect(() => {
    if (!menu) return undefined;
    const tecla = (e) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [menu]);
  function elegir(id) { setApartado(id); setMenu(false); }
  // v4.3.5: apartados a la izquierda. Escritorio: menú lateral; tableta: solo íconos; celular: botón que abre el menú
  return (
    <div className="config">
      <button type="button" className="config-menu-boton" data-icono={actual ? ICONOS_APARTADO[actual[0]] : 'settings'} aria-expanded={menu} aria-controls="config-nav" onClick={() => setMenu(true)}>
        {actual?.[1] ?? 'Apartados'} <span aria-hidden="true">▾</span>
      </button>
      {menu && <div className="config-nav-fondo" aria-hidden="true" onClick={() => setMenu(false)} />}
      <nav id="config-nav" className={`config-nav${menu ? ' abierto' : ''}`} aria-label="Apartados de configuración">
        <div className="config-nav-cabeza"><strong>Apartados</strong><button type="button" aria-label="Cerrar apartados" onClick={() => setMenu(false)}>×</button></div>
        {visibles.map(([id, texto]) => (
          <button key={id} type="button" className="config-item" data-icono={ICONOS_APARTADO[id]} title={texto} aria-current={apartado === id ? 'page' : undefined}
            onClick={() => elegir(id)}><span className="config-item-texto">{texto}</span></button>
        ))}
      </nav>
      <div className="config-contenido">
      <Proteccion key={apartado} nombre={`configuracion/${apartado}`}>
      {apartado === 'usuarios' && <Usuarios perfil={perfil} />}
      {apartado === 'roles' && <Roles />}
      {apartado === 'empresas' && <Empresas config={config} empresas={empresas} recargar={recargar} />}
      {apartado === 'anfitriones' && <Anfitriones empresas={empresas} />}
      {apartado === 'visitantes' && <Visitantes empresas={empresas} />}
      {apartado === 'datos' && <Datos perfil={perfil} />}
      {apartado === 'correos' && <Correos recargar={recargar} perfil={perfil} />}
      {apartado === 'calendario' && <Calendario esAdmin={['superadmin', 'admin'].includes(perfil?.rol)} />}
      {apartado === 'respaldos' && <Respaldos />}
      {apartado === 'bitacora' && <Bitacora />}
      </Proteccion>
      </div>
    </div>
  );
}
