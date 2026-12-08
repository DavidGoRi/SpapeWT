"""Parte docs/datos/vehiculos.json en dos archivos para que la web cargue antes.

* vehiculos-base.json: lo que hace falta para las tarjetas, los filtros y la búsqueda (llega primero).
* vehiculos-detalle.json: economía, datos de vuelo y barco, blindaje, investigación, posición en el árbol...
  Va en el mismo orden que la base (una lista de valores por vehículo, en el orden de DETALLE) y lleva
  la misma huella, así la web sabe que las dos partes son de la misma versión.

vehiculos.json se queda completo: lo siguen leyendo los demás scripts.
Se ejecuta en «Actualizar datos» después de validar.py (que puede recuperar la versión anterior).
"""
import hashlib
import json
import os

DATOS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "docs", "datos")
DETALLE = ["rep", "mul", "fv", "xp", "rp", "tri", "nv", "ord", "col", "fs", "bl", "blt"]


def guardar(ruta, datos):
    tmp = ruta + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, ruta)


def partir():
    ruta = os.path.join(DATOS, "vehiculos.json")
    with open(ruta, "rb") as f:
        crudo = f.read()
    datos = json.loads(crudo)
    huella = hashlib.sha1(crudo).hexdigest()[:12]
    vs = datos.get("vehiculos", [])
    base = {k: x for k, x in datos.items() if k != "vehiculos"}
    base["huella"] = huella
    base["vehiculos"] = [{k: x for k, x in v.items() if k not in DETALLE} for v in vs]
    detalle = {"huella": huella, "campos": DETALLE, "d": [[v.get(k) for k in DETALLE] for v in vs]}
    # Quita los null del final de cada fila (casi todos los vehículos no tienen todos los campos)
    for fila in detalle["d"]:
        while fila and fila[-1] is None:
            fila.pop()
    guardar(os.path.join(DATOS, "vehiculos-base.json"), base)
    guardar(os.path.join(DATOS, "vehiculos-detalle.json"), detalle)
    print(f"vehiculos.json partido: {len(vs)} vehículos (huella {huella})")


if __name__ == "__main__":
    partir()
