#!/usr/bin/env python3
"""Genera MAPA.md: qué hay en cada archivo de src/ (líneas, primer comentario y funciones principales).

Uso:  python3 mapa.py
Sirve para encontrar rápido dónde está cada cosa sin leer toda la app. Se regenera tras cada cambio.
"""
import pathlib, re

RAIZ = pathlib.Path(__file__).resolve().parent
SRC = RAIZ / 'src'


def resumen(texto):
    m = re.search(r'/\*\s*(.*?)\*/', texto, re.S)
    if not m:
        return ''
    primera = m.group(1).strip().splitlines()[0]
    return re.sub(r'[─═]+', '', primera).strip(' ·-')[:110]


def main():
    nombres = [l.strip() for l in (SRC / 'orden.txt').read_text(encoding='utf-8').splitlines()
               if l.strip() and not l.startswith('#')]
    out = ['# Mapa del código', '',
           'Generado con `python3 mapa.py`. Orden = orden de montaje (`src/orden.txt`).', '',
           '| Archivo | Líneas | De qué trata | Funciones (primeras) |', '|---|---:|---|---|']
    for n in nombres:
        t = (SRC / n).read_text(encoding='utf-8')
        funcs = re.findall(r'^(?:async\s+)?function\s+([A-Za-z0-9_$]+)', t, re.M)
        consts = re.findall(r'^const\s+([A-Z][A-Z0-9_]{2,})\s*=', t, re.M)
        lista = ', '.join(funcs[:8]) + (f' … (+{len(funcs) - 8})' if len(funcs) > 8 else '')
        if not funcs and consts:
            lista = 'datos: ' + ', '.join(consts[:6])
        out.append(f'| `src/{n}` | {t.count(chr(10)) + 1} | {resumen(t) if n.endswith(".js") else ""} | {lista} |')
    (RAIZ / 'MAPA.md').write_text('\n'.join(out) + '\n', encoding='utf-8')
    print('MAPA.md actualizado:', len(nombres), 'archivos')


if __name__ == '__main__':
    main()
