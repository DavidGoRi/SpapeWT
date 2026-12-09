"""Calendario de War Thunder para suscribirse (Google Calendar, el calendario del móvil, Outlook...).

Escribe docs/calendario.ics (español) y docs/calendario-en.ics (inglés) con los eventos y las ofertas
de la tienda que anuncia warthunder.com (docs/datos/eventos.json y ofertas.json). Quien se suscribe a la
dirección recibe solo los eventos nuevos y los cambios: el calendario se vuelve a leer cada pocas horas.

* Si el evento tiene horas exactas (eventos.json), se usan; si no, va como evento de día completo.
* Se guardan los de los últimos 60 días y los que aún no han terminado.
* El archivo solo se reescribe si cambia algo (para no hacer commits de más).

  python calendario.py
"""
import datetime as dt
import json
import os

RAIZ = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(RAIZ, "docs")
DATOS = os.path.join(DOCS, "datos")
WEB = "https://davidgori.github.io/SpapeWT/"
DIAS_ATRAS = 60
TEXTOS = {
    "es": {"nombre": "War Thunder · SpapeWT", "desc": "Eventos y ofertas de War Thunder. Se actualiza solo desde SpapeWT.",
           "evento": "Evento", "tienda": "Oferta de la tienda", "mas": "Más en SpapeWT", "aviso": "Mañana termina: {e}"},
    "en": {"nombre": "War Thunder · SpapeWT", "desc": "War Thunder events and sales. Updated automatically by SpapeWT.",
           "evento": "Event", "tienda": "Shop sale", "mas": "More on SpapeWT", "aviso": "Ends tomorrow: {e}"},
}


def leer(nombre):
    try:
        with open(os.path.join(DATOS, nombre), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def fecha_utc(iso):
    return dt.datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(dt.timezone.utc)


def texto(s):
    return str(s or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\r", "").replace("\n", "\\n")


def plegar(linea):
    """Las líneas de un .ics no deben pasar de 75 octetos: se parten con «CRLF + espacio»."""
    b = linea.encode("utf-8")
    if len(b) <= 75:
        return linea
    trozos, actual = [], b""
    for ch in linea:
        c = ch.encode("utf-8")
        if len(actual) + len(c) > (75 if not trozos else 74):
            trozos.append(actual.decode("utf-8"))
            actual = b""
        actual += c
    trozos.append(actual.decode("utf-8"))
    return "\r\n ".join(trozos)


def recoger():
    """Une eventos.json (con horas) y ofertas.json (con días) por el id de la noticia."""
    ev = {}
    ofertas = leer("ofertas.json").get("o", {})
    for nid, o in ofertas.items():
        if not o.get("i") or not o.get("f"):
            continue
        ev[str(nid)] = {"id": str(nid), "t": o.get("t"), "te": o.get("te"), "url": o.get("u"), "tipo": o.get("e"),
                        "dia_ini": o["i"], "dia_fin": o["f"]}
    for e in leer("eventos.json").get("eventos", []):
        if not e.get("fin"):
            continue
        x = ev.setdefault(str(e["id"]), {"id": str(e["id"])})
        x.update({"t": e.get("titulo") or x.get("t"), "te": e.get("titulo_es") or x.get("te"), "url": e.get("url") or x.get("url"),
                  "tipo": e.get("etiqueta") or x.get("tipo"), "fin": e["fin"], "ini": e.get("inicio"), "dia_ini": x.get("dia_ini") or e.get("fecha")})
    return list(ev.values())


def calendario(eventos, lengua, sello):
    T = TEXTOS[lengua]
    ahora = dt.datetime.now(dt.timezone.utc)
    lineas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SpapeWT//War Thunder//" + lengua.upper(), "CALSCALE:GREGORIAN",
              "METHOD:PUBLISH", f"X-WR-CALNAME:{texto(T['nombre'])}", f"X-WR-CALDESC:{texto(T['desc'])}",
              "X-PUBLISHED-TTL:PT6H", "REFRESH-INTERVAL;VALUE=DURATION:PT6H"]
    for e in sorted(eventos, key=lambda x: (x.get("dia_ini") or "", x["id"])):
        titulo = (e.get("te") if lengua == "es" else None) or e.get("t") or ""
        if not titulo:
            continue
        tipo = T["tienda"] if e.get("tipo") == "Shop" else T["evento"]
        if e.get("fin"):
            fin = fecha_utc(e["fin"])
            ini = fecha_utc(e["ini"]) if e.get("ini") else (fecha_utc(e["dia_ini"] + "T11:00:00Z") if e.get("dia_ini") else fin - dt.timedelta(hours=1))
            if ini >= fin:
                ini = fin - dt.timedelta(hours=1)
            cuando = [f"DTSTART:{ini:%Y%m%dT%H%M%SZ}", f"DTEND:{fin:%Y%m%dT%H%M%SZ}"]
        else:
            d0 = dt.date.fromisoformat(e["dia_ini"])
            d1 = dt.date.fromisoformat(e["dia_fin"]) + dt.timedelta(days=1)
            fin = dt.datetime.combine(d1, dt.time(), dt.timezone.utc)
            cuando = [f"DTSTART;VALUE=DATE:{d0:%Y%m%d}", f"DTEND;VALUE=DATE:{d1:%Y%m%d}"]
        if fin < ahora - dt.timedelta(days=DIAS_ATRAS):
            continue
        url = e.get("url") or WEB
        lineas += ["BEGIN:VEVENT", f"UID:spapewt-{e['id']}@davidgori.github.io", f"DTSTAMP:{sello}", *cuando,
                   f"SUMMARY:{texto(f'War Thunder · {titulo}')}", f"CATEGORIES:{texto(tipo)}", f"URL:{url}",
                   f"DESCRIPTION:{texto(f'{tipo}: {titulo}' + chr(10) + url + chr(10) + T['mas'] + ': ' + WEB + '#proximos/eventos')}",
                   "BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{texto(T['aviso'].format(e=titulo))}", "TRIGGER;RELATED=END:-PT24H", "END:VALARM",
                   "END:VEVENT"]
    lineas.append("END:VCALENDAR")
    return "\r\n".join(plegar(x) for x in lineas) + "\r\n"


def main():
    eventos = recoger()
    # Sello fijo (la fecha de los datos), así el archivo no cambia si no cambian los eventos
    sellos = [leer("eventos.json").get("actualizado"), leer("ofertas.json").get("actualizado")]
    sello = max([s for s in sellos if s] or ["2026-01-01T00:00:00Z"])
    sello = fecha_utc(sello).strftime("%Y%m%dT%H%M%SZ")
    for lengua, nombre in (("es", "calendario.ics"), ("en", "calendario-en.ics")):
        txt = calendario(eventos, lengua, sello)
        ruta = os.path.join(DOCS, nombre)
        try:
            with open(ruta, encoding="utf-8", newline="") as f:
                if f.read() == txt:
                    continue
        except OSError:
            pass
        with open(ruta, "w", encoding="utf-8", newline="") as f:
            f.write(txt)
    print(f"calendario: {txt.count('BEGIN:VEVENT')} eventos")


if __name__ == "__main__":
    main()
