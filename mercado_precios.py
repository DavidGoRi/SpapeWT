#!/usr/bin/env python3
"""Precios del mercado (trade.gaijin.net) para SpapeWT.

El mercado solo enseña los precios con la sesión iniciada, así que no se lee solo: cuando el usuario lo pide,
Claude abre trade.gaijin.net con su sesión en el navegador de la app, recorre los vehículos (filtro Tanque, Avión,
Helicóptero y Barco) y la ficha de cada uno, y guarda lo leído en un JSON con una fila por vehículo:

  [nombre del mercado (hashname), nombre visible, en venta, precio más bajo, compradores, mejor compra,
   mediana 30 días, mínimo 30 días, máximo 30 días, mediana 7 días, puntos del historial, primera fecha (dd.mm),
   (opcional) serie del gráfico «Historial de precios»: [[AAAA-MM-DD, precio mediano de ese día], …]]

La serie de cada escaneo se une a la que ya había ("s", un punto por día; el escaneo nuevo manda en los días que
se repiten), así el historial completo de cada vehículo crece aunque el gráfico del mercado solo enseñe una parte.
Ver mercado_escaneo.js para leer la serie del gráfico.

  python mercado_precios.py escaneo.json [AAAA-MM-DD]

Actualiza docs/datos/mercado_precios.json (solo se añade: un punto por vehículo y escaneo) y calcula para cada
vehículo si está bien de precio comparando el precio más bajo de ahora con lo que se ha vendido el último mes.
"""
import datetime as dt
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
PAISES = {"usa": "usa", "germany": "germany", "ussr": "ussr", "britain": "britain", "great britain": "britain", "uk": "britain",
          "japan": "japan", "china": "china", "italy": "italy", "france": "france", "sweden": "sweden", "israel": "israel"}
PAISES_ES = {"EEUU": "usa", "Alemania": "germany", "URSS": "ussr", "Gran Bretaña": "britain", "Japón": "japan", "China": "china",
             "Italia": "italy", "Francia": "france", "Suecia": "sweden", "Israel": "israel"}
BUENO, CARO = 0.90, 1.15  # precio de ahora / mediana del último mes
SERIES = os.path.join(DATOS, "mercado-serie")  # historial diario completo, un archivo por vehículo (se baja al abrir su ficha)
DIAS_CORTA = 95  # en mercado_precios.json solo van los últimos 95 días (listas de 3 meses y «Precio justo»)


def clave_archivo(hn):
    return re.sub(r"[^a-z0-9]+", "_", (hn or "").lower()).strip("_")[:80] or "x"


def compacta(serie):
    """[[fecha, precio], …] de los últimos DIAS_CORTA días → (primer día, [precio o None por cada día])."""
    if not serie:
        return None, []
    fin = dt.date.fromisoformat(serie[-1][0])
    ini = max(dt.date.fromisoformat(serie[0][0]), fin - dt.timedelta(days=DIAS_CORTA - 1))
    dias = dict(serie)
    lista = [dias.get((ini + dt.timedelta(days=i)).isoformat()) for i in range((fin - ini).days + 1)]
    return ini.isoformat(), lista


def norm(x):
    return re.sub(r"[^a-z0-9]", "", (x or "").lower())


def emparejar(hn, vehiculos, visible=None):
    m = re.match(r"id(\d+)_", hn)
    if m:
        mk = int(m.group(1))
        for v in vehiculos:
            if v.get("mk") == mk:
                return v["id"]
    hn = re.sub(r"^items_", "", re.sub(r"[^ -~À-ɏЀ-ӿ]", "", hn)).strip()
    m = re.match(r"(.+?)\s*\(([^()]+)\)\s*$", hn)
    nombre, pais = (m.group(1), PAISES.get(m.group(2).lower())) if m else (hn, None)
    n = norm(nombre)
    cands = [v for v in vehiculos if (not pais or v["p"] == pais) and n in (norm(v["n"]), norm(v.get("f")))]
    cands.sort(key=lambda v: (not v.get("mk"), len(v["id"])))
    if cands:
        return cands[0]["id"]
    n2 = norm(hn.replace("-", " "))  # «Type-62» y parecidos
    cands = [v for v in vehiculos if v.get("mk") and n2 in (norm(v["n"]), norm(v.get("f")))]
    if cands:
        return cands[0]["id"]
    # Último intento: el nombre que se ve («T-10A (URSS)») contra los vehículos del mercado de esa nación, por palabras
    m = re.match(r"(.+?)\s*\(([^()]+)\)\s*$", visible or "")
    nom, pais = (m.group(1), PAISES_ES.get(m.group(2))) if m else (visible or "", None)
    fx = palabras(nom) | palabras(hn)
    mejor, punt = None, 0.0
    for v in vehiculos:
        if not v.get("mk") or (pais and v["p"] != pais):
            continue
        fv = palabras(v["n"]) | palabras(v.get("f")) | palabras(v.get("es"))
        if not fv:
            continue
        pn = palabras(v["n"]) or fv
        p = (1 + len(pn) / 100) if pn <= fx else 0  # todas las palabras del nombre corto; gana el más concreto
        if p > punt:
            mejor, punt = v, p
    if mejor and punt >= 0.99:
        return mejor["id"]
    # Vehículo recién llegado al mercado cuyo número aún no trae el datamine: nombre exacto y misma nación
    exactos = [v for v in vehiculos if (not pais or v["p"] == pais) and norm(nom) in (norm(v["n"]), norm(v.get("f")), norm(v.get("es")))]
    if len(exactos) == 1:
        return exactos[0]["id"]
    # Variante por año: «MBK-161 (1943) (USSR)» es ussr_mbk_161_1943 (en el juego se llama «MBK-161 early»)
    m = re.match(r"(.+?)\s*\((\d{4})\)\s*\(([^()]+)\)\s*$", hn)
    if m:
        base = re.sub(r"[^a-z0-9]+", "_", m.group(1).lower()).strip("_")
        pais = PAISES.get(m.group(3).lower())
        por_id = [v for v in vehiculos if (not pais or v["p"] == pais) and v["id"].lower().endswith(f"{base}_{m.group(2)}")]
        if len(por_id) == 1:
            return por_id[0]["id"]
    return None


