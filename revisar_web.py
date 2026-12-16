"""
Revisión automática de la web en un navegador de verdad (Chromium con Playwright).

Abre docs/ con un servidor local en tamaño móvil y de escritorio y comprueba:
  - que no haya errores de JavaScript en ninguna vista ni en las pestañas de Herramientas;
  - que nada se salga de la pantalla, se corte o se solape (auditoria.js);
  - la accesibilidad (axe-core, normas WCAG 2.1 A y AA) en tema oscuro y claro: contraste, nombres de
    botones y enlaces, pestañas, teclado...;
  - que las estadísticas funcionen con partidas de prueba (datos inventados que solo
    existen dentro del navegador de la prueba, nunca se publican).

Uso:  pip install playwright axe-playwright-python && python -m playwright install chromium
      python revisar_web.py            (sale con código 1 si encuentra problemas)
"""
import functools
import http.server
import json
import os
import random
import sys
import threading

from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.abspath(__file__))
# REVISAR_DIR permite revisar la web ya compilada (_site, construir_web.py) en vez de docs/
DOCS = os.environ.get("REVISAR_DIR") or os.path.join(RAIZ, "docs")
PUERTO = 8765
TAMANOS = {"móvil": {"width": 375, "height": 812, "mobile": True}, "escritorio": {"width": 1366, "height": 850, "mobile": False}}
PESTANAS = ["herramientas/" + x for x in ("plan", "evento", "nac", "avi", "farm", "esc", "pr", "datos")] + ["tienda/" + x for x in ("ofertas", "baratos", "esperar", "mercado", "ge", "camos")] + ["mio/" + x for x in ("garaje", "stats", "repe", "directo", "med", "quiz")] + ["guia", "proximos", "armamento", "simulador", "mapas"]
# Avisos de la consola que no son fallos de la web (imágenes externas que no cargan, etc.)
IGNORAR = ("Failed to load resource", "net::ERR_", "favicon", "the server responded with a status")


