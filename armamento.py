#!/usr/bin/env python3
"""Armamento de todos los vehículos, sacado del datamine público.

* Tanques y barcos: armas montadas (cañones, ametralladoras, lanzadores…) de su archivo de modelo
  (aces.vromfs.bin_u/gamedata/units/tankmodels|ships/<id>.blkx) y sus cargas opcionales
  (torpedos, cargas de profundidad, misiles…).
* Aviones y helicópteros: armas fijas (de flightmodels/<id>.blkx) y las cargas que puede llevar
  (presets de wpcost.blkx) y, en los modernos, las armas que se pueden montar en cada soporte.
* Los nombres salen del archivo de idiomas del juego (units_weaponry.csv) en inglés y español.

Los archivos de modelo se descargan una vez y se guardan en una caché (cache_armamento.json) con
la huella de cada archivo: en las siguientes ejecuciones solo se bajan los que han cambiado.

Salida: docs/datos/armamento.json  ->  {"n": [[en, es], ...], "v": {id: {...}}}
Uso: python armamento.py
"""
import concurrent.futures as cf
import csv
import io
import json
import os
import re
import time
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
CACHE = os.path.join(RAIZ, "cache_armamento.json")
REPO = "gszabi99/War-Thunder-Datamine"
RAW = f"https://raw.githubusercontent.com/{REPO}/master/"
API = f"https://api.github.com/repos/{REPO}/"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"
CARPETAS = {
    "aviacion": "aces.vromfs.bin_u/gamedata/flightmodels",
    "helicopteros": "aces.vromfs.bin_u/gamedata/flightmodels",
    "tierra": "aces.vromfs.bin_u/gamedata/units/tankmodels",
    "costera": "aces.vromfs.bin_u/gamedata/units/ships",
    "flota": "aces.vromfs.bin_u/gamedata/units/ships",
}
IGNORAR = re.compile(r"dummy|countermeasure|flare|chaff|smoke_grenade|_smoke$|fake|null_weapon|sensor|ircm|laser_designator|targeting_pod|_pod_sight", re.I)
VERSION_EXTRACCION = 2
CONTENEDORES = "aces.vromfs.bin_u/gamedata/weapons/containers"
PRESETS_BARCO = {  # nombres de las cargas opcionales de barcos y tanques
    "torpedoes": ("Torpedoes", "Torpedos"), "depth_charges": ("Depth charges", "Cargas de profundidad"),
    "mines": ("Mines", "Minas"), "rockets": ("Rockets", "Cohetes"), "bomb_mortar": ("Bomb mortar", "Mortero antisubmarino"),
    "atgm": ("Anti-tank missiles", "Misiles anticarro"), "aam": ("Air-to-air missiles", "Misiles aire-aire"),
}


def log(*a):
    print(*a, flush=True)


def pedir(url, binario=False, intentos=4, json_api=False):
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            if json_api:
                req.add_header("Accept", "application/vnd.github+json")
                if os.environ.get("GITHUB_TOKEN"):
                    req.add_header("Authorization", f"Bearer {os.environ['GITHUB_TOKEN']}")
            with urllib.request.urlopen(req, timeout=90) as r:
                d = r.read()
            return d if binario else d.decode("utf-8", errors="replace")
        except Exception as e:  # noqa: BLE001
            if getattr(e, "code", None) == 404 or i == intentos - 1:
                raise
            time.sleep(2 + 3 * i)


def arbol(carpeta):
    """{nombre_en_minúsculas: (ruta, sha)} de una carpeta del datamine."""
    padre, nombre = carpeta.rsplit("/", 1)
    listado = json.loads(pedir(API + f"contents/{padre}", json_api=True))
    sha = next(x["sha"] for x in listado if x["name"] == nombre)
    t = json.loads(pedir(API + f"git/trees/{sha}", json_api=True))
    return {x["path"][:-5].lower(): (f"{carpeta}/{x['path']}", x["sha"]) for x in t["tree"] if x["path"].endswith(".blkx")}


# ------------------------------------------------------------------ extracción
def _lista(x):
    return x if isinstance(x, list) else [x] if x else []


