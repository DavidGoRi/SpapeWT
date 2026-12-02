#!/usr/bin/env python3
"""Mapas de War Thunder sacados del datamine (sin descargar las misiones: basta con la lista de archivos).

* Tierra y naval: una carpeta por mapa en mis.vromfs.bin_u/gamedata/missions/cta/<tanks|ships>/<mapa>/,
  con una misión por modo (dom, conq1, bttl…) y plantillas _arcade / _realistic / _hardcore que dicen
  en qué modos de juego (AB / RB / SB) se usa.
* Aire: misiones en cta/planes/<arcade|historical|simulator>/<modo>/<mapa>_<modo>.blkx.
* Nombres en inglés y español: lang.vromfs.bin_u/lang/missions_versus.csv
* Imagen: images.vromfs.bin_u/chapters/<mapa>.png (o images/game_modes_tiles/<mapa>_wide.png)

El BR al que sale cada mapa lo decide el servidor y no está en el datamine.
Salida: docs/datos/mapas.json
"""
import csv
import datetime as dt
import io
import json
import os
import re
import time
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
REPO = "gszabi99/War-Thunder-Datamine"
RAW = f"https://raw.githubusercontent.com/{REPO}/master/"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"
MODOS_AIRE = {"arcade": "AB", "historical": "RB", "simulator": "SB"}
PLANTILLA = {"arcade": "AB", "realistic": "RB", "hardcore": "SB"}


def log(*a):
    print(*a, flush=True)


def pedir(url, api=False):
    for i in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            if api and os.environ.get("GITHUB_TOKEN"):
                req.add_header("Authorization", f"Bearer {os.environ['GITHUB_TOKEN']}")
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except Exception:  # noqa: BLE001
            if i == 2:
                raise
            time.sleep(4)


def arbol(carpeta):
    raiz = json.loads(pedir(f"https://api.github.com/repos/{REPO}/commits/master", api=True))["commit"]["tree"]["sha"]
    t = json.loads(pedir(f"https://api.github.com/repos/{REPO}/git/trees/{raiz}", api=True))
    sha = next(x["sha"] for x in t["tree"] if x["path"] == carpeta)
    return [x for x in json.loads(pedir(f"https://api.github.com/repos/{REPO}/git/trees/{sha}?recursive=1", api=True))["tree"] if x["type"] == "blob"]


def idiomas():
    txt = pedir(RAW + "lang.vromfs.bin_u/lang/missions_versus.csv").decode("utf-8", "replace")
    filas = csv.reader(io.StringIO(txt), delimiter=";")
    cab = next(filas)
    i_en, i_es = cab.index("<English>"), cab.index("<Spanish>")
    d = {}
    for f in filas:
        if len(f) > i_es:
            d[f[0].lower()] = (f[i_en].strip(), (f[i_es] or f[i_en]).strip())
    return d


MODOS_FIJOS = {  # códigos de aire y algunos que el archivo de idiomas no tiene
    "gs": ("Ground Strike", "Ataque a tierra"), "gsn": ("Ground Strike (naval)", "Ataque a tierra (naval)"),
    "ad": ("Air Domination", "Dominación aérea"), "afd": ("Airfield Domination", "Dominación de aeródromos"),
    "afdn": ("Airfield Domination (naval)", "Dominación de aeródromos (naval)"), "afdto": ("Airfield Domination (take-off)", "Dominación de aeródromos (despegue)"),
    "bfd": ("Air Battle", "Batalla aérea"), "bfdn": ("Air Battle (naval)", "Batalla aérea (naval)"), "altbfd": ("Air Battle (alternative)", "Batalla aérea (alternativa)"),
    "bfdfrontline": ("Air Battle (frontline)", "Batalla aérea (frente)"), "bfdec": ("Enduring Confrontation", "Confrontación prolongada"),
    "airbttl": ("Air Battle", "Batalla aérea"), "aconq": ("Air Conquest", "Conquista aérea"),
}


def limpiar(x):
    x = re.sub(r"[^\w\s()#.,'-]", "", x).strip()  # quita corchetes y símbolos del juego (┚…)
    return re.sub(r"\s*(#\s*\d+|\d+)$", "", x.strip().strip("[]").strip()).strip("[] ")


def nombre_modo(codigo, lang):
    """'conq3' -> Conquista; 'dbttla' -> Defensa…"""
    c = codigo.lower()
    if c in MODOS_FIJOS:
        return c, *MODOS_FIJOS[c]
    for k in (c, re.sub(r"\d+$", "", c), re.sub(r"[ab]$", "", re.sub(r"\d+$", "", c)), re.sub(r"\d+$", "", c) + "a"):
        par = lang.get("missions/_" + k)
        if par and par[0]:
            en, es = (limpiar(x) for x in par)
            return k, en, es
    return c, c.upper(), c.upper()


