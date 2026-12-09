/* SpapeWT · balística en 3D y rendimiento de aviones (se descarga al abrirlas) */
export function instalar(G) {
const { D, t, esc, num, brTxt, bandera, nacion, leer, guardar, cargarJSON, cargarArmamentoDe, proyectilesDe, esperarDet } = G;
const GRAV = 9.81, RHO = 1.225;
const DIST = [10, 100, 500, 1000, 1500, 2000];
const reducido = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const COLORES = ["--acento", "--info", "--ok", "--evento", "--premium", "--peligro"];
const n1 = (x, d = 1) => num(Math.round(x * 10 ** d) / 10 ** d);

/* ---------------------------------------------------------------------- */
/* Buscador de vehículos (con sugerencias del navegador)                  */
/* ---------------------------------------------------------------------- */
const etiquetaVeh = (v) => `${v.n} (${nacion(v.p)}, ${brTxt(v.br[1])})`;
function buscador(cats, id, attr, extra = "") {
  const lista = D.vehiculos.filter((v) => cats.includes(v.c));
  const v = D.porId.get(id);
  const dl = `dl-${attr}`;
  return { html: `<input type="search" class="lab-q" list="${dl}" ${attr} value="${v ? esc(etiquetaVeh(v)) : ""}" placeholder="${esc(t("bal.buscar"))}" aria-label="${esc(t("bal.veh"))}" ${extra} autocomplete="off">
    ${document.getElementById(dl) ? "" : `<datalist id="${dl}">${lista.map((x) => `<option value="${esc(etiquetaVeh(x))}"></option>`).join("")}</datalist>`}`,
  id: (texto) => (lista.find((x) => etiquetaVeh(x) === texto) || lista.find((x) => x.n.toLowerCase() === String(texto).trim().toLowerCase()))?.id };
}

/* ---------------------------------------------------------------------- */
/* BALÍSTICA: disparo contra un blanco en 3D con su blindaje              */
/* ---------------------------------------------------------------------- */
const B = { id: leer("bal-v", ""), b: leer("bal-b", ""), d: leer("bal-d", 1000), ang: leer("bal-a", 0), p: 0, lento: leer("bal-lento", false), mapa: leer("bal-mapa", true), dentro: leer("bal-dentro", false), apunta: null };
// Resistencia del aire (a = -k·v²). En los de energía cinética sale de cómo baja su penetración con la distancia
// (la penetración va con la velocidad^1,43); en el resto, de su masa, calibre y coeficiente de resistencia.
function resistencia(p) {
  const ps = p.pens || [];
  if (ps[0] > 0 && ps[5] > 0 && ps[0] > ps[5] * 1.03) return -Math.log(Math.pow(ps[5] / ps[0], 1 / 1.43)) / 1990;
  if (p.cx && p.masa && p.cal) return (0.5 * RHO * p.cx * Math.PI * (p.cal / 2000) ** 2) / p.masa;
  return 0.0001;
}
// Vuelo con un ángulo: puntos [x, y, t] hasta pasar la distancia (o caer)
function volar(v0, k, ang, hasta, h0 = 2) {
  let x = 0, y = h0, vx = v0 * Math.cos(ang), vy = v0 * Math.sin(ang), tt = 0;
  const dt = Math.max(0.0005, Math.min(0.004, 4 / v0));
  const pts = [[0, h0, 0]];
  let sig = 0.01;
  while (x < hasta && y > -50 && tt < 60) {
    const v = Math.hypot(vx, vy);
    vx -= k * v * vx * dt; vy -= (GRAV + k * v * vy) * dt;
    x += vx * dt; y += vy * dt; tt += dt;
    if (tt >= sig) { pts.push([x, y, tt]); sig += 0.01; }
  }
  const v = Math.hypot(vx, vy);
  pts.push([x, y, tt]);
  return { pts, t: tt, v, x, y };
}
// Ángulo para acertar a un blanco a la misma altura del cañón a esa distancia (bisección)
function apuntar(v0, k, dist) {
  let a = -0.02, b = 0.7;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2, r = volar(v0, k, m, dist);
    if (r.x < dist - 0.5 || r.y < 2) a = m; else b = m;
  }
  return b;
}
const penA = (pens, d) => {
  if (!pens) return null;
  for (let i = 0; i < DIST.length - 1; i++) if (d <= DIST[i + 1]) { const f = (d - DIST[i]) / (DIST[i + 1] - DIST[i]); return pens[i] + (pens[i + 1] - pens[i]) * Math.max(0, f); }
  return pens[DIST.length - 1];
};
function calcular(proys, dist) {
  return proys.map((p, i) => {
    const k = resistencia(p), v0 = p.vel || 800;
    const ang = apuntar(v0, k, dist);
    const r = volar(v0, k, ang, dist);
    const plano = volar(v0, k, 0, dist);
    const caida = plano.x >= dist - 1 ? plano.y - 2 : null;
    return { ...p, i, k, v0, ang, pts: r.pts, t: r.t, vd: r.v, alza: ang * 1018.6, caida, pen: penA(p.pens, dist), alto: Math.max(...r.pts.map((q) => q[1])) };
  });
}

