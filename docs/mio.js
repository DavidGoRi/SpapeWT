/* SpapeWT · «Lo mío»: lector de repeticiones, garaje, estadísticas, medallas y Adivina.
   Se descarga la primera vez que entras en «Lo mío» (app.js → cargarMio). */
export function instalar(G) {
  const { $, $$, CATS_HER, COLORES_IMG, D, Garaje, Her, METRICAS, MODOS_BR, ROMANOS, Rank, TIPO_RANK, aviso, bandera, brTxt, cargarImagen, cargarJSON, cargarMapas, chipsNac, chipsSel, compartir, cuentaAtras, dibujarImagen, enMio, esc, fondoImagen, guardar, guardarGaraje, htmlAlertasGaraje, imgDatamine, imgVehiculo, investigado, leer, locale, nacion, nomL, norm, num, silueta, t, textoAjustado, tipo } = G;

/* Lector del bloque de resultados (BLK binario del motor del juego) que va al final de cada .wrpl */
function parsearBlk(b, dv, td, i) {
  const uleb = () => { let r = 0, s = 0, x; do { x = b[i++]; r += (x & 0x7f) * 2 ** s; s += 7; } while (x & 0x80 && s < 35); return r; };
  const nn = uleb(), tn = uleb();
  if (!nn || tn > 1e6) return null;
  const nombres = td.decode(b.subarray(i, i + tn)).split("\0").slice(0, nn); i += tn;
  if (nombres[0] !== "timePlayed") return null;
  const nbl = uleb(), npar = uleb(), tdat = uleb();
  const d0 = i; i += tdat;
  if (i + npar * 8 > b.length) return null;
  const params = [];
  for (let k = 0; k < npar; k++) { const a = dv.getUint32(i, true), x = dv.getUint32(i + 4, true); i += 8; params.push([a & 0xffffff, a >>> 24, x]); }
  const bloques = [];
  for (let k = 0; k < nbl; k++) { const nid = uleb(), np = uleb(), nb = uleb(); bloques.push([nid, np, nb, nb ? uleb() : 0]); }
  const ini = []; let acc = 0;
  for (const bl of bloques) { ini.push(acc); acc += bl[1]; }
  const cad = (off) => { let e = d0 + off; while (e < b.length && b[e]) e++; return td.decode(b.subarray(d0 + off, e)); };
  const f32 = new DataView(new ArrayBuffer(4));
  const val = (tp, x) => {
    if (tp === 1) return cad(x & 0x7fffffff);
    if (tp === 2) return x | 0;
    if (tp === 3) { f32.setUint32(0, x, true); return f32.getFloat32(0, true); }
    if (tp === 9) return !!x;
    if (tp === 12) return Number(dv.getBigInt64(d0 + x, true));
    return x;
  };
  const construir = (k, prof) => {
    const o = {};
    if (prof > 30 || !bloques[k]) return o;
    const [, np, nb, pr] = bloques[k];
    for (const [pn, tp, x] of params.slice(ini[k], ini[k] + np)) (o[nombres[pn]] ||= []).push(val(tp, x));
    for (let h = pr; h < pr + nb; h++) if (h !== k) (o[nombres[bloques[h]?.[0] - 1] ?? "?"] ||= []).push(construir(h, prof + 1));
    return o;
  };
  return construir(0, 0);
}
function leerRepeticion(buf) {
  const b = new Uint8Array(buf), dv = new DataView(buf), td = new TextDecoder();
  const pat = [116, 105, 109, 101, 80, 108, 97, 121, 101, 100]; // "timePlayed"
  for (let k = b.length - pat.length; k >= 0; k--) {
    if (b[k] !== 116 || !pat.every((c, j) => b[k + j] === c)) continue;
    for (let at = 2; at <= 5; at++) { try { const r = parsearBlk(b, dv, td, k - at); if (r) return r; } catch (e) { /* otro desplazamiento */ } }
  }
  return null;
}
function resumenRepeticion(a) {
  if (!a) return null;
  const pi = a.uiScriptsData?.[0]?.playersInfo?.[0] || {};
  const stats = new Map((a.player || []).map((p) => [String(p.userId?.[0]), p]));
  const jug = [];
  for (const [k, x] of Object.entries(pi)) {
    if (!k.startsWith("__int_")) continue;
    const p = x[0] || {}, uid = String(p.id?.[0] ?? k.slice(6));
    const st = stats.get(uid) || {};
    const g = (n) => Number(st[n]?.[0]) || 0;
    const vehs = Object.values(p.crafts?.[0] || {}).map((z) => z[0]).filter((z) => typeof z === "string");
    jug.push({ uid, nombre: p.name?.[0] || st.name?.[0] || "?", clan: p.clanTag?.[0] || st.clanTag?.[0] || "", vehs, kills: g("kills") + g("groundKills") + g("navalKills"), muertes: g("deaths"), puntos: g("score"), asis: g("assists"), dano: g("awardDamage"), cap: g("captureZone"),
      eq: Number(p.team?.[0]) || 0, mr: Number(p.mrank?.[0] ?? NaN), sq: p.auto_squad?.[0] === false ? Number(p.squad?.[0]) || 0 : 0 });
  }
  return { autor: String(a.authorUserId?.[0] || ""), dur: Number(a.timePlayed?.[0]) || 0, jug };
}
/* Cabecera fija de las .wrpl: mapa (variante), fecha de inicio y posición del bloque de resultados */
function cabeceraRepeticion(buf) {
  const b = new Uint8Array(buf), dv = new DataView(buf);
  if (b.length < 0x448 || dv.getUint32(0, true) !== 0x1000ace5) return null;
  const txt = (o, n) => { let e = o; while (e < o + n && b[e]) e++; return new TextDecoder().decode(b.subarray(o, e)); };
  return { variante: txt(0x18c, 128).toLowerCase(), clase: txt(0x3c8, 128), inicio: dv.getUint32(0x38c, true), rez: dv.getUint32(0x2ac, true) };
}
async function importarRepeticiones(files) {
  const jug = new Map(), autores = new Map(), partidas = [];
  let ok = 0, mal = 0;
  for (const f of files) {
    try {
      const cab = cabeceraRepeticion(await f.slice(0, 0x448).arrayBuffer());
      let r = null;
      if (cab && cab.rez > 0x448 && cab.rez < f.size) r = resumenRepeticion(leerRepeticion(await f.slice(cab.rez).arrayBuffer()));
      if (!r) r = resumenRepeticion(leerRepeticion(await f.slice(Math.max(0, f.size - 1.5e6)).arrayBuffer()));
      if (!r && f.size > 1.5e6) r = resumenRepeticion(leerRepeticion(await f.arrayBuffer()));
      if (!r || !r.jug.length) { mal++; continue; }
      ok++;
      if (r.autor) autores.set(r.autor, (autores.get(r.autor) || 0) + 1);
      const yo = r.jug.find((p) => p.uid === r.autor);
      if (yo && cab && cab.clase !== "test") {
        // Rango de emparejamiento de cada jugador (BR = 1 + rango / 3): el más alto marca el BR de la partida
        const mrs = r.jug.map((x) => x.mr).filter(Number.isFinite);
        const j = r.jug.filter((x) => x.uid !== r.autor).map((x) => [x.uid, x.nombre, x.clan, x.eq === yo.eq ? 1 : 0, yo.sq && x.sq === yo.sq ? 1 : 0]);
        partidas.push({ k: `${r.autor}-${cab.inicio}`, t: cab.inicio || Math.round(f.lastModified / 1000), m: cab.variante, a: r.autor, an: yo.nombre, v: yo.vehs, ki: yo.kills, d: yo.muertes, s: yo.puntos, as: yo.asis, dn: yo.dano, cp: yo.cap, dur: Math.round(r.dur || 0),
          ...(Number.isFinite(yo.mr) && mrs.length ? { mr: yo.mr, mx: Math.max(...mrs), mn: Math.min(...mrs) } : {}), j });
      }
      for (const p of r.jug) {
        const j = jug.get(p.uid) || { uid: p.uid, nombre: p.nombre, clan: p.clan, n: 0, kills: 0, muertes: 0, puntos: 0, vehs: {} };
        j.n++; j.kills += p.kills; j.muertes += p.muertes; j.puntos += p.puntos; j.nombre = p.nombre; j.clan = p.clan;
        for (const id of p.vehs) j.vehs[id] = (j.vehs[id] || 0) + 1;
        jug.set(p.uid, j);
      }
    } catch (e) { mal++; }
    if ((ok + mal) % 10 === 0) { const el = $(".gar-progreso"); if (el) el.textContent = t("gar.leyendo", { n: ok + mal, t: files.length }); await new Promise((r) => setTimeout(r)); }
  }
  const yo = [...autores.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const mias = new Set(autores.keys()); // cuentas que grabaron las repeticiones (puede haber varias)
  // Las partidas propias se guardan en el navegador (sin repetir) para las estadísticas
  const prev = new Map(Garaje.partidas.map((x) => [x.k, x]));
  let nuevas = 0;
  for (const x of partidas) { if (!prev.has(x.k)) nuevas++; prev.set(x.k, x); }
  Garaje.partidas = [...prev.values()].sort((a, b) => a.t - b.t);
  guardar("partidas", Garaje.partidas);
  return { ok, mal, yo, nuevas, mias: [...mias], jug: [...jug.values()].sort((a, b) => mias.has(b.uid) - mias.has(a.uid) || b.n - a.n) };
}
function tarjetaGaraje(v, i, quitar = true) {
  const uso = Garaje.uso[v.id];
  return `<div class="gar-v" style="--i:${i % 24}"><button class="gar-img" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"></button><span class="gar-n"><button class="enlace" data-veh="${esc(v.id)}">${esc(v.n)}</button><small>${bandera(v.p)}${MODOS_BR[Garaje.modo]} ${brTxt(v.br[Garaje.modo])}${uso ? ` · ${t("gar.partidas", { n: uso })}` : ""}</small></span>${quitar ? `<button class="gar-x" data-gk="quitar" data-gv="${esc(v.id)}" aria-label="×">×</button>` : ""}</div>`;
}
Her.pintarGaraje = function (cont) {
  const G = Garaje, m = G.modo;
  const mios = [...G.ids].map((id) => D.porId.get(id)).filter(Boolean);
  const porCat = CATS_HER.map(([k, x]) => [k, t(x), mios.filter((v) => v.c === k).length]).filter((x) => x[2]);
  // Qué puedo jugar a BR X: vehículos con BR entre X-1.0 y X (los que suben contigo en esa partida)
  const jugables = mios.filter((v) => v.br[m] != null && v.br[m] <= G.br + 0.01 && v.br[m] >= G.br - 1.01).sort((a, b) => b.br[m] - a.br[m]);
  const grupos = {};
  for (const v of jugables) (grupos[`${v.p}|${v.c === "aviacion" || v.c === "helicopteros" ? "aire" : v.c === "costera" || v.c === "flota" ? "naval" : v.c}`] ||= []).push(v);
  const brs = []; for (let b = 1; b <= 14.01; b += 1 / 3) brs.push(Math.round(b * 10) / 10);
  const imp = G.imp;
  const vistaJug = imp && G.ver ? imp.jug.find((j) => j.uid === G.ver) : null;
  const nac = {};
  for (const v of mios) (nac[v.p] ||= []).push(v);
  cont.innerHTML = `<p class="nov-nota">${t("gar.sub")}</p>${htmlAlertasGaraje()}
    <div class="inv-totales gar-tot"><div><small>${t("gar.total")}</small><b>${num(mios.length)}</b><span>${t("gar.vehs")}</span></div>${porCat.slice(0, 2).map(([, et, n]) => `<div><small>${et}</small><b>${num(n)}</b></div>`).join("")}</div>
    ${mios.length ? `<div class="lector-acciones"><button class="boton" data-imagen="garaje"><svg><use href="#i-descargar"/></svg><span>${t("gimg.boton")}</span></button></div>` : ""}
    <h3 class="seccion-titulo">${t("gar.importar")}</h3>
    <div class="gar-imp">
      <p>${t("gar.como")}</p>
      <div class="lector-acciones"><label class="boton primario"><svg><use href="#i-descargar"/></svg>${t("gar.elegir")}<input type="file" accept=".wrpl" multiple hidden data-garfiles></label></div>
      <p class="gar-progreso">${G.cargando ? t("gar.leyendo", { n: 0, t: "…" }) : imp ? t("gar.leidas", { n: imp.ok, m: imp.mal }) : ""}</p>
      ${imp && imp.jug.length ? `<div class="gar-jug">${imp.jug.slice(0, 40).map((j, i) => `<div class="gar-j ${imp.mias.includes(j.uid) ? "yo" : ""} ${G.ver === j.uid ? "abierto" : ""}" style="--i:${i % 20}">
          <span class="gar-jn"><b>${esc(j.clan ? `${j.clan} ` : "")}${esc(j.nombre)}</b>${imp.mias.includes(j.uid) ? `<span class="pildora">${t("gar.tu")}</span>` : ""}<small>${t("gar.resumenj", { n: j.n, v: Object.keys(j.vehs).length, k: j.kills, d: j.muertes })}</small></span>
          <span class="gar-ja"><button class="boton" data-gk="ver" data-gv="${esc(j.uid)}">${G.ver === j.uid ? t("gar.ocultar") : t("gar.vervehs")}</button>${imp.mias.includes(j.uid) ? `<button class="boton primario" data-gk="anadirjug" data-gv="${esc(j.uid)}"><svg><use href="#i-check"/></svg>${t("gar.anadirtodos")}</button>` : ""}</span></div>
          ${G.ver === j.uid ? `<div class="gar-lista">${Object.entries(j.vehs).sort((a, b) => b[1] - a[1]).map(([id, n], k) => { const v = D.porId.get(id); return v ? `<div class="gar-v" style="--i:${k % 24}"><button class="gar-img" data-veh="${esc(id)}"><img src="${imgVehiculo(id)}" alt="" loading="lazy"></button><span class="gar-n"><button class="enlace" data-veh="${esc(id)}">${esc(v.n)}</button><small>${bandera(v.p)}${t("gar.partidas", { n })}</small></span>${G.ids.has(id) ? `<svg class="gar-ok"><use href="#i-check"/></svg>` : `<button class="gar-x mas" data-gk="anadir" data-gv="${esc(id)}" aria-label="+">+</button>`}</div>` : ""; }).join("")}</div>` : ""}`).join("")}</div>` : ""}
      <p class="pen-nota">${t("gar.nota")}</p>
    </div>
    <h3 class="seccion-titulo">${t("gar.anadirmano")}</h3>
    <div class="her-fila"><label class="her-campo ancho"><span>${t("gar.buscar")}</span><input type="search" list="gar-lista-dl" placeholder="Leopard 2A6, F-16A…" data-garadd></label>
      <datalist id="gar-lista-dl">${(window.__dlGen.set("gar-lista-dl", () => D.vehiculos.filter((x) => !x.oc && !G.ids.has(x.id)).map((x) => `<option value="${esc(`${x.n} · ${nacion(x.p)}`)}">${ROMANOS[x.r]} · BR ${brTxt(x.br[1])}</option>`).join("")), "")}</datalist></div>
    ${mios.length ? `<h3 class="seccion-titulo">${t("gar.jugar")}</h3>
    <div class="her-fila"><div class="chips compactos">${chipsSel(MODOS_BR.map((x, i) => [i, x]), m, 'data-gk="modo" data-gv')}</div>
      <label class="her-campo"><span>BR</span><select data-garbr>${brs.map((b) => `<option ${Math.abs(b - G.br) < 0.05 ? "selected" : ""}>${b.toFixed(1)}</option>`).join("")}</select></label></div>
    <p class="mods-sub">${t("gar.jugarsub", { a: brTxt(Math.max(1, G.br - 1)), b: brTxt(G.br) })}</p>
    ${Object.keys(grupos).length ? `<div class="gar-grupos">${Object.entries(grupos).sort((a, b) => b[1].length - a[1].length).map(([k, vs], i) => { const [p, c] = k.split("|"); return `<div class="gar-grupo" style="--i:${i}"><h4>${bandera(p)}${esc(nacion(p))} · ${c === "aire" ? t("cat.aviacion") : c === "naval" ? t("gar.naval") : t(`cat.${c}`)} <span>${vs.length}</span></h4><div class="gar-lista">${vs.map((v, j) => tarjetaGaraje(v, j, false)).join("")}</div></div>`; }).join("")}</div>` : `<p class="mods-sub">${t("gar.nada")}</p>`}
    <h3 class="seccion-titulo">${t("gar.tus")}</h3>
    ${Object.entries(nac).sort((a, b) => b[1].length - a[1].length).map(([p, vs]) => `<details class="gar-nac" open><summary>${bandera(p)}${esc(nacion(p))} <span>${vs.length}</span></summary><div class="gar-lista">${vs.sort((a, b) => (a.c > b.c ? 1 : a.c < b.c ? -1 : 0) || (a.br[m] ?? 0) - (b.br[m] ?? 0)).map((v, i) => tarjetaGaraje(v, i)).join("")}</div></details>`).join("")}
    <div class="lector-acciones"><button class="enlace" data-gk="limpiar">${t("gar.vaciar")}</button></div>` : `<div class="vacio"><svg><use href="#i-tanque"/></svg><p>${t("gar.vacio")}</p></div>`}`;
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-gk]");
  if (!b) return;
  const G = Garaje, k = b.dataset.gk, val = b.dataset.gv;
  if (k === "quitar") { G.ids.delete(val); guardarGaraje(); }
  else if (k === "anadir") { G.ids.add(val); const j = G.ver && G.imp?.jug.find((x) => x.uid === G.ver); if (j && G.imp.mias.includes(j.uid)) G.uso[val] = (G.uso[val] || 0) + j.vehs[val]; guardarGaraje(); aviso(t("gar.anadido"), { icono: "i-check", ms: 1800 }); }
  else if (k === "anadirjug") {
    const j = G.imp?.jug.find((x) => x.uid === val);
    if (!j) return;
    let n = 0;
    for (const [id, c] of Object.entries(j.vehs)) if (D.porId.has(id)) { if (!G.ids.has(id)) n++; G.ids.add(id); G.uso[id] = c; }
    guardarGaraje(); aviso(t("gar.anadidos", { n }), { icono: "i-check", ms: 2500 });
  } else if (k === "ver") G.ver = G.ver === val ? null : val;
  else if (k === "modo") G.modo = Number(val);
  else if (k === "limpiar") { if (!confirm(t("gar.vaciarq"))) return; G.ids.clear(); G.uso = {}; guardarGaraje(); }
  else return;
  if (enMio("garaje")) Her.mostrar();
});
document.addEventListener("change", async (e) => {
  const G = Garaje;
  if (e.target.matches("[data-garbr]")) { G.br = Number(e.target.value); guardar("garaje-br", G.br); Her.mostrar(); return; }
  if (e.target.matches("[data-garadd]")) {
    const v = D.vehiculos.find((x) => `${x.n} · ${nacion(x.p)}` === e.target.value);
    if (v) { G.ids.add(v.id); guardarGaraje(); aviso(t("gar.anadido"), { icono: "i-check", ms: 1800 }); Her.mostrar(); }
    return;
  }
  if (e.target.matches("[data-garfiles]") && e.target.files.length) {
    G.cargando = true; G.ver = null; Her.mostrar();
    try { G.imp = await importarRepeticiones([...e.target.files]); } finally { G.cargando = false; }
    if (G.imp.yo) G.ver = G.imp.yo;
    aviso(t("mst.nuevas", { n: G.imp.nuevas }), { icono: "i-check", ms: 2500 });
    Her.mostrar();
  }
});

