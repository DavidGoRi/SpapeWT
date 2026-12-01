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
# Carpetas con los archivos de cada arma (con su munición), por orden de prioridad
ARMAS_DIRS = ["aces.vromfs.bin_u/gamedata/weapons/groundmodels_weapons", "aces.vromfs.bin_u/gamedata/weapons/navalmodels_weapons",
              "aces.vromfs.bin_u/gamedata/weapons", "aces.vromfs.bin_u/gamedata/weapons/rocketguns"]
VERSION_MUNICION = 1
# Iconos de munición de la wiki oficial (static.encyclopedia.warthunder.com/gui_skin/<icono>.png)
ICONOS_PROYECTIL = [  # prefijo del tipo -> icono (el primero que coincide)
    ("apds_fs", "apdsfs_tank"), ("apfsds", "apdsfs_tank"), ("apds", "apds_tank"), ("apcr", "apcr_tank"),
    ("apcbc", "apcbc_tank"), ("aphebc", "aphebc_tank"), ("aphe", "aphe_tank"), ("apbc", "apbc_tank"), ("apc_", "apc_tank"),
    ("ap_tank", "ap_tank"), ("heat_fs", "heat_fs_tank"), ("heat_mp", "heat_fs_tank"), ("he_or", "heat_fs_tank"),
    ("heat_grenade", "heat_grenade_tank"), ("heat", "heat_tank"), ("hesh", "hesh_tank"), ("smoke", "smoke_tank"),
    ("shrapnel", "shrapnel_tank"), ("canister", "shrapnel_tank"), ("he_frag_base_fuse", "he_frag_base_fuse_tank"),
    ("he_grenade", "he_grenade_tank"), ("sapcbc", "sapbc_tank"), ("sapbc", "sapbc_tank"), ("sap", "sap_tank"),
    ("atgm", "atgm"), ("sam", "sam"), ("aam", "sam"), ("rocket", "rocket_tank"), ("practice", "practice_tank"),
    ("torpedo", "torpedo"), ("depth", "depth_charge"), ("ac_shell", "ac_shell_tank"), ("he", "he_frag_tank"),
    ("common", "he_frag_tank"), ("special_common", "he_frag_tank"), ("frag", "he_frag_tank"), ("ap", "ap_tank"),
]
BALAS = {"red", "red_green", "red_blue", "red_blue_green", "black", "black_blue", "black_green", "blue", "blue_green",
         "green", "yellow", "yellow_green", "yellow_red"}


def icono_bala(tipo):
    """Icono de una bala de cinta según su tipo: rojo perforante, negro núcleo duro, amarillo explosiva, azul incendiaria, verde trazadora."""
    t = (tipo or "").lower()
    partes = set(t.replace("-", "_").split("_"))
    c = []
    if "apcr" in t or "apds" in t:
        c.append("black")
    elif t.startswith(("ap", "sap")):
        c.append("red")
    explosiva = bool(partes & {"he", "frag", "mine", "hef", "hei", "hefi"}) or t.startswith("he")
    incendiaria = bool(partes & {"i", "api", "hei", "inc", "iai"}) or t.startswith("i_")
    trazadora = bool(partes & {"t", "tracer"}) or t.startswith("t_")
    if explosiva:
        if "red" in c:
            nombre = "yellow_red"
        elif trazadora:
            nombre = "yellow_green"
        else:
            nombre = "yellow"
    else:
        if incendiaria:
            c.append("blue")
        if trazadora:
            c.append("green")
        nombre = "_".join(c) or "red"
    while nombre not in BALAS and "_" in nombre:
        nombre = nombre.rsplit("_", 1)[0]
    return "bullet_gun_" + (nombre if nombre in BALAS else "red")


def icono_proyectil(tipo, calibre, en_cinta):
    t = (tipo or "").lower()
    es_canon = t.endswith("_tank") or t.startswith(("atgm", "sam", "aam", "rocket", "torpedo", "depth", "he_frag_dist", "he_frag_radio"))
    if en_cinta or (not es_canon and (calibre or 0) < 57):
        return icono_bala(t)
    for pre, ico in ICONOS_PROYECTIL:
        if t.startswith(pre):
            return ico
    return "he_frag_tank"


