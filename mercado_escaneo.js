/* SpapeWT · cómo se escanea trade.gaijin.net (desde el 18 dic 2026).
 *
 * NO se ejecuta solo: solo cuando el usuario pide «escanea el mercado» y ha iniciado sesión él mismo en el
 * navegador de la app (ver mercado_precios.py y la memoria del proyecto).
 *
 * 1. Lista: sin filtros (el de «Tipo» Tanque/Avión… ya no existe; «Adecuado para» mezcla camuflajes y decoraciones).
 *    Se baja hasta el final desplazando .appScreen (unos 2900 objetos) y se quedan los que acaban en «(País)»,
 *    quitando armas de infantería, pin-ups y munición (Fusil|Ametralladora|Rifle|Pin-up|Municiones).
 * 2. Ficha de cada uno (history.pushState + PopStateEvent; esperar a que el título, el libro de órdenes y los datos
 *    del gráfico sean los del objeto nuevo): «Comprando: N de X» y «En venta: N por Y».
 * 3. Gráfico: los datos reales están en las props de React del gráfico (no hace falta medir el dibujo):
 *    datosGrafico() → [{time, volume, price}, …]. Botón «Corto plazo» = ventas por horas de ~30 días (mediana,
 *    mínimo, máximo, 7 días, puntos, primer día). Botón «Histórico» = un punto por día desde que existe (años).
 *    Con pocas ventas el corto plazo tiene saltos de días: distinguirlos por la fecha del primer punto (≥ hace 32 días).
 *    Hay que volver a pulsar el botón si el gráfico no cambia (el primer clic a veces se pierde).
 * 4. Salida: filas de mercado_precios.py (13 columnas, la 13.ª la serie diaria del Histórico). Se bajan con un
 *    Blob + <a download> (el usuario guarda el archivo en Descargas) y luego: python mercado_precios.py <archivo> <fecha>
 */
function datosGrafico() {
  const svg = [...document.querySelectorAll("svg.recharts-surface")].pop();
  const el = svg && svg.closest(".recharts-wrapper");
  if (!el) return null;
  const k = Object.keys(el).find((x) => x.startsWith("__reactFiber"));
  for (let f = el[k], i = 0; f && i < 30; i++, f = f.return) {
    const p = f.memoizedProps;
    if (p && Array.isArray(p.data)) return p.data;
  }
  return null;
}
