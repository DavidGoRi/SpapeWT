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
IGNORAR = re.compile(r"dummy|countermeasure|flare|chaff|smoke_grenade|_smoke$|fake|null_weapon|sensor|ircm|laser_designator|targeting_pod|_pod_sight|payloadguns|jato|booster|sepr_tank|^equipment_", re.I)
VERSION_EXTRACCION = 3
CONTENEDORES = "aces.vromfs.bin_u/gamedata/weapons/containers"
# Carpetas con los archivos de cada arma (con su munición), por orden de prioridad
ARMAS_DIRS = ["aces.vromfs.bin_u/gamedata/weapons/groundmodels_weapons", "aces.vromfs.bin_u/gamedata/weapons/navalmodels_weapons",
              "aces.vromfs.bin_u/gamedata/weapons", "aces.vromfs.bin_u/gamedata/weapons/rocketguns"]
VERSION_MUNICION = 2
PRESETS = "aces.vromfs.bin_u/gamedata/flightmodels/weaponpresets"


def extraer_preset(d):
    """Armas de un archivo de carga (weaponpresets/<carga>.blkx): {clave_con_prefijo: cantidad}."""
    cuenta = {}
    def recorrer(o):
        if isinstance(o, dict):
            blk = o.get("blk")
            if isinstance(blk, str) and blk and not o.get("dummy"):
                b = blk.lower().replace("\\", "/")
                nombre = b.split("/")[-1].rsplit(".", 1)[0]
                if "/bombguns/" in b:
                    pre = "bombguns_"
                elif "/rocketguns/" in b:
                    pre = "rocketguns_"
                elif "/containers/" in b:
                    pre = "containers_"
                elif "/torpedoes/" in b or "/torpedoguns/" in b:
                    pre = "torpedoguns_"
                elif "drop_tank" in b or "/fuel_tanks/" in b:
                    pre = "drop_tank_"
                else:
                    pre = "weapons_"
                k = pre + nombre
                if not IGNORAR.search(k):
                    if pre == "weapons_":
                        n = 1  # armas de tubo: una por montaje (las balas no son la cantidad)
                    else:
                        bl = o.get("bullets") or 1
                        n = int(bl) if isinstance(bl, (int, float)) else 1
                    cuenta[k] = cuenta.get(k, 0) + n
            for v in o.values():
                recorrer(v)
        elif isinstance(o, list):
            for x in o:
                recorrer(x)
    recorrer(d)
    return cuenta


LANZABLES = {  # prefijo de la clave del arma -> carpeta del datamine
    "bombguns_": "aces.vromfs.bin_u/gamedata/weapons/bombguns",
    "rocketguns_": "aces.vromfs.bin_u/gamedata/weapons/rocketguns",
    "torpedoguns_": "aces.vromfs.bin_u/gamedata/weapons/torpedoes",
}


def extraer_lanzable(d):
    """Estadísticas básicas de una bomba, cohete, misil o torpedo del datamine."""
    for k in ("bomb", "rocket", "torpedo"):
        if k in d:
            x = d[k][0] if isinstance(d[k], list) else d[k]
            if not isinstance(x, dict):
                continue
            guiado = None
            for g in ("guidance", "guidanceType"):
                if g in x:
                    gd = x[g]
                    guiado = (gd.get("guidanceType") if isinstance(gd, dict) else gd) or "?"
            if not guiado and any(c in x for c in ("irSeeker", "radarSeeker", "opticalSeeker", "beamRider", "semiActiveRadar")):
                guiado = "guided"
            num = lambda v: v if isinstance(v, (int, float)) else None
            return {"k": k, "m": num(x.get("mass")), "e": num(x.get("explosiveMass")), "t": x.get("explosiveType"),
                    "c": num(x.get("caliber")), "v": num(x.get("maxSpeed") or x.get("speed")), "r": num(x.get("maxDistance") or x.get("distToLive")),
                    "g": guiado if isinstance(guiado, str) else None, "x": 1}
    return None


