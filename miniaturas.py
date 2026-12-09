"""Miniaturas ligeras de los vehículos para las tarjetas y las listas de la web.

Las fotos de la enciclopedia de War Thunder son PNG de 512×256 (~90 KB). En las tarjetas se ven a unos
150 px, así que se guarda una copia WebP de 320×160 (~9 KB) en docs/datos/mini/<id>.webp.

* Solo descarga las que faltan (las de antes no se vuelven a pedir).
* Si el vehículo no tiene foto, prueba la del vehículo base («ah_1f_event» -> «ah_1f»).
* Los que no tienen foto se apuntan en docs/datos/mini/sin_foto.json para que la web ponga la silueta
  directamente, sin pedir una imagen que no existe (se vuelven a probar cada 7 días).

  python miniaturas.py [--max N]
"""
import concurrent.futures as cf
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

from PIL import Image

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")
CARPETA = os.path.join(DATOS, "mini")
SIN_FOTO = os.path.join(CARPETA, "sin_foto.json")
URL = "https://static.encyclopedia.warthunder.com/images/{}.png"
UA = "Mozilla/5.0 (SpapeWT; miniaturas)"
ANCHO, ALTO, CALIDAD = 320, 160, 80
REPROBAR = 7 * 86400
REPROBAR_NUEVO = 86400  # vehículos nuevos: la foto suele salir el día de la actualización
BASE = re.compile(r"_(event|killstreak|race|tutorial|ny|nw|prem(ium)?|[a-z]{2,3}_event)$")


def bajar(nombre):
    req = urllib.request.Request(URL.format(nombre), headers={"User-Agent": UA})
    for intento in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
        except Exception:  # noqa: BLE001
            pass
        time.sleep(2 + 3 * intento)
    raise RuntimeError(f"no se pudo descargar {nombre}")


def miniatura(id_):
    nombre = id_.lower()
    crudo = bajar(nombre)
    base = BASE.sub("", nombre)
    if crudo is None and base != nombre:
        crudo = bajar(base)
    if crudo is None:
        return id_, False
    im = Image.open(io.BytesIO(crudo)).convert("RGBA")
    im.thumbnail((ANCHO, ALTO), Image.LANCZOS)
    tmp = os.path.join(CARPETA, nombre + ".webp.tmp")
    im.save(tmp, "WEBP", quality=CALIDAD, method=6)
    os.replace(tmp, os.path.join(CARPETA, nombre + ".webp"))
    return id_, True


def main():
    maximo = int(sys.argv[sys.argv.index("--max") + 1]) if "--max" in sys.argv else 10**6
    os.makedirs(CARPETA, exist_ok=True)
    with open(os.path.join(DATOS, "vehiculos.json"), encoding="utf-8") as f:
        vs = json.load(f)["vehiculos"]
    ids = [v["id"] for v in vs]
    nuevos = {v["id"] for v in vs if v.get("nuevo")}
    try:
        with open(SIN_FOTO, encoding="utf-8") as f:
            sin = json.load(f)
    except (OSError, ValueError):
        sin = {}
    ahora = int(time.time())
    hechas = {x[:-5] for x in os.listdir(CARPETA) if x.endswith(".webp")}
    pend = [i for i in ids if i.lower() not in hechas and ahora - sin.get(i, 0) > (REPROBAR_NUEVO if i in nuevos else REPROBAR)][:maximo]
    nuevas = fallos = 0
    with cf.ThreadPoolExecutor(8) as ex:
        for fut in cf.as_completed([ex.submit(miniatura, i) for i in pend]):
            try:
                id_, ok = fut.result()
            except RuntimeError as e:
                fallos += 1
                print(e)
                continue
            if ok:
                nuevas += 1
                sin.pop(id_, None)
            else:
                sin[id_] = ahora
    vivos = set(ids)
    sin = {k: x for k, x in sorted(sin.items()) if k in vivos}
    with open(SIN_FOTO, "w", encoding="utf-8") as f:
        json.dump(sin, f, ensure_ascii=False, separators=(",", ":"))
    print(f"miniaturas: {nuevas} nuevas, {len(sin)} sin foto, {fallos} fallos, {len(pend)} revisadas")


if __name__ == "__main__":
    main()
