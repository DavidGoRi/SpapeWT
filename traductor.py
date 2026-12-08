"""Traducción automática gratuita (endpoint público de Google Translate, sin clave).

* Traduce HTML conservando las etiquetas.
* Protege los nombres de los vehículos (si no, "Leopard" sale como "Leopardo").
* Corrige términos del juego que el traductor cambia ("alineación" -> "lineup").
* Guarda una caché de textos cortos en traducciones.json para no repetir peticiones.
"""
import html
import json
import os
import re
import time
import urllib.parse
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(RAIZ, "traducciones.json")
URL = "https://translate.googleapis.com/translate_a/t?client=gtx&sl={sl}&tl={tl}&format=html"
UA = "Mozilla/5.0 (SpapeWT; uso personal)"
MAX_LOTE = 4000          # caracteres por petición
VERSION = 1              # súbelo para volver a traducir todo

# Palabras con mayúscula de los nombres de vehículos que NO hay que proteger (son palabras normales)
NO_PROTEGER = {
    "Early", "Late", "Super", "Alpha", "Prototype", "Model", "Admiral", "Black", "Prepared", "Recon", "Micro",
    "Night", "Heavy", "Light", "Prince", "North", "Block", "Romania", "Royal", "Group", "Class", "Special",
    "Battle", "Rank", "Event", "Medium", "Great", "Grand", "First", "Second", "Third", "Modern", "Golden",
    "Silver", "Combat", "Escort", "Attack", "Fighter", "Bomber", "Cruiser", "Destroyer", "Armored", "Armoured",
    "Tank", "Tanks", "Version", "Mark", "Ground", "Naval", "Navy", "Force", "Forces", "Army", "Coast", "Guard",
    "Standard", "Improved", "Experimental", "Modified", "Upgraded", "Captured", "Victory", "Defender",
    # Palabras corrientes que salían sin traducir porque algún vehículo las lleva («USS Newport News», «HMS Southampton»...)
    "News", "Regiment", "City", "South", "Corps", "International", "Desert", "Revenge", "Witch", "Click",
}
NACIONALIDADES = {  # gentilicio en inglés -> masculino y femenino en español
    "Russian": ("ruso", "rusa"), "Soviet": ("soviético", "soviética"), "German": ("alemán", "alemana"),
    "American": ("estadounidense", "estadounidense"), "British": ("británico", "británica"),
    "Japanese": ("japonés", "japonesa"), "Chinese": ("chino", "china"), "Italian": ("italiano", "italiana"),
    "French": ("francés", "francesa"), "Swedish": ("sueco", "sueca"), "Israeli": ("israelí", "israelí"),
    "Finnish": ("finlandés", "finlandesa"), "Hungarian": ("húngaro", "húngara"), "Dutch": ("neerlandés", "neerlandesa"),
}
_NAC = "|".join(NACIONALIDADES)
GLOSARIO_ES = [  # correcciones después de traducir al español
    (r"\balineaci[oó]n(es)?\b", lambda m: "lineup" + ("s" if m.group(1) else "")),
    (r"\bLeopardo\b", "Leopard"), (r"\bTigre II\b", "Tiger II"), (r"\bPantera\b", "Panther"),
    (r"\bGran Actualización\b", "gran actualización"),
    (r"\bÁguilas de Oro\b", "Águilas de oro"),
    (r"\bvehículos premium\b", "vehículos premium"),
    # Lo que el traductor deja en inglés o traduce mal (revisado en todos los artículos traducidos)
    (r"\bALMACENAR\b", "TIENDA"),  # el botón «STORE» de los packs
    (r"\bGolden Eagles\b", "Águilas de oro"),
    (r"\b(Ground|Air|Naval|Arcade|Realistic|Simulator) Battles\b", lambda m: "batallas " + {
        "Ground": "terrestres", "Air": "aéreas", "Naval": "navales", "Arcade": "arcade",
        "Realistic": "realistas", "Simulator": "simuladas"}[m.group(1)]),
    # «el nuevo Russian Premium MiG-29M2» -> «el nuevo premium ruso MiG-29M2»
    (rf"\b({_NAC}) [Pp]remium\b", lambda m: "premium " + NACIONALIDADES[m.group(1)][0]),
]


def corregir_es(texto):
    """Aplica solo las correcciones del glosario (para arreglar traducciones ya guardadas)."""
    if not texto:
        return texto
    for pat, rep in GLOSARIO_ES:
        texto = re.sub(pat, rep, texto)
    return texto
GLOSARIO_EN = [
    (r"\bAlignment\b", "Lineup"), (r"\balignment\b", "lineup"),
]

_cache = None
_nombres = set()
_patron = None


def _cargar_cache():
    global _cache
    if _cache is None:
        try:
            with open(CACHE, encoding="utf-8") as f:
                _cache = json.load(f)
        except (OSError, ValueError):
            _cache = {}
    return _cache


