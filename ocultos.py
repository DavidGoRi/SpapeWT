#!/usr/bin/env python3
"""Cambios ocultos de cada versión del juego.

Compara, versión a versión, los archivos del datamine (github.com/gszabi99/War-Thunder-Datamine) de los
vehículos (tanques, aviones, helicópteros y barcos) y de los cañones de tierra, y apunta los números que han
cambiado: blindaje, potencia, velocidad, masa, recarga, penetración… Después mira la lista de cambios oficial de
esa versión (warthunder.com/en/game/changelog) y marca si el vehículo sale en ella.

  python ocultos.py            # procesa las versiones nuevas (actualizar.py / Actions, cada 15 min)
  python ocultos.py --desde 12 # (re)hace las 12 últimas versiones

Salida: docs/datos/ocultos.json
  {"hecho": sha, "notas": {versión: url}, "versiones": [
     {"v": "2.62.0.29", "f": "2026-12-09", "url": url de las notas o null,
      "c": [{"id": vehículo, "n": 1 si sale en las notas / 0 si no / null sin notas, "x": [[ruta, antes, después]…]}…],
      "a": [{"w": cañón, "ids": [vehículos…], "n": …, "x": […]}…]}…]}
"""
import argparse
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
RUTA = os.path.join(DATOS, "ocultos.json")
REPO = "gszabi99/War-Thunder-Datamine"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"
MAX_VERSIONES = 40
MAX_CAMBIOS = 40  # por vehículo, para que el archivo no crezca sin control

VEH = re.compile(r"^aces\.vromfs\.bin_u/gamedata/(?:units/tankmodels|flightmodels|units/ships)/([a-z0-9_\-]+)\.blkx$", re.I)
ARMA = re.compile(r"^aces\.vromfs\.bin_u/gamedata/weapons/groundmodels_weapons/([a-z0-9_\-]+)\.blkx$", re.I)
# Partes de la ruta que no son de juego (efectos, sonido, cámaras, modelos 3D…)
RUIDO = re.compile(r"(fx|sound|xray|camera|cockpit|collision|model|decal|effect|wreck|dust|exhaust|trackeffect|lod|attachable|hud|icon|"
                   r"anim|visual|light|smoke|flame|fire_?fx|shadow|texture|paint|skin|replay|helmet|clip|bone|node|dmg2|"
                   r"centerofgravity|momentofinertia|cg|inertia|helper|emitter|spark|tracer|trail|color|colour|sight|optic.*zoom|"
                   r"weaponslot|weapon_presets|weaponpreset|pylon|sensor|radar|rwr|ircm|countermeasure|avionics|hidable|showin|ghosting|"
                   r"noisefactor|passthrough|resolution|isalwayson|isunit|designation|range(\[\d+\])*$|reactiontime|timetohit|slot|external|separate|machlimit|rcs|ring|fade|shake|crouch|tension|ignoresolid|secondaryshatter|noise)", re.I)

# Claves técnicas sin interés para el jugador (posiciones, índices, ejes…)
CLAVE_RUIDO = re.compile(r"^(.*pos|.*offset|.*index|.*idx|tm|dir|axis|.*bbox|.*radius|.*scale|id|seed|.*priority|.*order|.*layer|.*group)$", re.I)


def log(*a):
    print(*a, flush=True)


def pedir(url, api=False, intentos=4):
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            if api and os.environ.get("GITHUB_TOKEN"):
                req.add_header("Authorization", f"Bearer {os.environ['GITHUB_TOKEN']}")
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if i == intentos - 1:
                raise
        except Exception:  # noqa: BLE001
            if i == intentos - 1:
                raise
        time.sleep(4 + 4 * i)


def api(ruta):
    return json.loads(pedir(f"https://api.github.com/repos/{REPO}/{ruta}", api=True))


def plano(x, p=""):
    """{ruta: valor} solo con números y sí/no."""
    out = {}
    if isinstance(x, dict):
        for k, v in x.items():
            out.update(plano(v, f"{p}/{k}" if p else k))
    elif isinstance(x, list):
        for i, v in enumerate(x):
            out.update(plano(v, f"{p}[{i}]"))
    elif isinstance(x, bool) or isinstance(x, (int, float)):
        out[p] = x
    return out


def diferencias(a, b):
    pa, pb = plano(a), plano(b)
    res = []
    for k in sorted(set(pa) | set(pb)):
        if RUIDO.search(k) or CLAVE_RUIDO.match(re.sub(r"\[\d+\]", "", k.rsplit("/", 1)[-1])):
            continue
        x, y = pa.get(k), pb.get(k)
        if x == y:
            continue
        if isinstance(x, (int, float)) and isinstance(y, (int, float)) and not isinstance(x, bool) and abs(x - y) < 1e-6:
            continue
        r = lambda z: round(z, 4) if isinstance(z, float) else z
        res.append([k, r(x), r(y)])
    return res


