/* SpapeWT · balística en 3D y rendimiento de aviones (se descarga al abrirlas) */
export function instalar(G) {
const { D, t, esc, num, brTxt, bandera, nacion, leer, guardar, cargarJSON, cargarArmamentoDe, proyectilesDe } = G;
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
/* BALÍSTICA: trayectorias calculadas y una escena 3D que se puede girar  */
/* ---------------------------------------------------------------------- */
const B = { id: leer("bal-v", ""), d: leer("bal-d", 1000), lento: leer("bal-lento", false), exagera: leer("bal-exagera", true), quitar: new Set() };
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

async function balistica(cont) {
  if (!B.id || !D.porId.get(B.id)) B.id = ["germ_leopard_2a6", "us_m1a2_abrams", "ussr_t_80u"].find((x) => D.porId.get(x)) || D.vehiculos.find((v) => v.c === "tierra")?.id;
  const bs = buscador(["tierra", "costera", "flota", "helicopteros"], B.id, "data-bal-q");
  cont.innerHTML = `<div class="lab"><p class="nov-nota">${t("bal.sub")}</p>
    <div class="her-fila"><label class="her-campo ancho"><span>${t("bal.veh")}</span>${bs.html}</label></div>
    <div class="lab-zona" id="bal-zona"><div class="esqueleto" style="height:380px;border-radius:18px"></div></div></div>`;
  const raiz = cont.querySelector(".lab");
  raiz.addEventListener("change", (e) => {
    if (e.target.matches("[data-bal-q]")) { const id = bs.id(e.target.value); if (id) { B.id = id; B.quitar.clear(); guardar("bal-v", id); pintarBal(); } }
  });
  raiz.addEventListener("click", (e) => {
    const d = e.target.closest("[data-bal-d]");
    if (d) { B.d = Number(d.dataset.balD); guardar("bal-d", B.d); pintarBal(); return; }
    if (e.target.closest("[data-bal-lento]")) { B.lento = !B.lento; guardar("bal-lento", B.lento); pintarBal(true); return; }
    if (e.target.closest("[data-bal-exagera]")) { B.exagera = !B.exagera; guardar("bal-exagera", B.exagera); pintarBal(true); return; }
    const q = e.target.closest("[data-bal-p]");
    if (q) { const i = Number(q.dataset.balP); B.quitar.has(i) ? B.quitar.delete(i) : B.quitar.add(i); pintarBal(true); return; }
    const c = e.target.closest("[data-bal-cam]");
    if (c && B.escena) B.escena.camara(c.dataset.balCam);
  });
  await pintarBal();
}
async function pintarBal(mismaCamara) {
  const zona = document.getElementById("bal-zona");
  if (!zona) return;
  const id = B.id;
  const A = await cargarArmamentoDe([id]);
  if (id !== B.id) return;
  const proys = proyectilesDe(A, id).slice(0, 6);
  if (!proys.length) { zona.innerHTML = `<div class="vacio"><p>${t("bal.sin")}</p></div>`; return; }
  const todos = calcular(proys, B.d).map((r, i) => ({ ...r, col: COLORES[i % COLORES.length] }));
  const vis = todos.filter((r) => !B.quitar.has(r.i));
  const camAnt = mismaCamara && B.escena ? B.escena.estado() : null;
  B.escena?.parar();
  zona.innerHTML = `<div class="her-fila bal-ctrl">
      <div class="chips compactos" role="group" aria-label="${esc(t("bal.dist"))}">${[200, 500, 1000, 1500, 2000].map((d, i) => `<button class="chip ${d === B.d ? "activo" : ""}" style="--i:${i}" data-bal-d="${d}">${num(d)} m</button>`).join("")}</div>
      <div class="chips compactos"><button class="chip ${B.lento ? "activo" : ""}" data-bal-lento aria-pressed="${B.lento}">${t("bal.lenta")}</button><button class="chip ${B.exagera ? "activo" : ""}" data-bal-exagera aria-pressed="${B.exagera}">${t("bal.exagera")}</button></div></div>
    <div class="bal-escena"><canvas role="img" aria-label="${esc(t("bal.aria", { d: num(B.d) }))}"></canvas>
      <div class="bal-cams"><button class="boton" data-bal-cam="lado">${t("bal.vlat")}</button><button class="boton" data-bal-cam="canon">${t("bal.vcanon")}</button><button class="boton" data-bal-cam="arriba">${t("bal.varriba")}</button><button class="boton" data-bal-cam="girar">${t("bal.girar")}</button></div>
      <span class="bal-escala"></span></div>
    <div class="bal-leyenda">${todos.map((r) => `<button class="bal-p ${B.quitar.has(r.i) ? "fuera" : ""}" style="--c:var(${r.col})" data-bal-p="${r.i}" aria-pressed="${!B.quitar.has(r.i)}"><i></i>${esc(r.nom)}<small>${esc(r.tipo)}</small></button>`).join("")}</div>
    <h3 class="seccion-titulo">${t("bal.tabla", { d: num(B.d) })}</h3>
    <div class="ev-tabla-scroll"><table class="lab-tabla bal-tabla"><thead><tr><th>${t("bal.c.proy")}</th><th>${t("bal.c.v0")}</th><th>${t("bal.c.t")}</th><th>${t("bal.c.vd")}</th><th>${t("bal.c.alza")}</th><th>${t("bal.c.caida")}</th><th>${t("bal.c.pen")}</th></tr></thead>
      <tbody>${todos.map((r, i) => `<tr class="revela" style="--i:${i}"><td><span class="bal-pt" style="--c:var(${r.col})"></span>${esc(r.nom)} <small>${esc(r.tipo)}</small></td><td>${num(Math.round(r.v0))} m/s</td><td>${n1(r.t, 2)} s</td><td>${num(Math.round(r.vd))} m/s</td><td>${n1(r.alza, 1)} mil</td><td>${r.caida == null ? "—" : `${n1(r.caida, r.caida > -10 ? 2 : 0)} m`}</td><td>${r.pen == null ? "—" : `${num(Math.round(r.pen))} mm`}</td></tr>`).join("")}</tbody></table></div>
    <p class="pen-nota">${t("bal.nota")}</p>`;
  B.escena = escena(zona.querySelector("canvas"), vis, B.d, camAnt);
  zona.querySelector(".bal-escala").textContent = B.escena.escala > 1.05 ? t("bal.altura", { n: n1(B.escena.escala, 0) }) : t("bal.altreal");
}

/* Escena 3D hecha a mano en un canvas: proyección en perspectiva con cámara orbital */
function escena(cv, tray, dist, camAnt) {
  const ctx = cv.getContext("2d");
  const n = tray.length;
  const carril = Math.max(8, dist * 0.045);
  const zDe = (i) => (i - (n - 1) / 2) * carril;
  const maxAlto = Math.max(0.5, ...tray.map((r) => r.alto - 2));
  const escala = B.exagera ? Math.max(1, (dist * 0.2) / maxAlto) : 1;
  const cam = camAnt || { yaw: -0.55, pitch: 0.3, r: dist * 0.85, girar: false };
  const centro = [dist / 2, dist * 0.06, 0];
  let W = 0, H = 0, dpr = 1, vivo = true, t0 = performance.now(), cols = {}, ultCol = 0;
  const lento = B.lento ? 0.25 : 1;
  const yv = (y) => Math.max(0, 2 + (y - 2) * escala); // altura que se dibuja
  const sim = Math.max(1, dist / 400); // tamaño de los símbolos (cañón y blancos)
  const duracion = Math.max(...tray.map((r) => r.t), 0.1);
  function medir() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  const ro = new ResizeObserver(medir); ro.observe(cv); medir();
  if (!camAnt && W < 520) cam.r = dist * 1.3;
  function proy([x, y, z]) {
    const px = x - centro[0], py = y - centro[1], pz = z - centro[2];
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const x1 = px * cy - pz * sy, z1 = px * sy + pz * cy;
    const y2 = py * cp - z1 * sp, z2 = py * sp + z1 * cp;
    const prof = cam.r - z2;
    if (prof < 1) return null;
    const f = Math.min(W * 0.95, H * 1.5) / prof;
    return [W / 2 + x1 * f, H * 0.58 - y2 * f, prof];
  }
  const linea = (a, b) => { const p = proy(a), q = proy(b); if (!p || !q) return; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
  function texto(s, pos, color, tam = 12, alin = "center", dy = 0) {
    const p = proy(pos); if (!p) return;
    ctx.font = `600 ${tam}px system-ui, sans-serif`; ctx.textAlign = alin; ctx.fillStyle = color; ctx.fillText(s, p[0], p[1] + dy);
  }
  function caja(x, y, z, lx, ly, lz, relleno, borde, alfa = 1) {
    const v = []; for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) v.push([x + (a - 0.5) * lx, y + b * ly, z + (c - 0.5) * lz]);
    const caras = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]];
    const ps = v.map(proy); if (ps.some((p) => !p)) return;
    caras.map((c) => [c, c.reduce((s, i) => s + ps[i][2], 0)]).sort((a, b) => b[1] - a[1]).forEach(([c]) => {
      ctx.beginPath(); c.forEach((i, k) => (k ? ctx.lineTo : ctx.moveTo).call(ctx, ps[i][0], ps[i][1])); ctx.closePath();
      ctx.fillStyle = relleno; ctx.globalAlpha = alfa; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = borde; ctx.lineWidth = 1; ctx.stroke();
    });
  }
  function posEn(r, tt) {
    const pts = r.pts;
    if (tt >= r.t) return pts[pts.length - 1];
    let i = Math.min(pts.length - 2, Math.floor(tt / 0.01));
    while (i > 0 && pts[i][2] > tt) i--;
    while (i < pts.length - 2 && pts[i + 1][2] < tt) i++;
    const a = pts[i], b = pts[i + 1], f = (tt - a[2]) / Math.max(1e-6, b[2] - a[2]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2]];
  }
  function dibujar(ahora) {
    if (!vivo) return;
    if (!cv.isConnected) { parar(); return; }
    if (!ultCol || ahora - ultCol > 1000) { ultCol = ahora || 1; cols = Object.fromEntries(["--superficie", "--superficie-2", "--fondo-2", "--borde-2", "--texto-2", "--texto-3", "--texto", ...COLORES].map((k) => [k, css(k)])); }
    if (cam.girar && !reducido()) cam.yaw += 0.0025;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, cols["--fondo-2"]); grad.addColorStop(1, cols["--superficie"]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    // Suelo: cuadrícula cada 10 % de la distancia y marcas en metros
    const ancho = Math.max(carril * (n + 1), dist * 0.12), x1 = dist * 1.08;
    ctx.beginPath(); ctx.strokeStyle = cols["--borde-2"]; ctx.lineWidth = 1;
    const paso = dist <= 500 ? 50 : dist <= 1000 ? 100 : 250;
    for (let x = 0; x <= x1; x += paso) linea([x, 0, -ancho], [x, 0, ancho]);
    for (let z = -ancho; z <= ancho + 0.1; z += ancho / 3) linea([0, 0, z], [x1, 0, z]);
    ctx.stroke();
    for (let x = 0; x <= dist; x += paso * (dist <= 500 ? 2 : 2)) texto(`${num(x)} m`, [x, 0, -ancho - carril * 0.6], cols["--texto-3"], 11);
    // Cañón (un tanque de caja) y blancos al final de cada carril
    caja(-4 * sim, 0, 0, 7 * sim, 2.2 * sim, 3.6 * sim, cols["--superficie-2"] || cols["--superficie"], cols["--texto-3"]);
    tray.forEach((r, i) => caja(dist + sim, 0, zDe(i), sim, 2.6 * sim, Math.min(carril * 0.7, 3.6 * sim), cols[r.col], cols[r.col], 0.3));
    const tt = ((Math.max(0, ahora - t0) / 1000) * lento) % (duracion + 1.4);
    // Trayectorias: la parte ya recorrida, con estela más clara al final
    tray.forEach((r, i) => {
      const z = zDe(i), c = cols[r.col];
      ctx.beginPath(); ctx.strokeStyle = c; ctx.globalAlpha = 0.22; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
      r.pts.forEach((p, k) => { const q = proy([p[0], yv(p[1]), z]); if (q) (k ? ctx.lineTo : ctx.moveTo).call(ctx, q[0], q[1]); });
      ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      const hasta = reducido() ? r.t : Math.min(tt, r.t);
      ctx.beginPath(); ctx.lineWidth = 2.4; ctx.strokeStyle = c;
      let primero = true;
      for (const p of r.pts) { if (p[2] > hasta) break; const q = proy([p[0], yv(p[1]), z]); if (q) { (primero ? ctx.moveTo : ctx.lineTo).call(ctx, q[0], q[1]); primero = false; } }
      const cab = posEn(r, hasta), qc = proy([cab[0], yv(cab[1]), z]);
      if (qc) ctx.lineTo(qc[0], qc[1]);
      ctx.stroke();
      if (qc && tt < r.t && !reducido()) {
        ctx.beginPath(); ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 14; ctx.arc(qc[0], qc[1], 4.2, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      }
      if (tt >= r.t || reducido()) {
        const imp = proy([dist, yv(r.pts[r.pts.length - 1][1]), z]);
        const edad = reducido() ? 1 : tt - r.t;
        if (imp && edad < 0.8) { ctx.beginPath(); ctx.strokeStyle = c; ctx.globalAlpha = 1 - edad / 0.8; ctx.lineWidth = 2; ctx.arc(imp[0], imp[1], 4 + edad * 40, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
        texto(`${n1(r.t, 2)} s`, [dist + sim, 2.6 * sim, z], c, 12, "center", -8 - i * 15);
      }
    });
    requestAnimationFrame(dibujar);
  }
  // Ratón: arrastrar gira (y sube o baja la cámara); rueda acerca. Táctil: arrastrar en horizontal gira, dos dedos acercan.
  const ptrs = new Map();
  let pinza = 0;
  cv.addEventListener("pointerdown", (e) => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); cam.girar = false; });
  cv.addEventListener("pointermove", (e) => {
    const a = ptrs.get(e.pointerId); if (!a) return;
    if (ptrs.size === 2) {
      const [p, q] = [...ptrs.values()], d0 = Math.hypot(p[0] - q[0], p[1] - q[1]);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      const [p2, q2] = [...ptrs.values()], d1 = Math.hypot(p2[0] - q2[0], p2[1] - q2[1]);
      if (pinza && d0) cam.r = Math.min(dist * 3, Math.max(dist * 0.15, cam.r * (d0 / d1)));
      pinza = 1; return;
    }
    cam.yaw += (e.clientX - a[0]) * 0.008;
    if (e.pointerType === "mouse") cam.pitch = Math.min(1.45, Math.max(0.02, cam.pitch + (e.clientY - a[1]) * 0.006));
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  });
  const soltar = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinza = 0; };
  cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
  cv.addEventListener("wheel", (e) => { e.preventDefault(); cam.r = Math.min(dist * 3, Math.max(dist * 0.15, cam.r * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  const vistas = { lado: [0, 0.06, 0.8], canon: [-Math.PI / 2, 0.14, 0.62], arriba: [0, 1.42, 1.0] };
  function camara(k) {
    if (k === "girar") { cam.girar = !cam.girar; return; }
    const [y, p, r] = vistas[k]; const ini = { ...cam }, t1 = performance.now();
    const paso = (ah) => { const f = Math.min(1, (ah - t1) / 600), e = 1 - (1 - f) ** 3; cam.yaw = ini.yaw + (y - ini.yaw) * e; cam.pitch = ini.pitch + (p - ini.pitch) * e; cam.r = ini.r + (dist * r - ini.r) * e; if (f < 1) requestAnimationFrame(paso); };
    cam.girar = false; requestAnimationFrame(paso);
  }
  function parar() { vivo = false; ro.disconnect(); }
  requestAnimationFrame(dibujar);
  return { parar, camara, estado: () => ({ ...cam }), escala };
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
