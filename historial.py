#!/usr/bin/env python3
"""Historial de BR de cada vehículo.

* `python historial.py --reconstruir`: lee versiones antiguas de wpcost.blkx del datamine
  (una cada ~3 semanas de los últimos 18 meses) y guarda cuándo cambió el BR de cada vehículo.
* `actualizar.py` llama a `anotar()` cada semana para añadir el BR actual si ha cambiado.

Salida: docs/datos/historial_br.json -> {"v": {id: [[fecha, AB, RB, SB], ...]}} (solo los cambios)

Además, docs/datos/historial_v.json guarda otros datos de cada versión (reparación, multiplicadores,
precio, recarga, cargas de armamento…) para comparar un vehículo antes y después de cada parche:
{"campos": [...], "v": {id: [[fecha, valor1, valor2, ...], ...]}} (solo cuando cambia algo).
"""
import argparse
import datetime as dt
import json
import os
import time
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
RUTA = os.path.join(RAIZ, "docs", "datos", "historial_br.json")
REPO = "gszabi99/War-Thunder-Datamine"
WPCOST = "char.vromfs.bin_u/config/wpcost.blkx"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"


def log(*a):
    print(*a, flush=True)


def pedir(url, api=False, intentos=4):
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            if api and os.environ.get("GITHUB_TOKEN"):
                req.add_header("Authorization", f"Bearer {os.environ['GITHUB_TOKEN']}")
            with urllib.request.urlopen(req, timeout=300) as r:
                return r.read()
        except Exception:  # noqa: BLE001
            if i == intentos - 1:
                raise
            time.sleep(5 + 5 * i)


def br(er):
    return None if er is None else round(1.0 + er / 3.0 + 1e-9, 1)


def brs_de(wpcost, ids):
    res = {}
    for uid in ids:
        w = wpcost.get(uid)
        if isinstance(w, dict):
            res[uid] = [br(w.get("economicRankArcade")), br(w.get("economicRankHistorical")), br(w.get("economicRankSimulation"))]
    return res


RUTA_V = os.path.join(RAIZ, "docs", "datos", "historial_v.json")
# (clave corta, campo de wpcost o función)
CAMPOS_V = [
    ("rep", "repairCostHistorical"), ("repmax", "repairCostFullUpgradedHistorical"),
    ("msl", "rewardMulHistorical"), ("mrp", "expMul"), ("sl", "value"), ("rp", "reqExp"),
    ("ge", "costGold"), ("rec", "reloadTime_cannon"), ("tri", "crewTotalCount"),
    ("arm", lambda w: len(w.get("weapons") or {}) or None),
    ("mods", lambda w: len(w.get("modifications") or {}) or None),
]


def valores_de(w):
    out = []
    for _, c in CAMPOS_V:
        x = c(w) if callable(c) else w.get(c)
        if isinstance(x, float):
            x = round(x, 2)
        out.append(x)
    return out


def leer_v():
    try:
        with open(RUTA_V, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {"campos": [k for k, _ in CAMPOS_V], "v": {}}


def guardar_v(h):
    with open(RUTA_V, "w", encoding="utf-8") as f:
        json.dump(h, f, ensure_ascii=False, separators=(",", ":"))


def anotar_v(fecha, wpcost, ids, h=None):
    """Añade los valores de una versión a los vehículos en los que algo ha cambiado."""
    h = h or leer_v()
    cambios = 0
    for uid in ids:
        w = wpcost.get(uid)
        if not isinstance(w, dict):
            continue
        b = valores_de(w)
        lista = h["v"].setdefault(uid, [])
        if not lista or lista[-1][1:] != b:
            if lista and lista[-1][0] > fecha:
                continue
            lista.append([fecha] + b)
            cambios += 1
    return h, cambios


def leer():
    try:
        with open(RUTA, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {"v": {}}


def guardar(h):
    with open(RUTA, "w", encoding="utf-8") as f:
        json.dump(h, f, ensure_ascii=False, separators=(",", ":"))


def anotar(fecha, brs, h=None, version=None):
    """Añade los BR de una fecha a quien haya cambiado respecto a su último registro."""
    h = h or leer()
    if version:  # versión del juego de esa fecha (para las notas de parche)
        h.setdefault("versiones", {})[fecha] = version
    cambios = 0
    for uid, b in brs.items():
        lista = h["v"].setdefault(uid, [])
        if not lista or lista[-1][1:] != b:
            if lista and lista[-1][0] > fecha:  # no reescribir el pasado
                continue
            lista.append([fecha] + b)
            cambios += 1
    return h, cambios


def reconstruir(meses=18, cada_dias=21, solo_v=False):
    with open(os.path.join(RAIZ, "docs", "datos", "vehiculos.json"), encoding="utf-8") as f:
        ids = [v["id"] for v in json.load(f)["vehiculos"]]
    commits = []
    for pagina in range(1, 8):
        lote = json.loads(pedir(f"https://api.github.com/repos/{REPO}/commits?path={WPCOST}&per_page=100&page={pagina}", api=True))
        if not lote:
            break
        commits += [(c["commit"]["committer"]["date"][:10], c["sha"], c["commit"]["message"].strip()) for c in lote]
        if commits[-1][0] < (dt.date.today() - dt.timedelta(days=31 * meses)).isoformat():
            break
    commits.sort()
    limite = (dt.date.today() - dt.timedelta(days=31 * meses)).isoformat()
    elegidos, ultima = [], None
    for fecha, sha, msg in commits:
        if fecha < limite:
            continue
        if ultima is None or (dt.date.fromisoformat(fecha) - dt.date.fromisoformat(ultima)).days >= cada_dias:
            elegidos.append((fecha, sha, msg))
            ultima = fecha
    if commits and elegidos[-1][1] != commits[-1][1]:
        elegidos.append(commits[-1])
    log(f"{len(elegidos)} versiones del juego a leer")
    h = {"v": {}}
    hv = {"campos": [k for k, _ in CAMPOS_V], "v": {}}
    for i, (fecha, sha, msg) in enumerate(elegidos, 1):
        try:
            wp = json.loads(pedir(f"https://raw.githubusercontent.com/{REPO}/{sha}/{WPCOST}"))
        except Exception as e:  # noqa: BLE001
            log(f"  {fecha} {msg}: {e}")
            continue
        if solo_v:
            hv, c = anotar_v(fecha, wp, ids, hv)
        else:
            h, c = anotar(fecha, brs_de(wp, ids), h, msg)
            hv, _ = anotar_v(fecha, wp, ids, hv)
        log(f"  [{i}/{len(elegidos)}] {fecha} {msg}: {c} cambios")
    hv["desde"] = elegidos[0][0] if elegidos else None
    guardar_v(hv)
    if solo_v:
        log(f"historial de datos guardado: {sum(len(x) for x in hv['v'].values())} registros")
        return
    h["desde"] = elegidos[0][0] if elegidos else None
    guardar(h)
    log(f"historial guardado: {sum(len(x) for x in h['v'].values())} registros")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--reconstruir", action="store_true")
    ap.add_argument("--reconstruir-datos", action="store_true", help="solo historial_v.json (reparación, precio…)")
    a = ap.parse_args()
    if a.reconstruir:
        reconstruir()
    elif a.reconstruir_datos:
        reconstruir(solo_v=True)
