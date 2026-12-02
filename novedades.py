#!/usr/bin/env python3
"""Novedades de SpapeWT: eventos y ofertas con fecha de fin y cambios de BR previstos.

* eventos(): lee los artículos ya descargados (Event, Shop, Market, Special…), saca las fechas
  "From … until … (hh:mm GMT)" y los vehículos que se mencionan -> docs/datos/eventos.json
* previstos(): busca en el foro oficial el último tema "Planned Battle Rating Changes", abre la
  hoja de Google publicada que enlaza y la lee en CSV -> docs/datos/previstos.json

Solo usa la biblioteca estándar. `python novedades.py` ejecuta las dos cosas.
"""
import csv
import datetime as dt
import html
import io
import json
import os
import re
import time
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
ARTICULOS = os.path.join(DATOS, "articulos")
UA = "Mozilla/5.0 (SpapeWT; uso personal)"
FORO = "https://forum.warthunder.com"
HORAS_PREVISTOS = 6  # el foro se consulta como mucho cada 6 h

MESES = {m: i for i, m in enumerate(
    "january february march april may june july august september october november december".split(), 1)}
MES = r"(january|february|march|april|may|june|july|august|september|october|november|december)"
DIA = r"(\d{1,2})(?:st|nd|rd|th)?"
HORA = r"(?:\(?\s*(\d{1,2}):(\d{2})\s*(?:GMT|UTC)\s*\)?)?"
# "From November 4th (11:00 GMT) until November 7th (11:00 GMT)" · "until 11:00 GMT on December 4th"
P_RANGO = re.compile(r"from\s+" + MES + r"\s+" + DIA + r"\s*,?\s*" + HORA + r"\s*(?:until|till|to|-|–)\s+" + MES + r"\s+" + DIA + r"\s*,?\s*" + HORA, re.I)
P_HASTA = re.compile(r"until\s+" + MES + r"\s+" + DIA + r"\s*,?\s*" + HORA, re.I)
P_HASTA2 = re.compile(r"until\s+(\d{1,2}):(\d{2})\s*(?:GMT|UTC)\s+on\s+" + MES + r"\s+" + DIA, re.I)
ETIQUETAS_EVENTO = {"Event", "Shop", "Market", "Special", "Decals", "Esports"}

PAISES = {  # sufijos de la hoja de BR -> código de nación
    "usa": "usa", "us": "usa", "germany": "germany", "ussr": "ussr", "great britain": "britain", "britain": "britain",
    "uk": "britain", "japan": "japan", "china": "china", "italy": "italy", "france": "france",
    "sweden": "sweden", "israel": "israel",
}


def log(*a):
    print(*a, flush=True)


def pedir(url, intentos=3, timeout=60):
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except Exception:  # noqa: BLE001
            if i == intentos - 1:
                raise
            time.sleep(3 + 3 * i)


def leer_json(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def guardar(ruta, datos, max_horas=None):
    """Escribe solo si cambia algo aparte de 'actualizado'. Devuelve True si escribió."""
    viejo = leer_json(ruta)
    if viejo is not None:
        q = lambda d: {k: v for k, v in d.items() if k not in ("actualizado", "comprobado")}
        reciente = True
        if max_horas:  # reescribe igualmente si la última comprobación guardada es antigua
            try:
                t = dt.datetime.strptime(viejo.get("comprobado", ""), "%Y-%m-%dT%H:%M:%SZ")
                reciente = (dt.datetime.utcnow() - t).total_seconds() < max_horas * 3600
            except ValueError:
                reciente = False
        if q(viejo) == q(datos) and reciente:
            return False
    tmp = ruta + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, ruta)
    return True


def norm(nombre):
    n = html.unescape(nombre or "").lower().replace("’", "'").replace("‘", "'")
    n = re.sub(r"[^a-z0-9а-яё]+", "", n)
    return n


def texto_plano(h):
    t = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", h or "", flags=re.S | re.I)
    t = re.sub(r"<br\s*/?>|</p>|</li>|</h\d>", "\n", t, flags=re.I)
    t = html.unescape(re.sub(r"<[^>]+>", " ", t))
    return re.sub(r"[ \t\r\xa0]+", " ", t)


