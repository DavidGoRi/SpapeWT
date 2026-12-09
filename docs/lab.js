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
function buscador(cats, id, attr, extra = "", sufijo = "") {
  const lista = D.vehiculos.filter((v) => cats.includes(v.c));
  const v = D.porId.get(id);
  const dl = `dl-${attr}${sufijo ? `-${sufijo}` : ""}`;
  return { html: `<input type="search" class="lab-q" list="${dl}" ${attr} value="${v ? esc(etiquetaVeh(v)) : ""}" placeholder="${esc(t("bal.buscar"))}" aria-label="${esc(t("bal.veh"))}" ${extra} autocomplete="off">
    ${document.getElementById(dl) ? "" : `<datalist id="${dl}">${lista.map((x) => `<option value="${esc(etiquetaVeh(x))}"></option>`).join("")}</datalist>`}`,
  id: (texto) => (lista.find((x) => etiquetaVeh(x) === texto) || lista.find((x) => x.n.toLowerCase() === String(texto).trim().toLowerCase()))?.id };
}

/* ---------------------------------------------------------------------- */
/* BALÍSTICA: disparo contra un blanco en 3D con su blindaje              */
/* ---------------------------------------------------------------------- */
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

/* Disparo contra el blanco: modelo 3D de cada vehículo (tanque, avión o barco) hecho con sus medidas y módulos reales
   del datamine. La forma exacta no se publica: el modelo se construye con piezas aproximadas a partir de esas medidas. */
const CATS = {
  tanques: { veh: ["tierra"], blanco: ["tierra"], archivo: "datos/blindaje.json", dist: [200, 500, 1000, 1500, 2000], ang: [0, 30, 45, 90, 180], def: [["germ_leopard_2a6", "us_m1a2_abrams"], ["ussr_t_80u", "ussr_t_72b3"]] },
  aviones: { veh: ["aviacion"], blanco: ["aviacion"], archivo: "datos/blindaje-aviones.json", dist: [100, 200, 300, 500, 800], ang: [180, 150, 90, 30, 0], def: [["spitfire_mk1", "bf-109f-4"], ["bf-109f-4", "spitfire_mk1"]] },
  barcos: { veh: ["flota", "costera"], blanco: ["flota", "costera"], archivo: "datos/blindaje-barcos.json", dist: [500, 1000, 2000, 4000, 8000], ang: [90, 60, 30, 0, 180], def: [["us_destroyer_fletcher"], ["uk_cruiser_leander", "us_destroyer_fletcher"]] },
};
const B = {
  cat: CATS[leer("bal-cat", "tanques")] ? leer("bal-cat", "tanques") : "tanques", p: 0, apunta: null,
  lento: leer("bal-lento", false), mapa: leer("bal-mapa", true), dentro: leer("bal-dentro", false),
};
const estadoCat = () => {
  const c = B.cat, C = CATS[c];
  B.id = leer(`bal-v-${c}`, ""); B.b = leer(`bal-b-${c}`, "");
  B.d = leer(`bal-d-${c}`, C.dist[2]); if (!C.dist.includes(B.d)) B.d = C.dist[2];
  B.ang = leer(`bal-a-${c}`, C.ang[0]); if (!C.ang.includes(B.ang)) B.ang = C.ang[0];
};
estadoCat();
const promArch = {};
const cargarDatos = (c) => (promArch[c] ||= cargarJSON(CATS[c].archivo, false).then((d) => d.v || {}).catch(() => ({})));
// Qué tipo de proyectil es (con el nombre en inglés y, si no, el que se enseña)
function claseProy(p) {
  const s = `${p.te || ""} ${p.tipo || ""}`.toUpperCase();
  if (/APFSDS|FSDS/.test(s)) return "flecha";
  if (/HESH|HEP\b/.test(s)) return "hesh";
  if (/HEAT|ATGM|CUMUL|CARGA HUECA/.test(s)) return "heat";
  if (/APDS|APCR|HVAP|SUBCAL/.test(s)) return "sub";
  if (/\bAP|SAP|PERFORANTE/.test(s)) return p.exp > 0 ? "aphe" : "ap";
  if (/\bHE|EXPLOSIV|FRAG|MINE/.test(s)) return "he";
  return p.exp > 0 ? "aphe" : "ap";
}
// A partir de qué ángulo (respecto a la perpendicular de la placa) rebota: valores orientativos de cada tipo
const REBOTE = { flecha: 78, sub: 74, ap: 70, aphe: 70, heat: 80, hesh: 80, he: 90 };

/* ---------- Geometría: sólidos convexos (caras con normal hacia fuera) ---------- */
const rotY = ([x, y, z], a) => [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)];
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const pesc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pvec = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function solido(polis, info) {
  const todos = polis.flat(), c = todos.reduce((a, p) => suma(a, p, 1 / todos.length), [0, 0, 0]);
  const caras = polis.map((v) => {
    let n = [0, 0, 0];
    for (let i = 0; i < v.length; i++) n = suma(n, pvec(v[i], v[(i + 1) % v.length]));
    n = unit(n);
    if (pesc(n, resta(v[0], c)) < 0) { v = [...v].reverse(); n = n.map((x) => -x); }
    return { v, n };
  });
  return { caras, ...info };
}
// Perfil en el plano x-y extruido a lo ancho (z)
function prismaX(perfil, z0, z1, info) {
  const a = perfil.map(([x, y]) => [x, y, z0]), b = perfil.map(([x, y]) => [x, y, z1]);
  return solido([a, b, ...perfil.map((_, i) => { const j = (i + 1) % perfil.length; return [a[i], a[j], b[j], b[i]]; })], info);
}
// Planta en el plano x-z extruida en altura; k encoge la tapa de arriba (paredes inclinadas)
function prismaY(planta, y0, y1, info, k = 1) {
  const cx = planta.reduce((s, p) => s + p[0], 0) / planta.length, cz = planta.reduce((s, p) => s + p[1], 0) / planta.length;
  const a = planta.map(([x, z]) => [x, y0, z]), b = planta.map(([x, z]) => [cx + (x - cx) * k, y1, cz + (z - cz) * k]);
  return solido([a, b, ...planta.map((_, i) => { const j = (i + 1) % planta.length; return [a[i], a[j], b[j], b[i]]; })], info);
}
// Perfil en el plano x-y (para la deriva de un avión) extruido en z, igual que prismaX
const caja = (x0, x1, y0, y1, z0, z1, info) => prismaX([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, info);
// Tubo (cilindro o cono truncado) entre dos puntos
function tubo(a, b, r1, r2, info, n = 10) {
  const eje = unit(resta(b, a)), aux = Math.abs(eje[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = unit(pvec(eje, aux)), w = pvec(eje, u);
  const anillo = (c, r) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return suma(suma(c, u, Math.cos(t) * r), w, Math.sin(t) * r); });
  const A = anillo(a, r1), Bb = anillo(b, r2 ?? r1);
  return solido([A, Bb, ...A.map((_, i) => { const j = (i + 1) % n; return [A[i], A[j], Bb[j], Bb[i]]; })], info);
}
const circulo = (r, n, cx = 0, cz = 0, ex = 1) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2 + Math.PI / n; return [cx + Math.cos(t) * r * ex, cz + Math.sin(t) * r]; });
// Rayo contra un sólido convexo (coordenadas del vehículo): t de entrada y la cara
function cortaSolido(S, o, d) {
  let t0 = -Infinity, t1 = Infinity, cara = null;
  for (const c of S.caras) {
    const den = pesc(c.n, d), nm = pesc(c.n, resta(c.v[0], o));
    if (Math.abs(den) < 1e-9) { if (nm < 0) return null; continue; }
    const t = nm / den;
    if (den < 0) { if (t > t0) { t0 = t; cara = c; } } else if (t < t1) t1 = t;
    if (t0 > t1) return null;
  }
  return t0 >= 0 && cara ? { t: t0, cara } : null;
}
function rayo(M, ang, o, d, todas = false) {
  const ol = rotY(o, -ang), dl = rotY(d, -ang);
  let mejor = null;
  for (const S of M.piezas) {
    if (!S.g && !todas) continue;
    const r = cortaSolido(S, ol, dl);
    if (!r || (mejor && r.t >= mejor.t)) continue;
    const pl = suma(ol, dl, r.t);
    mejor = { t: r.t, p: suma(o, d, r.t), pl, nl: r.cara.n, n: rotY(r.cara.n, ang), pieza: S, zona: M.zonaDe(S, r.cara.n, pl) };
  }
  return mejor;
}

