# SpapeWT

Web personal de War Thunder, en **español o inglés** (botón ES/EN arriba), con:

> **Organización.** El menú tiene 5 apartados: **Noticias** (con Novedades), **Vehículos** (con Armamento y Tienda), **Lineups y mapas** (con Simulador), **Lo mío** (garaje, estadísticas, medallas y Adivina) y **Herramientas** (calculadoras). Debajo del menú, una barra cambia entre las partes de cada apartado. Las páginas largas enseñan primero el resumen y el detalle va plegado. La guía **Cómo usar** (botón «?» arriba y enlace en el pie, `#guia`) explica todo, con buscador.


- **Noticias** de [warthunder.com/en/news](https://warthunder.com/en/news/) (salen antes en inglés): en español se muestran **traducidas automáticamente**, con el artículo completo dentro de la web y un botón para ver el original, filtros por categoría, búsqueda y aviso cuando sale una noticia nueva.
- **Vehículos**: los ~3000 vehículos del juego por apartado (tierra, aviación, helicópteros, flota costera y de altura) con sus **tres BR (AB / RB / SB)** a la vista, el BR distinto en batallas de tierra y navales de los aviones que lo tienen, el **BR según el armamento** (armas que suben el BR si las llevas a la batalla) y aviso de los BR que han cambiado, y filtros por nación, BR, rango, tipo, cómo se consigue (árbol, premium, escuadrón, evento), características (APS, VTOL…), recientes, favoritos y subárboles. Ficha con BR, precios, reparación, multiplicadores, blindaje, **armamento** (armas montadas con todos sus proyectiles y cintas, su imagen y su **penetración** a 6 distancias, bombas, cohetes y misiles con imagen y estadísticas, cargas disponibles y armas que se pueden montar en cada soporte) y vehículos parecidos.
- **Novedades**, en cuatro pestañas:
  - **Próximos vehículos**: los anunciados en los dev blogs que todavía no están en el juego (se detectan solos).
  - **Notas de parche**: vehículos nuevos y cambios de BR de cada versión del juego, sacados comparando el datamine.
  - **Eventos y tienda**: eventos y ofertas activos con cuenta atrás, y los vehículos que **se van pronto**. Las fechas se leen de las noticias oficiales.
  - **BR previstos**: los cambios de BR que anuncia Gaijin en el foro, marcados como pendientes o ya aplicados. También se avisan en la ficha.
- **Herramientas de vehículos**: comparador de hasta 3 vehículos lado a lado, árbol tecnológico visual por nación y categoría, calculadora de investigación (RP y SL que faltan por la columna del árbol), historial de BR con gráfica (reconstruido desde mayo de 2025 con el datamine y ampliado cada semana) y filtro por munición o arma que lleva («APFSDS», «Hellfire», «Sidewinder»…).
- **En la ficha de cada vehículo**:
  - **duelo de penetración** contra cualquier tanque a 6 distancias (en los dos sentidos, con valores nominales);
  - **economía por batalla** (SL netos según multiplicador y reparación, ajustable, con los más rentables a su BR);
  - **puesto a su BR** en tanques y aviones (puntuación objetiva: penetración, blindaje, velocidad del proyectil, potencia/peso y velocidad en tanques; velocidad, giro, trepada y alabeo en aviones);
  - **contra quién juegas**: rango de BR del emparejamiento (±1.0), vehículos por BR y por nación, y los rivales que te perforan de frente (o que tú perforas), o los que son más rápidos o giran mejor;
  - **historial de ofertas**: cuántas veces ha estado en oferta o evento, el mayor descuento y cuándo fue la última;
  - datos de vuelo (aviones), movilidad (tanques) y velocidad y desplazamiento (barcos), también en el comparador.
  - El duelo de penetración permite elegir el **ángulo** del blindaje.
  - La lista de vehículos también se puede ordenar por rentabilidad o por puntuación.
- **En la ficha, además**: **guía rápida** con sus puntos fuertes y débiles (calculada con sus datos), **recarga** (tripulación experta y sin entrenar), cadencia, **giro de torreta** y **depresión del cañón**, y **trayectoria** de cada proyectil (caída, tiempo de vuelo y milésimas a cada distancia, con la resistencia del aire del juego).
- **Tienda** (dentro de Vehículos): **ofertas** ahora (packs rebajados en [store.gaijin.net](https://store.gaijin.net/), que se lee cada hora, y prémium rebajados en Golden Eagles según las noticias), preventas y packs recién llegados; **buenos y baratos** (los 5 prémium más baratos de cada rango con 60 puntos o más a su BR); **suelen rebajarse** (cuántas veces y cuánto se ha rebajado cada uno y los meses con más rebajas); **mercado** (precios de trade.gaijin.net: a buen precio, caros, nuevos y todos, comparando el más barato de ahora con lo vendido el último mes; como el mercado pide iniciar sesión, los lee Claude con la sesión del usuario cuando se le pide y los guarda con `mercado_precios.py`) y los precios en **Golden Eagles**.
- **Herramientas**: planificador de investigación con varios objetivos, vehículos para **farmear RP**, vehículos de **escuadrón** con su puntuación, y **partida rápida** (lineup con los mejor puntuados para tu nación y BR).
- **Mapas** (apartado propio): los mapas del juego con su imagen táctica real; solo los modos de las batallas aleatorias normales (en tierra y naval: Dominación, Conquista y Batalla) con una explicación de cada uno; al pulsar uno se ve cada variante (zonas de captura, salidas de cada equipo y límites de la zona de combate) en AB, RB y SB; en los de aire, además, los objetivos de cada equipo (bases, aeródromos y zonas de bombardeo) de cada modo.
- **Resumen de la semana** (botón en Noticias): noticias, eventos que terminan, ofertas, cambios de BR, vehículos nuevos y BR previstos pendientes.
- **Más en la ficha**: **munición recomendada** según la distancia y el blindaje de los rivales de su BR, y **notas personales** de cada vehículo.
- **Simulador**: tus **favoritos** en las próximas rotaciones de tierra y aire, con aviso diario y archivo de calendario.
- **Comparar lineups**: dos lineups lado a lado (BR, puntuación, penetración, blindaje, velocidad, reparación y SL).
- **Herramientas, además**: **Naciones** (cuánto tienes investigado, qué hace falta para abrir cada rango y lo mejor de cada uno), requisitos de rango en el planificador y **Mis datos** (exportar e importar favoritos, investigados, planificador, notas y ajustes con un archivo o un código).
- **Mi garaje**: los vehículos que tienes, añadidos a mano o **importados de tus repeticiones** (`.wrpl` de la carpeta `Replays` del juego). Gaijin no publica qué vehículos tiene cada jugador, pero cada repetición guarda al final un bloque de resultados (formato binario de configuración del motor del juego) con los vehículos que usó cada jugador; la web lo lee en el navegador, sin subir nada. Marca como tuyas todas las cuentas que grabaron las repeticiones, enseña también los vehículos del resto de jugadores y responde a «¿qué puedo jugar a BR X?» por nación.
- **En la ficha de cada vehículo**: **modificaciones** por nivel con RP, SL y GE, lo que falta y qué investigar primero; **calculadora de tripulación** (recarga del cañón según el nivel del cargador, experta/as y liderazgo, con las cifras de la wiki oficial); **camuflajes** y cómo conseguir cada uno; y **comparar versiones** (BR, reparación, multiplicadores, precio, recarga, cargas… entre dos parches).
- **Medallas**: las 258 medallas y condecoraciones del juego con su imagen, por nación, lo que hay que hacer para conseguirlas en AB/RB/SB y casilla para marcar las tuyas.
- **Mis estadísticas**: con las mismas repeticiones, tus partidas (derribos, muertes, K/D, puntos, horas), por vehículo, por mapa y por nación, tu mejor y peor mapa, tus mejores partidas y la evolución. La cabecera de cada `.wrpl` da el mapa y la fecha; la repetición no dice si ganaste o perdiste. También: **uptier y downtier** (cada repetición guarda el rango de emparejamiento de todos los jugadores), **con quién coincides** (aliados, rivales y escuadrones que más se repiten), **cuándo juegas** (mapa de calor por día y hora y franja en la que te va mejor), **¿qué investigo ahora?** (vehículos del árbol que no tienes del tipo con el que mejor K/D tienes) e **imagen para compartir** tus estadísticas.
- **Novedades de tu garaje**: avisa cuando un vehículo de tu garaje o de favoritos cambia de BR, tiene un cambio de BR anunciado, está en oferta o en un evento (aviso en la web, número en el menú y notificación si están activadas).
- **Adivina el vehículo**: **reto diario** de 5 vehículos, iguales para todo el mundo, con racha de días y resultado para compartir; y modo libre con racha y récord, en fácil, normal (BR parecido) y silueta.
- **Calculadora de investigación** (en la ficha): cuenta tu garaje como investigado y suma los vehículos que faltan para abrir cada rango. La ficha de los tanques enseña también velocidad (adelante y atrás), motor, potencia por tonelada, giro de torreta y ángulos del cañón.
- **Enlaces con vista previa**: al compartir un vehículo o una noticia sale su imagen y su título en Discord, WhatsApp o Telegram.
- **Tendencias** (en Novedades): cuánto ha subido o bajado el BR de cada nación con el tiempo.
- **Comparar munición**: hasta 4 proyectiles en una gráfica de penetración por distancia (desde el apartado Armamento).
- **Calendario de eventos** con barras en el tiempo y botón para añadir cada evento (o todos) al calendario del móvil o del PC (archivo .ics, con aviso el día antes).
- **Buscador global (Ctrl+K)**: vehículos, noticias, apartados, munición y armas, lineups y eventos.
- **Carga rápida en móvil**: la ficha solo descarga el trozo de armamento de su vehículo (unos 80 KB) y la puntuación usa un resumen de 100 KB.
- **Compartir**: enlaces directos a una ficha, una comparación, una lineup o una búsqueda con filtros, y botón para descargar una **imagen** de un vehículo o de una comparación para redes.
- **Estado de los datos** (enlace en el pie): cuándo se actualizó cada fuente, si algo ha fallado y las últimas ejecuciones de GitHub Actions.
- **App instalable y avisos**: se puede instalar en el móvil o el PC, funciona sin conexión con los últimos datos y puede avisar con notificaciones cuando sale una noticia o se anuncia un vehículo.
- **Armamento**: catálogo de toda la munición y las armas del juego en tres pestañas (tanques, barcos, aviones y helicópteros): proyectiles de cañón con su imagen, tipo, calibre, velocidad, masa, explosivo y penetración a 6 distancias; ametralladoras y cañones automáticos con sus cintas; bombas, cohetes, misiles aire-aire y aire-tierra, torpedos y cañones en góndola con sus estadísticas. Filtros por tipo y nación, búsqueda, orden y la lista de vehículos que usan cada una.
- **Simulador**: la lineup de tierra SB de BR baja y alta que toca hoy y los próximos 7 días (cambian cada día a las 11:00 UTC), con cuenta atrás y los vehículos de cada equipo; y los brackets de aire SB (EC) de ahora y los siguientes (cambian cada 48 h) con todos los aviones que entran según su BR de simulador. La lista de vehículos de cada lineup de tierra la mantiene la comunidad de [WTLineup](https://solawk.github.io/wtlineup/) y la web la lee de allí.
- **Lineups**: más de 5000, cientos en cada modo (tierra, aire, naval y helicópteros en AB/RB/SB), para cada nación y BR, en versiones solo árbol, con premium, blindaje, movilidad, cazas, ataque…; más 31 revisadas a mano (★) y un generador.

Las noticias se actualizan solas cada 15 minutos y los vehículos y sus BR **una vez por semana** (se puede forzar con *Run workflow → Actualizar ya los vehículos*), todo con GitHub Actions, y se publica con GitHub Pages. No hace falta tener el PC encendido.

## Cómo funciona

| Archivo | Qué hace |
|---|---|
| `actualizar.py` | Descarga noticias, artículos, próximos vehículos y vehículos (solo biblioteca estándar de Python). Escribe en `docs/datos/`. |
| `traductor.py` | Traduce al español cada noticia nueva (título, resumen y artículo) con el traductor gratuito de Google, sin clave. Protege los nombres de los vehículos y guarda una caché en `traducciones.json`. |
| `armamento.py` | Saca el armamento de los 3342 vehículos de sus archivos de modelo del datamine (con caché por archivo: solo baja los que cambian) y traduce los nombres con el archivo de idiomas del juego. También saca la movilidad de los tanques y escribe `armamento/<0-63>.json` (trozos para la ficha) y `resumen.json` (datos clave para puntuar). |
| `wiki.py` | Lee de la wiki oficial la penetración de cada proyectil y las estadísticas e iconos de bombas, cohetes y misiles. Solo baja el mínimo de páginas que cubre todas las armas, despacio y con caché de 30 días. |
| `novedades.py` | Historial de ofertas (`docs/datos/ofertas.json`; `--historial-ofertas N` lo rellena leyendo N páginas antiguas de noticias). Eventos y ofertas con fecha de fin (de los artículos ya descargados) y BR previstos: busca el último anuncio en el foro oficial y lee la tabla de Google que enlaza, como mucho cada 6 h. |
| `tienda.py` | Lee el catálogo público de packs de [store.gaijin.net](https://store.gaijin.net/) (como mucho una vez por hora): precio, precio rebajado, preventa y los vehículos de cada pack. Guarda `tienda.json`, el historial de precios `tienda_hist.json` (solo se añade) y `mercado.json` (vehículos que se venden en trade.gaijin.net, del datamine, con la fecha en que se vieron). `--forzar` lee ya. |
| `mercado_precios.py` | Guarda un escaneo del mercado (trade.gaijin.net, leído con la sesión del usuario cuando lo pide) en `mercado_precios.json`: precio más bajo, compradores y mediana/mínimo/máximo del último mes de cada vehículo, y si está a buen precio (≤ −10 %), normal o caro (≥ +15 %). El historial solo se añade. |
| `mapas.py` | Mapas de tierra, aire y naval con sus modos y, de cada variante, las zonas de captura, las salidas de cada equipo y los límites en AB/RB/SB (de las misiones del datamine, con caché en `cache_mapas.json`). Se rehace cada semana con los vehículos. |
| `extraer_mapas.py` | Saca las imágenes tácticas reales de **tu instalación de War Thunder** (`content/base/res/locations_maps.dxp.bin`, texturas DXT comprimidas con Oodle; usa la librería `oo2core` que trae el juego) y las guarda en `docs/datos/mapas/`. Se ejecuta a mano en el PC cuando salen mapas nuevos: `python extraer_mapas.py`. |
| `vehiculos_util.py` | `vehiculos.json` se guarda sin los campos vacíos (pesa un 29 % menos); `completar()` los repone para los scripts. |
| `historial.py` | Historial de BR (`historial_br.json`) y de otros datos de cada versión (`historial_v.json`: reparación, multiplicadores, precio, recarga, cargas…). `--reconstruir` y `--reconstruir-datos` leen versiones antiguas del datamine; cada semana se anotan los cambios nuevos. |
| `validar.py` | Revisa los datos antes de publicarlos: si un archivo sale roto, vacío o con más de un 15 % menos de elementos, recupera la versión anterior, avisa en Actions y lo anota en la página de estado. |
| `paginas.py` | Páginas pequeñas por vehículo (`docs/v/`) y por noticia (`docs/n/`) con las etiquetas Open Graph para la vista previa al compartir, `sitemap.xml` y los feeds RSS de noticias (`rss.xml` en español y `rss-en.xml` en inglés). |
| `revisar_web.py` | Abre la web con Playwright (Chromium) en móvil y escritorio y falla si hay errores de JavaScript o algo se sale, se corta o se solapa. Lo ejecuta el workflow `revisar-web.yml` en cada cambio del código y una vez por semana. |
| `extras.py` | Modificaciones (RP, SL, clase) y camuflajes con su condición de cada vehículo en `docs/datos/extra/<0-63>.json`, y el catálogo de medallas en `medallas.json`, con los nombres del archivo de idiomas del juego. Se rehace cada semana. |
| `lineups_auto.py` | Genera cientos de lineups por modo con reglas (1.0 de BR, variedad de tipos, antiaéreo y apoyo aéreo en tierra). Se rehacen cuando cambian los vehículos. |
| `lineups_fuente.py` | Lineups recomendadas escritas con nombres; las convierte a IDs del juego y avisa si alguna deja de existir. |
| `.github/workflows/actualizar.yml` | Ejecuta `actualizar.py` cada 15 min y guarda los cambios. Solo hace commit si hay novedades. |
| `docs/` | La web (HTML, CSS y JS sin dependencias). Es lo que publica GitHub Pages. |

Fuentes: noticias de warthunder.com; vehículos del datamine público [gszabi99/War-Thunder-Datamine](https://github.com/gszabi99/War-Thunder-Datamine) (se regeneran cada 7 días); imágenes de wiki.warthunder.com.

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

## Autor

<!-- author-section -->
Hecho por **David Gómez Rivas**, técnico de soporte IT y sistemas. **Disponible para trabajar** en soporte IT o administración de sistemas (presencial o remoto).

[![LinkedIn](https://img.shields.io/badge/LinkedIn-David_G%C3%B3mez_Rivas-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/david-gomez-rivas-6026501b7/) [![Email](https://img.shields.io/badge/Email-david.gm.ri%40gmail.com-EA4335?logo=gmail&logoColor=white)](mailto:david.gm.ri@gmail.com) [![Ko-fi](https://img.shields.io/badge/Ko--fi-Ap%C3%B3yame-FF5E5B?logo=kofi&logoColor=white)](https://ko-fi.com/davidgmri)

Si te resulta útil, puedes [invitarme a un café en Ko-fi](https://ko-fi.com/davidgmri). Es totalmente opcional y la web seguirá siendo gratis.

<!-- requests-section -->
**¿Quieres que arregle o mejore algo?** Escríbeme a [david.gm.ri@gmail.com](mailto:david.gm.ri@gmail.com?subject=%5BSpapeWT%5D%20) indicando **de qué repositorio** se trata (este es **SpapeWT**) y **qué fallo, cambio o mejora** quieres que haga.

Más proyectos en [github.com/DavidGoRi](https://github.com/DavidGoRi).

## Aviso

Proyecto personal sin ánimo de lucro y no oficial. War Thunder, sus noticias e imágenes son de Gaijin Entertainment; la web solo enlaza a ellas y siempre muestra el enlace a la noticia original.

## Normas para que la web no se complique

- El menú no pasa de **5 apartados**: lo nuevo entra en un apartado que ya existe (`GRUPOS` en `app.js`) o como pestaña.
- Cada vez que se añade algo se revisa si hay que quitar o juntar otra cosa.
- Resumen arriba y detalle en secciones plegables (`plegarSecciones`).
- Todo lo nuevo se explica en la guía (`docs/guia.js`, en español e inglés).
- Lo que no hace falta al arrancar va en un módulo aparte que se carga al usarlo: `docs/mio.js` (repeticiones, garaje, estadísticas, medallas y Adivina) y `docs/guia.js`.
- `revisar_web.py` (y el workflow `revisar-web.yml`) tiene que pasar sin problemas antes de dar algo por terminado.