def _armas_en(obj, salida):
    """Recoge recursivamente las armas ({"blk": …, "bullets": …}) que haya dentro de obj."""
    if isinstance(obj, dict):
        if isinstance(obj.get("blk"), str) and obj.get("blk"):
            nombre = obj["blk"].split("/")[-1].rsplit(".", 1)[0]
            if not obj.get("dummy") and not IGNORAR.search(nombre):
                b = obj.get("bullets") or 0
                b = sum(x for x in b if isinstance(x, (int, float))) if isinstance(b, list) else b
                salida.append((nombre, int(b) if isinstance(b, (int, float)) else 0))
        for k, v in obj.items():
            if k not in ("turret", "limits", "limitsTable", "gunStabilizer"):
                _armas_en(v, salida)
    elif isinstance(obj, list):
        for x in obj:
            _armas_en(x, salida)


def agrupar(armas):
    g = {}
    for n, b in armas:
        c = g.setdefault(n.lower(), [n, 0, 0])
        c[1] += 1
        c[2] += b
    return list(g.values())


def extraer_modelo(d):
    """De un archivo de modelo: armas montadas y nombres de cargas opcionales."""
    armas = []
    _armas_en(d.get("commonWeapons") or {}, armas)
    # Aviones modernos: el cañón va en el soporte 0 de WeaponSlots
    ws = (d.get("WeaponSlots") or {}).get("WeaponSlot")
    for s in _lista(ws):
        if isinstance(s, dict) and s.get("index") == 0:
            _armas_en(s.get("WeaponPreset"), armas)
    presets = []
    for p in _lista((d.get("weapon_presets") or {}).get("preset")):
        if isinstance(p, dict) and p.get("name") and "default" not in p["name"]:
            presets.append(p["name"])
    return {"a": agrupar(armas), "p": presets, "x": VERSION_EXTRACCION}


def cargas_avion(w):
    """De wpcost: cargas (presets con sum_weapons) y armas montables por soporte."""
    cargas = []
    for nom, p in (w.get("weapons") or {}).items():
        if isinstance(p, dict) and isinstance(p.get("sum_weapons"), dict):
            contenido = [[k, int(v)] for k, v in p["sum_weapons"].items()
                         if isinstance(v, (int, float)) and not IGNORAR.search(k) and not k.startswith("drop_tank")]
            depositos = sum(1 for k in p["sum_weapons"] if k.startswith("drop_tank"))
            if contenido or depositos:
                cargas.append({"n": nom, "w": contenido, "dt": depositos})
    soportes = set()
    for s in _lista(((w.get("weapons") or {}).get("custom_presets") or {}).get("slot")):
        if not isinstance(s, dict):
            continue
        for k, v in s.items():
            if isinstance(v, dict):
                for arma, c in v.items():
                    if isinstance(c, (int, float)) and not IGNORAR.search(arma) and not arma.startswith("drop_tank"):
                        soportes.add(arma)
    return cargas, sorted(soportes)


# ------------------------------------------------------------------ nombres
class Nombres:
    PREFIJOS = ("weapons_", "bombguns_", "rocketguns_", "containers_", "torpedoguns_", "torpedoes_", "mines_", "fuel_tanks_", "gunpods_", "boosters_")

    def __init__(self):
        texto = pedir(RAW + "lang.vromfs.bin_u/lang/units_weaponry.csv")
        self.d = {}
        for fila in csv.reader(io.StringIO(texto), delimiter=";"):
            if len(fila) > 5 and fila[0].startswith("weapons/"):
                self.d[fila[0][8:].lower()] = (fila[1].strip(), fila[5].strip() or fila[1].strip())
        self.tabla, self.indice = [], {}

    def buscar(self, clave):
        k = clave.lower()
        for p in self.PREFIJOS:
            if k.startswith(p):
                k = k[len(p):]
                break
        largo = bool(re.search(r"cannon|machinegun|_gun|howitzer|mortar|launcher", k))
        partes = k.split("_")
        for i in range(len(partes), 0, -1):
            c = "_".join(partes[:i])
            corto, completo = self.d.get(c + "/short"), self.d.get(c)
            elegido = (completo or corto) if largo else (corto or completo)
            if elegido and elegido[0]:
                return elegido
        bonito = re.sub(r"_user_(cannon|machinegun)|_naval|_user|_default", "", clave)
        bonito = bonito.replace("_", " ").strip()
        return (bonito, bonito)

    def id(self, clave):
        n = self.buscar(clave)
        if n not in self.indice:
            self.indice[n] = len(self.tabla)
            self.tabla.append(list(n))
        return self.indice[n]


