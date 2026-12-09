#!/usr/bin/env python3
"""Rendimiento de los aviones, sacado de los modelos de vuelo del datamine.

Lee aces.vromfs.bin_u/gamedata/flightmodels/fm/<id>.blkx de cada avión y guarda lo necesario para comparar:
masa, superficie alar, envergadura, velocidades y la potencia (motores de hélice, CV) o el empuje (reactores,
kgf) según la altura. Es una aproximación con los datos del archivo: el juego hace cuentas más complejas
(revoluciones, temperatura, velocidad…), así que sirve para comparar aviones entre sí, no como cifra exacta.

  python aviones.py   (actualizar.py lo llama una vez por semana con los vehículos)

Salida: docs/datos/aviones.json -> {"actualizado": …, "v": {id: [tipo "h"|"r", motores, masa despegue kg,
masa vacío kg, combustible kg, ala m², envergadura m, v. máx. suelo km/h, v. máx. en altura km/h, Vne km/h,
[[altura m, potencia CV o empuje kgf (total)], …], potencia/empuje con WEP (multiplicador)]}}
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
RAW = "https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/aces.vromfs.bin_u/gamedata/flightmodels/fm/"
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


def r1(x, n=1):
    return round(float(x), n) if isinstance(x, (int, float)) else None


def superficie(d):
    a = d.get("Areas") or ((d.get("Aerodynamics") or {}).get("WingPlane") or {}).get("Areas") or {}
    claves = [k for k in a if re.match(r"^(Wing)?(Left|Right)(In|Mid|Out)$", k)]
    return round(sum(a[k] for k in claves), 2) if claves else None


def curva_helice(e, n):
    """[[altura, CV]] con la potencia a nivel del mar y la de cada etapa del compresor (hasta su techo)."""
    m, c = e.get("Main") or {}, e.get("Compressor") or {}
    pts = []
    if isinstance(m.get("Power"), (int, float)):
        pts.append([0, m["Power"]])
    for i in range(int(c.get("NumSteps") or 0)):
        alt, pot = c.get(f"Altitude{i}"), c.get(f"Power{i}")
        if isinstance(alt, (int, float)) and isinstance(pot, (int, float)) and pot > 0:
            pts.append([alt, pot])
    i = int(c.get("NumSteps") or 1) - 1
    techo, pt = c.get(f"Ceiling{i}"), c.get(f"PowerAtCeiling{i}")
    if isinstance(techo, (int, float)) and techo > 0 and isinstance(pt, (int, float)):
        pts.append([techo, pt])
    pts = sorted({round(a): round(p * n) for a, p in pts}.items())
    return [list(x) for x in pts], r1(m.get("AfterburnerBoost") or 1, 2)


def curva_reactor(m, n):
    """[[altura, kgf]] con el empuje máximo a cada altura de la tabla (a velocidad media de la tabla)."""
    t = m.get("ThrustMax") or {}
    base = t.get("ThrustMax0")
    if not isinstance(base, (int, float)):
        return [], 1
    alts = sorted((int(k.split("_")[1]), v) for k, v in t.items() if re.match(r"^Altitude_\d+$", k))
    vels = sorted(int(k.split("_")[1]) for k in t if re.match(r"^Velocity_\d+$", k))
    jv = vels[len(vels) // 2] if vels else 0
    pts = []
    for i, alt in alts:
        coef = t.get(f"ThrustMaxCoeff_{i}_{jv}")
        if isinstance(coef, (int, float)):
            pts.append([round(alt), round(base * coef * n)])
    return pts, r1(m.get("AfterburnerBoost") or 1, 2)


def leer(uid):
    b = pedir(RAW + uid + ".blkx")
    if not b:  # el archivo del avión dice qué modelo de vuelo usa («fmFile»: variantes que comparten el de otro)
        a = pedir(RAW.replace("/fm/", "/") + uid + ".blkx")
        try:
            fm = (json.loads(a) or {}).get("fmFile") if a else None
        except ValueError:
            fm = None
        if not fm:
            return None
        b = pedir(RAW + fm.split("/")[-1].replace(".blk", "") + ".blkx")
        if not b:
            return None
    try:
        d = json.loads(b)
    except ValueError:
        return None
    tipo_e = d.get("EngineType0")
    motores = [k for k in d if re.match(r"^Engine\d+$", k)]
    n = max(1, len(motores))
    e = tipo_e or d.get("Engine0") or {}
    main = e.get("Main") or {}
    reactor = (main.get("Type") or "").lower() in ("jet", "rocket")
    curva, wep = curva_reactor(main, n) if reactor else curva_helice(e, n)
    masa = d.get("Mass") or {}
    return ["r" if reactor else "h", n, r1(masa.get("Takeoff"), 0), r1(masa.get("EmptyMass"), 0), r1(masa.get("MaxFuelMass0"), 0), superficie(d),
            r1(d.get("Wingspan"), 2), r1(d.get("MaxSpeedNearGround"), 0), r1(d.get("MaxSpeedAtAltitude"), 0), r1(d.get("Vne"), 0), curva, wep]


def generar(ids=None):
    if ids is None:
        with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
            ids = [v["id"] for v in json.load(f)["vehiculos"] if v["c"] == "aviacion"]
    with ThreadPoolExecutor(16) as ex:
        res = dict(zip(ids, ex.map(leer, ids)))
    salida = {k: v for k, v in res.items() if v and v[2] and v[10]}
    with open(os.path.join(DATOS, "aviones.json"), "w", encoding="utf-8") as f:
        json.dump({"actualizado": dt.date.today().isoformat(), "v": salida}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  aviones: {len(salida)} de {len(ids)} con modelo de vuelo", flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    generar()
