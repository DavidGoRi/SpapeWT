/* SpapeWT · calculadora de eventos, mapa nación × BR y galería de camuflajes (se descarga al abrirlas) */
export function instalar(G) {
const { $, D, t, esc, num, brTxt, bandera, nacion, tipo, imgVehiculo, leer, guardar, chipsSel, PAISES, ROMANOS, investigado, cargarJSON, locale, CATS_HER, nomL } = G;
const MODOS = ["AB", "RB", "SB"];
const DIA = 86400000;

/* ---------------------------------------------------------------------- */
/* Calculadora de eventos: multiplicadores por modo y por rango editables  */
/* ---------------------------------------------------------------------- */
// Valores de ejemplo: cada evento trae los suyos (se copian del artículo y se guardan por evento)
const EJEMPLO = { mm: [1, 1.5, 2], mr: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1, 1], min: [8, 12, 16] };
const Ev = { todos: leer("evcalc", {}), sel: leer("evcalc-sel", ""), eventos: [] };
const nuevo = () => ({ obj: 0, llevo: 0, base: 0, mm: [...EJEMPLO.mm], mr: [...EJEMPLO.mr], min: [...EJEMPLO.min], modo: 1, rango: 5, lim: 0, fin: "" });
const datosEv = (k) => (Ev.todos[k] ||= nuevo());
const guardarEv = () => { guardar("evcalc", Ev.todos); guardar("evcalc-sel", Ev.sel); };
const n0 = (x) => { const v = Number(String(x).replace(",", ".")); return isFinite(v) && v > 0 ? v : 0; };
const horas = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`; };

async function evento(cont, pedido) {
  const E = await cargarJSON("datos/eventos.json").catch(() => ({ eventos: [] }));
  const ahora = Date.now();
  Ev.eventos = (E.eventos || []).filter((e) => e.fin && new Date(e.fin).getTime() > ahora && e.etiqueta !== "Shop").sort((a, b) => new Date(a.fin) - new Date(b.fin));
  if (pedido) Ev.sel = String(pedido);
  if (!Ev.sel || (Ev.sel !== "propio" && !Ev.eventos.some((e) => String(e.id) === Ev.sel))) Ev.sel = Ev.eventos[0] ? String(Ev.eventos[0].id) : "propio";
  const x = datosEv(Ev.sel), e = Ev.eventos.find((y) => String(y.id) === Ev.sel);
  const tit = (y) => (G.L === "es" && y.titulo_es) || y.titulo;
  const campo = (et, k, v, extra = "") => `<label class="her-campo"><span>${et}</span><input type="number" inputmode="decimal" min="0" step="any" value="${v || ""}" data-ev="${k}" ${extra}></label>`;
  cont.innerHTML = `<p class="nov-nota">${t("evc.sub")}</p>
    <div class="her-fila">
      <label class="her-campo ancho"><span>${t("evc.evento")}</span><select data-ev="sel">
        ${Ev.eventos.map((y) => `<option value="${esc(y.id)}" ${String(y.id) === Ev.sel ? "selected" : ""}>${esc(tit(y))}</option>`).join("")}
        <option value="propio" ${Ev.sel === "propio" ? "selected" : ""}>${t("evc.propio")}</option></select></label>
      ${Ev.sel === "propio" ? `<label class="her-campo"><span>${t("evc.fin")}</span><input type="datetime-local" value="${esc(x.fin)}" data-ev="fin"></label>` : ""}
    </div>
    ${e ? `<p class="ev-info"><svg><use href="#i-reloj"/></svg>${t("evc.termina", { f: esc(new Date(e.fin).toLocaleString(locale(), { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })) })} · <button class="enlace" data-noticia="${esc(e.id)}">${t("evc.articulo")}</button></p>` : ""}
    <h3 class="seccion-titulo">${t("evc.objetivo")}</h3>
    <div class="her-fila">${campo(t("evc.obj"), "obj", x.obj)}${campo(t("evc.llevo"), "llevo", x.llevo)}${campo(t("evc.base"), "base", x.base)}${campo(t("evc.lim"), "lim", x.lim, `placeholder="${esc(t("evc.sinlim"))}"`)}</div>
    <details class="ev-ayuda"><summary>${t("evc.desde")}</summary>
      <p>${t("evc.desde.texto")}</p>
      <div class="her-fila">${campo(t("evc.recibi"), "rec", "")}
        <label class="her-campo"><span>${t("evc.modo")}</span><select data-ev="recm">${MODOS.map((m, i) => `<option value="${i}" ${i === x.modo ? "selected" : ""}>${m}</option>`).join("")}</select></label>
        <label class="her-campo"><span>${t("evc.rango")}</span><select data-ev="recr">${ROMANOS.slice(1, 9).map((r, i) => `<option value="${i + 1}" ${i + 1 === x.rango ? "selected" : ""}>${r}</option>`).join("")}</select></label>
        <button class="boton" data-ev-accion="base">${t("evc.usar")}</button></div>
    </details>
    <h3 class="seccion-titulo">${t("evc.multis")}</h3>
    <p class="pen-nota">${t("evc.multis.nota")}</p>
    <div class="ev-multis">
      <div class="ev-grupo"><b>${t("evc.pormodo")}</b><div class="ev-celdas">${MODOS.map((m, i) => `<label><span>${m}</span><input type="number" inputmode="decimal" min="0" step="any" value="${x.mm[i]}" data-ev="mm.${i}"></label>`).join("")}</div></div>
      <div class="ev-grupo"><b>${t("evc.porrango")}</b><div class="ev-celdas">${x.mr.map((v, i) => `<label><span>${ROMANOS[i + 1]}</span><input type="number" inputmode="decimal" min="0" step="any" value="${v}" data-ev="mr.${i}"></label>`).join("")}</div></div>
      <div class="ev-grupo"><b>${t("evc.minutos")}</b><div class="ev-celdas">${MODOS.map((m, i) => `<label><span>${m}</span><input type="number" inputmode="decimal" min="1" step="any" value="${x.min[i]}" data-ev="min.${i}"></label>`).join("")}</div></div>
    </div>
    <div class="lector-acciones"><button class="enlace" data-ev-accion="ejemplo">${t("evc.restablecer")}</button></div>
    <h3 class="seccion-titulo">${t("evc.plan")}</h3>
    <div class="her-fila">
      <label class="her-campo"><span>${t("evc.modo")}</span><select data-ev="modo">${MODOS.map((m, i) => `<option value="${i}" ${i === x.modo ? "selected" : ""}>${m}</option>`).join("")}</select></label>
      <label class="her-campo"><span>${t("evc.rango")}</span><select data-ev="rango">${ROMANOS.slice(1, 9).map((r, i) => `<option value="${i + 1}" ${i + 1 === x.rango ? "selected" : ""}>${r}</option>`).join("")}</select></label>
    </div>
    <div id="ev-res" aria-live="polite"></div>
    <p class="pen-nota">${t("evc.nota")}</p>`;
  const fin = () => (e ? new Date(e.fin).getTime() : x.fin ? new Date(x.fin).getTime() : 0);
  const res = () => {
    const out = $("#ev-res", cont);
    if (!out) return;
    const falta = Math.max(0, n0(x.obj) - n0(x.llevo)), base = n0(x.base), quedaMs = fin() - Date.now();
    if (!n0(x.obj) || !base) { out.innerHTML = `<div class="vacio"><svg><use href="#i-reloj"/></svg><p>${t("evc.rellena")}</p></div>`; return; }
    if (!falta) { out.innerHTML = `<div class="vacio ev-ok"><svg><use href="#i-check"/></svg><p>${t("evc.hecho")}</p></div>`; return; }
    const dias = quedaMs > 0 ? Math.max(1, Math.ceil(quedaMs / DIA)) : 0;
    const calc = (m, r) => {
      const pts = base * n0(x.mm[m]) * n0(x.mr[r - 1]);
      if (!pts) return null;
      const partidas = Math.ceil(falta / pts), min = partidas * n0(x.min[m] || 1);
      return { pts, partidas, min, porDia: dias ? partidas / dias : partidas, minDia: dias ? min / dias : min };
    };
    const c = calc(x.modo, x.rango);
    const lim = n0(x.lim), diasLim = lim ? Math.ceil(falta / lim) : 0;
    const noLlega = !dias || (lim && diasLim > dias);
    const celdas = [];
    for (let m = 0; m < 3; m++) for (let r = 1; r <= 8; r++) { const y = calc(m, r); if (y) celdas.push([m, r, y]); }
    const mejor = celdas.reduce((a, b) => (!a || b[2].min < a[2].min ? b : a), null);
    out.innerHTML = `${c ? `<div class="inv-totales ev-tot">
        <div><small>${t("evc.porpartida")}</small><b>${num(Math.round(c.pts))}</b><span>${MODOS[x.modo]} · ${ROMANOS[x.rango]}</span></div>
        <div><small>${t("evc.partidas")}</small><b>${num(c.partidas)}</b><span>${t("evc.total", { h: horas(c.min) })}</span></div>
        <div><small>${t("evc.aldia")}</small><b>${dias ? (c.porDia < 10 ? c.porDia.toFixed(1).replace(".0", "") : num(Math.ceil(c.porDia))) : "—"}</b><span>${dias ? `${horas(c.minDia)} · ${t("evc.quedan", { n: dias })}` : t("evc.acabado")}</span></div>
      </div>` : ""}
      ${noLlega ? `<p class="ev-aviso"><svg><use href="#i-campana"/></svg>${!dias ? t("evc.acabado") : t("evc.nollega", { n: diasLim, d: dias, l: num(lim) })}</p>` : lim ? `<p class="ev-info">${t("evc.limok", { n: diasLim, l: num(lim) })}</p>` : ""}
      ${mejor && c && mejor[2].min < c.min * 0.97 ? `<p class="ev-info ev-mejor"><svg><use href="#i-chispa"/></svg>${t("evc.mejor", { m: MODOS[mejor[0]], r: ROMANOS[mejor[1]], h: horas(mejor[2].min), a: horas(c.min) })}</p>` : ""}
      <h3 class="seccion-titulo">${t("evc.tabla")}</h3>
      <div class="ev-tabla-scroll" tabindex="0" role="region" aria-label="${esc(t("evc.tabla"))}"><table class="ev-tabla">
        <thead><tr><th scope="col">${t("evc.rango")}</th>${MODOS.map((m) => `<th scope="col">${m}</th>`).join("")}</tr></thead>
        <tbody>${[1, 2, 3, 4, 5, 6, 7, 8].map((r) => `<tr><th scope="row">${ROMANOS[r]}</th>${[0, 1, 2].map((m) => {
          const y = calc(m, r);
          if (!y) return `<td>—</td>`;
          const cls = [mejor && mejor[0] === m && mejor[1] === r ? "mejor" : "", m === x.modo && r === x.rango ? "elegido" : ""].join(" ");
          return `<td class="${cls}"><button class="ev-celda" data-ev-elegir="${m}.${r}"><b>${dias ? horas(y.minDia) : horas(y.min)}</b><small>${t("evc.npartidas", { n: num(y.partidas) })}</small></button></td>`;
        }).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="pen-nota">${dias ? t("evc.tabla.nota") : t("evc.tabla.nota2")}</p>`;
  };
  res();
  const leerCampo = (el) => {
    const k = el.dataset.ev;
    if (k === "sel") { Ev.sel = el.value; guardarEv(); evento(cont); return; }
    if (["rec", "recm", "recr"].includes(k)) return;
    if (k === "fin") x.fin = el.value;
    else if (k.includes(".")) { const [a, i] = k.split("."); x[a][Number(i)] = n0(el.value); }
    else if (k === "modo" || k === "rango") x[k] = Number(el.value);
    else x[k] = n0(el.value);
    guardarEv(); res();
  };
  cont.oninput = (ev) => { const el = ev.target.closest("[data-ev]"); if (el && el.tagName === "INPUT") leerCampo(el); };
  cont.onchange = (ev) => { const el = ev.target.closest("[data-ev]"); if (el && el.tagName === "SELECT") leerCampo(el); };
  cont.onclick = (ev) => {
    const b = ev.target.closest("[data-ev-accion], [data-ev-elegir]");
    if (!b) return;
    if (b.dataset.evElegir) {
      const [m, r] = b.dataset.evElegir.split(".").map(Number);
      x.modo = m; x.rango = r; guardarEv();
      $('[data-ev="modo"]', cont).value = m; $('[data-ev="rango"]', cont).value = r; res();
      $("#ev-res", cont).scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else if (b.dataset.evAccion === "ejemplo") {
      Object.assign(x, { mm: [...EJEMPLO.mm], mr: [...EJEMPLO.mr], min: [...EJEMPLO.min] }); guardarEv(); evento(cont);
    } else if (b.dataset.evAccion === "base") {
      const rec = n0($('[data-ev="rec"]', cont).value), m = Number($('[data-ev="recm"]', cont).value), r = Number($('[data-ev="recr"]', cont).value);
      const mul = n0(x.mm[m]) * n0(x.mr[r - 1]);
      if (!rec || !mul) return;
      x.base = Math.round((rec / mul) * 100) / 100; guardarEv();
      $('[data-ev="base"]', cont).value = x.base; res();
      G.aviso?.(t("evc.baseok", { n: num(x.base) }), { icono: "i-check", ms: 2500 });
    }
  };
}

/* ---------------------------------------------------------------------- */
/* Mapa nación × BR: cuántos vehículos hay y los huecos de tu garaje       */
/* ---------------------------------------------------------------------- */
const Mapa = { cat: "tierra", modo: 1, mios: false, celda: null, ver: "n" };
function mapa(cont, cat) {
  if (cat) Mapa.cat = cat;
  const m = Mapa.modo;
  const vs = D.vehiculos.filter((v) => v.c === Mapa.cat && !v.oc && v.br[m] != null);
  const banda = (v) => Math.floor(v.br[m] + 0.001);
  const bandas = [...new Set(vs.map(banda))].sort((a, b) => a - b);
  const paises = PAISES.filter((p) => vs.some((v) => v.p === p));
  const celdas = new Map();
  for (const v of vs) { const k = `${v.p}|${banda(v)}`; (celdas.get(k) || celdas.set(k, []).get(k)).push(v); }
  const tengo = (v) => investigado(v.id);
  const hayMios = vs.some(tengo);
  const maxN = Math.max(1, ...[...celdas.values()].map((l) => (Mapa.mios ? l.filter(tengo).length : l.length)));
  // Fuerza: media de la puntuación de la web de los 3 mejores de la casilla (con «Solo los míos», de los tuyos)
  const hayPt = vs.some((v) => v._pt != null);
  const fuerza = hayPt && Mapa.ver === "pt";
  const ptCelda = (l) => { const x = l.filter((v) => v._pt != null && (!Mapa.mios || tengo(v))).map((v) => v._pt).sort((a, b) => b - a).slice(0, 3); return x.length ? Math.round(x.reduce((s, y) => s + y, 0) / x.length) : null; };
  const PT = new Map(fuerza ? [...celdas.entries()].map(([k, l]) => [k, ptCelda(l)]) : []);
  const ptVals = [...PT.values()].filter((x) => x != null), ptMin = Math.min(...ptVals), ptMax = Math.max(...ptVals);
  const mejorCol = new Map();
  if (fuerza) for (const b of bandas) { let mk = null, mv = -1; for (const p of paises) { const x = PT.get(`${p}|${b}`); if (x != null && x > mv) { mv = x; mk = p; } } if (mk) mejorCol.set(b, mk); }
  const tipoDe = (v) => (v.st && v.st[0]) || "";
  const domina = (l) => { const c = {}; for (const v of l) c[tipoDe(v)] = (c[tipoDe(v)] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || ""; };
  const etq = (b) => `${brTxt(b)}–${brTxt(b + 0.7)}`;
  // Huecos: en las naciones y BR donde tienes algo, los tipos que existen y no tienes
  const huecos = [];
  if (hayMios) for (const p of paises) for (const b of bandas) {
    const l = celdas.get(`${p}|${b}`) || [];
    const mios = l.filter(tengo);
    if (!mios.length) continue;
    const faltan = [...new Set(l.map(tipoDe))].filter((tp) => tp && !mios.some((v) => tipoDe(v) === tp));
    if (faltan.length) huecos.push({ p, b, faltan, n: mios.length });
  }
  huecos.sort((a, b) => b.n - a.n || a.b - b.b);
  const sel = Mapa.celda && celdas.get(Mapa.celda);
  cont.innerHTML = `<h3 class="seccion-titulo">${t("mbr.titulo")}</h3>
    <p class="nov-nota">${t(fuerza ? "mbr.sub.pt" : "mbr.sub")}</p>
    <div class="chips">${chipsSel(CATS_HER.map(([k, x]) => [k, t(x)]), Mapa.cat, "data-mbr-cat")}</div>
    ${hayPt ? `<div class="chips compactos">${chipsSel([["n", t("mbr.ver.n")], ["pt", t("mbr.ver.pt")]], fuerza ? "pt" : "n", "data-mbr-ver")}</div>` : ""}
    <div class="chips compactos">${chipsSel(MODOS.map((x, i) => [i, x]), m, "data-mbr-modo")}</div>
    <div class="chips compactos">${chipsSel([["0", t("gc.todosveh")], ["1", t("mbr.mios")]], Mapa.mios ? "1" : "0", "data-mbr-mios")}</div>
    ${Mapa.mios && !hayMios ? `<p class="ev-aviso"><svg><use href="#i-estrella"/></svg>${t("mbr.sinmios")} <a class="enlace" href="#mio/garaje">${t("mbr.importar")}</a></p>` : ""}
    <div class="mbr-scroll" tabindex="0" role="region" aria-label="${esc(t("mbr.titulo"))}"><table class="mbr">
      <thead><tr><th scope="col"><span class="solo-lector">${t("mbr.nacion")}</span></th>${bandas.map((b) => `<th scope="col">${brTxt(b)}</th>`).join("")}</tr></thead>
      <tbody>${paises.map((p) => `<tr><th scope="row" title="${esc(nacion(p))}">${bandera(p)}<span class="mbr-nom">${esc(nacion(p))}</span></th>${bandas.map((b) => {
        const k = `${p}|${b}`, l = celdas.get(k) || [];
        const n = Mapa.mios ? l.filter(tengo).length : l.length;
        if (!l.length) return `<td class="vacia"></td>`;
        if (fuerza) {
          const x = PT.get(k);
          if (x == null) return `<td><button class="mbr-c hueco ${Mapa.celda === k ? "activa" : ""}" style="--p:0" data-mbr-celda="${esc(k)}" aria-label="${esc(`${nacion(p)} · BR ${etq(b)}: —`)}">·</button></td>`;
          const q = ptMax > ptMin ? (x - ptMin) / (ptMax - ptMin) : 1;
          return `<td><button class="mbr-c ${mejorCol.get(b) === p ? "fuerte" : ""} ${Mapa.celda === k ? "activa" : ""}" style="--p:${q.toFixed(2)}" data-mbr-celda="${esc(k)}" aria-label="${esc(`${nacion(p)} · BR ${etq(b)}: ${x} ${t("rank.pts")}${mejorCol.get(b) === p ? ` · ${t("mbr.mejor")}` : ""}`)}">${x}</button></td>`;
        }
        const hueco = Mapa.mios && !n;
        const d = domina(l);
        return `<td><button class="mbr-c ${hueco ? "hueco" : ""} ${n / maxN >= 0.5 ? "fuerte" : ""} ${Mapa.celda === k ? "activa" : ""}" style="--p:${(n / maxN).toFixed(2)}" data-mbr-celda="${esc(k)}" aria-label="${esc(`${nacion(p)} · BR ${etq(b)}: ${n} · ${tipo(d)}`)}">${n || "·"}</button></td>`;
      }).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="pen-nota">${t(fuerza ? "mbr.nota.pt" : "mbr.nota", { m: MODOS[m] })}</p>
    ${sel ? (() => {
      const [p, b] = Mapa.celda.split("|");
      const tipos = {};
      for (const v of sel) (tipos[tipoDe(v)] ||= []).push(v);
      return `<div class="mbr-detalle"><h4>${bandera(p)}${esc(nacion(p))} · BR ${etq(Number(b))} <small>${t("mbr.nveh", { n: sel.length })}</small></h4>
        ${Object.entries(tipos).sort((a, c) => c[1].length - a[1].length).map(([tp, l]) => `<p class="mbr-tipo"><b>${esc(tipo(tp))}</b> <small>${l.length}${hayMios ? ` · ${t("mbr.tienes", { n: l.filter(tengo).length })}` : ""}</small></p>
          <div class="mini-lista">${l.sort((a, c) => (fuerza ? (c._pt ?? -1) - (a._pt ?? -1) : 0) || a.br[m] - c.br[m]).map((v, i) => `<button class="mini ${tengo(v) ? "mio" : ""}" style="--i:${i}" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span>${esc(v.n)} <small>BR ${brTxt(v.br[m])}${fuerza && v._pt != null ? ` · ${v._pt} ${t("rank.pts")}` : ""}${tengo(v) ? " · ✓" : ""}</small></span></button>`).join("")}</div>`).join("")}
      </div>`;
    })() : ""}
    ${hayMios ? `<h3 class="seccion-titulo">${t("mbr.huecos")}</h3>
      ${huecos.length ? `<ul class="mbr-huecos">${huecos.slice(0, 14).map((h, i) => `<li style="--i:${i}"><button class="enlace" data-mbr-celda="${esc(`${h.p}|${h.b}`)}">${bandera(h.p)}${esc(nacion(h.p))} · BR ${etq(h.b)}</button> <span>${t("mbr.notienes", { t: h.faltan.map((x) => esc(tipo(x))).join(", ") })}</span></li>`).join("")}</ul>` : `<p class="nov-nota">${t("mbr.sinhuecos")}</p>`}
      <p class="pen-nota">${t("mbr.huecos.nota")}</p>` : ""}`;
  cont.onclick = (e) => {
    const b = e.target.closest("[data-mbr-cat], [data-mbr-modo], [data-mbr-mios], [data-mbr-celda], [data-mbr-ver]");
    if (!b) return;
    if (b.dataset.mbrVer) Mapa.ver = b.dataset.mbrVer;
    else if (b.dataset.mbrCat) { Mapa.cat = b.dataset.mbrCat; Mapa.celda = null; }
    else if (b.dataset.mbrModo) Mapa.modo = Number(b.dataset.mbrModo);
    else if (b.dataset.mbrMios) Mapa.mios = b.dataset.mbrMios === "1";
    else Mapa.celda = Mapa.celda === b.dataset.mbrCelda ? null : b.dataset.mbrCelda;
    const foco = b.dataset.mbrCelda;
    mapa(cont);
    if (foco) { const d = $(".mbr-detalle", cont); if (d) d.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
  };
}

/* ---------------------------------------------------------------------- */
/* Galería de camuflajes                                                   */
/* ---------------------------------------------------------------------- */
const GRUPOS_CAMO = { jugando: "kdz", ge: "g", mercado: "m", otros: "euo" };
const Cam = { q: "", raw: "", p: "todas", cat: "todas", como: "todos", mios: false, cuantos: 48, datos: null };
async function camos(cont) {
  if (!Cam.datos) {
    cont.innerHTML = `<div class="esqueleto" style="height:260px;border-radius:16px"></div>`;
    Cam.datos = await cargarJSON("datos/camos.json", false).catch(() => ({ n: [], v: {} }));
  }
  const F = await G.cargarFicha();
  const C = Cam.datos, N = C.n;
  const norm = G.norm;
  const lista = [];
  for (const [id, cs] of Object.entries(C.v)) {
    const v = D.porId.get(id);
    if (!v || v.oc) continue;
    if (Cam.p !== "todas" && v.p !== Cam.p) continue;
    if (Cam.cat !== "todas" && v.c !== Cam.cat) continue;
    if (Cam.mios && !investigado(id)) continue;
    for (const c of cs) {
      if (Cam.como !== "todos" && !GRUPOS_CAMO[Cam.como].includes(c[1])) continue;
      const nom = nomL(N[c[0]], "");
      if (Cam.q && !norm(`${nom} ${v.n} ${v.es || ""}`).includes(Cam.q)) continue;
      lista.push([v, c, nom]);
    }
  }
  lista.sort((a, b) => b[0].r - a[0].r || (b[0].br[1] ?? 0) - (a[0].br[1] ?? 0) || a[0].n.localeCompare(b[0].n) || "kdzgeumo".indexOf(a[1][1]) - "kdzgeumo".indexOf(b[1][1]));
  const total = Object.entries(C.v).reduce((s, [id, x]) => s + (D.porId.get(id) && !D.porId.get(id).oc ? x.length : 0), 0);
  const ver = lista.slice(0, Cam.cuantos);
  cont.innerHTML = `<p class="nov-nota">${t("gc.sub", { n: num(total) })}</p>
    <div class="her-fila"><label class="her-campo ancho"><span>${t("gc.buscar")}</span><input type="search" value="${esc(Cam.raw)}" placeholder="${esc(t("gc.buscar.ph"))}" data-gc-q></label></div>
    <div class="chips">${chipsSel([["todas", t("lu.todas")], ...CATS_HER.map(([k, x]) => [k, t(x)])], Cam.cat, "data-gc-cat")}</div>
    <div class="chips">${chipsSel([["todas", t("lu.todas")], ...PAISES.map((p) => [p, `${bandera(p)}${esc(nacion(p))}`])], Cam.p, "data-gc-p")}</div>
    <div class="chips compactos">${chipsSel([["todos", t("gc.todos")], ["jugando", t("gc.jugando")], ["ge", t("gc.ge")], ["mercado", t("gc.mercado")], ["otros", t("gc.otros")]], Cam.como, "data-gc-como")}</div>
    <div class="chips compactos">${chipsSel([["0", t("gc.todosveh")], ["1", t("gc.mios")]], Cam.mios ? "1" : "0", "data-gc-mios")}</div>
    <p class="gc-n" aria-live="polite">${t("gc.n", { n: num(lista.length) })}</p>
    ${ver.length ? `<ul class="gc-lista">${ver.map(([v, c, nom], i) => `<li class="gc revela" style="--i:${i % 24}" data-cod="${c[1]}">
        <button class="gc-veh" data-veh="${esc(v.id)}" aria-label="${esc(`${v.n} · ${nom}`)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy" width="128" height="80"></button>
        <div class="gc-txt"><b>${esc(nom)}</b><span>${bandera(v.p)}${esc(v.n)} <small>${ROMANOS[v.r]} · BR ${brTxt(v.br[1])}</small></span>
          <small class="gc-como"><svg><use href="#${F.ICONO_CAMO[c[1]] || "i-chispa"}"/></svg>${F.textoCamo(c)}</small></div></li>`).join("")}</ul>
      ${lista.length > ver.length ? `<div class="lector-acciones"><button class="boton" data-gc-mas>${t("gc.mas", { n: num(Math.min(48, lista.length - ver.length)) })}</button></div>` : ""}`
      : `<div class="vacio"><svg><use href="#i-buscar"/></svg><p>${t("gc.vacio")}</p></div>`}
    <p class="pen-nota">${t("gc.nota")}</p>`;
  G.revelar?.(cont);
  cont.onclick = (e) => {
    const b = e.target.closest("[data-gc-cat], [data-gc-p], [data-gc-como], [data-gc-mios], [data-gc-mas]");
    if (!b) return;
    if (b.dataset.gcCat) Cam.cat = b.dataset.gcCat;
    else if (b.dataset.gcP) Cam.p = b.dataset.gcP;
    else if (b.dataset.gcComo) Cam.como = b.dataset.gcComo;
    else if (b.dataset.gcMios) Cam.mios = b.dataset.gcMios === "1";
    if ("gcMas" in b.dataset) Cam.cuantos += 48; else Cam.cuantos = 48;
    const y = window.scrollY;
    camos(cont).then(() => { if ("gcMas" in b.dataset) { window.scrollTo(0, y); $(".gc-lista li:nth-child(" + (Cam.cuantos - 47) + ") .gc-veh", cont)?.focus({ preventScroll: true }); } else $(`[data-gc-${Object.keys(b.dataset)[0].slice(2).toLowerCase()}="${CSS.escape(Object.values(b.dataset)[0])}"]`, cont)?.focus(); });
  };
  cont.oninput = (e) => {
    if (!e.target.matches("[data-gc-q]")) return;
    clearTimeout(Cam._t);
    Cam._t = setTimeout(() => {
      Cam.raw = e.target.value; Cam.q = norm(Cam.raw); Cam.cuantos = 48;
      camos(cont).then(() => { const i = $("[data-gc-q]", cont); if (i) { i.focus(); i.setSelectionRange(Cam.raw.length, Cam.raw.length); } });
    }, 200);
  };
}

/* ---------------------------------------------------------------------- */
/* Cambios ocultos: lo que cambia en los archivos del juego en cada versión */
/* ---------------------------------------------------------------------- */
const Oc = { datos: null, solo: true, cat: "todas", abiertas: new Set() };
// Nombre de cada dato (última clave de la ruta, sin el índice)
const CLAVES = { armorThickness: "armor", horsePowers: "hp", maxFwdSpeed: "vmax", maxRevSpeed: "vrev", mass: "masa", Empty: "masa", TakeOff: "masadesp", Fuel: "fuel",
  reloadTime: "recarga", shotFreq: "cadencia", speed: "vproy", explosiveMass: "expl", caliber: "calibre", maxAngSpeed: "giro", speedYaw: "torreta", speedPitch: "elev",
  hp: "vida", hitPoints: "vida", maxSpeed: "vmax", maxDeltaAngle: "angulo", maxAmmo: "municion", bulletsCount: "municion", mass_fuel: "fuel", crewCount: "tripu", fuseDelay: "espoleta", explodeTreshold: "sensib" };
const PIEZAS_ES = { body: "casco", hull: "casco", turret: "torreta", front: "frontal", side: "lateral", back: "trasero", rear: "trasero", top: "superior", bottom: "inferior", mask: "mantelete", gun: "cañón", superstructure: "superestructura", composite: "compuesto", screens: "faldones", screen: "faldón", armor: "blindaje", ex: "extra", track: "oruga", tracks: "orugas", engine: "motor", commander: "comandante", cupola: "cúpula", left: "izq.", right: "der.", l: "izq.", r: "der.", inner: "interior", roof: "techo", deck: "cubierta", belt: "cintura", citadel: "ciudadela", wing: "ala", fuselage: "fuselaje", cockpit: "cabina", tail: "cola", pilot: "piloto" };
const parte = (ruta) => {
  const segs = ruta.split("/").slice(0, -1).filter((x) => x !== "DamageParts");
  const p = segs[segs.length - 1] || "";
  const toks = p.replace(/_dm$/, "").split("_").filter((x) => x && !/^\d+$/.test(x));
  const tr = toks.filter((x) => !/^(armor|dm)$/.test(x));
  return G.L === "es" ? tr.map((x) => PIEZAS_ES[x] || x).join(" ") : tr.join(" ");
};
const fmtN = (x) => (x == null ? "—" : typeof x === "boolean" ? (x ? t("oc.si") : t("oc.no")) : num(Math.round(x * 100) / 100));
function etiqueta(ruta) {
  const ult = ruta.split("/").pop().replace(/\[\d+\]$/, "");
  let k = CLAVES[ult];
  if (!k && /armorpower/i.test(ruta)) k = "pen";
  if (!k && ult === "reloadTimeMult") k = "recargam";
  if (!k) return null;
  const bala = ruta.match(/bullet\[(\d+)\]/);
  const extra = k === "armor" || (k === "vida" && ruta.startsWith("DamageParts")) ? parte(ruta) : bala ? t("oc.proy", { n: Number(bala[1]) + 1 }) : "";
  return `${t(`oc.k.${k}`)}${extra ? ` · ${esc(extra)}` : ""}`;
}
function filaCambio([ruta, a, b], tecnico) {
  const et = tecnico ? `<code>${esc(ruta)}</code>` : etiqueta(ruta);
  const sube = typeof a === "number" && typeof b === "number" ? (b > a ? "sube" : "baja") : a == null ? "nuevo" : b == null ? "quitado" : "";
  const flecha = { sube: "▲", baja: "▼", nuevo: "+", quitado: "−" }[sube] || "";
  return `<li class="oc-${sube}"><span>${et}</span><b>${fmtN(a)} → ${fmtN(b)} <i aria-hidden="true">${flecha}</i></b></li>`;
}
function bloqueCambios(x, total) {
  const num2 = (c) => typeof c[1] === "number" && typeof c[2] === "number";
  const conocidos = x.filter((c) => num2(c) && etiqueta(c[0]));
  const resto = x.filter((c) => !(num2(c) && etiqueta(c[0])));
  return `${conocidos.length ? `<ul class="oc-cambios">${conocidos.slice(0, 12).map((c) => filaCambio(c)).join("")}</ul>` : ""}
    ${resto.length || conocidos.length > 12 ? `<details class="oc-tec"><summary>${t("oc.tecnicos", { n: num(Math.max(0, total - Math.min(12, conocidos.length))) })}</summary>
      <ul class="oc-cambios tecnico">${[...conocidos.slice(12), ...resto].map((c) => filaCambio(c, true)).join("")}</ul>${total > x.length ? `<p class="pen-nota">${t("oc.recortado", { n: num(x.length) })}</p>` : ""}</details>` : ""}`;
}
const pildoraNotas = (n) => (n === 0 ? `<span class="oc-pil oculto">${t("oc.oculto")}</span>` : n === 1 ? `<span class="oc-pil">${t("oc.ennotas")}</span>` : `<span class="oc-pil sin">${t("oc.sinnotas")}</span>`);
const CATS_OC = { todas: null, tierra: ["tierra"], aire: ["aviacion", "helicopteros"], naval: ["flota", "costera"] };
async function ocultos(cont) {
  if (!Oc.datos) Oc.datos = await cargarJSON("datos/ocultos.json").catch(() => ({ versiones: [] }));
  const cats = CATS_OC[Oc.cat];
  const vale = (c) => { const v = D.porId.get(c.id); return v && (!cats || cats.includes(v.c)) && (!Oc.solo || c.n !== 1); };
  const peso = (c) => c.x.filter((y) => typeof y[1] === "number" && typeof y[2] === "number" && etiqueta(y[0])).length;
  const vers = (Oc.datos.versiones || []).map((x) => ({ ...x, cs: (x.c || []).filter(vale).sort((a, b) => peso(b) - peso(a) || b.t - a.t), as: (x.a || []).filter((a) => (!Oc.solo || a.n !== 1) && (!cats || cats.includes("tierra"))) }))
    .filter((x) => x.cs.length || x.as.length);
  if (!Oc.abiertas.size && vers[0]) Oc.abiertas.add(vers[0].sha);
  cont.innerHTML = `<p class="nov-nota">${t("oc.sub")}</p>
    <div class="chips">${chipsSel(Object.keys(CATS_OC).map((k) => [k, t(`nov.cat.${k}`)]), Oc.cat, "data-oc-cat")}</div>
    <div class="chips compactos">${chipsSel([["1", t("oc.solo")], ["0", t("oc.todos")]], Oc.solo ? "1" : "0", "data-oc-solo")}</div>
    ${vers.length ? vers.map((x, i) => {
      const abierta = Oc.abiertas.has(x.sha);
      const ocu = x.cs.filter((c) => c.n === 0).length;
      return `<section class="oc-ver revela" style="--i:${i % 8}">
        <button class="oc-cab" data-oc-ver="${esc(x.sha)}" aria-expanded="${abierta}"><span class="oc-v">${esc(x.v)}</span><span class="oc-f">${esc(G.fechaLarga ? G.fechaLarga(x.f) : x.f)}</span>
          <span class="oc-n">${t("oc.nveh", { n: num(x.cs.length) })}${x.as.length ? ` · ${t("oc.narm", { n: num(x.as.length) })}` : ""}${x.url && ocu ? ` · <b>${t("oc.nocultos", { n: num(ocu) })}</b>` : ""}</span><svg class="oc-flecha"><use href="#i-flecha"/></svg></button>
        ${abierta ? `<div class="oc-cuerpo">
          ${x.url ? `<p class="ev-info"><svg><use href="#i-noticias"/></svg><a class="enlace" href="${esc(x.url)}" target="_blank" rel="noopener">${t("oc.notas")}</a></p>` : `<p class="ev-info">${t("oc.sinnotas.txt")}</p>`}
          ${x.cs.slice(0, Oc.cuantos?.[x.sha] || 30).map((c, k) => { const v = D.porId.get(c.id); return `<article class="oc-veh" style="--i:${k % 10}">
            <button class="oc-vcab" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy" width="96" height="60"><span><b>${bandera(v.p)}${esc(v.n)}</b><small>${esc(tipo(v.st?.[0] || ""))} · ${ROMANOS[v.r]} · BR ${brTxt(v.br[1])}</small></span>${x.url ? pildoraNotas(c.n) : ""}</button>
            ${bloqueCambios(c.x, c.t)}</article>`; }).join("")}
          ${x.cs.length > (Oc.cuantos?.[x.sha] || 30) ? `<div class="lector-acciones"><button class="boton" data-oc-mas="${esc(x.sha)}">${t("gc.mas", { n: num(Math.min(30, x.cs.length - (Oc.cuantos?.[x.sha] || 30))) })}</button></div>` : ""}
          ${x.as.length ? `<h4 class="oc-sub">${t("oc.armas")}</h4>${x.as.slice(0, 20).map((a, k) => `<article class="oc-veh" style="--i:${k % 10}"><div class="oc-vcab"><span><b>${esc(a.w.replace(/_/g, " "))}</b><small>${a.ids.slice(0, 6).map((id) => D.porId.get(id)).filter(Boolean).map((v) => `<button class="enlace" data-veh="${esc(v.id)}">${esc(v.n)}</button>`).join(", ")}${a.ids.length > 6 ? ` +${a.ids.length - 6}` : ""}</small></span>${x.url ? pildoraNotas(a.n) : ""}</div>${bloqueCambios(a.x, a.t)}</article>`).join("")}` : ""}
        </div>` : ""}
      </section>`;
    }).join("") : `<div class="vacio"><svg><use href="#i-radar"/></svg><p>${t("oc.vacio")}</p></div>`}
    <p class="pen-nota">${t("oc.nota")}</p>`;
  cont.onclick = (e) => {
    const b = e.target.closest("[data-oc-cat], [data-oc-solo], [data-oc-ver], [data-oc-mas]");
    if (!b) return;
    if (b.dataset.ocCat) Oc.cat = b.dataset.ocCat;
    else if (b.dataset.ocSolo) Oc.solo = b.dataset.ocSolo === "1";
    else if (b.dataset.ocMas) { Oc.cuantos ||= {}; Oc.cuantos[b.dataset.ocMas] = (Oc.cuantos[b.dataset.ocMas] || 30) + 30; }
    else { const k = b.dataset.ocVer; if (Oc.abiertas.has(k)) Oc.abiertas.delete(k); else Oc.abiertas.add(k); }
    const sel = b.dataset.ocVer ? `[data-oc-ver="${CSS.escape(b.dataset.ocVer)}"]` : null;
    ocultos(cont).then(() => { G.revelar?.(cont); if (sel) $(sel, cont)?.focus(); });
  };
}

return { evento, mapa, camos, ocultos };
}