def resolver_contenedores(claves, cache, arbol_cont):
    """Para cada contenedor ("containers_x") devuelve (arma de dentro, cuántas lleva)."""
    pendientes = []
    for k in claves:
        nombre = k[len("containers_"):].lower()
        info = arbol_cont.get(nombre)
        if info and cache.get("cont:" + nombre, {}).get("sha") != info[1]:
            pendientes.append((nombre, info))

    def bajar(par):
        nombre, (ruta, sha) = par
        try:
            d = json.loads(pedir(RAW + ruta))
            blk = d.get("blk") or ""
            if isinstance(blk, list):
                blk = blk[0] if blk else ""
            dentro = blk.split("/")[-1].rsplit(".", 1)[0]
            return nombre, sha, {"w": dentro, "n": int(d.get("bullets") or 1), "c": "containers/" in blk.lower()}
        except Exception:  # noqa: BLE001
            return nombre, sha, None

    with cf.ThreadPoolExecutor(max_workers=16) as ex:
        for nombre, sha, datos in ex.map(bajar, pendientes):
            if datos:
                cache["cont:" + nombre] = {"sha": sha, "datos": datos}
    return {k[len("containers_"):].lower(): cache.get("cont:" + k[len("containers_"):].lower(), {}).get("datos") for k in claves}


def expandir(clave, n, conts, prof=0):
    """Convierte un contenedor en el arma que lleva dentro (multiplicando la cantidad)."""
    if clave.lower().startswith("containers_") and prof < 3:
        c = conts.get(clave[len("containers_"):].lower())
        if c and c["w"]:
            dentro = ("containers_" + c["w"]) if c["c"] else c["w"]
            return expandir(dentro, n * c["n"], conts, prof + 1)
    return clave, n


def nombre_preset(nombre):
    k = nombre.lower()
    for t, par in PRESETS_BARCO.items():
        if k == t or k.endswith("_" + t) or k.startswith(t):
            return par
    return None


