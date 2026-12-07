"""Genera public/iconos.css con los íconos (Lucide, licencia ISC) que usan el panel y las páginas públicas.
Uso: npm i --no-save lucide-static && python3 scripts/generar-iconos.py [ruta a lucide-static/icons]
Solo hay que volver a correrlo si se agrega un ícono nuevo a ICONOS (y a public/iconos.js)."""
import re, sys, pathlib, urllib.parse
RAIZ = pathlib.Path(__file__).resolve().parent.parent
ORIGEN = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else RAIZ / 'node_modules/lucide-static/icons')
ICONOS = '''shield-check log-in log-out door-open door-closed user-plus user-search lock save calendar-x circle-x x check
check-check mail mail-plus send download upload camera image trash-2 plus pencil search eye eye-off refresh-cw
calendar-plus chevron-left chevron-right building-2 key-round circle-user circle-help sparkles copy shield-off
rotate-ccw arrow-left-right calendar database printer ban lock-open filter eraser layout-dashboard
file-chart-column settings sun moon moon-star sun-moon history settings-2 triangle-alert bell
users shield id-card user-check database-zap'''.split()

def interior(nombre):
    svg = (ORIGEN / f'{nombre}.svg').read_text(encoding='utf8')
    svg = re.sub(r'<!--.*?-->', '', svg, flags=re.S)
    cuerpo = re.search(r'<svg[^>]*>(.*)</svg>', svg, re.S).group(1)
    return re.sub(r'\s+', ' ', cuerpo).replace(' />', '/>').strip()

salida = ['/* GENERADO por scripts/generar-iconos.py — no editar a mano. Íconos: Lucide (https://lucide.dev), licencia ISC. */',
          '[data-ico]::after { content: ""; order: -1; flex: none; display: inline-block; width: 1.15em; height: 1.15em; vertical-align: -0.2em;',
          '  background-color: currentColor; -webkit-mask: var(--ico) center / contain no-repeat; mask: var(--ico) center / contain no-repeat; }',
          '.btn[disabled]::after { display: none; }']
for n in ICONOS:
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" '
           f'stroke-linecap="round" stroke-linejoin="round">{interior(n)}</svg>')
    salida.append(f'[data-ico="{n}"] {{ --ico: url("data:image/svg+xml,{urllib.parse.quote(svg, safe=" =:/,.-")}"); }}')
destino = RAIZ / 'public/iconos.css'
destino.write_text('\n'.join(salida) + '\n', encoding='utf8')
print(len(ICONOS), 'íconos ·', destino.stat().st_size, 'bytes')
