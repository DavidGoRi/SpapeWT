#!/usr/bin/env python3
"""Blindaje, medidas y módulos de tanques, aviones y barcos para el simulador de disparos (Herramientas › Balística 3D).

Lee aces.vromfs.bin_u/gamedata/units/tankmodels/<id>.blkx del datamine y saca:
  * el equivalente en acero del frontal de la torreta y del casco, con los valores que el propio juego enseña
    en la vista de rayos X (xray_viewer_data -> xrayTextThickness: [contra energía cinética, contra carga hueca]).
    Cada «armorArray» es una línea de placas: se suman sus capas (las que no traen ese valor cuentan con su grosor
    multiplicado por la calidad del blindaje). Solo lo tienen los carros con blindaje compuesto;
  * si tiene torreta que gira 360° (si no, es una casamata), su masa y sus módulos: tripulación, munición, motor,
    blindaje reactivo, faldones, forro antiesquirlas y depósitos exteriores.

El resto del blindaje (lados, trasera y los carros sin compuesto) sale del grosor de la ficha del vehículo.
La inclinación de las placas no está en estos archivos (va en el modelo 3D del juego), así que no se cuenta.

  python blindaje.py   (actualizar.py lo llama una vez por semana con los vehículos)

Salida (un archivo por categoría, todos {"actualizado", "v": {id: …}}): blindaje.json (tanques), blindaje-aviones.json y
blindaje-barcos.json. Antes, juntos: {"v": {id: {
  rx: [torreta frente cinética, torreta frente carga hueca, casco frente cinética, casco frente carga hueca] o null,
  t: torreta 1|0, m: masa t, tri: [puestos de la tripulación], mun: proyectiles del cañón, auto: cargador automático,
  est: estabilizador, cv: potencia, mot: motor, turb: turbina, era: [zonas con blindaje reactivo],
  pant: [zonas con faldones o pantallas], anti: forro antiesquirlas, dep: depósitos exteriores}}}
  y dim: [altura, largo (de la longitud de la oruga), radio de las ruedas, ancho de la oruga]},
  "a": {id: aviones: lg largo, env envergadura, ala superficie alar, estab, deriva, flecha, estr (estrechamiento del ala), tri, mot, jet, m,
        placas [mm de cada placa de blindaje], cristal mm, art artilleros, dep depósitos, autos autosellantes, can, amet,
        def (armas defensivas), rad radiadores},
  "b": {id: barcos: m t, cint cinturón mm, cub cubierta mm, tor frente de torretas mm, sup superestructura mm, cas casco mm,
        tp/ts/taa torretas principales/secundarias/antiaéreas, tt tubos lanzatorpedos, chim chimeneas, mast mástiles,
        cald salas de calderas, maq de máquinas, pan pañoles, dep depósitos, comp compartimentos, carga cargas de profundidad, tri}}
Las posiciones de los módulos no están en estos archivos: la web los coloca en el sitio típico de cada tipo.
"""
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
RAW = "https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/aces.vromfs.bin_u/gamedata/units/tankmodels/"
RAW_AV = "https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/aces.vromfs.bin_u/gamedata/flightmodels/"
RAW_BARCO = "https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/aces.vromfs.bin_u/gamedata/units/ships/"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"


def pedir(url, intentos=3):
    for i in range(intentos):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
        except Exception:  # noqa: BLE001
            pass
        time.sleep(2 + 3 * i)
    return None


def textos(o, res):
    """Todos los valores [cinética, carga hueca] que trae la vista de rayos X dentro de o."""
    if isinstance(o, dict):
        x = o.get("xrayTextThickness")
        if isinstance(x, list) and x:
            res.append([x[0], x[-1]])
        elif isinstance(x, (int, float)):
            res.append([x, x])
        for v in o.values():
            textos(v, res)
    elif isinstance(o, list):
        for v in o:
            textos(v, res)
    return res