class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def servidor():
    h = functools.partial(Silencioso, directory=DOCS)
    s = http.server.ThreadingHTTPServer(("127.0.0.1", PUERTO), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def partidas_prueba():
    """30 partidas inventadas con vehículos reales del árbol para que la pestaña de estadísticas tenga datos."""
    with open(os.path.join(DOCS, "datos", "vehiculos.json"), encoding="utf-8") as f:
        vehs = [v for v in json.load(f)["vehiculos"] if v.get("o") == "arbol" and v["c"] in ("tierra", "aviacion") and v["p"] in ("germany", "usa")]
    rnd = random.Random(7)
    elegidos = rnd.sample(vehs, 12)
    rivales = [[str(900000 + i), f"Prueba{i}", rnd.choice(["", "=TEST=", "-QA-"]), rnd.randint(0, 1), 0] for i in range(40)]
    ps = []
    for i in range(30):
        mr = rnd.randint(5, 20)
        ps.append({"k": f"1-{1700000000 + i * 5000}", "t": 1700000000 + i * 5000, "m": rnd.choice(["avg_berlin_dom", "avg_normandy_ndom", "norway_islands_ndom"]),
                   "a": "1", "an": "Prueba", "v": [v["id"] for v in rnd.sample(elegidos, rnd.randint(1, 3))], "ki": rnd.randint(0, 6), "d": rnd.randint(0, 3),
                   "s": rnd.randint(100, 2500), "as": rnd.randint(0, 3), "dn": 0, "cp": 0, "dur": rnd.randint(300, 1500),
                   "mr": mr, "mx": mr + rnd.randint(0, 3), "mn": mr - rnd.randint(0, 3), "j": rnd.sample(rivales, 15)})
    return ps


def revisar(pw, nombre, tam, auditoria, partidas):
    problemas = []
    nav = pw.chromium.launch()
    ctx = nav.new_context(viewport={"width": tam["width"], "height": tam["height"]}, is_mobile=tam["mobile"], has_touch=tam["mobile"],
                          service_workers="block", locale="es-ES")
    ctx.add_init_script(f"if (!localStorage.getItem('wtr-partidas')) localStorage.setItem('wtr-partidas', {json.dumps(json.dumps(partidas))});")
    pag = ctx.new_page()
    errores = []
    pag.on("pageerror", lambda e: errores.append(f"error JS: {e}"))
    pag.on("console", lambda m: m.type == "error" and not any(x in m.text for x in IGNORAR) and errores.append(f"consola: {m.text[:200]}"))
    pag.goto(f"http://127.0.0.1:{PUERTO}/", wait_until="load")
    pag.wait_for_timeout(2500)
    for seg in PESTANAS:
        pag.evaluate(f"location.hash = '#{seg}'")
        pag.wait_for_timeout(1800 if seg == "mio/stats" else 900)
        if seg == "mio/stats":
            n = pag.evaluate("document.querySelectorAll('.mst-tier, .mst-calor, .mst-jug, .mst-rec').length")
            if n < 4:
                problemas.append(f"[{nombre}] estadísticas: faltan secciones (solo {n} de 4)")
        ancho = pag.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        if ancho[0] > ancho[1] + 1:
            problemas.append(f"[{nombre}] {seg}: la página se sale de lado ({ancho[0]} > {ancho[1]} px)")
    # Abrir un apartado directamente con su enlace (sin pasar antes por otro) también tiene que pintar algo
    for ruta, sel in (("mio/garaje", "#mio-cont"), ("herramientas/plan", "#her-cont"), ("guia", "#guia-cont"), ("mapas", "#mapas-cont")):
        pag.goto(f"http://127.0.0.1:{PUERTO}/#{ruta}", wait_until="load")
        pag.wait_for_timeout(3000)
        if not pag.evaluate(f"(document.querySelector('{sel}')?.textContent || '').trim().length"):
            problemas.append(f"[{nombre}] #{ruta} abierto directamente sale vacío")
    pag.goto(f"http://127.0.0.1:{PUERTO}/", wait_until="load")
    pag.wait_for_timeout(2500)
    res = pag.evaluate(auditoria)
    for vista, r in res.items():
        if not isinstance(r, dict):
            continue
        for tipo in ("fuera", "cortado", "solapes"):
            for x in r.get(tipo, []):
                problemas.append(f"[{nombre}] {vista}: {tipo}: {x}")
    if res.get("scrollW", 0) > res.get("ancho", 0) + 1:
        problemas.append(f"[{nombre}] la página se sale de lado ({res['scrollW']} > {res['ancho']} px)")
    problemas += [f"[{nombre}] {e}" for e in dict.fromkeys(errores)]
    nav.close()
    return problemas


# Vistas que se pasan por axe-core (en escritorio, con los dos temas)
VISTAS_AXE = ["noticias", "proximos", "vehiculos", "armamento", "tienda", "lineups", "simulador", "mapas", "mio", "herramientas", "guia", "herramientas/evento", "herramientas/nac", "tienda/camos", "proximos/ocultos", "mio/repe", "mio/directo", "herramientas/avi", "vehiculo/uk_fv107_scimitar_mk2"]
NORMAS_AXE = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]


def revisar_accesibilidad(pw):
    try:
        from axe_playwright_python.sync_playwright import Axe
    except ImportError:
        print("  (sin axe-playwright-python: no se revisa la accesibilidad)")
        return []
    axe = Axe()
    problemas = []
    nav = pw.chromium.launch()
    for tema, guardado in (("dark", "oscuro"), ("light", "claro")):
        pg = nav.new_page(viewport={"width": 1366, "height": 900}, locale="es-ES", color_scheme=tema, reduced_motion="reduce")
        pg.add_init_script(f"localStorage.setItem('wtr-tema', '{guardado}')")
        pg.goto(f"http://127.0.0.1:{PUERTO}/#noticias")
        pg.wait_for_timeout(2500)
        for vista in VISTAS_AXE:
            pg.evaluate(f"location.hash = '#{vista}'")
            pg.wait_for_timeout(2500)
            r = axe.run(pg, options={"runOnly": {"type": "tag", "values": NORMAS_AXE}})
            for x in r.response["violations"]:
                donde = ", ".join((n["target"][0] if n["target"] else "?") for n in x["nodes"][:3])
                problemas.append(f"[accesibilidad · {guardado}] {vista}: {x['id']} ({x['impact']}) {x['help']} — {len(x['nodes'])} elementos: {donde}")
            if vista.startswith("vehiculo/"):
                pg.keyboard.press("Escape")
                pg.wait_for_timeout(300)
        pg.close()
    nav.close()
    return problemas


# Pulsa los botones de cada apartado (como haría alguien probando) y avisa de errores de JavaScript y de
# recuadros que se quedan invisibles (la animación de entrada sin activar, como pasó en Simulador)
VISTAS_CLICS = ["noticias", "proximos", "proximos/previstos", "proximos/tendencias", "vehiculos", "armamento", "lineups", "simulador",
                "mapas", "guia"] + PESTANAS