# ------------------------------------------------------------------ principal
def generar(vehiculos=None, wpcost=None):
    if vehiculos is None:
        with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
            vehiculos = json.load(f)["vehiculos"]
    if wpcost is None:
        log("  descargando wpcost…")
        wpcost = json.loads(pedir(RAW + "char.vromfs.bin_u/config/wpcost.blkx"))
    try:
        with open(CACHE, encoding="utf-8") as f:
            cache = json.load(f)
    except (OSError, ValueError):
        cache = {}
    arboles = {c: arbol(c) for c in sorted(set(CARPETAS.values()) | {CONTENEDORES})}
    pendientes = []
    for v in vehiculos:
        carpeta = CARPETAS[v["c"]]
        info = arboles[carpeta].get(v["id"].lower())
        if not info:
            continue
        ruta, sha = info
        c = cache.get(ruta)
        if not c or c.get("sha") != sha or c.get("datos", {}).get("x") != VERSION_EXTRACCION:
            pendientes.append((ruta, sha))
    pendientes = list(dict.fromkeys(pendientes))
    log(f"  armamento: {len(pendientes)} archivos de modelo por descargar (el resto en caché)")

    def bajar(par):
        ruta, sha = par
        try:
            d = json.loads(pedir(RAW + ruta))
            return ruta, sha, extraer_modelo(d)
        except Exception as e:  # noqa: BLE001
            return ruta, sha, None

    hechos = 0
    with cf.ThreadPoolExecutor(max_workers=16) as ex:
        for ruta, sha, datos in ex.map(bajar, pendientes):
            if datos is not None:
                cache[ruta] = {"sha": sha, "datos": datos}
            hechos += 1
            if hechos % 400 == 0:
                log(f"    {hechos}/{len(pendientes)}")
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, separators=(",", ":"))

    # Contenedores que usan las cargas de los aviones
    claves_cont = set()
    for v in vehiculos:
        if v["c"] in ("aviacion", "helicopteros"):
            cargas, soportes = cargas_avion(wpcost.get(v["id"]) or {})
            claves_cont.update(k for cg in cargas for k, _ in cg["w"] if k.lower().startswith("containers_"))
            claves_cont.update(k for k in soportes if k.lower().startswith("containers_"))
    conts = resolver_contenedores(claves_cont, cache, arboles[CONTENEDORES])
    for _ in range(2):  # contenedores con otros contenedores dentro
        mas = {"containers_" + c["w"] for c in conts.values() if c and c["c"]} - claves_cont
        if not mas:
            break
        claves_cont |= mas
        conts.update(resolver_contenedores(mas, cache, arboles[CONTENEDORES]))
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, separators=(",", ":"))
    log(f"  {len(claves_cont)} contenedores resueltos")

    nombres = Nombres()

    def sumar(pares):
        g = {}
        for i, n in pares:
            g[i] = g.get(i, 0) + n
        return [[i, n] for i, n in g.items()]
    salida = {}
    for v in vehiculos:
        info = arboles[CARPETAS[v["c"]]].get(v["id"].lower())
        modelo = cache.get(info[0], {}).get("datos") if info else None
        r = {}
        if modelo:
            if modelo["a"]:
                r["a"] = [[nombres.id(n), m, b] for n, m, b in modelo["a"]]
            if modelo["p"] and v["c"] not in ("aviacion", "helicopteros"):
                ps = []
                for p in modelo["p"]:
                    par = nombre_preset(p)
                    if par:
                        if par not in nombres.indice:
                            nombres.indice[par] = len(nombres.tabla)
                            nombres.tabla.append(list(par))
                        ps.append(nombres.indice[par])
                    else:
                        ps.append(nombres.id(p))
                r["p"] = list(dict.fromkeys(ps))
        if v["c"] in ("aviacion", "helicopteros"):
            cargas, soportes = cargas_avion(wpcost.get(v["id"]) or {})
            fijas = {x[0] for x in r.get("a", [])}
            if cargas:
                r["c"] = []
                for cg in cargas:
                    cont = sumar([(nombres.id(kk), nn) for kk, nn in (expandir(k, n, conts) for k, n in cg["w"])])
                    cont = [x for x in cont if x[0] not in fijas]  # el cañón fijo ya sale arriba
                    if cont or cg["dt"]:
                        r["c"].append(cont + ([[-1, cg["dt"]]] if cg["dt"] else []))
                # quita cargas repetidas
                vistos, unicas = set(), []
                for cg in r["c"]:
                    k = json.dumps(sorted(cg))
                    if k not in vistos:
                        vistos.add(k)
                        unicas.append(cg)
                r["c"] = unicas
                # Un arma que está en todas las cargas (normalmente el cañón) es fija
                if len(unicas) > 1:
                    comunes = set.intersection(*[{x[0] for x in cg if x[0] != -1} for cg in unicas])
                    for c in comunes:
                        n = max(x[1] for cg in unicas for x in cg if x[0] == c)
                        r.setdefault("a", []).append([c, n, 0])
                    r["c"] = [cg for cg in ([x for x in cg if x[0] not in comunes] for cg in unicas) if cg]
                    fijas |= comunes
                if not r["c"]:
                    del r["c"]
            if soportes:
                r["s"] = sorted({nombres.id(expandir(k, 1, conts)[0]) for k in soportes} - fijas)
                if not r["s"]:
                    del r["s"]
        if r:
            salida[v["id"]] = r
    datos = {"n": nombres.tabla, "v": salida}
    ruta = os.path.join(DATOS, "armamento.json")
    nuevo = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    try:
        with open(ruta, encoding="utf-8") as f:
            if f.read() == nuevo:
                log("  armamento sin cambios")
                return
    except OSError:
        pass
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(nuevo)
    log(f"  armamento de {len(salida)} vehículos ({len(nombres.tabla)} armas distintas)")


if __name__ == "__main__":
    generar()
