#!/usr/bin/env python3
"""Datos extra de cada vehículo y catálogo de medallas (del datamine del juego).

* docs/datos/extra/<0-63>.json (mismo reparto que el armamento, por la suma de códigos del id):
  {"v": {id: {"r": recarga del cañón (s), "m": [[mod, rango, RP, SL, clase, GE para abrirla, requisito], ...],
              "c": [[camuflaje, condición, num, multAB, multRB, multSB, GE], ...]}},
   "n": {mod: [es, en]}, "s": {camuflaje: [es, en]}}
  Condición del camuflaje: k = derribos, d = puntos de daño, z = daño en zonas, g = solo con GE,
  u = evento o pack, e = viene con el vehículo, m = mercado, o = otra.
* docs/datos/medallas.json: [{"id", "p", "n": [es, en], "d": [es, en], "c": [tipo, num, mAB, mRB, mSB, unidad],
  "img": bool}]

actualizar.py lo llama cada semana; se puede lanzar a mano con `python extras.py`.
"""
import csv
import io
import json
import os
import re
import sys
import time
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
RAW = "https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"
TROZOS = 64


def log(*a):
    print(*a, flush=True)


def pedir(ruta, intentos=4):
    for i in range(intentos):
        try:
            req = urllib.request.Request(RAW + ruta, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=300) as r:
                return r.read()
        except Exception:  # noqa: BLE001
            if i == intentos - 1:
                raise
            time.sleep(5 + 5 * i)


def idioma(ruta):
    """CSV de idioma del juego -> {clave: (es, en)}"""
    texto = pedir("lang.vromfs.bin_u/lang/" + ruta).decode("utf-8", "replace")
    filas = csv.reader(io.StringIO(texto), delimiter=";")
    cab = next(filas)
    ien = next((i for i, c in enumerate(cab) if "English" in c), 1)
    ies = next((i for i, c in enumerate(cab) if "Spanish" in c), 5)
    out = {}
    for f in filas:
        if len(f) > max(ien, ies):
            out[f[0]] = (limpiar(f[ies]) or limpiar(f[ien]), limpiar(f[ien]))
    return out


def limpiar(x):
    x = re.sub(r"<[^>]+>", "", x or "").replace("\\n", " ").replace("\t", "")
    return re.sub(r"[​]", "", x).strip()


def trozo_de(uid):
    return sum(ord(c) for c in uid) % TROZOS


CLASES = {"firepower": "f", "weapon": "a", "mobility": "v", "lth": "v", "seakeeping": "v",
          "protection": "p", "armor": "p", "unsinkability": "p"}


def clase_mod(nombre, info):
    c = CLASES.get((info or {}).get("modClass"))
    if c:
        return c
    if re.search(r"ammo|belt|bullet|shell|_he_|_ap_|rocket|missile", nombre):
        return "a"
    return "o"


def bonito(x):
    m = re.match(r"^(\d+)mm_(.+?)(?:_ammo_pack|_ammo|_belt|_shells?)?$", x, re.I)
    if m:  # munición sin nombre traducido: «120 mm DM APDS FS»
        return f"{m.group(1)} mm {m.group(2).replace('_', ' ').upper()}"
    return x.replace("_", " ").strip().capitalize()


def condicion_camo(info, unlock):
    """[código, num, mAB, mRB, mSB]"""
    if info.get("marketplaceItemdefId"):
        return ["m", 0, 0, 0, 0]
    m = (unlock or {}).get("mode")
    if isinstance(m, dict):
        t = m.get("type")
        num = m.get("num") or 0
        muls = [m.get("mulArcade") or 1, m.get("mulRealistic") or 1, m.get("mulHardcore") or 1]
        if t in ("killedPlayersScore", "killedGroundScore", "destructions"):
            return ["k", num, *muls]
        if t == "awardDamage":
            return ["d", num, *muls]
        if t == "amountDamagesZone":
            return ["z", num, *muls]
        if t == "char_unit_exist":
            return ["e", 0, 0, 0, 0]
        if t == "char_unlocks":
            return ["u", 0, 0, 0, 0]
        return ["o", num, *muls]
    if info.get("costGold"):
        return ["g", 0, 0, 0, 0]
    return ["u", 0, 0, 0, 0]


