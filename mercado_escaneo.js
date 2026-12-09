/* SpapeWT · lectura del gráfico «Historial de precios» de una ficha de trade.gaijin.net.
 *
 * NO se ejecuta solo: solo se usa cuando el usuario pide «escanea el mercado» y ha iniciado sesión él mismo en el
 * navegador de la app (ver mercado_precios.py y la memoria del proyecto). Se pega en la ficha de un objeto ya abierta.
 *
 * Devuelve [[AAAA-MM-DD, precio mediano del día], …] para la columna 13 de cada fila del escaneo.
 *  - Curva: la primera path.recharts-area-curve del último svg de la página (puntos «M x,y L x,y …» o curvas «C»).
 *  - Eje Y: de 0 al máximo; las marcas de texto del eje (recharts-cartesian-axis-tick) dan la escala.
 *  - Eje X: del primer día del historial («ini», dd.mm de la ficha) a hoy, repartido de forma lineal.
 * Hay que comprobar en el primer escaneo que la escala sale bien comparando con la mediana de 30 días que da la ficha.
 */
function leerSerie(ini /* "dd.mm" */, hoyISO /* "AAAA-MM-DD" */) {
  const svgs = [...document.querySelectorAll("svg.recharts-surface")];
  const svg = svgs[svgs.length - 1];
  const path = svg && svg.querySelector("path.recharts-area-curve");
  if (!path) return null;
  const nums = (path.getAttribute("d").match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  const pts = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  // Escala vertical a partir de las marcas del eje Y (texto = precio, atributo y = posición)
  const marcas = [...svg.querySelectorAll(".recharts-yAxis .recharts-cartesian-axis-tick text")]
    .map((t) => [Number(t.getAttribute("y")), Number(t.textContent.replace(/[^\d.,]/g, "").replace(",", "."))])
    .filter(([y, p]) => isFinite(y) && isFinite(p));
  if (marcas.length < 2) return null;
  const [[y0, p0], [y1, p1]] = [marcas[0], marcas[marcas.length - 1]];
  const precio = (y) => p0 + ((y - y0) / (y1 - y0)) * (p1 - p0);
  // Fechas: lineal desde «ini» hasta hoy
  const hoy = new Date(hoyISO + "T12:00:00Z");
  const [d, m] = ini.split(".").map(Number);
  let a = hoy.getUTCFullYear();
  if (m > hoy.getUTCMonth() + 1) a--;
  const t0 = Date.UTC(a, m - 1, d, 12), t1 = hoy.getTime();
  const xs = pts.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const porDia = {};
  for (const [x, y] of pts) {
    const f = new Date(t0 + ((x - x0) / Math.max(1, x1 - x0)) * (t1 - t0)).toISOString().slice(0, 10);
    (porDia[f] ||= []).push(precio(y));
  }
  const mediana = (l) => { const s = [...l].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
  return Object.entries(porDia).sort().map(([f, l]) => [f, Math.round(mediana(l) * 100) / 100]);
}