def stats_lanzable(d):
    st = []
    if d.get("m"):
        st.append(["Projectile Mass", f"{round(d['m'], 1):g} kg"])
    if d.get("t"):
        st.append(["Explosive Type", d["t"].replace("_", "/").upper()])
    if d.get("e"):
        st.append(["Explosive Mass", f"{round(d['e'], 2):g} kg"])
    if d.get("g"):
        st.append(["Guidance", d["g"].replace("_", " ")])
    if d.get("v") and d["k"] != "bomb":
        st.append(["Maximum speed", f"{round(d['v'])} m/s"])
    if d.get("r") and d["k"] != "bomb":
        st.append(["Range", f"{d['r'] / 1000:.1f} km"])
    return st


def icono_lanzable(clave, d):
    if not d and re.search(r"cannon|machinegun|_gun|mg_?\d|_mg|browning|hispano|an_m\d|berezin|shvak|mk_?108|gsh", clave, re.I):
        return "machine_gun"
    k = (d or {}).get("k") or ("bomb" if clave.startswith("bombguns_") else "rocket")
    if k == "bomb":
        return "bombs_large" if (d or {}).get("m", 0) and d["m"] >= 400 else "bombs_middle"
    if k == "torpedo":
        return "torpedo"
    if (d or {}).get("g"):
        return "missile_type_f_air_to_air" if re.search(r"aim|r_?\d|aa|sidewinder|sparrow|mica|magic|iris|asraam|python|shafrir", clave, re.I) else "atgm"
    return "nar_ap_middle"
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
    ("air_targets", ("Air targets", "Blancos aéreos")), ("armor_targets", ("Armored targets", "Blancos blindados")),
    ("armored_targets", ("Armored targets", "Blancos blindados")), ("universal", ("Universal", "Universal")),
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


_TREES = {}


def _tree(sha):
    if sha not in _TREES:
        _TREES[sha] = json.loads(pedir(API + f"git/trees/{sha}", json_api=True))["tree"]
    return _TREES[sha]


def arbol(carpeta):
    """{nombre_en_minúsculas: (ruta, sha)} de una carpeta del datamine."""
    if "raiz" not in _TREES:
        _TREES["raiz"] = json.loads(pedir(API + "commits/master", json_api=True))["commit"]["tree"]["sha"]
    sha = _TREES["raiz"]
    for parte in carpeta.split("/"):
        sha = next(x["sha"] for x in _tree(sha) if x["path"] == parte and x["type"] == "tree")
    t = {"tree": _tree(sha)}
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
    presets, archivos = [], {}
    for p in _lista((d.get("weapon_presets") or {}).get("preset")):
        if isinstance(p, dict) and p.get("name"):
            if "default" not in p["name"]:
                presets.append(p["name"])
            if isinstance(p.get("blk"), str):
                archivos[p["name"].lower()] = p["blk"].split("/")[-1].rsplit(".", 1)[0].lower()
    res = {"a": agrupar(armas), "p": presets, "pp": archivos, "x": VERSION_EXTRACCION}
    m = movilidad(d)
    if m:
        res["m"] = m
    tor = torreta(d)
    if tor:
        res["tor"] = tor
    return res


def torreta(d):
    """Tanques: [giro horizontal °/s, vertical °/s, depresión °, elevación °] del cañón principal."""
    if not isinstance(d.get("VehiclePhys"), dict):
        return None
    for w in _lista((d.get("commonWeapons") or {}).get("Weapon")):
        if not isinstance(w, dict) or not isinstance(w.get("limits"), dict):
            continue
        pitch = w["limits"].get("pitch") or [0, 0]
        yaw = w["limits"].get("yaw") or [0, 0]
        if not w.get("speedYaw") and not w.get("speedPitch"):
            continue
        r = lambda x: round(x, 1) if isinstance(x, (int, float)) else None
        sy = w.get("speedYaw") if (yaw[1] - yaw[0]) > 1 else None
        return [r(sy), r(w.get("speedPitch")), r(pitch[0]), r(pitch[1]), r(yaw[1] - yaw[0])]
    return None