/* ====================================================================== */
/* MIS ESTADÍSTICAS (a partir de las repeticiones importadas)             */
/* ====================================================================== */
const Est = { cuenta: "todas", cat: "todas", orden: "n" };
const catVeh = (v) => (v.c === "aviacion" || v.c === "helicopteros" ? "aire" : v.c === "costera" || v.c === "flota" ? "naval" : "tierra");
const kd = (k, d) => (d ? k / d : k);
const fmtKd = (k, d) => (d || k ? kd(k, d).toFixed(2) : "—");
function sumarPartidas(ps) {
  const r = { n: ps.length, ki: 0, d: 0, s: 0, as: 0, dn: 0, dur: 0, cp: 0 };
  for (const p of ps) for (const c of ["ki", "d", "s", "as", "dn", "dur", "cp"]) r[c] += p[c] || 0;
  return r;
}
async function mapaDeVariante() {
  const M = await cargarMapas(), idx = new Map();
  for (const m of M.mapas || []) for (const va of m.va || []) if (va.k) idx.set(va.k.toLowerCase(), m);
  // Variantes que no están tal cual (p. ej. «fuego_islands_newbie_ndom»): el mapa cuyo id empieza igual
  const porId = [...(M.mapas || [])].sort((a, b) => b.id.length - a.id.length);
  return { get: (k) => idx.get(k) || porId.find((m) => k.startsWith(m.id + "_") && (m.va || []).some((va) => va.k && k.endsWith(va.k.split("_").pop()))) };
}
function graficoEvolucion(ps) {
  // Puntos de cada partida y media de las últimas 10
  if (ps.length < 2) return "";
  const W = 640, H = 180, pl = 40, pr = 10, pt = 10, pb = 22;
  const max = Math.max(...ps.map((p) => p.s), 1);
  const X = (i) => pl + (i / (ps.length - 1)) * (W - pl - pr), Y = (v) => pt + (1 - v / max) * (H - pt - pb);
  const media = ps.map((_, i) => { const tr = ps.slice(Math.max(0, i - 9), i + 1); return tr.reduce((a, p) => a + p.s, 0) / tr.length; });
  const ticks = [0, Math.round(max / 2), Math.round(max)];
  const f = (p) => new Date(p.t * 1000).toLocaleDateString(locale(), { day: "numeric", month: "short" });
  return `<svg viewBox="0 0 ${W} ${H}" class="hist-svg mst-svg" role="img" aria-label="${esc(t("mst.evolucion"))}">
    ${ticks.map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="hist-rejilla"/><text x="${pl - 6}" y="${Y(v) + 4}" class="hist-eje" text-anchor="end">${num(v)}</text>`).join("")}
    <text x="${pl}" y="${H - 5}" class="hist-eje">${esc(f(ps[0]))}</text><text x="${W - pr}" y="${H - 5}" class="hist-eje" text-anchor="end">${esc(f(ps[ps.length - 1]))}</text>
    ${ps.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.s).toFixed(1)}" r="3" class="mst-punto"><title>${esc(f(p))}: ${num(p.s)} ${esc(t("mst.puntos"))} · ${p.ki}/${p.d}</title></circle>`).join("")}
    <path d="${media.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("")}" class="hist-linea rb" pathLength="1"/>
  </svg><div class="hist-leyenda"><span class="mst-l-p">${t("mst.cadapartida")}</span><span class="rb">${t("mst.media10")}</span></div>`;
}
Her.pintarStats = async function (cont) {
  const G = Garaje, E = Est;
  const cuentas = [...new Set(G.partidas.map((p) => p.a))];
  if (!cuentas.includes(E.cuenta)) E.cuenta = "todas";
  const filtrar = (p) => (E.cuenta === "todas" || p.a === E.cuenta) && (E.cat === "todas" || p.v.some((id) => { const v = D.porId.get(id); return v && catVeh(v) === E.cat; }));
  const ps = G.partidas.filter(filtrar);
  const botonImp = `<label class="boton primario"><svg><use href="#i-descargar"/></svg>${t("gar.elegir")}<input type="file" accept=".wrpl" multiple hidden data-garfiles></label>`;
  if (!G.partidas.length) {
    cont.innerHTML = `<p class="nov-nota">${t("mst.sub")}</p><div class="gar-imp"><p>${t("gar.como")}</p><div class="lector-acciones">${botonImp}</div><p class="gar-progreso">${G.cargando ? t("gar.leyendo", { n: 0, t: "…" }) : ""}</p></div><p class="pen-nota">${t("mst.nota")}</p>`;
    return;
  }
  const idx = await mapaDeVariante();
  const T = sumarPartidas(ps);
  // Por vehículo: si sacaste varios en una partida, sus cifras se reparten a partes iguales
  const porV = new Map(), porM = new Map(), porN = new Map();
  for (const p of ps) {
    const vs = p.v.filter((id) => D.porId.has(id)), n = vs.length || 1;
    for (const id of vs) {
      const x = porV.get(id) || { id, n: 0, ki: 0, d: 0, s: 0, dn: 0 };
      x.n++; x.ki += p.ki / n; x.d += p.d / n; x.s += p.s / n; x.dn += (p.dn || 0) / n;
      porV.set(id, x);
    }
    const nac = vs.length ? D.porId.get(vs[0]).p : null;
    if (nac) { const x = porN.get(nac) || { n: 0, ki: 0, d: 0, s: 0 }; x.n++; x.ki += p.ki; x.d += p.d; x.s += p.s; porN.set(nac, x); }
    const m = idx.get(p.m), km = m ? `${m.c}|${m.id}` : p.m;
    const x = porM.get(km) || { m, var: p.m, n: 0, ki: 0, d: 0, s: 0 };
    x.n++; x.ki += p.ki; x.d += p.d; x.s += p.s; porM.set(km, x);
  }
  const ord = { n: (a, b) => b.n - a.n, kd: (a, b) => kd(b.ki, b.d) - kd(a.ki, a.d) || b.n - a.n, s: (a, b) => b.s / b.n - a.s / a.n };
  const vehs = [...porV.values()].sort(ord[E.orden]);
  const mapas = [...porM.values()].sort((a, b) => b.n - a.n);
  const conMin = mapas.filter((x) => x.n >= 3);
  const mejorMapa = conMin.length ? conMin.reduce((a, b) => (b.s / b.n > a.s / a.n ? b : a)) : null;
  const peorMapa = conMin.length > 1 ? conMin.reduce((a, b) => (b.s / b.n < a.s / a.n ? b : a)) : null;
  const nomMapa = (x) => (x.m ? (G.L === "es" ? x.m.es : x.m.en) : bonitoVariante(x.var));
  const mejores = [...ps].sort((a, b) => b.s - a.s).slice(0, 5);
  const fecha = (p) => new Date(p.t * 1000).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
  const horas = T.dur / 3600;
  const cats = [["todas", t("lu.todas")], ["tierra", t("cat.tierra")], ["aire", t("mst.aire")], ["naval", t("gar.naval")]].filter(([k]) => k === "todas" || G.partidas.some((p) => p.v.some((id) => { const v = D.porId.get(id); return v && catVeh(v) === k; })));
  const mv = [...porV.values()].filter((x) => x.n >= 3).sort((a, b) => kd(b.ki, b.d) - kd(a.ki, a.d))[0];
  const conT = ps.filter((p) => Number.isFinite(p.mr) && Number.isFinite(p.mx));
  E.img = {
    titulo: t("mst.img.titulo"),
    sub: `${[...new Set(ps.map((p) => p.a))].map(nombreCuenta).join(" · ")} · ${ps.length ? `${fecha(ps[0])} – ${fecha(ps[ps.length - 1])}` : ""}`,
    cajas: [[t("mst.partidas"), num(T.n)], ["K/D", fmtKd(T.ki, T.d)], [t("mst.derribos"), num(T.ki)], [t("mst.pmedia"), num(Math.round(T.s / (T.n || 1)))]],
    filas: [[t("mst.horasjug"), t("mst.horas", { n: horas.toFixed(1) })], [t("mst.asistencias"), num(T.as)],
      ...(mejorMapa ? [[t("mst.mejormapa"), nomMapa(mejorMapa)]] : []),
      ...(conT.length ? [[t("mst.tier.abajo"), `${Math.round((conT.filter((p) => p.mx - p.mr >= 3).length / conT.length) * 100)} %`]] : [])],
    veh: mv ? D.porId.get(mv.id) : null, vehTxt: mv ? `K/D ${fmtKd(mv.ki, mv.d)} · ${t("mst.npart", { n: mv.n })}` : "",
  };
  const fila = (x, i, cab) => `<div class="mst-fila" style="--i:${i % 20}">${cab}<span>${num(x.n)}</span><span>${num(Math.round(x.ki))}</span><span>${num(Math.round(x.d))}</span><span><b>${fmtKd(x.ki, x.d)}</b></span><span>${num(Math.round(x.s / x.n))}</span></div>`;
  const cabT = (a) => `<div class="mst-fila mst-cab"><span>${a}</span><span>${t("mst.partidas")}</span><span>${t("mst.derribos")}</span><span>${t("mst.muertes")}</span><span>K/D</span><span>${t("mst.pmedia")}</span></div>`;
  cont.innerHTML = `<p class="nov-nota">${t("mst.sub")}</p>
    <div class="her-fila">${cuentas.length > 1 ? `<div class="chips compactos">${chipsSel([["todas", t("mst.todas")], ...cuentas.map((c) => [c, esc(nombreCuenta(c))])], E.cuenta, 'data-ek="cuenta" data-ev')}</div>` : ""}
      <div class="chips compactos">${chipsSel(cats, E.cat, 'data-ek="cat" data-ev')}</div></div>
    <div class="inv-totales mst-tot">
      <div><small>${t("mst.partidas")}</small><b>${num(T.n)}</b><span>${t("mst.horas", { n: horas.toFixed(1) })}</span></div>
      <div><small>${t("mst.derribos")}</small><b>${num(T.ki)}</b><span>${t("mst.porpartida", { n: (T.ki / (T.n || 1)).toFixed(2) })}</span></div>
      <div><small>${t("mst.muertes")}</small><b>${num(T.d)}</b><span>K/D ${fmtKd(T.ki, T.d)}</span></div>
      <div><small>${t("mst.pmedia")}</small><b>${num(Math.round(T.s / (T.n || 1)))}</b><span>${t("mst.asis", { n: num(T.as) })}</span></div>
    </div>
    ${ps.length ? `${mejorMapa ? `<div class="mst-destacados"><div class="mst-dest" data-mapa="${mejorMapa.m ? `${mejorMapa.m.c}|${mejorMapa.m.id}` : ""}"><small>${t("mst.mejormapa")}</small><b>${esc(nomMapa(mejorMapa))}</b><span>${t("mst.pmediacorto", { n: num(Math.round(mejorMapa.s / mejorMapa.n)) })} · ${t("mst.npart", { n: mejorMapa.n })}</span></div>${peorMapa && peorMapa !== mejorMapa ? `<div class="mst-dest peor" data-mapa="${peorMapa.m ? `${peorMapa.m.c}|${peorMapa.m.id}` : ""}"><small>${t("mst.peormapa")}</small><b>${esc(nomMapa(peorMapa))}</b><span>${t("mst.pmediacorto", { n: num(Math.round(peorMapa.s / peorMapa.n)) })} · ${t("mst.npart", { n: peorMapa.n })}</span></div>` : ""}${vehs[0] ? (() => { const mv = [...porV.values()].filter((x) => x.n >= 3).sort((a, b) => kd(b.ki, b.d) - kd(a.ki, a.d))[0]; const v = mv && D.porId.get(mv.id); return v ? `<div class="mst-dest" data-veh="${esc(v.id)}"><small>${t("mst.mejorveh")}</small><b>${esc(v.n)}</b><span>K/D ${fmtKd(mv.ki, mv.d)} · ${t("mst.npart", { n: mv.n })}</span></div>` : ""; })() : ""}</div>` : ""}
    <div class="lector-acciones"><button class="boton" data-imagen="stats"><svg><use href="#i-descargar"/></svg><span>${t("mst.img.boton")}</span></button></div>
    <h3 class="seccion-titulo">${t("mst.evolucion")}</h3>${graficoEvolucion(ps)}
    <h3 class="seccion-titulo">${t("mst.tier.titulo")}</h3>${htmlTier(ps, fila, cabT)}
    <h3 class="seccion-titulo">${t("mst.porveh")}</h3>
    <div class="chips compactos">${chipsSel([["n", t("mst.ordn")], ["kd", "K/D"], ["s", t("mst.pmedia")]], E.orden, 'data-ek="orden" data-ev')}</div>
    <div class="mst-tabla">${cabT(t("mst.vehiculo"))}${vehs.slice(0, 60).map((x, i) => { const v = D.porId.get(x.id); return fila(x, i, `<span class="mst-nom"><button class="gar-img" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"></button><button class="enlace" data-veh="${esc(v.id)}">${esc(v.n)}</button></span>`); }).join("")}</div>
    <h3 class="seccion-titulo">${t("mst.pormapa")}</h3>
    <div class="mst-tabla">${cabT(t("mst.mapa"))}${mapas.map((x, i) => fila(x, i, `<span class="mst-nom">${x.m ? `<button class="enlace" data-mapa="${esc(x.m.c)}|${esc(x.m.id)}">${esc(nomMapa(x))}</button>` : esc(nomMapa(x))}</span>`)).join("")}</div>
    ${porN.size > 1 ? `<h3 class="seccion-titulo">${t("mst.pornac")}</h3><div class="mst-tabla">${cabT(t("f.nacion"))}${[...porN.entries()].sort((a, b) => b[1].n - a[1].n).map(([p, x], i) => fila(x, i, `<span class="mst-nom">${bandera(p)}${esc(nacion(p))}</span>`)).join("")}</div>` : ""}
    <h3 class="seccion-titulo">${t("mst.cuando")}</h3>${htmlActividad(ps, fila, cabT)}
    <h3 class="seccion-titulo">${t("mst.jug.titulo")}</h3>${htmlJugadores(ps, new Set(cuentas))}
    <h3 class="seccion-titulo">${t("mst.rec.titulo")}</h3><div class="mst-recs">${await htmlRecomendar(ps)}</div>
    <h3 class="seccion-titulo">${t("mst.mejores")}</h3>
    <ul class="ofertas">${mejores.map((p, i) => { const m = idx.get(p.m); const v = D.porId.get(p.v[0]); return `<li class="oferta" style="--i:${i}">${v ? `<img class="datos-mini" src="${imgVehiculo(v.id)}" alt="">` : ""}<span class="oferta-t"><b>${num(p.s)} ${t("mst.puntos")} · ${p.ki}/${p.d}${etiquetaTier(p)}</b><small>${esc(fecha(p))} · ${esc(m ? (G.L === "es" ? m.es : m.en) : bonitoVariante(p.m))} · ${p.v.map((id) => esc(D.porId.get(id)?.n || id)).join(", ")}</small></span></li>`; }).join("")}</ul>` : `<p class="mods-sub">${t("mst.nada")}</p>`}
    <h3 class="seccion-titulo">${t("mst.anadir")}</h3>
    <div class="lector-acciones">${botonImp}<button class="enlace" data-ek="borrar">${t("mst.borrar")}</button></div>
    <p class="gar-progreso">${G.cargando ? t("gar.leyendo", { n: 0, t: "…" }) : ""}</p>
    <p class="pen-nota">${t("mst.nota")}</p>`;
};

