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
import concurrent.futures as cf
import math
import time
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
REPO = "gszabi99/War-Thunder-Datamine"
RAW = f"https://raw.githubusercontent.com/{REPO}/master/"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"
MODOS_AIRE = {"arcade": "AB", "historical": "RB", "simulator": "SB"}
PLANTILLA = {"arcade": "AB", "realistic": "RB", "hardcore": "SB"}
# Solo los modos de las batallas aleatorias normales (el usuario pidió quitar Columna, Ruptura y los de eventos)
PERMITIDOS = re.compile(r"^n?(dom|conq|bttl)\d*$")
QUITAR = type("Quitar", (), {"match": staticmethod(lambda cod: not PERMITIDOS.match(cod))})()
AIRE_QUITAR = {"aconq"}
CACHE = os.path.join(RAIZ, "cache_mapas.json")
IMAGENES = os.path.join(DATOS, "mapas")
VERSION_GEO = 8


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


# ------------------------------------------------------------------ planos (zonas, bases y límites)
def _pos(tm):
    return [round(tm[3][0], 1), round(tm[3][2], 1)]


def _largo(v):
    return math.sqrt(sum(c * c for c in v))


def tipo_batalla(nombre):
    """AB / RB / SB según el nombre: _arcade, _realistic, _hardcore o los cortos _Ab, _Rb, _Sb (captureZone_Rb01)."""
    n = nombre.lower()
    for k, b in PLANTILLA.items():
        if f"_{k}" in n or n.endswith(k):
            return b
    m = re.search(r"(?:^|_)(ab|rb|sb)(?=\d|_|$)", n)
    return {"ab": "AB", "rb": "RB", "sb": "SB"}[m.group(1)] if m else None


def extraer_geo(d, aire=False):
    """De una misión o plantilla: límites (cajas 'battle'), zonas de captura, salidas de cada equipo
    y, en aire, los objetivos (bases y aeródromos) de cada equipo."""
    res = []
    for nombre, a in (d.get("areas") or {}).items():
        if not isinstance(a, dict) or not isinstance(a.get("tm"), list) or len(a["tm"]) < 4:
            continue
        n = nombre.lower()
        t = (a.get("type") or "").lower()
        tm = a["tm"]
        bt = tipo_batalla(n)
        eq = "1" if re.search(r"(^|_)t1(_|$)", n) else "2" if re.search(r"(^|_)t2(_|$)", n) else None
        if aire:
            if "exit" in n or "spectator" in n:
                continue
            if "capture" in n and t in ("cylinder", "sphere"):
                num = re.findall(r"(\d+)", n)
                res.append(["c", bt, *_pos(tm), round(min(_largo(tm[0]), 9000)), int(num[-1]) if num else 0])
            elif eq and re.search(r"bomb_area|bomb_zone|bombing_zone|defend_point|attack_point|airfield|(^|_)base", n) and not re.search(r"aaa|_point_\d", n):
                res.append(["o" + eq, bt, *_pos(tm), round(min(max(_largo(tm[0]), 150), 3000)) if t != "point" else 300])
            elif eq and "spawn" in n:
                res.append(["s" + eq, bt, *_pos(tm)])
            continue
        if "battle" in n and "area" in n.replace("battlearea", "battle_area") and t == "box":
            ang = round(math.degrees(math.atan2(tm[0][2], tm[0][0])), 1)
            res.append(["a", bt, *_pos(tm), round(_largo(tm[0])), round(_largo(tm[2])), ang])
        elif ("capture" in n or re.match(r"briefing_(zone|point)_?\d", n)) and not re.search(r"effect|spawn|rearm|exit|marker|icon", n):
            r = _largo(tm[0]) if t in ("cylinder", "sphere", "point") else 40
            num = re.findall(r"(\d+)", n)
            res.append(["c", bt, *_pos(tm), round(min(max(r, 10), 400)), int(num[-1]) if num else 0])
        elif "spawn" in n and not re.search(r"air|heli|plane|bomber|fighter|aaa", n):
            if eq:
                res.append(["s" + eq, bt, *_pos(tm)])
    return res


def unicos(pts, dist):
    """Quita los puntos repetidos (a menos de `dist` metros de otro ya guardado)."""
    out = []
    for q in pts:
        if all((q[0] - o[0]) ** 2 + (q[1] - o[1]) ** 2 > dist * dist for o in out):
            out.append(q)
    return out


