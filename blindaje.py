#!/usr/bin/env python3
"""Blindaje de los vehículos de tierra para el simulador de disparos (Herramientas › Balística 3D).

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

Salida: docs/datos/blindaje.json -> {"actualizado": …, "v": {id: {
  rx: [torreta frente cinética, torreta frente carga hueca, casco frente cinética, casco frente carga hueca] o null,
  t: torreta 1|0, m: masa t, tri: [puestos de la tripulación], mun: proyectiles del cañón, auto: cargador automático,
  est: estabilizador, cv: potencia, mot: motor, turb: turbina, era: [zonas con blindaje reactivo],
  pant: [zonas con faldones o pantallas], anti: forro antiesquirlas, dep: depósitos exteriores}}}
Las posiciones de los módulos no están en estos archivos: la web los coloca en el sitio típico de cada tipo.
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
RAW = "https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/aces.vromfs.bin_u/gamedata/units/tankmodels/"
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
    }


def generar(ids=None):
    if ids is None:
        with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
            ids = [v["id"] for v in json.load(f)["vehiculos"] if v["c"] == "tierra"]
    with ThreadPoolExecutor(16) as ex:
        res = dict(zip(ids, ex.map(leer, ids)))
    salida = {k: v for k, v in res.items() if v}
    with open(os.path.join(DATOS, "blindaje.json"), "w", encoding="utf-8") as f:
        json.dump({"actualizado": dt.date.today().isoformat(), "v": salida}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  blindaje: {len(salida)} de {len(ids)} vehículos de tierra ({sum(1 for v in salida.values() if v['rx'])} con rayos X)", flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    generar()