/* ---- Uptier y downtier (A) ---- */
const brDeRango = (mr) => 1 + mr / 3;
function htmlTier(ps, fila, cabT) {
  const con = ps.filter((p) => Number.isFinite(p.mr) && Number.isFinite(p.mx));
  if (!con.length) return `<p class="mods-sub">${t("mst.reimportar")}</p>`;
  const G = [["arriba", (d) => d <= 0], ["medio", (d) => d > 0 && d < 3], ["abajo", (d) => d >= 3]].map(([k, f]) => {
    const xs = con.filter((p) => f(p.mx - p.mr));
    return { k, xs, ...sumarPartidas(xs) };
  });
  const barras = G.map((g, i) => `<div class="mst-tier-b mst-tier-${g.k}" style="--w:${(g.n / con.length) * 100}%;--i:${i}" title="${esc(t(`mst.tier.${g.k}`))}">${g.n / con.length >= 0.11 ? `<b>${Math.round((g.n / con.length) * 100)} %</b>` : ""}</div>`).join("");
  const brMedio = con.reduce((a, p) => a + brDeRango(p.mr), 0) / con.length;
  return `<div class="mst-tier">${barras}</div>
    <div class="mst-tabla">${cabT(t("mst.tier.pos"))}${G.filter((g) => g.n).map((g, i) => fila(g, i, `<span class="mst-nom"><i class="mst-tier-pto mst-tier-${g.k}"></i>${t(`mst.tier.${g.k}`)}</span>`)).join("")}</div>
    <p class="pen-nota">${t("mst.tier.nota", { n: con.length, br: brMedio.toFixed(1) })}</p>`;
}
const etiquetaTier = (p) => {
  if (!Number.isFinite(p.mr) || !Number.isFinite(p.mx)) return "";
  const d = p.mx - p.mr;
  return ` · BR ${brTxt(brDeRango(p.mr))}${d > 0 ? ` <span class="mst-up">+${(d / 3).toFixed(1)}</span>` : ` <span class="mst-top">${t("mst.tier.top")}</span>`}`;
};