def archivo(sha, ruta):
    b = pedir(f"https://raw.githubusercontent.com/{REPO}/{sha}/{ruta}")
    if b is None:
        return None
    try:
        return json.loads(b)
    except ValueError:
        return None


def norm(x):
    return re.sub(r"[^a-z0-9]", "", (x or "").lower())


def notas_oficiales(cache):
    """{versión: url} de la lista de cambios de warthunder.com (solo las páginas que aún no conocemos)."""
    try:
        html = pedir("https://warthunder.com/en/game/changelog/").decode("utf-8", "replace")
    except Exception as e:  # noqa: BLE001
        log(f"  sin lista de cambios oficial: {e}")
        return cache
    conocidas = set(cache.values())
    for n in sorted(set(re.findall(r'/en/game/changelog/current/(\d+)', html)), key=int, reverse=True)[:20]:
        url = f"https://warthunder.com/en/game/changelog/current/{n}"
        if url in conocidas:
            continue
        try:
            p = pedir(url).decode("utf-8", "replace")
        except Exception:  # noqa: BLE001
            continue
        m = re.search(r"<title>[^<]*?(\d+\.\d+\.\d+\.\d+)", p)
        if m:
            cache[m.group(1)] = url
    return cache


TEXTOS_NOTAS = {}


def texto_notas(url):
    if url not in TEXTOS_NOTAS:
        try:
            p = pedir(url).decode("utf-8", "replace")
            p = p[p.find("CHANGELOG") if "CHANGELOG" in p else 0:]
            p = re.sub(r"<script.*?</script>|<style.*?</style>", " ", p, flags=re.S)
            TEXTOS_NOTAS[url] = norm(re.sub(r"<[^>]+>", " ", p))
        except Exception:  # noqa: BLE001
            TEXTOS_NOTAS[url] = ""
    return TEXTOS_NOTAS[url]


def sale_en_notas(v, txt):
    nombres = {norm(v.get("n")), norm(v.get("f")), norm(v.get("es"))} - {""}
    return any(len(n) >= 3 and n in txt for n in nombres)


def procesar(commit, vehiculos, armas_de, notas):
    sha = commit["sha"]
    version = commit["commit"]["message"].split("\n")[0].strip()
    fecha = commit["commit"]["committer"]["date"][:10]
    detalle = api(f"commits/{sha}")
    padre = detalle["parents"][0]["sha"]
    ficheros = list(detalle.get("files") or [])
    pag = 2
    while len(ficheros) >= 300 * (pag - 1) and pag <= 10:
        mas = api(f"commits/{sha}?per_page=300&page={pag}").get("files") or []
        if not mas:
            break
        ficheros += mas
        pag += 1
    url = notas.get(version)
    txt = texto_notas(url) if url else ""
    tareas = []
    for f in ficheros:
        if f.get("status") != "modified":
            continue
        ruta = f["filename"]
        mv, ma = VEH.match(ruta), ARMA.match(ruta)
        if mv and mv.group(1).lower() in vehiculos:
            tareas.append((ruta, vehiculos[mv.group(1).lower()], None))
        elif ma and armas_de.get(ma.group(1).lower()):
            tareas.append((ruta, None, ma.group(1)))

    def uno(t):
        ruta = t[0]
        antes, despues = archivo(padre, ruta), archivo(sha, ruta)
        return None if antes is None or despues is None else diferencias(antes, despues)

    cambios, armas = [], []
    with ThreadPoolExecutor(12) as ex:
        resultados = list(ex.map(uno, tareas))
    for (ruta, v, arma), x in zip(tareas, resultados):
        if not x:
            continue
        if v:
            cambios.append({"id": v["id"], "n": (1 if sale_en_notas(v, txt) else 0) if url else None, "x": x[:MAX_CAMBIOS], "t": len(x)})
        else:
            ids = armas_de[arma.lower()]
            en = [vehiculos[i.lower()] for i in ids if i.lower() in vehiculos]
            armas.append({"w": arma, "ids": ids[:40], "n": (1 if txt and any(sale_en_notas(w, txt) for w in en) else 0) if url else None,
                          "x": x[:MAX_CAMBIOS], "t": len(x)})
    log(f"  {version} ({fecha}): {len(cambios)} vehículos y {len(armas)} cañones con cambios · notas: {'sí' if url else 'no'}")
    return {"v": version, "f": fecha, "sha": sha[:10], "url": url, "c": cambios, "a": armas}


