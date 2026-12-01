"""Genera panel/src/tema-oscuro.css a partir de public/styles.css y panel/src/panel.css.
Uso: python3 scripts/generar-tema-oscuro.py  (volver a correrlo si cambian los colores de los estilos)."""
import re, colorsys, pathlib
RAIZ = pathlib.Path(__file__).resolve().parent.parent
FUENTES = [RAIZ / 'public/styles.css', RAIZ / 'panel/src/panel.css']
PREFIJO = 'html[data-tema="oscuro"]'
# Partes que conservan sus colores: pie de página corporativo, QR, reporte del correo, logos
EXCLUIR = re.compile(r'pie-|mfa-qr|reporte-marco|qr|logo-chip|pase-|bienvenida|form-area|\.panel\b|\.layout\b|cal-muestra|fortaleza')
PROPS = re.compile(r'^(color|background|background-color|border|border-(top|right|bottom|left)(-color)?|border-color|outline(-color)?|fill|stroke|box-shadow)$')
COLOR = re.compile(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)')

def a_rgb(c):
    c = c.strip()
    if c.startswith('#'):
        h = c[1:]
        if len(h) in (3, 4): h = ''.join(x * 2 for x in h[:3])
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)), 1.0
    n = [float(x) for x in re.findall(r'[\d.]+', c)]
    return (int(n[0]), int(n[1]), int(n[2])), (n[3] if len(n) > 3 else 1.0)
def hx(r, g, b): return '#%02X%02X%02X' % (round(r), round(g), round(b))
def hsl(h, s, l):
    r, g, b = colorsys.hls_to_rgb(h, l, s); return hx(r * 255, g * 255, b * 255)

def oscuro(c, tipo):
    (r, g, b), a = a_rgb(c)
    if a < 1:  # transparencias (sombras, velos): se dejan; si son blancas de fondo, se oscurecen
        return f'rgba(255, 255, 255, {min(a, 0.08)})' if tipo == 'fondo' and min(r, g, b) > 240 else c
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    azul_marca = 0.58 <= h <= 0.64 and s > 0.6 and l < 0.5
    if tipo == 'fondo':
        if l >= 0.97: return '#151517'
        if l >= 0.9: return '#1C1C1F' if s < 0.2 else hsl(h, min(s, 0.35), 0.15)
        if l >= 0.55: return hsl(h, min(s, 0.5), 0.26)
        if azul_marca or (l < 0.3 and s > 0.3): return '#2A2A2E'   # fondos de color corporativo → neutros
        return c
    if tipo == 'borde':
        if l >= 0.75: return '#2E2E33' if s < 0.5 else hsl(h, min(s, 0.45), 0.3)   # bordes claros → gris neutro
        if azul_marca: return '#5A5A60'
        return c
    # texto, rellenos y trazos
    if l >= 0.9: return c                                   # texto claro sobre color: se queda
    if azul_marca: return '#DCE6F5'                          # títulos y enlaces azules → claros
    if s < 0.25: return '#E8E8EA' if l < 0.35 else '#A1A1A8' # texto oscuro o gris → claro o gris claro
    return hsl(h, min(s, 0.85), max(l, 0.72))                # rojo, verde, ámbar: versiones luminosas

def tipo_de(prop):
    if prop.startswith('background') or prop == 'box-shadow': return 'fondo'
    if prop.startswith('border') or prop.startswith('outline'): return 'borde'
    return 'texto'

def reglas(css, media=None):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S); i = 0
    while True:
        j = css.find('{', i)
        if j < 0: return
        sel = css[i:j].strip()
        if sel.startswith('@media'):
            prof, k = 1, j + 1
            while prof:
                prof += {'{': 1, '}': -1}.get(css[k], 0); k += 1
            yield from reglas(css[j + 1:k - 1], sel); i = k; continue
        k = css.find('}', j); yield media, sel, css[j + 1:k]; i = k + 1

salida = ['/* GENERADO por scripts/generar-tema-oscuro.py — no editar a mano. */', '']
for fuente in FUENTES:
    for media, sel, cuerpo in reglas(fuente.read_text(encoding='utf8')):
        if sel.startswith('@') or EXCLUIR.search(sel) or ':root' in sel or sel.strip() in ('html', 'body', '*'): continue
        decl = []
        fondo_navy = 'var(--hx-navy' in cuerpo and 'background' in cuerpo
        for d in cuerpo.split(';'):
            if ':' not in d: continue
            p, v = [x.strip() for x in d.split(':', 1)]
            if not PROPS.match(p): continue
            if p == 'color' and fondo_navy and re.search(r'#fff\b|#FFFFFF|white', v, re.I):
                decl.append(f'{p}: #0A0A0A'); continue   # fondo azul → se vuelve claro: su texto blanco pasa a oscuro
            if not COLOR.search(v): continue
            nv = COLOR.sub(lambda m: oscuro(m.group(0), tipo_de(p)), v)
            if nv != v: decl.append(f'{p}: {nv}')
        if not decl: continue
        sels = ', '.join(f'{PREFIJO} {s.strip()}' for s in sel.split(','))
        bloque = f'{sels} {{ {"; ".join(decl)}; }}'
        salida.append(f'{media} {{ {bloque} }}' if media else bloque)