def indice_camos(salida, nombres_skin):
    """docs/datos/camos.json para la galería: {"n": [[es, en]…], "v": {uid: [[nombre, cod, num, mAB, mRB, mSB, ge]…]}}"""
    nombres, pos, v = [], {}, {}
    for uid, r in salida.items():
        for c in r.get("c", []):
            nom = tuple(nombres_skin.get(f"{uid}/{c[0]}") or [c[0], c[0]])
            if nom not in pos:
                pos[nom] = len(nombres)
                nombres.append(list(nom))
            v.setdefault(uid, []).append([pos[nom], *c[1:]])
    with open(os.path.join(DATOS, "camos.json"), "w", encoding="utf-8") as f:
        json.dump({"n": nombres, "v": v}, f, ensure_ascii=False, separators=(",", ":"))
    log(f"  galería: {sum(len(x) for x in v.values())} camuflajes, {len(nombres)} nombres distintos")


def camos_desde_extra():
    """Rehace camos.json con los archivos extra ya descargados (sin red)."""
    salida, nombres = {}, {}
    for k in range(TROZOS):
        try:
            with open(os.path.join(DATOS, "extra", f"{k}.json"), encoding="utf-8") as f:
                d = json.load(f)
        except OSError:
            continue
        salida.update(d.get("v", {}))
        nombres.update(d.get("s", {}))
    indice_camos(salida, nombres)