/* Disparo contra el blanco: modelo 3D genérico del vehículo con su blindaje, impacto y lo que pasa después */
let promBlindaje = null;
const cargarBlindaje = () => (promBlindaje ||= cargarJSON("datos/blindaje.json", false).then((d) => d.v || {}).catch(() => ({})));
const ANGULOS = [0, 30, 45, 90, 180];
// Qué tipo de proyectil es (con el nombre en inglés y, si no, el que se enseña)
function claseProy(p) {
  const s = `${p.te || ""} ${p.tipo || ""}`.toUpperCase();
  if (/APFSDS|FSDS/.test(s)) return "flecha";
  if (/HESH|HEP\b/.test(s)) return "hesh";
  if (/HEAT|ATGM|CUMUL|CARGA HUECA/.test(s)) return "heat";
  if (/APDS|APCR|HVAP|SUBCAL/.test(s)) return "sub";
  if (/\bAP|SAP|PERFORANTE/.test(s)) return p.exp > 0 ? "aphe" : "ap";
  if (/\bHE|EXPLOSIV|FRAG/.test(s)) return "he";
  return p.exp > 0 ? "aphe" : "ap";
}
// A partir de qué ángulo (respecto a la perpendicular de la placa) rebota: valores orientativos de cada tipo
const REBOTE = { flecha: 78, sub: 74, ap: 70, aphe: 70, heat: 80, hesh: 80, he: 90 };
// Blindaje de cada zona: [contra energía cinética, contra carga hueca, de dónde sale]
function blindajeDe(v, X) {
  const bl = v?.bl || [], tl = v?.blt || [], rx = X?.rx;
  const z = (a, b, r) => {
    const g = a ?? b;
    if (r?.[0]) return [Math.max(r[0], g || 0), Math.max(r[1] || r[0], g || 0), "rx"];
    return g ? [g, g, "ficha"] : null;
  };
  return {
    X: X || {}, torreta: X ? X.t === 1 : tl.length > 0, masa: X?.m || 35,
    tf: z(tl[0], bl[0], rx && rx[0] != null ? [rx[0], rx[1]] : null), tl: z(tl[1], bl[1]), tr: z(tl[2], bl[2]),
    cf: z(bl[0], tl[0], rx && rx[2] != null ? [rx[2], rx[3]] : null), cl: z(bl[1], tl[1]), cr: z(bl[2], tl[2]),
  };
}
// Modelo genérico: cajas en coordenadas del vehículo (frente hacia −x). El juego no publica la forma.
function modelo(A) {
  const s = Math.min(1.25, Math.max(0.62, Math.cbrt(A.masa / 45)));
  const L = 7 * s, W = 3.6 * s;
  const cajas = [
    // [x0, x1, y0, y1, z0, z1, zonas por cara {-x, +x, -z, +z, +y}, golpeable]
    { b: [-L / 2, L / 2, 0.5 * s, 1.15 * s, -W * 0.36, W * 0.36], z: ["cf", "cr", "cl", "cl", "cr"], g: true, n: "casco" },
    { b: [-L / 2 - 0.15 * s, L / 2, 1.15 * s, 1.85 * s, -W / 2, W / 2], z: ["cf", "cr", "cl", "cl", "cr"], g: true, n: "casco" },
    { b: [-L / 2 + 0.25 * s, L / 2 - 0.2 * s, 0, 1.1 * s, -W / 2, -W * 0.36], z: null, g: false, n: "oruga", ext: 2 },
    { b: [-L / 2 + 0.25 * s, L / 2 - 0.2 * s, 0, 1.1 * s, W * 0.36, W / 2], z: null, g: false, n: "oruga", ext: 3 },
  ];
  let boca;
  if (A.torreta) {
    const x0 = -L * 0.2, x1 = L * 0.2;
    cajas.push({ b: [x0, x1, 1.85 * s, 2.7 * s, -W * 0.33, W * 0.33], z: ["tf", "tr", "tl", "tl", "tr"], g: true, n: "torreta" });
    cajas.push({ b: [x0 - 0.35 * s, x0, 1.95 * s, 2.55 * s, -W * 0.12, W * 0.12], z: ["tf", "tf", "tl", "tl", "tr"], g: true, n: "mantelete" });
    boca = [x0 - 0.35 * s, 2.25 * s];
  } else {
    cajas.push({ b: [-L / 2 + 0.3 * s, L * 0.15, 1.85 * s, 2.45 * s, -W * 0.42, W * 0.42], z: ["cf", "cr", "cl", "cl", "cr"], g: true, n: "casamata" });
    boca = [-L / 2 + 0.3 * s, 2.15 * s];
  }
  const X = A.X || {};
  // Faldones o pantallas laterales (decorado: el juego los cuenta aparte)
  if (X.pant?.includes("cl")) for (const sg of [-1, 1]) cajas.push({ b: [-L / 2 + 0.2 * s, L / 2 - 0.25 * s, 0.55 * s, 1.15 * s, sg < 0 ? -W / 2 - 0.08 * s : W / 2 + 0.02 * s, sg < 0 ? -W / 2 - 0.02 * s : W / 2 + 0.08 * s], z: null, g: false, n: "faldon" });
  // Depósitos exteriores atrás
  for (let i = 0; i < Math.min(2, X.dep || 0); i++) { const zc = (i ? 1 : -1) * W * 0.25; cajas.push({ b: [L / 2, L / 2 + 0.45 * s, 1.05 * s, 1.6 * s, zc - 0.32 * s, zc + 0.32 * s], z: null, g: false, n: "deposito" }); }
  // Bloques de blindaje reactivo en las zonas que lo llevan
  const ladrillos = (x0, x1, y0, y1, z0, z1, eje) => {
    const n = 4;
    for (let i = 0; i < n; i++) {
      const f0 = i / n + 0.02, f1 = (i + 1) / n - 0.02;
      const b = eje === "z" ? [x0, x1, y0, y1, z0 + (z1 - z0) * f0, z0 + (z1 - z0) * f1] : [x0 + (x1 - x0) * f0, x0 + (x1 - x0) * f1, y0, y1, z0, z1];
      cajas.push({ b, z: null, g: false, n: "era" });
    }
  };
  if (X.era?.includes("cf")) ladrillos(-L / 2 - 0.32 * s, -L / 2 - 0.15 * s, 1.2 * s, 1.75 * s, -W * 0.45, W * 0.45, "z");
  if (X.era?.includes("cl")) for (const sg of [-1, 1]) ladrillos(-L / 2 + 0.3 * s, L * 0.1, 0.62 * s, 1.1 * s, sg < 0 ? -W / 2 - 0.14 * s : W / 2 + 0.03 * s, sg < 0 ? -W / 2 - 0.03 * s : W / 2 + 0.14 * s, "x");
  if (X.era?.includes("tf") && A.torreta) for (const sg of [-1, 1]) ladrillos(-L * 0.2 - 0.18 * s, -L * 0.2, 1.95 * s, 2.6 * s, sg < 0 ? -W * 0.33 : W * 0.13, sg < 0 ? -W * 0.13 : W * 0.33, "z");
  // Módulos reales del vehículo (tripulación, munición, motor…) colocados en el sitio típico de su tipo
  const mods = [];
  const mod = (tipo, p, r, nombre) => mods.push({ tipo, p, r: r * s, nombre });
  const tri = X.tri?.length ? X.tri : ["driver", "gunner", "commander", "loader"];
  const enTorreta = A.torreta ? [[-L * 0.04, 2.1 * s, W * 0.17], [L * 0.09, 2.2 * s, W * 0.15], [-L * 0.02, 2.1 * s, -W * 0.18], [L * 0.1, 2.15 * s, -W * 0.15]]
    : [[-L * 0.2, 1.95 * s, W * 0.15], [-L * 0.02, 2.05 * s, W * 0.17], [-L * 0.15, 1.95 * s, -W * 0.18], [0, 2.0 * s, -W * 0.15]];
  let it = 0, ih = 0;
  for (const r of tri) {
    if (r === "driver") mod("tri", [-L * 0.36, 1.25 * s, W * 0.22], 0.42, r);
    else if (r === "machine_gunner" || it >= enTorreta.length) { mod("tri", [-L * 0.36 + ih * 0.5 * s, 1.25 * s, -W * 0.22], 0.42, r); ih++; }
    else if (it < enTorreta.length) mod("tri", enTorreta[it++], 0.42, r);
  }
  if (X.auto) for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; mod("mun", [Math.cos(a) * 0.95 * s, 0.72 * s, Math.sin(a) * 0.95 * s], 0.2, "mun"); }
  else {
    for (const sg of [-1, 1]) for (let i = 0; i < 3; i++) mod("mun", [-L * 0.18 + i * 0.42 * s, 1.0 * s, sg * W * 0.31], 0.2, "mun");
    if (A.torreta && A.masa >= 40) for (let i = 0; i < 4; i++) mod("mun", [L * 0.17 + 0.05 * s, 2.25 * s, (i - 1.5) * 0.35 * s], 0.17, "mun");
  }
  mod("motor", [L * 0.3, 1.2 * s, 0], 0.72, "motor");
  mod("trans", [L * 0.44, 0.95 * s, 0], 0.42, "trans");
  for (const sg of [-1, 1]) mod("comb", [L * 0.12, 1.35 * s, sg * W * 0.32], 0.3, "comb");
  mod("cierre", A.torreta ? [L * 0.03, 2.25 * s, 0] : [-L * 0.1, 2.05 * s, 0], 0.3, "cierre");
  const canon = { b: [boca[0] - L * 0.62, boca[0], boca[1] - 0.09 * s, boca[1] + 0.09 * s, -0.09 * s, 0.09 * s], z: null, g: false, n: "canon" };
  cajas.push(canon);
  return { cajas, mods, s, L, W, alto: A.torreta ? 2.7 * s : 2.45 * s, apunta: A.torreta ? [0, 2.35 * s, -W * 0.18] : [-L * 0.1, 2.1 * s, 0] };
}
const rotY = ([x, y, z], a) => [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)];
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const pesc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// Rayo contra las cajas golpeables (en coordenadas del vehículo girado ang): punto, normal y zona más cercanos
function rayo(M, ang, o, d, todas = false) {
  const ol = rotY(o, -ang), dl = rotY(d, -ang);
  let mejor = null;
  for (const c of M.cajas) {
    if (!c.g && !todas) continue;
    const [x0, x1, y0, y1, z0, z1] = c.b;
    let tmin = -Infinity, tmax = Infinity, eje = -1, lado = 0;
    const lim = [[x0, x1], [y0, y1], [z0, z1]];
    let fuera = false;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(dl[k]) < 1e-9) { if (ol[k] < lim[k][0] || ol[k] > lim[k][1]) fuera = true; continue; }
      let ta = (lim[k][0] - ol[k]) / dl[k], tb = (lim[k][1] - ol[k]) / dl[k], sl = -1;
      if (ta > tb) { [ta, tb] = [tb, ta]; sl = 1; }
      if (ta > tmin) { tmin = ta; eje = k; lado = sl; }
      tmax = Math.min(tmax, tb);
    }
    if (fuera || tmin > tmax || tmin < 0 || eje < 0) continue;
    if (mejor && tmin >= mejor.t) continue;
    const nl = [0, 0, 0]; nl[eje] = lado;
    // Zona de la cara: −x frente, +x trasera, ±z lados, +y techo (y −y suelo, como la trasera)
    const zi = eje === 0 ? (lado < 0 ? 0 : 1) : eje === 2 ? (lado < 0 ? 2 : 3) : 4;
    mejor = { t: tmin, p: suma(o, d, tmin), n: rotY(nl, ang), zona: c.z ? c.z[zi] : null, techo: eje === 1, caja: c };
  }
  return mejor;
}
// Qué pasa en el impacto
function resultado(p, Ar, imp, d, dist) {
  if (!imp || !imp.zona) return { tipo: "fallo" };
  const cl = claseProy(p);
  const cosA = Math.max(0.02, -pesc(d, imp.n));
  const angulo = (Math.acos(Math.min(1, cosA)) * 180) / Math.PI;
  const z = Ar[imp.zona];
  const nombre = imp.techo ? "techo" : imp.zona;
  if (!z) return { tipo: "sindatos", angulo, zona: nombre };
  const carga = cl === "heat";
  // El techo no viene en la ficha: se usa el grosor de la trasera
  const grosor = carga ? z[1] : z[0];
  const sinAngulo = cl === "hesh" || cl === "he";
  const efectivo = sinAngulo ? grosor : grosor / cosA;
  const pen = carga || cl === "hesh" || cl === "he" ? p.pens[0] : penA(p.pens, dist);
  const base = { angulo, zona: nombre, grosor, efectivo, pen, fuente: imp.techo ? "techo" : z[2], cl };
  if (angulo > REBOTE[cl]) return { ...base, tipo: "rebote" };
  if (pen >= efectivo * 1.08) return { ...base, tipo: "penetra", sobra: pen - efectivo };
  if (pen >= efectivo * 0.92) return { ...base, tipo: "limite", sobra: pen - efectivo };
  return { ...base, tipo: "no", falta: efectivo - pen };
}