salida.append('''
/* ---------- Variables y piezas generales ---------- */
html[data-tema="oscuro"] {
  color-scheme: dark;
  --hx-navy: #E8E8EA; --hx-navy-deep: #FFFFFF; --hx-cyan-soft: #1F1F23;
  --hx-ink: #E8E8EA; --hx-muted: #A1A1A8; --hx-line: #2E2E33;
  --hx-surface: #0A0A0A; --hx-white: #151517;
  --hx-error: #FF8A80; --hx-success: #5FD08D;
  --ring: 0 0 0 3px rgba(255, 255, 255, 0.35);
}
html[data-tema="oscuro"] body { background: #0A0A0A; color: #E8E8EA; }
/* Barra superior negra con texto blanco; pestaña activa en blanco */
html[data-tema="oscuro"] .topbar { background: #000000; border-bottom: 1px solid #222225; }
html[data-tema="oscuro"] .topbar, html[data-tema="oscuro"] .topbar-title, html[data-tema="oscuro"] .topbar-seccion,
html[data-tema="oscuro"] .usuario-boton, html[data-tema="oscuro"] .hamburguesa, html[data-tema="oscuro"] .campana-boton { color: #F2F2F3; }
html[data-tema="oscuro"] .tab { color: #B8B8BD; }
html[data-tema="oscuro"] .tab[aria-selected="true"] { background: #E8E8EA; color: #0A0A0A; }
html[data-tema="oscuro"] .usuario-rol { color: #8E8E94; }
html[data-tema="oscuro"] .punto-auditoria { box-shadow: 0 0 0 2px #000000; }
/* Botones neutros */
html[data-tema="oscuro"] .btn:not(.btn-secondary):not(.btn-peligro) { background: #E8E8EA; color: #0A0A0A; border-color: #E8E8EA; }
html[data-tema="oscuro"] .btn:not(.btn-secondary):not(.btn-peligro):hover { background: #FFFFFF; }
html[data-tema="oscuro"] .btn-secondary { background: transparent; color: #E8E8EA; border-color: #4A4A50; }
html[data-tema="oscuro"] .chip-btn[aria-pressed="true"], html[data-tema="oscuro"] .bit-pestana[aria-selected="true"] { background: #E8E8EA; color: #0A0A0A; border-color: #E8E8EA; }
/* Campos */
html[data-tema="oscuro"] input, html[data-tema="oscuro"] select, html[data-tema="oscuro"] textarea { background: #0F0F11; color: #E8E8EA; border-color: #3A3A3F; }
html[data-tema="oscuro"] input::placeholder, html[data-tema="oscuro"] textarea::placeholder { color: #6F6F76; }
/* Gráficas: rejilla, ejes, leyendas y azul de las barras más luminoso */
html[data-tema="oscuro"] .recharts-cartesian-grid line { stroke: #2A2A2E; }
html[data-tema="oscuro"] .recharts-text, html[data-tema="oscuro"] .recharts-cartesian-axis-tick-value tspan { fill: #A1A1A8; }
html[data-tema="oscuro"] .recharts-legend-item-text { color: #D0D0D4 !important; }
html[data-tema="oscuro"] .recharts-default-tooltip { background: #151517 !important; border-color: #2E2E33 !important; color: #E8E8EA; }
html[data-tema="oscuro"] [fill="#0047BA"] { fill: #4C8DF6; }
html[data-tema="oscuro"] .recharts-sector { stroke: #151517; }
/* Fondo detrás de los diálogos: negro translúcido */
html[data-tema="oscuro"] dialog::backdrop, html[data-tema="oscuro"] .dialog-fondo, html[data-tema="oscuro"] .cajon-fondo { background: rgba(0, 0, 0, 0.7); }
/* Pie de página e imágenes de pase: se conservan como en claro */
html[data-tema="oscuro"] .pie-hixsa { --hx-white: #FFFFFF; }
''')
destino = RAIZ / 'panel/src/tema-oscuro.css'
destino.write_text('\n'.join(salida) + '\n', encoding='utf8')
print('reglas oscuras:', sum(1 for l in salida if l.startswith('html') or l.startswith('@media')), '·', destino.stat().st_size, 'bytes')