CINTAS = [  # sufijo del nombre de la cinta -> (inglés, español)
    ("ground_targets", ("Ground targets", "Blancos terrestres")), ("ground", ("Ground targets", "Blancos terrestres")),
    ("air_targets", ("Air targets", "Blancos aéreos")), ("armor_targets", ("Armoured targets", "Blancos blindados")),
    ("armored_targets", ("Armoured targets", "Blancos blindados")), ("universal", ("Universal", "Universal")),
    ("fighter", ("Fighters", "Cazas")), ("bomber", ("Bombers", "Bombarderos")), ("stealth", ("Stealth", "Sigilosa")),
    ("tracers", ("Tracers", "Trazadoras")), ("tracer", ("Tracers", "Trazadoras")), ("apit", ("API-T", "API-T")),
    ("apt", ("AP-T", "AP-T")), ("heit", ("HEI-T", "HEI-T")), ("hei", ("HEI", "HEI")), ("api", ("API", "API")),
    ("ap", ("AP", "AP")), ("he", ("HE", "HE")),
]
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
        self.d, self.todo = {}, {}
        for fila in csv.reader(io.StringIO(texto), delimiter=";"):
            if len(fila) > 5:
                par = (fila[1].strip(), fila[5].strip() or fila[1].strip())
                self.todo[fila[0].lower()] = par
                if fila[0].startswith("weapons/"):
                    self.d[fila[0][8:].lower()] = par
        self.tabla, self.indice = [], {}
        try:
            mods = pedir(RAW + "lang.vromfs.bin_u/lang/units_modifications.csv")
            self.mods = {f[0][13:].lower(): (f[1].strip(), f[5].strip() or f[1].strip())
                         for f in csv.reader(io.StringIO(mods), delimiter=";") if len(f) > 5 and f[0].startswith("modification/")}
        except Exception:  # noqa: BLE001
            self.mods = {}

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

    def par_id(self, par):
        if par not in self.indice:
            self.indice[par] = len(self.tabla)
            self.tabla.append(list(par))
        return self.indice[par]

    def proyectil(self, nombre):
        """Nombre de un proyectil (p. ej. 120mm_m829a2 -> M829A2)."""
        k = (nombre or "").lower()
        par = self.todo.get(k) or self.todo.get(k + "/name/short") or self.todo.get(k + "/name")
        if not par or not par[0]:
            bonito = re.sub(r"^\d+(_\d+)?mm_", "", nombre or "?").replace("_", " ").upper()
            par = (bonito, bonito)
        return self.par_id(par)

    def tipo(self, t):
        """Tipo de proyectil: (abreviatura, descripción)."""
        k = (t or "").lower()
        corto = self.todo.get(k + "/name/short")
        largo = self.todo.get(k + "/name")
        if not corto:
            b = k.replace("_tank", "").replace("_", "-").upper()
            corto = (b, b)
        return self.par_id(corto), self.par_id(largo) if largo else -1

    def icono(self, nombre):
        if not hasattr(self, "iconos"):
            self.iconos, self.i_indice = [], {}
        if nombre not in self.i_indice:
            self.i_indice[nombre] = len(self.iconos)
            self.iconos.append(nombre)
        return self.i_indice[nombre]

    def cinta(self, mod):
        """Nombre de una cinta de munición (p. ej. mg131_universal -> Universal)."""
        if mod is None:
            return self.par_id(("Default", "Por defecto"))
        k = mod.lower()
        par = self.mods.get(k + "/short") or self.mods.get(k)
        if not par or not par[0]:
            par = next((v for suf, v in CINTAS if k.endswith("_" + suf)), None)
        if not par:
            b = k.split("_")[-1].upper()
            par = (b, b)
        return self.par_id(par)

    def id(self, clave):
        n = self.buscar(clave)
        if n not in self.indice:
            self.indice[n] = len(self.tabla)
            self.tabla.append(list(n))
        return self.indice[n]


def _proyectil(x):
    if not isinstance(x, dict):
        return None
    cal = x.get("caliber")
    e = x.get("explosiveMass")
    return {
        "n": x.get("bulletName") or "", "t": x.get("bulletType") or "",
        "c": round(cal * 1000, 1) if isinstance(cal, (int, float)) and cal < 1 else cal,
        "v": round(x["speed"]) if isinstance(x.get("speed"), (int, float)) else None,
        "w": round(x["mass"], 3) if isinstance(x.get("mass"), (int, float)) else None,
        "e": round(e, 3) if isinstance(e, (int, float)) and e > 0 else None,
    }