def movilidad(d):
    """Tanques: [caballos, toneladas, velocidad máx. adelante, velocidad máx. atrás] (km/h) de VehiclePhys."""
    vp = d.get("VehiclePhys")
    if not isinstance(vp, dict):
        return None
    try:
        hp = float((vp.get("engine") or {}).get("horsePowers") or 0)
        rpm = float((vp.get("engine") or {}).get("maxRPM") or 0)
        masa = float((vp.get("Mass") or {}).get("TakeOff") or (vp.get("Mass") or {}).get("Empty") or 0) / 1000
        mec = vp.get("mechanics") or {}
        rel = (mec.get("gearRatios") or {}).get("ratio") or []
        rel = rel if isinstance(rel, list) else [rel]
        r = float(mec.get("driveGearRadius") or 0)
        k = float(mec.get("mainGearRatio") or 1) * float(mec.get("sideGearRatio") or 1)
        vel = lambda g: round(rpm / (abs(g) * k) * 2 * 3.14159265 * r * 60 / 1000, 1) if g else None
        adelante = [g for g in rel if isinstance(g, (int, float)) and g > 0]
        atras = [g for g in rel if isinstance(g, (int, float)) and g < 0]
        if not hp or not masa:
            return None
        return [round(hp), round(masa, 1), vel(min(adelante)) if adelante and r else None, vel(max(atras)) if atras and r else None]
    except (TypeError, ValueError, ZeroDivisionError):
        return None


def cargas_avion(w, presets=None):
    """De wpcost: cargas (presets con sum_weapons, o leídas de su archivo) y armas montables por soporte."""
    cargas = []
    for nom, p in (w.get("weapons") or {}).items():
        if not isinstance(p, dict):
            continue
        suma = p.get("sum_weapons") if isinstance(p.get("sum_weapons"), dict) else (presets or {}).get(nom.lower())
        if isinstance(suma, dict) and (isinstance(p.get("sum_weapons"), dict) or "weaponmask" in p or "totalBombRocketMass" in p or nom.lower() in (presets or {})):
            contenido = [[k, int(v)] for k, v in suma.items()
                         if isinstance(v, (int, float)) and not IGNORAR.search(k) and not k.startswith("drop_tank")]
            depositos = sum(1 for k in suma if k.startswith("drop_tank"))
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
                if not hasattr(self, "completo"):
                    self.completo = {}
                self.completo.setdefault(elegido, (completo or corto)[0])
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
        "cx": round(x["Cx"], 4) if isinstance(x.get("Cx"), (int, float)) else None,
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
    f, rt = d.get("shotFreq"), d.get("reloadTime")
    return {"o": opciones, "x": VERSION_MUNICION,
            "f": f if isinstance(f, (int, float)) else None, "rt": rt if isinstance(rt, (int, float)) else None}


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
    # Arma de cinta (ametralladoras y cañones automáticos): cada opción es una cinta con nombre
    de_cinta = any(len(o["b"]) > 1 for o in datos["o"])
    for o in datos["o"]:
        if o["m"] is not None and o["m"] not in mods:
            continue
        opcion = []
        for b in o["b"]:
            uno = lambda x: (x[0] if x else "") if isinstance(x, list) else x
            num = lambda x: uno(x) if isinstance(uno(x), (int, float)) else None
            corto, largo = nombres.tipo(uno(b["t"]))
            icono = icono_proyectil(uno(b["t"]), num(b["c"]), len(o["b"]) > 1)
            opcion.append([nombres.proyectil(uno(b["n"])), corto, largo, num(b["c"]), num(b["v"]), num(b["w"]), num(b["e"]), nombres.icono(icono), num(b.get("cx"))])
        clave = json.dumps(opcion)
        if clave not in vistos:
            vistos.add(clave)
            # Las cintas (varios proyectiles) llevan su nombre delante
            salida.append([nombres.cinta(o["m"]) if (len(opcion) > 1 or de_cinta) else -1, opcion])
    return salida or None


