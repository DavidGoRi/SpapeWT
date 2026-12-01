/* SpapeWT · rotación de los modos simulador (tierra: lineups; aire: brackets de BR) */

const DIA = 24 * 3600 * 1000;

// ---------------------------------------------------------------- Tierra SB
// Cada día a las 11:00 UTC cambian dos lineups: una de BR baja y otra de BR alta.
const REF_TIERRA = Date.UTC(2023, 9, 27, 11);
export const LINEUPS_BAJAS = ["3_1", "2_1", "5_1", "4_1", "6_1", "1_1"];
export const LINEUPS_ALTAS = ["10_2", "8_2_2", "9_2", "11_2", "8_2"];
export const TODAS_TIERRA = ["1_1", "2_1", "3_1", "4_1", "5_1", "6_1", "8_2", "8_2_2", "9_2", "10_2", "11_2"];

// BR de tierra de los aviones que entran solos en las lineups bajas
export const BR_AVIONES_BAJAS = { "1_1": [1.0, 2.0], "2_1": [1.7, 2.7], "3_1": [2.3, 3.3], "4_1": [3.0, 4.0], "5_1": [4.0, 5.0], "6_1": [5.0, 6.3] };

// Equipo de cada nación: en las bajas Eje (azul) contra Aliados (rojo); en las altas OTAN (azul) contra URSS y China (rojo)
const ROJO_BAJAS = new Set(["ussr", "usa", "britain", "france", "china", "sweden", "israel"]);
const ROJO_ALTAS = new Set(["ussr", "china"]);
export const equipo = (nacion, alta) => ((alta ? ROJO_ALTAS : ROJO_BAJAS).has(nacion) ? "rojo" : "azul");
export const esAlta = (l) => l.endsWith("_2") || l.includes("_2_");

const mod = (a, n) => ((a % n) + n) % n;

export function rotacionTierra(ahora = Date.now(), dias = 8) {
  const d = Math.floor((ahora - REF_TIERRA) / DIA);
  const inicio = REF_TIERRA + d * DIA;
  const lista = [];
  for (let k = 0; k < dias; k++) {
    lista.push({
      desde: inicio + k * DIA,
      hasta: inicio + (k + 1) * DIA,
      baja: LINEUPS_BAJAS[mod(d + k, LINEUPS_BAJAS.length)],
      alta: LINEUPS_ALTAS[mod(d + k, LINEUPS_ALTAS.length)],
    });
  }
  return lista;
}

// ---------------------------------------------------------------- Aire SB (EC)
// Cada 48 h desde la referencia cambia la tabla de brackets (4 tablas que se repiten).
const REF_AIRE = Date.UTC(2023, 4, 23, 8);
const T = (s) => s.split(" ").map((r) => r.split("-").map(Number));
export const TABLAS_AIRE = [
  T("1.0-2.0 2.3-3.7 4.0-5.0 5.3-6.3 6.7-7.7 8.0-9.0 9.3-10.3 10.7-11.7 12.0-13.0 13.3-14.0 14.3-15.0"),
  T("1.0-2.0 2.3-3.3 3.7-4.7 5.0-6.0 6.3-7.3 7.7-8.7 9.0-10.0 10.3-11.3 11.7-12.7 13.0-13.7 14.0-15.0"),
  T("1.0-1.7 2.0-3.0 3.3-4.3 4.7-5.7 6.0-7.0 7.3-8.3 8.7-9.7 10.0-11.0 11.3-12.3 12.7-13.7 14.0-15.0"),
  T("1.0-1.7 2.0-2.7 3.0-4.0 4.3-5.3 5.7-6.7 7.0-8.0 8.3-9.3 9.7-10.7 11.0-12.0 12.3-13.3 13.7-15.0"),
];

export function rotacionAire(ahora = Date.now(), periodos = 5) {
  const p = Math.floor((ahora - REF_AIRE) / (2 * DIA));
  const inicio = REF_AIRE + p * 2 * DIA;
  const lista = [];
  for (let k = 0; k < periodos; k++) {
    lista.push({ desde: inicio + k * 2 * DIA, hasta: inicio + (k + 1) * 2 * DIA, tabla: mod(p + k, TABLAS_AIRE.length) });
  }
  return lista;
}

// ---------------------------------------------------------------- Lista comunitaria de lineups de tierra
// Qué vehículos entran en cada lineup de tierra no está en los datos del juego: lo mantiene la comunidad
// de WTLineup (https://solawk.github.io/wtlineup/). Se lee de su lista pública al abrir el apartado.
export const FUENTE_TIERRA = "https://script.google.com/macros/s/AKfycbwVc1TL3Pm46Ipz4oVeEA8W0uwaVfmryIVwW7-BwcGeZQN3aNt_7z5JMNku0l9qcw3qWQ/exec";
export const WEB_WTLINEUP = "https://solawk.github.io/wtlineup/";
const CLAVE = "wtr-sim-tierra";

export async function listaTierra(forzar = false) {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) || "null");
    if (!forzar && guardado && Date.now() - guardado.t < 12 * 3600 * 1000) return guardado;
  } catch (e) { /* nada */ }
  const r = await fetch(FUENTE_TIERRA, { redirect: "follow" });
  if (!r.ok) throw new Error(String(r.status));
  const datos = await r.json();
  const res = { t: Date.now(), v: datos.map((x) => ({ n: x.enName, p: x.nation, c: x.cl, l: (x.lineups || "").split(/[ ,]+/).filter(Boolean) })) };
  try { localStorage.setItem(CLAVE, JSON.stringify(res)); } catch (e) { /* sin espacio */ }
  return res;
}
