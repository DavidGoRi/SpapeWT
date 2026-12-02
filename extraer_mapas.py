#!/usr/bin/env python3
"""Saca las imágenes reales de los mapas tácticos de tu instalación de War Thunder.

Las texturas están en <War Thunder>/content/base/res/locations_maps.dxp.bin (formato DxP2 de Gaijin):
465 imágenes DXT1/DXT5 comprimidas con Oodle. El propio juego trae la librería de Oodle
(oo2core_9_win64.dll); este script la carga para descomprimir y guarda cada mapa en
docs/datos/mapas/<nombre>.webp.

Solo hace falta ejecutarlo en tu PC (GitHub no tiene el juego) cuando haya mapas nuevos:
    python extraer_mapas.py ["D:/SteamLibrary/steamapps/common/War Thunder"]
Necesita Pillow (pip install pillow).
"""
import ctypes

import io
import json
import os
import struct
import sys

from PIL import Image

RAIZ = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(RAIZ, "docs", "datos", "mapas")
RUTAS_JUEGO = [
    r"C:\Program Files (x86)\Steam\steamapps\common\War Thunder",
    r"D:\SteamLibrary\steamapps\common\War Thunder", r"E:\SteamLibrary\steamapps\common\War Thunder",
    r"G:\SteamLibrary\steamapps\common\War Thunder", os.path.expandvars(r"%LOCALAPPDATA%\WarThunder"),
]
TAM_MAPA = 1024   # lado de la imagen del mapa
TAM_MINI = 384    # lado de la miniatura
CALIDAD = 78


def buscar_juego():
    for r in ([sys.argv[1]] if len(sys.argv) > 1 else []) + RUTAS_JUEGO:
        if os.path.exists(os.path.join(r, "content", "base", "res", "locations_maps.dxp.bin")):
            return r
    sys.exit("No encuentro War Thunder: pasa la carpeta del juego como argumento.")


def cargar_oodle(juego):
    candidatos = [os.path.join(d, f) for d, _, fs in os.walk(juego) for f in fs if f.lower().startswith("oo2core_") and "_win64.dll" in f.lower()]
    for p in sorted(candidatos, key=lambda x: (x.lower().endswith(".dll") is False, x)):
        if "arm64" in p.lower():
            continue
        try:
            dll = ctypes.WinDLL(p) if p.lower().endswith(".dll") else None
            if dll is None:  # copia con otra extensión (.obsolete): se carga con su ruta tal cual
                dll = ctypes.WinDLL(p, winmode=0)
            f = dll.OodleLZ_Decompress
            f.restype = ctypes.c_ssize_t
            f.argtypes = [ctypes.c_void_p, ctypes.c_ssize_t, ctypes.c_void_p, ctypes.c_ssize_t] + [ctypes.c_int] * 3 + \
                [ctypes.c_void_p, ctypes.c_ssize_t, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_ssize_t, ctypes.c_int]
            print("Oodle:", p)
            return f
        except OSError:
            continue
    sys.exit("No encuentro oo2core_*_win64.dll en la carpeta del juego.")


def leer_dxp(ruta):
    b = open(ruta, "rb").read()
    magia, _, n, _ = struct.unpack_from("<4sIII", b, 0)
    assert magia == b"DxP2", "no es un paquete DxP2"
    # Nombres: tras la cabecera vienen terminados en '*' y separados por bytes nulos
    ini = b.find(b"DDSx")
    nombres, pos = [], 72
    while len(nombres) < n:
        fin = b.index(b"*", pos)
        nombres.append(b[pos:fin].decode("ascii", "replace").strip("\x00"))
        pos = b.index(b"\x00", fin) + 1
        while b[pos:pos + 1] == b"\x00":
            pos += 1
    cabs = [b[ini + 32 * i: ini + 32 * i + 32] for i in range(n)]
    # Tabla de datos: por textura, (-1, posición, tamaño) tras las cabeceras
    tabla, p = [], ini + 32 * n
    while len(tabla) < n:
        p = b.index(b"\xff\xff\xff\xff", p)
        off, tam = struct.unpack_from("<II", b, p + 4)
        tabla.append((off, tam))
        p += 12
    return b, nombres, cabs, tabla


def dds(cab, datos):
    fmt = cab[4:8]
    w, h = struct.unpack_from("<HH", cab, 12)
    lineal = len(datos)
    hdr = struct.pack("<4s7I44s2I4s5I5I", b"DDS ", 124, 0x81007, h, w, lineal, 0, 1, b"\x00" * 44,
                      32, 4, fmt, 0, 0, 0, 0, 0, 0x1000, 0, 0, 0, 0)
    return hdr + datos


def main():
    juego = buscar_juego()
    oodle = cargar_oodle(juego)
    b, nombres, cabs, tabla = leer_dxp(os.path.join(juego, "content", "base", "res", "locations_maps.dxp.bin"))
    os.makedirs(SALIDA, exist_ok=True)
    hechas, indice = 0, {}
    for nom, cab, (off, tam) in zip(nombres, cabs, tabla):
        flags = struct.unpack_from("<I", cab, 8)[0]
        w, h = struct.unpack_from("<HH", cab, 12)
        mem = struct.unpack_from("<I", cab, 24)[0]
        comp = b[off:off + tam]
        if flags & 0xE0000000 == 0x60000000:  # Oodle
            sal = ctypes.create_string_buffer(mem)
            r = oodle(comp, len(comp), sal, mem, 1, 0, 0, None, 0, None, None, None, 0, 3)
            if r <= 0:
                print("  no se pudo descomprimir", nom)
                continue
            datos = sal.raw[:r]
        else:
            datos = comp
        # Solo el primer nivel de mip (el más grande)
        bloque = 8 if cab[4:8] == b"DXT1" else 16
        datos = datos[: max(1, w // 4) * max(1, h // 4) * bloque]
        try:
            img = Image.open(io.BytesIO(dds(cab, datos))).convert("RGB")
        except Exception as e:  # noqa: BLE001
            print("  error", nom, e)
            continue
        mini = nom.endswith("_thumb")
        lado = TAM_MINI if mini else TAM_MAPA
        if img.width > lado:
            img = img.resize((lado, round(img.height * lado / img.width)), Image.LANCZOS)
        img.save(os.path.join(SALIDA, f"{nom}.webp"), "WEBP", quality=CALIDAD, method=6)
        indice[nom] = [img.width, img.height]
        hechas += 1
    with open(os.path.join(SALIDA, "indice.json"), "w", encoding="utf-8") as f:
        json.dump(indice, f, separators=(",", ":"))
    print(f"{hechas} imágenes guardadas en {SALIDA}")


if __name__ == "__main__":
    main()