/* ---------- Tanques ---------- */
function zonaTanque(S, n) {
  if (!S.k) return null;
  const t = S.k === "torreta" ? "t" : "c";
  if (n[1] > 0.9 || n[1] < -0.9) return t + "r!"; // techo o suelo: se usa el de la trasera
  return Math.abs(n[0]) >= Math.abs(n[2]) ? t + (n[0] < 0 ? "f" : "r") : t + "l";
}
function modeloTanque(A, v, cal) {
  const X = A.X || {}, dim = X.dim || [];
  const s0 = Math.cbrt((A.masa || 35) / 45);
  const H = dim[0] || 2.4 * s0, L = dim[1] || 6.6 * s0, rr = dim[2] || 0.35, tw = dim[3] || 0.55;
  const W = Math.min(3.9, Math.max(2.3, L * 0.52));
  const br = v?.br?.[1] || 5, pais = v?.p || "";
  const moderno = br >= 9, sovietico = /ussr|china/.test(pais);
  const piezas = [], mods = [];
  const p = (S) => (piezas.push(S), S);
  // Casco: placa baja, glacis y techo; los carros modernos y soviéticos tienen el glacis muy tumbado
  const yb = Math.max(0.35, rr * 1.15), tor = A.torreta;
  const yt = tor ? Math.max(yb + 0.7, H * (moderno ? 0.6 : 0.58)) : H * 0.9;
  const hh = yt - yb, ym = yb + hh * 0.42;
  const incl = (moderno || sovietico ? 56 : /germany|italy/.test(pais) && br < 7 ? 12 : 36) * (Math.PI / 180);
  const gu = Math.min(L * 0.3, (yt - ym) * Math.tan(incl)), gl = (ym - yb) * Math.tan(0.75);
  const zc = W / 2 - tw * 0.95;
  const perfil = [[-L / 2 + gl, yb], [L / 2 - 0.15, yb], [L / 2, yb + hh * 0.3], [L / 2, yt], [-L / 2 + gu, yt], [-L / 2, ym]];
  p(prismaX(perfil, -zc, zc, { k: "casco", n: "casco", g: true, col: [92, 104, 72] }));
  // Guardabarros sobre las orugas (parte del casco por encima de las cadenas)
  const ytr = rr * 2 + 0.12;
  const yg = Math.max(ytr + 0.3, Math.min(yt, ytr + hh * 0.55));
  for (const sg of [-1, 1]) p(prismaX([[-L / 2 + 0.3, ytr], [L / 2 - 0.05, ytr], [L / 2 - 0.05, yg], [-L / 2 + Math.max(0.35, gu * 0.85 + 0.1), yg]], sg < 0 ? -W / 2 : zc, sg < 0 ? -zc : W / 2, { k: "casco", n: "casco", g: true, col: [88, 100, 69] }));
  // Orugas con los extremos redondeados y ruedas
  const perfilOr = [[-L / 2 + rr * 0.9, 0.02], [L / 2 - rr * 0.9, 0.02], [L / 2 - 0.05, rr], [L / 2 - rr * 0.5, ytr - 0.02], [-L / 2 + rr * 0.4, ytr - 0.02], [-L / 2 + 0.02, rr * 1.1]];
  for (const sg of [-1, 1]) p(prismaX(perfilOr, sg < 0 ? -W / 2 + 0.02 : zc, sg < 0 ? -zc : W / 2 - 0.02, { n: "oruga", g: false, col: [34, 34, 32], ruedas: { sg, r: rr, x0: -L / 2 + rr * 1.3, x1: L / 2 - rr * 1.3, z: sg < 0 ? -W / 2 + 0.01 : W / 2 - 0.01, y: rr + 0.05 } }));
  // Torreta (o casamata) y cañón
  const calm = cal || (br >= 8 ? 120 : br >= 5 ? 85 : 50);
  let boca, alto = yt;
  if (tor) {
    const Lt = L * (moderno ? 0.5 : 0.4), Wt = W * (moderno ? 0.78 : 0.62), th = Math.max(0.5, H - yt);
    const xc = moderno ? -L * 0.02 : -L * 0.06;
    let planta, k = 0.86;
    if (sovietico) { planta = circulo(Wt / 2, 12, xc, 0, Lt / Wt); k = 0.62; }
    else if (moderno && br >= 10.3 && /germany|britain|sweden|italy|france|japan/.test(pais)) planta = [[xc - Lt * 0.62, 0], [xc - Lt * 0.36, -Wt / 2], [xc + Lt * 0.55, -Wt / 2], [xc + Lt * 0.55, Wt / 2], [xc - Lt * 0.36, Wt / 2]];
    else planta = [[xc - Lt * 0.5, -Wt * 0.36], [xc - Lt * 0.38, -Wt / 2], [xc + Lt * 0.5, -Wt / 2], [xc + Lt * 0.5, Wt / 2], [xc - Lt * 0.38, Wt / 2], [xc - Lt * 0.5, Wt * 0.36]];
    p(prismaY(planta, yt, yt + th, { k: "torreta", n: "torreta", g: true, col: [96, 108, 75] }, k));
    const xf = Math.min(...planta.map((q) => q[0]));
    const mw = Math.max(0.35, calm / 1000 * 4), my = yt + th * 0.48;
    p(caja(xf - 0.18, xf + 0.25, my - mw * 0.55, my + mw * 0.55, -mw * 0.6, mw * 0.6, { k: "torreta", n: "mantelete", g: true, col: [84, 96, 66] }));
    // Cúpula del jefe de carro
    p(tubo([xc + Lt * 0.15, yt + th * 0.98, Wt * 0.22], [xc + Lt * 0.15, yt + th + 0.22, Wt * 0.22], 0.3, 0.27, { n: "cupula", g: false, col: [80, 92, 63] }, 8));
    boca = [xf - 0.18, my]; alto = yt + th + 0.22;
  } else {
    // Casamata: el frontal sigue el glacis
    boca = [-L / 2 + gu * 0.55, ym + (yt - ym) * 0.5];
  }
  const largo = Math.max(1.6, (calm / 1000) * (moderno ? 52 : 45)), rb = Math.max(0.05, (calm / 1000) * 0.85);
  const b0 = [boca[0], boca[1], 0], b1 = [boca[0] - largo, boca[1] + largo * 0.01, 0];
  p(tubo(b0, b1, rb * 1.25, rb, { n: "canon", g: false, col: [70, 78, 58] }, 8));
  if (moderno) p(tubo(suma(b0, [-largo * 0.45, 0, 0]), suma(b0, [-largo * 0.58, 0, 0]), rb * 1.9, rb * 1.9, { n: "canon", g: false, col: [66, 74, 55] }, 8));
  else if (br < 8 && calm >= 60) p(tubo(suma(b1, [0.25, 0, 0]), b1, rb * 1.7, rb * 1.7, { n: "canon", g: false, col: [66, 74, 55] }, 8));
  // Faldones, depósitos exteriores y blindaje reactivo
  if (X.pant?.includes("cl")) for (const sg of [-1, 1]) p(caja(-L / 2 + gl, L / 2 - 0.2, rr * 0.9, ytr + 0.05, sg < 0 ? -W / 2 - 0.08 : W / 2 + 0.01, sg < 0 ? -W / 2 - 0.01 : W / 2 + 0.08, { n: "faldon", g: false, col: [70, 80, 58] }));
  for (let i = 0; i < Math.min(2, X.dep || 0); i++) p(tubo([L / 2 + 0.25, yt - 0.25, (i ? 1 : -1) * W * 0.25 - 0.35], [L / 2 + 0.25, yt - 0.25, (i ? 1 : -1) * W * 0.25 + 0.35], 0.24, 0.24, { n: "deposito", g: false, col: [64, 70, 52] }, 8));
  const ladr = (x0, x1, y0, y1, z0, z1, n = 4) => { for (let i = 0; i < n; i++) { const f0 = i / n + 0.02, f1 = (i + 1) / n - 0.02; p(caja(x0, x1, y0, y1, z0 + (z1 - z0) * f0, z0 + (z1 - z0) * f1, { n: "era", g: false, col: [118, 112, 80] })); } };
  if (X.era?.includes("cf")) ladr(-L / 2 + gu * 0.2 - 0.15, -L / 2 + gu * 0.2 + 0.05, ym + 0.05, yt - 0.05, -zc, zc);
  if (X.era?.includes("cl")) for (const sg of [-1, 1]) ladr(-L / 2 + 0.4, L * 0.1, ytr - 0.45, ytr + 0.05, sg < 0 ? -W / 2 - 0.12 : W / 2 + 0.01, sg < 0 ? -W / 2 - 0.01 : W / 2 + 0.12);
  // Módulos reales colocados en el sitio típico (conductor delante, motor detrás, munición en los lados o en carrusel)
  const mod = (tipo, q, r, nombre = tipo) => mods.push({ tipo, p: q, r, nombre });
  const tri = X.tri?.length ? X.tri : ["driver", "gunner", "commander", "loader"];
  const yi = (yb + yt) / 2, ty = yt + Math.max(0.5, H - yt) * 0.45;
  const enT = tor ? [[-L * 0.06, ty, W * 0.2], [L * 0.06, ty + 0.1, W * 0.18], [-L * 0.04, ty, -W * 0.2], [L * 0.08, ty, -W * 0.18]]
    : [[-L * 0.18, yi + 0.3, W * 0.18], [-L * 0.02, yi + 0.35, W * 0.2], [-L * 0.14, yi + 0.3, -W * 0.2], [0, yi + 0.3, -W * 0.16]];
  let it = 0, ih = 0;
  for (const r of tri) {
    if (r === "driver") mod("tri", [-L * 0.34, yi, W * 0.2], 0.42, r);
    else if (r === "machine_gunner" || it >= enT.length) { mod("tri", [-L * 0.34 + ih * 0.5, yi, -W * 0.2], 0.42, r); ih++; }
    else mod("tri", enT[it++], 0.42, r);
  }
  if (X.auto) for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; mod("mun", [Math.cos(a) * 0.95, yb + 0.25, Math.sin(a) * 0.95], 0.2); }
  else {
    for (const sg of [-1, 1]) for (let i = 0; i < 3; i++) mod("mun", [-L * 0.18 + i * 0.42, yb + 0.5, sg * W * 0.3], 0.2);
    if (tor && A.masa >= 40) for (let i = 0; i < 4; i++) mod("mun", [L * 0.2, ty + 0.1, (i - 1.5) * 0.35], 0.17);
  }
  mod("motor", [L * 0.3, yi, 0], 0.7);
  mod("trans", [L * 0.43, yb + 0.35, 0], 0.4);
  for (const sg of [-1, 1]) mod("comb", [L * 0.12, yi + 0.1, sg * W * 0.3], 0.3);
  mod("cierre", tor ? [-L * 0.02, ty + 0.05, 0] : [boca[0] + 1.2, boca[1], 0], 0.3);
  return {
    cat: "tanques", piezas, mods, s: L / 7, L, W, alto, suelo: 0, col: "verde",
    zonaDe: zonaTanque, apunta: tor ? [-L * 0.02, H * 0.85, -W * 0.18] : [-L * 0.2, yt * 0.8, 0],
  };
}