async function balistica(cont) {
  const prefer = (xs, cat) => xs.find((x) => D.porId.get(x)) || D.vehiculos.find((v) => v.c === cat)?.id;
  if (!B.id || !D.porId.get(B.id)) B.id = prefer(["germ_leopard_2a6", "us_m1a2_abrams", "ussr_t_80u"], "tierra");
  if (!B.b || D.porId.get(B.b)?.c !== "tierra") B.b = prefer(["ussr_t_80u", "ussr_t_72b3", "us_m1a2_abrams"], "tierra");
  const bs = buscador(["tierra", "costera", "flota", "helicopteros"], B.id, "data-bal-q");
  const bb = buscador(["tierra"], B.b, "data-bal-b");
  cont.innerHTML = `<div class="lab"><p class="nov-nota">${t("bal.sub")}</p>
    <div class="her-fila"><label class="her-campo ancho"><span>${t("bal.veh")}</span>${bs.html}</label><label class="her-campo ancho"><span>${t("bal.blanco")}</span>${bb.html}</label></div>
    <div class="lab-zona" id="bal-zona"><div class="esqueleto" style="height:380px;border-radius:18px"></div></div></div>`;
  const raiz = cont.querySelector(".lab");
  raiz.addEventListener("change", (e) => {
    if (e.target.matches("[data-bal-q]")) { const id = bs.id(e.target.value); if (id) { B.id = id; B.p = 0; guardar("bal-v", id); e.target.blur(); pintarBal(true); } }
    if (e.target.matches("[data-bal-b]")) { const id = bb.id(e.target.value); if (id) { B.b = id; B.apunta = null; guardar("bal-b", id); e.target.blur(); pintarBal(true); } }
  });
  raiz.addEventListener("click", (e) => {
    const d = e.target.closest("[data-bal-d]");
    if (d) { B.d = Number(d.dataset.balD); guardar("bal-d", B.d); pintarBal(true); return; }
    const a = e.target.closest("[data-bal-a]");
    if (a) { B.ang = Number(a.dataset.balA); guardar("bal-a", B.ang); B.apunta = null; pintarBal(true); return; }
    if (e.target.closest("[data-bal-lento]")) { B.lento = !B.lento; guardar("bal-lento", B.lento); pintarBal(true); return; }
    if (e.target.closest("[data-bal-mapa]")) { B.mapa = !B.mapa; guardar("bal-mapa", B.mapa); pintarBal(true); return; }
    if (e.target.closest("[data-bal-dentro]")) { B.dentro = !B.dentro; guardar("bal-dentro", B.dentro); pintarBal(true); return; }
    if (e.target.closest("[data-bal-otra]")) { B.escena?.disparar(); return; }
    const q = e.target.closest("[data-bal-p]");
    if (q) { B.p = Number(q.dataset.balP); pintarBal(true); return; }
    const c = e.target.closest("[data-bal-cam]");
    if (c && B.escena) B.escena.camara(c.dataset.balCam);
  });
  await pintarBal();
}
async function pintarBal(mismaCamara) {
  const zona = document.getElementById("bal-zona");
  if (!zona) return;
  const id = B.id, bid = B.b;
  const [A, X] = await Promise.all([cargarArmamentoDe([id]), cargarBlindaje(), esperarDet()]);
  if (id !== B.id || bid !== B.b) return;
  const proys = proyectilesDe(A, id).slice(0, 6);
  if (!proys.length) { B.escena?.parar(); zona.innerHTML = `<div class="vacio"><p>${t("bal.sin")}</p></div>`; return; }
  if (!(B.p < proys.length)) B.p = 0;
  const todos = calcular(proys, B.d).map((r, i) => ({ ...r, col: COLORES[i % COLORES.length] }));
  const vb = D.porId.get(bid);
  const Ar = blindajeDe(vb, X[bid]);
  const M = modelo(Ar);
  const ang = (B.ang * Math.PI) / 180;
  // Dirección del proyectil al llegar (baja un poco por la curva)
  const caidaDe = (r) => { const p = r.pts, a = p[Math.max(0, p.length - 3)], b = p[p.length - 1]; return Math.atan2(a[1] - b[1], Math.max(0.01, b[0] - a[0])); };
  const dirDe = (r) => { const c = caidaDe(r); return [Math.cos(c), -Math.sin(c), 0]; };
  if (!B.apunta) B.apunta = rotY(M.apunta, ang);
  const impactoDe = (r, punto) => { const d = dirDe(r); return { d, imp: rayo(M, ang, suma(punto, d, -40), d) }; };
  const resDe = (r, punto) => { const { d, imp } = impactoDe(r, punto); return { d, imp, res: resultado(r, Ar, imp, d, B.d) }; };
  const camAnt = mismaCamara && B.escena ? B.escena.estado() : null;
  B.escena?.parar();
  const sel = todos[B.p];
  zona.innerHTML = `<div class="her-fila bal-ctrl">
      <div class="chips compactos" role="group" aria-label="${esc(t("bal.dist"))}">${[200, 500, 1000, 1500, 2000].map((d, i) => `<button class="chip ${d === B.d ? "activo" : ""}" style="--i:${i}" data-bal-d="${d}" aria-pressed="${d === B.d}">${num(d)} m</button>`).join("")}</div>
      <div class="chips compactos" role="group" aria-label="${esc(t("bal.angulo"))}">${ANGULOS.map((a, i) => `<button class="chip ${a === B.ang ? "activo" : ""}" style="--i:${i}" data-bal-a="${a}" aria-pressed="${a === B.ang}">${t(`bal.a${a}`)}</button>`).join("")}</div></div>
    <div class="bal-leyenda" role="group" aria-label="${esc(t("bal.proy"))}">${todos.map((r) => `<button class="bal-p ${r.i === B.p ? "" : "fuera"}" style="--c:var(${r.col})" data-bal-p="${r.i}" aria-pressed="${r.i === B.p}"><i></i>${esc(r.nom)}<small>${esc(r.tipo)}</small></button>`).join("")}</div>
    <div class="bal-escena"><canvas role="img" aria-label="${esc(t("bal.aria", { d: num(B.d), b: vb ? vb.n : "" }))}"></canvas>
      <div class="bal-cams"><button class="boton primario" data-bal-otra>${t("bal.otra")}</button><button class="boton" data-bal-cam="tirador">${t("bal.vcanon")}</button><button class="boton" data-bal-cam="tres">${t("bal.v34")}</button><button class="boton" data-bal-cam="lado">${t("bal.vlat")}</button><button class="boton" data-bal-cam="arriba">${t("bal.varriba")}</button>
        <button class="boton ${B.lento ? "activo" : ""}" data-bal-lento aria-pressed="${B.lento}">${t("bal.lenta")}</button><button class="boton ${B.mapa ? "activo" : ""}" data-bal-mapa aria-pressed="${B.mapa}">${t("bal.mapa")}</button><button class="boton ${B.dentro ? "activo" : ""}" data-bal-dentro aria-pressed="${B.dentro}">${t("bal.dentro")}</button></div>
      <span class="bal-escala">${t("bal.toca")}</span></div>
    <div class="bal-mapa-ley">${Object.entries({ tri: "bal.k.tri", mun: "bal.m.mun", comb: "bal.m.comb", motor: "bal.m.motor", cierre: "bal.m.cierre" }).map(([k, x]) => `<span><i class="redondo" style="--c:var(${COL_MOD[k]})"></i>${t(x)}</span>`).join("")}</div>
    ${B.mapa ? `<div class="bal-mapa-ley"><span><i style="--c:var(--ok)"></i>${t("bal.r.penetra")}</span><span><i style="--c:var(--evento)"></i>${t("bal.r.limite")}</span><span><i style="--c:var(--peligro)"></i>${t("bal.r.no")}</span><span><i style="--c:var(--info)"></i>${t("bal.r.rebote")}</span></div>` : ""}
    <div class="bal-res" aria-live="polite"></div>
    ${fichaBlanco(vb, Ar)}
    <h3 class="seccion-titulo">${t("bal.tabla", { d: num(B.d) })}</h3>
    <div class="ev-tabla-scroll"><table class="lab-tabla bal-tabla"><thead><tr><th>${t("bal.c.proy")}</th><th>${t("bal.c.t")}</th><th>${t("bal.c.vd")}</th><th>${t("bal.c.alza")}</th><th>${t("bal.c.pen")}</th><th>${t("bal.c.res")}</th></tr></thead>
      <tbody>${todos.map((r, i) => `<tr class="revela ${r.i === B.p ? "sel" : ""}" style="--i:${i}"><td><span class="bal-pt" style="--c:var(${r.col})"></span>${esc(r.nom)} <small>${esc(r.tipo)}</small></td><td>${n1(r.t, 2)} s</td><td>${num(Math.round(r.vd))} m/s</td><td>${n1(r.alza, 1)} mil</td><td>${r.pen == null ? "—" : `${num(Math.round(r.pen))} mm`}</td><td class="bal-celda-res" data-fila="${r.i}"></td></tr>`).join("")}</tbody></table></div>
    <p class="pen-nota">${t("bal.nota")}</p>`;
  const zonaTxt = (z) => t(`bal.z.${z}`);
  const fuenteTxt = (f) => t(`bal.f.${f}`);
  function pintarRes(punto, golpes = []) {
    const { res } = resDe(sel, punto);
    const caja = zona.querySelector(".bal-res");
    if (!caja) return;
    let det = "";
    if (res.tipo === "fallo") det = t("bal.fallo");
    else if (res.tipo === "sindatos") det = t("bal.sindatos");
    else {
      const ef = Math.round(res.efectivo), g = Math.round(res.grosor);
      det = `<span>${t("bal.zona")}: <b>${zonaTxt(res.zona)}</b></span><span>${t("bal.blind")}: <b>${num(g)} mm</b> <small>(${fuenteTxt(res.fuente)})</small></span>
        <span>${t("bal.ang")}: <b>${num(Math.round(res.angulo))}°</b>${res.cl === "hesh" || res.cl === "he" ? "" : ` → <b>${num(ef)} mm</b> ${t("bal.efect")}`}</span>
        <span>${esc(sel.nom)} ${t("bal.perfora")}: <b>${num(Math.round(res.pen))} mm</b></span>`;
    }
    const titulo = { penetra: t("bal.r.penetra"), limite: t("bal.r.limite"), no: t("bal.r.no"), rebote: t("bal.r.rebote"), fallo: t("bal.r.fallo"), sindatos: t("bal.r.sindatos") }[res.tipo];
    const extra = res.tipo === "penetra" ? t(res.cl === "aphe" ? "bal.x.aphe" : res.cl === "heat" ? "bal.x.heat" : res.cl === "hesh" || res.cl === "he" ? "bal.x.he" : "bal.x.ke", { mm: num(Math.round(res.sobra)) })
      : res.tipo === "no" ? t("bal.x.no", { mm: num(Math.round(res.falta)) }) : res.tipo === "rebote" ? t("bal.x.rebote", { g: num(REBOTE[res.cl]) }) : res.tipo === "limite" ? t("bal.x.limite") : "";
    let mods = "";
    if (golpes.length) {
      const tri = golpes.filter((m) => m.tipo === "tri"), total = (Ar.X.tri || []).length || 4, vivos = total - tri.length;
      const mun = golpes.some((m) => m.tipo === "mun");
      const nombres = [...new Set(golpes.map(nomMod))];
      const fin = mun ? t("bal.d.mun") : vivos < 2 ? t("bal.d.destruido") : tri.length ? t("bal.d.tri", { n: num(tri.length), t: num(total) }) : t("bal.d.mod");
      mods = `<div class="bal-golpes"><span>${t("bal.alcanza")}:</span>${nombres.map((x) => `<b>${esc(x)}</b>`).join("")}</div><p class="bal-fin">${fin}</p>`;
    } else if (res.tipo === "penetra" || res.tipo === "limite") mods = `<p class="bal-fin">${t("bal.d.nada")}</p>`;
    const avisos = [];
    if (res.zona && Ar.X.era?.includes(res.zona === "techo" ? "tt" : res.zona)) avisos.push(t("bal.aviso.era"));
    if (res.cl === "heat" && res.zona === "cl" && Ar.X.pant?.includes("cl")) avisos.push(t("bal.aviso.pant"));
    if ((res.tipo === "penetra" || res.tipo === "limite") && Ar.X.anti) avisos.push(t("bal.aviso.anti"));
    caja.className = `bal-res r-${res.tipo}`;
    caja.innerHTML = `<div class="bal-res-cab"><strong>${titulo}</strong><small>${t("bal.vuelo", { s: n1(sel.t, 2), v: num(Math.round(sel.vd)) })}</small></div><div class="bal-res-det">${det}</div>${extra ? `<p>${extra}</p>` : ""}${mods}${avisos.map((x) => `<p class="bal-aviso">${x}</p>`).join("")}`;
    // Lo mismo con cada proyectil del vehículo, en la tabla
    zona.querySelectorAll(".bal-celda-res").forEach((td) => {
      const r = todos[Number(td.dataset.fila)], x = resDe(r, punto).res;
      td.innerHTML = `<span class="bal-mini r-${x.tipo}">${{ penetra: t("bal.r.penetra"), limite: t("bal.r.limite"), no: t("bal.r.no"), rebote: t("bal.r.rebote"), fallo: t("bal.r.fallo"), sindatos: "—" }[x.tipo]}</span>`;
    });
  }
  B.escena = escena(zona.querySelector("canvas"), { M, ang, Ar, sel, resDe, camAnt, vb, tirador: D.porId.get(id), alCambiar: pintarRes });
}