/* ---- Jugadores y clanes con los que más coincides (B) ---- */
function htmlJugadores(ps, propias) {
  const con = ps.filter((p) => p.j);
  if (!con.length) return `<p class="mods-sub">${t("mst.reimportar")}</p>`;
  const al = new Map(), ri = new Map(), cl = new Map();
  for (const p of con) for (const [uid, n, c, mismo, pel] of p.j) {
    if (propias.has(uid)) continue;
    const M = mismo ? al : ri;
    const x = M.get(uid) || { n, c, k: 0, pel: 0, s: 0 };
    x.k++; x.n = n; x.c = c; x.pel += pel; x.s += p.s;
    M.set(uid, x);
    if (c && !mismo) { const y = cl.get(c) || { c, b: new Set(), j: new Set() }; y.b.add(p.k); y.j.add(uid); cl.set(c, y); }
  }
  const top = (M) => [...M.values()].filter((x) => x.k >= 2).sort((a, b) => b.k - a.k || a.n.localeCompare(b.n)).slice(0, 6);
  const lista = (xs, extra) => (xs.length ? `<ol class="mst-jl">${xs.map((x, i) => `<li style="--i:${i}"><span>${x.c ? `<small>${esc(x.c)}</small> ` : ""}${esc(x.n)}${x.pel ? ` <span class="pildora">${t("mst.peloton")}</span>` : ""}</span><b>${t("mst.veces", { n: x.k })}</b>${extra ? `<em>${extra(x)}</em>` : ""}</li>`).join("")}</ol>` : `<p class="mods-sub">${t("mst.jug.nadie")}</p>`);
  const clanes = [...cl.values()].filter((x) => x.b.size >= 2).sort((a, b) => b.b.size - a.b.size || b.j.size - a.j.size).slice(0, 6);
  return `<div class="mst-jug">
    <div><h4>${t("mst.jug.aliados")}</h4>${lista(top(al), (x) => t("mst.jug.conel", { n: num(Math.round(x.s / x.k)) }))}</div>
    <div><h4>${t("mst.jug.rivales")}</h4>${lista(top(ri))}</div>
    <div><h4>${t("mst.jug.clanes")}</h4>${clanes.length ? `<ol class="mst-jl">${clanes.map((x, i) => `<li style="--i:${i}"><span>${esc(x.c)}</span><b>${t("mst.veces", { n: x.b.size })}</b><em>${t(x.j.size === 1 ? "mst.jug.miembro" : "mst.jug.miembros", { n: x.j.size })}</em></li>`).join("")}</ol>` : `<p class="mods-sub">${t("mst.jug.nadie")}</p>`}</div>
  </div><p class="pen-nota">${t("mst.jug.nota", { n: con.length })}</p>`;
}

/* ---- Cuándo juegas: días y horas (H) ---- */
function htmlActividad(ps, fila, cabT) {
  const c = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ n: 0, s: 0 })));
  const franjas = [["madrugada", 0, 6], ["manana", 6, 14], ["tarde", 14, 20], ["noche", 20, 24]].map(([k, a, b]) => ({ k, a, b, xs: [] }));
  for (const p of ps) {
    const f = new Date(p.t * 1000), d = (f.getDay() + 6) % 7, h = f.getHours();
    c[d][h].n++; c[d][h].s += p.s;
    franjas.find((x) => h >= x.a && h < x.b).xs.push(p);
  }
  const max = Math.max(1, ...c.flat().map((x) => x.n));
  const dia = (i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale(), { weekday: "short" });
  const F = franjas.map((x) => ({ ...x, ...sumarPartidas(x.xs) })).filter((x) => x.n);
  const conMin = F.filter((x) => x.n >= 3);
  const mejor = conMin.length > 1 ? conMin.reduce((a, b) => (b.s / b.n > a.s / a.n ? b : a)) : null;
  return `<div class="mst-calor" role="img" aria-label="${esc(t("mst.cuando"))}">
      <span></span>${Array.from({ length: 24 }, (_, h) => `<span class="mst-h">${h % 3 ? "" : h}</span>`).join("")}
      ${c.map((fila_, d) => `<span class="mst-d">${esc(dia(d))}</span>${fila_.map((x, h) => `<i style="--a:${x.n ? 0.18 + (x.n / max) * 0.82 : 0};--i:${(d + h) % 30}" title="${esc(dia(d))} ${h}:00 · ${t("mst.npart", { n: x.n })}${x.n ? ` · ${t("mst.pmediacorto", { n: num(Math.round(x.s / x.n)) })}` : ""}"></i>`).join("")}`).join("")}
    </div>
    ${mejor ? `<p class="mods-sub">${t("mst.mejorhora", { f: t(`mst.f.${mejor.k}`).toLowerCase(), n: num(Math.round(mejor.s / mejor.n)) })}</p>` : ""}
    <div class="mst-tabla">${cabT(t("mst.franja"))}${F.map((x, i) => fila(x, i, `<span class="mst-nom">${t(`mst.f.${x.k}`)} <small>${x.a}–${x.b} h</small></span>`)).join("")}</div>`;
}

/* ---- ¿Qué investigo ahora? (G) ---- */
const mayus = (x) => (x ? x[0].toUpperCase() + x.slice(1) : x);
async function htmlRecomendar(ps) {
  await Rank.calcularTodos();
  const porT = new Map();
  for (const p of ps) {
    const vs = p.v.map((id) => D.porId.get(id)).filter(Boolean), n = vs.length || 1;
    for (const v of vs) {
      const k = `${v.c}|${TIPO_RANK(v)}`;
      const x = porT.get(k) || { k, c: v.c, tipo: TIPO_RANK(v), n: 0, ki: 0, d: 0, s: 0, nac: new Map(), br: 0 };
      x.n += 1 / n; x.ki += p.ki / n; x.d += p.d / n; x.s += p.s / n;
      x.nac.set(v.p, (x.nac.get(v.p) || 0) + 1); x.br = Math.max(x.br, v.br[1] ?? 0);
      porT.set(k, x);
    }
  }
  const tipos = [...porT.values()].filter((x) => x.n >= 3).sort((a, b) => kd(b.ki, b.d) - kd(a.ki, a.d)).slice(0, 2);
  if (!tipos.length) return `<p class="mods-sub">${t("mst.rec.pocas")}</p>`;
  const bloques = tipos.map((x, i) => {
    const naciones = [...x.nac.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([p]) => p);
    const cands = D.vehiculos.filter((v) => !v.oc && v.o === "arbol" && v.c === x.c && TIPO_RANK(v) === x.tipo && naciones.includes(v.p) && !investigado(v.id)
      && v.br[1] != null && v.br[1] >= x.br - 0.35 && v.br[1] <= x.br + 1.35 && (v._pt != null || !METRICAS[v.c]))
      .sort((a, b) => (b._pt ?? -1) - (a._pt ?? -1) || a.br[1] - b.br[1]).slice(0, 4);
    return `<div class="mst-rec" style="--i:${i}"><h4>${mayus(t(`rank.g.${x.tipo}`))} <span>${t("mst.rec.tuyo", { kd: fmtKd(x.ki, x.d), n: Math.round(x.n) })}</span></h4>
      ${cands.length ? `<div class="gar-lista">${cands.map((v, j) => `<div class="gar-v" style="--i:${j}"><button class="gar-img" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"></button><span class="gar-n"><button class="enlace" data-veh="${esc(v.id)}">${esc(v.n)}</button><small>${bandera(v.p)}RB ${brTxt(v.br[1])}${v._pt != null ? ` · ${t("mst.rec.nota", { n: v._pt })}` : ""}${v.rp ? ` · ${num(v.rp)} RP` : ""}</small></span></div>`).join("")}</div>` : `<p class="mods-sub">${t("mst.rec.nada")}</p>`}</div>`;
  }).join("");
  return `${bloques}<p class="pen-nota">${t("mst.rec.explica")}</p>`;
}

/* ---- Imagen para compartir tus estadísticas (C) ---- */
async function imagenStats(x) {
  const W = 1200, H = 630, c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  fondoImagen(ctx, W, H);
  const img = x.veh ? await cargarImagen(imgDatamine(x.veh.id)) : null;
  ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 24px system-ui, sans-serif";
  textoAjustado(ctx, x.sub, 48, 82, 560, 24, 600);
  ctx.fillStyle = COLORES_IMG.texto; textoAjustado(ctx, x.titulo, 48, 145, 580, 54);
  x.cajas.forEach(([et, val], i) => {
    const bx = 48 + i * 144, by = 185;
    ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.roundRect(bx, by, 134, 104, 18); ctx.fill();
    ctx.fillStyle = COLORES_IMG.suave; textoAjustado(ctx, et, bx + 16, by + 32, 106, 17, 700, 11);
    ctx.fillStyle = i === 1 ? COLORES_IMG.acento : COLORES_IMG.texto; textoAjustado(ctx, val, bx + 16, by + 84, 106, 40);
  });
  x.filas.slice(0, 4).forEach(([a, b], i) => {
    const fx = 48 + (i % 2) * 290, fy = 350 + Math.floor(i / 2) * 70;
    ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 18px system-ui, sans-serif"; ctx.fillText(a, fx, fy);
    ctx.fillStyle = COLORES_IMG.texto; textoAjustado(ctx, String(b), fx, fy + 32, 270, 26, 700);
  });
  if (x.veh) {
    dibujarImagen(ctx, img, 640, 70, 520, 300);
    ctx.fillStyle = COLORES_IMG.acento; ctx.font = "700 18px system-ui, sans-serif"; ctx.fillText(t("mst.mejorveh").toUpperCase(), 660, 410);
    ctx.fillStyle = COLORES_IMG.texto; textoAjustado(ctx, x.veh.n, 660, 452, 500, 36);
    ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 22px system-ui, sans-serif"; ctx.fillText(x.vehTxt, 660, 488);
  }
  return c;
}
/* «norway_islands_ndom» → «Norway Islands» (mapas que no están en los datos) */
const bonitoVariante = (k) => k.replace(/_(ndom|dom|conq\d*|bttl|bfd|gs|nbttl|newbie|boats|arcade)(?=_|$)/g, "").split("_").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
function nombreCuenta(uid) {
  // El nombre de la cuenta sale de las repeticiones importadas en esta sesión; si no, el número
  const j = Garaje.imp?.jug.find((x) => x.uid === uid);
  return j?.nombre || [...Garaje.partidas].reverse().find((p) => p.a === uid && p.an)?.an || `#${uid}`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ek]");
  if (!b) return;
  const k = b.dataset.ek;
  if (k === "borrar") { if (!confirm(t("mst.borrarq"))) return; Garaje.partidas = []; guardar("partidas", []); }
  else Est[k] = b.dataset.ev;
  if (enMio("stats")) Her.mostrar();
});