def palabras(x):
    x = (x or "").lower().replace("т", "t").replace("а", "a")
    return {w for w in re.findall(r"[a-z0-9]+", x) if w not in ("mk", "the", "tank", "class", "de", "items")}


def veredicto(precio, med, pts):
    if not precio or not med or pts < 4:
        return "pocos"
    r = precio / med
    return "bueno" if r <= BUENO else "caro" if r >= CARO else "normal"


def main():
    filas = json.load(open(sys.argv[1], encoding="utf-8"))
    fecha = sys.argv[2] if len(sys.argv) > 2 else dt.date.today().isoformat()
    vehiculos = json.load(open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8"))["vehiculos"]
    ruta = os.path.join(DATOS, "mercado_precios.json")
    try:
        datos = json.load(open(ruta, encoding="utf-8"))
    except (OSError, ValueError):
        datos = {"escaneos": [], "v": {}}
    primero = not datos["escaneos"]
    if fecha not in datos["escaneos"]:
        datos["escaneos"].append(fecha)
    vistos = set()
    sin = []
    for fila in filas:
        hn, nombre, nventa, desde, ncompra, compra, med, mn, mx, med7, pts, ini = fila[:12]
        serie = fila[12] if len(fila) > 12 else None
        vistos.add(hn)
        if hn not in datos["v"]:  # mismo nombre con otros espacios (los «duros» de Bf 110 C-6): se sigue su historial
            igual = [k for k in datos["v"] if " ".join(k.split()) == " ".join(hn.split())]
            if igual:
                datos["v"][hn] = datos["v"].pop(igual[0])
        r = datos["v"].get(hn)
        if not r:
            r = datos["v"][hn] = {"n": nombre, "id": emparejar(hn, vehiculos, nombre), "a": fecha, "h": []}
            if primero:  # en el primer escaneo, «nuevo» = su historial empieza hace menos de 14 días
                r["a"] = None
        r["n"] = nombre
        if not r.get("id"):
            r["id"] = emparejar(hn, vehiculos, nombre)
            if not r["id"]:
                sin.append(hn)
        r["h"] = [x for x in r["h"] if x[0] != fecha] + [[fecha, desde, nventa, compra]]
        r["m"] = {"med": med, "min": mn, "max": mx, "med7": med7, "pts": pts, "ini": ini}
        clave = clave_archivo(hn)
        ruta_s = os.path.join(SERIES, clave + ".json")
        try:
            completa = json.load(open(ruta_s, encoding="utf-8"))
        except (OSError, ValueError):
            completa = []
        dias = {d: p for d, p in (r.pop("s", None) or []) + completa}
        if serie:
            dias.update({d: round(p, 2) for d, p in serie if p and re.match(r"\d{4}-\d{2}-\d{2}$", d)})
        if dias:
            completa = sorted([d, p] for d, p in dias.items())
            os.makedirs(SERIES, exist_ok=True)
            with open(ruta_s, "w", encoding="utf-8") as f:
                json.dump(completa, f, separators=(",", ":"))
            r["s0"], r["sp"] = compacta(completa)
            r["sf"], r["sn"], r["si"] = clave, len(completa), completa[0][0]
        r["vd"] = veredicto(desde, med, pts or 0)
        r.pop("x", None)
    for hn, r in datos["v"].items():
        if hn not in vistos and not r.get("x"):
            r["x"] = fecha  # ya no hay nadie vendiéndolo
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))
    cuenta = {}
    for hn in vistos:
        cuenta[datos["v"][hn]["vd"]] = cuenta.get(datos["v"][hn]["vd"], 0) + 1
    print(f"{len(vistos)} vehículos · {cuenta} · sin emparejar: {sin}")


if __name__ == "__main__":
    main()
