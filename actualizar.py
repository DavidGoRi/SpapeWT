#!/usr/bin/env python3
"""Actualiza los datos de SpapeWT.

Descarga:
  * las noticias de https://warthunder.com/en/news/ (y el contenido de cada artículo),
  * los vehículos anunciados en los dev blogs que aún no están en el juego,
  * todos los vehículos del juego desde el datamine público
    (github.com/gszabi99/War-Thunder-Datamine), solo si ha cambiado.

Todo se guarda en docs/datos/. Solo usa la biblioteca estándar de Python,
así funciona igual en tu PC y en GitHub Actions.

Uso: python actualizar.py [--solo-noticias] [--forzar-vehiculos] [--paginas N]
"""
import argparse
import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from html.parser import HTMLParser

import traductor
from vehiculos_util import compactar, completar

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
ARTICULOS = os.path.join(DATOS, "articulos")
WEB = "https://warthunder.com"
DATAMINE_RAW = "https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/"
DATAMINE_API = "https://api.github.com/repos/gszabi99/War-Thunder-Datamine/commits?per_page=1"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"

MESES = {m: i for i, m in enumerate(
    "january february march april may june july august september october november december".split(), 1)}

ETIQUETAS = [  # prefijo del slug -> etiqueta
    ("development", "Development"), ("event", "Event"), ("shop", "Shop"), ("market", "Market"),
    ("esports", "Esports"), ("fair-play", "Fair Play"), ("changelog", "Changelog"),
    ("update", "Update"), ("special", "Special"), ("video", "Video"), ("technical", "Technical"),
    ("tournament", "Esports"), ("community", "Community"), ("wallpaper", "Community"),
]

NACIONES = {  # texto de los dev blogs -> código
    "usa": "usa", "the usa": "usa", "the us": "usa", "united states": "usa", "the united states": "usa",
    "germany": "germany", "ussr": "ussr", "the ussr": "ussr", "russia": "ussr",
    "great britain": "britain", "britain": "britain", "the uk": "britain", "uk": "britain",
    "japan": "japan", "china": "china", "italy": "italy", "france": "france",
    "sweden": "sweden", "israel": "israel",
}
ROMANOS = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10}


def log(*a):
    print(*a, flush=True)


def descargar(url, binario=False, intentos=3, timeout=60):
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                datos = r.read()
            return datos if binario else datos.decode("utf-8", errors="replace")
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if isinstance(e, urllib.error.HTTPError) and e.code == 404:
                raise
            log(f"  reintento {i + 1} ({url}): {e}")
            time.sleep(2 + 3 * i)
    raise RuntimeError(f"No se pudo descargar {url}")


