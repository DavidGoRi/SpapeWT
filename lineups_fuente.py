#!/usr/bin/env python3
"""Lineups recomendadas. Se escriben con nombres y este script las traduce a IDs del juego.

Uso: python lineups_fuente.py   ->  genera docs/datos/lineups.json y avisa de lo que no encuentra.
Las BR no se guardan aquí: la web las calcula con los datos del juego al día.
"""
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.abspath(__file__))

MODOS = {
    "tierra_rb": {"nombre": "Tierra · Realista", "corto": "RB", "c": ["tierra", "aviacion", "helicopteros"], "i": 1},
    "tierra_ab": {"nombre": "Tierra · Arcade", "corto": "AB", "c": ["tierra", "aviacion", "helicopteros"], "i": 0},
    "tierra_sb": {"nombre": "Tierra · Simulador", "corto": "SB", "c": ["tierra", "aviacion", "helicopteros"], "i": 2},
    "aire_rb": {"nombre": "Aire · Realista", "corto": "RB", "c": ["aviacion"], "i": 1},
    "aire_ab": {"nombre": "Aire · Arcade", "corto": "AB", "c": ["aviacion"], "i": 0},
    "aire_sb": {"nombre": "Aire · Simulador", "corto": "SB", "c": ["aviacion"], "i": 2},
    "naval_flota": {"nombre": "Naval · Flota", "corto": "RB", "c": ["flota", "costera"], "i": 1},
    "naval_costera": {"nombre": "Naval · Costera", "corto": "RB", "c": ["costera"], "i": 1},
    "helis": {"nombre": "Helicópteros", "corto": "AB", "c": ["helicopteros"], "i": 0},
}