/* ---------- Aviones ---------- */
function modeloAvion(X, v) {
  const lg = X.lg || 10, env = X.env || 11, area = X.ala || env * 1.7, T = X.estr || 2, fl = ((X.flecha || 0) * Math.PI) / 180;
  const piezas = [], mods = [], p = (S) => (piezas.push(S), S);
  const grande = (X.m || 4) > 12 || env > 18;
  const rf = Math.max(0.45, lg * (grande ? 0.06 : 0.055));
  const col = X.jet ? [150, 156, 160] : [112, 120, 96];
  // Fuselaje: morro, cuerpo y cola que se estrecha
  const xn = -lg / 2, xc = lg / 2;
  const nucleo = X.jet || X.mot > 1;
  p(tubo([xn, 0, 0], [xn + lg * 0.12, 0, 0], rf * (nucleo ? 0.55 : 0.75), rf, { k: X.mot === 1 && !X.jet ? "motor" : "fuselaje", n: "fuselaje", g: true, col }, 12));
  p(tubo([xn + lg * 0.12, 0, 0], [xn + lg * 0.55, 0, 0], rf, rf * 0.9, { k: "fuselaje", n: "fuselaje", g: true, col }, 12));
  p(tubo([xn + lg * 0.55, 0, 0], [xc, rf * 0.3, 0], rf * 0.9, rf * 0.28, { k: "cola", n: "fuselaje", g: true, col }, 12));
  // Cabina
  const xcab = grande ? xn + lg * 0.16 : X.jet ? xn + lg * 0.22 : xn + lg * 0.4;
  p(tubo([xcab - rf * 1.1, rf * 0.75, 0], [xcab + rf * 1.2, rf * 0.75, 0], rf * 0.55, rf * 0.45, { k: "cabina", n: "cabina", g: true, col: [120, 160, 190], vidrio: true }, 10));
  // Alas: trapecios con la flecha y el estrechamiento reales
  const cr = (2 * (area / env) * T) / (1 + T), ct = cr / T, semi = env / 2;
  const xle = xn + lg * (X.jet ? 0.38 : grande ? 0.3 : 0.27), yw = grande ? rf * 0.1 : -rf * 0.45, ew = Math.max(0.12, cr * 0.1);
  for (const sg of [-1, 1]) {
    const planta = [[xle, 0], [xle + cr, 0], [xle + semi * Math.tan(fl) + ct, sg * semi], [xle + semi * Math.tan(fl), sg * semi]];
    p(prismaY(planta, yw - ew / 2, yw + ew / 2, { k: "ala", n: "ala", g: true, col }));
  }
  // Cola: estabilizador y deriva
  const se = (X.estab || env * 0.32) / 2, ce = Math.max(0.6, se * 0.55), dh = X.deriva || lg * 0.16;
  const xs = xc - ce * 1.15;
  for (const sg of [-1, 1]) p(prismaY([[xs, 0], [xs + ce, 0], [xs + ce, sg * se], [xs + ce * 0.45, sg * se]], rf * 0.25, rf * 0.25 + 0.08, { k: "cola", n: "cola", g: true, col }));
  p(prismaX([[xs - ce * 0.2, rf * 0.3], [xc, rf * 0.3], [xc, rf * 0.3 + dh], [xc - ce * 0.55, rf * 0.3 + dh]], -0.06, 0.06, { k: "cola", n: "cola", g: true, col }));
  // Motores: en el morro (hélice), dentro del fuselaje (reactor) o en góndolas en las alas
  const motores = [];
  if (X.mot === 1 && !X.jet) { motores.push([xn + lg * 0.08, 0, 0]); p(tubo([xn - 0.15, 0, 0], [xn - 0.12, 0, 0], rf * 2.6, rf * 2.6, { n: "helice", g: false, col: [60, 60, 60], alfa: 0.25 }, 16)); }
  else if (X.jet && (X.mot <= 2 && !grande)) { for (let i = 0; i < X.mot; i++) motores.push([xn + lg * 0.6, 0, X.mot > 1 ? (i ? 1 : -1) * rf * 0.45 : 0]); }
  else {
    const pos = X.mot <= 2 ? [0.3] : [0.24, 0.5];
    for (const f of pos) for (const sg of [-1, 1]) {
      const z = sg * semi * f, xm = xle + semi * f * Math.tan(fl) - (X.jet ? 0.3 : cr * 0.35), ln = Math.max(1.8, lg * 0.2), rm = Math.max(0.4, rf * 0.6);
      p(tubo([xm, yw - (X.jet ? rm : 0), z], [xm + ln, yw - (X.jet ? rm : 0), z], rm * 0.85, rm * 0.75, { k: "motor", n: "gondola", g: true, col }, 10));
      if (!X.jet) p(tubo([xm - 0.12, yw, z], [xm - 0.1, yw, z], rm * 2.2, rm * 2.2, { n: "helice", g: false, col: [60, 60, 60], alfa: 0.25 }, 16));
      motores.push([xm + ln * 0.35, yw - (X.jet ? rm : 0), z]);
    }
  }
  // Módulos reales: piloto, artilleros, motores, depósitos, radiadores, armas y placas de blindaje
  const mod = (tipo, q, r, nombre = tipo) => mods.push({ tipo, p: q, r, nombre });
  mod("tri", [xcab, rf * 0.35, 0], 0.4, "pilot");
  const puestosArt = [[xn + lg * 0.04, 0, 0], [xn + lg * 0.5, rf * 0.8, 0], [xn + lg * 0.55, -rf * 0.8, 0], [xc - 0.4, rf * 0.3, 0], [xn + lg * 0.45, 0, rf * 0.9], [xn + lg * 0.45, 0, -rf * 0.9]];
  for (let i = 0; i < Math.min(X.art || 0, puestosArt.length); i++) mod("tri", puestosArt[i], 0.4, "gunner");
  motores.forEach((q) => mod("motor", q, Math.max(0.5, rf * 0.75)));
  const depos = [[xle + cr * 0.4, yw, semi * 0.15], [xle + cr * 0.4, yw, -semi * 0.15], [xcab + rf * 2, 0, 0], [xle + cr * 0.45, yw, semi * 0.35], [xle + cr * 0.45, yw, -semi * 0.35], [xcab + rf * 3.5, 0, 0]];
  for (let i = 0; i < Math.min(X.dep || 1, depos.length); i++) mod("comb", depos[i], Math.max(0.35, cr * 0.18));
  const rads = [[xn + lg * 0.25, -rf * 0.9, 0], [xle + cr * 0.6, yw - 0.15, semi * 0.22], [xle + cr * 0.6, yw - 0.15, -semi * 0.22]];
  for (let i = 0; i < Math.min(X.rad || 0, rads.length); i++) mod("rad", rads[i], 0.3);
  if (X.can || X.amet) mod("arma", [xn + lg * 0.1, rf * 0.5, 0], 0.3);
  if (X.placas?.length) mods.push({ tipo: "placa", p: [xcab + rf * 0.8, rf * 0.35, 0], r: 0.3, nombre: "placa" });
  const piloto = [xcab, rf * 0.35, 0];
  return {
    cat: "aviones", piezas, mods, s: Math.max(lg, env) / 10, L: lg, W: env, alto: rf * 2 + dh, suelo: -Math.max(lg, env) * 0.35, col: "gris",
    piloto, zonaDe: (S) => S.k || null, apunta: [xcab + rf * 2, 0, 0],
  };
}

/* ---------- Barcos ---------- */
function modeloBarco(X, v, cal) {
  const m = X.m || 500, L = Math.max(18, 8.5 * Math.cbrt(m)), Bm = L * (0.1 + 0.12 * Math.exp(-L / 40));
  const hf = Math.max(1.2, L * 0.055), dr = Math.min(hf * 0.9, L * 0.035);
  const piezas = [], mods = [], p = (S) => (piezas.push(S), S);
  const col = [112, 122, 130];
  // Casco: popa ancha y proa en punta. Por debajo de la línea de flotación no se dibuja
  const planta = [[L / 2, -Bm * 0.4], [L * 0.15, -Bm / 2], [-L * 0.22, -Bm * 0.47], [-L / 2, 0], [-L * 0.22, Bm * 0.47], [L * 0.15, Bm / 2], [L / 2, Bm * 0.4]];
  p(prismaY(planta, -dr, hf, { k: "casco", n: "casco", g: true, col }));
  // Superestructura y puente
  const grande = L > 60;
  const xs0 = grande ? -L * 0.2 : -L * 0.12, xs1 = grande ? -L * 0.04 : L * 0.12;
  p(caja(xs0, xs1, hf, hf + hf * (grande ? 1.1 : 0.9), -Bm * 0.3, Bm * 0.3, { k: "sup", n: "sup", g: true, col: [124, 134, 142] }));
  if (grande) p(caja(xs0 + (xs1 - xs0) * 0.1, xs0 + (xs1 - xs0) * 0.55, hf * 2.1, hf * 2.7, -Bm * 0.2, Bm * 0.2, { k: "sup", n: "puente", g: true, col: [128, 138, 146] }));
  if (L > 90) p(caja(L * 0.18, L * 0.28, hf, hf * 1.7, -Bm * 0.25, Bm * 0.25, { k: "sup", n: "sup", g: true, col: [124, 134, 142] }));
  // Chimeneas
  const nch = X.chim || 0;
  for (let i = 0; i < nch; i++) { const x = -L * 0.02 + i * L * 0.09; p(tubo([x, hf, 0], [x + hf * 0.15, hf * (grande ? 2.9 : 2.2), 0], Bm * 0.11, Bm * 0.1, { k: "sup", n: "chimenea", g: true, col: [96, 104, 110] }, 10)); }
  // Mástiles
  for (let i = 0; i < Math.min(X.mast || 0, 3); i++) { const x = xs0 + (xs1 - xs0) * 0.5 + i * L * 0.2; p(tubo([x, hf, 0], [x, hf * (grande ? 4.2 : 3.2), 0], Math.max(0.08, Bm * 0.02), Math.max(0.05, Bm * 0.012), { n: "mastil", g: false, col: [90, 96, 100] }, 6)); }
  // Torretas principales: la mitad delante y la otra mitad detrás
  const tp = X.tp || 0, delante = Math.ceil(tp / 2), rt = Math.max(0.5, Bm * (grande ? 0.2 : 0.16)), cal2 = cal || (m > 5000 ? 152 : m > 1000 ? 127 : 40);
  const canones = m > 5000 ? 2 : 1, ht = Math.max(0.6, hf * 0.45);
  const torres = [];
  for (let i = 0; i < tp; i++) {
    const proa = i < delante, k = proa ? i : i - delante;
    const x = proa ? xs0 - rt * 1.3 - k * rt * 2.4 : xs1 + (L > 90 ? L * 0.15 : 0) + rt * 1.6 + k * rt * 2.4;
    if (Math.abs(x) > L * 0.45) continue;
    const y0 = hf + (k === 1 && grande ? ht * 0.7 : 0);
    p(prismaY(circulo(rt, 10, x, 0, 1.25), y0, y0 + ht, { k: "tor", n: "torre", g: true, col: [118, 128, 136] }, 0.82));
    const ln = Math.max(rt * 1.4, (cal2 / 1000) * 45), dir = proa ? -1 : 1;
    for (let c = 0; c < canones; c++) { const z = canones > 1 ? (c ? 1 : -1) * rt * 0.3 : 0; p(tubo([x + dir * rt, y0 + ht * 0.45, z], [x + dir * (rt + ln), y0 + ht * 0.5, z], Math.max(0.06, cal2 / 1000 * 0.9), Math.max(0.05, cal2 / 1000 * 0.7), { n: "canon", g: false, col: [90, 96, 100] }, 6)); }
    torres.push([x, hf - dr * 0.5, 0]);
  }
  // Secundarias y antiaéreas a los lados de la superestructura
  for (let i = 0; i < Math.min((X.ts || 0) + Math.min(X.taa || 0, 6), 10); i++) { const sg = i % 2 ? 1 : -1, x = xs0 + (i >> 1) * L * 0.05; p(prismaY(circulo(Math.max(0.3, rt * 0.45), 8, x, sg * Bm * 0.36), hf, hf + ht * 0.45, { k: "sup", n: "aa", g: true, col: [116, 126, 134] })); }
  // Tubos lanzatorpedos en cubierta
  for (let i = 0; i < Math.min(X.tt || 0, 4); i++) { const x = L * 0.12 + i * Bm * 0.5; p(tubo([x, hf + 0.4, -Bm * 0.28], [x, hf + 0.4, Bm * 0.28], 0.25, 0.25, { n: "torpedos", g: false, col: [96, 104, 110] }, 8)); }
  // Módulos reales: pañoles bajo las torretas, calderas y máquinas en el centro, depósitos, compartimentos, puente y timón
  const mod = (tipo, q, r, nombre = tipo) => mods.push({ tipo, p: q, r, nombre });
  const rM = Math.max(0.5, Bm * 0.16);
  torres.forEach((q) => mod("mun", q, rM));
  for (let i = torres.length; i < Math.min(X.pan || 0, 8); i++) mod("mun", [i % 2 ? L * 0.3 : -L * 0.32, hf * 0.15, 0], rM * 0.8);
  for (let i = 0; i < Math.min(X.cald || 0, 4); i++) mod("cald", [-L * 0.04 + i * L * 0.07, -dr * 0.2, 0], rM * 1.2);
  for (let i = 0; i < Math.min(X.maq || (L < 40 ? 1 : 0), 4); i++) mod("maq", [L * 0.16 + i * L * 0.06, -dr * 0.2, 0], rM * 1.1);
  for (let i = 0; i < Math.min(X.dep || 0, 5); i++) mod("comb", [-L * 0.08 + i * L * 0.08, -dr * 0.4, (i % 2 ? 1 : -1) * Bm * 0.3], rM * 0.8);
  for (let i = 0; i < Math.min(X.comp || 0, 6); i++) mod("comp", [(i % 2 ? 1 : -1) * L * (0.28 + (i >> 1) * 0.05), hf * 0.4, 0], rM);
  mod("puente", [xs0 + (xs1 - xs0) * 0.3, hf * (grande ? 2.4 : 1.4), 0], rM * 0.8);
  mod("timon", [L * 0.46, -dr * 0.4, 0], rM * 0.7);
  if (X.tt) mod("torp", [L * 0.12, hf + 0.4, 0], rM * 0.8);
  return {
    cat: "barcos", piezas, mods, s: L / 13, L, W: Bm, alto: hf * 3, suelo: 0, col: "gris", agua: true,
    zonaDe: (S, n, pl) => {
      if (!S.k) return null;
      if (S.k === "casco") return n[1] > 0.7 ? "cub" : pl[1] < hf * 0.75 && Math.abs(pl[0]) < L * 0.32 ? "cint" : "cas";
      return S.k;
    },
    apunta: [-L * 0.02, hf * 0.45, -Bm * 0.3],
  };
}

