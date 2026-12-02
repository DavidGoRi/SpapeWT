"""vehiculos.json se guarda sin los campos vacíos (null, false, listas vacías y el nombre completo
cuando es igual que el corto): pesa bastante menos y la web carga antes.
`completar()` vuelve a poner los valores por defecto para los scripts de Python que lo leen."""

POR_DEFECTO = {
    "f": None, "es": None, "op": None, "brt": None, "brn": None, "brc": None, "oro": None, "pl": None, "rp": None,
    "xp": None, "tri": None, "fs": None, "nuevo": False, "car": [], "bl": None, "blt": None, "fv": None, "nv": None,
    "oc": False, "q": None, "g": None, "cb": None,
}


def compactar(v):
    """Copia del vehículo sin los campos vacíos."""
    out = {}
    for k, x in v.items():
        if x is None or x is False or x == [] or (k == "f" and x == v.get("n")):
            continue
        out[k] = x
    return out


def completar(lista):
    """Rellena los campos quitados por compactar() (en el sitio) y devuelve la lista."""
    for v in lista:
        for k, x in POR_DEFECTO.items():
            if k not in v:
                v[k] = list(x) if isinstance(x, list) else x
        if v.get("f") is None:
            v["f"] = v.get("n")
    return lista