def completar_notas(datos):
    """Pone las notas oficiales a las versiones que no las tenían y marca qué vehículos salen en ellas."""
    with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
        vehiculos = {v["id"]: v for v in json.load(f)["vehiculos"]}
    hubo = False
    for x in datos["versiones"]:
        url = datos["notas"].get(x["v"])
        if x.get("url") or not url:
            continue
        txt = texto_notas(url)
        x["url"] = url
        for e in x.get("c", []):
            e["n"] = 1 if e["id"] in vehiculos and sale_en_notas(vehiculos[e["id"]], txt) else 0
        for e in x.get("a", []):
            e["n"] = 1 if any(i in vehiculos and sale_en_notas(vehiculos[i], txt) for i in e["ids"]) else 0
        hubo = True
        log(f"  notas oficiales de {x['v']}: {url}")
    return hubo


def limpiar(datos):
    """Vuelve a pasar el filtro de ruido por lo ya guardado (sin descargar nada)."""
    for x in datos["versiones"]:
        for k in ("c", "a"):
            nuevos = []
            for e in x.get(k, []):
                antes = len(e["x"])
                e["x"] = [c for c in e["x"] if not (RUIDO.search(c[0]) or CLAVE_RUIDO.match(re.sub(r"\[\d+\]", "", c[0].rsplit("/", 1)[-1])))][:MAX_CAMBIOS]
                e["t"] = max(len(e["x"]), e.get("t", antes) - (antes - len(e["x"])))
                if e["x"]:
                    nuevos.append(e)
            x[k] = nuevos
    return datos


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limpiar", action="store_true", help="solo vuelve a filtrar lo guardado")
    ap.add_argument("--desde", type=int, default=0, help="rehacer las N últimas versiones")
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        with open(RUTA, encoding="utf-8") as f:
            datos = json.load(f)
    except (OSError, ValueError):
        datos = {"hecho": None, "notas": {}, "versiones": []}
    if args.limpiar:
        with open(RUTA, "w", encoding="utf-8") as f:
            json.dump(limpiar(datos), f, ensure_ascii=False, separators=(",", ":"))
        return
    commits = api("commits?per_page=40")
    if args.desde:
        nuevos = commits[:args.desde]
        datos["versiones"] = [x for x in datos["versiones"] if x["sha"] not in {c["sha"][:10] for c in nuevos}]
    else:
        nuevos = []
        for c in commits:
            if c["sha"] == datos.get("hecho"):
                break
            nuevos.append(c)
        if not datos.get("hecho"):
            nuevos = nuevos[:12]
    if not nuevos:
        # Las notas oficiales a veces llegan días después: se completan las versiones que aún no las tenían
        if any(not x.get("url") for x in datos["versiones"][:10]):
            datos["notas"] = notas_oficiales(datos.get("notas") or {})
            if completar_notas(datos):
                with open(RUTA, "w", encoding="utf-8") as f:
                    json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))
        log("ocultos: sin versiones nuevas")
        return
    with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
        vehiculos = {v["id"].lower(): v for v in json.load(f)["vehiculos"]}
    armas_de = {}
    try:
        with open(os.path.join(RAIZ, "cache_armamento.json"), encoding="utf-8") as f:
            cache = json.load(f)
        for ruta, x in cache.items():
            m = re.search(r"/tankmodels/([^/]+)\.blkx$", ruta)
            if not m or m.group(1).lower() not in vehiculos:
                continue
            for a in (x.get("datos") or {}).get("a", []):
                armas_de.setdefault(a[0].lower(), []).append(vehiculos[m.group(1).lower()]["id"])
    except (OSError, ValueError):
        pass
    datos["notas"] = notas_oficiales(datos.get("notas") or {})
    hechas = []
    for c in reversed(nuevos):  # de la más antigua a la más nueva
        try:
            hechas.append(procesar(c, vehiculos, armas_de, datos["notas"]))
        except Exception as e:  # noqa: BLE001
            log(f"  {c['sha'][:10]}: error {e}; se reintentará")
            break
        datos["hecho"] = c["sha"]
        vs = {x["sha"]: x for x in datos["versiones"]}
        vs[hechas[-1]["sha"]] = hechas[-1]
        datos["versiones"] = sorted(vs.values(), key=lambda x: (x["f"], [int(n) for n in re.findall(r"\d+", x["v"])]), reverse=True)[:MAX_VERSIONES]
        datos["actualizado"] = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        with open(RUTA, "w", encoding="utf-8") as f:  # se guarda tras cada versión: si se corta, sigue desde ahí
            json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))
    log(f"ocultos: {len(hechas)} versiones procesadas")


if __name__ == "__main__":
    main()