def frente(xray, clave):
    """El mayor valor de los rayos X en las líneas de placas de la torreta (o del casco) que no son lados ni trasera."""
    mejor = None
    for nombre, arr in (xray or {}).items():
        n = nombre.lower()
        if clave == "torreta" and not ("turret" in n or "mantlet" in n):
            continue
        if clave == "casco" and "hull" not in n:
            continue
        if any(x in n for x in ("side", "back", "rear", "bottom")):
            continue
        for ke, ce in textos(arr, []):
            if ke > 0 and (mejor is None or ke > mejor[0]):
                mejor = [ke, ce]
    return [round(x) for x in mejor] if mejor else [None, None]


def leer(uid):
    b = pedir(RAW + uid.lower() + ".blkx")
    if not b:
        return None
    try:
        d = json.loads(b)
    except ValueError:
        return None
    xray = d.get("xray_viewer_data")
    tf, cf = frente(xray, "torreta"), frente(xray, "casco")
    armas = (d.get("commonWeapons") or {}).get("Weapon")
    armas = armas if isinstance(armas, list) else [armas]
    torreta = 0
    for w in armas:
        if isinstance(w, dict) and (w.get("turret") or {}).get("head") == "bone_turret":
            yaw = (w.get("limits") or {}).get("yaw") or [0, 0]
            torreta = 1 if isinstance(yaw, list) and len(yaw) == 2 and yaw[1] - yaw[0] >= 359 else 0
            break
    masa = ((d.get("VehiclePhys") or {}).get("Mass") or {}).get("TakeOff")
    # Medidas: altura (la que usa el juego para verte), radio de las ruedas, ancho de la oruga y su longitud total
    vp = d.get("VehiclePhys") or {}
    orugas = vp.get("tracks") or {}
    orugas = orugas[0] if isinstance(orugas, list) and orugas else orugas
    orugas = orugas if isinstance(orugas, dict) else {}
    susp = vp.get("suspension") if isinstance(vp.get("suspension"), dict) else {}
    alto = (d.get("cockpit") or {}).get("detectionHeight")
    tc, tlen = orugas.get("trackCount"), orugas.get("trackLen")
    vuelta = tc * tlen if isinstance(tc, (int, float)) and isinstance(tlen, (int, float)) else 0
    largo = round(vuelta / 2.15, 2) if 6 < vuelta < 40 else None
    dim = [r2(alto), largo, r2(susp.get("defaultGearRadius")), r2(orugas.get("width"))]
    # Puestos de la tripulación (sin repetir el orden del archivo)
    tri = [k for k, x in (d.get("tank_crew") or {}).items() if isinstance(x, dict)]
    canon = next((w for w in armas if isinstance(w, dict) and w.get("trigger") == "gunner0"), armas[0] if armas and isinstance(armas[0], dict) else {})
    motor = (d.get("VehiclePhys") or {}).get("engine") or {}
    grupos = [k.lower() for k in (d.get("DamageParts") or {})]
    era = sorted({z for g in grupos if "era" in g.split("_") for k, z in (("hull_front", "cf"), ("hull_side", "cl"), ("turret_front", "tf"), ("turret_side", "tl"), ("turret_top", "tt")) if k in g})
    pantallas = sorted({("tl" if "turret" in g else "cl") for g in grupos if "screen" in g})
    exteriores = sum(1 for x in (d.get("fuelTanks") or {}).values() if isinstance(x, dict) and x.get("external"))
    nombre_motor = " ".join(x for x in (motor.get("manufacturer"), motor.get("model")) if isinstance(x, str)).replace("_", " ").upper() or None
    return {
        "rx": [tf[0], tf[1], cf[0], cf[1]] if tf[0] or cf[0] else None,
        "t": torreta, "m": round(masa / 1000, 1) if isinstance(masa, (int, float)) else None,
        "tri": tri, "mun": canon.get("bullets") if isinstance(canon.get("bullets"), int) else None,
        "auto": 1 if canon.get("autoLoader") else 0, "est": 1 if canon.get("gunStabilizer") else 0,
        "cv": round(motor["horsePowers"]) if isinstance(motor.get("horsePowers"), (int, float)) else None,
        "mot": nombre_motor, "turb": 1 if motor.get("type") == "gasturbine" else 0,
        "era": era, "pant": pantallas, "anti": 1 if any("spall_liner" in g for g in grupos) else 0, "dep": exteriores,
        "dim": dim,
    }