# ---------------------------------------------------------------- eventos y ofertas

def _fecha(mes, dia, hh, mm, ref):
    """Fecha UTC a partir de 'mes día (hh:mm)'; el año se deduce de la fecha de la noticia."""
    m, d = MESES[mes.lower()], int(dia)
    año = ref.year
    try:
        f = dt.datetime(año, m, d, int(hh or 11), int(mm or 0))
    except ValueError:
        return None
    if f < ref - dt.timedelta(days=60):  # p. ej. noticia de diciembre que acaba en enero
        f = f.replace(year=año + 1)
    return f


def fechas_evento(texto, ref):
    """(inicio, fin) del evento: el primer rango "From … until …" o, si no hay, el primer "until …"."""
    m = P_RANGO.search(texto)
    if m:
        ini = _fecha(m.group(1), m.group(2), m.group(3), m.group(4), ref)
        fin = _fecha(m.group(5), m.group(6), m.group(7), m.group(8), ref)
        if ini and fin and fin < ini:
            fin = fin.replace(year=fin.year + 1)
        return ini, fin
    m = P_HASTA.search(texto)
    if m:
        return None, _fecha(m.group(1), m.group(2), m.group(3), m.group(4), ref)
    m = P_HASTA2.search(texto)
    if m:
        return None, _fecha(m.group(3), m.group(4), m.group(1), m.group(2), ref)
    return None, None


def indice_nombres(vehiculos, solo=("premium", "evento", "escuadron")):
    """Nombres de vehículos que se pueden comprar o ganar, del más largo al más corto."""
    nombres = []
    for v in vehiculos:
        if v.get("o") not in solo:
            continue
        for n in {v.get("n"), v.get("f")}:
            if n and len(norm(n)) >= 3:
                nombres.append((n, v["id"]))
    nombres.sort(key=lambda x: -len(x[0]))
    return nombres


def vehiculos_en(texto, nombres):
    """Ids de los vehículos que se nombran en el texto (cada trozo de texto cuenta una sola vez)."""
    encontrados, t = [], texto
    for n, uid in nombres:
        patron = r"(?<![\w-])" + re.escape(n).replace(r"\ ", r"\s+") + r"(?![\w-])"
        if re.search(patron, t, re.I):
            if uid not in encontrados:
                encontrados.append(uid)
            t = re.sub(patron, " ", t, flags=re.I)
    return encontrados


def eventos(noticias, vehiculos, ahora=None):
    ahora = ahora or dt.datetime.utcnow()
    nombres = indice_nombres(vehiculos)
    lista, registros = [], []
    for n in noticias:
        if n.get("etiqueta") not in ETIQUETAS_EVENTO:
            continue
        art = leer_json(os.path.join(ARTICULOS, f"{n['id']}.json"), {}) or {}
        texto = texto_plano(art.get("html") or "")
        if not texto.strip():
            continue
        try:
            ref = dt.datetime.fromisoformat(n.get("fecha") or "")
        except ValueError:
            ref = ahora
        ini, fin = fechas_evento(texto, ref)
        if not fin:
            continue
        # Vehículos: los del título y de la primera parte del texto (luego suelen venir listas de premios)
        ids = vehiculos_en(n["titulo"] + "\n" + texto[:2500], nombres)
        if ids:
            registros.append(registro_oferta(n, texto, ini, fin, ids))
        if fin < ahora - dt.timedelta(days=3):
            continue
        lista.append({
            "id": n["id"], "titulo": n["titulo"], "titulo_es": n.get("titulo_es"),
            "etiqueta": n.get("etiqueta"), "url": n.get("url"), "imagen": n.get("imagen"),
            "fecha": n.get("fecha"),
            "inicio": ini.strftime("%Y-%m-%dT%H:%M:00Z") if ini else None,
            "fin": fin.strftime("%Y-%m-%dT%H:%M:00Z"),
            "v": ids[:12],
        })
    lista.sort(key=lambda e: e["fin"])
    anotar_ofertas(registros)
    datos = {"actualizado": ahora.strftime("%Y-%m-%dT%H:%M:%SZ"), "eventos": lista}
    guardar(os.path.join(DATOS, "eventos.json"), datos)
    log(f"  {len(lista)} eventos u ofertas con fecha de fin ({sum(1 for e in lista if e['v'])} con vehículos)")
    return lista