const ROLES = ["driver", "gunner", "commander", "loader", "machine_gunner"];
const nomMod = (m) => (m.tipo === "tri" ? t(ROLES.includes(m.nombre) ? `bal.rol.${m.nombre}` : "bal.rol.otro") : t(`bal.m.${m.tipo}`));
const COL_MOD = { tri: "--info", mun: "--evento", motor: "--texto-3", trans: "--texto-3", comb: "--premium", cierre: "--texto-2" };
function fichaBlanco(v, Ar) {
  if (!v) return "";
  const X = Ar.X, si = (x) => (x ? t("bal.si") : t("bal.no"));
  const zonas = (zs) => (zs?.length ? zs.map((z) => t(`bal.z.${z === "tt" ? "techo" : z}`)).join(", ") : t("bal.no"));
  const celda = (z) => (Ar[z] ? `${num(Math.round(Ar[z][0]))} mm${Ar[z][2] === "rx" && Ar[z][1] !== Ar[z][0] ? ` <small>(${num(Math.round(Ar[z][1]))} ${t("bal.contraheat")})</small>` : ""}` : "—");
  const filas = [
    [t("bal.k.tri"), X.tri?.length ? `${num(X.tri.length)} · ${X.tri.map((r) => t(ROLES.includes(r) ? `bal.rol.${r}` : "bal.rol.otro")).join(", ")}` : "—"],
    [t("bal.k.mun"), X.mun ? `${num(X.mun)}${X.auto ? ` · ${t("bal.auto")}` : ""}` : "—"],
    [t("bal.k.motor"), X.cv ? `${num(X.cv)} ${t("bal.cv")}${X.turb ? ` · ${t("bal.turbina")}` : ""}${X.mot ? ` · ${esc(X.mot)}` : ""}` : "—"],
    [t("bal.k.masa"), X.m ? `${n1(X.m, 1)} t` : "—"],
    [t("bal.k.era"), zonas(X.era)], [t("bal.k.pant"), zonas(X.pant)], [t("bal.k.anti"), si(X.anti)], [t("bal.k.est"), si(X.est)], [t("bal.k.dep"), X.dep ? num(X.dep) : t("bal.no")],
  ];
  return `<details class="bal-ficha" open><summary>${t("bal.ficha", { n: esc(v.n) })}</summary>
    <div class="bal-ficha-in"><dl>${filas.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join("")}</dl>
    <table class="lab-tabla"><thead><tr><th></th><th>${t("bal.k.frente")}</th><th>${t("bal.k.lado")}</th><th>${t("bal.k.trasera")}</th></tr></thead>
    <tbody><tr><th>${t("bal.k.torreta")}</th><td>${celda("tf")}</td><td>${celda("tl")}</td><td>${celda("tr")}</td></tr><tr><th>${t("bal.k.casco")}</th><td>${celda("cf")}</td><td>${celda("cl")}</td><td>${celda("cr")}</td></tr></tbody></table></div>
    <p class="pen-nota">${t("bal.fichanota")}</p></details>`;
}

