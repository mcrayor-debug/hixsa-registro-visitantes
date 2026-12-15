"""Genera panel/src/tema-oscuro.css (temas Oscuro grafito y Azul noche) a partir de public/styles.css y panel/src/panel.css.
Uso: python3 scripts/generar-tema-oscuro.py  (volver a correrlo si cambian los colores de los estilos)."""
import re, colorsys, pathlib
RAIZ = pathlib.Path(__file__).resolve().parent.parent
FUENTES = [RAIZ / 'public/styles.css', RAIZ / 'panel/src/panel.css']
# Partes que conservan sus colores: pie de página corporativo, QR, reporte del correo, logos
EXCLUIR = re.compile(r'pie-|mfa-qr|reporte-marco|qr|logo-chip|pase-|bienvenida|form-area|\.panel\b|\.layout\b|cal-muestra|fortaleza|chip-select|selector-mes-lista li.aria-selected')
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

def oscuro(c, tipo, P):
    (r, g, b), a = a_rgb(c)
    if a < 1:  # transparencias (sombras, velos): se dejan; si son blancas de fondo, se oscurecen
        return f'rgba(255, 255, 255, {min(a, 0.08)})' if tipo == 'fondo' and min(r, g, b) > 240 else c
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    azul_marca = 0.58 <= h <= 0.64 and s > 0.6 and l < 0.5
    if tipo == 'fondo':
        if l >= 0.97: return P['card']
        if l >= 0.9: return P['card2'] if s < 0.2 else hsl(h, min(s, 0.35), P['tinte'])
        if l >= 0.55: return hsl(h, min(s, 0.5), P['medio'])
        if azul_marca or (l < 0.3 and s > 0.3): return P['marca_fondo']   # fondos de color corporativo → neutros
        return c
    if tipo == 'borde':
        if l >= 0.75: return P['borde'] if s < 0.5 else hsl(h, min(s, 0.45), 0.3)   # bordes claros → gris neutro
        if azul_marca: return P['borde_marca']
        return c
    # texto, rellenos y trazos
    if l >= 0.9: return c                                   # texto claro sobre color: se queda
    if azul_marca: return P['texto_marca']                          # títulos y enlaces azules → claros
    if s < 0.25: return P['texto'] if l < 0.35 else P['muted'] # texto oscuro o gris → claro o gris claro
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


GRAFITO = dict(
    nombre='oscuro', page='#111113', card='#1B1B1F', card2='#222226', tinte=0.16, medio=0.26, marca_fondo='#2A2A2E',
    borde='#2C2C30', borde_marca='#5A5A60', texto_marca='#DCE6F5', texto='#ECECEE', muted='#A1A1AA',
    topbar='#0B0B0D', topbar_borde='#26262A', topbar_texto='#F2F2F3', tab='#B8B8BD', tab_on_bg='#ECECEE', tab_on_fg='#111113',
    btn_bg='#ECECEE', btn_fg='#111113', btn_hover='#FFFFFF', sec_bg='#26262A', sec_fg='#ECECEE', sec_borde='#3A3A40',
    input_bg='#151518', input_borde='#34343A', placeholder='#6F6F76', rejilla='#2A2A2E', barras='#4C8DF6',
    velo='rgba(0, 0, 0, 0.7)', texto_sobre_marca='#111113', anillo='rgba(255, 255, 255, 0.35)',
    vars='--hx-navy: #ECECEE; --hx-navy-deep: #FFFFFF; --hx-cyan-soft: #26262A; --hx-ink: #ECECEE; --hx-muted: #A1A1AA; '
         '--hx-line: #2C2C30; --hx-surface: #111113; --hx-white: #1B1B1F; --hx-error: #FF8A80; --hx-success: #5FD08D;')
AZUL = dict(
    nombre='azul', page='#0F1A2B', card='#16233A', card2='#1A2942', tinte=0.2, medio=0.3, marca_fondo='#1F5FD1',
    borde='#24344D', borde_marca='#4A6A9A', texto_marca='#8FB6FF', texto='#E6EDF7', muted='#94A3B8',
    topbar='#0B1422', topbar_borde='#1E2C42', topbar_texto='#F1F5FB', tab='#A9B8CC', tab_on_bg='#1F5FD1', tab_on_fg='#FFFFFF',
    btn_bg='#1F5FD1', btn_fg='#FFFFFF', btn_hover='#2A6FE6', sec_bg='#1E2C42', sec_fg='#E6EDF7', sec_borde='#2E4262',
    input_bg='#122036', input_borde='#2E4262', placeholder='#64748B', rejilla='#24344D', barras='#5B9BFF',
    velo='rgba(3, 8, 18, 0.72)', texto_sobre_marca='#0F1A2B', anillo='rgba(143, 182, 255, 0.45)',
    vars='--hx-navy: #8FB6FF; --hx-navy-deep: #B5CEFF; --hx-cyan-soft: #1E2C42; --hx-ink: #E6EDF7; --hx-muted: #94A3B8; '
         '--hx-line: #24344D; --hx-surface: #0F1A2B; --hx-white: #16233A; --hx-error: #FF8A80; --hx-success: #5FD08D;')

