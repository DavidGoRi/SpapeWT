#!/usr/bin/env python3
"""Tienda de SpapeWT: packs de vehículos de la tienda oficial y vehículos del mercado.

* Lee el catálogo público de packs de War Thunder en store.gaijin.net (precio, precio rebajado,
  etiquetas como «Pre-order») y empareja cada vehículo del pack con docs/datos/vehiculos.json.
* docs/datos/tienda.json  → lo que hay ahora en la tienda.
* docs/datos/tienda_hist.json → historial de precios de cada pack (solo se añade: cuándo apareció,
  cada cambio de precio y cuándo desapareció). Con él la web dice qué packs suelen rebajarse.
* docs/datos/mercado.json → vehículos que se pueden comprar y vender en trade.gaijin.net
  (los que tienen «marketplaceItemdefId» en el datamine) y desde cuándo los vemos ahí.
  Los precios del mercado no se pueden leer: trade.gaijin.net pide iniciar sesión.

Se ejecuta desde la acción «Actualizar datos»; la tienda se lee como mucho una vez por hora.
  python tienda.py            (respeta la hora)
  python tienda.py --forzar   (lee ya)
"""
import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
CATALOGO = "https://store.gaijin.net/catalog.php?category=WarThunderPacks"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"
HORAS = 1
NACIONES = {"usa": "usa", "germany": "germany", "ussr": "ussr", "britain": "britain", "japan": "japan", "china": "china",
            "italy": "italy", "france": "france", "sweden": "sweden", "israel": "israel",
            "uk": "britain", "de": "germany", "jp": "japan", "cn": "china", "it": "italy", "fr": "france", "se": "sweden", "il": "israel"}
TIPOS = {"tanks": "tierra", "air": "aviacion", "helicopters": "helicopteros", "navy": "flota"}


def log(*a):
    print(*a, flush=True)


def pedir(url, intentos=3, timeout=60):
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # noqa: BLE001
            if i == intentos - 1:
                raise
            log(f"  reintento {url}: {e}")
            time.sleep(3 * (i + 1))


def leer_json(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def guardar_json(ruta, datos):
    tmp = ruta + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, ruta)


def norm(x):
    return re.sub(r"[^a-z0-9а-я]", "", html.unescape(x or "").lower().replace("ё", "е"))


def precio(txt):
    """«79.99 &euro;» → (79.99, "EUR")"""
    t = html.unescape(re.sub(r"<[^>]+>", " ", txt or "")).strip()
    m = re.search(r"(\d+(?:[.,]\d{1,2})?)", t.replace(" ", ""))
    if not m:
        return None, None
    mon = "EUR" if "€" in t else "USD" if "$" in t else "RUB" if "₽" in t or "руб" in t else "GBP" if "£" in t else None
    return float(m.group(1).replace(",", ".")), mon


# ---------------------------------------------------------------- catálogo
def leer_catalogo():
    packs, vistos = [], set()
    for pag in range(1, 30):
        s = pedir(CATALOGO + (f"&page={pag}" if pag > 1 else ""))
        trozos = re.split(r'<div class="showcase__item product-widget', s)[1:]
        nuevos = 0
        for tr in trozos:
            m = re.search(r'data-cart-item-id="(\d+)"', tr)
            if not m or m.group(1) in vistos:
                continue
            vistos.add(m.group(1))
            nuevos += 1
            packs.append(leer_pack(m.group(1), tr))
        if not nuevos:
            break
    return packs