# ------------------------------------------------------------------ principal
def generar(vehiculos=None, wpcost=None):
    if vehiculos is None:
        with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
            vehiculos = json.load(f)["vehiculos"]
        from vehiculos_util import completar
        completar(vehiculos)
    if wpcost is None:
        log("  descargando wpcost…")
        wpcost = json.loads(pedir(RAW + "char.vromfs.bin_u/config/wpcost.blkx"))
    try:
        with open(CACHE, encoding="utf-8") as f:
            cache = json.load(f)
    except (OSError, ValueError):
        cache = {}
    arboles = {c: arbol(c) for c in sorted(set(CARPETAS.values()) | {CONTENEDORES} | set(ARMAS_DIRS) | set(LANZABLES.values()))}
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
        if not c or c.get("sha") != sha or c.get("datos", {}).get("x") != VERSION_EXTRACCION or (v["c"] == "tierra" and (("m" not in c.get("datos", {}) and not c.get("sin_m")) or ("tor" not in c.get("datos", {}) and not c.get("sin_tor")))):
            pendientes.append((ruta, sha))
    pendientes = list(dict.fromkeys(pendientes))
    log(f"  armamento: {len(pendientes)} archivos de modelo por descargar (el resto en caché)")

    def bajar(par):
        ruta, sha = par
        try:
            d = json.loads(pedir(RAW + ruta))
            return ruta, sha, extraer_modelo(d)
        except Exception:  # noqa: BLE001
            return ruta, sha, None

    hechos = 0
    with cf.ThreadPoolExecutor(max_workers=16) as ex:
        for ruta, sha, datos in ex.map(bajar, pendientes):
            if datos is not None:
                cache[ruta] = {"sha": sha, "datos": datos}
                if "tankmodels" in ruta and "m" not in datos:
                    cache[ruta]["sin_m"] = True  # no se vuelve a bajar cada vez
                if "tankmodels" in ruta and "tor" not in datos:
                    cache[ruta]["sin_tor"] = True
            hechos += 1
            if hechos % 400 == 0:
                log(f"    {hechos}/{len(pendientes)}")
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, separators=(",", ":"))

    # Cargas sin lista de armas en wpcost: se leen de su archivo
    arbol_presets = arbol(PRESETS)
    pend_p = []
    archivo_de = {}  # vehículo -> {carga: archivo}
    for v in vehiculos:
        if v["c"] in ("aviacion", "helicopteros"):
            info_m = arboles[CARPETAS[v["c"]]].get(v["id"].lower())
            modelo = cache.get(info_m[0], {}).get("datos", {}) if info_m else {}
            mapa = modelo.get("pp", {})
            archivo_de[v["id"]] = mapa
            for nom, p in ((wpcost.get(v["id"]) or {}).get("weapons") or {}).items():
                if isinstance(p, dict) and "sum_weapons" not in p:
                    arch = mapa.get(nom.lower(), nom.lower())
                    info = arbol_presets.get(arch)
                    if info and cache.get("preset:" + arch, {}).get("sha") != info[1]:
                        pend_p.append((arch, info))
    pend_p = list(dict.fromkeys(pend_p))
    log(f"  {len(pend_p)} archivos de carga por descargar")
    def bajar_p(t):
        nom, (ruta, sha) = t
        try:
            return nom, sha, extraer_preset(json.loads(pedir(RAW + ruta)))
        except Exception:  # noqa: BLE001
            return nom, sha, None
    with cf.ThreadPoolExecutor(max_workers=16) as ex:
        for nom, sha, d in ex.map(bajar_p, pend_p):
            if d is not None:
                cache["preset:" + nom] = {"sha": sha, "datos": d}
    por_archivo = {k[7:]: v["datos"] for k, v in cache.items() if k.startswith("preset:")}
    def presets_de(vid):
        """{nombre de carga: armas} para un vehículo, usando el archivo de cada carga."""
        mapa = archivo_de.get(vid, {})
        res = {}
        for nom in ((wpcost.get(vid) or {}).get("weapons") or {}):
            arch = mapa.get(nom.lower(), nom.lower())
            if arch in por_archivo:
                res[nom.lower()] = por_archivo[arch]
        return res

    # Contenedores que usan las cargas de los aviones
    claves_cont = set()
    for v in vehiculos:
        if v["c"] in ("aviacion", "helicopteros"):
            cargas, soportes = cargas_avion(wpcost.get(v["id"]) or {}, presets_de(v["id"]))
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
    claves_lanz = {}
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
            cargas, soportes = cargas_avion(wpcost.get(v["id"]) or {}, presets_de(v["id"]))
            fijas = {x[0] for x in r.get("a", [])}
            if cargas:
                r["c"] = []
                for cg in cargas:
                    pares = [expandir(k, n, conts) for k, n in cg["w"]]
                    for kk, _ in pares:
                        claves_lanz.setdefault(nombres.id(kk), kk)
                    cont = sumar([(nombres.id(kk), nn) for kk, nn in pares])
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
                    # Solo cañones y ametralladoras pasan a "armas montadas"; las bombas y cohetes siguen siendo carga
                    comunes = {c for c in comunes if claves_lanz.get(c, "").lower().startswith("weapons_")
                               or re.search(r"cannon|machine gun|cañón|ametralladora", " ".join(nombres.tabla[c]), re.I)}
                    for c in comunes:
                        n = max(x[1] for cg in unicas for x in cg if x[0] == c)
                        r.setdefault("a", []).append([c, n, 0])
                    r["c"] = [cg for cg in ([x for x in cg if x[0] not in comunes] for cg in unicas) if cg]
                    fijas |= comunes
                if not r["c"]:
                    del r["c"]
            if soportes:
                for k in soportes:
                    kk = expandir(k, 1, conts)[0]
                    claves_lanz.setdefault(nombres.id(kk), kk)
                r["s"] = sorted({nombres.id(expandir(k, 1, conts)[0]) for k in soportes} - fijas)
                if not r["s"]:
                    del r["s"]
        if r:
            salida[v["id"]] = r
    # ---- Penetración y estadísticas de la wiki oficial
    ordn = {}
    try:
        import wiki
        def nt(t):  # título de arma sin "(coaxial)", etc.
            return wiki.normal_titulo(t)
        titulo_en = lambda i: getattr(nombres, "completo", {}).get(tuple(nombres.tabla[i]), nombres.tabla[i][0])
        necesidades, huellas = {}, {}
        for v in vehiculos:
            r = salida.get(v["id"])
            info = arboles[CARPETAS[v["c"]]].get(v["id"].lower())
            if not r:
                continue
            huellas[v["id"]] = info[1] if info else None
            k = set()
            for a in r.get("a", []):
                for op in (a[3] if len(a) > 3 else []):
                    nombre = nombres.tabla[op[0]][0] if op[0] >= 0 else nombres.tabla[op[1][0][0]][0]
                    k.add(("p", nt(titulo_en(a[0])), wiki.normal(nombre)))
            for i in {x[0] for cg in r.get("c", []) for x in cg if x[0] >= 0} | set(r.get("s", [])):
                k.add(("o", wiki.normal(getattr(nombres, "completo", {}).get(tuple(nombres.tabla[i]), nombres.tabla[i][0]))))
            if k:
                necesidades[v["id"]] = k
        pen, orden = wiki.actualizar(necesidades, huellas)
        con_pen = 0
        indice_corto = {}
        for k2, x in orden.items():
            indice_corto.setdefault(wiki.normal(re.sub(r"(bomb|bombs|rockets?|missiles?|air-to-air|air-to-ground|anti-tank|guided|torpedo|cannon|machine gun)", "", x["n"], flags=re.I)), x)
        for r in salida.values():
            for a in r.get("a", []):
                for op in (a[3] if len(a) > 3 else []):
                    nombre = nombres.tabla[op[0]][0] if op[0] >= 0 else nombres.tabla[op[1][0][0]][0]
                    pens = pen.get((nt(titulo_en(a[0])), wiki.normal(nombre), "")) or pen.get((nt(nombres.tabla[a[0]][0]), wiki.normal(nombre), ""))
                    if pens:
                        op.append(pens)
                        con_pen += 1
            for i in {x[0] for cg in r.get("c", []) for x in cg if x[0] >= 0} | set(r.get("s", [])):
                o = orden.get(wiki.normal(getattr(nombres, "completo", {}).get(tuple(nombres.tabla[i]), nombres.tabla[i][0])))
                if not o:  # búsqueda flexible: el nombre corto dentro del nombre de la wiki
                    corto = wiki.normal(nombres.tabla[i][0])
                    if len(corto) >= 3:
                        o = indice_corto.get(corto) or next((x for k2, x in orden.items() if corto in k2), None)
                if o and str(i) not in ordn:
                    ordn[str(i)] = [o["i"], o["m"], o["s"], o["n"]]
        log(f"  wiki: penetración en {con_pen} municiones, estadísticas de {len(ordn)} armas lanzables")
    except Exception as e:  # noqa: BLE001
        log(f"  wiki no disponible: {e}")
    usados = {x[0] for r in salida.values() for cg in r.get("c", []) for x in cg if x[0] >= 0} | {i for r in salida.values() for i in r.get("s", [])}
    faltan = {}
    for i in usados - {int(k) for k in ordn}:
        clave = claves_lanz.get(i, "").lower()
        encontrado = False
        for pre, carpeta in LANZABLES.items():
            if clave.startswith(pre):
                info = arboles[carpeta].get(clave[len(pre):])
                if info:
                    faltan[i] = (clave, info)
                encontrado = True
                break
        if not encontrado and clave:  # arma sacada de un contenedor: sin prefijo
            for pre, carpeta in LANZABLES.items():
                info = arboles[carpeta].get(clave)
                if info:
                    faltan[i] = (pre + clave, info)
                    break
    pend = [(i, c, inf) for i, (c, inf) in faltan.items() if cache.get("lanz:" + c, {}).get("sha") != inf[1]]
    def bajar_l(t):
        i, c, (ruta, sha) = t
        try:
            return c, sha, extraer_lanzable(json.loads(pedir(RAW + ruta)))
        except Exception:  # noqa: BLE001
            return c, sha, None
    with cf.ThreadPoolExecutor(max_workers=16) as ex:
        for c, sha, d in ex.map(bajar_l, pend):
            if d:
                cache["lanz:" + c] = {"sha": sha, "datos": d}
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, separators=(",", ":"))
    extra = 0
    for i, (c, inf) in faltan.items():
        d = cache.get("lanz:" + c, {}).get("datos")
        ordn[str(i)] = [icono_lanzable(c, d), f"{round(d['m'], 1):g} kg" if d and d.get("m") else None, stats_lanzable(d) if d else [], nombres.tabla[i][0]]
        extra += 1
    # Las que siguen sin datos llevan al menos un icono según su tipo
    for i in usados - {int(k) for k in ordn}:
        c = claves_lanz.get(i, "")
        ordn[str(i)] = [icono_lanzable(c.lower(), None), None, [], nombres.tabla[i][0]]
    log(f"  {extra} armas lanzables completadas con el datamine; {len(ordn)}/{len(usados)} con ficha")
    # Nombre completo en inglés como tercer elemento (para buscar "Hellfire", "Sidewinder"…)
    completos = getattr(nombres, "completo", {})
    for par in nombres.tabla:
        c = completos.get(tuple(par[:2]))
        if c and c != par[0] and len(par) == 2:
            par.append(c)
    datos = {"n": nombres.tabla, "i": getattr(nombres, "iconos", []), "o": ordn, "v": salida}
    ruta = os.path.join(DATOS, "armamento.json")
    nuevo = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    try:
        with open(ruta, encoding="utf-8") as f:
            if f.read() == nuevo:
                log("  armamento sin cambios")
                trozos(datos, vehiculos)
                resumen(datos, vehiculos, arboles, cache)
                return
    except OSError:
        pass
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(nuevo)
    log(f"  armamento de {len(salida)} vehículos ({len(nombres.tabla)} armas distintas)")
    try:
        trozos(datos, vehiculos)
        resumen(datos, vehiculos, arboles, cache)
    except Exception as e:  # noqa: BLE001
        log(f"  ERROR resumen/trozos: {e}")


