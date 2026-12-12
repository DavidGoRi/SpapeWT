"""Datos sacados del archivo completo de noticias (desde 2015):

- docs/datos/noticias-archivo/historia.json
    actualizaciones: cada actualización grande con la fecha de su avance (teaser/trailer) y de su salida
                     («Meet the "X" Major Update!», «Update 1.57 "X" released!»…).
    rebajas: fechas de las rebajas grandes de cada año (mayo, verano, cumpleaños, Black Friday, invierno).
  La web calcula con esto la fecha aproximada de la próxima actualización y cuándo suelen llegar las rebajas.

- docs/datos/noticias-archivo/vehiculos.json
    n: {id noticia: [fecha, etiqueta, título, título_es, url]}
    v: {id vehículo: [ids de noticias cuyo título nombra el vehículo]}
  Para la sección «En las noticias» de la ficha. Solo se mira el título (no el texto entero) y, si un
  nombre está dentro de otro más largo (T-34 dentro de T-34-85), cuenta solo el largo.

Se ejecuta desde actualizar.py (paso «historico») y también a mano: python historico.py
"""
import glob
import json
import os
import re
import unicodedata

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
ARCHIVO = os.path.join(DATOS, "noticias-archivo")

COMILLAS = r"[“\"”«]([^”\"“»]{2,40})[”\"»]|'([^']{2,40})'"
SALIDA = [
    re.compile(r"^(?:meet|welcome to)\b.*\bupdate\b", re.I),
    re.compile(r"\bupdate\b.*\breleased\b", re.I),
    re.compile(r"^major update\b", re.I),
    re.compile(r"^update \d\.\d+\s*[“\"']", re.I),
]
AVANCE = re.compile(r"\b(teaser|trailer)\b", re.I)
NO_ES = re.compile(r"fan-made|dev server|hotfix|survey results|winners|giveaway|trophy|pre-?order|community update|roadmap", re.I)

REBAJAS = [
    ("mayo", re.compile(r"\bmay sale\b|huge sale in war thunder|big in-game sale|huge may sale", re.I)),
    ("verano", re.compile(r"summer sale", re.I)),
    ("cumple", re.compile(r"war thunder.{0,4}s? (\d+\w* )?(birthday|anniversary)|birthday sale|birthday: discounts|discounts for war thunder.s", re.I)),
    ("blackfriday", re.compile(r"black friday", re.I)),
    ("invierno", re.compile(r"winter sale|new year sale|holiday sale|seasonal discounts", re.I)),
]
ETIQ_REBAJA = {"Shop", "Special", "News", "Update"}

# Nombres de una sola palabra que son palabras corrientes en inglés: darían coincidencias falsas
COMUNES = {
    "achilles", "archer", "avenger", "badger", "beast", "bison", "boxer", "buffalo", "challenger", "chieftain",
    "comet", "crusader", "defender", "eagle", "falcon", "fox", "fury", "hawk", "hellcat", "hornet", "hunter",
    "jaguar", "lightning", "lynx", "marder", "mosquito", "mustang", "panther", "puma", "ram", "ranger", "scorpion",
    "skyraider", "spectre", "storm", "tiger", "tornado", "typhoon", "valiant", "viking", "warrior", "wolf",
    "wolverine", "phantom", "harrier", "jackal", "centurion", "conqueror", "cromwell", "churchill", "sherman",
    "grant", "lee", "stuart", "chaffee", "patton", "pershing", "walker", "bulldog", "sheridan", "abrams",
    "leopard", "gepard", "wiesel", "ratel", "rooikat", "olifant", "eland", "type", "object", "project",
    "mistral", "rapier", "starfighter", "intruder", "vampire", "venom", "meteor", "spitfire", "tempest", "striker",
    "typhoon", "sea fury", "swift", "lancaster", "wellington", "hampden", "beaufighter", "mosquito",
}