/* ---------- Blindaje de cada zona: [contra cinética, contra carga hueca, de dónde sale] ---------- */
function blindajeDe(cat, v, X) {
  X = X || {};
  if (cat === "aviones") return { cat, X };
  if (cat === "barcos") {
    const z = (g, f = "dm") => (g ? [g, g, f] : null);
    return { cat, X, cint: z(X.cint) || z(X.cas), cub: z(X.cub) || z(X.cas), tor: z(X.tor) || z(X.sup), sup: z(X.sup), cas: z(X.cas) };
  }
  // Las copias de otra nación (p. ej. un Sherman chino) a veces no traen el blindaje: se usa el del original
  const resto = (id) => id.split("_").slice(1).join("_");
  const gemelo = v && !v.bl && !v.blt ? D.vehiculos.find((x) => x.c === "tierra" && x.id !== v.id && (x.bl || x.blt) && (resto(x.id) === resto(v.id) || x.n === v.n)) : null;
  const bl = v?.bl || gemelo?.bl || [], tl = v?.blt || gemelo?.blt || [], rx = X.rx;
  const z = (a, b, r) => {
    const g = a ?? b;
    if (r?.[0]) return [Math.max(r[0], g || 0), Math.max(r[1] || r[0], g || 0), "rx"];
    return g ? [g, g, "ficha"] : null;
  };
  return {
    cat, X, torreta: X.t != null ? X.t === 1 : tl.length > 0, masa: X.m || 35,
    tf: z(tl[0], bl[0], rx && rx[0] != null ? [rx[0], rx[1]] : null), tl: z(tl[1], bl[1]), tr: z(tl[2], bl[2]),
    cf: z(bl[0], tl[0], rx && rx[2] != null ? [rx[2], rx[3]] : null), cl: z(bl[1], tl[1]), cr: z(bl[2], tl[2]),
  };
}
// Qué pasa en el impacto
function resultado(p, Ar, imp, d, dist, M) {
  if (!imp || !imp.zona) return { tipo: "fallo" };
  const cl = claseProy(p);
  const pen = cl === "heat" || cl === "hesh" || cl === "he" ? p.pens[0] : penA(p.pens, dist);
  // Ángulo: en tanques solo cuenta el giro del blanco (la inclinación real de las placas no se conoce)
  let n = imp.n;
  const techo = Ar.cat === "tanques" && imp.zona.endsWith("!");
  // En tanques cada zona cuenta como una placa recta (frente, lado o trasera) girada con el blanco
  if (Ar.cat === "tanques" && !techo) {
    const ld = imp.zona[1], nl = ld === "f" ? [-1, 0, 0] : ld === "r" ? [1, 0, 0] : [0, 0, Math.sign(imp.nl[2]) || 1];
    n = rotY(nl, (B.ang * Math.PI) / 180);
  }
  const cosA = Math.max(0.02, -pesc(d, n));
  const angulo = (Math.acos(Math.min(1, cosA)) * 180) / Math.PI;
  if (Ar.cat === "aviones") {
    // Solo la cabina lleva blindaje: cristal delante y placas detrás del piloto
    let grosor = 0, fuente = "piel";
    {
      // Solo protege si el disparo va hacia el piloto: cristal si llega por delante, placa si llega por detrás
      const dl = imp.dl || d, rel = resta(M.piloto, imp.pl), avance = pesc(rel, dl);
      const cerca = avance > 0 && Math.hypot(...resta(rel, dl.map((x) => x * avance))) < 0.8;
      if (cerca && dl[0] > 0.3 && Ar.X.cristal && imp.zona === "cabina") { grosor = Ar.X.cristal; fuente = "cristal"; }
      else if (cerca && dl[0] < -0.3 && Ar.X.placas?.length) { grosor = Ar.X.placas[0]; fuente = "placa"; }
      var hasta = Math.max(0, avance - 0.6); // la bala recorre el avión hasta la placa o el cristal
    }
    const base = { angulo, zona: imp.zona, grosor, efectivo: grosor / cosA, pen, fuente, cl, avion: true };
    if (grosor && pen < grosor / cosA) return { ...base, tipo: "no", falta: grosor / cosA - pen, hasta };
    return { ...base, tipo: "impacto", sobra: pen - grosor / cosA };
  }
  const clave = techo ? imp.zona.slice(0, 2) : imp.zona;
  const z = Ar[clave];
  const nombre = techo ? "techo" : clave;
  if (!z) return { tipo: "sindatos", angulo, zona: nombre };
  const carga = cl === "heat";
  const grosor = carga ? z[1] : z[0];
  const sinAngulo = cl === "hesh" || cl === "he";
  const efectivo = sinAngulo ? grosor : grosor / cosA;
  const base = { angulo, zona: nombre, grosor, efectivo, pen, fuente: techo ? "techo" : z[2], cl };
  if (angulo > REBOTE[cl]) return { ...base, tipo: "rebote" };
  if (pen >= efectivo * 1.08) return { ...base, tipo: "penetra", sobra: pen - efectivo };
  if (pen >= efectivo * 0.92) return { ...base, tipo: "limite", sobra: pen - efectivo };
  return { ...base, tipo: "no", falta: efectivo - pen };
}