def leer_json(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def guardar_json(ruta, datos, compacto=False):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    tmp = ruta + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        if compacto:
            json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(datos, f, ensure_ascii=False, indent=1)
    os.replace(tmp, ruta)


def guardar_si_cambia(ruta, datos, ignorar=("actualizado",), max_horas=None, comparar=None):
    """Solo reescribe el archivo si cambia algo más que la hora (así no hay un commit cada 15 min).
    Con max_horas, lo reescribe igualmente si el archivo es más antiguo (p. ej. para refrescar comentarios)."""
    viejo = leer_json(ruta)
    if viejo is not None:
        quitar = lambda d: comparar(d) if comparar else {k: v for k, v in d.items() if k not in ignorar}
        if quitar(viejo) == quitar(datos):
            if not max_horas:
                return False
            try:
                t = dt.datetime.strptime(viejo.get("actualizado", ""), "%Y-%m-%dT%H:%M:%SZ")
                if (dt.datetime.utcnow() - t).total_seconds() < max_horas * 3600:
                    return False
            except ValueError:
                pass
    guardar_json(ruta, datos)
    return True


def limpiar(texto):
    texto = re.sub(r"<[^>]+>", " ", texto or "")
    return re.sub(r"\s+", " ", html.unescape(texto)).strip()


def url_abs(u):
    if not u:
        return ""
    u = html.unescape(u.strip())
    if u.startswith("//"):
        return "https:" + u
    if u.startswith("/"):
        return WEB + u
    return u


def fecha_iso(texto):
    m = re.match(r"(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})", texto.strip())
    if not m or m.group(2).lower() not in MESES:
        return None
    return dt.date(int(m.group(3)), MESES[m.group(2).lower()], int(m.group(1))).isoformat()


def etiqueta_de(slug):
    s = re.sub(r"^\d+-", "", slug)
    for pre, nombre in ETIQUETAS:
        if s.startswith(pre + "-"):
            return nombre
    return "News"


# --------------------------------------------------------------------------- #
# Limpieza del HTML de los artículos (lista blanca de etiquetas y atributos)  #
# --------------------------------------------------------------------------- #
class Saneador(HTMLParser):
    PERMITIDAS = {"p", "h2", "h3", "h4", "h5", "ul", "ol", "li", "strong", "b", "em", "i", "a", "img",
                  "video", "figure", "figcaption", "br", "blockquote", "table", "thead", "tbody", "tr",
                  "td", "th", "iframe", "span", "div", "hr", "sup", "sub", "u"}
    VACIAS = {"img", "br", "hr"}
    QUITAR = {"script", "style", "noscript", "form", "button", "svg", "template"}
    CLASES_FUERA = ("e-screenshot__download", "share", "social")

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.salida = []
        self.saltar = 0     # profundidad dentro de algo que se descarta
        self.pila = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.saltar:
            if tag not in self.VACIAS:
                self.saltar += 1
            return
        clase = a.get("class", "") or ""
        if tag in self.QUITAR or any(c in clase for c in self.CLASES_FUERA):
            if tag not in self.VACIAS:
                self.saltar = 1
            return
        if tag not in self.PERMITIDAS:
            if tag not in self.VACIAS:
                self.pila.append(None)
            return
        extra = ""
        if tag == "a":
            href = url_abs(a.get("href", ""))
            if href.startswith(("http://", "https://")):
                extra = f' href="{html.escape(href)}" target="_blank" rel="noopener"'
        elif tag == "img":
            src = url_abs(a.get("data-src") or a.get("src", ""))
            if not src.startswith("https://"):
                return
            extra = f' src="{html.escape(src)}" alt="{html.escape(a.get("alt", "") or "")}" loading="lazy"'
        elif tag == "video":
            src = url_abs(a.get("src", ""))
            extra = (f' src="{html.escape(src)}" controls muted loop playsinline preload="metadata"'
                     if src.startswith("https://") else " controls")
        elif tag == "iframe":
            src = url_abs(a.get("src") or a.get("data-src", ""))
            if not re.match(r"https://(www\.)?(youtube\.com|youtube-nocookie\.com)/embed/", src):
                self.saltar = 1
                return
            extra = f' src="{html.escape(src)}" allowfullscreen loading="lazy"'
        elif tag in ("td", "th") and a.get("colspan", "").isdigit():
            extra = f' colspan="{a["colspan"]}"'
        if tag == "div":
            tag = "div"
        self.salida.append(f"<{tag}{extra}>")
        if tag not in self.VACIAS:
            self.pila.append(tag)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VACIAS and not self.saltar and self.pila:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag in self.VACIAS:
            return
        if self.saltar:
            self.saltar -= 1
            return
        if self.pila:
            t = self.pila.pop()
            if t:
                self.salida.append(f"</{t}>")

    def handle_data(self, data):
        if not self.saltar:
            self.salida.append(html.escape(data, quote=False))

    def resultado(self):
        while self.pila:
            t = self.pila.pop()
            if t:
                self.salida.append(f"</{t}>")
        h = "".join(self.salida)
        h = re.sub(r"<(div|p|span|strong|li|figure)>\s*</\1>", "", h)
        h = re.sub(r"(<div>\s*)+", "<div>", h)
        h = re.sub(r"(\s*</div>)+", "</div>", h)
        return h.strip()


def sanear(fragmento):
    s = Saneador()
    s.feed(fragmento)
    s.close()
    return s.resultado()


# --------------------------------------------------------------------------- #
# Noticias                                                                    #
# --------------------------------------------------------------------------- #
PATRON_TARJETA = re.compile(
    r'<div class="showcase__item widget[^"]*">(.*?)<li class="widget-meta__item widget-meta__item--right">\s*(.*?)\s*</li>',
    re.S)


def leer_listado(url):
    h = descargar(url)
    items = []
    for m in PATRON_TARJETA.finditer(h):
        bloque, fecha = m.group(1), m.group(2)
        enlace = re.search(r'class="widget__link" href="([^"]+)"', bloque)
        titulo = re.search(r'widget__title">\s*(.*?)\s*</div>', bloque, re.S)
        if not enlace or not titulo:
            continue
        ruta = enlace.group(1)
        slug = ruta.rstrip("/").split("/")[-1]
        idm = re.match(r"(\d+)", slug)
        if not idm:
            continue
        img = re.search(r'data-src="([^"]+)"', bloque) or re.search(r'<img[^>]+src="([^"]+)"', bloque)
        resumen = re.search(r'widget__comment">\s*(.*?)\s*</div>', bloque, re.S)
        coment = re.search(r'#comments">.*?</svg>\s*(\d+)', bloque, re.S)
        items.append({
            "id": int(idm.group(1)),
            "titulo": limpiar(titulo.group(1)),
            "resumen": limpiar(resumen.group(1)) if resumen else "",
            "imagen": url_abs(img.group(1)) if img else "",
            "fecha": fecha_iso(limpiar(fecha)) or "",
            "fecha_texto": limpiar(fecha),
            "url": url_abs(ruta),
            "etiqueta": etiqueta_de(slug),
            "fijada": "widget__pin" in bloque,
            "comentarios": int(coment.group(1)) if coment else 0,
        })
    return items


def leer_articulo(noticia):
    h = descargar(noticia["url"])
    ini = h.find('<section class="section section--narrow article">')
    if ini < 0:
        ini = h.find('class="article"')
    fin = h.find("</section>", ini + 60) if ini >= 0 else -1
    # El artículo puede contener <section> anidadas: buscamos el cierre de la principal
    if ini >= 0:
        prof, pos = 0, ini
        for t in re.finditer(r"<(/?)section\b", h[ini:]):
            prof += -1 if t.group(1) else 1
            if prof == 0:
                fin = ini + t.start()
                break
    cuerpo = h[ini:fin] if ini >= 0 and fin > ini else ""
    etiquetas = sorted(set(re.findall(r"tags=([A-Za-z%20 _-]+)", h[:ini] if ini > 0 else h)))
    return {
        "id": noticia["id"],
        "titulo": noticia["titulo"],
        "fecha": noticia["fecha"],
        "url": noticia["url"],
        "etiquetas": [e.replace("%20", " ") for e in etiquetas],
        "html": sanear(cuerpo),
        "crudo_titulos": [limpiar(x) for x in re.findall(r"<h2[^>]*>(.*?)</h2>", cuerpo, re.S)],
        "crudo_vistazo": [limpiar(x) for x in re.findall(r"<li>(.*?)</li>", cuerpo.split("At a glance", 1)[1].split("</ul>", 1)[0], re.S)] if "At a glance" in cuerpo else [],
        "primer_parrafo": limpiar((re.search(r"<p>(.*?)</p>", cuerpo, re.S) or re.search("()", "")).group(1)),
        "primera_imagen": url_abs((re.search(r'<img[^>]+src="([^"]+)"', cuerpo) or re.search(r'()', '')).group(1)),
        "video": url_abs((re.search(r'<video[^>]+src="([^"]+)"', cuerpo) or re.search(r'()', '')).group(1)),
    }


def actualizar_noticias(paginas):
    log("Noticias…")
    vistas, noticias = set(), []
    for p in range(1, paginas + 1):
        url = f"{WEB}/en/news/" if p == 1 else f"{WEB}/en/news/page/{p}"
        try:
            lote = leer_listado(url)
        except Exception as e:  # noqa: BLE001
            log(f"  página {p}: {e}")
            continue
        for n in lote:
            if n["id"] not in vistas:
                vistas.add(n["id"])
                noticias.append(n)
    # Los dev blogs salen también en su propia etiqueta (por si quedan fuera de las páginas)
    try:
        for n in leer_listado(f"{WEB}/en/news/?tags=Development"):
            if n["id"] not in vistas:
                vistas.add(n["id"])
                noticias.append(n)
    except Exception as e:  # noqa: BLE001
        log(f"  dev blogs: {e}")
    if not noticias:
        raise RuntimeError("No se ha leído ninguna noticia; no se toca lo que había.")

    noticias.sort(key=lambda n: (n["fecha"], n["id"]), reverse=True)
    anteriores = {n["id"]: n for n in (leer_json(os.path.join(DATOS, "noticias.json"), {}) or {}).get("noticias", [])}
    os.makedirs(ARTICULOS, exist_ok=True)
    nuevas = 0
    for n in noticias:
        ruta = os.path.join(ARTICULOS, f"{n['id']}.json")
        art = leer_json(ruta)
        if not art or not art.get("html"):
            try:
                art = leer_articulo(n)
                guardar_json(ruta, art)
                nuevas += 1
                time.sleep(0.4)
            except Exception as e:  # noqa: BLE001
                log(f"  artículo {n['id']}: {e}")
                art = None
        if art:
            for e in art.get("etiquetas", []):
                if e and e != n["etiqueta"] and n["etiqueta"] == "News":
                    n["etiqueta"] = e
        n["primera_vez"] = anteriores.get(n["id"], {}).get("primera_vez") or dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%MZ")
    try:
        archivadas = archivar_noticias(noticias, anteriores, paginas)
    except Exception as e:  # noqa: BLE001
        log(f"  ERROR archivo de noticias: {e}")
        archivadas = set()
    # Borra artículos viejos que ya no están en el listado ni en el archivo (deja los 150 últimos)
    conservar = {str(n["id"]) for n in noticias} | {str(i) for i in archivadas}
    for f in os.listdir(ARTICULOS):
        if f.endswith(".json") and f[:-5] not in conservar:
            try:
                if int(f[:-5]) < min(n["id"] for n in noticias) - 150:
                    os.remove(os.path.join(ARTICULOS, f))
            except ValueError:
                pass
    traducir_noticias(noticias)
    sin_comentarios = lambda d: [{k: v for k, v in n.items() if k != "comentarios"} for n in d.get("noticias", [])]
    guardar_si_cambia(os.path.join(DATOS, "noticias.json"), {
        "actualizado": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"),
        "fuente": f"{WEB}/en/news/",
        "noticias": noticias,
    }, max_horas=6, comparar=sin_comentarios)
    log(f"  {len(noticias)} noticias ({nuevas} artículos nuevos descargados)")
    return noticias


# --------------------------------------------------------------------------- #
# Archivo de noticias antiguas                                                #
# --------------------------------------------------------------------------- #
ARCHIVO = os.path.join(DATOS, "noticias-archivo")
ARCHIVO_DESDE = ""             # hasta dónde se recuperan las antiguas ("" = todas, hasta la primera de la web)
ARCHIVO_PAGINAS = 80           # páginas antiguas que se leen en cada ejecución (hasta completar)
ARCHIVO_TRADUCIR = 600         # títulos y resúmenes traducidos por ejecución
CAMPOS_ARCHIVO = ("id", "titulo", "resumen", "imagen", "fecha", "fecha_texto", "url", "etiqueta", "titulo_es", "resumen_es")


def archivar_noticias(noticias, anteriores, paginas):
    """Las noticias que salen de noticias.json (que solo tiene las primeras páginas) se guardan en
    noticias-archivo/<año>.json para que la web las siga mostrando al bajar. Además, en cada ejecución
    se leen unas pocas páginas antiguas más hasta llegar a ARCHIVO_DESDE (sin pedirlas todas de golpe)."""
    os.makedirs(ARCHIVO, exist_ok=True)
    ruta_ind = os.path.join(ARCHIVO, "indice.json")
    ind = leer_json(ruta_ind, {}) or {}
    todas = {}
    for f in os.listdir(ARCHIVO):
        if re.fullmatch(r"\d{4}\.json", f):
            for n in (leer_json(os.path.join(ARCHIVO, f), {}) or {}).get("noticias", []):
                todas[n["id"]] = n
    actuales = {n["id"] for n in noticias}
    limpiar_n = lambda n: {k: n[k] for k in CAMPOS_ARCHIVO if n.get(k) not in (None, "")}
    # 1) Las que ya no están en las primeras páginas
    for i, n in anteriores.items():
        if i not in actuales and i not in todas and n.get("fecha") and n["fecha"] >= ARCHIVO_DESDE:
            todas[i] = limpiar_n(n)
    # 2) Páginas antiguas, poco a poco
    if not ind.get("completo"):
        p = max(int(ind.get("pagina") or 0), paginas + 1)
        for _ in range(ARCHIVO_PAGINAS):
            url = f"{WEB}/en/news/page/{p}"
            try:
                lote = leer_listado(url)
            except Exception as e:  # noqa: BLE001
                log(f"  archivo, página {p}: {e}")
                break
            if not lote:
                ind["completo"] = True
                break
            if not any(n["id"] not in todas and n["id"] not in actuales for n in lote) and p > paginas + 3 and all(n["id"] in todas for n in lote):
                ind["completo"] = True  # página repetida: la web devuelve la última otra vez
                break
            for n in lote:
                if n["id"] not in actuales and n["fecha"] and n["fecha"] >= ARCHIVO_DESDE:
                    viejo = todas.get(n["id"], {})
                    todas[n["id"]] = {**limpiar_n(n), **{k: viejo[k] for k in ("titulo_es", "resumen_es") if viejo.get(k)}}
            p += 1
            if ARCHIVO_DESDE and min((n["fecha"] or "9") for n in lote) < ARCHIVO_DESDE:
                ind["completo"] = True
                break
            time.sleep(0.6)
        ind["pagina"] = p
    # 3) Título y resumen en español (el artículo completo no se descarga: se enlaza el original)
    faltan = sorted((n for n in todas.values() if not n.get("titulo_es")), key=lambda n: n["fecha"], reverse=True)[:ARCHIVO_TRADUCIR]
    for k in range(0, len(faltan), 10):
        lote = faltan[k:k + 10]
        try:
            sal = traducir_textos_seguro([x for n in lote for x in (n["titulo"], n.get("resumen") or "")])
        except Exception as e:  # noqa: BLE001
            log(f"  archivo, traducción: {e}")
            break
        for j, n in enumerate(lote):
            if sal[2 * j]:
                n["titulo_es"] = sal[2 * j]
                if sal[2 * j + 1]:
                    n["resumen_es"] = sal[2 * j + 1]
    # 4) Un archivo por año (la web los pide de uno en uno, del más reciente al más antiguo)
    anios = {}
    for n in todas.values():
        anios.setdefault(n["fecha"][:4], []).append(n)
    for a, l in anios.items():
        l.sort(key=lambda n: (n["fecha"], n["id"]), reverse=True)
        guardar_si_cambia(os.path.join(ARCHIVO, f"{a}.json"), {"noticias": l})
    etiquetas = {}
    for n in todas.values():
        etiquetas[n.get("etiqueta") or "News"] = etiquetas.get(n.get("etiqueta") or "News", 0) + 1
    ind.update({"desde": ARCHIVO_DESDE, "anios": [{"anio": int(a), "n": len(anios[a])} for a in sorted(anios, reverse=True)],
                "etiquetas": dict(sorted(etiquetas.items(), key=lambda x: -x[1]))})
    guardar_si_cambia(ruta_ind, ind, ignorar=())
    log(f"  archivo: {len(todas)} noticias antiguas" + ("" if ind.get("completo") else f" (sigue en la página {ind.get('pagina')})"))
    return set(todas)


def traducir_noticias(noticias, limite=45):
    """Traduce al español título, resumen y artículo de cada noticia (una sola vez; se guarda en su JSON)."""
    vehs = (leer_json(os.path.join(DATOS, "vehiculos.json"), {}) or {}).get("vehiculos", [])
    prox = (leer_json(os.path.join(DATOS, "proximos.json"), {}) or {}).get("vehiculos", [])
    traductor.proteger_nombres([v["n"] for v in vehs] + [p.get("nombre", "") for p in prox])
    hechas, fallo = 0, False
    for n in noticias:
        ruta = os.path.join(ARTICULOS, f"{n['id']}.json")
        art = leer_json(ruta)
        if not art:
            continue
        if (art.get("trad") != traductor.VERSION or "es" not in art) and not fallo and hechas < limite:
            try:
                tit, res, pp = traducir_textos_seguro([n["titulo"], n["resumen"], art.get("primer_parrafo", "")])
                vist = traducir_textos_seguro(art.get("crudo_vistazo", []))
                art["es"] = {"titulo": tit, "resumen": res, "primer_parrafo": pp, "vistazo": vist,
                             "html": traductor.traducir_html(art.get("html", ""))}
                art["trad"] = traductor.VERSION
                guardar_json(ruta, art)
                hechas += 1
            except Exception as e:  # noqa: BLE001
                log(f"  traducción de {n['id']} fallida ({e}); se reintentará en la próxima ejecución")
                fallo = True
        es = art.get("es") or {}
        if es.get("titulo"):
            n["titulo_es"] = es["titulo"]
            n["resumen_es"] = es.get("resumen") or ""
    traductor.guardar_cache()
    pend = sum(1 for n in noticias if "titulo_es" not in n)
    log(f"  {hechas} noticias traducidas al español" + (f" ({pend} pendientes)" if pend else ""))


def traducir_textos_seguro(textos):
    return traductor.traducir_textos(list(textos)) if textos else []


# --------------------------------------------------------------------------- #
# Próximos vehículos (dev blogs)                                              #
# --------------------------------------------------------------------------- #
PATRON_ANUNCIO = re.compile(
    r"^(?P<nombre>.+?)\s*:\s*(?:an?|the)?\s*(?P<tipo>.+?)\s+for\s+(?P<nacion>[A-Za-z .,]+?)\s+at\s+rank\s+(?P<rango>[IVX]+)\b",
    re.I)


def naciones_de(texto):
    """«the United States, Germany, ..., and Sweden» -> ["usa", "germany", ..., "sweden"] (solo las conocidas)."""
    out = []
    for x in re.split(r"\s*,\s*(?:and\s+)?|\s+and\s+", texto or ""):
        c = NACIONES.get(x.strip().lower().rstrip("."))
        if c and c not in out:
            out.append(c)
    return out


def secciones_articulo(art):
    """Trocea el artículo por sus <h2>: para cada uno, sus imágenes, párrafos y lista «At a glance».
    Lo mismo para la traducción (mismo orden), si tiene los mismos <h2>."""
    def trocear(h):
        res = []
        for s in re.split(r"<h2[^>]*>", h or "")[1:]:
            cuerpo = s.split("</h2>", 1)[1] if "</h2>" in s else s
            glance = []
            m = re.search(r"(?:at a glance|de un vistazo|a simple vista)[^<]*</[^>]+>(.*?)</ul>", cuerpo, re.S | re.I)
            if m:
                glance = [limpiar(x) for x in re.findall(r"<li[^>]*>(.*?)</li>", m.group(1), re.S)]
            res.append({
                "imgs": [url_abs(u) for u in re.findall(r'<img[^>]+src="([^"]+)"', cuerpo)],
                "ps": [p for p in (limpiar(x) for x in re.findall(r"<p[^>]*>(.*?)</p>", cuerpo, re.S)) if len(p) > 40],
                "glance": [g for g in glance if g],
            })
        return res
    en = trocear(art.get("html"))
    es = trocear((art.get("es") or {}).get("html"))
    return en, (es if len(es) == len(en) else [])


def recortar(texto, maximo=420):
    if len(texto) <= maximo:
        return texto
    corte = texto[:maximo]
    fin = max(corte.rfind(". "), corte.rfind("! "), corte.rfind("? "))
    return corte[:fin + 1] if fin > 120 else corte.rsplit(" ", 1)[0] + "…"
# A veces Gaijin se come el «for» («A Premium Jet Germany at Rank VIII»): de respaldo, la nación tiene que ser una conocida
PATRON_ANUNCIO_2 = re.compile(
    r"^(?P<nombre>.+?)\s*:\s*(?:an?|the)?\s*(?P<tipo>.+?)\s+(?P<nacion>" + "|".join(sorted(map(re.escape, NACIONES), key=len, reverse=True))
    + r")\s+at\s+rank\s+(?P<rango>[IVX]+)\b", re.I)


def normalizar(nombre):
    n = html.unescape(nombre).lower()
    n = n.replace("’", "'").replace("‘", "'")
    n = re.sub(r"[\"'«»()\[\]]", " ", n)
    n = re.sub(r"[^a-z0-9а-яё]+", "", n)
    return n


def actualizar_proximos(noticias, vehiculos):
    log("Próximos vehículos…")
    nombres_juego = {}
    for v in vehiculos:
        for k in (v.get("n"), v.get("f")):
            if k:
                nombres_juego[normalizar(k)] = v["id"]
    # Fecha de la última gran actualización publicada: "Meet the X Major Update", "X Major Update is here!", "Update X is out"
    corte = None
    for n in noticias:
        t = n["titulo"].lower()
        if ("major update" in t and re.search(r"meet|is here|is out|now live|has arrived|released", t)) or \
           re.match(r"^update .+ (is out|is live)", t):
            if n["etiqueta"] != "Development" or "meet" in t:
                corte = max(corte or "", n["fecha"])
    if not corte:
        corte = (dt.date.today() - dt.timedelta(days=45)).isoformat()
    previos = {p["clave"]: p for p in (leer_json(os.path.join(DATOS, "proximos.json"), {}) or {}).get("vehiculos", [])}
    lista, vistos = [], set()
    devs = [n for n in noticias if n["etiqueta"] == "Development" or "development" in n["url"]]
    for n in devs:
        art = leer_json(os.path.join(ARTICULOS, f"{n['id']}.json"))
        if not art:
            continue
        titulos = art.get("crudo_titulos", [])
        secs, secs_es = secciones_articulo(art)
        if len(secs) != len(titulos):
            secs, secs_es = [], []
        anuncios = {k for k, h in enumerate(titulos) if PATRON_ANUNCIO.match(h) or PATRON_ANUNCIO_2.match(h)}
        usadas_img, usados_p = set(), set()
        for k, h2 in enumerate(titulos):
            m = PATRON_ANUNCIO.match(h2) or PATRON_ANUNCIO_2.match(h2)
            if not m:
                continue
            nombre = m.group("nombre").strip(" :")
            nombre = re.sub(r"^(introducing|meet)\s+(the\s+)?", "", nombre, flags=re.I)
            nacs = naciones_de(m.group("nacion"))
            nac = nacs[0] if nacs else None
            # Cada vehículo, con lo de su propia sección del artículo (si un dev blog trae dos, no repite imagen ni texto)
            imagen = next((u for s in secs[k:] for u in s["imgs"] if u not in usadas_img), None) if secs else None
            pos_p = None
            if secs:
                if secs[k]["ps"]:
                    pos_p = (k, 0)
                else:
                    pos_p = next(((j, 0) for j in range(k + 1, len(secs)) if j not in anuncios and secs[j]["ps"]), None)
                if pos_p and secs[pos_p[0]]["ps"][0] in usados_p:
                    pos_p = None
            pos_g = next((j for j in range(k, len(secs)) if secs[j]["glance"]), None) if secs else None
            if imagen:
                usadas_img.add(imagen)
            if pos_p:
                usados_p.add(secs[pos_p[0]]["ps"][0])
            if secs:
                resumen = recortar(secs[pos_p[0]]["ps"][0]) if pos_p else ""
                vistazo = secs[pos_g]["glance"][:8] if pos_g is not None else []
                resumen_es = recortar(secs_es[pos_p[0]]["ps"][0]) if pos_p and secs_es and secs_es[pos_p[0]]["ps"] else None
                vistazo_es = secs_es[pos_g]["glance"][:8] if pos_g is not None and secs_es else []
            else:
                resumen, vistazo = art.get("primer_parrafo", ""), art.get("crudo_vistazo", [])[:8]
                resumen_es, vistazo_es = (art.get("es") or {}).get("primer_parrafo"), ((art.get("es") or {}).get("vistazo") or [])[:8]
            clave = normalizar(nombre)
            if not clave or clave in vistos:
                continue
            vistos.add(clave)
            # Lo anunciado antes de la última gran actualización ya salió con ella
            if n["fecha"] < corte:
                continue
            en_juego = nombres_juego.get(clave) or previos.get(clave, {}).get("en_juego")
            lista.append({
                "clave": clave,
                "nombre": nombre,
                "tipo": m.group("tipo").strip(),
                "nacion": nac or m.group("nacion").strip(),
                "naciones": nacs if len(nacs) > 1 else None,
                "rango": ROMANOS.get(m.group("rango").upper()),
                "fecha": n["fecha"],
                "noticia": n["id"],
                "url": n["url"],
                "titulo": n["titulo"],
                "resumen": resumen,
                "vistazo": vistazo,
                "imagen": imagen or art.get("primera_imagen") or n["imagen"],
                "miniatura": n["imagen"],
                "video": art.get("video", ""),
                "en_juego": en_juego if en_juego and en_juego != "?" else None,
                "estado": "en_juego" if en_juego else ("wip" if "work-in-progress" in n["titulo"].lower() or "work in progress" in n["titulo"].lower() else "anunciado"),
                "titulo_es": (art.get("es") or {}).get("titulo"),
                "resumen_es": resumen_es,
                "vistazo_es": vistazo_es,
                "evento": bool(re.search(r"\b(event|marketplace|pre-?order|pack|premium)\b", (art.get("primer_parrafo", "") + " " + n["titulo"]).lower())),
            })
    try:
        tipos = traducir_textos_seguro([p["tipo"] for p in lista])
        for p, t in zip(lista, tipos):
            p["tipo_es"] = t
        traductor.guardar_cache()
    except Exception as e:  # noqa: BLE001
        log(f"  no se pudieron traducir los tipos: {e}")
    lista.sort(key=lambda p: p["fecha"], reverse=True)
    lista.sort(key=lambda p: p["estado"] == "en_juego")
    guardar_si_cambia(os.path.join(DATOS, "proximos.json"), {
        "actualizado": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"),
        "ultima_actualizacion_mayor": corte,
        "vehiculos": lista,
    })
    log(f"  {sum(1 for p in lista if p['estado'] != 'en_juego')} anunciados, {sum(1 for p in lista if p['estado'] == 'en_juego')} ya en el juego")


# --------------------------------------------------------------------------- #
# Vehículos (datamine)                                                        #
# --------------------------------------------------------------------------- #
CATEGORIAS = {"aviation": "aviacion", "army": "tierra", "helicopters": "helicopteros",
              "boats": "costera", "ships": "flota"}
SUBTIPOS = {  # etiqueta del datamine -> nombre en español (orden de prioridad)
    "type_light_tank": "Tanque ligero", "type_medium_tank": "Tanque medio", "type_heavy_tank": "Tanque pesado",
    "type_tank_destroyer": "Cazacarros", "type_spaa": "Antiaéreo", "type_missile_tank": "Lanzamisiles",
    "type_jet_fighter": "Caza a reacción", "type_interceptor": "Interceptor", "type_aa_fighter": "Caza antiaéreo",
    "type_fighter": "Caza", "type_strike_aircraft": "Avión de ataque", "type_assault": "Asalto",
    "type_strike_ucav": "Dron de ataque", "type_jet_bomber": "Bombardero a reacción",
    "type_longrange_bomber": "Bombardero pesado", "type_frontline_bomber": "Bombardero medio",
    "type_light_bomber": "Bombardero ligero", "type_dive_bomber": "Bombardero en picado",
    "type_torpedo": "Torpedero", "type_bomber": "Bombardero", "type_hydroplane": "Hidroavión",
    "type_attack_helicopter": "Helicóptero de ataque", "type_utility_helicopter": "Helicóptero utilitario",
    "type_battleship": "Acorazado", "type_battlecruiser": "Crucero de batalla", "type_heavy_cruiser": "Crucero pesado",
    "type_light_cruiser": "Crucero ligero", "type_destroyer": "Destructor", "type_frigate": "Fragata",
    "type_submarine": "Submarino", "type_submarine_chaser": "Cazasubmarinos", "type_torpedo_boat": "Lancha torpedera",
    "type_torpedo_gun_boat": "Cañonera torpedera", "type_heavy_gun_boat": "Cañonera pesada",
    "type_armored_boat": "Lancha blindada", "type_gun_boat": "Cañonera", "type_heavy_boat": "Lancha pesada",
    "type_minelayer": "Minador", "type_barge": "Barcaza", "type_naval_ferry_barge": "Barcaza",
    "type_naval_aa_ferry": "Barcaza antiaérea", "type_boat": "Lancha",
}
ORDEN_SUBTIPO = list(SUBTIPOS)
CARACTERISTICAS = {"has_aps": "APS", "scout": "Explorador", "carrier_take_off": "Portaaviones",
                   "nuclear_bomber": "Bomba nuclear", "vtol_jet": "VTOL", "canRepairAnyAlly": "Repara aliados"}


def quitar_simbolos(nombre):
    """El juego marca los vehículos con glifos propios (▄ ◍ ◄ ◔ ◊…) que la web no puede dibujar."""
    n = re.sub("[▀-➿-←-⇿␀-␿⋠-⋿]", "", nombre or "")
    return re.sub(r"\s+", " ", n).strip()


def br(er):
    return None if er is None else round(1.0 + er / 3.0 + 1e-9, 1)


def datamine_sha():
    try:
        req = urllib.request.Request(DATAMINE_API, headers={"User-Agent": UA, "Accept": "application/vnd.github+json"})
        tok = os.environ.get("GITHUB_TOKEN")
        if tok:
            req.add_header("Authorization", f"Bearer {tok}")
        with urllib.request.urlopen(req, timeout=30) as r:
            c = json.loads(r.read().decode())[0]
        return c["sha"], c["commit"]["message"].strip(), c["commit"]["committer"]["date"]
    except Exception as e:  # noqa: BLE001
        log(f"  no se pudo consultar el datamine: {e}")
        return None, None, None


def leer_nombres_armas():
    """Nombres (inglés, español) de las modificaciones y armas, p. ej. us_agm_65b -> AGM-65B."""
    import csv
    import io
    texto = descargar(DATAMINE_RAW + "lang.vromfs.bin_u/lang/units_modifications.csv", timeout=120)
    nombres = {}
    for fila in csv.reader(io.StringIO(texto), delimiter=";"):
        if len(fila) > 5 and fila[0].startswith("modification/") and fila[0].count("/") == 1:
            nombres[fila[0].split("/", 1)[1]] = (fila[1], fila[5])
    return nombres


def br_por_armamento(w, er, ert, armas):
    """Armas que suben el BR al equiparlas (campo addMrank del datamine, en pasos de 1/3 de BR).
    Devuelve una lista agrupada por subida: [{"a": pasos, "br": [AB, RB, SB], "brt": [..], "armas": [{"n","es"}]}]."""
    grupos = {}
    for nom, m in (w.get("modifications") or {}).items():
        if isinstance(m, dict) and m.get("addMrank"):
            grupos.setdefault(int(m["addMrank"]), []).append(nom)
    salida = []
    for a, noms in sorted(grupos.items()):
        salida.append({
            "a": a,
            "br": [br(x + a) if x is not None else None for x in er],
            "brt": [br(x + a) if x is not None else None for x in ert] if ert else None,
            "armas": [{"n": armas.get(n, (n, n))[0], "es": armas.get(n, (n, n))[1]} for n in sorted(noms)],
        })
    return salida or None


def leer_nombres():
    import csv
    import io
    texto = descargar(DATAMINE_RAW + "lang.vromfs.bin_u/lang/units.csv", timeout=120)
    nombres = {}
    for fila in csv.reader(io.StringIO(texto), delimiter=";"):
        if len(fila) > 5:
            nombres[fila[0]] = (fila[1], fila[5])
    return nombres


def recorrer_arbol(shop):
    """Devuelve {id: datos} con nación, categoría, columna, orden y grupo de cada vehículo del árbol."""
    salida = {}
    for pais, cats in shop.items():
        if not isinstance(cats, dict) or not pais.startswith("country_"):
            continue
        for cat, contenido in cats.items():
            if cat not in CATEGORIAS or not isinstance(contenido, dict):
                continue
            columnas = contenido.get("range", [])
            if isinstance(columnas, dict):
                columnas = [columnas]
            orden = 0
            for col, columna in enumerate(columnas):
                if not isinstance(columna, dict):
                    continue
                for clave, val in columna.items():
                    if not isinstance(val, dict):
                        continue
                    if "rank" in val:
                        orden += 1
                        salida[clave] = dict(val, _pais=pais[8:], _cat=CATEGORIAS[cat], _col=col, _ord=orden, _grupo=None)
                    else:
                        for sub, sv in val.items():
                            if isinstance(sv, dict) and "rank" in sv:
                                orden += 1
                                salida[sub] = dict(sv, _pais=pais[8:], _cat=CATEGORIAS[cat], _col=col, _ord=orden, _grupo=clave)
    return salida


DIAS_VEHICULOS = 7   # los vehículos y sus BR se regeneran una vez por semana


def datos_vuelo(shp):
    if not shp.get("maxSpeed"):
        return None
    r = lambda x, k=0: round(x, k) if isinstance(x, (int, float)) else None
    pw = shp.get("thrustToWeightRatio") or shp.get("powerToWeightRatio")
    return [r(shp["maxSpeed"] * 3.6), r(shp.get("maxSpeedAlt")), r(shp.get("turnTime"), 1), r(shp.get("climbSpeed"), 1),
            r(shp.get("rollRate")), r(shp.get("maxAltitude")), r(pw, 2)]


def tras_actualizacion_grande(actual):
    """True si la última actualización grande salió el mismo día o después de los datos que hay y el datamine ya
    tiene otra versión. Así los vehículos, BR y mapas nuevos llegan el día de la salida (y con los parches del
    día siguiente) en vez de esperar a la regeneración semanal. Tras regenerar, la fecha de los datos ya es
    posterior y no se repite."""
    try:
        hist = leer_json(os.path.join(DATOS, "noticias-archivo", "historia.json"), {}) or {}
        salidas = [a["salida"][0] for a in hist.get("actualizaciones", []) if a.get("salida")]
        if not salidas:
            return False
        ult = max(salidas)
        dia_datos = (actual.get("actualizado") or "")[:10]
        if not dia_datos or ult < dia_datos:
            return False
        _, version, _ = datamine_sha()
        return bool(version) and version != actual.get("version")
    except Exception as e:  # noqa: BLE001
        log(f"  no se pudo comprobar si hay actualización grande: {e}")
        return False


def actualizar_vehiculos(forzar=False):
    log("Vehículos…")
    ruta = os.path.join(DATOS, "vehiculos.json")
    actual = leer_json(ruta, {}) or {}
    try:
        edad = dt.datetime.utcnow() - dt.datetime.strptime(actual.get("actualizado", ""), "%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        edad = None
    if not forzar and actual.get("vehiculos") and tras_actualizacion_grande(actual):
        log("  ha salido una actualización grande después de los últimos datos: se regeneran ya")
        forzar = True
    if not forzar and actual.get("vehiculos") and edad is not None and edad < dt.timedelta(days=DIAS_VEHICULOS, hours=-1):
        quedan = dt.timedelta(days=DIAS_VEHICULOS) - edad
        log(f"  BR al día (se actualizan cada {DIAS_VEHICULOS} días; faltan {quedan.days} d {quedan.seconds // 3600} h)")
        return completar(actual["vehiculos"])
    sha, version, fecha = datamine_sha()
    anteriores = {v["id"]: v for v in completar(actual.get("vehiculos", []))}
    wpcost = json.loads(descargar(DATAMINE_RAW + "char.vromfs.bin_u/config/wpcost.blkx", timeout=300))
    shop = json.loads(descargar(DATAMINE_RAW + "char.vromfs.bin_u/config/shop.blkx", timeout=120))
    tags = json.loads(descargar(DATAMINE_RAW + "char.vromfs.bin_u/config/unittags.blkx", timeout=300))
    nombres = leer_nombres()
    try:
        armas = leer_nombres_armas()
    except Exception as e:  # noqa: BLE001
        log(f"  sin nombres de armas: {e}")
        armas = {}
    arbol = recorrer_arbol(shop)
    hoy = dt.date.today()
    lista = []
    for uid, s in arbol.items():
        w = wpcost.get(uid)
        if not isinstance(w, dict) or w.get("unitClass") == "exp_human":
            continue
        t = tags.get(uid, {}) if isinstance(tags.get(uid), dict) else {}
        tg = t.get("tags", {}) if isinstance(t.get("tags"), dict) else {}
        subtipos = [SUBTIPOS[x] for x in ORDEN_SUBTIPO if tg.get(x)]
        # Cómo se consigue
        if s.get("isClanVehicle") or w.get("researchType") == "clanVehicle":
            obt = "escuadron"
        elif s.get("marketplaceItemdefId") or (s.get("event") and not w.get("costGold")):
            obt = "evento"
        elif w.get("costGold") or s.get("gift"):
            obt = "premium"
        else:
            obt = "arbol"
        er = [w.get("economicRankArcade"), w.get("economicRankHistorical"), w.get("economicRankSimulation")]
        if s["_cat"] == "tierra":
            er[2] = w.get("economicRankTankSimulation", er[2])
        ert = [None, w.get("economicRankTankHistorical"), w.get("economicRankTankSimulation")] if w.get("economicRankTankHistorical") is not None else None
        brc = br_por_armamento(w, er, ert, armas)
        n_corto = tuple(quitar_simbolos(x) for x in nombres.get(uid + "_shop", (uid, uid)))
        n_largo = tuple(quitar_simbolos(x) for x in nombres.get(uid + "_0", n_corto))
        # Algunos vehículos de evento traen el nombre vacío (us_m551_football): sin esto salen tarjetas en blanco
        if not n_corto[0]:
            n_corto = (n_largo[0] or uid.replace("_", " "), n_corto[1] or n_largo[1])
        if not n_largo[0]:
            n_largo = (n_corto[0], n_largo[1])
        fecha_sal = (t.get("releaseDate") or "")[:10]
        shp = t.get("Shop", {}) if isinstance(t.get("Shop"), dict) else {}
        blindaje = shp.get("armorThicknessHull")
        torreta = shp.get("armorThicknessTurret")
        lista.append({
            "id": uid,
            "n": n_corto[0],
            "f": n_largo[0],
            "es": n_largo[1] if n_largo[1] and n_largo[1] != n_largo[0] else None,
            "p": s["_pais"],
            "op": (t.get("operatorCountry") or "").replace("country_", "").replace("_modern", "") or None,
            "c": s["_cat"],
            "st": subtipos[:3] or ["Otro"],
            "r": s.get("rank") or w.get("rank"),
            "br": [br(x) for x in er],
            # BR distinta en batallas de tierra (aviones) y navales (aviones embarcados)
            "brt": [None, br(w.get("economicRankTankHistorical")), br(w.get("economicRankTankSimulation"))]
                   if w.get("economicRankTankHistorical") is not None else None,
            "brn": [br(w.get("economicRankShipArcade")), br(w.get("economicRankShipHistorical")), None]
                   if w.get("economicRankShipHistorical") is not None else None,
            "brc": brc,
            "o": obt,
            "oro": w.get("costGold"),
            "mk": s.get("marketplaceItemdefId") or None,  # se vende en trade.gaijin.net
            "pl": w.get("value"),
            "rp": w.get("reqExp"),
            "rep": [w.get("repairCostArcade"), w.get("repairCostHistorical"), w.get("repairCostSimulation")],
            "mul": [w.get("rewardMulArcade"), w.get("rewardMulHistorical"), w.get("rewardMulSimulation")],
            "xp": w.get("expMul"),
            "tri": w.get("crewTotalCount"),
            "fs": fecha_sal or None,
            "nuevo": bool(fecha_sal and (hoy - dt.date.fromisoformat(fecha_sal)).days <= 120) if fecha_sal else False,
            "car": [v for k, v in CARACTERISTICAS.items() if tg.get(k)],
            "bl": [round(x) for x in blindaje] if isinstance(blindaje, list) else None,
            # Vuelo: [vel. máx. km/h, altura de la vel. máx. m, giro s, trepada m/s, alabeo °/s, techo m, empuje o potencia/peso]
            "fv": datos_vuelo(shp) if s["_cat"] in ("aviacion", "helicopteros") else None,
            # Barcos: [vel. máx. km/h, desplazamiento t]
            "nv": [round(shp["maxSpeed"] * 3.6), round((shp.get("displacement") or 0) / 1000) or None]
                  if s["_cat"] in ("flota", "costera") and shp.get("maxSpeed") else None,
            "blt": [round(x) for x in torreta] if isinstance(torreta, list) else None,
            "oc": bool(s.get("showOnlyWhenBought") or s.get("hideFeature")),
            "q": (s.get("reqAir") or None) if isinstance(s.get("reqAir"), str) else None,
            "col": s["_col"],
            "ord": s["_ord"],
            "g": s["_grupo"],
        })
    # Cambios de BR respecto a la semana anterior (se muestran durante 3 semanas)
    hoy_txt = hoy.isoformat()
    cambios = 0
    for v in lista:
        a = anteriores.get(v["id"])
        if not a:
            continue
        brt_antes = a.get("brt") if isinstance(a.get("brt"), list) else None
        if a.get("br") != v["br"] or (brt_antes and brt_antes != v["brt"]):
            v["cb"] = {"br": a.get("br"), "brt": brt_antes, "f": hoy_txt}
            cambios += 1
        elif a.get("cb") and (hoy - dt.date.fromisoformat(a["cb"]["f"])).days <= 21:
            v["cb"] = a["cb"]
    lista.sort(key=lambda v: (v["c"], v["p"], v["r"] or 0, v["br"][1] or 0, v["n"]))
    guardar_json(ruta, {
        "actualizado": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"),
        "proxima": (dt.datetime.utcnow() + dt.timedelta(days=DIAS_VEHICULOS)).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "cambios_br": cambios,
        "version": version, "sha": sha, "fecha_datamine": fecha,
        "fuente": "https://github.com/gszabi99/War-Thunder-Datamine",
        "vehiculos": [compactar(v) for v in lista],
    }, compacto=True)
    log(f"  {len(lista)} vehículos (versión del juego {version}); {cambios} con BR cambiada")
    try:  # historial de BR: se anota el BR de esta semana si ha cambiado
        import historial
        h, c = historial.anotar(hoy.isoformat(), {v["id"]: v["br"] for v in lista}, version=version)
        historial.guardar(h)
        log(f"  historial de BR: {c} cambios anotados")
        hv, c = historial.anotar_v(hoy.isoformat(), wpcost, [v["id"] for v in lista])
        historial.guardar_v(hv)
        log(f"  historial de datos: {c} cambios anotados")
    except Exception as e:  # noqa: BLE001
        log(f"  ERROR historial: {e}")
    try:
        import armamento
        armamento.generar(lista, wpcost)
    except Exception as e:  # noqa: BLE001
        log(f"  ERROR armamento: {e}")
    try:  # cuántos vehículos de un rango hacen falta para abrir el siguiente
        rk = json.loads(descargar(DATAMINE_RAW + "char.vromfs.bin_u/config/rank.blkx", timeout=120)).get("needBuyToOpenNextInEra", {})
        tipos = {"tierra": "Tank", "aviacion": "Aircraft", "helicopteros": "Helicopter", "flota": "Ship", "costera": "Boat"}
        rangos = {pais.replace("country_", ""): {c: [v.get(f"needBuyToOpenNextInEra{t}{r}") for r in range(1, 9)] for c, t in tipos.items()}
                  for pais, v in rk.items() if isinstance(v, dict)}
        guardar_json(os.path.join(DATOS, "rangos.json"), rangos, compacto=True)
    except Exception as e:  # noqa: BLE001
        log(f"  ERROR rangos: {e}")
    try:  # modificaciones, camuflajes y medallas
        import extras
        extras.generar(wpcost, [v["id"] for v in lista])
    except Exception as e:  # noqa: BLE001
        log(f"  ERROR extras: {e}")
    try:  # rendimiento de los aviones (modelos de vuelo)
        import aviones
        aviones.generar([v["id"] for v in lista if v["c"] == "aviacion"])
    except Exception as e:  # noqa: BLE001
        log(f"  ERROR aviones: {e}")
    try:
        import mapas
        mapas.generar()
    except Exception as e:  # noqa: BLE001
        log(f"  ERROR mapas: {e}")
    return lista


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--solo-noticias", action="store_true")
    ap.add_argument("--forzar-vehiculos", action="store_true", help="regenera los vehículos aunque no haya pasado una semana")
    ap.add_argument("--paginas", type=int, default=4)
    a = ap.parse_args()
    os.makedirs(DATOS, exist_ok=True)
    estado = leer_json(os.path.join(DATOS, "estado.json"), {}) or {}
    fuentes = json.loads(json.dumps(estado.get("fuentes", {}))) if isinstance(estado.get("fuentes"), dict) else {}
    ahora = dt.datetime.utcnow()
    ahora_txt = ahora.strftime("%Y-%m-%dT%H:%M:%SZ")

    def paso(clave, funcion, defecto):
        """Ejecuta un paso y anota en el estado cuándo fue bien por última vez o qué falló."""
        f = fuentes.setdefault(clave, {})
        try:
            r = funcion()
            f["ok"] = ahora_txt
            f.pop("error", None)
            return r
        except Exception as e:  # noqa: BLE001
            log(f"ERROR {clave}: {e}")
            f["error"] = str(e)[:200]
            f["fallo"] = ahora_txt
            return defecto()

    noticias_previas = lambda: (leer_json(os.path.join(DATOS, "noticias.json"), {}) or {}).get("noticias", [])
    vehiculos_previos = lambda: completar((leer_json(os.path.join(DATOS, "vehiculos.json"), {}) or {}).get("vehiculos", []))
    noticias = paso("noticias", lambda: actualizar_noticias(a.paginas), noticias_previas)
    if a.solo_noticias:
        vehiculos = vehiculos_previos()
    else:
        vehiculos = paso("vehiculos", lambda: actualizar_vehiculos(a.forzar_vehiculos), vehiculos_previos)
    paso("proximos", lambda: actualizar_proximos(noticias, vehiculos), lambda: None)
    import novedades
    paso("eventos", lambda: novedades.eventos(noticias, vehiculos), lambda: None)
    paso("previstos", lambda: novedades.previstos(vehiculos), lambda: None)
    import historico
    paso("historico", lambda: historico.generar(noticias, vehiculos), lambda: None)
    # Fecha de los datos de cada fuente (para la página de estado)
    for clave, archivo in (("noticias", "noticias.json"), ("vehiculos", "vehiculos.json"), ("proximos", "proximos.json"),
                           ("eventos", "eventos.json"), ("previstos", "previstos.json"), ("mapas", "mapas.json"),):
        d = leer_json(os.path.join(DATOS, archivo), {}) or {}
        if isinstance(d, dict) and d.get("actualizado"):
            fuentes.setdefault(clave, {})["datos"] = d["actualizado"]
    errores = sum(1 for f in fuentes.values() if f.get("error"))
    # El estado se guarda como mucho una vez por hora (un commit por hora), salvo si cambian los errores
    try:
        antes = dt.datetime.strptime(estado.get("ultima_ejecucion", ""), "%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        antes = None
    errores_antes = sorted(k for k, f in (estado.get("fuentes") or {}).items() if isinstance(f, dict) and f.get("error"))
    errores_ahora = sorted(k for k, f in fuentes.items() if f.get("error"))
    if antes is None or (ahora - antes).total_seconds() > 55 * 60 or errores_antes != errores_ahora or "fuentes" not in estado:
        estado.update({"ultima_ejecucion": ahora_txt, "errores": errores, "fuentes": fuentes})
        guardar_json(os.path.join(DATOS, "estado.json"), estado)
    return 1 if errores >= 3 else 0


if __name__ == "__main__":
    sys.exit(main())
