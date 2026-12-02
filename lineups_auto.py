#!/usr/bin/env python3
"""Genera cientos de lineups por modo a partir de los datos del juego.

Para cada modo, nación y BR máxima (en pasos de 0.3) arma lineups con reglas:
  * todos los vehículos dentro de 1.0 de BR (el máximo del modo que se juega),
  * variedad de tipos (no más de 3 del mismo tipo ni 2 de la misma familia del árbol),
  * en tierra: carros + antiaéreo + avión de apoyo + helicóptero cuando existen a esa BR
    (los aviones con su BR de batallas de tierra),
  * versiones: solo árbol, con premium y, según el modo, blindaje/movilidad o cazas/ataque.
Se quitan las repetidas. Los textos (título, descripción y consejos) los compone la web
en español o inglés a partir de esta estructura, así el archivo es pequeño.

Salida: docs/datos/lineups/<modo>.json  (se regenera con los vehículos, una vez por semana)
"""
import json
import os

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")

MODOS = {  # modo: (índice de BR, categoría principal)
    "tierra_rb": (1, "tierra"), "tierra_ab": (0, "tierra"), "tierra_sb": (2, "tierra"),
    "aire_rb": (1, "aviacion"), "aire_ab": (0, "aviacion"), "aire_sb": (2, "aviacion"),
    "naval_flota": (1, "flota"), "naval_costera": (1, "costera"), "helis": (0, "helicopteros"),
}
VARIANTES = {
    "tierra": ["arbol", "premium", "blindaje", "movilidad"],
    "aviacion": ["arbol", "premium", "cazas", "ataque"],
    "flota": ["arbol", "premium", "pesados", "ligeros"],
    "costera": ["arbol", "premium", "torpedos", "canoneras"],
    "helicopteros": ["arbol", "premium", "ataque_h", "utilitarios", "trio", "pareja"],
}
MINIMO = {"tierra": 4, "aviacion": 3, "flota": 3, "costera": 3, "helicopteros": 2}
TAMANO = {"tierra": 5, "aviacion": 5, "flota": 5, "costera": 5, "helicopteros": 4}

ES_CAZA = ("Caza", "Caza a reacción", "Interceptor", "Caza antiaéreo")
ES_ATAQUE = ("Avión de ataque", "Asalto", "Dron de ataque", "Bombardero en picado", "Torpedero")
PESADOS_NAV = ("Acorazado", "Crucero de batalla", "Crucero pesado")
TORPEDOS = ("Lancha torpedera", "Cañonera torpedera")
LIGEROS_NAV = ("Destructor", "Crucero ligero", "Fragata")
CANONERAS = ("Cañonera", "Cañonera pesada", "Lancha blindada", "Cazasubmarinos", "Fragata")


def br_en(v, modo, i):
    """BR del vehículo en ese modo (en tierra, los aviones usan su BR de batallas de tierra)."""
    if modo.startswith("tierra") and v["c"] == "aviacion" and v.get("brt") and v["brt"][i] is not None:
        return v["brt"][i]
    return v["br"][i]


def rol_de(v, modo):
    t = v["st"][0]
    if v["c"] == "helicopteros":
        return "heli"
    if modo.startswith("tierra"):
        if v["c"] == "aviacion":
            return "aire"
        if t == "Antiaéreo":
            return "antiaereo"
        if t in ("Cazacarros", "Lanzamisiles"):
            return "cazacarros"
        if t == "Tanque ligero":
            return "explorador"
        return "principal"
    if v["c"] == "aviacion":
        if t in ES_CAZA or t == "Hidroavión":
            return "caza"
        if "Bombardero" in t:
            return "bombardero"
        return "ataque"
    return "principal"


def elegir(cands, n, extra, elegidos, max_tipo=3, max_grupo=2):
    usados_t, usados_g = {}, {}
    for e in elegidos:
        usados_t[e["st"][0]] = usados_t.get(e["st"][0], 0) + 1
        if e.get("g"):
            usados_g[e["g"]] = usados_g.get(e["g"], 0) + 1
    tomados = 0
    for s, v in sorted(cands, key=lambda x: -x[0]):
        if tomados >= n or any(e["id"] == v["id"] for e in elegidos):
            continue
        t = v["st"][0]
        if usados_t.get(t, 0) >= max_tipo or (v.get("g") and usados_g.get(v["g"], 0) >= max_grupo):
            continue
        elegidos.append(v)
        usados_t[t] = usados_t.get(t, 0) + 1
        if v.get("g"):
            usados_g[v["g"]] = usados_g.get(v["g"], 0) + 1
        tomados += 1