def combinar(geos, bts, aire=False):
    """Agrupa los elementos por tipo de batalla; los que no dicen de cuál valen para todas."""
    out = {}
    orden = {"AB": ["AB", None], "RB": ["RB", "SB", None], "SB": ["SB", "RB", None]}

    def elegir(tipo, bt):
        for b in orden[bt]:
            x = [g for g in geos if g[0] == tipo and g[1] == b]
            if x:
                return x
        return []
    for bt in bts:
        cajas = elegir("a", bt)
        caja = max(cajas, key=lambda g: g[4] * g[5]) if cajas else None
        todas = [g[2:] for g in elegir("c", bt)]
        caps = unicos(todas, max(60, min(c[2] for c in todas) * 1.5) if todas else 60)
        bases = {}
        for eq in ("s1", "s2", "o1", "o2"):
            bases[eq] = unicos([g[2:] for g in elegir(eq, bt)], 600 if aire else 30)[:24]
        if caja or caps or bases["s1"] or bases["o1"]:
            out[bt] = {"a": caja[2:] if caja else None, "c": caps[:12], "s1": [q[:2] for q in bases["s1"]], "s2": [q[:2] for q in bases["s2"]]}
            if bases["o1"] or bases["o2"]:
                out[bt]["o1"], out[bt]["o2"] = bases["o1"], bases["o2"]
    return out


def leer_cache():
    try:
        with open(CACHE, encoding="utf-8") as f:
            c = json.load(f)
            return c if c.get("v") == VERSION_GEO else {"v": VERSION_GEO}
    except (OSError, ValueError):
        return {"v": VERSION_GEO}


def bajar_varios(rutas_sha, cache, extraer, prefijo=""):
    pend = [(r, sha) for r, sha in rutas_sha if cache.get(r, {}).get("sha") != sha]
    def uno(par):
        r, sha = par
        try:
            return r, sha, extraer(json.loads(pedir(RAW + prefijo + r)))
        except Exception:  # noqa: BLE001
            return r, sha, None
    with cf.ThreadPoolExecutor(max_workers=16) as ex:
        for r, sha, d in ex.map(uno, pend):
            if d is not None:
                cache[r] = {"sha": sha, "d": d}
    return len(pend)


def info_mision(d, aire=False):
    ms = ((d.get("mission_settings") or {}).get("mission") or {})
    nivel = (ms.get("level") or "").split("/")[-1].rsplit(".", 1)[0]
    imp = (d.get("imports") or {}).get("import_record") or []
    imp = imp if isinstance(imp, list) else [imp]
    if aire:
        lim = [x["file"] for x in imp if isinstance(x, dict) and isinstance(x.get("file"), str) and "/cta/planes/" in x["file"].lower()]
    else:
        lim = [x["file"] for x in imp if isinstance(x, dict) and isinstance(x.get("file"), str) and "battlearea" in x["file"].lower() and "exclude" not in x["file"].lower()]
    return {"lv": nivel, "g": extraer_geo(d, aire), "im": lim}


def info_mision_aire(d):
    return info_mision(d, True)


def info_nivel(d):
    r = lambda x: [round(v) for v in x] if isinstance(x, list) else None
    return {"t": [*(r(d.get("tankMapCoord0")) or []), *(r(d.get("tankMapCoord1")) or [])] or None,
            "m": [*(r(d.get("mapCoord0")) or []), *(r(d.get("mapCoord1")) or [])] or None,
            "cm": (d.get("customLevelMap") or "").rstrip("*") or None}


def nombre_variante(cod, lang):
    par = lang.get("missions/_" + cod.lower())
    if par and par[0]:
        f = lambda x: re.sub(r"[^\w\s()#.,'-]", "", x).strip()
        return f(par[0]), f(par[1])
    k, en, es = nombre_modo(cod, lang)
    n = re.search(r"(\d+)$", cod)
    return (f"{en} #{n.group(1)}", f"{es} #{n.group(1)}") if n else (en, es)