FIJAS = """
/* ---------- Variables y piezas generales ---------- */
{T} {{ color-scheme: dark; {vars} --ring: 0 0 0 3px {anillo}; }}
{T} body {{ background: {page}; color: {texto}; }}
/* Barra superior */
{T} .topbar {{ background: {topbar}; border-bottom: 1px solid {topbar_borde}; }}
{T} .topbar, {T} .topbar-title, {T} .topbar-seccion, {T} .usuario-boton, {T} .hamburguesa, {T} .campana-boton {{ color: {topbar_texto}; }}
{T} .tab {{ color: {tab}; }}
{T} .tab[aria-selected="true"] {{ background: {tab_on_bg}; color: {tab_on_fg}; }}
{T} .usuario-rol {{ color: {muted}; }}
{T} .punto-auditoria {{ box-shadow: 0 0 0 2px {topbar}; }}
/* Tarjetas y ventanas: un escalón sobre el fondo */
{T} .card, {T} .dialog, {T} .usuario-desplegable, {T} .cajon, {T} .barra-inferior {{ background: {card}; border-color: {borde}; }}
{T} .usuario-desplegable button[data-ico]::after, {T} .cajon-item[data-ico]::after, {T} .contrasena-cabeza::after {{ color: {texto_marca}; }}
/* Botones */
{T} .btn:not(.btn-secondary):not(.btn-peligro) {{ background: {btn_bg}; color: {btn_fg}; border-color: {btn_bg}; }}
{T} .btn:not(.btn-secondary):not(.btn-peligro):hover {{ background: {btn_hover}; }}
{T} .btn-secondary {{ background: {sec_bg}; color: {sec_fg}; border-color: {sec_borde}; }}
{T} .btn-secondary:hover {{ background: {sec_borde}; color: {sec_fg}; }}
{T} .chip-btn[aria-pressed="true"], {T} .bit-pestana[aria-selected="true"], {T} .segmentado button[aria-checked="true"] {{ background: {tab_on_bg}; color: {tab_on_fg}; border-color: {tab_on_bg}; }}
{T} .barra-inferior button[aria-current="page"] {{ color: {texto_marca}; background: {sec_bg}; }}
{T} select.chip-select {{ color: {texto}; background-color: {card}; border-color: {sec_borde}; background-image: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394A3B8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\"); }}
{T} select.chip-select[data-activo] {{ color: {tab_on_fg}; background-color: {tab_on_bg}; border-color: {tab_on_bg}; background-image: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\"); }}
{T} select.chip-select option {{ color: {texto}; background: {card}; }}
{T} .selector-mes-lista li[aria-selected="true"] {{ color: {tab_on_fg}; background: {tab_on_bg}; }}
{T} .selector-mes-lista {{ box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5); }}
/* Campos */
{T} input, {T} select, {T} textarea {{ background: {input_bg}; color: {texto}; border-color: {input_borde}; }}
{T} input::placeholder, {T} textarea::placeholder {{ color: {placeholder}; }}
/* Gráficas */
{T} .recharts-cartesian-grid line {{ stroke: {rejilla}; }}
{T} .recharts-text, {T} .recharts-cartesian-axis-tick-value tspan {{ fill: {muted}; }}
{T} .recharts-legend-item-text {{ color: {texto} !important; }}
{T} .recharts-default-tooltip {{ background: {card} !important; border-color: {borde} !important; color: {texto}; }}
{T} [fill="#0047BA"] {{ fill: {barras}; }}
{T} .recharts-sector {{ stroke: {card}; }}
/* Velo detrás de diálogos y menú */
{T} dialog::backdrop, {T} .dialog-fondo, {T} .cajon-fondo {{ background: {velo}; }}
/* Pie de página: se conserva como en claro */
{T} .pie-hixsa {{ --hx-white: #FFFFFF; }}
"""

salida = ['/* GENERADO por scripts/generar-tema-oscuro.py — no editar a mano. Temas: Oscuro (grafito) y Azul noche. */', '']
for P in (GRAFITO, AZUL):
    T = f'html[data-tema="{P["nombre"]}"]'
    salida.append(f'/* ===================== {P["nombre"]} ===================== */')
    for fuente in FUENTES:
        for media, sel, cuerpo in reglas(fuente.read_text(encoding='utf8')):
            if sel.startswith('@') or EXCLUIR.search(sel) or ':root' in sel or sel.strip() in ('html', 'body', '*'): continue
            decl = []
            fondo_navy = 'var(--hx-navy' in cuerpo and 'background' in cuerpo
            for d in cuerpo.split(';'):
                if ':' not in d: continue
                pr, v = [x.strip() for x in d.split(':', 1)]
                if not PROPS.match(pr): continue
                if pr == 'color' and fondo_navy and re.search(r'#fff\b|#FFFFFF|white', v, re.I):
                    decl.append(f'{pr}: {P["texto_sobre_marca"]}'); continue   # fondo de marca → se vuelve claro: su texto blanco pasa a oscuro
                if not COLOR.search(v): continue
                nv = COLOR.sub(lambda m: oscuro(m.group(0), tipo_de(pr), P), v)
                if nv != v: decl.append(f'{pr}: {nv}')
            if not decl: continue
            sels = ', '.join(f'{T} {x.strip()}' for x in sel.split(','))
            bloque = f'{sels} {{ {"; ".join(decl)}; }}'
            salida.append(f'{media} {{ {bloque} }}' if media else bloque)
    salida.append(FIJAS.format(T=T, **P))

destino = RAIZ / 'panel/src/tema-oscuro.css'
destino.write_text('\n'.join(salida) + '\n', encoding='utf8')
print('reglas:', sum(1 for l in salida if l.startswith('html') or l.startswith('@media')), '·', destino.stat().st_size, 'bytes')
