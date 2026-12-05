"""
Comprueba los datos antes de publicarlos.

Si Gaijin cambia su web, el datamine falla o un paso se corta a medias, un archivo puede
quedar vacío, roto o con muchos menos elementos que antes. En ese caso este script
recupera la versión anterior (la del último commit), avisa en GitHub Actions
(::error::) y lo anota en estado.json para que se vea en la página de estado de la web.

Uso: python validar.py          (desde la raíz del repositorio)
"""
import glob
import json
import os
import subprocess
import sys
import datetime as dt

RAIZ = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(RAIZ, "docs", "datos")


def _cargar(ruta):
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def _anterior(rel):
    """Contenido del archivo en el último commit (None si no existía)."""
    try:
        r = subprocess.run(["git", "show", f"HEAD:{rel}"], cwd=RAIZ, capture_output=True, timeout=60)
        return json.loads(r.stdout.decode("utf-8")) if r.returncode == 0 else None
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def _lista(d, clave):
    x = d.get(clave) if isinstance(d, dict) else None
    return x if isinstance(x, (list, dict)) else []


# archivo -> (función que devuelve la lista principal, mínimo absoluto, campos obligatorios de cada elemento)
REGLAS = {
    "vehiculos.json": (lambda d: _lista(d, "vehiculos"), 2000, ("id", "n", "p", "c", "br")),
    "noticias.json": (lambda d: _lista(d, "noticias"), 10, ("id", "titulo", "fecha")),
    "mapas.json": (lambda d: _lista(d, "mapas"), 100, ("id", "c")),
    "medallas.json": (lambda d: d if isinstance(d, list) else _lista(d, "medallas") or _lista(d, "m"), 100, ()),
    "lineups.json": (lambda d: _lista(d, "lineups"), 1, ()),
    "armamento.json": (lambda d: _lista(d, "v") or (d if isinstance(d, dict) else []), 500, ()),
    "historial_br.json": (lambda d: _lista(d, "v"), 1000, ()),
}
CAIDA_MAX = 0.15  # más de un 15 % menos de elementos que antes se considera un fallo


def revisar(rel, regla):
    """Devuelve un texto con el problema o None si el archivo está bien."""
    ruta = os.path.join(RAIZ, rel)
    if not os.path.exists(ruta):
        return "no existe"
    try:
        d = _cargar(ruta)
    except (OSError, ValueError) as e:
        return f"JSON roto: {e}"[:160]
    if not regla:
        return None
    sacar, minimo, campos = regla
    try:
        items = sacar(d)
    except Exception as e:  # noqa: BLE001
        return f"estructura inesperada: {e}"[:160]
    n = len(items)
    if n < minimo:
        return f"solo {n} elementos (mínimo {minimo})"
    if campos and isinstance(items, list):
        malos = sum(1 for x in items if not isinstance(x, dict) or any(c not in x for c in campos))
        if malos > n * 0.02:
            return f"{malos} de {n} elementos sin los campos {', '.join(campos)}"
    prev = _anterior(rel)
    if prev is not None:
        try:
            m = len(sacar(prev))
        except Exception:  # noqa: BLE001
            m = 0
        if m and n < m * (1 - CAIDA_MAX):
            return f"de {m} a {n} elementos (caída de más del {int(CAIDA_MAX * 100)} %)"
    return None


def main():
    problemas = {}
    rutas = sorted(set(glob.glob(os.path.join(DATOS, "*.json")) + glob.glob(os.path.join(DATOS, "*", "*.json"))))
    for ruta in rutas:
        rel = os.path.relpath(ruta, RAIZ).replace(os.sep, "/")
        nombre = os.path.basename(ruta)
        regla = REGLAS.get(nombre) if os.path.dirname(ruta) == DATOS else None
        p = revisar(rel, regla)
        if p:
            problemas[rel] = p
    for rel, p in problemas.items():
        print(f"::error file={rel}::{p}. Se recupera la versión anterior.")
        r = subprocess.run(["git", "checkout", "HEAD", "--", rel], cwd=RAIZ, capture_output=True)
        if r.returncode != 0:
            print(f"::warning::{rel} no estaba en el último commit; se deja como está")
    # Anotarlo en el estado para la página de estado de la web
    ruta_estado = os.path.join(DATOS, "estado.json")
    try:
        estado = _cargar(ruta_estado)
    except (OSError, ValueError):
        estado = {}
    fuentes = estado.setdefault("fuentes", {})
    nuevo = "validacion" not in fuentes
    f = fuentes.setdefault("validacion", {})
    ahora = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    antes = f.get("error")
    if problemas:
        f["error"] = "; ".join(f"{os.path.basename(k)}: {v}" for k, v in problemas.items())[:300]
        f["fallo"] = ahora
    else:
        f.pop("error", None)
        f.setdefault("ok", ahora)
        if antes:
            f["ok"] = ahora
    # Solo se reescribe si cambia el resultado (para no hacer un commit cada 15 minutos)
    if nuevo or antes != f.get("error") or problemas:
        with open(ruta_estado, "w", encoding="utf-8") as fh:
            json.dump(estado, fh, ensure_ascii=False, indent=1)
    print(f"Datos revisados: {len(rutas)} archivos, {len(problemas)} con problemas")
    return 0


if __name__ == "__main__":
    sys.exit(main())
