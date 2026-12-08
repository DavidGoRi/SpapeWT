"""Vigía de noticias.

GitHub retrasa mucho las tareas programadas (la de cada 15 minutos se lanzaba solo 2 o 3 veces al día).
Este script se queda en marcha dentro de una tarea de GitHub Actions casi 6 horas:

  * cada 45 segundos mira el listado de warthunder.com/en/news/ (y la etiqueta Development);
  * si aparece una noticia que no está en docs/datos/noticias.json, lanza al momento el workflow
    «Actualizar datos» (artículo, traducción, próximos vehículos, eventos...);
  * aunque no haya noticias, lo lanza cada 15 minutos para el resto de datos (tienda, estado...).

Al acabar, el workflow se vuelve a lanzar a sí mismo (ver .github/workflows/vigia.yml).
Solo usa la biblioteca estándar y el GITHUB_TOKEN de la propia tarea.
"""
import json
import os
import subprocess
import sys
import time
import urllib.request

from actualizar import WEB, leer_listado

DURACION = float(os.environ.get("VIGIA_MINUTOS", "340")) * 60  # el máximo de una tarea son 360 min
CADA = 45            # segundos entre comprobaciones
FORZAR_CADA = 15 * 60  # actualización completa aunque no haya noticias
REPO = os.environ.get("GITHUB_REPOSITORY", "DavidGoRi/SpapeWT")


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def conocidas():
    """Ids de noticias.json en la rama main (la copia de raw.githubusercontent tarda ~5 min en refrescarse)."""
    url = f"https://api.github.com/repos/{REPO}/contents/docs/datos/noticias.json?ref=main"
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github.raw+json", "User-Agent": "spapewt-vigia",
                                               **({"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}"} if os.environ.get("GITHUB_TOKEN") else {})})
    with urllib.request.urlopen(req, timeout=60) as r:
        return {str(n["id"]) for n in json.load(r).get("noticias", [])}


def en_portada():
    ids = set()
    for url in (f"{WEB}/en/news/", f"{WEB}/en/news/?tags=Development"):
        try:
            ids |= {str(n["id"]) for n in leer_listado(url)}
        except Exception as e:  # noqa: BLE001
            log("no se ha podido leer", url, e)
    return ids


def lanzar(motivo):
    log("lanzo «Actualizar datos»:", motivo)
    r = subprocess.run(["gh", "workflow", "run", "actualizar.yml", "--repo", REPO], capture_output=True, text=True)
    if r.returncode:
        log("fallo al lanzar:", r.stderr.strip())
    return r.returncode == 0


def main():
    fin = time.time() + DURACION
    vistas = conocidas()
    pendientes = {}  # id -> hora en que se lanzó la actualización por ella
    ultima = time.time()
    log(f"vigilando {len(vistas)} noticias conocidas durante {DURACION / 60:.0f} min")
    while time.time() < fin:
        ahora = time.time()
        nuevas = en_portada() - vistas - set(pendientes)
        # Si una noticia lanzada hace 10 min sigue sin estar en los datos, se vuelve a intentar
        if pendientes and any(ahora - t > 600 for t in pendientes.values()):
            try:
                vistas = conocidas()
            except Exception as e:  # noqa: BLE001
                log("no se han podido leer los datos:", e)
            for i in [i for i, t in pendientes.items() if i in vistas or ahora - t > 600]:
                if i not in vistas:
                    nuevas.add(i)
                pendientes.pop(i)
        if nuevas:
            if lanzar("noticias nuevas " + ", ".join(sorted(nuevas))):
                pendientes.update({i: ahora for i in nuevas})
                ultima = ahora
        elif ahora - ultima > FORZAR_CADA:
            if lanzar("han pasado 15 minutos"):
                ultima = ahora
        time.sleep(max(5, CADA - (time.time() - ahora)))
    log("fin del turno")


if __name__ == "__main__":
    sys.exit(main())