TROZOS = 64


def trozo_de(uid):
    """Trozo (0-63) de un vehículo; la web usa la misma fórmula (suma de códigos de letra)."""
    return sum(ord(c) for c in uid) % TROZOS


GRUPO_ARM = {"tierra": "tierra", "flota": "naval", "costera": "naval", "aviacion": "aire", "helicopteros": "aire"}


def trozos(datos, vehiculos=()):
    """armamento.json partido en 64 archivos pequeños (la ficha solo baja el del vehículo) y en tres por tipo
    (g_tierra, g_naval y g_aire: el apartado Armamento solo baja el del tipo que miras)."""
    carpeta = os.path.join(DATOS, "armamento")
    os.makedirs(carpeta, exist_ok=True)
    grupos = {}
    for uid, r in datos["v"].items():
        grupos.setdefault(trozo_de(uid), {})[uid] = r
    for k in range(TROZOS):
        with open(os.path.join(carpeta, f"{k}.json"), "w", encoding="utf-8") as f:
            json.dump(subconjunto(datos, grupos.get(k, {})), f, ensure_ascii=False, separators=(",", ":"))
    tipo = {v["id"]: GRUPO_ARM.get(v.get("c")) for v in vehiculos}
    por_tipo = {"tierra": {}, "naval": {}, "aire": {}}
    for uid, r in datos["v"].items():
        if tipo.get(uid) in por_tipo:
            por_tipo[tipo[uid]][uid] = r
    if tipo:
        for g, vs in por_tipo.items():
            with open(os.path.join(carpeta, f"g_{g}.json"), "w", encoding="utf-8") as f:
                json.dump(subconjunto(datos, vs), f, ensure_ascii=False, separators=(",", ":"))
    log(f"  armamento partido en {TROZOS} trozos" + (" y 3 tipos" if tipo else ""))