/* Escena 3D hecha a mano en un canvas: el blanco, el proyectil que llega y lo que pasa al impactar */
function escena(cv, o) {
  const { M, ang, sel } = o;
  const ctx = cv.getContext("2d");
  const s = M.s;
  const centro = [0, M.alto * 0.45, 0];
  const cam = o.camAnt || { yaw: -0.72, pitch: 0.3, r: 15 * s, girar: false };
  let W = 0, H = 0, dpr = 1, vivo = true, cols = {}, ultCol = 0;
  let disparo = null; // {t0, punto, d, imp, res, chispas}
  // Caras de todas las cajas en el mundo (ya giradas)
  const caras = [];
  const mods = M.mods.map((m) => ({ ...m, w: rotY(m.p, ang) }));
  for (const c of M.cajas) {
    const [x0, x1, y0, y1, z0, z1] = c.b;
    const v = (x, y, z) => rotY([x, y, z], ang);
    const def = [
      [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0], 0], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], 1],
      [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], 2], [[x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [0, 0, 1], 3],
      [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], 4],
    ];
    for (const [a, b, cc, dd, n, zi] of def) caras.push({ v: [a, b, cc, dd].map((p) => v(...p)), n: rotY(n, ang), zona: c.z ? c.z[zi] : null, techo: zi === 4, caja: c, zi });
  }
  function medir() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  const ro = new ResizeObserver(medir); ro.observe(cv); medir();
  if (!o.camAnt && W < 520) cam.r = 13 * s;
  const F = () => Math.min(W * 0.95, H * 1.5);
  function base() {
    return { cy: Math.cos(cam.yaw), sy: Math.sin(cam.yaw), cp: Math.cos(cam.pitch), sp: Math.sin(cam.pitch) };
  }
  function proy([x, y, z]) {
    const { cy, sy, cp, sp } = base();
    const px = x - centro[0], py = y - centro[1], pz = z - centro[2];
    const x1 = px * cy - pz * sy, z1 = px * sy + pz * cy;
    const y2 = py * cp - z1 * sp, z2 = py * sp + z1 * cp;
    const prof = cam.r - z2;
    if (prof < 0.5) return null;
    const f = F() / prof;
    return [W / 2 + x1 * f, H * 0.56 - y2 * f, prof];
  }
  // Rayo de la cámara por un punto de la pantalla (lo inverso de proy)
  function rayoPantalla(sx, sy2) {
    const { cy, sy, cp, sp } = base();
    const aCam = (x1, y2, z2) => { const py = y2 * cp + z2 * sp, z1 = -y2 * sp + z2 * cp; return [x1 * cy + z1 * sy + centro[0], py + centro[1], -x1 * sy + z1 * cy + centro[2]]; };
    const f = F();
    const o0 = aCam(0, 0, cam.r);
    const p1 = aCam((sx - W / 2) / f, (H * 0.56 - sy2) / f, cam.r - 1);
    return [o0, unit(resta(p1, o0))];
  }
  function poli(ps) { ctx.beginPath(); ps.forEach((p, k) => (k ? ctx.lineTo : ctx.moveTo).call(ctx, p[0], p[1])); ctx.closePath(); }
  // Color de cada cara según el resultado de ese proyectil en ella (vista «dónde penetra»)
  const colRes = { penetra: "--ok", limite: "--evento", no: "--peligro", rebote: "--info", sindatos: "--texto-3" };
  const resCara = new Map();
  function resultadoCara(c) {
    if (!c.zona) return null;
    if (!resCara.has(c)) {
      const cen = c.v.reduce((a, p) => suma(a, p, 0.25), [0, 0, 0]);
      const r = o.resDe(sel, cen);
      resCara.set(c, r.imp && r.imp.caja === c.caja ? r.res.tipo : null);
    }
    return resCara.get(c);
  }
  const luz = unit([-0.5, 0.85, 0.35]);
  function dibujarVehiculo(alfa) {
    const lista = caras.map((c) => ({ c, ps: c.v.map(proy) })).filter((x) => x.ps.every(Boolean));
    lista.forEach((x) => (x.prof = x.ps.reduce((a, p) => a + p[2], 0) / 4));
    lista.sort((a, b) => b.prof - a.prof);
    const camDir = (() => { const [o0] = rayoPantalla(W / 2, H * 0.56); return unit(resta(o0, centro)); })();
    for (const { c, ps } of lista) {
      const mira = pesc(c.n, camDir) > 0;
      if (!mira && alfa >= 1) continue;
      const k = 0.45 + 0.55 * Math.max(0, pesc(c.n, luz));
      const tono = { era: [118, 112, 80], faldon: [70, 80, 58], deposito: [64, 70, 52] }[c.caja.n];
      let fill = tono ? `rgb(${tono[0] * k + 12},${tono[1] * k + 12},${tono[2] * k + 10})` : c.caja.n === "oruga" ? `rgb(${30 * k + 12},${30 * k + 12},${28 * k + 12})` : c.caja.n === "canon" ? `rgb(${70 * k},${78 * k},${58 * k})` : `rgb(${92 * k + 14},${104 * k + 14},${72 * k + 10})`;
      let mapa = null;
      if (B.mapa && mira) { const r = resultadoCara(c); if (r) mapa = cols[colRes[r]]; }
      poli(ps);
      ctx.globalAlpha = alfa; ctx.fillStyle = fill; ctx.fill();
      if (mapa) { ctx.globalAlpha = alfa * (0.35 + 0.35 * k); ctx.fillStyle = mapa; ctx.fill(); }
      ctx.globalAlpha = Math.min(1, alfa + 0.25); ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.lineWidth = 1; ctx.stroke();
      // Ruedas en la cara de fuera de cada oruga
      if (c.caja.ext === c.zi && mira) {
        const [x0, x1, y0, y1, z0, z1] = c.caja.b, zc = c.zi === 2 ? z0 - 0.01 : z1 + 0.01, rr = (y1 - y0) * 0.36, nr = Math.max(4, Math.round((x1 - x0) / (rr * 2.3)));
        for (let i = 0; i < nr; i++) {
          const xc = x0 + rr * 1.15 + (i * (x1 - x0 - rr * 2.3)) / Math.max(1, nr - 1);
          const pr = Array.from({ length: 14 }, (_, k) => proy(rotY([xc + Math.cos((k / 14) * 6.283) * rr, y0 + rr * 1.1 + Math.sin((k / 14) * 6.283) * rr, zc], ang)));
          if (!pr.every(Boolean)) continue;
          poli(pr); ctx.fillStyle = `rgb(${50 * k + 20},${54 * k + 20},${46 * k + 18})`; ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  function dibujarModulos(vis, fase) {
    const lista = mods.map((m) => ({ m, p: proy(m.w) })).filter((x) => x.p).sort((a, b) => b.p[2] - a.p[2]);
    for (const { m, p } of lista) {
      const tg = disparo?.golpes.get(m), tocado = tg != null && fase >= tg;
      const r = Math.max(2, (m.r * F()) / p[2]) * (m.tipo === "mun" ? 1 : 0.8);
      const col = tocado ? cols["--peligro"] : cols[COL_MOD[m.tipo]] || "#999";
      ctx.globalAlpha = vis * (tocado ? 1 : 0.75);
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.stroke();
      if (tocado) {
        const e = Math.min(1, (fase - tg) / 0.5);
        ctx.beginPath(); ctx.arc(p[0], p[1], r + 3 + e * 10, 0, 7); ctx.strokeStyle = cols["--peligro"]; ctx.globalAlpha = 1 - e; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // Nombres de lo alcanzado (uno por tipo para no tapar la escena)
    if (disparo && fase > 0) {
      const vistos = new Set();
      for (const { m } of lista) {
        const tg = disparo.golpes.get(m); if (tg == null || fase < tg + 0.1) continue;
        const nombre = nomMod(m); if (vistos.has(nombre)) continue;
        texto(nombre, suma(disparo.imp.p, [0, 1, 0], 1.8 * s), cols["--peligro"], 12, 18 + vistos.size * 15);
        vistos.add(nombre);
      }
    }
  }
  function linea3(a, b, color, ancho, alfa = 1) {
    const p = proy(a), q = proy(b); if (!p || !q) return;
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.strokeStyle = color; ctx.lineWidth = ancho; ctx.globalAlpha = alfa; ctx.stroke(); ctx.globalAlpha = 1;
  }
  function punto3(a, r, color, brillo = 0) {
    const p = proy(a); if (!p) return;
    ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.8, (r * F()) / p[2]), 0, 7); ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = brillo; ctx.fill(); ctx.shadowBlur = 0;
  }
  function texto(s2, pos, color, tam = 12, dy = 0) {
    const p = proy(pos); if (!p) return;
    ctx.font = `700 ${tam}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.strokeText(s2, p[0], p[1] + dy); ctx.fillStyle = color; ctx.fillText(s2, p[0], p[1] + dy);
  }
  // Semilla fija por disparo para que las esquirlas no cambien en cada fotograma
  function aleatorio(semilla) { let x = semilla; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
  function cono(d, angMax, n, rnd) {
    const a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = unit([d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]]);
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    return Array.from({ length: n }, () => {
      const th = Math.sqrt(rnd()) * angMax, ph = rnd() * Math.PI * 2;
      return unit(suma(suma(d, u, Math.tan(th) * Math.cos(ph)), w, Math.tan(th) * Math.sin(ph)));
    });
  }
  function disparar(punto = B.apunta) {
    const r = o.resDe(sel, punto);
    const rnd = aleatorio(Math.floor(punto[0] * 997 + punto[1] * 131 + punto[2] * 71 + B.p * 13 + 7) % 2147483646 + 1);
    const cl = r.res.cl;
    let frag = [];
    if (r.res.tipo === "penetra" || r.res.tipo === "limite") {
      // Hacia dentro: la flecha y los perforantes siguen su camino; la carga hueca hace un chorro estrecho
      const fuerza = Math.min(1, (r.res.sobra || 20) / Math.max(60, r.res.pen * 0.5));
      const num0 = r.res.tipo === "limite" ? 8 : Math.round(14 + fuerza * 26);
      const ancho = cl === "heat" ? 0.12 : cl === "flecha" ? 0.3 : cl === "he" || cl === "hesh" ? 0.9 : 0.42;
      frag = cono(r.d, ancho, num0, rnd).map((v) => ({ v, l: (1.2 + rnd() * 2.6) * s * (0.6 + fuerza * 0.6), c: rnd() }));
      if (cl === "aphe") frag = frag.concat(cono(r.d, Math.PI * 0.95, 34, rnd).map((v) => ({ v, l: (0.6 + rnd() * 1.4) * s, c: rnd(), retraso: 0.18, desde: 1.1 * s })));
      if (cl === "hesh") frag = cono(r.d, 0.7, 26, rnd).map((v) => ({ v, l: (0.4 + rnd() * 1.1) * s, c: rnd(), desde: -0.05 }));
      // El proyectil (o el chorro) sigue hacia dentro
      if (cl !== "hesh" && cl !== "he") frag.push({ v: r.d, l: Math.min(M.L * 1.1, (1.6 + fuerza * 3) * s), c: 0.9, nucleo: true });
      // Con forro antiesquirlas salen menos y en un cono más cerrado
      if (o.Ar.X.anti) frag = frag.filter((f, i) => f.nucleo || i % 5 > 1).map((f) => (f.nucleo ? f : { ...f, v: unit(suma(f.v, r.d, 0.8)) }));
    }
    // Módulos que tocan las esquirlas (distancia del módulo a cada trozo)
    const golpes = new Map();
    if (r.imp) for (const fr of frag) {
      const ori = suma(r.imp.p, r.d, fr.desde ?? 0.05), fin = suma(ori, fr.v, fr.l);
      for (const m of mods) {
        const ab = resta(fin, ori), am = resta(m.w, ori), k = Math.max(0, Math.min(1, pesc(am, ab) / Math.max(1e-6, pesc(ab, ab))));
        if (Math.hypot(...resta(m.w, suma(ori, ab, k))) < m.r) { const tg = (fr.retraso || 0) + 0.45 * k; if (!golpes.has(m) || golpes.get(m) > tg) golpes.set(m, tg); }
      }
    }
    const chispas = cono(r.imp ? r.imp.n : [-1, 0, 0], 1.2, 16, rnd).map((v) => ({ v, l: (0.3 + rnd() * 0.9) * s }));
    disparo = { t0: performance.now(), punto, ...r, frag, chispas, golpes };
    B.apunta = punto;
    resCara.clear();
    o.alCambiar(punto, [...golpes.keys()]);
  }
  function dibujar(ahora) {
    if (!vivo) return;
    if (!cv.isConnected) { parar(); return; }
    if (!ultCol || ahora - ultCol > 1000) { ultCol = ahora || 1; cols = Object.fromEntries(["--superficie", "--superficie-2", "--fondo-2", "--borde-2", "--texto-2", "--texto-3", "--texto", "--ok", "--evento", "--peligro", "--info", ...COLORES].map((k) => [k, css(k)])); resCara.clear(); }
    if (cam.girar && !reducido()) cam.yaw += 0.003;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, cols["--fondo-2"]); grad.addColorStop(1, cols["--superficie"]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    // Suelo y la línea por la que llega el disparo (desde el tirador)
    ctx.beginPath(); ctx.strokeStyle = cols["--borde-2"]; ctx.lineWidth = 1;
    const g = 12 * s;
    for (let x = -g; x <= g + 0.01; x += 2 * s) { const a = proy([x, 0, -g]), b = proy([x, 0, g]); if (a && b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } }
    for (let z = -g; z <= g + 0.01; z += 2 * s) { const a = proy([-g, 0, z]), b = proy([g, 0, z]); if (a && b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } }
    ctx.stroke();
    ctx.setLineDash([6, 6]); linea3([-g * 1.6, 0.02, 0], [-M.L * 0.75, 0.02, 0], cols["--acento"], 1.5, 0.7); ctx.setLineDash([]);
    texto(t("bal.desde", { n: o.tirador ? o.tirador.n : "", d: num(B.d) }), [-g * 1.15, 0.05, 0], cols["--texto-2"], 11, -6);
    // Sombra
    const sh = [[-M.L * 0.55, 0, -M.W * 0.55], [M.L * 0.55, 0, -M.W * 0.55], [M.L * 0.55, 0, M.W * 0.55], [-M.L * 0.55, 0, M.W * 0.55]].map((p) => proy(rotY(p, ang)));
    if (sh.every(Boolean)) { poli(sh); ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fill(); }
    const vel = B.lento ? 0.25 : 1;
    const tt = disparo ? ((ahora - disparo.t0) / 1000) * vel : 99;
    const vuelo = Math.max(0.35, Math.min(1.1, sel.t)) ;
    const fase = reducido() ? 99 : tt - vuelo; // segundos desde el impacto
    const dentro = disparo && fase > 0 && (disparo.res.tipo === "penetra" || disparo.res.tipo === "limite");
    const alfa = B.dentro ? 0.34 : dentro ? Math.max(0.34, 1 - fase * 2.2) : 1;
    dibujarVehiculo(alfa);
    if (B.dentro || dentro) dibujarModulos(B.dentro ? 1 : Math.min(1, fase * 2.5), disparo && fase > 0 ? fase : -1);
    if (disparo) {
      const { d, imp, res } = disparo;
      const fin = imp ? imp.p : suma(disparo.punto, d, 0);
      const col = cols[sel.col] || cols["--acento"];
      const inicio = suma(fin, d, -60 * s);
      if (fase < 0) {
        // El proyectil llega con su estela
        const f = Math.max(0, tt / vuelo), cab = suma(inicio, d, 60 * s * f), cola = suma(cab, d, -Math.min(8 * s, 60 * s * f));
        linea3(cola, cab, col, 3, 0.85); punto3(cab, 0.09 * s, "#fff", 18);
      } else {
        const e = Math.min(1, fase / 0.25);
        if (res.tipo === "fallo") {
          const cab = suma(fin, d, 60 * s * Math.min(1, fase)); linea3(suma(cab, d, -8 * s), cab, col, 3, 0.8 * (1 - Math.min(1, fase)));
        }
        if (imp && fase < 0.6) { punto3(imp.p, (0.25 + e * 0.9) * s, "rgba(255,220,140,.9)", 30); }
        if (imp && res.tipo === "rebote") {
          const rd = unit(suma(d, imp.n, -2 * pesc(d, imp.n)));
          const cab = suma(imp.p, rd, Math.min(1.4, fase) * 30 * s);
          linea3(imp.p, cab, col, 2.5, Math.max(0, 1 - fase / 1.6)); if (fase < 1.4) punto3(cab, 0.08 * s, "#fff", 14);
        }
        if (imp && (res.tipo === "no" || res.tipo === "rebote" || res.tipo === "sindatos")) {
          for (const c of disparo.chispas) linea3(suma(imp.p, c.v, c.l * e * 0.3), suma(imp.p, c.v, c.l * e), "#ffc061", 1.6, Math.max(0, 1 - fase / 0.9));
        }
        if (imp && dentro) {
          // Esquirlas y metralla dentro del vehículo (se ve a través del blindaje)
          for (const fr of disparo.frag) {
            const ft = fase - (fr.retraso || 0); if (ft <= 0) continue;
            const ori = suma(imp.p, d, fr.desde ?? 0.05);
            const k = Math.min(1, ft / 0.45), a = Math.max(0, 1 - Math.max(0, ft - 0.9) / 1.2);
            const colF = fr.c > 0.6 ? "#ffd27a" : fr.c > 0.3 ? "#ff8a3d" : "#ff4d3a";
            linea3(suma(ori, fr.v, fr.l * k * 0.5), suma(ori, fr.v, fr.l * k), colF, 1.8, a);
          }
          if (res.cl === "aphe" && fase > 0.18 && fase < 1.2) punto3(suma(imp.p, d, 1.1 * s), (0.2 + (fase - 0.18) * 1.6) * s, "rgba(255,150,60,.55)", 40);
          if (fase < 1.6) texto(t(res.tipo === "limite" ? "bal.r.limite" : "bal.r.penetra"), suma(imp.p, [0, 1, 0], 1.8 * s), cols["--ok"], 15);
        } else if (imp && fase < 2.2 && res.tipo !== "fallo") {
          texto(t(`bal.r.${res.tipo}`), suma(imp.p, [0, 1, 0], 1.2 * s), cols[res.tipo === "rebote" ? "--info" : "--peligro"] || "#fff", 15);
        }
      }
      // Marca del punto al que se apunta
      if (fase > 2.6 || fase < 0) { const p = proy(disparo.punto); if (p) { ctx.beginPath(); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.arc(p[0], p[1], 7, 0, 7); ctx.moveTo(p[0] - 11, p[1]); ctx.lineTo(p[0] - 4, p[1]); ctx.moveTo(p[0] + 4, p[1]); ctx.lineTo(p[0] + 11, p[1]); ctx.stroke(); } }
    }
    requestAnimationFrame(dibujar);
  }
  // Arrastrar gira (con ratón también sube o baja la cámara); rueda o dos dedos acercan; tocar sin arrastrar dispara ahí
  const ptrs = new Map();
  let pinza = 0, movido = 0, ini = null;
  cv.addEventListener("pointerdown", (e) => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); cam.girar = false; movido = 0; ini = [e.clientX, e.clientY]; });
  cv.addEventListener("pointermove", (e) => {
    const a = ptrs.get(e.pointerId); if (!a) return;
    if (ptrs.size === 2) {
      const [p, q] = [...ptrs.values()], d0 = Math.hypot(p[0] - q[0], p[1] - q[1]);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      const [p2, q2] = [...ptrs.values()], d1 = Math.hypot(p2[0] - q2[0], p2[1] - q2[1]);
      if (pinza && d0) cam.r = Math.min(45 * s, Math.max(6 * s, cam.r * (d0 / d1)));
      pinza = 1; movido = 99; return;
    }
    if (ini && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) > 6) movido = 99;
    if (movido) {
      cam.yaw += (e.clientX - a[0]) * 0.008;
      if (e.pointerType === "mouse") cam.pitch = Math.min(1.45, Math.max(-0.05, cam.pitch + (e.clientY - a[1]) * 0.006));
    }
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  });
  const soltar = (e) => {
    const era = ptrs.has(e.pointerId) && ptrs.size === 1 && !movido && e.type === "pointerup";
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinza = 0;
    if (era) {
      const rc = cv.getBoundingClientRect();
      const [o0, dir] = rayoPantalla(e.clientX - rc.left, e.clientY - rc.top);
      const imp = rayo(M, ang, o0, dir);
      if (imp) disparar(imp.p);
    }
  };
  cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
  cv.addEventListener("wheel", (e) => { e.preventDefault(); cam.r = Math.min(45 * s, Math.max(6 * s, cam.r * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  const vistas = { tirador: [-Math.PI / 2, 0.1, 13], tres: [-0.72, 0.3, 15], lado: [0, 0.12, 15], arriba: [-Math.PI / 2, 1.35, 17] };
  function camara(k) {
    const [y, p, r] = vistas[k]; const a0 = { ...cam }, t1 = performance.now();
    cam.girar = false;
    const paso = (ahora) => {
      const f = reducido() ? 1 : Math.min(1, (ahora - t1) / 600), e = 1 - (1 - f) ** 3;
      cam.yaw = a0.yaw + (y - a0.yaw) * e; cam.pitch = a0.pitch + (p - a0.pitch) * e; cam.r = a0.r + (r * s - a0.r) * e;
      if (f < 1 && vivo) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
  function parar() { vivo = false; ro.disconnect(); }
  requestAnimationFrame(dibujar);
  disparar(B.apunta);
  return { parar, camara, disparar: () => disparar(B.apunta), estado: () => ({ ...cam }) };
}

/* ---------------------------------------------------------------------- */
/* AVIONES: potencia o empuje según la altura y datos cara a cara          */
/* ---------------------------------------------------------------------- */
const AV = { ids: leer("avi-ids", []) };
const ALT_ESC = 8500; // por encima del último punto del archivo, la potencia baja con la densidad del aire
function valorEn(curva, h) {
  if (h <= curva[0][0]) return curva[0][1];
  for (let i = 0; i < curva.length - 1; i++) {
    const [a, pa] = curva[i], [b, pb] = curva[i + 1];
    if (h <= b) return pa + (pb - pa) * ((h - a) / Math.max(1, b - a));
  }
  const [u, pu] = curva[curva.length - 1];
  return pu * Math.exp(-(h - u) / ALT_ESC);
}
async function aviones(cont) {
  const AVD = (AV.datos ||= (await cargarJSON("datos/aviones.json").catch(() => ({ v: {} }))).v);
  AV.ids = AV.ids.filter((id) => AVD[id] && D.porId.get(id));
  if (!AV.ids.length) AV.ids = [["spitfire_mk1", "bf-109f-4"], ["spitfire_mk5b_notrop", "bf-109f-4"]].map((p) => p.filter((x) => AVD[x] && D.porId.get(x))).find((p) => p.length === 2) || Object.keys(AVD).filter((x) => D.porId.get(x)).slice(0, 2);
  const bs = buscador(["aviacion"], "", "data-avi-q");
  const pintar = () => {
    const raiz = cont.querySelector(".lab");
    raiz.querySelector("#avi-zona").innerHTML = zonaAviones(AVD);
    raiz.querySelectorAll(".avi-sel").forEach((x) => (x.innerHTML = AV.ids.map((id, i) => { const v = D.porId.get(id); return `<span class="chip activo avi-chip" style="--c:var(${COLORES[i]})"><i></i>${bandera(v.p)}${esc(v.n)}<button class="avi-x" data-avi-x="${esc(id)}" aria-label="${esc(t("avi.quitar"))}: ${esc(v.n)}">×</button></span>`; }).join("")));
    raiz.querySelector("[data-avi-q]").hidden = AV.ids.length >= 3;
  };
  cont.innerHTML = `<div class="lab"><p class="nov-nota">${t("avi.sub")}</p>
    <div class="her-fila"><div class="chips avi-sel"></div><label class="her-campo ancho"><span>${t("avi.anadir")}</span>${bs.html}</label></div>
    <div id="avi-zona"></div></div>`;
  const raiz = cont.querySelector(".lab");
  raiz.addEventListener("change", (e) => {
    if (!e.target.matches("[data-avi-q]")) return;
    const id = bs.id(e.target.value);
    if (!id) return;
    e.target.value = "";
    if (!AVD[id]) { G.aviso?.(t("avi.sin")); return; }
    if (!AV.ids.includes(id)) AV.ids = [...AV.ids, id].slice(-3);
    guardar("avi-ids", AV.ids); pintar();
  });
  raiz.addEventListener("click", (e) => {
    const x = e.target.closest("[data-avi-x]");
    if (x) { AV.ids = AV.ids.filter((i) => i !== x.dataset.aviX); guardar("avi-ids", AV.ids); pintar(); return; }
  });
  pintar();
}
function zonaAviones(AVD) {
  if (!AV.ids.length) return `<div class="vacio"><p>${t("avi.vacio")}</p></div>`;
  const av = AV.ids.map((id, i) => { const r = AVD[id]; return { id, v: D.porId.get(id), r, col: COLORES[i], reactor: r[0] === "r" }; });
  const hayReactor = av.some((a) => a.reactor), todosHelice = !hayReactor;
  const hMax = hayReactor ? 14000 : 10000;
  // Potencia por tonelada (todos de hélice) o empuje por peso (si hay algún reactor)
  const valor = (a, h) => {
    const r = a.r;
    const bruto = valorEn(r[10], h);
    if (todosHelice) return bruto / (r[2] / 1000);
    return (a.reactor ? bruto : bruto * 0.54) / r[2];
  };
  const alts = Array.from({ length: 57 }, (_, i) => (hMax * i) / 56);
  const series = av.map((a) => alts.map((h) => valor(a, h)));
  const vMax = Math.max(...series.flat()) * 1.08 || 1;
  const Wc = 640, Hc = 300, m = { i: 54, d: 14, a: 26, b: 34 };
  const X = (h) => m.i + (h / hMax) * (Wc - m.i - m.d), Y = (v) => Hc - m.b - (v / vMax) * (Hc - m.a - m.b);
  const pasoY = vMax / 4;
  const ejeY = [0, 1, 2, 3, 4].map((k) => { const v = k * pasoY; return `<line x1="${m.i}" x2="${Wc - m.d}" y1="${Y(v)}" y2="${Y(v)}" class="eje"/><text x="${m.i - 6}" y="${Y(v) + 4}" text-anchor="end">${todosHelice ? Math.round(v) : n1(v, 2)}</text>`; }).join("");
  const ejeX = Array.from({ length: hMax / 2000 + 1 }, (_, k) => k * 2000).map((h) => `<text x="${X(h)}" y="${Hc - m.b + 18}" text-anchor="middle">${num(h)}</text>`).join("");
  const lineas = series.map((s, i) => `<path class="avi-linea" style="--c:var(${av[i].col}); --i:${i}" d="${s.map((v, k) => `${k ? "L" : "M"}${X(alts[k]).toFixed(1)},${Y(v).toFixed(1)}`).join("")}" pathLength="1"/>`).join("");
  const unidad = todosHelice ? t("avi.ucvt") : t("avi.ukgf");
  // Tabla cara a cara: el mejor de cada fila resaltado
  const carga = (r) => (r[5] ? r[2] / r[5] : null);
  const filas = [
    ["avi.r.br", (a) => a.v.br[1], (x) => brTxt(x), 0],
    ["avi.r.masa", (a) => a.r[2], (x) => `${num(Math.round(x))} kg`, -1],
    ["avi.r.carga", (a) => carga(a.r), (x) => `${num(Math.round(x))} kg/m²`, -1, "avi.carga.ayuda"],
    [todosHelice ? "avi.r.ppeso" : "avi.r.epeso", (a) => valor(a, 0), (x) => `${todosHelice ? num(Math.round(x)) : n1(x, 2)} ${unidad}`, 1],
    [hayReactor ? "avi.r.emp" : "avi.r.pot", (a) => valorEn(a.r[10], 0), (x, a) => `${num(Math.round(x))} ${a.reactor ? "kgf" : "CV"}`, 0],
    ["avi.r.vs", (a) => a.r[7], (x) => `${num(x)} km/h`, 1],
    ["avi.r.va", (a) => a.r[8], (x) => `${num(x)} km/h`, 1],
    ["avi.r.vne", (a) => a.r[9], (x) => `${num(x)} km/h`, 1],
    ["avi.r.ala", (a) => a.r[5], (x) => `${n1(x, 1)} m²`, 0],
    ["avi.r.env", (a) => a.r[6], (x) => `${n1(x, 2)} m`, 0],
    ["avi.r.comb", (a) => a.r[4], (x) => `${num(Math.round(x))} kg`, 0],
    ["avi.r.mot", (a) => a.r[1], (x) => num(x), 0],
  ];
  const tabla = filas.map(([k, f, fmt, mejor, ayuda]) => {
    const vals = av.map((a) => f(a));
    const ok = vals.filter((x) => x != null);
    const best = mejor && av.length > 1 && ok.length > 1 ? (mejor > 0 ? Math.max(...ok) : Math.min(...ok)) : null;
    const max = Math.max(...ok.map(Math.abs), 1e-9);
    return `<tr><th scope="row">${t(k)}${ayuda ? `<small>${t(ayuda)}</small>` : ""}</th>${vals.map((x, i) => `<td class="${best != null && x === best ? "mejor" : ""}">${x == null ? "—" : `${fmt(x, av[i])}<span class="avi-barra" style="--c:var(${av[i].col}); --w:${Math.round((Math.abs(x) / max) * 100)}"></span>`}</td>`).join("")}</tr>`;
  }).join("");
  return `<h3 class="seccion-titulo">${t(todosHelice ? "avi.pot" : "avi.emp")}</h3>
    ${hayReactor && av.some((a) => !a.reactor) ? `<p class="pen-nota">${t("avi.mixto")}</p>` : ""}
    <div class="avi-graf"><svg viewBox="0 0 ${Wc} ${Hc}" role="img" aria-label="${esc(t(todosHelice ? "avi.pot" : "avi.emp"))}">${ejeY}${ejeX}
      <text x="${(Wc + m.i) / 2}" y="${Hc - 4}" text-anchor="middle" class="tit">${t("avi.alt")}</text><text x="${m.i - 6}" y="12" text-anchor="end" class="tit">${unidad}</text>${lineas}
      <line class="avi-cursor" x1="0" x2="0" y1="${m.a}" y2="${Hc - m.b}" hidden/></svg>
      <div class="avi-info" hidden></div></div>
    <div class="ev-tabla-scroll"><table class="lab-tabla avi-tabla"><thead><tr><th></th>${av.map((a) => `<th scope="col"><span class="avi-pt" style="--c:var(${a.col})"></span>${bandera(a.v.p)}${esc(a.v.n)}</th>`).join("")}</tr></thead><tbody>${tabla}</tbody></table></div>
    <p class="pen-nota">${t("avi.nota")}</p>`;
}
// Cursor sobre la gráfica de aviones: valores a esa altura
document.addEventListener("pointermove", (e) => {
  const g = e.target.closest?.(".avi-graf");
  if (!g || !AV.datos) return;
  const svg = g.querySelector("svg"), r = svg.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * 640;
  const av = AV.ids.map((id) => ({ v: D.porId.get(id), r: AV.datos[id] })).filter((a) => a.r && a.v);
  const hayReactor = av.some((a) => a.r[0] === "r"), hMax = hayReactor ? 14000 : 10000;
  const h = Math.max(0, Math.min(hMax, ((x - 54) / (640 - 54 - 14)) * hMax));
  const cur = svg.querySelector(".avi-cursor"), info = g.querySelector(".avi-info");
  cur.hidden = false; cur.setAttribute("x1", 54 + (h / hMax) * 572); cur.setAttribute("x2", 54 + (h / hMax) * 572);
  info.hidden = false;
  info.innerHTML = `<b>${num(Math.round(h / 100) * 100)} m</b>${av.map((a, i) => { const b = valorEn(a.r[10], h); return `<span style="--c:var(${COLORES[i]})"><i></i>${esc(a.v.n)}: ${num(Math.round(b))} ${a.r[0] === "r" ? "kgf" : "CV"}</span>`; }).join("")}`;
});

return { balistica, aviones };
}