def extraer_arma(d):
    """Munición por defecto y opcional de un arma: [{"m": modificación o None, "b": [proyectiles]}]."""
    opciones = []
    def anadir(mod, bloque):
        balas = [b for b in (_proyectil(x) for x in _lista(bloque)) if b and (b["n"] or b["t"])]
        if balas:
            opciones.append({"m": mod, "b": balas})
    if "bullet" in d:
        anadir(None, d["bullet"])
    elif "rocket" in d:
        anadir(None, d["rocket"])
    for k, v in d.items():
        if isinstance(v, dict) and k not in ("bullet", "rocket") and ("bullet" in v or "rocket" in v):
            anadir(k, v.get("bullet") or v.get("rocket"))
    return {"o": opciones, "x": VERSION_MUNICION}


def resolver_armas(nombres_armas, cache, mapa):
    pendientes = []
    for n in nombres_armas:
        info = mapa.get(n)
        if info and (cache.get("arma:" + n, {}).get("sha") != info[1] or cache["arma:" + n].get("datos", {}).get("x") != VERSION_MUNICION):
            pendientes.append((n, info))
    log(f"  munición: {len(pendientes)} archivos de armas por descargar")

    def bajar(par):
        n, (ruta, sha) = par
        try:
            return n, sha, extraer_arma(json.loads(pedir(RAW + ruta)))
        except Exception:  # noqa: BLE001
            return n, sha, None

    with cf.ThreadPoolExecutor(max_workers=16) as ex:
        for n, sha, datos in ex.map(bajar, pendientes):
            if datos is not None:
                cache["arma:" + n] = {"sha": sha, "datos": datos}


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


def municion(arma, mods, cache, nombres):
    """Munición que puede usar este vehículo con esta arma: [[proyectil, ...], ...] (cada opción puede ser una cinta)."""
    datos = cache.get("arma:" + arma.lower(), {}).get("datos")
    if not datos:
        return None
    salida, vistos = [], set()
    for o in datos["o"]:
        if o["m"] is not None and o["m"] not in mods:
            continue
        opcion = []
        for b in o["b"]:
            uno = lambda x: (x[0] if x else "") if isinstance(x, list) else x
            num = lambda x: uno(x) if isinstance(uno(x), (int, float)) else None
            corto, largo = nombres.tipo(uno(b["t"]))
            icono = icono_proyectil(uno(b["t"]), num(b["c"]), len(o["b"]) > 1)
            opcion.append([nombres.proyectil(uno(b["n"])), corto, largo, num(b["c"]), num(b["v"]), num(b["w"]), num(b["e"]), nombres.icono(icono)])
        clave = json.dumps(opcion)
        if clave not in vistos:
            vistos.add(clave)
            # Las cintas (varios proyectiles) llevan su nombre delante
            salida.append([nombres.cinta(o["m"]) if len(opcion) > 1 else -1, opcion])
    return salida or None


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
    arboles = {c: arbol(c) for c in sorted(set(CARPETAS.values()) | {CONTENEDORES} | set(ARMAS_DIRS))}
    mapa_armas = {}
    for c in reversed(ARMAS_DIRS):  # el primero de la lista tiene prioridad
        mapa_armas.update(arboles[c])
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
    # Munición de todas las armas montadas
    nombres_armas = set()
    for v in vehiculos:
        info = arboles[CARPETAS[v["c"]]].get(v["id"].lower())
        modelo = cache.get(info[0], {}).get("datos") if info else None
        for n, _, _ in (modelo or {}).get("a", []):
            nombres_armas.add(n.lower())
    resolver_armas(nombres_armas, cache, mapa_armas)
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, separators=(",", ":"))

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
                mods = set(((wpcost.get(v["id"]) or {}).get("modifications") or {}).keys())
                r["a"] = []
                for n, m, b in modelo["a"]:
                    fila = [nombres.id(n), m, b]
                    mun = municion(n, mods, cache, nombres)
                    if mun:
                        fila.append(mun)
                    r["a"].append(fila)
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
    datos = {"n": nombres.tabla, "i": getattr(nombres, "iconos", []), "v": salida}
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