def subconjunto(datos, vs):
    """Los vehículos vs con solo los nombres, iconos y lanzables que usan."""
    usados_n, usados_i, usados_o = set(), set(), set()
    for r in vs.values():
        for a in r.get("a", []):
            usados_n.add(a[0])
            for op in (a[3] if len(a) > 3 else []):
                if op[0] >= 0:
                    usados_n.add(op[0])
                for b in op[1]:
                    usados_n.update(x for x in b[:3] if isinstance(x, int) and x >= 0)
                    if len(b) > 7 and b[7] is not None:
                        usados_i.add(b[7])
        for cg in r.get("c", []):
            for x in cg:
                if x[0] >= 0:
                    usados_n.add(x[0]); usados_o.add(x[0])
        for i in r.get("s", []):
            usados_n.add(i); usados_o.add(i)
        usados_n.update(r.get("p", []))
    t = {"n": {str(i): datos["n"][i] for i in sorted(usados_n) if 0 <= i < len(datos["n"])},
         "i": {str(i): datos["i"][i] for i in sorted(usados_i) if 0 <= i < len(datos["i"])},
         "o": {str(i): datos["o"][str(i)] for i in sorted(usados_o) if str(i) in datos["o"]},
         "v": vs}
    return t


def resumen(datos, vehiculos, arboles, cache):
    """Datos clave por vehículo para puntuar y comparar sin bajar todo el armamento:
    {id: [penetración máx. (mm), velocidad del proyectil (m/s), caballos, toneladas, vel. máx., vel. atrás,
          disparos por segundo del arma principal, recarga del cargador (s),
          giro horizontal °/s, vertical °/s, depresión °, elevación °, arco de giro °]}"""
    res = {}
    for v in vehiculos:
        r = datos["v"].get(v["id"]) or {}
        pen = vel = None
        for a in r.get("a", []):  # la mayor penetración de todas sus armas (cañón, misiles…)
            ops = [op for op in (a[3] if len(a) > 3 else []) if len(op) > 2 and op[2] and op[2][0] is not None]
            if ops:
                p = max(op[2][0] for op in ops)
                if vel is None:  # velocidad del proyectil del arma principal
                    vel = max((b[4] or 0) for op in ops for b in op[1]) or None
                if pen is None or p > pen:
                    pen = p
        info = arboles[CARPETAS[v["c"]]].get(v["id"].lower())
        modelo = (cache.get(info[0], {}).get("datos", {}) if info else {}) or {}
        m = modelo.get("m") if v["c"] == "tierra" else None
        tor = modelo.get("tor") if v["c"] == "tierra" else None
        # Arma principal: cadencia (disparos/s) y recarga del cargador o la cinta
        f = rt = None
        for n, _, _ in modelo.get("a", []):
            arma = cache.get("arma:" + n.lower(), {}).get("datos") or {}
            if arma.get("f"):
                f, rt = arma.get("f"), arma.get("rt")
                break
        if pen is not None or m or f:
            fila = [pen, vel] + (m or [None] * 4) + [round(f, 4) if f else None, rt] + (tor or [None] * 5)
            while fila and fila[-1] is None:
                fila.pop()
            res[v["id"]] = fila
    with open(os.path.join(DATOS, "resumen.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, separators=(",", ":"))
    log(f"  resumen de {len(res)} vehículos ({sum(1 for x in res.values() if len(x) > 2)} con movilidad)")


if __name__ == "__main__":
    generar()