def leer_pack(pid, tr):
    tit = re.search(r'product-widget-description__title">\s*(.*?)\s*</div>', tr, re.S)
    img = re.search(r'data-src="([^"]+)"', tr)
    caja = re.search(r'showcase-item-price">(.*?)</div>', tr, re.S)
    caja = caja.group(1) if caja else ""
    viejo = re.search(r'showcase-item-price__old[^>]*>(.*?)</span>', caja, re.S)
    nuevo = re.search(r'showcase-item-price__new[^>]*>(.*?)</span>', caja, re.S)
    normal = re.search(r'showcase-item-price__default[^>]*>(.*?)</span>', caja, re.S)
    if viejo and nuevo:
        p, mon = precio(nuevo.group(1))
        po, _ = precio(viejo.group(1))
    else:
        p, mon = precio((normal or nuevo).group(1) if (normal or nuevo) else "")
        po = None
    etiquetas = [html.unescape(x).strip() for x in re.findall(r'product-badge__item">\s*([^<]*?)\s*<', tr) if x.strip()]
    vehs = []
    for li in re.findall(r"<li>(.*?)</li>", tr, re.S):
        clases = re.findall(r'<i class="flag ([a-z0-9_-]+)"', li)
        nac = next((NACIONES[c] for c in clases if c in NACIONES), None)
        tipo = next((TIPOS[c] for c in clases if c in TIPOS), None)
        rango = next((int(c[5:]) for c in clases if re.fullmatch(r"rank-\d+", c)), None)
        if not nac or not tipo:
            continue
        nombre = html.unescape(re.sub(r"<[^>]+>", "", li)).replace("*", "").strip()
        vehs.append({"n": nombre, "p": nac, "c": tipo, "r": rango})
    if mon == "USD":
        # Desde los servidores de GitHub (EE. UU.) la tienda enseña dólares, pero las cifras son las mismas que en
        # euros (comprobado pack a pack el 2026-12-05): se guardan como euros para que el historial no se mezcle.
        mon = "EUR"
    d = round((1 - p / po) * 100) if p and po and po > p else 0
    return {"id": int(pid), "t": html.unescape(re.sub(r"\s+", " ", tit.group(1))).strip() if tit else f"Pack {pid}",
            "u": f"https://store.gaijin.net/story.php?id={pid}", "img": img.group(1) if img else None,
            "p": p, "po": po if d else None, "d": d, "mon": mon, "b": etiquetas, "vs": vehs}


# ---------------------------------------------------------------- emparejar con los vehículos
CIRILICO = str.maketrans("АВСЕНКМОРТХаеорсухіІ", "ABCEHKMOPTXaeopcyxiI")
SOBRA = re.compile(r"\b(tank|fighter|aircraft|plane|helicopter|bomber|pack)\b", re.I)


def limpio(x):
    x = html.unescape(x or "").translate(CIRILICO).replace("“", '"').replace("”", '"').replace("'", '"')
    x = re.sub(r"\bArado\b", "Ar", x)
    x = re.sub(r"\bJA 37", "JA37", x)
    return re.sub(r"\s+", " ", SOBRA.sub(" ", x)).strip()


def fichas(x):
    return set(re.findall(r"[a-z0-9]+", limpio(x).lower()))


def emparejar(packs, vehiculos):
    por_nac = {}
    for v in vehiculos:
        por_nac.setdefault(v["p"], []).append(v)
    orden = lambda x: lambda v: (v["o"] not in ("premium", "evento"), v.get("r") != x["r"], bool(v.get("oc")), v["id"].endswith("_sm"), len(v["id"]))
    sin = 0
    for pk in packs:
        ids, otros = [], []
        for x in pk.pop("vs"):
            cands = [v for v in por_nac.get(x["p"], []) if v["c"] == x["c"] or (x["c"] == "flota" and v["c"] == "costera")]
            nom = limpio(x["n"])
            sin_par = re.sub(r"\s*\([^)]*\)\s*$", "", nom)
            elegido = None
            for n in dict.fromkeys((norm(nom), norm(sin_par))):
                ok = [v for v in cands if n and n in (norm(limpio(v["n"])), norm(limpio(v.get("f"))))]
                if ok:
                    elegido = sorted(ok, key=orden(x))[0]
                    break
            if not elegido:  # todas las palabras del nombre de la tienda están en el nombre del vehículo
                fx = fichas(nom)
                ok = [(len((fichas(v["n"]) | fichas(v.get("f"))) - fx), v) for v in cands if len(fx) >= 2 and fx <= (fichas(v["n"]) | fichas(v.get("f")))]
                if ok:
                    m = min(a for a, _ in ok)
                    elegido = sorted([v for a, v in ok if a == m], key=orden(x))[0]
            if not elegido:  # el nombre corto del vehículo está dentro del de la tienda («Ka-50 "Black Shark"» → Ka-50)
                fx = fichas(nom)
                ok = [(len(fichas(v["n"])), v) for v in cands if v["o"] in ("premium", "evento") and fichas(v["n"]) and fichas(v["n"]) <= fx
                      and any(len(t) >= 4 or re.search(r"\d", t) for t in fichas(v["n"]))]
                if ok:
                    m = max(a for a, _ in ok)
                    elegido = sorted([v for a, v in ok if a == m], key=orden(x))[0]
            if elegido and elegido["id"] not in ids:
                ids.append(elegido["id"])
            elif not elegido:
                otros.append(x["n"])
                sin += 1
        pk["v"], pk["vn"] = ids, otros
    return sin