# rol: principal | apoyo | antiaereo | explorador | cazacarros | aire | heli | caza | ataque | bombardero
LINEUPS = [
    # ---------------------------------------------------------------- Tierra RB
    dict(modo="tierra_rb", nacion="usa", titulo="Shermans clásicos", estilo="Equilibrada",
         desc="La BR más cómoda para aprender: blindados fiables, estabilizador vertical y un cazacarros con mucho daño.",
         v=[("M4A2", "principal"), ("M4A1", "principal"), ("M4", "principal"), ("M24", "explorador"),
            ("M10 GMC", "cazacarros"), ("M19A1", "antiaereo")],
         tips=["El estabilizador permite disparar en movimiento corto: aprovéchalo al girar esquinas.",
               "Sal con el M24 primero para marcar enemigos y capturar.",
               "Guarda el M19A1 para cuando aparezcan los primeros aviones de ataque."]),
    dict(modo="tierra_rb", nacion="germany", titulo="Felinos alemanes", estilo="Larga distancia",
         desc="Tiger y Panther con cañones muy precisos. Juega en mapas abiertos y castiga desde lejos.",
         v=[("Tiger E", "principal"), ("Panther A", "principal"), ("Panther G", "principal"), ("Tiger H1", "principal"),
            ("Panzer IV/70(V)", "cazacarros"), ("Zerstörer 45", "antiaereo")],
         tips=["Enseña solo la parte frontal en ángulo: el Tiger aguanta mucho con un ángulo de ~30°.",
               "El Panther tiene el blindaje lateral débil: no te dejes flanquear.",
               "El Zerstörer 45 también sirve contra blindados ligeros."]),
    dict(modo="tierra_rb", nacion="germany", titulo="Tigres reales", estilo="Blindaje",
         desc="Mucho blindaje frontal y el 88 largo. Ideal para empujar puntos y aguantar.",
         v=[("Tiger II", "principal"), ("Tiger II (Nr.1-50)", "principal"), ("Jagdtiger", "cazacarros"),
            ("Ferdinand", "cazacarros"), ("Jagdpanther G1", "cazacarros"), ("leKPz M41", "explorador"),
            ("Kugelblitz", "antiaereo")],
         tips=["Las piezas de 88 L/71 penetran casi todo frontalmente a esta BR.",
               "Cuidado con las bombas: el Kugelblitz debe salir pronto si ves aviones.",
               "El Jagdtiger no tiene torreta: juega de francotirador."]),
    dict(modo="tierra_rb", nacion="ussr", titulo="T-54 y la escuela soviética", estilo="Agresiva",
         desc="Blindaje inclinado, perfil bajo y buen daño. Una de las BR más fuertes de la URSS.",
         v=[("T-54 (1951)", "principal"), ("T-54 (1949)", "principal"), ("T-54 (1947)", "principal"),
            ("IS-4M", "principal"), ("Object 268", "cazacarros"), ("BMP-1", "explorador"), ("ZSU-37-2", "antiaereo")],
         tips=["La torreta del T-54 desvía muchos disparos: dispara y retírate.",
               "Poca depresión del cañón: evita las crestas y las colinas.",
               "El BMP-1 lleva ATGM: úsalo como cazacarros y explorador."]),
    dict(modo="tierra_rb", nacion="britain", titulo="Chieftain y misiles", estilo="Larga distancia",
         desc="Cañones de 120 mm con munición potente, un Swingfire para emboscar y el Marksman de antiaéreo.",
         v=[("Chieftain Mk 5", "principal"), ("Chieftain Mk 3", "principal"), ("Olifant Mk.1A", "principal"),
            ("Centurion Mk 10", "principal"), ("Falcon", "explorador"), ("Swingfire", "cazacarros"),
            ("Chieftain Marksman", "antiaereo")],
         tips=["El Chieftain es lento: elige una posición y quédate en ella.",
               "El Swingfire alcanza blancos muy lejanos detrás de cobertura.",
               "El Marksman tiene radar y 35 mm: también destroza blindados ligeros."]),
    dict(modo="tierra_rb", nacion="israel", titulo="Merkava y Magach", estilo="Equilibrada",
         desc="Mucha munición, blindaje de torreta potente y un SPAA con radar.",
         v=[("Merkava Mk.2B", "principal"), ("Merkava Mk.1B", "principal"), ("Magach 7C", "principal"),
            ("Magach 6C", "principal"), ("Machbet", "antiaereo"), ("Gal Batash", "principal")],
         tips=["El motor del Merkava va delante: protege a la tripulación.",
               "Aprovecha la marcha atrás rápida para salir de las esquinas.",
               "El Machbet lleva misiles Stinger además del cañón."]),
    dict(modo="tierra_rb", nacion="france", titulo="Movilidad francesa", estilo="Flanqueo",
         desc="Vehículos muy rápidos con buenos cañones. Gana posiciones antes que el enemigo.",
         v=[("AMX-40", "principal"), ("AMX-32", "principal"), ("Vextra 105", "explorador"), ("VBCI", "apoyo"),
            ("SANTAL", "antiaereo"), ("Roland 1", "antiaereo")],
         tips=["Tu armadura es papel: dispara primero y cambia de posición.",
               "El Vextra 105 es rapidísimo para capturar puntos al principio.",
               "Lleva los dos antiaéreos: el Roland de lejos y el SANTAL de cerca."]),
    dict(modo="tierra_rb", nacion="china", titulo="ZTZ99 y MBT-2000", estilo="Equilibrada",
         desc="Carros modernos con buen blindaje y una de las mejores municiones APFSDS de su BR.",
         v=[("MBT-2000", "principal"), ("ZTZ99-III", "principal"), ("ZTZ99-II", "principal"), ("Tor-M1", "antiaereo")],
         tips=["La ZTZ99-III tiene un frontal muy resistente: enséñalo de frente.",
               "Cuidado con la zona baja del casco, es el punto débil.",
               "El Tor-M1 cubre a todo el equipo contra helicópteros."]),
    dict(modo="tierra_rb", nacion="germany", titulo="Leopard de última generación", estilo="Top tier",
         desc="La familia Leopard 2 al completo y un antiaéreo con misiles IRIS-T.",
         v=[("Leopard 2A7V", "principal"), ("Leopard 2A8", "principal"), ("Leopard 2A6", "principal"),
            ("Leopard 2 PSO", "principal"), ("IRIS-T SLM (TADS)", "antiaereo")],
         tips=["La munición DM53/DM73 penetra casi cualquier frontal.",
               "La parte baja del casco y el anillo de la torreta son tus puntos débiles.",
               "Saca el IRIS-T en cuanto veas helicópteros o aviones de ataque."]),
    dict(modo="tierra_rb", nacion="usa", titulo="Abrams top tier", estilo="Top tier",
         desc="Movilidad, marcha atrás rápida y un antiaéreo NASAMS con alcance enorme.",
         v=[("M1A2 SEPv3", "principal"), ("M1A2 SEPv2", "principal"), ("M1A2 (Trophy-HV)", "principal"),
            ("M1A2 SEP", "principal"), ("NASAMS 3 (TADS)", "antiaereo"), ("AH-64E", "heli")],
         tips=["La marcha atrás a ~40 km/h te deja asomarte y retirarte muy rápido.",
               "Los depósitos de munición están en la parte trasera de la torreta.",
               "El AH-64E castiga desde lejos con sus Hellfire."]),
    dict(modo="tierra_rb", nacion="ussr", titulo="T-80BVM y T-90M", estilo="Top tier",
         desc="Carros muy compactos con ERA y la mejor protección frontal de la URSS.",
         v=[("T-80BVM", "principal"), ("T-90M (Arena-M)", "principal"), ("T-90M", "principal"),
            ("Pantsir SM-SV", "antiaereo"), ("Mi-28NM", "heli")],
         tips=["La marcha atrás es lenta: piensa en tu ruta de salida antes de asomarte.",
               "La ERA aguanta muchas cargas huecas, no los dardos.",
               "El Pantsir es de lo mejor del juego contra cualquier objetivo aéreo."]),
    dict(modo="tierra_rb", nacion="sweden", titulo="Strv 122 y compañía", estilo="Top tier",
         desc="Probablemente el mejor blindaje de torreta del juego y un antiaéreo NASAMS.",
         v=[("Strv 122B PLSS", "principal"), ("Strv 122B+", "principal"), ("Strv 122A", "principal"),
            ("Leopard 2A8NO", "principal"), ("NASAMS 3 (TADS)", "antiaereo")],
         tips=["La torreta reforzada aguanta muchos impactos: enséñala con el casco escondido.",
               "La PLSS mejora mucho el blindaje del casco.",
               "Suecia va muy bien en partidas largas de muchas salidas."]),
    dict(modo="tierra_rb", nacion="britain", titulo="Challenger 2 en su mejor versión", estilo="Top tier",
         desc="El Black Night y el 2E son de los carros más resistentes del árbol británico.",
         v=[("Black Night", "principal"), ("Challenger 2E", "principal"), ("M1A2", "principal"),
            ("Sky Sabre (TADS)", "antiaereo"), ("AH Mk.2 Apache", "heli")],
         tips=["El Black Night tiene una óptica excelente: dispara primero.",
               "El M1A2 aporta la movilidad que le falta a los Challenger.",
               "El Sky Sabre derriba objetivos a mucha distancia."]),
    # ---------------------------------------------------------------- Tierra AB
    dict(modo="tierra_ab", nacion="germany", titulo="Felinos en arcade", estilo="Agresiva",
         desc="En arcade la precisión del 88 y del 75 L/70 se nota todavía más.",
         v=[("Tiger E", "principal"), ("Panther G", "principal"), ("Panther A", "principal"),
            ("Tiger H1", "principal"), ("Panzer IV/70(V)", "cazacarros")],
         tips=["En arcade ves la marca de puntería: dispara a los puntos débiles con calma.",
               "Usa los puntos de reaparición para jugar varios carros por partida."]),
    dict(modo="tierra_ab", nacion="ussr", titulo="T-54 arcade", estilo="Agresiva",
         desc="Carros rápidos y difíciles de penetrar para ir directo a los puntos.",
         v=[("T-54 (1951)", "principal"), ("T-54 (1949)", "principal"), ("IS-4M", "principal"),
            ("T-54 (1947)", "principal"), ("ZSU-37-2", "antiaereo")],
         tips=["Gira la torreta en ángulo cuando te disparen de frente.",
               "En arcade los aviones aparecen mucho: lleva siempre un antiaéreo."]),
    # ---------------------------------------------------------------- Tierra SB
    dict(modo="tierra_sb", nacion="germany", titulo="Simulador con Leopard", estilo="Top tier",
         desc="En simulador la óptica y la información cuentan más que nunca.",
         v=[("Leopard 2A7V", "principal"), ("Leopard 2A6", "principal"), ("Leopard 2 PSO", "principal"),
            ("IRIS-T SLM (TADS)", "antiaereo")],
         tips=["No hay marcadores de enemigos: aprende las siluetas de los carros rivales.",
               "Usa la cámara térmica para detectar motores calientes."]),
    # ---------------------------------------------------------------- Aire RB
    dict(modo="aire_rb", nacion="usa", titulo="Cazas de quinta línea", estilo="Top tier",
         desc="La familia F-15 y F/A-18 con AIM-120 y gran radar.",
         v=[("F-15C Golden Eagle", "caza"), ("F-15EX", "caza"), ("F/A-18E", "caza"),
            ("F-16CM PoBIT", "caza"), ("F-15E", "ataque")],
         tips=["Dispara el AIM-120 y gira (crank) para mantener la guía sin acercarte.",
               "El F-15E es perfecto para atacar bases con bombas guiadas.",
               "Mantén la velocidad: a baja velocidad los cazas rusos giran mejor."]),
    dict(modo="aire_rb", nacion="ussr", titulo="Flankers rusos", estilo="Top tier",
         desc="Su-30 con R-77-1 y una maniobrabilidad excelente.",
         v=[("Su-30SM2", "caza"), ("Su-30SM", "caza"), ("MiG-35", "caza"), ("Su-34", "ataque")],
         tips=["Los Su-30 tienen empuje vectorial: muy peligrosos en combate cerrado.",
               "El Su-34 lleva mucha carga para ataque a tierra."]),
    dict(modo="aire_rb", nacion="germany", titulo="Ases de la Luftwaffe", estilo="Energía",
         desc="Bf 109 y Fw 190 tardíos: suben muy rápido y pegan fuerte.",
         v=[("Bf 109 K-4", "caza"), ("Bf 109 G-10", "caza"), ("Fw 190 D-12", "caza"), ("Fw 190 D-9", "caza"),
            ("Ta 152 H-1", "caza")],
         tips=["Sube primero y ataca desde arriba (boom & zoom).",
               "El cañón de 30 mm del K-4 derriba casi todo de un impacto."]),
    dict(modo="aire_rb", nacion="britain", titulo="Spitfire y Tempest", estilo="Giro",
         desc="Aviones que giran muy bien y suben rápido. Perfectos para el combate cerrado.",
         v=[("Spitfire LF Mk IX", "caza"), ("Tempest Mk II", "caza"), ("Hornet Mk.III", "caza"),
            ("Spitfire F Mk 22", "caza")],
         tips=["Fuerza al enemigo a girar contigo: pocos aviones aguantan un Spitfire.",
               "El Tempest es muy rápido a baja altura."]),
    dict(modo="aire_rb", nacion="japan", titulo="Cazas navales japoneses", estilo="Giro",
         desc="Zeros y Raiden con una maniobrabilidad legendaria.",
         v=[("A6M5", "caza"), ("A6M3 mod. 22", "caza"), ("J2M2", "caza"), ("Ki-84 Ko", "caza"), ("Ki-61-II Otsu Kai", "caza")],
         tips=["El A6M es frágil: evita los ataques de frente.",
               "A baja velocidad casi nadie gira como un Zero."]),
    dict(modo="aire_rb", nacion="usa", titulo="Era Phantom", estilo="Energía",
         desc="Supersónicos con misiles de primera generación.",
         v=[("F-4C Phantom II", "caza"), ("F-104C", "caza"), ("F-105D", "ataque"), ("A-7D", "ataque")],
         tips=["Los primeros AIM-9 solo funcionan bien por detrás del enemigo.",
               "El F-104C es muy rápido pero gira fatal: no te metas en combates cerrados."]),
    # ---------------------------------------------------------------- Aire AB / SB
    dict(modo="aire_ab", nacion="germany", titulo="Arcade con Bf 109", estilo="Energía",
         desc="Los 109 tardíos son de lo mejor en arcade por su subida y su cañón.",
         v=[("Bf 109 K-4", "caza"), ("Bf 109 G-10", "caza"), ("Fw 190 D-9", "caza"), ("Ta 152 H-1", "caza")],
         tips=["En arcade puedes reaparecer: arriesga más en los ataques."]),
    dict(modo="aire_sb", nacion="britain", titulo="Simulador con Spitfire", estilo="Giro",
         desc="Aviones dóciles y fáciles de controlar con vista de cabina.",
         v=[("Spitfire LF Mk IX", "caza"), ("Spitfire F Mk 22", "caza"), ("Tempest Mk II", "caza")],
         tips=["Configura bien el trim: en simulador cansa mucho mantener el avión recto."]),
    # ---------------------------------------------------------------- Naval
    dict(modo="naval_flota", nacion="usa", titulo="Cruceros americanos", estilo="Potencia de fuego",
         desc="Muchos cañones de 152 y 203 mm con una cadencia altísima.",
         v=[("USS Cleveland", "principal"), ("USS New Orleans", "principal"), ("USS Brooklyn", "principal"),
            ("USS Pittsburgh", "principal"), ("USS Atlanta", "apoyo")],
         tips=["Apunta a la línea de flotación para hundir más rápido.",
               "El Atlanta es un gran antiaéreo naval."]),
    dict(modo="naval_flota", nacion="ussr", titulo="Cruceros soviéticos", estilo="Potencia de fuego",
         desc="Cruceros rápidos con buena munición y mucha antiaérea.",
         v=[("Sverdlov", "principal"), ("Chapayev", "principal"), ("Mikhail Kutuzov", "principal"),
            ("Kirov", "principal")],
         tips=["Los soviéticos son rápidos: elige tú la distancia del combate."]),
    dict(modo="naval_flota", nacion="britain", titulo="Cruceros británicos", estilo="Equilibrada",
         desc="Cruceros pesados y ligeros con buena tripulación y blindaje razonable.",
         v=[("HMS Fiji", "principal"), ("HMS Southampton", "principal"), ("HMS Kent", "principal"),
            ("HMS London", "principal"), ("HMS Norfolk", "principal")],
         tips=["Enseña la proa o la popa para reducir el área de impacto."]),
    dict(modo="naval_costera", nacion="germany", titulo="Lanchas y fragatas alemanas", estilo="Torpedos",
         desc="Mezcla de lanchas torpederas y fragatas para dominar los puntos de captura.",
         v=[("Köln", "principal"), ("Pfeil", "principal"), ("Pr. 206", "principal"), ("M-17", "apoyo"),
            ("Jaguar", "principal")],
         tips=["Lanza los torpedos en abanico a los grupos de barcos.",
               "La Köln aguanta mucho más que una lancha: úsala para capturar."]),
    # ---------------------------------------------------------------- Helicópteros
    dict(modo="helis", nacion="usa", titulo="Apache y Cobra", estilo="Misiles",
         desc="Helicópteros con Hellfire y radar para cazar blindados desde lejos.",
         v=[("AH-64E", "heli"), ("AH-1Z", "heli"), ("AH-64D", "heli")],
         tips=["Quédate detrás de colinas y asómate solo para disparar.",
               "Lleva Stinger contra otros helicópteros."]),
    dict(modo="helis", nacion="ussr", titulo="Cazadores rusos", estilo="Misiles",
         desc="Mi-28 y Ka-52 con misiles de largo alcance y gran blindaje.",
         v=[("Mi-28NM", "heli"), ("Ka-52", "heli"), ("Mi-28N", "heli")],
         tips=["El Ka-52 no tiene rotor de cola: es muy difícil de derribar con un solo impacto."]),
    dict(modo="helis", nacion="france", titulo="Tigres franceses", estilo="Misiles",
         desc="Los Tiger HAD tienen misiles aire-aire y aire-tierra muy buenos.",
         v=[("Tiger HAD Block 2", "heli"), ("EC-665 Tiger HAD", "heli"), ("EC-665 Tiger HAC", "heli")],
         tips=["Los Mistral son excelentes contra otros helicópteros."]),
]