def guardar_cache():
    if _cache is None:
        return
    tmp = CACHE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(_cache.items())), f, ensure_ascii=False, indent=0)
    os.replace(tmp, CACHE)


def proteger_nombres(nombres):
    """Recibe los nombres de los vehículos y prepara la lista de palabras que no se traducen."""
    global _patron
    for n in nombres:
        for tok in re.findall(r"\b[A-Z][a-z]{3,}\b", n or ""):
            if tok not in NO_PROTEGER:
                _nombres.add(tok)
    _nombres.update({"War Thunder", "Gaijin", "Steam", "Twitch", "YouTube", "Discord"})
    if _nombres:
        alt = "|".join(re.escape(x) for x in sorted(_nombres, key=len, reverse=True))
        _patron = re.compile(rf"(?<![\w-])({alt})(?![\w-])")


def _proteger(fragmento):
    if not _patron:
        return fragmento
    partes = re.split(r"(<[^>]+>)", fragmento)
    for i in range(0, len(partes), 2):
        partes[i] = _patron.sub(r'<span translate="no">\1</span>', partes[i])
    return "".join(partes)


def _limpiar(texto, tl):
    texto = re.sub(r'<span translate="no">(.*?)</span>', r"\1", texto)
    texto = re.sub(r"(</(?:strong|b|em|i|a|span|u)>)\s+([.,;:!?)»])", r"\1\2", texto)
    texto = re.sub(r"([(«¿¡])\s+(<(?:strong|b|em|i|a|span|u)\b)", r"\1\2", texto)
    texto = re.sub(r"(?<=[\w)»])\s+([!?;:,.])(?=\s|$|<)", lambda m: m.group(1), texto)
    for pat, rep in (GLOSARIO_ES if tl == "es" else GLOSARIO_EN):
        texto = re.sub(pat, rep, texto)
    return texto


def _peticion(trozos, sl, tl, intentos=4):
    datos = urllib.parse.urlencode([("q", t) for t in trozos]).encode()
    for i in range(intentos):
        try:
            req = urllib.request.Request(URL.format(sl=sl, tl=tl), data=datos, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                res = json.loads(r.read().decode("utf-8"))
            if isinstance(res, str):
                res = [res]
            res = [x[0] if isinstance(x, list) else x for x in res]
            if len(res) != len(trozos):
                raise ValueError("respuesta incompleta")
            return res
        except Exception:  # noqa: BLE001
            if i == intentos - 1:
                raise
            time.sleep(3 + 5 * i)
    return None


def _trocear_html(h):
    """Divide un HTML largo por bloques de primer nivel sin pasar de MAX_LOTE caracteres."""
    bloques = re.split(r"(?<=</div>)|(?<=</p>)|(?<=</ul>)|(?<=</ol>)|(?<=</h2>)|(?<=</h3>)|(?<=</h4>)|(?<=</figure>)|(?<=</table>)", h)
    trozos, actual = [], ""
    for b in bloques:
        if len(actual) + len(b) > MAX_LOTE and actual:
            trozos.append(actual)
            actual = ""
        while len(b) > MAX_LOTE:   # bloque enorme: se corta por frases
            corte = b.rfind(". ", 0, MAX_LOTE)
            corte = corte + 1 if corte > 0 else MAX_LOTE
            trozos.append(b[:corte])
            b = b[corte:]
        actual += b
    if actual.strip():
        trozos.append(actual)
    return trozos


def traducir_textos(textos, sl="en", tl="es", html_entrada=False):
    """Traduce una lista de textos. Los cortos se guardan en caché. Devuelve la lista traducida."""
    cache = _cargar_cache()
    salida = [None] * len(textos)
    pendientes = []
    for i, t in enumerate(textos):
        if not t or not t.strip():
            salida[i] = t
            continue
        clave = f"{sl}>{tl}:{t}"
        if clave in cache:
            salida[i] = cache[clave]
        else:
            pendientes.append(i)
    lote, tam = [], 0
    def enviar():
        if not lote:
            return
        fuentes = [_proteger(textos[j] if html_entrada else html.escape(textos[j], quote=False)) for j in lote]
        res = _peticion(fuentes, sl, tl)
        for j, r in zip(lote, res):
            r = _limpiar(r, tl)
            if not html_entrada:
                r = html.unescape(re.sub(r"<[^>]+>", "", r))
            salida[j] = r
            if len(textos[j]) < 600:
                cache[f"{sl}>{tl}:{textos[j]}"] = r
        time.sleep(0.4)
    for i in pendientes:
        largo = len(textos[i])
        if tam + largo > MAX_LOTE and lote:
            enviar()
            lote, tam = [], 0
        lote.append(i)
        tam += largo
    enviar()
    return salida


def traducir_html(h, sl="en", tl="es"):
    if not h:
        return h
    trozos = _trocear_html(h)
    res = []
    for t in trozos:
        res.extend(_peticion([_proteger(t)], sl, tl))
        time.sleep(0.4)
    return "".join(_limpiar(r, tl) for r in res)