EVITAR_CLICS = ("a[href^=http], a[download], input[type=file], [id*=borrar], [id*=importar], [id*=exportar], [data-accion*=borrar], "
                "[id*=descargar], [id*=ics], [id*=notif], [id*=avisar], [id*=compartir], [id*=copiar]")
MARCAR_CLICS = r"""([evitar, max]) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const els = [...document.querySelectorAll('main button, main [role=button], main [data-id], main summary, main .chip')]
    .filter(el => vis(el) && !el.matches(evitar) && !el.closest(evitar)).slice(0, max);
  els.forEach((el, i) => el.dataset.prueba = i);
  return els.length;
}"""
INVISIBLES = r"""() => [...document.querySelectorAll('main .revela:not(.visto)')].filter(el => {
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
  return r.width > 0 && r.height > 0 && cs.display !== 'none' && r.top < innerHeight - 80 && r.bottom > 80 && el.closest('section:not([hidden])');
}).length"""


def revisar_clics(pw, max_por_vista=25):
    problemas = []
    nav = pw.chromium.launch()
    pg = nav.new_page(viewport={"width": 1366, "height": 900}, locale="es-ES")
    pg.add_init_script("localStorage.setItem('wtr-idioma', '\"es\"')")
    errores = []
    pg.on("dialog", lambda d: d.dismiss())
    pg.on("pageerror", lambda e: errores.append(str(e)[:200]))
    pg.on("console", lambda m: errores.append(m.text[:200]) if m.type == "error" and not any(x in m.text for x in IGNORAR) else None)
    base = f"http://127.0.0.1:{PUERTO}/"
    pg.goto(base + "#noticias")
    pg.wait_for_timeout(2500)
    for vista in VISTAS_CLICS:
        pg.evaluate(f"location.hash = '#{vista}'")
        pg.wait_for_timeout(2500)
        n = pg.evaluate(INVISIBLES)
        if n:
            problemas.append(f"[clics] {vista}: {n} recuadros se quedan invisibles")
        total = pg.evaluate(MARCAR_CLICS, [EVITAR_CLICS, max_por_vista])
        for i in range(total):
            antes = len(errores)
            desc = pg.evaluate(f"""(() => {{ const e = document.querySelector('[data-prueba="{i}"]'); if (!e) return null;
              const d = (e.tagName + ' ' + (e.id || '') + ' ' + (e.innerText || '').trim().slice(0, 30)).replace(/\\s+/g, ' '); e.click(); return d; }})()""")
            if desc is None:
                continue
            pg.wait_for_timeout(300)
            for e in errores[antes:]:
                problemas.append(f"[clics] {vista} · al pulsar «{desc.strip()}»: {e}")
            pg.keyboard.press("Escape")
            if pg.url.split("#")[0] != base:
                pg.goto(base + "#" + vista)
                pg.wait_for_timeout(1500)
            elif not pg.evaluate("location.hash").startswith("#" + vista.split("/")[0]):
                pg.evaluate(f"location.hash = '#{vista}'")
                pg.wait_for_timeout(1200)
                pg.evaluate(MARCAR_CLICS, [EVITAR_CLICS, max_por_vista])
    nav.close()
    return list(dict.fromkeys(problemas))


def main():
    with open(os.path.join(RAIZ, "auditoria.js"), encoding="utf-8") as f:
        auditoria = f.read().strip().rstrip(";")
    srv = servidor()
    partidas = partidas_prueba()
    problemas = []
    with sync_playwright() as pw:
        for nombre, tam in TAMANOS.items():
            print(f"Revisando en {nombre} ({tam['width']}×{tam['height']})…", flush=True)
            problemas += revisar(pw, nombre, tam, auditoria, partidas)
        print("Revisando la accesibilidad (axe-core)…", flush=True)
        problemas += revisar_accesibilidad(pw)
        print("Pulsando los botones de cada apartado…", flush=True)
        problemas += revisar_clics(pw)
    srv.shutdown()
    resumen = "## Revisión de la web\n\n" + ("Sin problemas en móvil ni en escritorio, ni de accesibilidad, ni al pulsar los botones. ✅\n" if not problemas else
                                             f"{len(problemas)} problemas:\n\n" + "\n".join(f"- {p}" for p in problemas) + "\n")
    print(resumen)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(resumen)
    for p in problemas:
        print(f"::error::{p}")
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main())