def norm(s):
    return re.sub(r"[^a-z0-9а-яё]", "", (s or "").lower())


def main():
    with open(os.path.join(RAIZ, "docs", "datos", "vehiculos.json"), encoding="utf-8") as f:
        vehiculos = json.load(f)["vehiculos"]
    from vehiculos_util import completar
    completar(vehiculos)
    salida, fallos = [], 0
    for i, lu in enumerate(LINEUPS):
        modo = MODOS[lu["modo"]]
        items = []
        for nombre, rol in lu["v"]:
            cands = [v for v in vehiculos if v["p"] == lu["nacion"] and v["c"] in modo["c"]
                     and norm(v["n"]) == norm(nombre)]
            if not cands:
                cands = [v for v in vehiculos if v["p"] == lu["nacion"] and norm(v["f"]) == norm(nombre)]
            if not cands:
                print(f"  NO ENCONTRADO: {lu['titulo']} -> {nombre}")
                fallos += 1
                continue
            # Prefiere el del árbol y no la copia de escuadrón
            cands.sort(key=lambda v: (v["id"].endswith("_sm"), v["oc"], {"arbol": 0, "premium": 1, "evento": 2, "escuadron": 3}[v["o"]]))
            items.append({"id": cands[0]["id"], "rol": rol})
        brs = [next(v for v in vehiculos if v["id"] == it["id"])["br"][modo["i"]] for it in items]
        brs = [b for b in brs if b]
        rango = f"{min(brs)}–{max(brs)}" if brs else "?"
        print(f"{lu['modo']:14} {lu['nacion']:8} {rango:10} {lu['titulo']}")
        salida.append({
            "id": f"{lu['modo']}-{lu['nacion']}-{i}",
            "modo": lu["modo"], "nacion": lu["nacion"], "titulo": lu["titulo"], "estilo": lu["estilo"],
            "descripcion": lu["desc"], "consejos": lu["tips"], "vehiculos": items,
        })
    # Versión en inglés (traducción automática con caché en traducciones.json)
    try:
        import traductor
        textos = []
        for l in salida:
            textos += [l["titulo"], l["estilo"], l["descripcion"]] + l["consejos"]
        trad = dict(zip(textos, traductor.traducir_textos(textos, sl="es", tl="en")))
        for l in salida:
            l["en"] = {"titulo": trad[l["titulo"]], "estilo": trad[l["estilo"]], "descripcion": trad[l["descripcion"]],
                       "consejos": [trad[c] for c in l["consejos"]]}
        traductor.guardar_cache()
    except Exception as e:  # noqa: BLE001
        print(f"  sin traducción al inglés: {e}")
    with open(os.path.join(RAIZ, "docs", "datos", "lineups.json"), "w", encoding="utf-8") as f:
        json.dump({"modos": MODOS, "lineups": salida}, f, ensure_ascii=False, indent=1)
    print(f"{len(salida)} lineups, {fallos} vehículos sin encontrar")
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
