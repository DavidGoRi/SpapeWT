/* «Lo mío › Repeticiones» (visor 2D de .wrpl), mapas de calor y «Lo mío › En directo» (servidor local del juego, puerto 8111) */
export function instalar(G) {
const { $, D, Garaje, aviso, cargarMapas, esc, guardar, leer, locale, num, t } = G;

/* ---------------------------------------------------------------- lector */
// El lector es el de WTACRP (MIT, docs/wtacrp/): se carga solo la primera vez y trabaja en segundo plano (Web Worker)
let promLector = null;
const cargarScript = (src) => new Promise((ok, mal) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => mal(new Error(src)); document.head.appendChild(s); });
const lector = () => (promLector ||= (async () => {
  for (const f of ["vendor/fzstd.min.js", "ecs-comps.js", "ecs-names.js", "wrpl-parse.js"]) await cargarScript(`wtacrp/${f}`);
  return window.WRPLParse;
})());
const leerArchivo = async (f) => (await lector()).parse(await f.arrayBuffer(), { fileName: f.name });

/* ------------------------------------------------------------ utilidades */
const idVeh = (id) => String(id || "").replace(/^.*\//, "");
const nomVeh = (id) => {
  const k = idVeh(id);
  if (!k) return "";
  const v = D.porId.get(k) || D.porId.get(k.toLowerCase());
  return v ? v.n : k.replace(/^(germ|ussr|us|uk|jp|it|fr|cn|sw|il)_/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function posicion(u, tt) {
  if (u.muere != null && tt > u.muere + 0.5) return null;
  const f = (tt - u.t0) * u.hz;
  if (!(f >= 0) || f > u.n - 1) return null;
  const i = Math.floor(f), a = f - i, j = Math.min(i + 1, u.n - 1);
  const x0 = u.x[i], y0 = u.y[i];
  if (!Number.isFinite(x0) || !Number.isFinite(y0)) return null;
  let x1 = u.x[j], y1 = u.y[j];
  if (!Number.isFinite(x1) || !Number.isFinite(y1)) { x1 = x0; y1 = y0; }
  return [x0 + (x1 - x0) * a, y0 + (y1 - y0) * a];
}
// Último punto conocido (para marcar dónde cayó una unidad)
function ultima(u, tt) {
  const f = Math.min(u.n - 1, Math.floor((tt - u.t0) * u.hz));
  for (let i = f; i >= 0 && i > f - 200; i--) if (Number.isFinite(u.x[i]) && Number.isFinite(u.y[i])) return [u.x[i], u.y[i]];
  return null;
}

/* Convierte lo que devuelve el lector en lo que usa el visor */
async function analizar(m) {
  const h = m.meta.replayHeader || {}, yo = m.meta.player || {}, sq = m.meta.squad || {};
  const yoId = String(yo.userId || sq.authorUserId || "");
  const yoNom = sq.authorName || String(yo.name || "").split(" ").pop();
  const bt = String(h.battleType || "").toLowerCase();
  const mapas = (await cargarMapas()).mapas || [];
  const mapa = mapas.find((x) => x.co && (x.va || []).some((v) => v.k === bt)) || null;
  const porEnt = new Map();
  const units = m.units.filter((u) => u.n > 1).map((u) => {
    const x = {
      ent: u.entityId, lado: u.side === "ally" ? "a" : u.side === "enemy" ? "e" : "n", aire: u.domain === "air", fijo: !!u.static,
      jug: u.player || "", mio: (!!yoId && String(u.playerUserId || "") === yoId) || (!!yoNom && u.player === yoNom), veh: u.vehicle || u.vehicleName || "",
      t0: u.t0, hz: u.hz, n: u.n, x: u.x, y: u.y, hdg: u.hdg, muere: Number.isFinite(u.deathTickRaw) ? u.deathTickRaw / 256000 : null,
    };
    if (x.mio) x.jug = yoNom;
    if (u.entityId) porEnt.set(u.entityId, x);
    // Tierra y naval: los eventos las nombran «uid-N» con su groundUid (entityId viene vacío)
    if (u.groundUid != null && !porEnt.has(`uid-${u.groundUid}`)) porEnt.set(`uid-${u.groundUid}`, x);
    return x;
  });
  const fin = Math.max(Number(m.meta.matchResults?.matchSeconds) || 0, ...units.map((u) => u.t0 + (u.n - 1) / u.hz));
  const ini = Math.max(0, Math.min(...units.map((u) => u.t0)));
  const yoUs = units.filter((x) => x.mio);
  const bajas = m.events.filter((e) => e.kind === "kill").map((e) => {
    const v = porEnt.get(e.victimEntityId), k = porEnt.get(e.entityId);
    const p = (v && (posicion(v, e.t) || ultima(v, e.t))) || (Number.isFinite(e.x) ? [e.x, e.y] : null);
    const mia = !e.noKiller && ((k && k.mio) || (!!yoNom && e.actor === yoNom));
    const muero = (v && v.mio) || (!!yoNom && e.target === yoNom);
    // Si el registro no dice qué unidad disparó pero la baja es tuya, cuenta tu posición en ese momento
    const kp = (k && posicion(k, e.t)) || (mia ? yoUs.map((u) => posicion(u, e.t)).find(Boolean) || null : null);
    return { t: e.t, p, kp, quien: e.actor || nomVeh(e.actorVehicle), vq: e.actorVehicle, a: e.target || nomVeh(e.targetVehicle), va: e.targetVehicle,
      arma: e.weapon || "", sin: !!e.noKiller, mia, muero, ladoV: v ? v.lado : "n" };
  });
  // Lo que se guarda para el mapa de calor (posiciones redondeadas a metros)
  const r = (p) => [Math.round(p[0]), Math.round(p[1])];
  const tr = [];
  for (const u of units.filter((x) => x.mio)) for (let tt = u.t0; tt <= u.t0 + (u.n - 1) / u.hz; tt += 8) { const p = posicion(u, tt); if (p) tr.push(r(p)); }
  // Para la estrategia por mapa (v 2): bando, punto de salida, resultado propio y distancia de tus bajas
  const res = (m.meta.matchResults?.raw?.player || []).find((p) => String(p.userId) === yoId) || null;
  const mias = units.filter((x) => x.mio).sort((a, b) => a.t0 - b.t0);
  const sp = mias.length ? posicion(mias[0], mias[0].t0) : null;
  const dk = bajas.filter((b) => b.mia && b.p && b.kp).map((b) => Math.round(Math.hypot(b.p[0] - b.kp[0], b.p[1] - b.kp[1])));
  const calor = { k: `${yoId}-${h.startTime || 0}`, m: bt, t: h.startTime || 0,
    mu: bajas.filter((b) => b.muero && b.p).map((b) => r(b.p)), ba: bajas.filter((b) => b.mia && b.p).map((b) => r(b.p)), to: bajas.filter((b) => b.p).map((b) => r(b.p)), tr,
    v: 2, eq: res?.team ?? null, sp: sp ? r(sp) : null, dk, vh: mias[0]?.veh || "",
    ki: res ? (res.kills || 0) + (res.groundKills || 0) + (res.navalKills || 0) : null, de: res ? res.deaths || 0 : null, sc: res ? res.score || 0 : null, as: res ? res.assists || 0 : null,
    dur: Math.round(Number(m.meta.matchResults?.matchSeconds) || 0) };
  return { mapa, bt, h, yoNom, units, bajas, ini, fin, calor, aire: units.some((u) => u.aire && !u.fijo) };
}
function guardarCalor(lista) {
  const C = leer("calor", {});
  let nuevas = 0;
  for (const c of lista) { if (!C[c.k]) nuevas++; C[c.k] = c; }
  guardar("calor", C);
  return nuevas;
}

/* ------------------------------------------------------------------ visor */
const V = { a: null, tt: 0, play: false, vel: 4, rastro: true, nombres: true, sel: null, vista: null, img: null };
const COL = { a: "#4da3ff", e: "#ff5a5a", n: "#b9b9b9", mio: "#ffc531" };

function encuadreInicial(a) {
  if (a.mapa) {
    const [x0, z0, x1, z1] = a.mapa.co;
    // Solo la zona donde de verdad se movió alguien (con margen), dentro del mapa
    const xs = [], ys = [];
    for (const u of a.units) if (!u.fijo) for (let i = 0; i < u.n; i += 10) if (Number.isFinite(u.x[i])) { xs.push(u.x[i]); ys.push(u.y[i]); }
    if (xs.length) {
      xs.sort((p, q) => p - q); ys.sort((p, q) => p - q);
      const q = (arr, f) => arr[Math.floor((arr.length - 1) * f)];
      const bx0 = Math.max(x0, q(xs, 0.02)), bx1 = Math.min(x1, q(xs, 0.98)), by0 = Math.max(z0, q(ys, 0.02)), by1 = Math.min(z1, q(ys, 0.98));
      return { cx: (bx0 + bx1) / 2, cz: (by0 + by1) / 2, lado: Math.max(bx1 - bx0, by1 - by0, 1500) * 1.2 };
    }
    return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, lado: Math.max(x1 - x0, z1 - z0) };
  }
  const xs = [], ys = [];
  for (const u of a.units) for (let i = 0; i < u.n; i += 10) if (Number.isFinite(u.x[i])) { xs.push(u.x[i]); ys.push(u.y[i]); }
  const mn = (v) => Math.min(...v), mx = (v) => Math.max(...v);
  return xs.length ? { cx: (mn(xs) + mx(xs)) / 2, cz: (mn(ys) + mx(ys)) / 2, lado: Math.max(mx(xs) - mn(xs), mx(ys) - mn(ys), 1500) * 1.1 } : { cx: 0, cz: 0, lado: 10000 };
}

function dibujar() {
  const cv = $("#rep-lienzo"), a = V.a;
  if (!cv || !a) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const vw = V.vista, s = Math.min(W, H) / vw.lado;
  const P = (x, z) => [(x - vw.cx) * s + W / 2, (vw.cz - z) * s + H / 2];
  c.fillStyle = "#0d1117"; c.fillRect(0, 0, W, H);
  if (a.mapa && V.img?.complete && V.img.naturalWidth) {
    const [x0, z0, x1, z1] = a.mapa.co, [px, py] = P(x0, z1);
    c.drawImage(V.img, px, py, (x1 - x0) * s, (z1 - z0) * s);
  } else {
    // Sin imagen del mapa: cuadrícula de 1 km
    c.strokeStyle = "rgba(255,255,255,.07)"; c.lineWidth = 1;
    const paso = 1000 * s, ox = ((W / 2 - vw.cx * s) % paso + paso) % paso, oy = ((H / 2 + vw.cz * s) % paso + paso) % paso;
    for (let x = ox; x < W; x += paso) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = oy; y < H; y += paso) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  }
  const tt = V.tt;
  // Bajas de los últimos 25 s: aspa donde cayó y, los 3 primeros segundos, la línea desde quien disparó
  for (const b of a.bajas) {
    if (!b.p || b.t > tt || b.t < tt - 25) continue;
    const f = 1 - (tt - b.t) / 25, [x, y] = P(...b.p);
    if (b.kp && tt - b.t < 3) { const [kx, ky] = P(...b.kp); c.strokeStyle = `rgba(255,230,140,${(1 - (tt - b.t) / 3) * 0.9})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(kx, ky); c.lineTo(x, y); c.stroke(); }
    c.strokeStyle = b.muero ? `rgba(255,197,49,${f})` : b.mia ? `rgba(120,255,160,${f})` : `rgba(255,255,255,${f * 0.75})`;
    c.lineWidth = b.mia || b.muero ? 3 : 2;
    const r = b.mia || b.muero ? 8 : 5.5;
    c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke();
  }
  const visibles = [];
  for (const u of a.units) {
    const p = posicion(u, tt);
    if (!p) continue;
    const [x, y] = P(...p);
    if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
    const col = u.mio ? COL.mio : COL[u.lado];
    if (V.rastro && !u.fijo) {
      c.strokeStyle = col; c.lineWidth = u.mio ? 2 : 1.2; c.globalAlpha = 0.45; c.beginPath();
      let primero = true;
      for (let k = Math.max(u.t0, tt - (u.aire ? 30 : 60)); k <= tt; k += u.aire ? 0.5 : 2) { const q = posicion(u, k); if (!q) { primero = true; continue; } const [qx, qy] = P(...q); primero ? c.moveTo(qx, qy) : c.lineTo(qx, qy); primero = false; }
      c.lineTo(x, y); c.stroke(); c.globalAlpha = 1;
    }
    c.fillStyle = col; c.strokeStyle = "rgba(0,0,0,.75)"; c.lineWidth = 1.5;
    if (u.fijo) { c.globalAlpha = 0.55; c.fillRect(x - 2.5, y - 2.5, 5, 5); c.globalAlpha = 1; }
    else if (u.aire) {
      const i = Math.min(u.n - 1, Math.max(0, Math.round((tt - u.t0) * u.hz))), hd = Number(u.hdg?.[i]);
      c.save(); c.translate(x, y); c.rotate(((Number.isFinite(hd) ? hd : 0) * Math.PI) / 180);
      const r = u.mio ? 9 : 7; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.7, r * 0.8); c.lineTo(0, r * 0.35); c.lineTo(-r * 0.7, r * 0.8); c.closePath(); c.fill(); c.stroke(); c.restore();
    } else { c.beginPath(); c.arc(x, y, u.mio ? 7 : u.jug ? 5.5 : 3.5, 0, Math.PI * 2); c.fill(); c.stroke(); }
    if (u === V.sel) { c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.stroke(); }
    if (V.nombres && (u.jug || u === V.sel) && !u.fijo) {
      c.font = `${u.mio ? 700 : 600} 11.5px system-ui, sans-serif`; c.textAlign = "center"; c.lineWidth = 3; c.strokeStyle = "rgba(0,0,0,.8)";
      const txt = u === V.sel ? `${u.jug || ""}${u.jug ? " · " : ""}${nomVeh(u.veh)}` : u.jug;
      c.strokeText(txt, x, y - 11); c.fillStyle = u.mio ? COL.mio : "#fff"; c.fillText(txt, x, y - 11);
    }
    visibles.push([u, x, y]);
  }
  V.visibles = visibles;
}

function pintarTiempo() {
  const a = V.a, r = $("#rep-t"), l = $("#rep-tl");
  if (r) r.value = String(V.tt);
  if (l) l.textContent = `${mmss(V.tt - a.ini)} / ${mmss(a.fin - a.ini)}`;
  // Marca en el registro las bajas que ya han pasado
  const ult = a.bajas.filter((b) => b.t <= V.tt).length;
  if (ult !== V.ultBaja) {
    V.ultBaja = ult;
    document.querySelectorAll("#rep-reg [data-rep-ir]").forEach((el, i) => el.classList.toggle("pasada", i < ult));
  }
}
function bucle(ahora) {
  if (!$("#rep-lienzo")) { V.play = false; V.raf = null; return; }
  if (V.play) {
    const dt = V.ultimo ? Math.min(0.25, (ahora - V.ultimo) / 1000) : 0;
    V.tt = Math.min(V.a.fin, V.tt + dt * V.vel);
    if (V.tt >= V.a.fin) { V.play = false; botonPlay(); }
  }
  V.ultimo = ahora;
  dibujar(); pintarTiempo();
  V.raf = requestAnimationFrame(bucle);
}
function botonPlay() { const b = $("[data-rep-play]"); if (b) { b.innerHTML = `<svg><use href="#${V.play ? "i-pausa" : "i-play"}"/></svg>`; b.setAttribute("aria-label", t(V.play ? "rep.pausa" : "rep.play")); } }

function htmlVisor(a) {
  const nm = a.mapa ? (G.L === "es" ? a.mapa.es : a.mapa.en) : a.bt.replace(/_/g, " ");
  const fecha = a.h.startTime ? new Date(a.h.startTime * 1000).toLocaleString(locale(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  const mias = a.bajas.filter((b) => b.mia).length, muertes = a.bajas.filter((b) => b.muero).length;
  const mio = a.units.find((u) => u.mio);
  const fila = (b, i) => `<button class="rep-ev ${b.mia ? "mia" : ""} ${b.muero ? "muero" : ""}" data-rep-ir="${b.t}" style="--i:${Math.min(i, 30)}"><time>${mmss(b.t - a.ini)}</time>
    <span>${b.sin ? `<b>${esc(b.a)}</b> ${t("rep.estrella")}` : `<b>${esc(b.quien || "?")}</b> <small>${esc(nomVeh(b.vq))}</small> → <b>${esc(b.a || "?")}</b> <small>${esc(nomVeh(b.va))}</small>`}</span></button>`;
  return `<div class="rep-cab"><div><h3>${esc(nm)}</h3><p>${esc(fecha)}${mio ? ` · ${esc(nomVeh(mio.veh))}` : ""}</p></div>
      <div class="rep-cifras"><span><b>${num(mias)}</b>${t("rep.tuyas")}</span><span><b>${num(muertes)}</b>${t("rep.muertes")}</span><span><b>${num(a.bajas.length)}</b>${t("rep.total")}</span></div></div>
    <div class="rep-escena"><canvas id="rep-lienzo" role="img" aria-label="${esc(t("rep.lienzo", { m: nm }))}"></canvas>
      <div class="rep-zoom"><button class="boton" data-rep-zoom="1.4" aria-label="${esc(t("rep.acercar"))}">+</button><button class="boton" data-rep-zoom="0.7" aria-label="${esc(t("rep.alejar"))}">−</button><button class="boton" data-rep-zoom="0" aria-label="${esc(t("rep.centrar"))}"><svg><use href="#i-mapa"/></svg></button></div>
      <div class="rep-ley"><span class="mio">${t("rep.tu")}</span><span class="a">${t("rep.aliados")}</span><span class="e">${t("rep.enemigos")}</span></div></div>
    <div class="rep-mandos">
      <button class="boton primario rep-play" data-rep-play aria-label="${esc(t("rep.play"))}"><svg><use href="#i-play"/></svg></button>
      <input type="range" id="rep-t" min="${a.ini}" max="${a.fin}" step="0.1" value="${a.ini}" aria-label="${esc(t("rep.tiempo"))}">
      <span id="rep-tl" class="rep-tl"></span>
    </div>
    <div class="her-fila rep-ops"><div class="chips compactos">${[1, 4, 10, 30].map((x, i) => `<button class="chip ${V.vel === x ? "activo" : ""}" style="--i:${i}" data-rep-vel="${x}">${x}×</button>`).join("")}</div>
      <div class="chips compactos"><button class="chip ${V.rastro ? "activo" : ""}" data-rep-op="rastro" aria-pressed="${V.rastro}">${t("rep.rastros")}</button><button class="chip ${V.nombres ? "activo" : ""}" data-rep-op="nombres" aria-pressed="${V.nombres}">${t("rep.nombres")}</button></div></div>
    <p class="rep-ayuda">${t("rep.ayuda")}</p>
    <h3 class="seccion-titulo">${t("rep.registro")}</h3>
    <div class="rep-reg" id="rep-reg">${a.bajas.length ? a.bajas.map(fila).join("") : `<p class="mods-sub">${t("rep.sinbajas")}</p>`}</div>`;
}

function montarLienzo() {
  const cv = $("#rep-lienzo");
  if (!cv) return;
  const punteros = new Map();
  let arrastre = null, pellizco = null, movido = false;
  const aMundo = (sx, sy) => { const r = cv.getBoundingClientRect(), s = Math.min(r.width, r.height) / V.vista.lado; return [V.vista.cx + (sx - r.left - r.width / 2) / s, V.vista.cz - (sy - r.top - r.height / 2) / s]; };
  const zoom = (f, sx, sy) => {
    const [wx, wz] = sx == null ? [V.vista.cx, V.vista.cz] : aMundo(sx, sy);
    V.vista.lado = Math.min(200000, Math.max(250, V.vista.lado / f));
    if (sx != null) { const [nx, nz] = aMundo(sx, sy); V.vista.cx += wx - nx; V.vista.cz += wz - nz; }
  };
  V.zoom = zoom;
  cv.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); }, { passive: false });
  cv.addEventListener("pointerdown", (e) => {
    cv.setPointerCapture(e.pointerId); punteros.set(e.pointerId, [e.clientX, e.clientY]); movido = false;
    if (punteros.size === 1) arrastre = { x: e.clientX, y: e.clientY, cx: V.vista.cx, cz: V.vista.cz };
    if (punteros.size === 2) { const [p, q] = [...punteros.values()]; pellizco = { d: Math.hypot(p[0] - q[0], p[1] - q[1]), lado: V.vista.lado }; arrastre = null; }
  });
  cv.addEventListener("pointermove", (e) => {
    if (!punteros.has(e.pointerId)) return;
    punteros.set(e.pointerId, [e.clientX, e.clientY]);
    if (pellizco && punteros.size === 2) { const [p, q] = [...punteros.values()]; const d = Math.hypot(p[0] - q[0], p[1] - q[1]); V.vista.lado = Math.min(200000, Math.max(250, pellizco.lado * pellizco.d / Math.max(1, d))); movido = true; return; }
    if (arrastre) {
      const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) movido = true;
      const r = cv.getBoundingClientRect(), s = Math.min(r.width, r.height) / V.vista.lado;
      V.vista.cx = arrastre.cx - dx / s; V.vista.cz = arrastre.cz + dy / s;
    }
  });
  const soltar = (e) => {
    punteros.delete(e.pointerId);
    if (punteros.size < 2) pellizco = null;
    if (!punteros.size) {
      if (!movido && V.visibles) {
        // Toque sin arrastrar: selecciona la unidad más cercana (muestra su vehículo)
        const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        let mejor = null, dm = 22;
        for (const [u, ux, uy] of V.visibles) { const d = Math.hypot(ux - x, uy - y); if (d < dm && !u.fijo) { dm = d; mejor = u; } }
        V.sel = mejor === V.sel ? null : mejor;
      }
      arrastre = null;
    }
  };
  cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
  cv.addEventListener("dblclick", () => { V.vista = encuadreInicial(V.a); });
}

async function abrirEnVisor(a, cont) {
  V.a = a; V.tt = a.ini; V.play = false; V.sel = null; V.ultBaja = -1; V.vista = encuadreInicial(a);
  V.img = null;
  if (a.mapa) { V.img = new Image(); V.img.src = `datos/mapas/${encodeURIComponent(a.mapa.tex)}.webp`; }
  const zona = cont.querySelector("#rep-visor");
  zona.innerHTML = htmlVisor(a);
  zona.hidden = false;
  montarLienzo(); botonPlay();
  if (!V.raf) V.raf = requestAnimationFrame(bucle);
  zona.scrollIntoView({ behavior: "smooth", block: "start" });
}

function textoCalor() {
  const C = Object.values(leer("calor", {}));
  return C.length ? t("rep.calorhay", { n: num(C.length) }) : t("rep.calorno");
}
async function cargarVarias(files, cont) {
  const est = cont.querySelector(".rep-estado");
  // Las partidas ya leídas se vuelven a guardar si son de antes de la estrategia por mapa (sin «v»)
  const C = leer("calor", {}), hechas = new Set(Object.keys(C).filter((k) => C[k].v >= 2));
  const lista = []; let mal = 0, i = 0;
  for (const f of files) {
    i++;
    if (est) est.textContent = t("rep.leyendo", { n: i, t: files.length, f: f.name });
    try { const a = await analizar(await leerArchivo(f)); if (!hechas.has(a.calor.k)) lista.push(a.calor); if (files.length === 1) { await abrirEnVisor(a, cont); } }
    catch (e) { mal++; console.warn("No se pudo leer", f.name, e); }
  }
  const nuevas = guardarCalor(lista);
  if (est) est.textContent = files.length > 1 || mal ? t("rep.hecho", { n: num(nuevas), m: num(mal) }) : "";
  const cc = cont.querySelector(".rep-calor"); if (cc) cc.textContent = textoCalor();
}

function pintarRepe(cont) {
  cont.innerHTML = `<p class="nov-nota">${t("rep.sub")}</p>
    <div class="gar-imp rep-imp"><p>${t("rep.como")}</p>
      <div class="lector-acciones"><label class="boton primario"><svg><use href="#i-play"/></svg>${t("rep.abrir")}<input type="file" accept=".wrpl" hidden data-rep-uno></label>
        <label class="boton"><svg><use href="#i-mapa"/></svg>${t("rep.varias")}<input type="file" accept=".wrpl" multiple hidden data-rep-varias></label></div>
      <p class="rep-estado" aria-live="polite"></p><p class="rep-calor">${textoCalor()}</p></div>
    <div id="rep-visor" hidden></div>
    <p class="pen-nota">${t("rep.nota")}</p>`;
  if (V.a) abrirEnVisor(V.a, cont);
  if (cont.dataset.repMontado) return;
  cont.dataset.repMontado = "1";
  cont.addEventListener("change", (e) => {
    const inp = e.target.closest("[data-rep-uno], [data-rep-varias]");
    if (!inp || !inp.files.length) return;
    const fs = [...inp.files]; inp.value = "";
    cargarVarias(fs, cont).catch((err) => { const est = cont.querySelector(".rep-estado"); if (est) est.textContent = t("rep.error"); console.warn(err); });
  });
  cont.addEventListener("input", (e) => { if (e.target.id === "rep-t") { V.tt = Number(e.target.value); } });
  cont.addEventListener("click", (e) => {
    if (!V.a) return;
    if (e.target.closest("[data-rep-play]")) { if (V.tt >= V.a.fin) V.tt = V.a.ini; V.play = !V.play; botonPlay(); return; }
    const z = e.target.closest("[data-rep-zoom]");
    if (z) { const f = Number(z.dataset.repZoom); if (f) V.zoom?.(f); else V.vista = encuadreInicial(V.a); return; }
    const ve = e.target.closest("[data-rep-vel]");
    if (ve) { V.vel = Number(ve.dataset.repVel); cont.querySelectorAll("[data-rep-vel]").forEach((b) => b.classList.toggle("activo", b === ve)); return; }
    const op = e.target.closest("[data-rep-op]");
    if (op) { const k = op.dataset.repOp; V[k] = !V[k]; op.classList.toggle("activo", V[k]); op.setAttribute("aria-pressed", V[k]); return; }
    const ir = e.target.closest("[data-rep-ir]");
    if (ir) {
      const b = V.a.bajas.find((x) => String(x.t) === ir.dataset.repIr);
      V.tt = Math.max(V.a.ini, Number(ir.dataset.repIr) - 4); V.play = true; botonPlay();
      if (b?.p) { V.vista.cx = b.p[0]; V.vista.cz = b.p[1]; V.vista.lado = Math.min(V.vista.lado, b.p && V.a.aire ? 12000 : 3000); }
      $("#rep-lienzo")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
}

/* ------------------------------------------------------------- en directo */
// War Thunder abre en el propio PC un servidor (http://localhost:8111) con el mapa y los datos de la partida
const SRV = "http://localhost:8111";
const DIR = { activo: false, gen: null, evt: 0, dmg: 0, msgs: [], fallos: 0 };
// El juego a veces contesta 200 sin nada (p. ej. map_obj.json fuera de combate): eso no es un fallo de conexión
const pedir = async (ruta) => {
  const r = await fetch(SRV + ruta, { cache: "no-store" });
  if (!r.ok) throw new Error(r.status);
  const txt = (await r.text()).trim();
  if (!txt) return null;
  try { return JSON.parse(txt); } catch (e) { return null; }
};
const ICONOS_DIR = { Player: "mio", Fighter: "avion", Assault: "avion", Bomber: "avion", Heavyfighter: "avion", Airdefence: "aa", Tracked: "tanque", LightTank: "tanque", MediumTank: "tanque", HeavyTank: "tanque", TankDestroyer: "tanque", SPAA: "aa", Ship: "barco", Wheeled: "tanque" };
const NOMBRES_TIERRA = [["speed", "dir.vel"], ["rpm", "dir.rpm"], ["gear", "dir.marcha"], ["water_temperature", "dir.agua"], ["oil_temperature", "dir.aceite"], ["crew_total", "dir.tripu"], ["first_stage_ammo", "dir.municion"]];
const NOMBRES_IND = [["TAS, km/h", "dir.vel"], ["IAS, km/h", "dir.ias"], ["H, m", "dir.alt"], ["Vy, m/s", "dir.vy"], ["M", "dir.mach"], ["AoA, deg", "dir.aoa"], ["Ny", "dir.g"], ["Mfuel, kg", "dir.comb"], ["throttle 1, %", "dir.motor"]];

function htmlObjetos(objs) {
  return objs.map((o) => {
    const x = Number(o.x), y = Number(o.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      if (o.type === "airfield" && Number.isFinite(+o.sx)) return `<line x1="${o.sx}" y1="${o.sy}" x2="${o.ex}" y2="${o.ey}" stroke="${esc(o.color)}" stroke-width="0.006" stroke-linecap="round"/>`;
      return "";
    }
    const col = esc(o["color[]"] ? `rgb(${o["color[]"].join(",")})` : o.color || "#fff");
    const tipo = ICONOS_DIR[o.icon] || (o.type === "aircraft" ? "avion" : o.type === "ground_model" ? "tanque" : "punto");
    if (tipo === "mio" || tipo === "avion") {
      const ang = Number.isFinite(+o.dx) ? (Math.atan2(+o.dx, -+o.dy) * 180) / Math.PI : 0, r = tipo === "mio" ? 0.016 : 0.011;
      return `<path class="dir-obj ${tipo}" d="M0 ${-r} L${r * 0.7} ${r * 0.8} L0 ${r * 0.35} L${-r * 0.7} ${r * 0.8}Z" fill="${col}" transform="translate(${x} ${y}) rotate(${ang})"/>`;
    }
    if (o.type === "capture_zone") return `<circle cx="${x}" cy="${y}" r="0.018" fill="none" stroke="${col}" stroke-width="0.004"/>`;
    if (o.type === "respawn_base_tank" || o.type === "respawn_base_fighter" || o.type === "respawn_base_bomber") return `<rect x="${x - 0.01}" y="${y - 0.01}" width="0.02" height="0.02" fill="none" stroke="${col}" stroke-width="0.003"/>`;
    return `<circle class="dir-obj" cx="${x}" cy="${y}" r="${tipo === "tanque" || tipo === "barco" ? 0.008 : 0.006}" fill="${col}"/>`;
  }).join("");
}
async function sondear(cont) {
  if (!DIR.activo || !cont.isConnected || !document.body.contains($("#dir-mapa"))) { DIR.activo = false; return; }
  try {
    const [info0, objs, st0, in0, hud] = await Promise.all([pedir("/map_info.json"), pedir("/map_obj.json").catch(() => null), pedir("/state").catch(() => null), pedir("/indicators").catch(() => null), pedir(`/hudmsg?lastEvt=${DIR.evt}&lastDmg=${DIR.dmg}`).catch(() => null)]);
    const info = info0 || {}, st = st0 || {}, inds = in0 || {};
    DIR.fallos = 0;
    const estado = $("#dir-estado"), mapa = $("#dir-mapa");
    if (estado) { estado.className = "dir-estado ok"; estado.textContent = info.valid ? t("dir.enpartida") : t("dir.enhangar"); }
    if (info.valid && info.map_generation !== DIR.gen) { if (DIR.gen != null) DIR.msgs = []; DIR.gen = info.map_generation; // partida nueva: registro limpio
      mapa.querySelector("img").src = `${SRV}/map.img?gen=${info.map_generation}`; }
    mapa.classList.toggle("sinmapa", !info.valid);
    mapa.querySelector("svg").innerHTML = info.valid ? htmlObjetos(Array.isArray(objs) ? objs : []) : "";
    const ind = $("#dir-ind");
    // Aviones: /state; tanques y barcos: /indicators (velocidad, revoluciones, marcha…)
    const cajas = st.valid ? NOMBRES_IND.filter(([k]) => st[k] != null).map(([k, n]) => [t(n), st[k]])
      : inds.valid ? NOMBRES_TIERRA.filter(([k]) => Number.isFinite(Number(inds[k]))).map(([k, n]) => [t(n), inds[k]]) : [];
    if (ind) ind.innerHTML = cajas.length ? cajas.map(([n, v]) => `<div><small>${n}</small><b>${num(Math.round(Number(v) * 10) / 10)}</b></div>`).join("") : `<p class="mods-sub">${t("dir.sinind")}</p>`;
    if (hud) {
      for (const d of hud.damage || []) { DIR.dmg = Math.max(DIR.dmg, d.id); DIR.msgs.unshift(d); }
      for (const d of hud.events || []) DIR.evt = Math.max(DIR.evt, d.id);
      DIR.msgs = DIR.msgs.slice(0, 40);
      const reg = $("#dir-reg");
      if (reg) reg.innerHTML = DIR.msgs.length ? DIR.msgs.map((d, i) => `<div class="rep-ev" style="--i:${Math.min(i, 20)}"><time>${mmss(d.time || 0)}</time><span>${esc(d.msg)}</span></div>`).join("") : `<p class="mods-sub">${t("dir.sinmsg")}</p>`;
    }
  } catch (e) {
    DIR.fallos++;
    const estado = $("#dir-estado");
    if (estado) { estado.className = "dir-estado mal"; estado.textContent = t("dir.noconecta"); }
    const ayuda = $("#dir-ayuda"); if (ayuda) ayuda.hidden = false;
  }
  DIR.temp = setTimeout(() => sondear(cont), DIR.fallos > 3 ? 4000 : 1000);
}
function pintarDirecto(cont) {
  clearTimeout(DIR.temp);
  DIR.activo = false;
  cont.innerHTML = `<p class="nov-nota">${t("dir.sub")}</p>
    <div class="her-fila"><button class="boton primario" data-dir-con><svg><use href="#i-play"/></svg>${t("dir.conectar")}</button><span id="dir-estado" class="dir-estado">${t("dir.parado")}</span></div>
    <div class="tnd-aviso" id="dir-ayuda" hidden><svg><use href="#i-chispa"/></svg><span>${t("dir.ayuda")} <a class="enlace" href="${SRV}" target="_blank" rel="noopener">localhost:8111</a></span></div>
    <div class="dir-rejilla">
      <div class="dir-mapa sinmapa" id="dir-mapa"><img alt="" referrerpolicy="no-referrer"><svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"></svg><p>${t("dir.esperando")}</p></div>
      <div><h3 class="seccion-titulo">${t("dir.datos")}</h3><div class="dir-ind inv-totales" id="dir-ind"><p class="mods-sub">${t("dir.sinind")}</p></div>
        <h3 class="seccion-titulo">${t("dir.registro")}</h3><div class="rep-reg" id="dir-reg"><p class="mods-sub">${t("dir.sinmsg")}</p></div></div>
    </div>
    <p class="pen-nota">${t("dir.nota")}</p>`;
  cont.querySelector("[data-dir-con]").addEventListener("click", () => {
    if (DIR.activo) return;
    DIR.activo = true; DIR.gen = null;
    const estado = $("#dir-estado"); if (estado) { estado.className = "dir-estado"; estado.textContent = t("dir.buscando"); }
    sondear(cont);
  });
}

return { pintarRepe, pintarDirecto };
}