/* ====================================================================== */
/* MEDALLAS Y CONDECORACIONES                                             */
/* ====================================================================== */
const Med = { p: "todas", q: "", raw: "", tengo: new Set(leer("medallas", [])), datos: null };
const IMG_MEDALLA = (id) => `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/atlases.vromfs.bin_u/medals/${encodeURIComponent(id)}.png`;
function textoMedalla(m) {
  const [tipo, n, a, r, s, u] = m.c;
  const por = (k) => Math.ceil(n / (k || 1));
  const xs = [por(a), por(r), por(s)];
  const cifras = xs[0] === xs[1] && xs[1] === xs[2] ? num(xs[0]) : `${num(xs[0])} AB · ${num(xs[1])} RB · ${num(xs[2])} SB`;
  const que = { aircraft: t("med.aviones"), tank: t("med.tanques"), ship: t("med.barcos") }[u] || t("med.enemigos");
  const f = { killedPlayersScore: () => t("med.kills", { n: cifras, q: que }), killedGroundScore: () => t("med.kills", { n: cifras, q: t("med.objterrestres") }), missionsWonScore: () => t("med.ganar", { n: cifras }), missionsPlayedScore: () => t("med.jugar", { n: cifras }), awardDamage: () => t("med.dano", { n: cifras }), captures: () => t("med.capturas", { n: cifras }), amountDamagesZone: () => t("med.zonas", { n: cifras }) }[tipo];
  return f ? f() : t("med.especial");
}
Her.pintarMedallas = async function (cont) {
  Med.datos ||= await cargarJSON("datos/medallas.json", false).catch(() => []);
  const todas = Med.datos;
  const lista = todas.filter((m) => (Med.p === "todas" || m.p === Med.p) && (!Med.q || norm(nomL(m.n)).includes(Med.q) || norm(m.n[1]).includes(Med.q)));
  const tengo = todas.filter((m) => Med.tengo.has(m.id)).length;
  cont.innerHTML = `<p class="nov-nota">${t("med.sub")}</p>
    <div class="inv-totales nac-tot"><div><small>${t("med.total")}</small><b>${num(todas.length)}</b></div><div><small>${t("med.tengo")}</small><b>${num(tengo)}</b><span>${todas.length ? Math.round(tengo / todas.length * 100) : 0} %</span></div><div><small>${t("med.viendo")}</small><b>${num(lista.length)}</b></div></div>
    <div class="chips">${chipsNac(Med.p, 'data-medp')}</div>
    <div class="her-fila"><label class="her-campo ancho"><span>${t("med.buscar")}</span><input type="search" data-medq value="${esc(Med.raw)}"></label></div>
    <div class="med-grid">${lista.map((m, i) => `<label class="med ${Med.tengo.has(m.id) ? "tengo" : ""}" style="--i:${i % 30}">
      <span class="med-img">${m.img ? `<img src="${IMG_MEDALLA(m.id)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
      <span class="med-t"><b>${esc(nomL(m.n))}</b><small>${bandera(m.p)}${esc(nacion(m.p))}</small><span>${textoMedalla(m)}</span>${m.d ? `<em>${esc(nomL(m.d))}</em>` : ""}</span>
      <input type="checkbox" data-medalla="${esc(m.id)}" ${Med.tengo.has(m.id) ? "checked" : ""}><span class="inv-check"></span></label>`).join("") || `<p class="mods-sub">${t("med.nada")}</p>`}</div>
    <p class="pen-nota">${t("med.nota")}</p>`;
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-medp]");
  if (!b) return;
  Med.p = b.dataset.medp; Her.mostrar();
});
document.addEventListener("change", (e) => {
  const c = e.target.closest("[data-medalla]");
  if (!c) return;
  if (c.checked) Med.tengo.add(c.dataset.medalla); else Med.tengo.delete(c.dataset.medalla);
  guardar("medallas", [...Med.tengo]);
  c.closest(".med")?.classList.toggle("tengo", c.checked);
  const b = $$(".nac-tot b")[1]; if (b) b.textContent = num(Med.tengo.size);
});
document.addEventListener("input", (e) => {
  const q = e.target.closest("[data-medq]");
  if (!q) return;
  clearTimeout(Med._t);
  Med._t = setTimeout(() => {
    Med.raw = q.value; Med.q = norm(q.value); Her.mostrar();
    setTimeout(() => { const i = $("[data-medq]"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 40);
  }, 200);
});

/* ====================================================================== */
/* ADIVINA EL VEHÍCULO                                                    */
/* ====================================================================== */
const Quiz = { modo: "diario", cat: "tierra", dif: "normal", racha: 0, record: leer("quiz-record", 0), recordE: leer("quiz-record-escribir", 0), aciertos: 0, total: 0, preg: null, resp: null, fallos: 0, escrito: "" };
/* Modo «Escribir»: sin opciones, se escribe el nombre. Da igual mayúsculas, tildes, espacios, guiones y puntos;
   vale el nombre completo, el corto, el español o el nombre sin lo que va entre paréntesis («T-34» para «T-34 (1941)»),
   el modelo base («F-14» para «F-14D (VF-11)») y se perdona una errata (dos en nombres largos). */
const normQ = (x) => (x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\u0400-\u04ff]/g, "");
function distancia(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function nombreValido(txt, v) {
  const r = normQ(txt);
  if (r.length < 2) return false;
  const completos = new Set([v.n, v.f, v.es].filter(Boolean).map(normQ));
  const cortos = new Set([v.n, v.f, v.es].filter(Boolean).map((x) => normQ(x.replace(/\([^)]*\)/g, ""))).filter((x) => x.length >= 2));
  if (completos.has(r) || cortos.has(r)) return true;
  // Modelo base: «F-14» vale para «F-14D (VF-11)», «Su-27» para «Su-27SM», «Leopard 2» para «Leopard 2A6»…
  // (las variantes muchas veces solo se distinguen por detalles que en la silueta no se ven). Si escribes una
  // variante concreta tiene que ser la buena: «F-14A» no vale para el F-14D.
  for (const nom of [v.n, v.f, v.es].filter(Boolean)) {
    const x = normQ(nom.replace(/\([^)]*\)/g, ""));
    const fam = normQ(nom.match(/^[^\d(]*\d+/)?.[0]); // hasta el primer número: «F-14», «T-34», «Leopard 2», «Bf 109»
    if (fam.length >= 2 && /\d/.test(fam) && r.startsWith(fam) && x.startsWith(r)) return true;
  }
  const margen = (x) => (x.length >= 9 ? 2 : x.length >= 5 ? 1 : 0);
  // La errata no puede estar en las cifras: «Leopard 2A5» no vale para el 2A6
  const cifras = (x) => x.replace(/\D/g, "");
  return [...completos, ...cortos].some((x) => margen(x) && cifras(x) === cifras(r) && distancia(r, x) <= margen(x));
}
function nuevaPregunta() {
  const Q = Quiz;
  const base = D.vehiculos.filter((v) => !v.oc && v.br[1] != null && (Q.cat === "todas" || v.c === Q.cat || (Q.cat === "aviacion" && v.c === "helicopteros")));
  if (base.length < 4) return;
  const v = base[Math.floor(Math.random() * base.length)];
  let pool = base.filter((x) => x.id !== v.id && x.n !== v.n && x.c === v.c);
  if (Q.dif !== "facil") { const cerca = pool.filter((x) => Math.abs(x.br[1] - v.br[1]) <= 1.01); if (cerca.length >= 3) pool = cerca; }
  if (Q.dif === "silueta") { const misma = pool.filter((x) => x.p === v.p); if (misma.length >= 3) pool = misma; }
  const ops = [v];
  while (ops.length < 4 && pool.length) { const x = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; if (!ops.some((o) => o.n === x.n)) ops.push(x); }
  Q.preg = { id: v.id, ops: ops.map((x) => x.id).sort(() => Math.random() - 0.5) };
  Q.resp = null;
}

/* Reto diario: 5 vehículos iguales para todo el mundo (semilla = fecha UTC) */
const DIARIO_N = 5, DIARIO_INICIO = Date.UTC(2026, 11, 5);
const hoyUTC = () => new Date().toISOString().slice(0, 10);
function azar(semilla) {
  let a = 0; for (const c of semilla) a = (Math.imul(a ^ c.charCodeAt(0), 2654435761) >>> 0);
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
function preguntasDiario(fecha) {
  const r = azar(`spapewt-${fecha}`);
  const base = D.vehiculos.filter((v) => !v.oc && v.br[1] != null && v.o === "arbol" && ["tierra", "aviacion", "helicopteros", "flota", "costera"].includes(v.c)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const elegidos = [], preg = [];
  // Reparto: 3 de tierra, 1 de aire y 1 al azar
  const cats = ["tierra", "aviacion", "tierra", "todas", "tierra"];
  for (const c of cats) {
    const pool0 = base.filter((v) => (c === "todas" || v.c === c) && !elegidos.includes(v.id));
    const v = pool0[Math.floor(r() * pool0.length)];
    elegidos.push(v.id);
    let pool = base.filter((x) => x.c === v.c && x.n !== v.n && Math.abs(x.br[1] - v.br[1]) <= 1.01);
    const ops = [v];
    while (ops.length < 4 && pool.length) { const x = pool.splice(Math.floor(r() * pool.length), 1)[0]; if (!ops.some((o) => o.n === x.n)) ops.push(x); }
    const ids = ops.map((x) => x.id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    preg.push({ id: v.id, ops: ids });
  }
  return preg;
}
Quiz.dEsc = leer("diario-escribir", false);
const claveDia = () => (Quiz.dEsc ? "diario-e" : "diario");
const claveRacha = () => (Quiz.dEsc ? "diario-racha-e" : "diario-racha");
function estadoDiario() {
  let e = leer(claveDia(), null);
  if (!e || e.fecha !== hoyUTC()) e = { fecha: hoyUTC(), resp: [] };
  return e;
}
const numeroDiario = () => Math.floor((Date.parse(hoyUTC()) - DIARIO_INICIO) / 86400000) + 1;
function textoDiario(e, preg) {
  const cuadros = e.resp.map((r, i) => (r === preg[i].id ? "🟩" : "🟥")).join("");
  const n = e.resp.filter((r, i) => r === preg[i].id).length;
  return `SpapeWT · ${t("quiz.diario")} #${numeroDiario()}${Quiz.dEsc ? ` (${t("quiz.escribir")})` : ""}\n${cuadros} ${n}/${DIARIO_N}\n${location.origin}${location.pathname}#mio/quiz`;
}
function pintarDiario(cont, cabecera0) {
  const e = estadoDiario(), preg = preguntasDiario(e.fecha);
  const R = leer(claveRacha(), { ultimo: null, racha: 0, max: 0 });
  const cabecera = `${cabecera0}<div class="chips compactos">${[["0", t("quiz.dopciones")], ["1", t("quiz.describir")]].map(([k, x], j) => `<button class="chip ${(Quiz.dEsc ? "1" : "0") === k ? "activo" : ""}" style="--i:${j}" data-quiz="desc" data-qv="${k}">${x}</button>`).join("")}</div>`;
  const i = Quiz.dIdx ?? Math.min(e.resp.length, DIARIO_N - 1);
  const terminado = e.resp.length >= DIARIO_N && Quiz.dIdx == null;
  const puntos = e.resp.map((r, k) => `<span class="dia-punto ${r == null ? "" : r === preg[k].id ? "bien" : "mal"} ${k === i && !terminado ? "actual" : ""}"></span>`).join("") + Array(DIARIO_N - e.resp.length).fill(0).map((_, k) => `<span class="dia-punto ${e.resp.length + k === i && !terminado ? "actual" : ""}"></span>`).join("");
  const manana = Date.parse(hoyUTC()) + 86400000;
  if (terminado) {
    const n = e.resp.filter((r, k) => r === preg[k].id).length;
    cont.innerHTML = `${cabecera}<div class="quiz dia-fin"><h3>${t("quiz.diario")} #${numeroDiario()}</h3><div class="dia-puntos grande">${puntos}</div>
      <p class="dia-nota">${t("quiz.dianota", { n, t: DIARIO_N })}</p>
      <div class="inv-totales quiz-tot"><div><small>${t("quiz.diaracha")}</small><b class="${R.racha >= 3 ? "fuego" : ""}">${R.racha}</b></div><div><small>${t("quiz.diamax")}</small><b>${R.max}</b></div><div><small>${t("quiz.diaprox")}</small><b data-hasta="${manana}">${cuentaAtras(manana)}</b></div></div>
      <div class="dia-repaso">${preg.map((p, k) => { const v = D.porId.get(p.id); return `<button class="dia-v ${e.resp[k] === p.id ? "bien" : "mal"}" data-veh="${esc(v.id)}" style="--i:${k}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span>${esc(v.n)}</span></button>`; }).join("")}</div>
      <div class="lector-acciones"><button class="boton primario" data-quiz="compartir"><svg><use href="#i-compartir"/></svg>${t("quiz.compartir")}</button><button class="boton" data-quiz="modo" data-qv="libre">${t("quiz.seguir")}</button></div></div>
      <p class="pen-nota">${t("quiz.dianota2")}</p>`;
    return;
  }
  const p = preg[i], v = D.porId.get(p.id), resp = e.resp[i], respondida = resp != null;
  cont.innerHTML = `${cabecera}<div class="dia-puntos">${puntos}</div>
    <div class="quiz ${respondida ? (resp === v.id ? "bien" : "mal") : ""}">
      <div class="quiz-img">${silueta(v.c)}<img src="${imgVehiculo(v.id, true)}" alt=""></div>
      ${respondida ? `<p class="quiz-pista">${bandera(v.p)}${esc(nacion(v.p))} · ${ROMANOS[v.r]} · BR ${brTxt(v.br[1])}</p>` : `<p class="quiz-pista">${t("quiz.diapreg", { n: i + 1, t: DIARIO_N })}</p>`}
      ${Quiz.dEsc ? (!respondida
        ? `<form class="quiz-escribir" data-quizform data-diario><input type="text" name="r" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="${t("quiz.escribe")}" placeholder="${t("quiz.escribe")}" required><button class="boton primario" type="submit">${t("quiz.comprobar")}</button></form>`
        : `<div class="quiz-solucion ${resp === v.id ? "bien" : "mal"}"><b>${bandera(v.p)}${esc(v.n)}</b><small>${t("quiz.tuya.bien", { r: esc(e.txt?.[i] || "") })}</small></div>`)
      : `<div class="quiz-ops">${p.ops.map((id, k) => { const x = D.porId.get(id); const cl = !respondida ? "" : id === v.id ? "correcta" : id === resp ? "fallo" : "apagada"; return `<button class="quiz-op ${cl}" style="--i:${k}" data-quiz="dresp" data-qv="${esc(id)}" ${respondida ? "disabled" : ""}>${esc(x.n)}</button>`; }).join("")}</div>`}
      ${respondida ? `<div class="lector-acciones quiz-sig"><button class="boton primario" data-quiz="dsig"><svg><use href="#i-flecha"/></svg>${i + 1 < DIARIO_N ? t("quiz.siguiente") : t("quiz.diaver")}</button></div>` : ""}
    </div>
    <p class="pen-nota">${t(Quiz.dEsc ? "quiz.dianota3" : "quiz.dianota2")}</p>`;
  if (Quiz.dEsc && !respondida && matchMedia("(pointer: fine)").matches) $(".quiz-escribir input", cont)?.focus({ preventScroll: true });
}
/* ---------------------------------------------------------------------- */
/* Duelo de cartas: 5 cartas cada uno, gana el dato mejor. En las rondas    */
/* 1, 3 y 5 eliges tú carta y dato; en la 2 y la 4 la máquina saca primero  */
/* ---------------------------------------------------------------------- */
const CARTAS_N = 5;
const kmh = (x) => `${num(Math.round(x))} km/h`;
const DATOS_CARTA = {
  tierra: [["br", "cart.br", 1, (x) => brTxt(x)], ["pen", "rank.pen", 1, (x) => `${num(x)} mm`], ["arm", "rank.arm", 1, (x) => `${num(x)} mm`], ["vmax", "rank.vmax", 1, kmh], ["pw", "rank.pw", 1, (x) => `${num(Math.round(x * 10) / 10)} hp/t`], ["pt", "cart.pt", 1, (x) => `${x}`]],
  aviacion: [["br", "cart.br", 1, (x) => brTxt(x)], ["vmax", "rank.vmax", 1, kmh], ["trepa", "rank.trepa", 1, (x) => `${num(x)} m/s`], ["giro", "rank.giro", -1, (x) => `${num(x)} s`], ["pt", "cart.pt", 1, (x) => `${x}`]],
};
const Cartas = { modo: "libre", cat: leer("cartas-cat", "tierra"), p: null, pd: null, sel: null, st: leer("cartas-stats", { jugadas: 0, ganadas: 0, racha: 0, max: 0 }) };
const valorCarta = (v, k) => (k === "br" ? v.br[1] : k === "pt" ? v._pt : Rank.datos.get(v.id)?.[k]) ?? null;
function mazoCartas(cat) {
  const ks = DATOS_CARTA[cat].map(([k]) => k);
  return D.vehiculos.filter((v) => v.c === cat && !v.oc && v.fo !== 0 && !v.id.endsWith("_sm") && v.br[1] != null && ks.every((k) => valorCarta(v, k) != null)).sort((a, b) => (a.id < b.id ? -1 : 1));
}
/* Reparte 10 cartas de BR parecido (±1.0 alrededor de uno al azar) para que cuenten todos los datos */
function repartirCartas(cat, r) {
  const mazo = mazoCartas(cat);
  const centro = mazo[Math.floor(r() * mazo.length)].br[1];
  let pool = mazo.filter((v) => Math.abs(v.br[1] - centro) <= 1.01);
  if (pool.length < 14) pool = mazo.filter((v) => Math.abs(v.br[1] - centro) <= 2.01);
  const elegidas = [];
  while (elegidas.length < CARTAS_N * 2 && pool.length) { const v = pool.splice(Math.floor(r() * pool.length), 1)[0]; if (!elegidas.some((x) => x.n === v.n)) elegidas.push(v); }
  const brs = elegidas.map((v) => v.br[1]);
  return { cat, yo: elegidas.slice(0, CARTAS_N).map((v) => v.id), maq: elegidas.slice(CARTAS_N).map((v) => v.id), rondas: [], r, mesa: [Math.min(...brs), Math.max(...brs)], mazo };
}
/* Percentil del dato de una carta en el mazo (para que la máquina elija su mejor baza) */
function fuerzaDato(P, v, k, dir) {
  const x = valorCarta(v, k), vals = P.mazo.map((y) => valorCarta(y, k));
  const peores = vals.filter((y) => (dir > 0 ? y < x : y > x)).length;
  return peores / Math.max(1, vals.length - 1);
}
function jugadaMaquina(P) {
  // Sale primero: su carta y su dato con mejor percentil
  let mejor = null;
  for (const id of P.maq) { const v = D.porId.get(id); for (const [k, , dir] of DATOS_CARTA[P.cat]) { const f = fuerzaDato(P, v, k, dir); if (!mejor || f > mejor.f) mejor = { id, k, f }; } }
  return mejor;
}
const ganaRonda = (P, yoId, maqId, k) => {
  const dir = DATOS_CARTA[P.cat].find((d) => d[0] === k)[2];
  const a = valorCarta(D.porId.get(yoId), k), b = valorCarta(D.porId.get(maqId), k);
  return a === b ? 0 : (a > b) === (dir > 0) ? 1 : -1;
};
function jugarRonda(P, yoId, maqId, k) {
  P.yo = P.yo.filter((x) => x !== yoId); P.maq = P.maq.filter((x) => x !== maqId);
  P.rondas.push({ yo: yoId, maq: maqId, k, res: ganaRonda(P, yoId, maqId, k) });
  P.pend = null; Cartas.sel = null;
  // El diario guarda cada ronda: si sales y vuelves (o recargas) sigue donde estabas, no vuelve a empezar
  if (P.diario) guardar("cartas-dia-p", { fecha: P.fecha, rondas: P.rondas.map(({ yo, maq, k }) => ({ yo, maq, k })) });
  if (P.rondas.length === CARTAS_N) terminarCartas(P);
}
const marcadorCartas = (P) => [P.rondas.filter((x) => x.res > 0).length, P.rondas.filter((x) => x.res < 0).length];
function terminarCartas(P) {
  const [a, b] = marcadorCartas(P), S = Cartas.st;
  if (P.diario) { guardar("cartas-dia", { fecha: P.fecha, rondas: P.rondas.map((x) => x.res), a, b }); return; }
  S.jugadas++;
  if (a > b) { S.ganadas++; S.racha++; S.max = Math.max(S.max, S.racha); if (S.racha >= 3 && S.racha === S.max) aviso(t("quiz.nuevorecord", { n: S.racha }), { icono: "i-estrella", ms: 2200 }); }
  else if (a < b) S.racha = 0;
  guardar("cartas-stats", S);
}
function nuevaPartidaCartas() {
  const C = Cartas;
  if (C.modo === "diario") {
    const fecha = hoyUTC(), r = azar(`spapewt-cartas-${fecha}`);
    const cat = r() < 0.5 ? "tierra" : "aviacion";
    const P = C.pd = { ...repartirCartas(cat, r), diario: true, fecha };
    const g = leer("cartas-dia-p", null);
    if (g && g.fecha === fecha) for (const x of g.rondas) {
      if (P.rondas.length % 2 === 0) P.r(); // la máquina eligió carta al azar en esa ronda: mismo orden
      if (!P.yo.includes(x.yo) || !P.maq.includes(x.maq)) break;
      P.rondas.push({ ...x, res: ganaRonda(P, x.yo, x.maq, x.k) }); P.yo = P.yo.filter((y) => y !== x.yo); P.maq = P.maq.filter((y) => y !== x.maq);
    }
  } else C.p = repartirCartas(C.cat, Math.random);
  C.sel = null;
}
const textoCartas = (e) => `SpapeWT · ${t("cart.titulo")} ${e.fecha}\n${e.rondas.map((x) => (x > 0 ? "🟩" : x < 0 ? "🟥" : "⬜")).join("")} ${e.a}–${e.b}\n${location.origin}${location.pathname}#mio/cartas`;
function htmlCarta(v, P, { k = null, elegir = false, accion = "", estado = "", oculta = false } = {}) {
  if (oculta) return `<div class="carta dorso"><span>SpapeWT</span></div>`;
  return `<div class="carta ${estado}" data-o="${v.o}">
    <div class="carta-img">${silueta(v.c)}<img src="${imgVehiculo(v.id, true)}" alt="" loading="lazy"></div>
    <div class="carta-nom">${bandera(v.p)}<b>${esc(v.n)}</b></div>
    <div class="carta-datos">${DATOS_CARTA[P.cat].map(([kk, et, , fmt]) => {
      const x = valorCarta(v, kk), on = kk === k;
      return elegir ? `<button class="carta-dato" data-cart="dato" data-cv="${kk}"><span>${t(et)}</span><b>${fmt(x)}</b></button>`
        : `<div class="carta-dato ${on ? "on" : ""}"><span>${t(et)}</span><b>${fmt(x)}</b></div>`;
    }).join("")}</div>
    ${accion}</div>`;
}
Her.pintarCartas = async function (cont) {
  const C = Cartas;
  await Rank.calcularTodos();
  const cab = `<p class="nov-nota">${t("cart.sub")}</p>
    <div class="chips quiz-modo">${chipsSel([["libre", t("quiz.libre")], ["diario", t("cart.diario")]], C.modo, 'data-cart="modo" data-cv')}</div>`;
  if (C.modo === "diario") {
    const e = leer("cartas-dia", null);
    if (e && e.fecha === hoyUTC() && !C.pd?.ver) {
      cont.innerHTML = `${cab}<div class="cartas-fin ${e.a > e.b ? "gana" : e.a < e.b ? "pierde" : ""}"><h3>${t(e.a > e.b ? "cart.ganas" : e.a < e.b ? "cart.pierdes" : "cart.empate")}</h3>
        <p class="cartas-marca"><b>${e.a}</b> – <b>${e.b}</b></p><p class="cartas-puntos">${e.rondas.map((x) => `<i class="${x > 0 ? "bien" : x < 0 ? "mal" : ""}"></i>`).join("")}</p>
        <p class="nov-nota">${t("cart.diahecho")} <span data-hasta="${Date.parse(hoyUTC()) + 86400000}">${cuentaAtras(Date.parse(hoyUTC()) + 86400000)}</span></p>
        <div class="lector-acciones"><button class="boton primario" data-cart="compartir"><svg><use href="#i-compartir"/></svg>${t("quiz.compartir")}</button><button class="boton" data-cart="modo" data-cv="libre">${t("quiz.seguir")}</button></div></div>`;
      return;
    }
    if (!C.pd || C.pd.fecha !== hoyUTC()) nuevaPartidaCartas();
  } else {
    if (!C.p || C.p.cat !== C.cat) nuevaPartidaCartas();
  }
  const P = C.modo === "diario" ? C.pd : C.p, [a, b] = marcadorCartas(P), n = P.rondas.length, S = C.st;
  const top = `${cab}
    ${C.modo === "libre" ? `<div class="chips">${chipsSel([["tierra", t("cat.tierra")], ["aviacion", t("cat.aviacion")]], C.cat, 'data-cart="cat" data-cv')}</div>
      <div class="inv-totales quiz-tot"><div><small>${t("quiz.racha")}</small><b class="${S.racha >= 3 ? "fuego" : ""}">${S.racha}</b></div><div><small>${t("quiz.record")}</small><b>${S.max}</b></div><div><small>${t("cart.ganadas")}</small><b>${S.ganadas}/${S.jugadas}</b></div></div>` : `<p class="dia-nota">${t("cart.dianota", { c: t(`cat.${P.cat}`) })}</p>`}
    <div class="cartas-marcador"><span>${t("cart.tu")} <b>${a}</b></span><span class="cartas-ronda">${n < CARTAS_N ? t("cart.ronda", { n: n + 1, t: CARTAS_N }) : t("cart.final")} · BR ${brTxt(P.mesa[0])}–${brTxt(P.mesa[1])}</span><span><b>${b}</b> ${t("cart.maquina")}</span></div>
    <p class="cartas-puntos">${Array.from({ length: CARTAS_N }, (_, i) => { const x = P.rondas[i]; return `<i class="${!x ? "" : x.res > 0 ? "bien" : x.res < 0 ? "mal" : "igual"}"></i>`; }).join("")}</p>`;
  const ult = P.ver ? P.rondas[P.rondas.length - 1] : null;
  if (ult) {
    // Resultado de la ronda: las dos cartas con el dato resaltado
    const yo = D.porId.get(ult.yo), mq = D.porId.get(ult.maq);
    const fin = P.rondas.length === CARTAS_N;
    cont.innerHTML = `${top}<p class="cartas-msg ${ult.res > 0 ? "bien" : ult.res < 0 ? "mal" : ""}">${t(ult.res > 0 ? "cart.r.gana" : ult.res < 0 ? "cart.r.pierde" : "cart.r.empate", { d: t(DATOS_CARTA[P.cat].find((d) => d[0] === ult.k)[1]) })}</p>
      <div class="cartas-mesa">${htmlCarta(yo, P, { k: ult.k, estado: ult.res > 0 ? "gana" : ult.res < 0 ? "pierde" : "" })}<span class="cartas-vs">VS</span>${htmlCarta(mq, P, { k: ult.k, estado: ult.res < 0 ? "gana" : ult.res > 0 ? "pierde" : "" })}</div>
      <div class="lector-acciones quiz-sig"><button class="boton primario" data-cart="sig"><svg><use href="#i-flecha"/></svg>${fin ? t("cart.verfin") : t("quiz.siguiente")}</button></div>`;
    return;
  }
  if (n === CARTAS_N) {
    cont.innerHTML = `${top}<div class="cartas-fin ${a > b ? "gana" : a < b ? "pierde" : ""}"><h3>${t(a > b ? "cart.ganas" : a < b ? "cart.pierdes" : "cart.empate")}</h3><p class="cartas-marca"><b>${a}</b> – <b>${b}</b></p>
      <div class="lector-acciones">${P.diario ? `<button class="boton primario" data-cart="compartir"><svg><use href="#i-compartir"/></svg>${t("quiz.compartir")}</button>` : `<button class="boton primario" data-cart="otra"><svg><use href="#i-flecha"/></svg>${t("cart.otra")}</button>`}</div></div>`;
    return;
  }
  const saleMaquina = n % 2 === 1;
  if (saleMaquina && !P.pend) P.pend = jugadaMaquina(P);
  const mano = (fn) => `<div class="cartas-mano">${P.yo.map((id, i) => `<div class="cartas-hueco" style="--i:${i}">${fn(D.porId.get(id), i)}</div>`).join("")}</div>`;
  if (saleMaquina) {
    const mq = D.porId.get(P.pend.id), et = t(DATOS_CARTA[P.cat].find((d) => d[0] === P.pend.k)[1]);
    cont.innerHTML = `${top}<p class="cartas-msg">${t("cart.salemaq", { v: esc(mq.n), d: et })}</p>
      <div class="cartas-mesa una">${htmlCarta(mq, P, { k: P.pend.k })}</div>
      <p class="cartas-msg cartas-resp">${t("cart.responde", { d: et })}</p>
      ${mano((v) => htmlCarta(v, P, { k: P.pend.k, accion: `<button class="boton primario carta-jugar" data-cart="resp" data-cv="${esc(v.id)}">${t("cart.jugar")}</button>` }))}`;
    return;
  }
  const sel = C.sel && P.yo.includes(C.sel) ? D.porId.get(C.sel) : null;
  cont.innerHTML = `${top}<p class="cartas-msg">${t(sel ? "cart.elegirdato" : "cart.elegircarta")}</p>
    ${sel ? `<div class="cartas-mesa una">${htmlCarta(sel, P, { elegir: true })}<span class="cartas-vs">VS</span>${htmlCarta(null, P, { oculta: true })}</div>` : ""}
    ${mano((v) => `<button class="cartas-elige ${C.sel === v.id ? "activa" : ""}" data-cart="carta" data-cv="${esc(v.id)}" aria-pressed="${C.sel === v.id}">${htmlCarta(v, P)}</button>`)}
    <p class="pen-nota">${t("cart.nota")}</p>`;
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-cart]");
  if (!b) return;
  const C = Cartas, P = C.modo === "diario" ? C.pd : C.p, k = b.dataset.cart, val = b.dataset.cv;
  if (k === "modo") { C.modo = val; C.sel = null; }
  else if (k === "cat") { C.cat = val; guardar("cartas-cat", val); C.p = null; }
  else if (k === "otra") C.p = null;
  else if (k === "carta") C.sel = C.sel === val ? null : val;
  else if (k === "dato" && P && C.sel) {
    // La máquina responde con una carta al azar de su mano (en el diario, la misma para todos)
    const maqId = P.maq[Math.floor(P.r() * P.maq.length)];
    jugarRonda(P, C.sel, maqId, val); P.ver = true;
  } else if (k === "resp" && P?.pend) { jugarRonda(P, val, P.pend.id, P.pend.k); P.ver = true; }
  else if (k === "sig" && P) P.ver = false;
  else if (k === "compartir") {
    const ed = leer("cartas-dia", null);
    if (!ed) return;
    const txt = textoCartas(ed);
    if (navigator.share) navigator.share({ text: txt }).catch(() => {});
    else navigator.clipboard.writeText(txt).then(() => aviso(t("quiz.copiado"), { icono: "i-copiar", ms: 2200 }), () => prompt(t("comp.copia"), txt));
    return;
  } else return;
  Her.mostrar().then(() => { if (k === "dato" || k === "resp" || k === "sig" || k === "carta") $("#mio-cont .cartas-marcador")?.scrollIntoView({ behavior: "smooth", block: "start" }); });
});
/* ---------------------------------------------------------------------- */
/* ¿Más alto o más bajo?: adivina si el dato del segundo vehículo es mayor  */
/* o menor que el del primero; encadena aciertos. Reto diario: BR, 10 pasos */
/* ---------------------------------------------------------------------- */
const MAYOR_N = 10;
const DATOS_MAYOR = {
  br: { et: "cart.br", val: (v) => v.br[1], fmt: (x) => brTxt(x), cats: ["tierra", "aviacion", "helicopteros", "flota", "costera"] },
  vmax: { et: "rank.vmax", val: (v) => Rank.datos.get(v.id)?.vmax, fmt: (x) => `${num(Math.round(x))} km/h`, cats: ["tierra", "aviacion"] },
  pen: { et: "rank.pen", val: (v) => Rank.datos.get(v.id)?.pen, fmt: (x) => `${num(x)} mm`, cats: ["tierra"] },
  rep: { et: "mayor.rep", val: (v) => v.rep?.[1] || null, fmt: (x) => `${num(x)} SL`, cats: ["tierra", "aviacion", "helicopteros", "flota", "costera"] },
};
const Mayor = { modo: "libre", dato: leer("mayor-dato", "br"), a: null, b: null, resp: null, racha: 0, rec: leer("mayor-rec", {}), dia: null };
const mazoMayor = (dato) => { const D0 = DATOS_MAYOR[dato]; return D.vehiculos.filter((v) => D0.cats.includes(v.c) && !v.oc && v.fo !== 0 && !v.id.endsWith("_sm") && D0.val(v) != null).sort((a, b) => (a.id < b.id ? -1 : 1)); };
/* El siguiente: otro nombre, otro valor y no demasiado lejos (si no, es demasiado fácil) */
function siguienteMayor(dato, a, mazo, r, evitar = []) {
  const D0 = DATOS_MAYOR[dato], x = D0.val(a);
  // Mismo tipo de vehículo (no se compara un tanque con un avión) y sin repetir los últimos
  mazo = mazo.filter((v) => v.c === a.c && !evitar.includes(v.id));
  const cerca = (v) => { const y = D0.val(v); if (y === x || v.n === a.n) return false; return dato === "br" ? Math.abs(y - x) <= 2.01 : y >= x * 0.5 && y <= x * 2; };
  let pool = mazo.filter(cerca);
  if (pool.length < 5) pool = mazo.filter((v) => D0.val(v) !== x && v.n !== a.n);
  return pool[Math.floor(r() * pool.length)];
}
function retoMayor(fecha) {
  const r = azar(`spapewt-mayor-${fecha}`), mazo = mazoMayor("br");
  const l = [mazo[Math.floor(r() * mazo.length)]];
  while (l.length < MAYOR_N + 1) l.push(siguienteMayor("br", l[l.length - 1], mazo, r, l.map((v) => v.id)));
  return l.map((v) => v.id);
}
function nuevaMayor() {
  const M = Mayor, mazo = mazoMayor(M.dato);
  M.a = mazo[Math.floor(Math.random() * mazo.length)].id;
  M.b = siguienteMayor(M.dato, D.porId.get(M.a), mazo, Math.random).id;
  M.resp = null; M.racha = 0;
}
const textoMayor = (e) => `SpapeWT · ${t("mayor.titulo")} ${e.fecha}\n${e.resp.map((x) => (x ? "🟩" : "🟥")).join("")}${e.resp.length < MAYOR_N && e.resp.every(Boolean) ? "" : ""} ${e.resp.filter(Boolean).length}/${MAYOR_N}\n${location.origin}${location.pathname}#mio/mayor`;
function htmlMayor(v, D0, { valor = true, estado = "", botones = "" } = {}) {
  return `<div class="mayor-v ${estado}">
    <div class="mayor-img">${silueta(v.c)}<img src="${imgVehiculo(v.id, true)}" alt="" loading="lazy"></div>
    <p class="mayor-nom">${bandera(v.p)}<b>${esc(v.n)}</b></p>
    <p class="mayor-tipo">${esc(tipo(v.st[0] || ""))} · ${esc(nacion(v.p))}</p>
    <p class="mayor-et">${t(D0.et)}</p>
    ${valor ? `<p class="mayor-valor">${D0.fmt(D0.val(v))}</p>` : `<p class="mayor-valor oculto">?</p>`}
    ${botones}</div>`;
}
Her.pintarMayor = async function (cont) {
  const M = Mayor;
  await Rank.preparar();
  const cab = `<p class="nov-nota">${t("mayor.sub")}</p>
    <div class="chips quiz-modo">${chipsSel([["libre", t("quiz.libre")], ["diario", t("quiz.diario")]], M.modo, 'data-mayor="modo" data-mv')}</div>`;
  const botones = `<div class="mayor-bot"><button class="boton primario" data-mayor="resp" data-mv="1"><span aria-hidden="true">▲</span>${t("mayor.alto")}</button><button class="boton primario" data-mayor="resp" data-mv="-1"><span aria-hidden="true">▼</span>${t("mayor.bajo")}</button></div>`;
  if (M.modo === "diario") {
    const fecha = hoyUTC(), ids = retoMayor(fecha), D0 = DATOS_MAYOR.br;
    let e = leer("mayor-dia", null);
    if (!e || e.fecha !== fecha) e = { fecha, resp: [] };
    const fin = e.resp.length >= MAYOR_N || e.resp.includes(false);
    const i = e.resp.length, ok = e.resp.filter(Boolean).length;
    const puntos = `<p class="cartas-puntos">${Array.from({ length: MAYOR_N }, (_, k) => `<i class="${e.resp[k] === true ? "bien" : e.resp[k] === false ? "mal" : ""}"></i>`).join("")}</p>`;
    if (fin && M.dia == null) {
      cont.innerHTML = `${cab}<div class="cartas-fin ${ok === MAYOR_N ? "gana" : ""}"><h3>${t("mayor.diafin", { n: ok, t: MAYOR_N })}</h3>${puntos}
        <p class="nov-nota">${t("mayor.diahecho")} <span data-hasta="${Date.parse(fecha) + 86400000}">${cuentaAtras(Date.parse(fecha) + 86400000)}</span></p>
        <div class="lector-acciones"><button class="boton primario" data-mayor="compartir"><svg><use href="#i-compartir"/></svg>${t("quiz.compartir")}</button><button class="boton" data-mayor="modo" data-mv="libre">${t("quiz.seguir")}</button></div></div>`;
      return;
    }
    // M.dia = índice de la pareja que se está viendo resuelta (tras responder)
    const k = M.dia != null ? M.dia : i;
    const a = D.porId.get(ids[k]), b = D.porId.get(ids[k + 1]), resuelta = M.dia != null;
    const acierto = resuelta ? e.resp[k] : null;
    cont.innerHTML = `${cab}<p class="dia-nota">${t("mayor.dianota", { t: MAYOR_N })}</p>
      <div class="cartas-marcador"><span>${t("mayor.aciertos")} <b>${ok}</b></span><span class="cartas-ronda">${t("cart.ronda", { n: k + 1, t: MAYOR_N })}</span><span></span></div>${puntos}
      ${resuelta ? `<p class="cartas-msg ${acierto ? "bien" : "mal"}">${t(acierto ? "mayor.bien" : "mayor.mal")}</p>` : `<p class="cartas-msg">${t("mayor.preg", { a: esc(b.n), b: esc(a.n), d: t(D0.et) })}</p>`}
      <div class="mayor-mesa">${htmlMayor(a, D0)}<span class="cartas-vs">VS</span>${htmlMayor(b, D0, { valor: resuelta, estado: resuelta ? (acierto ? "bien" : "mal") : "", botones: resuelta ? "" : botones })}</div>
      ${resuelta ? `<div class="lector-acciones quiz-sig"><button class="boton primario" data-mayor="dsig"><svg><use href="#i-flecha"/></svg>${acierto && k + 1 < MAYOR_N ? t("quiz.siguiente") : t("cart.verfin")}</button></div>` : ""}`;
    return;
  }
  const D0 = DATOS_MAYOR[M.dato] || DATOS_MAYOR.br;
  if (!M.a || !D.porId.get(M.a) || D0.val(D.porId.get(M.a)) == null) nuevaMayor();
  const a = D.porId.get(M.a), b = D.porId.get(M.b), res = M.resp;
  const rec = M.rec[M.dato] || 0;
  cont.innerHTML = `${cab}
    <div class="chips">${chipsSel(Object.entries(DATOS_MAYOR).map(([k, x]) => [k, t(x.et)]), M.dato, 'data-mayor="dato" data-mv')}</div>
    <div class="inv-totales quiz-tot"><div><small>${t("quiz.racha")}</small><b class="${M.racha >= 5 ? "fuego" : ""}">${M.racha}</b></div><div><small>${t("quiz.record")}</small><b>${rec}</b></div></div>
    ${res == null ? `<p class="cartas-msg">${t("mayor.preg", { a: esc(b.n), b: esc(a.n), d: t(D0.et) })}</p>` : `<p class="cartas-msg ${res ? "bien" : "mal"}">${t(res ? "mayor.bien" : M.ult ? "mayor.malracha" : "mayor.mal", { n: M.ult || 0 })}</p>`}
    <div class="mayor-mesa">${htmlMayor(a, D0)}<span class="cartas-vs">VS</span>${htmlMayor(b, D0, { valor: res != null, estado: res == null ? "" : res ? "bien" : "mal", botones: res == null ? botones : "" })}</div>
    ${res != null ? `<div class="lector-acciones quiz-sig"><button class="boton primario" data-mayor="sig"><svg><use href="#i-flecha"/></svg>${res ? t("quiz.siguiente") : t("mayor.otra")}</button><button class="boton" data-veh="${esc(b.id)}">${t("quiz.ficha")}</button></div>` : ""}
    <p class="pen-nota">${t("mayor.nota")}</p>`;
};
document.addEventListener("click", (e) => {
  const bt = e.target.closest("[data-mayor]");
  if (!bt) return;
  const M = Mayor, k = bt.dataset.mayor, val = bt.dataset.mv;
  if (k === "modo") { M.modo = val; M.dia = null; }
  else if (k === "dato") { M.dato = val; guardar("mayor-dato", val); M.a = null; }
  else if (k === "resp") {
    const dir = Number(val);
    if (M.modo === "diario") {
      const fecha = hoyUTC(), ids = retoMayor(fecha), D0 = DATOS_MAYOR.br;
      let ed = leer("mayor-dia", null); if (!ed || ed.fecha !== fecha) ed = { fecha, resp: [] };
      const i = ed.resp.length; if (i >= MAYOR_N || ed.resp.includes(false)) return;
      const x = D0.val(D.porId.get(ids[i])), y = D0.val(D.porId.get(ids[i + 1]));
      ed.resp.push(dir > 0 ? y > x : y < x); guardar("mayor-dia", ed); M.dia = i;
    } else {
      if (M.resp != null) return;
      const D0 = DATOS_MAYOR[M.dato], x = D0.val(D.porId.get(M.a)), y = D0.val(D.porId.get(M.b));
      M.resp = dir > 0 ? y > x : y < x;
      if (M.resp) { M.racha++; if (M.racha > (M.rec[M.dato] || 0)) { M.rec[M.dato] = M.racha; guardar("mayor-rec", M.rec); if (M.racha >= 5) aviso(t("quiz.nuevorecord", { n: M.racha }), { icono: "i-estrella", ms: 2200 }); } }
      else { M.ult = M.racha; M.racha = 0; }
    }
  } else if (k === "sig") {
    if (M.resp) { M.hist = [...(M.hist || []), M.a].slice(-12); M.a = M.b; M.b = siguienteMayor(M.dato, D.porId.get(M.a), mazoMayor(M.dato), Math.random, M.hist).id; M.resp = null; }
    else { const r = M.racha; nuevaMayor(); M.racha = r; }
  } else if (k === "dsig") M.dia = null;
  else if (k === "compartir") {
    const ed = leer("mayor-dia", null); if (!ed) return;
    const txt = textoMayor(ed);
    if (navigator.share) navigator.share({ text: txt }).catch(() => {});
    else navigator.clipboard.writeText(txt).then(() => aviso(t("quiz.copiado"), { icono: "i-copiar", ms: 2200 }), () => prompt(t("comp.copia"), txt));
    return;
  } else return;
  Her.mostrar();
});
Her.pintarQuiz = function (cont) {
  const Q = Quiz;
  const cabecera = `<p class="nov-nota">${t("quiz.sub")}</p><div class="chips quiz-modo">${[["diario", t("quiz.diario")], ["libre", t("quiz.libre")], ["escribir", t("quiz.escribir")]].map(([k, x], i) => `<button class="chip ${Q.modo === k ? "activo" : ""}" style="--i:${i}" data-quiz="modo" data-qv="${k}">${k === "diario" && estadoDiario().resp.length < DIARIO_N ? `<i class="dia-nuevo"></i>` : ""}${x}</button>`).join("")}</div>`;
  if (Q.modo === "diario") { pintarDiario(cont, cabecera); return; }
  if (!Q.preg) nuevaPregunta();
  const v = D.porId.get(Q.preg?.id);
  if (!v) { cont.innerHTML = ""; return; }
  const respondida = Q.resp != null;
  const escribir = Q.modo === "escribir", acierto = escribir ? Q.resp === "ok" : Q.resp === v.id;
  const record = escribir ? Q.recordE : Q.record;
  const opciones = `<div class="quiz-ops">${Q.preg.ops.map((id, i) => { const x = D.porId.get(id); const cl = !respondida ? "" : id === v.id ? "correcta" : id === Q.resp ? "fallo" : "apagada"; return `<button class="quiz-op ${cl}" style="--i:${i}" data-quiz="resp" data-qv="${esc(id)}" ${respondida ? "disabled" : ""}>${Q.dif === "facil" ? bandera(x.p) : ""}${esc(x.n)}</button>`; }).join("")}</div>`;
  const campo = !respondida
    ? `<form class="quiz-escribir" data-quizform><input type="text" name="r" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="${t("quiz.escribe")}" placeholder="${t("quiz.escribe")}" required>
        <button class="boton primario" type="submit">${t("quiz.comprobar")}</button><button class="boton" type="button" data-quiz="rendirse">${t("quiz.rendirse")}</button></form>`
    : `<div class="quiz-solucion ${acierto ? "bien" : "mal"}"><b>${bandera(v.p)}${esc(v.n)}</b>${Q.escrito ? `<small>${t(acierto ? "quiz.tuya.bien" : "quiz.tuya.mal", { r: esc(Q.escrito) })}</small>` : `<small>${t("quiz.rendido")}</small>`}</div>`;
  cont.innerHTML = `${cabecera}
    <div class="chips">${chipsSel([["tierra", t("cat.tierra")], ["aviacion", t("cat.aviacion")], ["flota", t("cat.flota")], ["costera", t("cat.costera")], ["todas", t("lu.todas")]], Q.cat, 'data-quiz="cat" data-qv')}</div>
    <div class="chips compactos">${chipsSel([["facil", t("quiz.facil")], ["normal", t("quiz.normal")], ["silueta", t("quiz.silueta")]], Q.dif, 'data-quiz="dif" data-qv')}</div>
    <div class="inv-totales quiz-tot"><div><small>${t("quiz.racha")}</small><b class="${Q.racha >= 5 ? "fuego" : ""}">${Q.racha}</b></div><div><small>${t("quiz.record")}</small><b>${record}</b></div><div><small>${t("quiz.aciertos")}</small><b>${Q.aciertos}/${Q.total}</b></div></div>
    <div class="quiz ${respondida ? (acierto ? "bien" : "mal") : ""}">
      <div class="quiz-img ${Q.dif === "silueta" && !respondida ? "silueta" : ""}">${silueta(v.c)}<img src="${imgVehiculo(v.id, true)}" alt="" data-quizimg></div>
      ${Q.dif === "facil" || respondida ? `<p class="quiz-pista">${bandera(v.p)}${esc(nacion(v.p))} · ${ROMANOS[v.r]} · BR ${brTxt(v.br[1])}</p>` : `<p class="quiz-pista">${t(escribir ? "quiz.pregescribe" : "quiz.pregunta")}</p>`}
      ${escribir ? campo : opciones}
      ${respondida ? `<div class="lector-acciones quiz-sig"><button class="boton primario" data-quiz="sig"><svg><use href="#i-flecha"/></svg>${t("quiz.siguiente")}</button><button class="boton" data-veh="${esc(v.id)}">${t("quiz.ficha")}</button></div>` : ""}
    </div>
    <p class="pen-nota">${t(escribir ? "quiz.notaescribe" : "quiz.nota")}</p>`;
  if (escribir && !respondida && matchMedia("(pointer: fine)").matches) $(".quiz-escribir input", cont)?.focus({ preventScroll: true });
  if (escribir && respondida) $(".quiz-sig .primario", cont)?.focus({ preventScroll: true });
  const img = $("[data-quizimg]", cont);
  if (img) img.addEventListener("error", () => { if (Quiz.resp == null && Quiz.fallos++ < 8) { nuevaPregunta(); Her.mostrar(); } }, { once: true });
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-quiz]");
  if (!b) return;
  const Q = Quiz, k = b.dataset.quiz;
  if (k === "modo") {
    if (Q.modo !== b.dataset.qv && (Q.modo === "escribir" || b.dataset.qv === "escribir")) { Q.racha = Q.aciertos = Q.total = 0; Q.preg = null; }
    Q.modo = b.dataset.qv; Q.dIdx = null;
  }
  else if (k === "rendirse" && Q.resp == null) { Q.resp = "no"; Q.escrito = ""; Q.total++; Q.racha = 0; }
  else if (k === "dresp") { if (!responderDiario(b.dataset.qv)) return; }
  else if (k === "desc") { Q.dEsc = b.dataset.qv === "1"; guardar("diario-escribir", Q.dEsc); Q.dIdx = null; } else if (k === "dsig") Q.dIdx = estadoDiario().resp.length >= DIARIO_N ? null : estadoDiario().resp.length;
  else if (k === "compartir") {
    const e = estadoDiario(), txt = textoDiario(e, preguntasDiario(e.fecha));
    if (navigator.share) navigator.share({ text: txt }).catch(() => {});
    else navigator.clipboard.writeText(txt).then(() => aviso(t("quiz.copiado"), { icono: "i-copiar", ms: 2200 }), () => prompt(t("comp.copia"), txt));
    return;
  }
  else if (k === "cat" || k === "dif") { Q[k] = b.dataset.qv; Q.racha = 0; nuevaPregunta(); }
  else if (k === "resp" && Q.resp == null) {
    Q.resp = b.dataset.qv; Q.total++; Q.fallos = 0;
    if (Q.resp === Q.preg.id) { Q.aciertos++; Q.racha++; if (Q.racha > Q.record) { Q.record = Q.racha; guardar("quiz-record", Q.record); if (Q.racha >= 3) aviso(t("quiz.nuevorecord", { n: Q.racha }), { icono: "i-estrella", ms: 2200 }); } }
    else Q.racha = 0;
  } else if (k === "sig") nuevaPregunta();
  else return;
  Her.mostrar();
});
/* Guarda la respuesta a la pregunta actual del diario; al acabar las 5 suma la racha de días */
function responderDiario(id, txt) {
  const e = estadoDiario(), i = e.resp.length;
  if (i >= DIARIO_N) return false;
  e.resp.push(id);
  if (txt != null) (e.txt ||= [])[i] = txt;
  guardar(claveDia(), e); Quiz.dIdx = i;
  if (e.resp.length === DIARIO_N) {
    const R = leer(claveRacha(), { ultimo: null, racha: 0, max: 0 });
    const ayer = new Date(Date.parse(e.fecha) - 86400000).toISOString().slice(0, 10);
    if (R.ultimo !== e.fecha) { R.racha = R.ultimo === ayer ? R.racha + 1 : 1; R.max = Math.max(R.max, R.racha); R.ultimo = e.fecha; guardar(claveRacha(), R); }
  }
  return true;
}
document.addEventListener("submit", (e) => {
  const f = e.target.closest("[data-quizform]");
  if (!f) return;
  e.preventDefault();
  if (f.hasAttribute("data-diario")) {
    const ed = estadoDiario(), p = preguntasDiario(ed.fecha)[ed.resp.length], v = p && D.porId.get(p.id), txt = f.elements.r.value.trim();
    if (!v || !txt) return;
    responderDiario(nombreValido(txt, v) ? v.id : "x", txt);
    Her.mostrar();
    return;
  }
  const Q = Quiz, v = D.porId.get(Q.preg?.id), txt = f.elements.r.value.trim();
  if (!v || Q.resp != null || !txt) return;
  Q.escrito = txt; Q.total++; Q.fallos = 0;
  if (nombreValido(txt, v)) {
    Q.resp = "ok"; Q.aciertos++; Q.racha++;
    if (Q.racha > Q.recordE) { Q.recordE = Q.racha; guardar("quiz-record-escribir", Q.recordE); if (Q.racha >= 3) aviso(t("quiz.nuevorecord", { n: Q.racha }), { icono: "i-estrella", ms: 2200 }); }
  } else { Q.resp = "mal"; Q.racha = 0; }
  Her.mostrar();
});

  return { Est, imagenStats };
}