def generar(wpcost=None, ids=None):
    if wpcost is None:
        log("  descargando wpcost…")
        wpcost = json.loads(pedir("char.vromfs.bin_u/config/wpcost.blkx"))
    if ids is None:
        with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
            ids = [v["id"] for v in json.load(f)["vehiculos"]]
    mods_info = json.loads(pedir("char.vromfs.bin_u/config/modifications.blkx")).get("modifications", {})
    skins = json.loads(pedir("char.vromfs.bin_u/config/skins.blkx"))
    unlocks = json.loads(pedir("char.vromfs.bin_u/config/unlocks.blkx")).get("unlockable", [])
    if isinstance(unlocks, dict):
        unlocks = list(unlocks.values())
    por_unlock = {u.get("id"): u for u in unlocks if isinstance(u, dict)}
    l_mods = idioma("units_modifications.csv")
    l_skins = idioma("unlocks_skins.csv")
    l_medallas = idioma("unlocks_medals.csv")
    l_menu = {k: v for k, v in idioma("menu.csv").items() if k.startswith("camoType/")}

    # Camuflajes por vehículo
    camos = {}
    for clave, info in skins.items():
        if "/" not in clave or not isinstance(info, dict):
            continue
        uid, skin = clave.split("/", 1)
        camos.setdefault(uid, []).append((skin, info, por_unlock.get(info.get("unlock") or clave)))

    def nombre_skin(uid, skin):
        for k in (f"{uid}/{skin}", f"skin/{skin}", f"camoType/{skin}"):
            x = l_skins.get(k) or l_menu.get(k)
            if x and x[1]:
                return list(x)
        return [bonito(skin)] * 2

    salida = {}
    nombres_mod, nombres_skin = {}, {}
    for uid in ids:
        w = wpcost.get(uid)
        if not isinstance(w, dict):
            continue
        ms = []
        for nom, m in (w.get("modifications") or {}).items():
            if not isinstance(m, dict) or not m.get("tier") or (not m.get("reqExp") and not m.get("value")):
                continue
            ms.append([nom, m.get("tier"), m.get("reqExp") or 0, m.get("value") or 0, clase_mod(nom, mods_info.get(nom)),
                       m.get("openCostGold") or 0, m.get("reqModification") or ""])
            if nom not in nombres_mod:
                x = l_mods.get(f"modification/{nom}") or l_mods.get(nom)
                nombres_mod[nom] = list(x) if x and x[1] else [bonito(nom)] * 2
        cs = []
        for skin, info, un in camos.get(uid, []):
            if info.get("hideUntilUnlocked") and not un:
                continue
            cs.append([skin, *condicion_camo(info, un), info.get("costGold") or 0])
            nombres_skin[f"{uid}/{skin}"] = nombre_skin(uid, skin)
        if ms or cs:
            salida[uid] = {k: x for k, x in (("m", ms), ("c", cs)) if x}
            if w.get("reloadTime_cannon"):  # recarga del cañón con tripulación sin entrenar (calculadora)
                salida[uid]["r"] = w["reloadTime_cannon"]

    carpeta = os.path.join(DATOS, "extra")
    os.makedirs(carpeta, exist_ok=True)
    grupos = {}
    for uid, r in salida.items():
        grupos.setdefault(trozo_de(uid), {})[uid] = r
    for k in range(TROZOS):
        vs = grupos.get(k, {})
        n = {m[0]: nombres_mod[m[0]] for r in vs.values() for m in r.get("m", [])}
        s = {f"{uid}/{c[0]}": nombres_skin[f"{uid}/{c[0]}"] for uid, r in vs.items() for c in r.get("c", [])}
        with open(os.path.join(carpeta, f"{k}.json"), "w", encoding="utf-8") as f:
            json.dump({"v": vs, "n": n, "s": s}, f, ensure_ascii=False, separators=(",", ":"))
    log(f"  extra: {len(salida)} vehículos, {sum(len(r.get('m', [])) for r in salida.values())} modificaciones, "
        f"{sum(len(r.get('c', [])) for r in salida.values())} camuflajes")
    indice_camos(salida, nombres_skin)

    # Medallas
    try:
        arbol = json.loads(urllib.request.urlopen(urllib.request.Request(
            "https://api.github.com/repos/gszabi99/War-Thunder-Datamine/git/trees/master?recursive=1",
            headers={"User-Agent": UA, **({"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}"} if os.environ.get("GITHUB_TOKEN") else {})}),
            timeout=300).read())
        imgs = {p["path"].rsplit("/", 1)[1][:-4] for p in arbol.get("tree", []) if p["path"].startswith("atlases.vromfs.bin_u/medals/") and p["path"].endswith(".png")}
    except Exception as e:  # noqa: BLE001
        log(f"  sin lista de imágenes de medallas: {e}")
        imgs = None
    medallas = []
    for u in unlocks:
        if not isinstance(u, dict) or u.get("type") != "medal":
            continue
        mid = u.get("id")
        n = l_medallas.get(f"{mid}/name")
        if not n or not n[1]:
            continue
        d = l_medallas.get(f"{mid}/desc") or ("", "")
        m = u.get("mode") if isinstance(u.get("mode"), dict) else {}
        unidad = ""
        conds = m.get("condition") or []
        if isinstance(conds, dict):
            conds = [conds]
        for c in conds:
            if isinstance(c, dict) and c.get("type") in ("targetType", "offenderType") and c.get("unitType"):
                unidad = c["unitType"] if isinstance(c["unitType"], str) else c["unitType"][0]
                if c.get("type") == "targetType":
                    break
        medallas.append({
            "id": mid, "p": (u.get("country") or "").replace("country_", ""), "n": list(n),
            "d": list(d) if d[1] else None,
            "c": [m.get("type") or "", m.get("num") or 0, m.get("mulArcade") or 1, m.get("mulRealistic") or 1, m.get("mulHardcore") or 1, unidad],
            "img": (mid in imgs) if imgs is not None else True,
        })
    with open(os.path.join(DATOS, "medallas.json"), "w", encoding="utf-8") as f:
        json.dump(medallas, f, ensure_ascii=False, separators=(",", ":"))
    log(f"  medallas: {len(medallas)}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if "--camos" in sys.argv:
        camos_desde_extra()
    else:
        generar()