# ---------------------------------------------------------------- historial de ofertas

P_DESCUENTO = re.compile(r"(\d{1,2})\s?%\s*(?:discount|off)\b|discount of (\d{1,2})\s?%", re.I)


def registro_oferta(n, texto, ini, fin, ids):
    ds = [int(a or b) for a, b in P_DESCUENTO.findall(texto[:4000])]
    return {"n": n["id"], "t": n["titulo"], "te": n.get("titulo_es"), "u": n.get("url"), "e": n.get("etiqueta"),
            "i": ini.strftime("%Y-%m-%d") if ini else (n.get("fecha") or None), "f": fin.strftime("%Y-%m-%d"),
            "d": max(ds) if ds else 0, "v": ids[:12]}


def traducir(textos):
    """Traduce al español (con la caché de traductor.py); si falla, devuelve None para cada texto."""
    if not textos:
        return []
    try:
        import traductor
        res = traductor.traducir_textos(list(textos))
        traductor.guardar_cache()
        return res
    except Exception as e:  # noqa: BLE001
        log(f"  sin traducción: {e}")
        return [None] * len(textos)


def anotar_ofertas(registros):
    """docs/datos/ofertas.json: {"o": {id noticia: oferta}, "v": {vehículo: [ids de noticia]}}. Solo se añade."""
    ruta = os.path.join(DATOS, "ofertas.json")
    h = leer_json(ruta, {}) or {}
    ofs = h.get("o", {})
    for r in registros:
        viejo = ofs.get(str(r["n"]), {})
        ofs[str(r["n"])] = {k: v for k, v in r.items() if k != "n"}
        if viejo.get("te") and not ofs[str(r["n"])].get("te"):
            ofs[str(r["n"])]["te"] = viejo["te"]
    faltan = [k for k, o in ofs.items() if not o.get("te")]
    for k, es in zip(faltan, traducir([ofs[k]["t"] for k in faltan])):
        if es:
            ofs[k]["te"] = es
    por_v = {}
    for nid, r in sorted(ofs.items(), key=lambda x: x[1]["f"]):
        for uid in r["v"]:
            por_v.setdefault(uid, []).append(nid)
    guardar(ruta, {"actualizado": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"), "o": ofs, "v": por_v})
    return len(ofs)


def historial_ofertas(paginas, vehiculos):
    """Relleno inicial: lee páginas antiguas de noticias y apunta las ofertas y eventos con vehículos."""
    import actualizar as A
    nombres = indice_nombres(vehiculos)
    registros = []
    for p in range(1, paginas + 1):
        url = f"{A.WEB}/en/news/" if p == 1 else f"{A.WEB}/en/news/page/{p}"
        try:
            items = A.leer_listado(url)
        except Exception as e:  # noqa: BLE001
            log(f"  página {p}: {e}")
            continue
        for n in items:
            if n.get("etiqueta") not in ETIQUETAS_EVENTO:
                continue
            art = leer_json(os.path.join(ARTICULOS, f"{n['id']}.json"))
            if not art:
                try:
                    art = A.leer_articulo(n)
                except Exception:  # noqa: BLE001
                    continue
                time.sleep(0.8)
            texto = texto_plano(art.get("html") or "")
            try:
                ref = dt.datetime.fromisoformat(n.get("fecha") or "")
            except ValueError:
                continue
            ini, fin = fechas_evento(texto, ref)
            ids = vehiculos_en(n["titulo"] + "\n" + texto[:2500], nombres) if fin else []
            if ids:
                registros.append(registro_oferta(n, texto, ini, fin, ids))
        log(f"  página {p}: {len(registros)} ofertas con vehículos")
        time.sleep(0.8)
    log(f"  historial de ofertas: {anotar_ofertas(registros)} en total")


# ---------------------------------------------------------------- BR previstos (foro)

def _num(x):
    try:
        return float(x.replace(",", "."))
    except (ValueError, AttributeError):
        return None


def _par(fila, i):
    a, b = (_num(fila[i]) if i < len(fila) else None), (_num(fila[i + 1]) if i + 1 < len(fila) else None)
    return [a, b] if a is not None and b is not None else None


def leer_hoja(csv_txt, cat):
    """Filas de una pestaña: aviones (AB, RB aire, RB/SB tierra, SB aire), tierra (AB, RB/SB) o barcos (AB, RB)."""
    filas, notas, en_notas = [], [], False
    for f in csv.reader(io.StringIO(csv_txt)):
        if not f or not f[0].strip():
            continue
        nombre = f[0].strip()
        if nombre.lower().startswith(("concomitant", "balance changes", "other changes")):
            en_notas = True
            continue
        if en_notas:
            texto = " ".join(x for x in f[1:] if x.strip()).strip()
            if texto:
                notas.append({"n": nombre, "c": cat, "t": texto})
            continue
        if cat == "aviones":
            d = {"ab": _par(f, 1), "rb": _par(f, 3), "rbt": _par(f, 5), "sb": _par(f, 7)}
            com = f[9].strip() if len(f) > 9 else ""
        else:
            d = {"ab": _par(f, 1), "rb": _par(f, 3)}
            com = f[5].strip() if len(f) > 5 else ""
        d = {k: v for k, v in d.items() if v}
        if not d:
            continue
        filas.append({"n": nombre, "c": cat, **d, **({"nota": com} if com else {})})
    return filas, notas


def emparejar(nombre, cat, vehiculos, indice):
    """Id del vehículo con ese nombre (admite el sufijo de nación: 'EF-2000 (Germany)')."""
    cats = {"aviones": ("aviacion", "helicopteros"), "tierra": ("tierra",), "barcos": ("flota", "costera", "barcos")}[cat]
    pais = None
    m = re.match(r"^(.*?)\s*\(([^()]+)\)\s*$", nombre)
    if m:
        primero = m.group(2).split(",")[0].strip().lower()
        if primero in PAISES:
            nombre, pais = m.group(1), PAISES[primero]
    cands = list(indice.get(norm(nombre), []))
    if pais:
        cands = [v for v in cands if v["p"] == pais]
        extra = [x.strip().lower() for x in m.group(2).split(",")[1:]]
        if extra and len(cands) > 1:  # "F-16AM (France, Netherlands)": la variante del país de origen
            cands = [v for v in cands if any(x.replace(" ", "_") in v["id"] for x in extra)] or cands
    else:
        # Sin sufijo: la versión "original" (la nación cuyo operador es ella misma)
        propios = [v for v in cands if not v.get("op") or v.get("op") == v["p"]]
        cands = propios or cands
    cands = [v for v in cands if v["c"] in cats] or cands
    return cands[0]["id"] if cands else None


def previstos(vehiculos, forzar=False):
    ruta = os.path.join(DATOS, "previstos.json")
    viejo = leer_json(ruta, {}) or {}
    ahora = dt.datetime.utcnow()
    try:
        t = dt.datetime.strptime(viejo.get("comprobado", ""), "%Y-%m-%dT%H:%M:%SZ")
        if not forzar and (ahora - t).total_seconds() < HORAS_PREVISTOS * 3600 and viejo.get("filas"):
            log("  BR previstos: comprobados hace poco")
            return viejo
    except ValueError:
        pass
    busq = json.loads(pedir(FORO + "/search.json?q=" + urllib.request.quote('"Planned Battle Rating Changes" order:latest')))
    temas = [t for t in busq.get("topics", []) if "planned battle rating" in t.get("title", "").lower()]
    if not temas:
        raise RuntimeError("no hay temas de BR previstos en el foro")
    temas.sort(key=lambda t: t.get("created_at", ""), reverse=True)
    tema = temas[0]
    if viejo.get("tema") == tema["id"] and not forzar and viejo.get("filas"):
        # Mismo tema: solo se vuelve a leer la hoja una vez al día (por si la corrigen)
        try:
            t = dt.datetime.strptime(viejo.get("actualizado", ""), "%Y-%m-%dT%H:%M:%SZ")
            if (ahora - t).total_seconds() < 24 * 3600:
                viejo["comprobado"] = ahora.strftime("%Y-%m-%dT%H:%M:%SZ")
                guardar(ruta, viejo, max_horas=HORAS_PREVISTOS - 0.5)
                return viejo
        except ValueError:
            pass
    post = json.loads(pedir(f"{FORO}/t/{tema['id']}.json"))
    cooked = post["post_stream"]["posts"][0]["cooked"]
    hoja = re.search(r'https://docs\.google\.com/spreadsheets/d/e/([\w-]+)/pub', cooked)
    if not hoja:
        raise RuntimeError("el tema del foro no enlaza a la hoja de cambios")
    base = f"https://docs.google.com/spreadsheets/d/e/{hoja.group(1)}"
    pub = pedir(base + "/pubhtml")
    pestañas = re.findall(r'\{name: "([^"]+)", pageUrl: "[^"]*", gid: "(\d+)"', pub)
    if not pestañas:
        pestañas = [("Aircraft", None)]
    por_nombre = {}
    for v in vehiculos:
        for n in {v.get("n"), v.get("f")}:
            if n:
                por_nombre.setdefault(norm(n), []).append(v)
    filas, notas = [], []
    for nombre, gid in pestañas:
        low = nombre.lower()
        cat = "aviones" if ("air" in low or "heli" in low) else "barcos" if ("nav" in low or "ship" in low or "fleet" in low) else "tierra"
        csv_txt = pedir(base + "/pub?output=csv" + (f"&gid={gid}" if gid else ""))
        f, n = leer_hoja(csv_txt, cat)
        filas += f
        notas += n
    sin = 0
    for x in filas + notas:
        uid = emparejar(x["n"], x["c"], vehiculos, por_nombre)
        if uid:
            x["id"] = uid
        elif "ab" in x or "rb" in x:
            sin += 1
    resumen = re.sub(r"\s+", " ", texto_plano(cooked)).strip()
    textos = [x["nota"] for x in filas if x.get("nota")] + [x["t"] for x in notas]
    trad = dict(zip(textos, traducir(textos)))
    for x in filas:
        if x.get("nota") and trad.get(x["nota"]):
            x["nota_es"] = trad[x["nota"]]
    for x in notas:
        if trad.get(x["t"]):
            x["te"] = trad[x["t"]]
    datos = {
        "actualizado": ahora.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "comprobado": ahora.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "tema": tema["id"], "titulo": html.unescape(tema["title"]),
        "url": f"{FORO}/t/{tema.get('slug', '')}/{tema['id']}", "fecha": tema.get("created_at", "")[:10],
        "hoja": base + "/pubhtml", "resumen": resumen[:600],
        "filas": filas, "notas": notas,
    }
    guardar(os.path.join(DATOS, "previstos.json"), datos, max_horas=HORAS_PREVISTOS - 0.5)
    log(f"  BR previstos: «{datos['titulo']}» · {len(filas)} cambios ({sin} sin emparejar) y {len(notas)} notas")
    return datos


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 2 and sys.argv[1] == "--historial-ofertas":
        from vehiculos_util import completar
        historial_ofertas(int(sys.argv[2]), completar((leer_json(os.path.join(DATOS, "vehiculos.json"), {}) or {}).get("vehiculos", [])))
        sys.exit(0)
    from vehiculos_util import completar
    vs = completar((leer_json(os.path.join(DATOS, "vehiculos.json"), {}) or {}).get("vehiculos", []))
    ns = (leer_json(os.path.join(DATOS, "noticias.json"), {}) or {}).get("noticias", [])
    eventos(ns, vs)
    previstos(vs, forzar=True)
