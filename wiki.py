"""Datos de la wiki oficial (wiki.warthunder.com) que no están en el datamine:

* penetración de cada proyectil y cada cinta a 10, 100, 500, 1000, 1500 y 2000 m,
* estadísticas e icono de cada bomba, cohete, misil, torpedo o depósito.

Solo se descarga el mínimo de páginas de vehículos que cubre todas las armas (muchos comparten
cañón), despacio y con caché (cache_wiki.json): cada página se vuelve a leer como mucho cada 30 días
o cuando cambia el vehículo en el datamine.
"""
import concurrent.futures as cf
import datetime as dt
import html
import json
import os
import re
import time
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(RAIZ, "cache_wiki.json")
URL = "https://wiki.warthunder.com/unit/{}"
UA = "Mozilla/5.0 (SpapeWT; uso personal; https://github.com/DavidGoRi/SpapeWT)"
DIAS = 30
MAX_POR_EJECUCION = 1500


def log(*a):
    print(*a, flush=True)


def normal(s):
    return re.sub(r"[^a-z0-9]", "", html.unescape(s or "").lower())


def normal_titulo(t):
    """Título de un arma sin cantidad ni posición: "2 × Turret — 13 mm MG 131 machine gun (coaxial)" -> "13mmmg131machinegun"."""
    t = html.unescape(t or "")
    t = re.sub(r"^\s*\d+\s*[×x]\s*", "", t)
    t = re.sub(r"^\s*(Turret|Torreta|Tourelle)\s*[—–-]\s*", "", t, flags=re.I)
    t = re.sub(r"^\s*\d+\s*[×x]\s*", "", t)
    t = re.sub(r"\(.*?\)", "", t)
    return normal(t)


def _texto(fragmento):
    t = re.sub(r'data-feature-popover="[^"]*"', "", fragmento)
    t = re.sub(r"<svg.*?</svg>", "", t, flags=re.S)
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", html.unescape(t)).strip()


def _num(s):
    s = s.replace(",", "").strip()
    try:
        return float(s) if "." in s else int(s)
    except ValueError:
        return None


def analizar(h):
    """Devuelve {"w": [[arma, [[munición, tipo, [pen x6]], ...]], ...], "o": {nombre: {...}}}."""
    armas = []
    # Cada arma: título y, después, sus tablas de munición
    for m in re.finditer(r'<span class="game-unit_weapon-title">(.*?)</span>(.*?)(?=<span class="game-unit_weapon-title">|<div id="(?:modifications|economy)"|$)', h, re.S):
        titulo = _texto(m.group(1))
        filas = []
        for tabla in re.findall(r'<table class="game-unit_belt-list">(.*?)</table>', m.group(2), re.S):
            cuerpo = tabla.split("<tbody>", 1)[-1]
            for tr in re.findall(r"<tr>(.*?)</tr>", cuerpo, re.S):
                celdas = re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)
                if len(celdas) < 3:
                    continue
                nombre, tipo = _texto(celdas[0]), _texto(celdas[1])
                pens = [_num(_texto(c)) for c in celdas[2:8]]
                filas.append([nombre, tipo, pens])
        if titulo and filas:
            armas.append([titulo, filas])
    # Bombas, cohetes, misiles…: filas con ventana de estadísticas + masa + icono
    ordnance = {}
    for m in re.finditer(r'<tr><td><button class="underline-dotted[^"]*" data-feature-popover="([^"]*)">(.*?)</button></td>(.*?)</tr>', h, re.S):
        pop = html.unescape(m.group(1))
        nombre = _texto(m.group(2))
        resto = m.group(3)
        stats = [[_texto(a), _texto(b) if _texto(b) else ("✓" if "check" in b else "✗" if "x-circle" in b else "")]
                 for a, b in re.findall(r'game-unit_chars-header[^>]*>(.*?)</div>\s*<div class="game-unit_chars-value"[^>]*>(.*?)</div>', pop, re.S)]
        icono = re.search(r"gui_skin/([a-z0-9_]+)\.png", resto)
        masa = re.search(r"<td>([\d.,]+\s*(?:kg|lbs?))</td>", resto)
        if nombre and (stats or icono):
            ordnance[normal(nombre)] = {"n": nombre, "i": icono.group(1) if icono else None, "m": masa.group(1) if masa else None, "s": stats}
    return {"w": armas, "o": ordnance}


def pedir(vid):
    for i in range(3):
        try:
            req = urllib.request.Request(URL.format(vid), headers={"User-Agent": UA, "Accept-Language": "en"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8", errors="replace")
        except Exception as e:  # noqa: BLE001
            if getattr(e, "code", None) == 404:
                return None
            time.sleep(4 + 6 * i)
    return None


def cargar_cache():
    try:
        with open(CACHE, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def guardar_cache(cache):
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, separators=(",", ":"))


def elegir_paginas(necesidades, cache, huellas):
    """Cobertura mínima: necesidades = {vid: set(claves)}. Devuelve las páginas que hay que (re)leer."""
    hoy = dt.date.today()
    vigente = lambda vid: vid in cache and cache[vid].get("h") == huellas.get(vid) and \
        (hoy - dt.date.fromisoformat(cache[vid]["t"])).days < DIAS
    cubierto = set()
    for vid, c in cache.items():
        if vigente(vid):
            cubierto |= necesidades.get(vid, set())
    falta = set().union(*necesidades.values()) - cubierto if necesidades else set()
    elegidas = []
    candidatos = {v: s & falta for v, s in necesidades.items() if s & falta}
    while falta and candidatos:
        vid = max(candidatos, key=lambda v: (len(candidatos[v]), v in cache))
        nuevo = candidatos.pop(vid)
        if not nuevo:
            break
        elegidas.append(vid)
        falta -= nuevo
        for v in list(candidatos):
            candidatos[v] -= nuevo
            if not candidatos[v]:
                del candidatos[v]
    return elegidas


def actualizar(necesidades, huellas):
    cache = cargar_cache()
    paginas = elegir_paginas(necesidades, cache, huellas)[:MAX_POR_EJECUCION]
    log(f"  wiki: {len(paginas)} páginas por leer (el resto en caché)")
    hechas = 0

    def una(vid):
        h = pedir(vid)
        time.sleep(0.3)
        return vid, (analizar(h) if h else None)

    with cf.ThreadPoolExecutor(max_workers=4) as ex:
        for vid, datos in ex.map(una, paginas):
            if datos is not None:
                cache[vid] = {"t": dt.date.today().isoformat(), "h": huellas.get(vid), "d": datos}
            hechas += 1
            if hechas % 200 == 0:
                log(f"    {hechas}/{len(paginas)}")
                guardar_cache(cache)
    guardar_cache(cache)
    # Índices globales: penetración por (arma, munición) y datos de cada arma lanzable
    pen, orden = {}, {}
    for vid, c in cache.items():
        for titulo, filas in c.get("d", {}).get("w", []):
            for nombre, tipo, pens in filas:
                pen.setdefault((normal_titulo(titulo), normal(nombre), ""), pens)
                # "40 mm AP" -> también "AP" (algunos proyectiles llevan el calibre delante)
                corto = re.sub(r"^[\d.,]+\s*mm\s+", "", nombre)
                if corto != nombre:
                    pen.setdefault((normal_titulo(titulo), normal(corto), ""), pens)
        for k, o in c.get("d", {}).get("o", {}).items():
            orden.setdefault(k, o)
    return pen, orden