def prefijo_misiones(carpeta, archivos):
    """Prefijo de las misiones de una carpeta. Casi siempre es el nombre de la carpeta, pero no siempre:
    avg_rheinland_snow/rheinland_snow_dom (Christmas Cologne), poland_fields/poland_02_dom, sinai_sands/sinai_02_*…"""
    nombres = [a for a in archivos if not a.startswith("template_")]
    if any(a.startswith(carpeta) for a in nombres):
        return carpeta
    cand = {}
    for a in nombres:
        mt = re.match(r"^(.+)_n?(?:dom|conq|bttl)\d*[ab]?$", a)
        if mt:
            cand[mt.group(1)] = cand.get(mt.group(1), 0) + 1
    return max(cand, key=cand.get) if cand else carpeta


def generar():
    lang = idiomas()
    arbol_mis = arbol("mis.vromfs.bin_u")
    sha_mis = {x["path"]: x["sha"] for x in arbol_mis}
    mis = list(sha_mis)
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
            pre = m["_pref"] = prefijo_misiones(carpeta, archivos)
            for a in archivos:
                if a.startswith("template_") or not a.startswith(pre):
                    continue
                cod = re.sub(r"^\d+_", "", a[len(pre):].lstrip("_"))
                if not cod or not re.fullmatch(r"[a-z]+\d*[ab]?", cod) or QUITAR.match(cod):  # Columna/convoy y Ruptura: no se muestran
                    continue
                k, en, es = nombre_modo(cod, lang)
                md = m["modos"].setdefault(k, {"en": en, "es": es, "b": set(), "n": 0})
                md["n"] += 1
            # Plantillas: template_<mapa>_<modo>_<arcade|realistic|hardcore>
            for a in archivos:
                mt = re.match(rf"template_{re.escape(pre)}_(.+?)_(arcade|realistic|hardcore)$", a)
                if mt and not QUITAR.match(mt.group(1)):
                    cod = mt.group(1)
                    k, en, es = nombre_modo(cod, lang)
                    md = m["modos"].setdefault(k, {"en": en, "es": es, "b": set(), "n": 0})
                    md["b"].add(PLANTILLA[mt.group(2)])
    # ---- planos de cada variante (tierra y naval)
    cache = leer_cache()
    misiones = {}  # (cat, carpeta) -> [(cod, ruta, [plantillas (bt, ruta)])]
    for cat, base in (("tierra", "gamedata/missions/cta/tanks/"), ("naval", "gamedata/missions/cta/ships/")):
        for (c2, carpeta), m in mapas.items():
            if c2 != cat:
                continue
            archivos = [p for p in mis if p.startswith(f"{base}{carpeta}/") and p.count("/") == base.count("/") + 1]
            lista_v = []
            pre = m.get("_pref") or carpeta
            for p in archivos:
                a = p.rsplit("/", 1)[1][:-5]
                if a.startswith("template_") or not a.startswith(pre):
                    continue
                cod = re.sub(r"^\d+_", "", a[len(pre):].lstrip("_"))
                if not cod or not re.fullmatch(r"[a-z]+\d*[ab]?", cod) or QUITAR.match(cod):  # Columna/convoy y Ruptura: no se muestran
                    continue
                plant = []
                for q in archivos:
                    mt = re.match(rf"template_{re.escape(pre)}_{re.escape(cod)}_(arcade|realistic|hardcore)$", q.rsplit("/", 1)[1][:-5])
                    if mt:
                        plant.append((PLANTILLA[mt.group(1)], q))
                lista_v.append((cod, p, plant))
            misiones[(cat, carpeta)] = lista_v
    rutas = {(p, sha_mis[p]) for vs in misiones.values() for _, p, pl in vs for p in [p] + [q for _, q in pl]}
    n = bajar_varios(sorted(rutas), cache, info_mision, "mis.vromfs.bin_u/")
    log(f"  mapas: {n} misiones descargadas (el resto en caché)")
    # Límites de la zona de combate importados (battleareas/template_<mapa>_<modo>_battleareas[_realistic|_hardcore])
    sha_min = {k.lower(): (k, v) for k, v in sha_mis.items()}
    rutas_imp = set()
    for vs in misiones.values():
        for _, p, _ in vs:
            for f in (cache.get(p, {}).get("d") or {}).get("im", []):
                q = sha_min.get(f.lower().replace(".blk", ".blkx"))
                if q:
                    rutas_imp.add(q)
    bajar_varios(sorted(rutas_imp), cache, info_mision, "mis.vromfs.bin_u/")
    niveles = {cache.get(p, {}).get("d", {}).get("lv") for vs in misiones.values() for _, p, _ in vs} - {None, ""}
    try:
        arbol_aces = {x["path"]: x["sha"] for x in arbol("aces.vromfs.bin_u") if x["path"].startswith("levels/")}
    except Exception as e:  # noqa: BLE001
        log(f"  sin niveles: {e}")
        arbol_aces = {}
    rutas_lv = [(f"aces.vromfs.bin_u/levels/{lv}.blkx", arbol_aces.get(f"levels/{lv}.blkx")) for lv in niveles if f"levels/{lv}.blkx" in arbol_aces]
    bajar_varios(rutas_lv, cache, info_nivel)
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, separators=(",", ":"))
    try:
        with open(os.path.join(IMAGENES, "indice.json"), encoding="utf-8") as f:
            texturas = json.load(f)
    except (OSError, ValueError):
        texturas = {}
    for (cat, carpeta), vs in misiones.items():
        m = mapas[(cat, carpeta)]
        variantes, lv = [], None
        for cod, p, plant in sorted(vs):
            info = cache.get(p, {}).get("d") or {}
            lv = lv or info.get("lv")
            geos = list(info.get("g", []))
            for f in info.get("im", []):
                q = sha_min.get(f.lower().replace(".blk", ".blkx"))
                if q:
                    bt_f = tipo_batalla(f.rsplit("/", 1)[-1].rsplit(".", 1)[0])
                    geos += [[g[0], g[1] or bt_f, *g[2:]] for g in (cache.get(q[0], {}).get("d") or {}).get("g", []) if g[0] == "a"]
            for bt, q in plant:
                geos += [[g[0], bt, *g[2:]] for g in (cache.get(q, {}).get("d") or {}).get("g", [])]
            bts = sorted({bt for bt, _ in plant} | {g[1] for g in geos if g[1]} or {"AB", "RB", "SB"}, key="AB RB SB".split().index)
            plano = combinar(geos, bts)
            if plano:
                en, es = nombre_variante(cod, lang)
                if not re.fullmatch(r"[A-Z0-9 #]+", es):
                    variantes.append({"k": p.rsplit("/", 1)[1][:-5], "en": en, "es": es, "g": plano})
        # Variantes con el mismo nombre (mozdok_dom y mozdok_02_dom): se numeran
        cuenta = {}
        for v in variantes:
            cuenta[v["es"]] = cuenta.get(v["es"], 0) + 1
        vistos = {}
        for v in variantes:
            if cuenta[v["es"]] > 1:
                vistos[v["es"]] = vistos.get(v["es"], 0) + 1
                v["en"], v["es"] = f'{v["en"]} ({vistos[v["es"]]})', f'{v["es"]} ({vistos[v["es"]]})'
        m["lv"] = lv
        nv = cache.get(f"aces.vromfs.bin_u/levels/{lv}.blkx", {}).get("d") or {}
        tex = next((x for x in (f"{lv}_tankmap", f"{lv}_map", nv.get("cm")) if x and x in texturas), None)
        m["tex"] = tex
        m["co"] = (nv.get("t") if tex and tex.endswith("_tankmap") else nv.get("m")) if tex else None
        m["va"] = variantes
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
        if k in AIRE_QUITAR:
            continue
        md = mapa(clave, "aire")["modos"].setdefault(k, {"en": en, "es": es, "b": set(), "n": 0})
        md["b"].add(MODOS_AIRE[partes[0]])
        md["n"] += 1
        mapa(clave, "aire").setdefault("_arch", []).append((MODOS_AIRE[partes[0]], k, en, es, p))
    # ---- planos de aire: una variante por modo, con cada tipo de batalla en el que se juega
    rutas_a = sorted({(x[4], sha_mis[x[4]]) for (c2, _), m in mapas.items() if c2 == "aire" for x in m.get("_arch", [])})
    n = bajar_varios(rutas_a, cache, info_mision_aire, "mis.vromfs.bin_u/")
    log(f"  mapas de aire: {n} misiones descargadas (el resto en caché)")
    rutas_pa = set()
    for (c2, _), m in mapas.items():
        if c2 == "aire":
            for x in m.get("_arch", []):
                for f in (cache.get(x[4], {}).get("d") or {}).get("im", []):
                    q = sha_min.get(f.lower().replace(".blk", ".blkx"))
                    if q:
                        rutas_pa.add(q)
    n = bajar_varios(sorted(rutas_pa), cache, info_mision_aire, "mis.vromfs.bin_u/")
    log(f"  mapas de aire: {n} partes importadas descargadas")
    niv_a = {cache.get(x[4], {}).get("d", {}).get("lv") for (c2, _), m in mapas.items() if c2 == "aire" for x in m.get("_arch", [])} - {None, ""}
    bajar_varios([(f"aces.vromfs.bin_u/levels/{lv}.blkx", arbol_aces.get(f"levels/{lv}.blkx")) for lv in niv_a if f"levels/{lv}.blkx" in arbol_aces], cache, info_nivel)
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, separators=(",", ":"))
    for (c2, clave), m in mapas.items():
        if c2 != "aire":
            continue
        por_modo, lv = {}, None
        for bt, k, en, es, ruta in m.pop("_arch", []):
            info = cache.get(ruta, {}).get("d") or {}
            lv = lv or info.get("lv")
            geos = list(info.get("g", []))
            for f in info.get("im", []):
                q = sha_min.get(f.lower().replace(".blk", ".blkx"))
                if q:
                    geos += (cache.get(q[0], {}).get("d") or {}).get("g", [])
            plano = combinar([[g[0], bt, *g[2:]] for g in geos], [bt], aire=True).get(bt)
            if plano and not re.fullmatch(r"[A-Z0-9 #]+", es):
                v = por_modo.setdefault(k, {"k": f"{clave}_{k}", "en": en, "es": es, "g": {}})
                if bt not in v["g"] or len(plano["c"]) + len(plano.get("o1", [])) > len(v["g"][bt]["c"]) + len(v["g"][bt].get("o1", [])):
                    v["g"][bt] = plano
        nv = cache.get(f"aces.vromfs.bin_u/levels/{lv}.blkx", {}).get("d") or {}
        tex = next((x for x in (nv.get("cm"), f"{lv}_map") if x and x in texturas), None)
        if tex:
            m["tex"], m["co"], m["lv"] = tex, nv.get("m"), lv
        m["va"] = sorted(por_modo.values(), key=lambda v: v["es"]) if tex and nv.get("m") else []
    try:
        with open(os.path.join(IMAGENES, "indice.json"), encoding="utf-8") as f:
            texturas = json.load(f)
    except (OSError, ValueError):
        texturas = {}
    lista = []
    for (cat, clave), m in mapas.items():
        if not m["modos"]:
            continue
        if cat == "aire" and not m.get("tex"):
            base_n = re.sub(r"^(air|avg|arcade)_|_(frontline|generic|ec|bfd|winter|snow)$", "", clave)
            m["tex"] = next((x for x in (f"{clave}_map", f"air_{base_n}_map", f"arcade_{base_n}_map", f"avg_{base_n}_map", f"{base_n}_map") if x in texturas), None)
        pre = m.get("_pref") if m.get("_pref") not in (None, clave) else None
        par = (pre and lang.get(f"{pre}/name")) or lang.get(f"{clave}/name") or lang.get(f"location/{clave}") or lang.get(f"{re.sub(r'^(avg|air)_', '', clave)}/name")
        if not (par and par[0]) and pre:
            continue  # carpeta con prefijo distinto y sin nombre en el juego (Norway 02, Poland Snow Fields): aún sin usar
        en, es = par if par and par[0] else (clave.replace("_", " ").title(),) * 2
        img = next((i for i in (f"chapters/{clave}.png", f"chapters/{m.get('_pref')}.png", f"images/game_modes_tiles/{clave}_wide.png", f"chapters/{re.sub(r'_(snow|winter|summer|night)$', '', clave)}.png") if i in imgs), None)
        lista.append({
            "id": clave, "c": cat, "en": en, "es": es,
            "img": RAW + "images.vromfs.bin_u/" + img if img else None,
            "tex": m.get("tex"), "co": m.get("co"), "va": m.get("va") or [],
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