def leer(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def guardar(ruta, datos):
    """Escribe solo si cambia (así no hay un commit por ejecución)."""
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    try:
        with open(ruta, encoding="utf-8") as f:
            if f.read() == texto:
                return False
    except OSError:
        pass
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(texto)
    return True


def todas(noticias=None):
    """Noticias recientes + archivo, sin repetir, de la más antigua a la más nueva."""
    lista = list(noticias if noticias is not None else (leer(os.path.join(DATOS, "noticias.json"), {}) or {}).get("noticias", []))
    for f in glob.glob(os.path.join(ARCHIVO, "[0-9]*.json")):
        lista += (leer(f, {}) or {}).get("noticias", [])
    vistos, unicas = set(), []
    for n in lista:
        if not n.get("fecha") or str(n.get("id")) in vistos:
            continue
        vistos.add(str(n.get("id")))
        unicas.append(n)
    unicas.sort(key=lambda n: (n["fecha"], int(n["id"]) if str(n["id"]).isdigit() else 0))
    return unicas


def nombre_de(titulo):
    m = re.search(COMILLAS, titulo)
    if m:
        return (m.group(1) or m.group(2)).strip()
    # Sin comillas: «Seek & Destroy Update Teaser»
    m = re.match(r"^(.+?)\s+(?:major\s+)?update\s+(?:teaser|trailer)", titulo, re.I)
    return m.group(1).strip() if m else None


def clave(nombre):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", re.sub(r"['’`´]", "", nombre.lower())).encode("ascii", "ignore").decode()).strip()


def actualizaciones(lista):
    salidas, avances = {}, {}
    for n in lista:
        t = n.get("titulo") or ""
        if NO_ES.search(t) or not re.search(r"update", t, re.I):
            continue
        nom = nombre_de(t)
        if not nom or len(clave(nom)) < 3 or re.fullmatch(r"[\d. ]+", nom):
            continue
        k = clave(nom)
        if AVANCE.search(t):
            avances.setdefault(k, [n["fecha"], n["id"]])
        elif any(p.search(t) for p in SALIDA):
            if k not in salidas:
                ver = re.search(r"\b(\d\.\d{2,3})\b", t)
                salidas[k] = {"nombre": nom, "ver": ver.group(1) if ver else None, "salida": [n["fecha"], n["id"]]}
    res = []
    for k, s in salidas.items():
        a = avances.get(k)
        s = dict(s)
        if a and a[0] <= s["salida"][0]:
            s["avance"] = a
        res.append(s)
    # Avances de una actualización que aún no ha salido
    for k, a in avances.items():
        if k not in salidas and a[0] > max((s["salida"][0] for s in salidas.values()), default=""):
            nom = nombre_de(next((n["titulo"] for n in lista if n["id"] == a[1]), "")) or k
            res.append({"nombre": nom, "ver": None, "avance": a, "salida": None})
    res.sort(key=lambda s: (s["salida"] or s["avance"])[0])
    return res


def rebajas(lista):
    res = {k: {} for k, _ in REBAJAS}
    for n in lista:
        if n.get("etiqueta") not in ETIQ_REBAJA:
            continue
        t = n.get("titulo") or ""
        for k, p in REBAJAS:
            if p.search(t):
                anio = n["fecha"][:4]
                # Black Friday del 1 de diciembre o rebajas de invierno de enero cuentan para el año de la temporada
                if k == "invierno" and n["fecha"][5:7] == "01":
                    anio = str(int(anio) - 1)
                res[k].setdefault(anio, [n["fecha"], n["id"]])
                break
    return {k: [v for _, v in sorted(d.items())] for k, d in res.items()}


def menciones(lista, vehiculos):
    nombres = {}
    for v in vehiculos:
        if v.get("oc"):
            continue
        for nom in {v.get("n"), v.get("f")}:
            if not nom:
                continue
            k = clave(nom)
            toks = k.split()
            if len(k) < 3 or not toks or (len(toks) == 1 and (k in COMUNES or k.isdigit())):
                continue
            nombres.setdefault(tuple(toks), set()).add(v["id"])
    largo = max((len(k) for k in nombres), default=1)
    tabla, por_veh = {}, {}
    for n in lista:
        toks = clave(n.get("titulo") or "").split()
        hallados = []  # (inicio, fin, ids)
        for i in range(len(toks)):
            for L in range(min(largo, len(toks) - i), 0, -1):
                ids = nombres.get(tuple(toks[i:i + L]))
                # Un nombre de una palabra seguido de una designación («Vautour IIN») es otro vehículo
                if ids and L == 1 and not any(c.isdigit() for c in toks[i]) and i + 1 < len(toks) \
                        and re.fullmatch(r"[ivx]+[a-z]?|mk|ausf|.*\d.*", toks[i + 1]):
                    break
                if ids:
                    hallados.append((i, i + L, ids))
                    break
        # Fuera los nombres que están dentro de otro más largo
        hallados = [h for h in hallados if not any(o is not h and o[0] <= h[0] and h[1] <= o[1] and (o[1] - o[0]) > (h[1] - h[0]) for o in hallados)]
        if not hallados:
            continue
        nid = str(n["id"])
        tabla[nid] = [n["fecha"], n.get("etiqueta"), n.get("titulo"), n.get("titulo_es"), n.get("url")]
        for _, _, ids in hallados:
            for vid in ids:
                lst = por_veh.setdefault(vid, [])
                if nid not in lst:
                    lst.append(nid)
    for vid in por_veh:
        por_veh[vid].sort(key=lambda i: tabla[i][0], reverse=True)
    return {"n": tabla, "v": por_veh}


def generar(noticias=None, vehiculos=None):
    lista = todas(noticias)
    if vehiculos is None:
        vehiculos = (leer(os.path.join(DATOS, "vehiculos.json"), {}) or {}).get("vehiculos", [])
    os.makedirs(ARCHIVO, exist_ok=True)
    h = {"actualizaciones": actualizaciones(lista), "rebajas": rebajas(lista), "hasta": lista[-1]["fecha"] if lista else None}
    c1 = guardar(os.path.join(ARCHIVO, "historia.json"), h)
    m = menciones(lista, vehiculos)
    c2 = guardar(os.path.join(ARCHIVO, "vehiculos.json"), m)
    print(f"  histórico: {len(h['actualizaciones'])} actualizaciones, {sum(len(x) for x in h['rebajas'].values())} rebajas, "
          f"{len(m['v'])} vehículos en {len(m['n'])} noticias{' (cambios)' if c1 or c2 else ''}")
    return h


if __name__ == "__main__":
    generar()
