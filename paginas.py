"""
Páginas pequeñas para compartir enlaces con vista previa (Discord, WhatsApp, Telegram, X…).

La web es una sola página y los enlaces usan "#", que los robots de vista previa no leen.
Por eso se genera un HTML estático por vehículo (docs/v/<id>.html) y por noticia
(docs/n/<id>.html) con las etiquetas Open Graph (título, descripción e imagen) que
lleva a la ficha dentro de la web. También se rehace sitemap.xml.

Solo reescribe los archivos que cambian, así que se puede llamar en cada ejecución.
"""
import datetime as dt
import email.utils
import html
import json
import os
import re

RAIZ = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(RAIZ, "docs")
DATOS = os.path.join(DOCS, "datos")
BASE = "https://davidgori.github.io/SpapeWT/"
ROMANOS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
NACIONES = {"usa": "EE. UU.", "germany": "Alemania", "ussr": "URSS", "britain": "Gran Bretaña", "japan": "Japón", "china": "China",
            "italy": "Italia", "france": "Francia", "sweden": "Suecia", "israel": "Israel"}
CATEGORIAS = {"tierra": "Vehículo terrestre", "aviacion": "Avión", "helicopteros": "Helicóptero", "flota": "Flota", "costera": "Flota costera"}
SEGURO = re.compile(r"^[A-Za-z0-9_.-]+$")


def _leer(ruta, defecto):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def _escribir_si_cambia(ruta, texto):
    try:
        with open(ruta, encoding="utf-8") as f:
            if f.read() == texto:
                return False
    except OSError:
        pass
    with open(ruta, "w", encoding="utf-8", newline="\n") as f:
        f.write(texto)
    return True


def _pagina(titulo, descripcion, imagen, destino, url):
    e = lambda x: html.escape(x or "", quote=True)
    return f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<title>{e(titulo)}</title>
<meta name="description" content="{e(descripcion)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="SpapeWT">
<meta property="og:title" content="{e(titulo)}"><meta property="og:description" content="{e(descripcion)}">
<meta property="og:image" content="{e(imagen)}"><meta property="og:url" content="{e(url)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{e(titulo)}">
<meta name="twitter:description" content="{e(descripcion)}"><meta name="twitter:image" content="{e(imagen)}">
<meta name="theme-color" content="#0b0d11"><link rel="canonical" href="{e(url)}">
<meta http-equiv="refresh" content="0; url={e(destino)}">
<script>location.replace({json.dumps(destino)});</script>
</head><body style="background:#0b0d11;color:#eee;font-family:system-ui"><p><a href="{e(destino)}" style="color:#f5a524">{e(titulo)}</a></p></body></html>
"""


def _fecha_rss(n):
    """Fecha RFC 822 de la noticia: la hora en que la vio el bot o, si no, la fecha del artículo."""
    for clave, formato in (("primera_vez", "%Y-%m-%dT%H:%MZ"), ("fecha", "%Y-%m-%d")):
        try:
            d = dt.datetime.strptime(str(n.get(clave) or ""), formato).replace(tzinfo=dt.timezone.utc)
            return d, email.utils.format_datetime(d)
        except ValueError:
            continue
    return None, None


def _rss(noticias, idioma):
    """Feed RSS 2.0 con las 40 noticias más recientes (rss.xml en español, rss-en.xml en inglés)."""
    e = lambda x: html.escape(str(x or ""), quote=False)
    items = []
    for n in noticias:
        nid = str(n.get("id", ""))
        d, texto = _fecha_rss(n)
        if not nid.isdigit() or not d:
            continue
        es = idioma == "es"
        titulo = (n.get("titulo_es") if es else None) or n.get("titulo") or ""
        resumen = (n.get("resumen_es") if es else None) or n.get("resumen") or ""
        img = n.get("imagen") or ""
        enlace = f"{BASE}n/{nid}.html" if es else f"{BASE}#noticia/{nid}"
        items.append((d, f"""  <item>
    <title>{e(titulo)}</title>
    <link>{e(enlace)}</link>
    <guid isPermaLink="false">spapewt-{nid}</guid>
    <pubDate>{texto}</pubDate>
    <category>{e(n.get("etiqueta"))}</category>
    <description>{e(resumen)}</description>
{f'    <enclosure url="{html.escape(img, quote=True)}" type="image/jpeg" length="0"/>' + chr(10) if img.startswith("http") else ""}    <source url="{e(n.get("url"))}">War Thunder</source>
  </item>