/* ---------- Interfaz ---------- */
async function balistica(cont) {
  cont.innerHTML = `<div class="lab"><p class="nov-nota">${t("bal.sub")}</p>
    <div class="chips bal-cats" role="group" aria-label="${esc(t("bal.cat"))}">${Object.keys(CATS).map((c, i) => `<button class="chip ${c === B.cat ? "activo" : ""}" style="--i:${i}" data-bal-cat="${c}" aria-pressed="${c === B.cat}">${t(`bal.cat.${c}`)}</button>`).join("")}</div>
    <div class="her-fila" id="bal-sel"></div>
    <div class="lab-zona" id="bal-zona"><div class="esqueleto" style="height:380px;border-radius:18px"></div></div></div>`;
  const raiz = cont.querySelector(".lab");
  let bs, bb;
  const pintarSel = () => {
    raiz.querySelector("#bal-sel").innerHTML = ""; // si no, el buscador cree que sus sugerencias ya están en la página
    const C = CATS[B.cat], hay = (id, cats) => D.porId.get(id) && cats.includes(D.porId.get(id).c);
    if (!hay(B.id, C.veh)) B.id = C.def[0].find((x) => hay(x, C.veh)) || D.vehiculos.find((v) => C.veh.includes(v.c))?.id;
    if (!hay(B.b, C.blanco)) B.b = C.def[1].find((x) => hay(x, C.blanco)) || D.vehiculos.find((v) => C.blanco.includes(v.c))?.id;
    bs = buscador(C.veh, B.id, "data-bal-q", "", B.cat);
    bb = buscador(C.blanco, B.b, "data-bal-b", "", B.cat);
    raiz.querySelector("#bal-sel").innerHTML = `<label class="her-campo ancho"><span>${t("bal.veh")}</span>${bs.html}</label><label class="her-campo ancho"><span>${t("bal.blanco")}</span>${bb.html}</label>`;
  };
  pintarSel();
  raiz.addEventListener("change", (e) => {
    if (e.target.matches("[data-bal-q]")) { const id = bs.id(e.target.value); if (id) { B.id = id; B.p = 0; guardar(`bal-v-${B.cat}`, id); e.target.blur(); pintarBal(true); } }
    if (e.target.matches("[data-bal-b]")) { const id = bb.id(e.target.value); if (id) { B.b = id; B.apunta = null; guardar(`bal-b-${B.cat}`, id); e.target.blur(); pintarBal(true); } }
  });
  raiz.addEventListener("click", (e) => {
    const c0 = e.target.closest("[data-bal-cat]");
    if (c0) {
      B.cat = c0.dataset.balCat; guardar("bal-cat", B.cat); estadoCat(); B.p = 0; B.apunta = null;
      raiz.querySelectorAll("[data-bal-cat]").forEach((x) => { x.classList.toggle("activo", x === c0); x.setAttribute("aria-pressed", x === c0); });
      pintarSel(); pintarBal(); return;
    }
    const d = e.target.closest("[data-bal-d]");
    if (d) { B.d = Number(d.dataset.balD); guardar(`bal-d-${B.cat}`, B.d); pintarBal(true); return; }
    const a = e.target.closest("[data-bal-a]");
    if (a) { B.ang = Number(a.dataset.balA); guardar(`bal-a-${B.cat}`, B.ang); B.apunta = null; pintarBal(true); return; }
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
let turnoBal = 0;
async function pintarBal(mismaCamara) {
  const zona = document.getElementById("bal-zona");
  if (!zona) return;
  const turno = ++turnoBal;
  const id = B.id, bid = B.b, cat = B.cat, C = CATS[cat];
  const [A, Xs, Ab] = await Promise.all([cargarArmamentoDe([id]), cargarDatos(cat), cargarArmamentoDe([bid]), esperarDet()]);
  if (turno !== turnoBal) return;
  const proys = proyectilesDe(A, id).slice(0, 6);
  if (!proys.length) { B.escena?.parar(); zona.innerHTML = `<div class="vacio"><p>${t("bal.sin")}</p></div>`; return; }
  if (!(B.p < proys.length)) B.p = 0;
  // En aviones el blanco está a la misma altura (no hace falta alza) y en barcos el cañón está a unos 10 m
  const todos = calcular(proys, B.d).map((r, i) => ({ ...r, col: COLORES[i % COLORES.length] }));
  const vb = D.porId.get(bid);
  const calB = proyectilesDe(Ab, bid)[0]?.cal;
  const Ar = blindajeDe(cat, vb, Xs[bid]);
  const M = cat === "aviones" ? modeloAvion(Ar.X, vb) : cat === "barcos" ? modeloBarco(Ar.X, vb, calB) : modeloTanque(Ar, vb, calB);
  const ang = (B.ang * Math.PI) / 180;
  const caidaDe = (r) => { const q = r.pts, a = q[Math.max(0, q.length - 3)], b = q[q.length - 1]; return Math.atan2(a[1] - b[1], Math.max(0.01, b[0] - a[0])); };
  const dirDe = (r) => { const c = caidaDe(r); return [Math.cos(c), -Math.sin(c), 0]; };
  if (!B.apunta) B.apunta = rotY(M.apunta, ang);
  const resDe = (r, punto) => {
    const d = dirDe(r), imp = rayo(M, ang, suma(punto, d, -M.L * 3), d);
    if (imp) imp.dl = rotY(d, -ang);
    return { d, imp, res: resultado(r, Ar, imp, d, B.d, M) };
  };
  const camAnt = mismaCamara && B.escena && B.escena.cat === cat ? B.escena.estado() : null;
  B.escena?.parar();
  const sel = todos[B.p];
  const leyMods = { tanques: { tri: "bal.k.tri", mun: "bal.m.mun", comb: "bal.m.comb", motor: "bal.m.motor", cierre: "bal.m.cierre" }, aviones: { tri: "bal.k.tri", motor: "bal.m.motor", comb: "bal.m.comb", rad: "bal.m.rad", arma: "bal.m.arma", placa: "bal.m.placa" }, barcos: { mun: "bal.m.pan", cald: "bal.m.cald", maq: "bal.m.maq", comb: "bal.m.comb", comp: "bal.m.comp", puente: "bal.m.puente" } }[cat];
  zona.innerHTML = `<div class="her-fila bal-ctrl">
      <div class="chips compactos" role="group" aria-label="${esc(t("bal.dist"))}">${C.dist.map((d, i) => `<button class="chip ${d === B.d ? "activo" : ""}" style="--i:${i}" data-bal-d="${d}" aria-pressed="${d === B.d}">${num(d)} m</button>`).join("")}</div>
      <div class="chips compactos" role="group" aria-label="${esc(t("bal.angulo"))}">${C.ang.map((a, i) => `<button class="chip ${a === B.ang ? "activo" : ""}" style="--i:${i}" data-bal-a="${a}" aria-pressed="${a === B.ang}">${t(cat === "tanques" ? `bal.a${a}` : `bal.${cat}.a${a}`)}</button>`).join("")}</div></div>
    <div class="bal-leyenda" role="group" aria-label="${esc(t("bal.proy"))}">${todos.map((r) => `<button class="bal-p ${r.i === B.p ? "" : "fuera"}" style="--c:var(${r.col})" data-bal-p="${r.i}" aria-pressed="${r.i === B.p}"><i></i>${esc(r.nom)}<small>${esc(r.tipo)}</small></button>`).join("")}</div>
    <div class="bal-escena"><canvas role="img" aria-label="${esc(t("bal.aria", { d: num(B.d), b: vb ? vb.n : "" }))}"></canvas>
      <div class="bal-cams"><button class="boton primario" data-bal-otra>${t("bal.otra")}</button><button class="boton" data-bal-cam="tirador">${t("bal.vcanon")}</button><button class="boton" data-bal-cam="tres">${t("bal.v34")}</button><button class="boton" data-bal-cam="lado">${t("bal.vlat")}</button><button class="boton" data-bal-cam="arriba">${t("bal.varriba")}</button>
        <button class="boton ${B.lento ? "activo" : ""}" data-bal-lento aria-pressed="${B.lento}">${t("bal.lenta")}</button>${cat === "aviones" ? "" : `<button class="boton ${B.mapa ? "activo" : ""}" data-bal-mapa aria-pressed="${B.mapa}">${t("bal.mapa")}</button>`}<button class="boton ${B.dentro ? "activo" : ""}" data-bal-dentro aria-pressed="${B.dentro}">${t("bal.dentro")}</button></div>
      <span class="bal-escala">${t("bal.toca")}</span></div>
    <div class="bal-mapa-ley">${Object.entries(leyMods).map(([k, x]) => `<span><i class="redondo" style="--c:var(${COL_MOD[k]})"></i>${t(x)}</span>`).join("")}</div>
    ${B.mapa && cat !== "aviones" ? `<div class="bal-mapa-ley"><span><i style="--c:var(--ok)"></i>${t("bal.r.penetra")}</span><span><i style="--c:var(--evento)"></i>${t("bal.r.limite")}</span><span><i style="--c:var(--peligro)"></i>${t("bal.r.no")}</span><span><i style="--c:var(--info)"></i>${t("bal.r.rebote")}</span></div>` : ""}
    <div class="bal-res" aria-live="polite"></div>
    ${fichaBlanco(vb, Ar, M)}
    <h3 class="seccion-titulo">${t("bal.tabla", { d: num(B.d) })}</h3>
    <div class="ev-tabla-scroll"><table class="lab-tabla bal-tabla"><thead><tr><th>${t("bal.c.proy")}</th><th>${t("bal.c.t")}</th><th>${t("bal.c.vd")}</th><th>${t("bal.c.alza")}</th><th>${t("bal.c.pen")}</th><th>${t("bal.c.res")}</th></tr></thead>
      <tbody>${todos.map((r, i) => `<tr class="revela ${r.i === B.p ? "sel" : ""}" style="--i:${i}"><td><span class="bal-pt" style="--c:var(${r.col})"></span>${esc(r.nom)} <small>${esc(r.tipo)}</small></td><td>${n1(r.t, 2)} s</td><td>${num(Math.round(r.vd))} m/s</td><td>${n1(r.alza, 1)} mil</td><td>${r.pen == null ? "—" : `${num(Math.round(r.pen))} mm`}</td><td class="bal-celda-res" data-fila="${r.i}"></td></tr>`).join("")}</tbody></table></div>
    <p class="pen-nota">${t(cat === "tanques" ? "bal.nota" : `bal.nota.${cat}`)}</p>`;
  const titulos = { penetra: t("bal.r.penetra"), limite: t("bal.r.limite"), no: t(cat === "aviones" ? "bal.r.detenido" : "bal.r.no"), rebote: t("bal.r.rebote"), fallo: t("bal.r.fallo"), sindatos: t("bal.r.sindatos"), impacto: t("bal.r.impacto") };
  function pintarRes(punto, golpes = []) {
    const { res } = resDe(sel, punto);
    const caja0 = zona.querySelector(".bal-res");
    if (!caja0) return;
    let det = "";
    if (res.tipo === "fallo") det = t("bal.fallo");
    else if (res.tipo === "sindatos") det = t("bal.sindatos");
    else if (res.avion) det = `<span>${t("bal.zona")}: <b>${t(`bal.z.${res.zona}`)}</b></span>${res.grosor ? `<span>${t(`bal.f.${res.fuente}`)}: <b>${n1(res.grosor, 1)} mm</b></span><span>${t("bal.ang")}: <b>${num(Math.round(res.angulo))}°</b></span>` : `<span>${t("bal.f.piel")}</span>`}<span>${esc(sel.nom)} ${t("bal.perfora")}: <b>${num(Math.round(res.pen))} mm</b></span>`;
    else {
      const ef = Math.round(res.efectivo), g = Math.round(res.grosor);
      det = `<span>${t("bal.zona")}: <b>${t(`bal.z.${res.zona}`)}</b></span><span>${t("bal.blind")}: <b>${num(g)} mm</b> <small>(${t(`bal.f.${res.fuente}`)})</small></span>
        <span>${t("bal.ang")}: <b>${num(Math.round(res.angulo))}°</b>${res.cl === "hesh" || res.cl === "he" ? "" : ` → <b>${num(ef)} mm</b> ${t("bal.efect")}`}</span>
        <span>${esc(sel.nom)} ${t("bal.perfora")}: <b>${num(Math.round(res.pen))} mm</b></span>`;
    }
    const extra = res.tipo === "penetra" ? t(res.cl === "aphe" ? "bal.x.aphe" : res.cl === "heat" ? "bal.x.heat" : res.cl === "hesh" || res.cl === "he" ? "bal.x.he" : "bal.x.ke", { mm: num(Math.round(res.sobra)) })
      : res.tipo === "impacto" ? t(sel.exp > 0 ? "bal.x.avhe" : "bal.x.avap")
      : res.tipo === "no" ? t(res.avion ? "bal.x.placa" : "bal.x.no", { mm: num(Math.round(res.falta)) }) : res.tipo === "rebote" ? t("bal.x.rebote", { g: num(REBOTE[res.cl]) }) : res.tipo === "limite" ? t("bal.x.limite") : "";
    let mods = "";
    if (golpes.length) {
      const nombres = [...new Set(golpes.map(nomMod))];
      mods = `<div class="bal-golpes"><span>${t(cat === "tanques" ? "bal.alcanza" : "bal.alcanza2")}:</span>${nombres.map((x) => `<b>${esc(x)}</b>`).join("")}</div><p class="bal-fin">${efectoFinal(cat, golpes, Ar)}</p>`;
    } else if (res.tipo === "penetra" || res.tipo === "limite" || res.tipo === "impacto" || res.hasta > 0.3) mods = `<p class="bal-fin">${t("bal.d.nada")}</p>`;
    const avisos = [];
    if (cat === "tanques" && res.zona && Ar.X.era?.includes(res.zona === "techo" ? "tt" : res.zona)) avisos.push(t("bal.aviso.era"));
    if (cat === "tanques" && res.cl === "heat" && res.zona === "cl" && Ar.X.pant?.includes("cl")) avisos.push(t("bal.aviso.pant"));
    if (cat === "tanques" && (res.tipo === "penetra" || res.tipo === "limite") && Ar.X.anti) avisos.push(t("bal.aviso.anti"));
    if (cat === "barcos" && B.d > 2000) avisos.push(t("bal.aviso.lejos"));
    caja0.className = `bal-res r-${res.tipo}`;
    caja0.innerHTML = `<div class="bal-res-cab"><strong>${titulos[res.tipo]}</strong><small>${t("bal.vuelo", { s: n1(sel.t, 2), v: num(Math.round(sel.vd)) })}</small></div><div class="bal-res-det">${det}</div>${extra ? `<p>${extra}</p>` : ""}${mods}${avisos.map((x) => `<p class="bal-aviso">${x}</p>`).join("")}`;
    zona.querySelectorAll(".bal-celda-res").forEach((td) => {
      const r = todos[Number(td.dataset.fila)], x = resDe(r, punto).res;
      td.innerHTML = `<span class="bal-mini r-${x.tipo}">${x.tipo === "sindatos" ? "—" : titulos[x.tipo]}</span>`;
    });
  }
  B.escena = escena(zona.querySelector("canvas"), { M, ang, Ar, sel, resDe, camAnt, vb, tirador: D.porId.get(id), alCambiar: pintarRes });
  B.escena.cat = cat;
}
// Resumen de lo que hacen las esquirlas o la explosión según el tipo de vehículo
function efectoFinal(cat, golpes, Ar) {
  const hay = (x) => golpes.some((m) => m.tipo === x);
  if (cat === "tanques") {
    const tri = golpes.filter((m) => m.tipo === "tri"), total = (Ar.X.tri || []).length || 4, vivos = total - tri.length;
    return hay("mun") ? t("bal.d.mun") : vivos < 2 ? t("bal.d.destruido") : tri.length ? t("bal.d.tri", { n: num(tri.length), t: num(total) }) : t("bal.d.mod");
  }
  if (cat === "aviones") {
    const fr = [];
    if (golpes.some((m) => m.nombre === "pilot")) fr.push(t("bal.d.piloto"));
    if (golpes.some((m) => m.nombre === "gunner")) fr.push(t("bal.d.artillero"));
    if (hay("motor")) fr.push(t("bal.d.motor"));
    if (hay("comb")) fr.push(t(Ar.X.autos ? "bal.d.combauto" : "bal.d.comb"));
    if (hay("rad")) fr.push(t("bal.d.rad"));
    return fr.join(" ") || t("bal.d.estructura");
  }
  const fr = [];
  if (hay("mun")) fr.push(t("bal.d.pan"));
  if (hay("cald") || hay("maq")) fr.push(t("bal.d.maq"));
  if (hay("comb")) fr.push(t("bal.d.fuego"));
  if (hay("comp")) fr.push(t("bal.d.comp"));
  if (hay("puente")) fr.push(t("bal.d.puente"));
  if (hay("timon")) fr.push(t("bal.d.timon"));
  if (hay("torp")) fr.push(t("bal.d.torp"));
  return fr.join(" ") || t("bal.d.mod");
}
const ROLES = ["driver", "gunner", "commander", "loader", "machine_gunner", "pilot"];
const nomMod = (m) => (m.tipo === "tri" ? t(ROLES.includes(m.nombre) ? `bal.rol.${m.nombre}` : "bal.rol.otro") : m.tipo === "mun" && B.cat === "barcos" ? t("bal.m.pan") : t(`bal.m.${m.tipo}`));
const COL_MOD = { tri: "--info", comp: "--info", mun: "--evento", motor: "--texto-3", trans: "--texto-3", cald: "--texto-3", maq: "--texto-3", comb: "--premium", cierre: "--texto-2", rad: "--ok", arma: "--texto-2", placa: "--texto", puente: "--acento", timon: "--texto-2", torp: "--peligro" };
function fichaBlanco(v, Ar, M) {
  if (!v) return "";
  const X = Ar.X, si = (x) => (x ? t("bal.si") : t("bal.no")), mm = (x) => (x ? `${n1(x, 1)} mm` : "—"), nn = (x) => (x ? num(x) : t("bal.no"));
  let filas = [], tabla = "";
  if (Ar.cat === "aviones") {
    filas = [
      [t("bal.k.tri"), X.tri ? num(X.tri) + (X.art ? ` · ${t("bal.k.art")}: ${num(X.art)}` : "") : "—"],
      [t("bal.k.medidas"), `${n1(X.lg || 0, 1)} × ${n1(X.env || 0, 1)} m`],
      [t("bal.k.ala"), X.ala ? `${n1(X.ala, 1)} m²${X.flecha ? ` · ${t("bal.k.flecha")} ${num(Math.round(X.flecha))}°` : ""}` : "—"],
      [t("bal.k.motores"), `${num(X.mot || 1)} · ${t(X.jet ? "bal.reactor" : "bal.helice")}`], [t("bal.k.masa"), X.m ? `${n1(X.m, 1)} t` : "—"],
      [t("bal.k.placas"), X.placas?.length ? X.placas.map((x) => mm(x)).join(" · ") : t("bal.no")], [t("bal.k.cristal"), X.cristal ? mm(X.cristal) : t("bal.no")],
      [t("bal.k.depositos"), `${num(X.dep || 0)}${X.autos ? ` · ${t("bal.autosell")}` : ""}`], [t("bal.k.armas"), [X.can ? `${num(X.can)} ${t("bal.canones")}` : "", X.amet ? `${num(X.amet)} ${t("bal.amets")}` : "", X.def ? `${num(X.def)} ${t("bal.defensivas")}` : ""].filter(Boolean).join(" · ") || "—"],
    ];
  } else if (Ar.cat === "barcos") {
    filas = [
      [t("bal.k.tri"), X.tri ? num(X.tri) : "—"], [t("bal.k.desp"), X.m ? `${num(X.m)} t` : "—"], [t("bal.k.eslora"), `≈ ${num(Math.round(M.L))} m`],
      [t("bal.k.torres"), [X.tp ? `${num(X.tp)} ${t("bal.principales")}` : "", X.ts ? `${num(X.ts)} ${t("bal.secundarias")}` : "", X.taa ? `${num(X.taa)} ${t("bal.antiaereas")}` : ""].filter(Boolean).join(" · ") || "—"],
      [t("bal.k.torp"), nn(X.tt)], [t("bal.k.chim"), nn(X.chim)], [t("bal.k.maq"), `${num(X.cald || 0)} · ${num(X.maq || 0)}`], [t("bal.k.pan"), nn(X.pan)], [t("bal.k.depositos"), nn(X.dep)],
    ];
    tabla = `<table class="lab-tabla"><tbody>${[["cint", X.cint], ["cub", X.cub], ["tor", X.tor], ["sup", X.sup], ["cas", X.cas]].map(([k, x]) => `<tr><th>${t(`bal.z.${k}`)}</th><td>${mm(x)}</td></tr>`).join("")}</tbody></table>`;
  } else {
    const celda = (z) => (Ar[z] ? `${num(Math.round(Ar[z][0]))} mm${Ar[z][2] === "rx" && Ar[z][1] !== Ar[z][0] ? ` <small>(${num(Math.round(Ar[z][1]))} ${t("bal.contraheat")})</small>` : ""}` : "—");
    const zonas = (zs) => (zs?.length ? zs.map((z) => t(`bal.z.${z === "tt" ? "techo" : z}`)).join(", ") : t("bal.no"));
    const dim = X.dim || [];
    filas = [
      [t("bal.k.tri"), X.tri?.length ? `${num(X.tri.length)} · ${X.tri.map((r) => t(ROLES.includes(r) ? `bal.rol.${r}` : "bal.rol.otro")).join(", ")}` : "—"],
      [t("bal.k.mun"), X.mun ? `${num(X.mun)}${X.auto ? ` · ${t("bal.auto")}` : ""}` : "—"],
      [t("bal.k.motor"), X.cv ? `${num(X.cv)} ${t("bal.cv")}${X.turb ? ` · ${t("bal.turbina")}` : ""}${X.mot ? ` · ${esc(X.mot)}` : ""}` : "—"],
      [t("bal.k.masa"), X.m ? `${n1(X.m, 1)} t` : "—"], [t("bal.k.medidas"), dim[0] ? `${n1(M.L, 1)} × ${n1(M.W, 1)} × ${n1(dim[0], 2)} m` : "—"],
      [t("bal.k.era"), zonas(X.era)], [t("bal.k.pant"), zonas(X.pant)], [t("bal.k.anti"), si(X.anti)], [t("bal.k.est"), si(X.est)], [t("bal.k.dep"), X.dep ? num(X.dep) : t("bal.no")],
    ];
    tabla = `<table class="lab-tabla"><thead><tr><th></th><th>${t("bal.k.frente")}</th><th>${t("bal.k.lado")}</th><th>${t("bal.k.trasera")}</th></tr></thead>
    <tbody><tr><th>${t("bal.k.torreta")}</th><td>${celda("tf")}</td><td>${celda("tl")}</td><td>${celda("tr")}</td></tr><tr><th>${t("bal.k.casco")}</th><td>${celda("cf")}</td><td>${celda("cl")}</td><td>${celda("cr")}</td></tr></tbody></table>`;
  }
  return `<details class="bal-ficha" open><summary>${t("bal.ficha", { n: esc(v.n) })}</summary>
    <div class="bal-ficha-in"><dl>${filas.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join("")}</dl>${tabla}</div>
    <p class="pen-nota">${t(Ar.cat === "tanques" ? "bal.fichanota" : `bal.fichanota.${Ar.cat}`)}</p></details>`;
}

/* Escena 3D hecha a mano en un canvas: el blanco, el proyectil que llega y lo que pasa al impactar */
function escena(cv, o) {
  const { M, ang, sel } = o;
  const ctx = cv.getContext("2d");
  const s = M.s;
  const centro = [0, M.alto * 0.4, 0];
  const camBase = { tres: [-0.72, 0.3, 15], tirador: [-Math.PI / 2, 0.1, 13], lado: [0, 0.12, 15], arriba: [-Math.PI / 2, 1.35, 17] };
  // Si se cambia de blanco se mantiene el punto de vista, pero a la escala del nuevo
  const cam = o.camAnt ? { ...o.camAnt, r: (o.camAnt.r * s) / (o.camAnt.s || s) } : { yaw: camBase.tres[0], pitch: camBase.tres[1], r: 15 * s, girar: false };
  let W = 0, H = 0, dpr = 1, vivo = true, cols = {}, ultCol = 0;
  let disparo = null;
  const caras = [];
  for (const S of M.piezas) for (const c of S.caras) caras.push({ v: c.v.map((q) => rotY(q, ang)), n: rotY(c.n, ang), nl: c.n, S, cen: rotY(c.v.reduce((a, q) => suma(a, q, 1 / c.v.length), [0, 0, 0]), ang) });
  const mods = M.mods.map((m) => ({ ...m, w: rotY(m.p, ang) }));
  function medir() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  const ro = new ResizeObserver(medir); ro.observe(cv); medir();
  if (!o.camAnt && W < 520) cam.r = 13 * s;
  const F = () => Math.min(W * 0.95, H * 1.5);
  const base = () => ({ cy: Math.cos(cam.yaw), sy: Math.sin(cam.yaw), cp: Math.cos(cam.pitch), sp: Math.sin(cam.pitch) });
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
  function rayoPantalla(sx, sy2) {
    const { cy, sy, cp, sp } = base();
    const aCam = (x1, y2, z2) => { const py = y2 * cp + z2 * sp, z1 = -y2 * sp + z2 * cp; return [x1 * cy + z1 * sy + centro[0], py + centro[1], -x1 * sy + z1 * cy + centro[2]]; };
    const f = F();
    const o0 = aCam(0, 0, cam.r);
    const p1 = aCam((sx - W / 2) / f, (H * 0.56 - sy2) / f, cam.r - 1);
    return [o0, unit(resta(p1, o0))];
  }
  function poli(ps) { ctx.beginPath(); ps.forEach((p, k) => (k ? ctx.lineTo : ctx.moveTo).call(ctx, p[0], p[1])); ctx.closePath(); }
  const colRes = { penetra: "--ok", limite: "--evento", no: "--peligro", rebote: "--info", sindatos: "--texto-3" };
  const resCara = new Map();
  function resultadoCara(c) {
    if (!c.S.g || M.cat === "aviones") return null;
    if (!resCara.has(c)) {
      const r = o.resDe(sel, suma(c.cen, c.n, -0.01));
      resCara.set(c, r.imp && r.imp.pieza === c.S && pesc(r.imp.nl, c.nl) > 0.999 ? r.res.tipo : null);
    }
    return resCara.get(c);
  }
  const luz = unit([-0.5, 0.85, 0.35]);
  function dibujarVehiculo(alfa) {
    const [camPos] = rayoPantalla(W / 2, H * 0.56);
    const lista = [];
    for (const c of caras) {
      const mira = pesc(c.n, resta(camPos, c.cen)) > 0;
      if (!mira && alfa >= 1) continue;
      const ps = c.v.map(proy);
      if (!ps.every(Boolean)) continue;
      lista.push({ c, ps, mira, prof: Math.hypot(...resta(camPos, c.cen)) });
    }
    lista.sort((a, b) => b.prof - a.prof);
    for (const { c, ps, mira } of lista) {
      const k = 0.45 + 0.55 * Math.max(0, pesc(c.n, luz));
      const [r0, g0, b0] = c.S.col || [92, 104, 72];
      poli(ps);
      ctx.globalAlpha = alfa * (c.S.alfa ?? 1); ctx.fillStyle = `rgb(${r0 * k + 12},${g0 * k + 12},${b0 * k + 10})`; ctx.fill();
      if (B.mapa && mira) { const r = resultadoCara(c); if (r) { ctx.globalAlpha = alfa * (0.35 + 0.35 * k); ctx.fillStyle = cols[colRes[r]]; ctx.fill(); } }
      if (!(c.S.alfa < 1)) { ctx.globalAlpha = Math.min(1, alfa + 0.25) * 0.6; ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.lineWidth = 0.8; ctx.stroke(); }
      // Ruedas en la cara de fuera de cada oruga
      const rd = c.S.ruedas;
      if (rd && mira && Math.abs(c.nl[2]) > 0.9 && Math.sign(c.nl[2]) === rd.sg) {
        const nr = Math.max(4, Math.floor((rd.x1 - rd.x0) / (rd.r * 2.1)) + 1);
        for (let i = 0; i < nr; i++) {
          const xc = rd.x0 + (i * (rd.x1 - rd.x0)) / Math.max(1, nr - 1);
          const pr = Array.from({ length: 14 }, (_, j) => proy(rotY([xc + Math.cos((j / 14) * 6.283) * rd.r * 0.92, rd.y + Math.sin((j / 14) * 6.283) * rd.r * 0.92, rd.z + rd.sg * 0.02], ang)));
          if (!pr.every(Boolean)) continue;
          poli(pr); ctx.fillStyle = `rgb(${50 * k + 20},${54 * k + 20},${46 * k + 18})`; ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.stroke();
          const cc = proy(rotY([xc, rd.y, rd.z + rd.sg * 0.03], ang)); if (cc) { ctx.beginPath(); ctx.arc(cc[0], cc[1], Math.max(1, (rd.r * 0.25 * F()) / cc[2]), 0, 7); ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fill(); }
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
      ctx.globalAlpha = vis * (tocado ? 1 : 0.75);
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fillStyle = tocado ? cols["--peligro"] : cols[COL_MOD[m.tipo]] || "#999"; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.stroke();
      if (tocado) { const e = Math.min(1, (fase - tg) / 0.5); ctx.beginPath(); ctx.arc(p[0], p[1], r + 3 + e * 10, 0, 7); ctx.strokeStyle = cols["--peligro"]; ctx.globalAlpha = 1 - e; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    if (disparo && fase > 0 && disparo.imp) {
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
  function aleatorio(semilla) { let x = semilla; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
  function cono(d, angMax, n, rnd) {
    const a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = unit(pvec(d, a)), w = pvec(d, u);
    return Array.from({ length: n }, () => { const th = Math.sqrt(rnd()) * angMax, ph = rnd() * Math.PI * 2; return unit(suma(suma(d, u, Math.tan(th) * Math.cos(ph)), w, Math.tan(th) * Math.sin(ph))); });
  }
  function disparar(punto = B.apunta) {
    const r = o.resDe(sel, punto);
    const rnd = aleatorio((Math.floor(Math.abs(punto[0] * 997 + punto[1] * 131 + punto[2] * 71) + B.p * 13 + 7) % 2147483646) + 1);
    const cl = r.res.cl, entra = ["penetra", "limite", "impacto"].includes(r.res.tipo) || (r.res.avion && r.res.hasta > 0.3);
    let frag = [];
    if (entra) {
      const fuerza = Math.min(1, (r.res.sobra || 20) / Math.max(60, r.res.pen * 0.5));
      const he = sel.exp > 0, kgr = Math.cbrt((sel.exp || 0) * 1000);
      if (M.cat === "tanques") {
        const num0 = r.res.tipo === "limite" ? 8 : Math.round(14 + fuerza * 26);
        const ancho = cl === "heat" ? 0.12 : cl === "flecha" ? 0.3 : cl === "he" || cl === "hesh" ? 0.9 : 0.42;
        frag = cono(r.d, ancho, num0, rnd).map((v) => ({ v, l: (1.2 + rnd() * 2.6) * (0.6 + fuerza * 0.6), c: rnd() }));
        if (cl === "aphe") frag = frag.concat(cono(r.d, Math.PI * 0.95, 34, rnd).map((v) => ({ v, l: 0.6 + rnd() * 1.4, c: rnd(), retraso: 0.18, desde: 1.1 })));
        if (cl === "hesh") frag = cono(r.d, 0.7, 26, rnd).map((v) => ({ v, l: 0.4 + rnd() * 1.1, c: rnd(), desde: -0.05 }));
        if (cl !== "hesh" && cl !== "he") frag.push({ v: r.d, l: Math.min(M.L * 1.1, 1.6 + fuerza * 3), c: 0.9, nucleo: true });
        if (o.Ar.X.anti) frag = frag.filter((f, i) => f.nucleo || i % 5 > 1).map((f) => (f.nucleo ? f : { ...f, v: unit(suma(f.v, r.d, 0.8)) }));
      } else {
        // Aviones y barcos: el proyectil sigue su camino y, si lleva explosivo, revienta con un radio según la carga
        const para = r.res.tipo === "no" ? r.res.hasta : null;
        frag.push({ v: r.d, l: para ?? (M.cat === "aviones" ? M.L * 1.5 : Math.min(M.W * 2.5, 4 + fuerza * M.W)), c: 0.9, nucleo: true });
        if (he) {
          const radio = M.cat === "aviones" ? 0.4 + kgr * 0.16 : 1 + kgr * 0.5;
          const desde = para ?? (M.cat === "barcos" && cl !== "he" ? Math.min(M.W * 0.6, 2 + fuerza * 3) : 0.1);
          frag = frag.concat(cono(r.d, Math.PI * 0.95, 40, rnd).map((v) => ({ v, l: radio * (0.5 + rnd() * 0.7), c: rnd(), retraso: desde > 1 ? 0.15 : 0.02, desde })));
        }
      }
    }
    const golpes = new Map();
    if (r.imp) for (const fr of frag) {
      const ori = suma(r.imp.p, r.d, fr.desde ?? 0.05), fin = suma(ori, fr.v, fr.l);
      for (const m of mods) {
        if (m.tipo === "placa") continue;
        const ab = resta(fin, ori), am = resta(m.w, ori), k = Math.max(0, Math.min(1, pesc(am, ab) / Math.max(1e-6, pesc(ab, ab))));
        if (Math.hypot(...resta(m.w, suma(ori, ab, k))) < m.r) { const tg = (fr.retraso || 0) + 0.45 * k; if (!golpes.has(m) || golpes.get(m) > tg) golpes.set(m, tg); }
      }
    }
    const chispas = cono(r.imp ? r.imp.n : [-1, 0, 0], 1.2, 16, rnd).map((v) => ({ v, l: (0.3 + rnd() * 0.9) * Math.max(1, s * 0.6) }));
    disparo = { t0: performance.now(), punto, ...r, frag, chispas, golpes };
    B.apunta = punto;
    resCara.clear();
    o.alCambiar(punto, [...golpes.keys()]);
  }
  function dibujar(ahora) {
    if (!vivo) return;
    if (!cv.isConnected) { parar(); return; }
    if (!ultCol || ahora - ultCol > 1000) { ultCol = ahora || 1; cols = Object.fromEntries(["--superficie", "--superficie-2", "--fondo-2", "--borde-2", "--texto-2", "--texto-3", "--texto", "--ok", "--evento", "--peligro", "--info", "--acento", "--premium", ...COLORES].map((k) => [k, css(k)])); resCara.clear(); }
    if (cam.girar && !reducido()) cam.yaw += 0.003;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, cols["--fondo-2"]); grad.addColorStop(1, cols["--superficie"]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    // Suelo (o el agua en los barcos y una referencia por debajo en los aviones)
    const g = Math.max(12 * s, M.L * 0.9), ys = M.suelo, paso = g / 6;
    if (M.agua) { const q = [[-g, 0, -g], [g, 0, -g], [g, 0, g], [-g, 0, g]].map(proy); if (q.every(Boolean)) { poli(q); ctx.fillStyle = "rgba(40,110,170,.22)"; ctx.fill(); } }
    ctx.beginPath(); ctx.strokeStyle = M.agua ? "rgba(90,160,220,.35)" : cols["--borde-2"]; ctx.lineWidth = 1;
    for (let x = -g; x <= g + 0.01; x += paso) { const a = proy([x, ys, -g]), b = proy([x, ys, g]); if (a && b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } }
    for (let z = -g; z <= g + 0.01; z += paso) { const a = proy([-g, ys, z]), b = proy([g, ys, z]); if (a && b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } }
    ctx.stroke();
    ctx.setLineDash([6, 6]); linea3([-g * 1.4, ys + 0.02, 0], [-M.L * 0.7, ys + 0.02, 0], cols["--acento"], 1.5, 0.7); ctx.setLineDash([]);
    texto(t("bal.desde", { n: o.tirador ? o.tirador.n : "", d: num(B.d) }), [-g * 1.05, ys + 0.05, 0], cols["--texto-2"], 11, -6);
    if (!M.agua) { const sh = [[-M.L * 0.55, ys, -M.W * 0.55], [M.L * 0.55, ys, -M.W * 0.55], [M.L * 0.55, ys, M.W * 0.55], [-M.L * 0.55, ys, M.W * 0.55]].map((p) => proy(rotY(p, ang))); if (sh.every(Boolean)) { poli(sh); ctx.fillStyle = M.cat === "aviones" ? "rgba(0,0,0,.12)" : "rgba(0,0,0,.28)"; ctx.fill(); } }
    const vel = B.lento ? 0.25 : 1;
    const tt = disparo ? ((ahora - disparo.t0) / 1000) * vel : 99;
    const vuelo = Math.max(0.35, Math.min(1.1, sel.t));
    const fase = reducido() ? 99 : tt - vuelo;
    const entra = disparo && fase > 0 && (["penetra", "limite", "impacto"].includes(disparo.res.tipo) || disparo.frag.length > 0);
    const alfa = B.dentro ? 0.34 : entra ? Math.max(0.34, 1 - fase * 2.2) : 1;
    dibujarVehiculo(alfa);
    if (B.dentro || entra) dibujarModulos(B.dentro ? 1 : Math.min(1, fase * 2.5), disparo && fase > 0 ? fase : -1);
    if (disparo) {
      const { d, imp, res } = disparo;
      const fin = imp ? imp.p : disparo.punto;
      const col = cols[sel.col] || cols["--acento"];
      const tramo = Math.max(60, M.L * 3);
      const inicio = suma(fin, d, -tramo);
      if (fase < 0) {
        const f = Math.max(0, tt / vuelo), cab = suma(inicio, d, tramo * f), cola = suma(cab, d, -Math.min(tramo * 0.14, tramo * f));
        linea3(cola, cab, col, 3, 0.85); punto3(cab, 0.09 * Math.max(1, s * 0.5), "#fff", 18);
      } else {
        const e = Math.min(1, fase / 0.25);
        if (res.tipo === "fallo") { const cab = suma(fin, d, tramo * Math.min(1, fase)); linea3(suma(cab, d, -tramo * 0.14), cab, col, 3, 0.8 * (1 - Math.min(1, fase))); }
        if (imp && fase < 0.6) punto3(imp.p, (0.25 + e * 0.9) * Math.max(1, s * 0.5), "rgba(255,220,140,.9)", 30);
        if (imp && res.tipo === "rebote") {
          const rd = unit(suma(d, imp.n, -2 * pesc(d, imp.n)));
          const cab = suma(imp.p, rd, Math.min(1.4, fase) * 30 * s);
          linea3(imp.p, cab, col, 2.5, Math.max(0, 1 - fase / 1.6)); if (fase < 1.4) punto3(cab, 0.08 * s, "#fff", 14);
        }
        if (imp && (res.tipo === "no" || res.tipo === "rebote" || res.tipo === "sindatos")) for (const c of disparo.chispas) linea3(suma(imp.p, c.v, c.l * e * 0.3), suma(imp.p, c.v, c.l * e), "#ffc061", 1.6, Math.max(0, 1 - fase / 0.9));
        if (imp && entra) {
          for (const fr of disparo.frag) {
            const ft = fase - (fr.retraso || 0); if (ft <= 0) continue;
            const ori = suma(imp.p, d, fr.desde ?? 0.05);
            const k = Math.min(1, ft / 0.45), a = Math.max(0, 1 - Math.max(0, ft - 0.9) / 1.2);
            linea3(suma(ori, fr.v, fr.l * k * 0.5), suma(ori, fr.v, fr.l * k), fr.c > 0.6 ? "#ffd27a" : fr.c > 0.3 ? "#ff8a3d" : "#ff4d3a", 1.8, a);
          }
          if (sel.exp > 0 && fase < 1.2) punto3(suma(imp.p, d, disparo.frag.find((f) => f.retraso)?.desde ?? 0.1), (0.2 + fase * 1.6) * Math.max(1, Math.cbrt(sel.exp * 1000) * 0.4), "rgba(255,150,60,.5)", 40);
          if (fase < 1.6) texto(t(res.tipo === "no" ? "bal.r.detenido" : res.tipo === "impacto" ? "bal.r.impacto" : res.tipo === "limite" ? "bal.r.limite" : "bal.r.penetra"), suma(imp.p, [0, 1, 0], 1.8 * s), cols[res.tipo === "no" ? "--peligro" : "--ok"], 15);
        } else if (imp && fase < 2.2 && res.tipo !== "fallo") {
          texto(res.tipo === "no" && M.cat === "aviones" ? t("bal.r.detenido") : t(`bal.r.${res.tipo}`), suma(imp.p, [0, 1, 0], 1.2 * s), cols[res.tipo === "rebote" ? "--info" : "--peligro"] || "#fff", 15);
        }
      }
      if (fase > 2.6 || fase < 0) { const p = proy(disparo.punto); if (p) { ctx.beginPath(); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.arc(p[0], p[1], 7, 0, 7); ctx.moveTo(p[0] - 11, p[1]); ctx.lineTo(p[0] - 4, p[1]); ctx.moveTo(p[0] + 4, p[1]); ctx.lineTo(p[0] + 11, p[1]); ctx.stroke(); } }
    }
    requestAnimationFrame(dibujar);
  }
  const ptrs = new Map();
  let pinza = 0, movido = 0, ini = null;
  cv.addEventListener("pointerdown", (e) => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); cam.girar = false; movido = 0; ini = [e.clientX, e.clientY]; });
  cv.addEventListener("pointermove", (e) => {
    const a = ptrs.get(e.pointerId); if (!a) return;
    if (ptrs.size === 2) {
      const [p, q] = [...ptrs.values()], d0 = Math.hypot(p[0] - q[0], p[1] - q[1]);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      const [p2, q2] = [...ptrs.values()], d1 = Math.hypot(p2[0] - q2[0], p2[1] - q2[1]);
      if (pinza && d0) cam.r = Math.min(45 * s, Math.max(4 * s, cam.r * (d0 / d1)));
      pinza = 1; movido = 99; return;
    }
    if (ini && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) > 6) movido = 99;
    if (movido) {
      cam.yaw += (e.clientX - a[0]) * 0.008;
      if (e.pointerType === "mouse") cam.pitch = Math.min(1.45, Math.max(-0.4, cam.pitch + (e.clientY - a[1]) * 0.006));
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
  cv.addEventListener("wheel", (e) => { e.preventDefault(); cam.r = Math.min(45 * s, Math.max(4 * s, cam.r * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  function camara(k) {
    const [y, p, r] = camBase[k]; const a0 = { ...cam }, t1 = performance.now();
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
  return { parar, camara, disparar: () => disparar(B.apunta), estado: () => ({ ...cam, s }) };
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