def r2(x):
    return round(float(x), 2) if isinstance(x, (int, float)) else None


def partes_de(dm):
    """{grupo: [nombres de partes]} de DamageParts."""
    return {g.lower(): [k.lower() for k, p in x.items() if isinstance(p, dict)] for g, x in (dm or {}).items() if isinstance(x, dict)}


def cuenta(todas, patron):
    return sum(1 for p in todas if re.fullmatch(patron, p))


def leer_avion(uid):
    """Medidas del modelo de vuelo y módulos de la ficha de daños del avión."""
    b = pedir(RAW_AV + uid + ".blkx")
    if not b:
        return None
    try:
        d = json.loads(b)
    except ValueError:
        return None
    fm_id = (d.get("fmFile") or uid).split("/")[-1].replace(".blk", "")
    f = pedir(RAW_AV + "fm/" + fm_id + ".blkx") or pedir(RAW_AV + "fm/" + uid + ".blkx")
    try:
        fm = json.loads(f) if f else {}
    except ValueError:
        fm = {}
    grupos = partes_de(d.get("DamageParts"))
    todas = [p for ps in grupos.values() for p in ps]
    placas, cristal = [], []
    for g, ps in grupos.items():
        m = re.fullmatch(r"armor(\d+)(?:_(\d+))?", g)
        if m:
            mm = float(m.group(1) + ("." + m.group(2) if m.group(2) else ""))
            placas += [mm for p in ps if re.fullmatch(r"armor\d+_dm", p)]
        m = re.fullmatch(r"glass(\d+)", g)
        if m:
            cristal += [float(m.group(1)) for p in ps if re.fullmatch(r"armor\d+_dm", p)]
    motores = [k for k in fm if re.fullmatch(r"Engine\d+", k)]
    e = fm.get("EngineType0") or fm.get("Engine0") or {}
    reactor = ((e.get("Main") or {}).get("Type") or "").lower() in ("jet", "rocket")
    masa = (fm.get("Mass") or {}).get("Takeoff")
    ae = fm.get("Aerodynamics") or {}
    ala, hor, ver = ae.get("WingPlane") or {}, ae.get("HorStabPlane") or {}, ae.get("VerStabPlane") or {}
    import aviones
    return {
        "lg": r2(fm.get("Length")), "env": r2(fm.get("Wingspan") or ala.get("Span")), "estab": r2(fm.get("StabWidth") or hor.get("Span")),
        "deriva": r2(fm.get("FinHeight") or ver.get("Span")), "ala": aviones.superficie(fm),
        "flecha": r2(fm.get("SweptWingAngle") if fm.get("SweptWingAngle") is not None else ala.get("SweptAngle")),
        "estr": r2(fm.get("WingTaperRatio") or ala.get("TaperRatio")), "tri": fm.get("Crew") if isinstance(fm.get("Crew"), int) else None,
        "mot": max(len(motores), cuenta(todas, r"engine\d+_dm")) or 1, "jet": 1 if reactor else 0,
        "m": round(masa / 1000, 2) if isinstance(masa, (int, float)) else None,
        "placas": sorted(placas, reverse=True), "cristal": max(cristal) if cristal else None,
        "art": cuenta(todas, r"gunner\d+_dm"), "dep": cuenta(todas, r"tank\d+_dm"),
        "autos": 1 if fm.get("SelfSealingTanks") or any("tank_armor" in g or "self_seal" in g for g in grupos) else 0,
        "can": cuenta(todas, r"cannon\d+_dm"), "amet": cuenta(todas, r"mgun\d+_dm"), "def": cuenta(todas, r"gun\d+_dm"),
        "rad": cuenta(todas, r"(oil|water)\d+_dm"),
    }


