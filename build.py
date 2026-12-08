#!/usr/bin/env python3
"""Monta la app: junta los archivos de src/ en el orden de src/orden.txt y escribe dist/contabilidad_aplo.html,
la app que usa el usuario (un único archivo HTML que se abre con doble clic en el navegador).

Uso:  python3 build.py
"""
import pathlib, sys, hashlib

RAIZ = pathlib.Path(__file__).resolve().parent
SRC = RAIZ / 'src'
SALIDA = RAIZ / 'dist' / 'contabilidad_aplo.html'


def piezas():
    for linea in (SRC / 'orden.txt').read_text(encoding='utf-8').splitlines():
        linea = linea.strip()
        if linea and not linea.startswith('#'):
            yield linea


def montar():
    nombres = list(piezas())
    faltan = [n for n in nombres if not (SRC / n).is_file()]
    if faltan:
        sys.exit('Faltan archivos listados en src/orden.txt: ' + ', '.join(faltan))
    sobran = sorted(str(p.relative_to(SRC)) for p in SRC.rglob('*')
                    if p.is_file() and p.name != 'orden.txt' and str(p.relative_to(SRC)) not in nombres)
    if sobran:
        sys.exit('Hay archivos en src/ que no están en src/orden.txt: ' + ', '.join(sobran))
    datos = b''.join((SRC / n).read_bytes() for n in nombres)
    SALIDA.parent.mkdir(exist_ok=True)
    SALIDA.write_bytes(datos)
    return datos, len(nombres)


def revision():
    import re
    t = (SRC / 'nucleo' / 'estado_y_guardado.js').read_text(encoding='utf-8')
    return re.search(r"AP_VER='rev(\d+)'", t).group(1)


if __name__ == '__main__':
    datos, n = montar()
    print(f'dist/{SALIDA.name} montado con {n} piezas · {len(datos):,} bytes · sha256 {hashlib.sha256(datos).hexdigest()[:16]}')
    print(f'Nombre para entregarlo (Drive del usuario): «Contabilidad APLO · Rev. {revision()}.html»')
