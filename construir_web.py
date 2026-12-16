"""Prepara la web publicada: copia docs/ en _site/ y reduce el código (.js y .css) con esbuild.

docs/ sigue siendo el código legible que se edita; GitHub Pages publica _site/ (workflow publicar.yml).
Solo se quitan espacios, comentarios y nombres largos de variables locales: no se juntan archivos ni se
cambia la sintaxis (target esnext), así que la web funciona igual. Lo copiado de terceros (wtacrp/, con su
licencia) se deja tal cual.

Uso: python construir_web.py [destino]    (necesita node/npx; en GitHub Actions ya viene)
"""
import os
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.abspath(__file__))
ORIGEN = os.path.join(RAIZ, "docs")
ESBUILD = "esbuild@0.24.2"


def main():
    destino = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, "_site"))
    if os.path.exists(destino):
        shutil.rmtree(destino)
    shutil.copytree(ORIGEN, destino)
    open(os.path.join(destino, ".nojekyll"), "w").close()

    # Solo los archivos de primer nivel (app.js, estilos.css, i18n*.js…): datos/, v/, n/ y wtacrp/ no se tocan
    archivos = sorted(f for f in os.listdir(destino) if f.endswith((".js", ".css")) and os.path.isfile(os.path.join(destino, f)))
    antes = {f: os.path.getsize(os.path.join(destino, f)) for f in archivos}
    npx = "npx.cmd" if os.name == "nt" else "npx"
    for f in archivos:
        ruta = os.path.join(destino, f)
        opciones = ["--minify", "--target=esnext", "--legal-comments=inline", "--charset=utf8"]
        if f.endswith(".css"):
            opciones.append("--loader=css")
        # sw.js es un script normal (no un módulo): sin formato, esbuild no renombra lo de primer nivel
        with open(ruta, "rb") as ent:
            res = subprocess.run([npx, "--yes", ESBUILD, *opciones], input=ent.read(), capture_output=True, cwd=RAIZ)
        if res.returncode != 0 or not res.stdout:
            sys.exit(f"esbuild falló con {f}:\n{res.stderr.decode('utf-8', 'replace')}")
        with open(ruta, "wb") as sal:
            sal.write(res.stdout)
    # Comprobación: todos los .js siguen siendo válidos
    for f in archivos:
        if f.endswith(".js"):
            prueba = os.path.join(destino, f + ".comprobar.mjs") if f != "sw.js" else os.path.join(destino, f)
            if prueba != os.path.join(destino, f):
                shutil.copy(os.path.join(destino, f), prueba)
            res = subprocess.run(["node", "--check", prueba], capture_output=True)
            if prueba.endswith(".comprobar.mjs"):
                os.remove(prueba)
            if res.returncode != 0:
                sys.exit(f"{f} no es válido tras reducirlo:\n{res.stderr.decode('utf-8', 'replace')}")
    total_a = sum(antes.values())
    total_d = sum(os.path.getsize(os.path.join(destino, f)) for f in archivos)
    for f in archivos:
        print(f"  {f:18} {antes[f] / 1024:7.0f} KB → {os.path.getsize(os.path.join(destino, f)) / 1024:6.0f} KB")
    print(f"Código: {total_a / 1024:.0f} KB → {total_d / 1024:.0f} KB ({100 - total_d * 100 // total_a} % menos) en {destino}")


if __name__ == "__main__":
    main()