# ---------------------------------------------------------------- historial
def anotar_historial(packs, hoy):
    ruta = os.path.join(DATOS, "tienda_hist.json")
    h = leer_json(ruta, {}) or {}
    ahora = {str(p["id"]) for p in packs}
    cambios = 0
    for p in packs:
        r = h.setdefault(str(p["id"]), {"t": p["t"], "v": p["v"], "a": hoy, "h": []})
        r["t"], r["v"] = p["t"], p["v"]
        r.pop("x", None)  # ha vuelto a la tienda
        ultimo = r["h"][-1] if r["h"] else None
        punto = [hoy, p["p"], p["d"], p["mon"]]
        if not ultimo or ultimo[1:] != punto[1:]:
            r["h"].append(punto)
            cambios += 1
    for k, r in h.items():
        if k not in ahora and not r.get("x"):
            r["x"] = hoy  # ya no está en la tienda
            cambios += 1
    if cambios or not os.path.exists(ruta):
        guardar_json(ruta, h)
    return h


def resumen_historial(h):
    """Por pack: veces rebajado, mayor descuento, último descuento y precio más bajo visto."""
    out = {}
    for k, r in h.items():
        rebajas = [x for x in r["h"] if x[2]]
        out[k] = {"r": len({x[0][:7] for x in rebajas}), "dm": max((x[2] for x in rebajas), default=0),
                  "ul": rebajas[-1][0] if rebajas else None, "min": min((x[1] for x in r["h"] if x[1]), default=None), "a": r.get("a")}
    return out


# ---------------------------------------------------------------- mercado
def anotar_mercado(vehiculos, hoy):
    """mercado.json: {id: fecha en que lo vimos en el mercado por primera vez}. La primera vez se usa la fecha de salida."""
    ruta = os.path.join(DATOS, "mercado.json")
    m = leer_json(ruta, None)
    primera = m is None
    m = m or {}
    nuevos = 0
    for v in vehiculos:
        if v.get("mk") and v["id"] not in m:
            m[v["id"]] = (v.get("fs") or None) if primera else hoy
            nuevos += 1
    if nuevos or primera:
        guardar_json(ruta, m)
    return nuevos


def main():
    forzar = "--forzar" in sys.argv
    ruta = os.path.join(DATOS, "tienda.json")
    vehiculos = (leer_json(os.path.join(DATOS, "vehiculos.json"), {}) or {}).get("vehiculos", [])
    hoy = dt.date.today().isoformat()
    log("Tienda…")
    n = anotar_mercado(vehiculos, hoy)
    log(f"  mercado: {sum(1 for v in vehiculos if v.get('mk'))} vehículos ({n} nuevos)")
    actual = leer_json(ruta, {}) or {}
    try:
        edad = dt.datetime.utcnow() - dt.datetime.strptime(actual.get("leido", ""), "%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        edad = None
    if not forzar and edad is not None and edad < dt.timedelta(hours=HORAS, minutes=-5):
        log("  tienda leída hace menos de una hora")
        return
    try:
        packs = leer_catalogo()
    except Exception as e:  # noqa: BLE001
        log(f"  ::warning::no se pudo leer la tienda: {e}")
        return
    if len(packs) < 10:
        log(f"  ::warning::la tienda solo devolvió {len(packs)} packs; se deja lo anterior")
        return
    sin = emparejar(packs, vehiculos)
    hist = anotar_historial(packs, hoy)
    res = resumen_historial(hist)
    for p in packs:
        p["hs"] = res.get(str(p["id"]))
    datos = {"leido": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"), "fuente": "https://store.gaijin.net/",
             "packs": packs, "fuera": [{"id": int(k), "t": r["t"], "v": r["v"], "x": r["x"], **res[k]} for k, r in hist.items() if r.get("x")]}
    sin_fecha = {k: v for k, v in datos.items() if k != "leido"}
    viejo = {k: v for k, v in actual.items() if k != "leido"}
    # Solo se reescribe si cambia algo (o una vez cada 6 horas, para que se vea que sigue al día)
    if sin_fecha != viejo or edad is None or edad > dt.timedelta(hours=6):
        guardar_json(ruta, datos)
    log(f"  {len(packs)} packs, {sum(1 for p in packs if p['d'])} rebajados, {sin} vehículos sin emparejar")


if __name__ == "__main__":
    main()