def agrupar_modos(modos):
    g = {}
    for k, x in modos.items():
        if re.fullmatch(r"[A-Z0-9]+", x["es"]):  # código sin nombre en el juego: se omite
            continue
        y = g.setdefault(x["es"], {"k": re.sub(r"\d+$|[ab]$", "", k), "en": x["en"], "es": x["es"], "b": set(), "n": 0})
        y["b"] |= x["b"]
        y["n"] += max(1, x["n"])
    return sorted(({**y, "b": sorted(y["b"], key="AB RB SB".split().index)} for y in g.values()), key=lambda y: y["es"])


def generar():
    lang = idiomas()
    mis = [x["path"] for x in arbol("mis.vromfs.bin_u")]
    imgs = {x["path"] for x in arbol("images.vromfs.bin_u")}
    mapas = {}

    def mapa(clave, cat):
        m = mapas.setdefault((cat, clave), {"id": clave, "c": cat, "modos": {}})
        return m

    for cat, base, pref in (("tierra", "gamedata/missions/cta/tanks/", ""), ("naval", "gamedata/missions/cta/ships/", "n")):
        por_carpeta = {}
        for p in mis:
            if p.startswith(base):
                partes = p[len(base):].split("/")
                if len(partes) == 2 and partes[1].endswith(".blkx"):
                    por_carpeta.setdefault(partes[0], []).append(partes[1][:-5])
        for carpeta, archivos in por_carpeta.items():
            if "newbie" in carpeta or carpeta.startswith(("test", "event")):
                continue
            m = mapa(carpeta, cat)
            for a in archivos:
                if a.startswith("template_") or not a.startswith(carpeta):
                    continue
                cod = re.sub(r"^\d+_", "", a[len(carpeta):].lstrip("_"))
                if not cod or not re.fullmatch(r"[a-z]+\d*[ab]?", cod):
                    continue
                k, en, es = nombre_modo(cod, lang)
                md = m["modos"].setdefault(k, {"en": en, "es": es, "b": set(), "n": 0})
                md["n"] += 1
            # Plantillas: template_<mapa>_<modo>_<arcade|realistic|hardcore>
            for a in archivos:
                mt = re.match(rf"template_{re.escape(carpeta)}_(.+?)_(arcade|realistic|hardcore)$", a)
                if mt:
                    cod = mt.group(1)
                    k, en, es = nombre_modo(cod, lang)
                    md = m["modos"].setdefault(k, {"en": en, "es": es, "b": set(), "n": 0})
                    md["b"].add(PLANTILLA[mt.group(2)])
    base = "gamedata/missions/cta/planes/"
    for p in mis:
        if not p.startswith(base):
            continue
        partes = p[len(base):].split("/")
        if len(partes) != 3 or partes[0] not in MODOS_AIRE:
            continue
        modo, archivo = partes[1], partes[2][:-5]
        nombre = re.sub(r"_norespawn$", "", archivo)
        nombre = re.sub(rf"_{re.escape(modo)}$", "", nombre)
        if nombre == archivo or "template" in nombre:
            continue
        clave = re.sub(r"_\d+$", "", nombre)
        k, en, es = nombre_modo(modo.replace("_", ""), lang)
        md = mapa(clave, "aire")["modos"].setdefault(k, {"en": en, "es": es, "b": set(), "n": 0})
        md["b"].add(MODOS_AIRE[partes[0]])
        md["n"] += 1
    lista = []
    for (cat, clave), m in mapas.items():
        if not m["modos"]:
            continue
        par = lang.get(f"{clave}/name") or lang.get(f"location/{clave}") or lang.get(f"{re.sub(r'^(avg|air)_', '', clave)}/name")
        en, es = par if par and par[0] else (clave.replace("_", " ").title(),) * 2
        img = next((i for i in (f"chapters/{clave}.png", f"images/game_modes_tiles/{clave}_wide.png", f"chapters/{re.sub(r'_(snow|winter|summer|night)$', '', clave)}.png") if i in imgs), None)
        lista.append({
            "id": clave, "c": cat, "en": en, "es": es,
            "img": RAW + "images.vromfs.bin_u/" + img if img else None,
            "modos": agrupar_modos(m["modos"]),
        })
    lista.sort(key=lambda x: (x["c"], x["es"].lower()))
    ruta = os.path.join(DATOS, "mapas.json")
    datos = {"actualizado": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"), "mapas": lista}
    try:
        with open(ruta, encoding="utf-8") as f:
            viejo = json.load(f)
        if viejo.get("mapas") == lista:
            log("  mapas sin cambios")
            return
    except (OSError, ValueError):
        pass
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))
    log(f"  {len(lista)} mapas ({', '.join(f'{c}: {sum(1 for x in lista if x[chr(99)] == c)}' for c in ('tierra', 'aire', 'naval'))})")


if __name__ == "__main__":
    generar()