def leer_barco(uid):
    """Blindaje y módulos de un barco (cantidades reales; las posiciones, las típicas)."""
    b = pedir(RAW_BARCO + uid.lower() + ".blkx")
    if not b:
        return None
    try:
        d = json.loads(b)
    except ValueError:
        return None
    dm = d.get("DamageParts") or {}
    gros = {}
    for g, x in dm.items():
        if not isinstance(x, dict):
            continue
        base = x.get("armorThickness")
        for k, p in x.items():
            if isinstance(p, dict):
                gros[(g.lower(), k.lower())] = p.get("armorThickness") if isinstance(p.get("armorThickness"), (int, float)) else base
    def maximo(cond):
        xs = [v for (g, k), v in gros.items() if isinstance(v, (int, float)) and cond(g, k)]
        return round(max(xs), 1) if xs else None
    cinturon = maximo(lambda g, k: "belt" in g or ("citadel" in g and "plates" in g))
    cubierta = maximo(lambda g, k: "deck" in g or (g == "citadel_armor"))
    torreta = maximo(lambda g, k: g == "turret_armor" and "front" in k)
    superes = maximo(lambda g, k: g.startswith("superstructure"))
    casco = next((x.get("armorThickness") for g, x in dm.items() if g in ("hull_armor", "hull_construction") and isinstance(x, dict) and isinstance(x.get("armorThickness"), (int, float))), None)
    grupos = partes_de(dm)
    n = lambda *gs: sum(len(grupos.get(g, [])) for g in gs)
    masa = ((d.get("ShipPhys") or {}).get("mass") or {}).get("Empty")
    tri = sum(1 for k in (d.get("tank_crew") or {}) if k.startswith("sailor"))
    return {
        "m": round(masa / 1000) if isinstance(masa, (int, float)) else None,
        "cint": cinturon, "cub": cubierta, "tor": torreta, "sup": superes, "cas": r2(casco),
        "tp": n("turrets_main_caliber"), "ts": n("turrets_aux_caliber"), "taa": n("turrets_aa_caliber"),
        "tt": n("torpedo_tubes"), "chim": n("funnels"), "mast": n("masts"), "cald": n("boiler_rooms"), "maq": n("engine_rooms"),
        "pan": n("ammo_storages", "ammo_storages_shells", "ammo_storages_charges", "ammo_storages_auxiliary"),
        "dep": n("fuel_tanks"), "comp": n("crew_compartments"), "carga": 1 if n("depth_charges") else 0, "tri": tri or None,
    }


def seguro(f):
    def g(uid):
        try:
            return f(uid)
        except Exception as e:  # noqa: BLE001  un archivo raro no debe parar el resto
            print(f"    {uid}: {e}", flush=True)
            return None
    return g


def generar(lista=None):
    """lista: [(id, categoría)] de vehiculos.json; sin ella se lee el archivo."""
    if lista is None:
        with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
            lista = [(v["id"], v["c"]) for v in json.load(f)["vehiculos"]]
    tierra = [i for i, c in lista if c == "tierra"]
    aire = [i for i, c in lista if c == "aviacion"]
    mar = [i for i, c in lista if c in ("flota", "costera")]
    with ThreadPoolExecutor(16) as ex:
        v = dict(zip(tierra, ex.map(seguro(leer), tierra)))
        a = dict(zip(aire, ex.map(seguro(leer_avion), aire)))
        b = dict(zip(mar, ex.map(seguro(leer_barco), mar)))
    hoy = dt.date.today().isoformat()
    salida = {"v": {k: x for k, x in v.items() if x}, "a": {k: x for k, x in a.items() if x and x.get("env")}, "b": {k: x for k, x in b.items() if x}}
    # Un archivo por categoría: la web solo baja el que usa
    for clave, nombre in (("v", "blindaje.json"), ("a", "blindaje-aviones.json"), ("b", "blindaje-barcos.json")):
        with open(os.path.join(DATOS, nombre), "w", encoding="utf-8") as f:
            json.dump({"actualizado": hoy, "v": salida[clave]}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  blindaje: {len(salida['v'])}/{len(tierra)} tanques ({sum(1 for x in salida['v'].values() if x['rx'])} con rayos X), "
          f"{len(salida['a'])}/{len(aire)} aviones, {len(salida['b'])}/{len(mar)} barcos", flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    generar()