"""))
    items.sort(key=lambda x: x[0], reverse=True)
    nombre = "rss.xml" if idioma == "es" else "rss-en.xml"
    ultima = email.utils.format_datetime(items[0][0]) if items else ""
    texto = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>{"SpapeWT · Noticias de War Thunder" if idioma == "es" else "SpapeWT · War Thunder news"}</title>
  <link>{BASE}</link>
  <atom:link href="{BASE}{nombre}" rel="self" type="application/rss+xml"/>
  <description>{"Noticias oficiales de War Thunder traducidas al español" if idioma == "es" else "Official War Thunder news"}</description>
  <language>{"es-es" if idioma == "es" else "en"}</language>
  <lastBuildDate>{ultima}</lastBuildDate>
  <image><url>{BASE}icono-192.png</url><title>SpapeWT</title><link>{BASE}</link></image>
{"".join(x[1] for x in items[:40])}</channel>
</rss>
"""
    return int(_escribir_si_cambia(os.path.join(DOCS, nombre), texto))


def _br(x):
    return "—" if x is None else f"{x:.1f}"


def generar():
    vehs = (_leer(os.path.join(DATOS, "vehiculos.json"), {}) or {}).get("vehiculos", [])
    noticias = (_leer(os.path.join(DATOS, "noticias.json"), {}) or {}).get("noticias", [])
    os.makedirs(os.path.join(DOCS, "v"), exist_ok=True)
    os.makedirs(os.path.join(DOCS, "n"), exist_ok=True)
    cambios, urls = 0, [BASE]
    validos = set()
    for v in vehs:
        if v.get("oc") or not SEGURO.match(v["id"]):
            continue
        br = v.get("br") or [None, None, None]
        tipo = ", ".join(v.get("st") or []) or CATEGORIAS.get(v.get("c"), "")
        titulo = f"{v['n']} · BR {_br(br[1])} · SpapeWT"
        desc = (f"{NACIONES.get(v.get('p'), v.get('p', ''))} · Rango {ROMANOS[v.get('r', 0)] if v.get('r', 0) < len(ROMANOS) else v.get('r')} · {tipo}. "
                f"BR AB {_br(br[0])} / RB {_br(br[1])} / SB {_br(br[2])}. Ficha completa: armamento, munición, modificaciones, "
                "tripulación, camuflajes e historial de BR.")
        img = f"https://static.encyclopedia.warthunder.com/images/{v['id'].lower()}.png"
        url = f"{BASE}v/{v['id']}.html"
        nombre = f"{v['id']}.html"
        validos.add(nombre)
        cambios += _escribir_si_cambia(os.path.join(DOCS, "v", nombre), _pagina(titulo, desc, img, f"../#vehiculo/{v['id']}", url))
        urls.append(url)
    # Las fichas que ya no existen se borran
    for f in os.listdir(os.path.join(DOCS, "v")):
        if f.endswith(".html") and f not in validos:
            os.remove(os.path.join(DOCS, "v", f)); cambios += 1
    validos_n = set()
    for n in noticias:
        nid = str(n.get("id", ""))
        if not nid.isdigit():
            continue
        titulo = f"{n.get('titulo_es') or n.get('titulo')} · SpapeWT"
        desc = n.get("resumen_es") or n.get("resumen") or ""
        url = f"{BASE}n/{nid}.html"
        validos_n.add(f"{nid}.html")
        cambios += _escribir_si_cambia(os.path.join(DOCS, "n", f"{nid}.html"),
                                       _pagina(titulo, desc[:300], n.get("imagen") or f"{BASE}portada.png", f"../#noticia/{nid}", url))
    for f in os.listdir(os.path.join(DOCS, "n")):
        if f.endswith(".html") and f not in validos_n:
            os.remove(os.path.join(DOCS, "n", f)); cambios += 1
    mapa = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n" + \
        "".join(f"<url><loc>{html.escape(u)}</loc></url>\n" for u in urls) + "</urlset>\n"
    cambios += _escribir_si_cambia(os.path.join(DOCS, "sitemap.xml"), mapa)
    _escribir_si_cambia(os.path.join(DOCS, "robots.txt"), f"User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n")
    cambios += _rss(noticias, "es") + _rss(noticias, "en")
    print(f"Páginas para compartir: {len(urls) - 1} vehículos, {len(validos_n)} noticias, {cambios} archivos cambiados")
    return cambios


if __name__ == "__main__":
    generar()
