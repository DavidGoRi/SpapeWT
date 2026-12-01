# WT Radar

Web personal de War Thunder con:

- **Noticias** de [warthunder.com/en/news](https://warthunder.com/en/news/) (en inglés, que salen antes), con el artículo completo dentro de la web, filtros por categoría, búsqueda, botón para traducir y aviso cuando sale una noticia nueva.
- **Vehículos**: los ~3000 vehículos del juego por apartado (tierra, aviación, helicópteros, flota costera y de altura) con filtros por nación, BR (AB/RB/SB), rango, tipo, cómo se consigue (árbol, premium, escuadrón, evento), características (APS, VTOL…), recientes, favoritos y subárboles. Ficha con BR, precios, reparación, multiplicadores, blindaje y vehículos parecidos.
- **Próximos**: los vehículos anunciados en los dev blogs que todavía no están en el juego (se detectan solos).
- **Lineups**: lineups recomendadas de todos los modos y un generador que arma una con los datos del juego para cualquier nación y BR.

Todo se actualiza solo con GitHub Actions cada 15 minutos y se publica con GitHub Pages. No hace falta tener el PC encendido.

## Cómo funciona

| Archivo | Qué hace |
|---|---|
| `actualizar.py` | Descarga noticias, artículos, próximos vehículos y vehículos (solo biblioteca estándar de Python). Escribe en `docs/datos/`. |
| `lineups_fuente.py` | Lineups recomendadas escritas con nombres; las convierte a IDs del juego y avisa si alguna deja de existir. |
| `.github/workflows/actualizar.yml` | Ejecuta `actualizar.py` cada 15 min y guarda los cambios. Solo hace commit si hay novedades. |
| `docs/` | La web (HTML, CSS y JS sin dependencias). Es lo que publica GitHub Pages. |

Fuentes: noticias de warthunder.com; vehículos del datamine público [gszabi99/War-Thunder-Datamine](https://github.com/gszabi99/War-Thunder-Datamine) (solo se regeneran cuando cambia); imágenes de wiki.warthunder.com.

## Publicarla en GitHub (una vez)

1. Crea un repositorio público y sube esta carpeta.
2. **Settings → Pages**: *Deploy from a branch*, rama `main`, carpeta `/docs`.
3. **Settings → Actions → General → Workflow permissions**: *Read and write permissions*.
4. Pestaña **Actions → Actualizar datos → Run workflow** para la primera ejecución.

La web queda en `https://<usuario>.github.io/<repositorio>/`.

> GitHub pausa las tareas programadas de un repositorio que pasa 60 días sin actividad. Como el propio workflow hace commits cuando hay noticias, no debería pasar; si pasa, basta con pulsar *Enable workflow* en la pestaña Actions.

## Probarla en local

```powershell
python actualizar.py
python -m http.server 8642 --directory docs
```

y abre http://localhost:8642.

Para cambiar las lineups, edita `LINEUPS` en `lineups_fuente.py` y ejecuta `python lineups_fuente.py`.

## Aviso

Proyecto personal sin ánimo de lucro y no oficial. War Thunder, sus noticias e imágenes son de Gaijin Entertainment; la web solo enlaza a ellas y siempre muestra el enlace a la noticia original.