def generar_modo(modo, vehiculos):
    i, cat = MODOS[modo]
    salida, vistos = [], set()
    utiles = [v for v in vehiculos if not v["oc"] and not v["id"].endswith("_sm")]
    for nacion in sorted({v["p"] for v in utiles}):
        propios = [v for v in utiles if v["p"] == nacion]
        principales = [v for v in propios if v["c"] == cat and br_en(v, modo, i) is not None]
        tops = sorted({br_en(v, modo, i) for v in principales})
        for top in tops:
            suelo = round(top - 1.0, 2)
            en_rango = lambda v: (b := br_en(v, modo, i)) is not None and suelo - 0.01 <= b <= top + 0.01
            for var in VARIANTES[cat]:
                permitido = (lambda v: v["o"] == "arbol") if var != "premium" else (lambda v: True)
                def puntos(v):
                    b = br_en(v, modo, i)
                    s = (b - suelo) * 1.5 + (0.2 if v["o"] == "arbol" else 0.25 if var == "premium" else 0) + (v["mul"][i] or 0) * 0.03
                    t = v["st"][0]
                    if var == "blindaje":
                        s += {"Tanque pesado": 1.0, "Cazacarros": 0.5, "Tanque medio": 0.4, "Tanque ligero": -0.8}.get(t, 0)
                    elif var == "movilidad":
                        s += {"Tanque ligero": 1.0, "Tanque medio": 0.3, "Tanque pesado": -1.0, "Cazacarros": -0.3}.get(t, 0)
                    elif var == "cazas":
                        s += 1.0 if t in ES_CAZA else -2.0
                    elif var == "ataque":
                        s += 1.0 if (t in ES_ATAQUE or "Bombardero" in t) else 0
                    elif var == "pesados":
                        s += 1.0 if t in PESADOS_NAV else 0
                    elif var == "torpedos":
                        s += 1.0 if t in TORPEDOS else 0
                    elif var == "ligeros":
                        s += 1.0 if t in LIGEROS_NAV else -0.5
                    elif var == "canoneras":
                        s += 1.0 if t in CANONERAS else -0.5
                    elif var == "ataque_h":
                        s += 1.0 if t == "Helicóptero de ataque" else -1.0
                    elif var == "utilitarios":
                        s += 1.0 if t == "Helicóptero utilitario" else -0.3
                    return s
                base = [(puntos(v), v) for v in principales if en_rango(v) and permitido(v)]
                if cat == "tierra":
                    base = [x for x in base if x[1]["st"][0] != "Antiaéreo"]
                # El vehículo de la BR máxima tiene que estar (si no, la lineup sería de otra BR)
                if not any(abs(br_en(v, modo, i) - top) < 0.01 for _, v in base):
                    continue
                elegidos = []
                cima = max(base, key=lambda x: (br_en(x[1], modo, i), x[0]))[1]
                elegidos.append(cima)
                tam = 3 if var == "trio" else 2 if var == "pareja" else TAMANO[cat]
                elegir(base, tam - 1, None, elegidos, max_tipo=4 if cat == "helicopteros" else 3)
                if len(elegidos) < (2 if var == "pareja" else MINIMO[cat]):
                    continue
                if var == "cazas" and sum(1 for v in elegidos if v["st"][0] in ES_CAZA) < 3:
                    continue
                if var == "ataque" and not any(v["st"][0] in ES_ATAQUE or "Bombardero" in v["st"][0] for v in elegidos):
                    continue
                if cat == "tierra":
                    aa = [(puntos(v), v) for v in propios if v["c"] == "tierra" and v["st"][0] == "Antiaéreo" and en_rango(v) and permitido(v)]
                    elegir(aa, 1, None, elegidos, max_tipo=9)
                    if top >= 2.3:
                        aire = [(puntos(v) + (0.5 if v["st"][0] in ES_ATAQUE else 0), v) for v in propios
                                if v["c"] == "aviacion" and en_rango(v) and permitido(v) and "Bombardero pesado" not in v["st"]]
                        elegir(aire, 1, None, elegidos, max_tipo=9)
                        helis = [(puntos(v), v) for v in propios if v["c"] == "helicopteros" and en_rango(v) and permitido(v)]
                        elegir(helis, 1, None, elegidos, max_tipo=9)
                if var == "premium" and all(v["o"] == "arbol" for v in elegidos):
                    continue  # igual que la de solo árbol
                clave = (nacion, frozenset(v["id"] for v in elegidos))
                if clave in vistos:
                    continue
                vistos.add(clave)
                bajo = min(br_en(v, modo, i) for v in elegidos)
                salida.append({
                    "p": nacion, "t": top, "b": bajo, "var": var,
                    "v": [[v["id"], rol_de(v, modo)] for v in elegidos],
                })
    salida.sort(key=lambda l: (l["t"], l["p"], VARIANTES[cat].index(l["var"])))
    return salida


def main():
    with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
        vehiculos = json.load(f)["vehiculos"]
    from vehiculos_util import completar
    completar(vehiculos)
    carpeta = os.path.join(DATOS, "lineups")
    os.makedirs(carpeta, exist_ok=True)
    total = 0
    resumen = {}
    for modo in MODOS:
        lista = generar_modo(modo, vehiculos)
        total += len(lista)
        resumen[modo] = len(lista)
        ruta = os.path.join(carpeta, f"{modo}.json")
        nuevo = json.dumps({"modo": modo, "lineups": lista}, ensure_ascii=False, separators=(",", ":"))
        try:
            with open(ruta, encoding="utf-8") as f:
                if f.read() == nuevo:
                    continue
        except OSError:
            pass
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(nuevo)
    with open(os.path.join(carpeta, "indice.json"), "w", encoding="utf-8") as f:
        json.dump(resumen, f, ensure_ascii=False, indent=1)
    print("lineups automáticas:", ", ".join(f"{k} {v}" for k, v in resumen.items()), f"(total {total})")


if __name__ == "__main__":
    main()
