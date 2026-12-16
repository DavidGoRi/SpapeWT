/* SpapeWT · ficha completa de un vehículo (armamento, duelo, economía, puesto a su BR, trayectoria, extras...) y comparador.
   Se descarga al abrir la primera ficha o con el navegador libre (app.js → cargarFicha). */
export function instalar(G) {
  const { $, $$, Cmp, D, cargarMenciones, etiqueta, fechaDia, DIST, Eco, Garaje, Her, Inv, METRICAS, MODOS_BR, Notas, PAISES, ROMANOS, Rank, Veh, abrirModal, bandera, brTxt, cadenaInvestigacion, cargarArmamentoDe, cargarHistorial, cargarJSON, cargarOfertas, cargarRangos, cargarResumen, cargarTienda, celdaPen, compartir, contar, cuentaAtras, diaRelativo, difBR, esc, fechaLarga, filaOferta, fmtKmh, guardar, iconoProy, imgVehiculo, investigado, leer, locale, moverPastilla, nacion, nomL, norm, num, plegarFicha, prepararPleg, proyectilesDe, revelar, segmentos, silueta, slNeto, t, tipo, trStat, trValor, trozoDe } = G;

function tablaMunicion(opciones, nom, abierta, A) {
  const tipoChip = (b) => `<span class="tipo-proy" data-t="${esc(nom(b[1]))}" title="${esc(b[2] >= 0 ? nom(b[2]) : nom(b[1]))}">${esc(nom(b[1]))}</span>`;
  const nombreProy = (b) => { const x = nom(b[0]); return x && x !== "?" && x !== nom(b[1]) ? x : (b[2] >= 0 ? nom(b[2]) : nom(b[1])); };
  const sueltos = opciones.filter(([c]) => c < 0);
  const cintas = opciones.filter(([c]) => c >= 0);
  let h = "";
  if (sueltos.length) {
    h += `<div class="mun-tabla"><div class="mun-cab"><span>${t("mun.proyectil")}</span><span>${t("mun.tipo")}</span><span>${t("mun.velocidad")}</span><span>${t("mun.masa")}</span><span>${t("mun.explosivo")}</span><span>${t("mun.pen")}</span></div>${sueltos.map(([c, [b], pens], k) => `<div class="mun-fila" style="--i:${k}"><span class="mun-nom">${iconoProy(A, b)}<span>${esc(nombreProy(b))}</span></span><span>${tipoChip(b)}</span><span>${b[4] ? `${num(b[4])} m/s` : "—"}</span><span>${b[5] ? `${num(b[5])} kg` : "—"}</span><span>${b[6] ? `${num(Math.round(b[6] * 1000))} g` : "—"}</span>${celdaPen(pens)}</div>`).join("")}</div>
    ${sueltos.some((o) => o[2]) ? `<p class="pen-nota">${t("mun.pennota")}</p>` : ""}`;
  }
  if (cintas.length) {
    h += `<div class="mun-cintas">${cintas.map(([c, bs, pens], k) => `<div class="mun-cinta" style="--i:${k}"><b>${esc(c >= 0 ? nom(c) : t("mun.cinta"))}</b><span class="mun-seq">${bs.map((b) => `<span class="mun-bala">${iconoProy(A, b)}${tipoChip(b)}</span>`).join("")}</span>${celdaPen(pens)}</div>`).join("")}</div>`;
  }
  const total = sueltos.length + cintas.length;
  return `<details class="mun" ${abierta ? "open" : ""}><summary><svg><use href="#i-flecha"/></svg>${t(cintas.length && !sueltos.length ? "mun.cintas" : "mun.titulo", { n: total })}</summary>${h}</details>`;
}
const iconoArma = (A, n) => (n >= 0 && A.o?.[n]?.[0] ? `<img class="ico-arma" src="https://static.encyclopedia.warthunder.com/gui_skin/${encodeURIComponent(A.o[n][0])}.png" alt="" loading="lazy">` : "");
async function pintarArmamento(v) {
  const A = await cargarArmamentoDe([v.id]);
  const cont = $(`#ficha-armamento[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  const r = A.v[v.id];
  const nom = (i) => (i === -1 ? t("arm.deposito") : (A.n[i] || ["?", "?"])[G.L === "es" ? 1 : 0]);
  if (!r) { cont.innerHTML = `<h3 class="seccion-titulo">${t("arm.titulo")}</h3><p class="arm-vacio">${t("arm.sin")}</p>`; return; }
  const partes = [];
  if (r.a?.length) {
    partes.push(`<div class="arm-bloque" style="--i:0"><h4>${t("arm.montadas")}</h4><ul class="arm-lista">${r.a.map(([n, m, b, mun], i) => `<li style="--i:${i}"><div class="arm-fila"><span class="arm-num">${m}×</span><span class="arm-nom">${esc(nom(n))}</span>${b ? `<span class="arm-mun">${t("arm.municion", { n: num(b) })}</span>` : ""}</div>${mun?.length ? tablaMunicion(mun, nom, i === 0, A) : ""}</li>`).join("")}</ul></div>`);
  }
  if (r.p?.length) {
    partes.push(`<div class="arm-bloque" style="--i:1"><h4>${t("arm.opcionales")}</h4><div class="chips compactos">${r.p.map((n, i) => `<span class="chip arm-chip" style="--i:${i}">${esc(nom(n))}</span>`).join("")}</div></div>`);
  }
  if (r.c?.length) {
    const max = 6;
    const fila = (cg, i) => `<li class="arm-carga ${i >= max ? "oculta" : ""}" style="--i:${i % max}">${cg.map(([n, c]) => `<span class="arm-item">${iconoArma(A, n)}<b>${c}×</b> ${esc(nom(n))}</span>`).join("")}</li>`;
    partes.push(`<div class="arm-bloque" style="--i:2"><h4>${t("arm.cargas", { n: r.c.length })}</h4><ul class="arm-cargas">${r.c.map(fila).join("")}</ul>${r.c.length > max ? `<button class="boton arm-mas" data-mas>${t("arm.vertodas", { n: r.c.length })}</button>` : ""}</div>`);
  }
  if (r.s?.length) {
    partes.push(`<div class="arm-bloque" style="--i:3"><h4>${t("arm.soportes", { n: r.s.length })}</h4><div class="chips compactos">${r.s.map((n, i) => `<span class="chip arm-chip" style="--i:${i % 20}">${iconoArma(A, n)}${esc(nom(n))}</span>`).join("")}</div></div>`);
  }
  // Ficha de cada arma lanzable (bombas, cohetes, misiles…) con su imagen y estadísticas
  const lanzables = [...new Set([...(r.c || []).flatMap((cg) => cg.map((x) => x[0])), ...(r.s || [])])].filter((i) => i >= 0 && A.o?.[i]);
  if (lanzables.length) {
    partes.push(`<div class="arm-bloque" style="--i:4"><h4>${t("arm.fichas", { n: lanzables.length })}</h4><div class="arm-fichas">${lanzables.map((i, k) => {
      const [ico, masa, stats, nombreEn] = A.o[i];
      return `<div class="arm-ficha" style="--i:${k % 12}"><div class="arm-ficha-cab">${ico ? `<img src="https://static.encyclopedia.warthunder.com/gui_skin/${encodeURIComponent(ico)}.png" alt="" loading="lazy">` : ""}<div><b>${esc(nom(i))}</b><small>${esc(G.L === "en" ? nombreEn : "")}</small></div></div><dl>${stats.map(([h, v]) => `<div><dt>${esc(trStat(h))}</dt><dd>${esc(trValor(v))}</dd></div>`).join("")}</dl></div>`;
    }).join("")}</div></div>`);
  }
  cont.innerHTML = `<h3 class="seccion-titulo">${t("arm.titulo")}</h3>${partes.join("") || `<p class="arm-vacio">${t("arm.sin")}</p>`}`;
  $("[data-mas]", cont)?.addEventListener("click", (e) => {
    $$(".arm-carga.oculta", cont).forEach((x) => x.classList.remove("oculta"));
    e.currentTarget.remove();
  });
}
async function abrirComparador() {
  await Veh.esperarDet();
  const vs = Cmp.ids.map((id) => D.porId.get(id)).filter(Boolean);
  if (vs.length < 2) return;
  const A = await cargarArmamentoDe(vs.map((v) => v.id));
  await Rank.preparar();
  const dd = vs.map((v) => (METRICAS[v.c] ? Rank.datosDe(v) : {}));
  const nomA = (i) => (A.n[i] || ["?", "?"])[G.L === "es" ? 1 : 0];
  const principal = (v) => {
    const a = A.v[v.id]?.a?.[0];
    if (!a) return { arma: "—", pen: null, vel: null };
    let pen = null, vel = null;
    for (const op of a[3] || []) { const p = op[2]?.[0]; if (p != null && (pen == null || p > pen)) pen = p; for (const b of op[1] || []) if (b[4] && (vel == null || b[4] > vel)) vel = b[4]; }
    return { arma: nomA(a[0]), pen, vel };
  };
  const pr = vs.map(principal);
  // [etiqueta, valores, mejor: "max" | "min" | null]
  const filas = [
    ["BR AB", vs.map((v) => v.br[0]), null, brTxt], ["BR RB", vs.map((v) => v.br[1]), null, brTxt], ["BR SB", vs.map((v) => v.br[2]), null, brTxt],
    [t("d.rango"), vs.map((v) => v.r), null, (x) => ROMANOS[x] || "—"],
    [t("d.tipo"), vs.map((v) => v.st.map(tipo).join(" · ")), null, esc],
    [t("d.obtencion"), vs.map((v) => t(`obt.${v.o}`)), null, esc],
    [t("cmp.armaprinc"), pr.map((x) => x.arma), null, esc],
    [t("armc.penmax"), pr.map((x) => x.pen), "max", (x) => (x == null ? "—" : `${num(x)} mm`)],
    [t("cmp.velproy"), pr.map((x) => x.vel), "max", (x) => (x == null ? "—" : `${num(x)} m/s`)],
    [t("d.casco"), vs.map((v) => v.bl?.[0] ?? null), "max", (x) => (x == null ? "—" : `${x} mm`)],
    [t("d.torreta"), vs.map((v) => v.blt?.[0] ?? null), "max", (x) => (x == null ? "—" : `${x} mm`)],
    [t("d.tripulacion"), vs.map((v) => v.tri ?? null), null, (x) => (x == null ? "—" : x)],
    [t("rank.pw"), dd.map((d, i) => (vs[i].c === "tierra" ? d.pw ?? null : null)), "max", (x) => (x == null ? "—" : `${num(Math.round(x * 10) / 10)} hp/t`)],
    [t("d.velmax"), vs.map((v, i) => dd[i].vmax ?? v.nv?.[0] ?? null), "max", (x) => (x == null ? "—" : `${num(Math.round(x))} km/h`)],
    [t("cmp.vrev"), dd.map((d) => d.vrev ?? null), "max", (x) => (x == null ? "—" : `${num(Math.round(x))} km/h`)],
    [t("rank.recarga"), dd.map((d) => d.recarga ?? null), "min", (x) => (x == null ? "—" : `${num(Math.round(x * 10) / 10)} s`)],
    [t("cmp.cad"), dd.map((d) => d.cad ?? null), "max", (x) => (x == null ? "—" : `${num(Math.round(x))}/min`)],
    [t("rank.torreta"), dd.map((d) => d.torreta ?? null), "max", (x) => (x == null ? "—" : `${num(x)} °/s`)],
    [t("rank.dep"), dd.map((d) => d.depn ?? null), "max", (x, i) => (x == null ? "—" : `−${num(x)}° / +${num(dd[i].elev ?? 0)}°`)],
    [t("d.giro"), dd.map((d) => d.giro ?? null), "min", (x) => (x == null ? "—" : `${num(x)} s`)],
    [t("d.trepada"), dd.map((d) => d.trepa ?? null), "max", (x) => (x == null ? "—" : `${num(x)} m/s`)],
    [t("d.alabeo"), dd.map((d) => d.alabeo ?? null), "max", (x) => (x == null ? "—" : `${num(x)} °/s`)],
    [t("d.techo"), dd.map((d) => d.techo ?? null), "max", (x) => (x == null ? "—" : `${num(x)} m`)],
    [t("d.desplaz"), vs.map((v) => v.nv?.[1] ?? null), null, (x) => (x == null ? "—" : `${num(x)} t`)],
    [t("cmp.reprb"), vs.map((v) => v.rep[1]), "min", (x) => (x == null ? "—" : `${num(x)} SL`)],
    [t("cmp.mulrb"), vs.map((v) => v.mul[1]), "max", (x) => (x == null ? "—" : `×${x}`)],
    [t("d.mulrp"), vs.map((v) => v.xp), "max", (x) => (x == null ? "—" : `×${x}`)],
    [t("d.investigacion"), vs.map((v) => (v.o === "arbol" ? v.rp : null)), null, (x) => (x == null ? "—" : `${num(x)} RP`)],
    [t("d.precio"), vs.map((v) => v.oro || v.pl), null, (x, i) => (x == null ? "—" : vs[i].oro ? `${num(x)} GE` : `${num(x)} SL`)],
    [t("d.llego"), vs.map((v) => v.fs), null, (x) => (x ? fechaLarga(x) : "—")],
  ];
  const mejor = (vals, modo) => {
    const nums = vals.filter((x) => typeof x === "number");
    if (!modo || nums.length < 2 || new Set(nums).size < 2) return null;
    return modo === "max" ? Math.max(...nums) : Math.min(...nums);
  };
  abrirModal(`<div class="cmp">
    <h2>${t("cmp.titulo")}</h2>
    <div class="lector-acciones cmp-acciones"><button class="boton" data-compartir="comparar"><svg><use href="#i-compartir"/></svg><span>${t("comp.boton")}</span></button><button class="boton" data-imagen="comparar"><svg><use href="#i-descargar"/></svg><span>${t("img.boton")}</span></button></div>
    <div class="cmp-tabla" style="--n:${vs.length}">
      <div class="cmp-esquina"></div>
      ${vs.map((v, i) => `<div class="cmp-cab" style="--i:${i}"><div class="cmp-img">${silueta(v.c)}<img src="${imgVehiculo(v.id, true)}" alt=""></div><b>${esc(v.n)}</b><small>${bandera(v.p)}${esc(nacion(v.p))}</small><button class="enlace" data-veh="${esc(v.id)}">${t("cmp.ficha")}</button></div>`).join("")}
      ${filas.filter(([, vals]) => vals.some((x) => x != null && x !== "—")).map(([et, vals, modo, fmt], k) => {
        const m = mejor(vals, modo);
        return `<div class="cmp-et" style="--i:${k}">${esc(et)}</div>${vals.map((x, i) => `<div class="cmp-val ${m != null && x === m ? "mejor" : ""}" style="--i:${k}">${fmt(x, i)}</div>`).join("")}`;
      }).join("")}
    </div></div>`, { hash: `#comparar/${vs.map((v) => v.id).join(",")}` });
}

/* ====================================================================== */
/* ÁRBOL TECNOLÓGICO                                                      */
/* ====================================================================== */
function pintarCalculadora(v) {
  const cont = $(`#ficha-calc[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  if (v.o !== "arbol") { cont.innerHTML = ""; return; }
  const cadena = cadenaInvestigacion(v);
  const falta = cadena.filter((x) => !investigado(x.id));
  // Requisito de rango: para abrir el rango r hacen falta N vehículos del rango r-1 investigados.
  // Si no llegas con los que tienes y los de la línea, se suman los más baratos de ese rango.
  if (!Inv.rangos) { cargarRangos().then((RG) => { Inv.rangos = RG; if ($(`#ficha-calc[data-id="${CSS.escape(v.id)}"]`)) pintarCalculadora(v); }); }
  const req = Inv.rangos?.[v.p]?.[v.c] || [];
  const extra = [], cuentan = new Set(falta.map((x) => x.id));
  for (let r = 2; r <= v.r; r++) {
    const need = req[r - 2];
    if (!need) continue;
    const delRango = D.vehiculos.filter((x) => x.p === v.p && x.c === v.c && x.r === r - 1 && x.o === "arbol" && !x.oc);
    const hay = delRango.filter((x) => investigado(x.id) || cuentan.has(x.id)).length;
    if (hay >= need) continue;
    const libres = delRango.filter((x) => !investigado(x.id) && !cuentan.has(x.id)).sort((a, b) => (a.rp || 0) - (b.rp || 0));
    for (const x of libres.slice(0, need - hay)) { extra.push({ ...x, _rango: r }); cuentan.add(x.id); }
  }
  const todo = [...falta, ...extra];
  const rp = todo.reduce((s, x) => s + (x.rp || 0), 0);
  const sl = todo.reduce((s, x) => s + (x.pl || 0), 0);
  const batallas = Inv.rpBatalla > 0 ? Math.ceil(rp / Inv.rpBatalla) : 0;
  cont.innerHTML = `<h3 class="seccion-titulo">${t("inv.titulo")}</h3>
    <div class="inv">
      <div class="inv-totales">
        <div><small>${t("inv.rp")}</small><b data-contar="${rp}">${num(rp)}</b><span>RP</span></div>
        <div><small>${t("inv.sl")}</small><b>${num(sl)}</b><span>SL</span></div>
        <div><small>${t("inv.batallas")}</small><b>${num(batallas)}</b><label>${t("inv.rpbat")} <input type="number" min="100" step="100" value="${Inv.rpBatalla}" data-rpbat></label></div>
      </div>
      <p class="inv-ayuda">${t("inv.ayuda")}${Garaje.ids.size ? ` ${t("inv.garaje")}` : ""}</p>
      ${extra.length ? `<details class="inv-extra"><summary>${t("inv.extra", { n: extra.length, rp: num(extra.reduce((s, x) => s + (x.rp || 0), 0)) })}</summary><ol class="inv-cadena">${extra.map((x, i) => `<li style="--i:${i}"><label><input type="checkbox" data-tengo="${esc(x.id)}"><span class="inv-check"></span></label><img src="${imgVehiculo(x.id)}" alt="" loading="lazy"><span class="inv-n"><button class="enlace" data-veh="${esc(x.id)}">${esc(x.n)}</button> <small>${t("inv.pararango", { r: ROMANOS[x._rango] })} · BR ${brTxt(x.br[1])}</small></span><span class="inv-c">${x.rp ? `${num(x.rp)} RP` : "—"}<small>${x.pl ? `${num(x.pl)} SL` : ""}</small></span></li>`).join("")}</ol><p class="pen-nota">${t("inv.extranota")}</p></details>` : ""}
      <div class="lector-acciones"><button class="boton ${Her.plan.includes(v.id) ? "on" : ""}" data-plan="${esc(v.id)}"><svg><use href="#i-arbol"/></svg><span>${Her.plan.includes(v.id) ? t("plan.en") : t("plan.anadirlo")}</span></button><a class="boton" href="#herramientas/plan"><svg><use href="#i-herramienta"/></svg>${t("plan.ver")}</a></div>
      <ol class="inv-cadena">${cadena.map((x, i) => `<li style="--i:${i}" class="${investigado(x.id) ? "hecho" : ""} ${x.id === v.id ? "objetivo" : ""}">
        <label><input type="checkbox" data-tengo="${esc(x.id)}" ${investigado(x.id) ? "checked" : ""} ${x.id === v.id ? "" : ""}><span class="inv-check"></span></label>
        <img src="${imgVehiculo(x.id)}" alt="" loading="lazy"><span class="inv-n">${esc(x.n)} <small>${ROMANOS[x.r]} · BR ${brTxt(x.br[1])}</small></span>
        <span class="inv-c">${x.rp ? `${num(x.rp)} RP` : "—"}<small>${x.pl ? `${num(x.pl)} SL` : ""}</small></span></li>`).join("")}</ol>
    </div>`;
  cont.querySelectorAll("[data-tengo]").forEach((c) => c.addEventListener("change", () => {
    if (c.checked) Inv.tengo.add(c.dataset.tengo); else Inv.tengo.delete(c.dataset.tengo);
    guardar("investigados", [...Inv.tengo]); pintarCalculadora(v);
  }));
  cont.querySelector("[data-rpbat]")?.addEventListener("change", (e) => { Inv.rpBatalla = Math.max(100, Number(e.target.value) || 1500); guardar("rp-batalla", Inv.rpBatalla); pintarCalculadora(v); });
}

/* ====================================================================== */
/* HISTORIAL DE BR (gráfica)                                              */
/* ====================================================================== */
async function pintarHistorial(v) {
  const H = await cargarHistorial();
  const cont = $(`#ficha-hist[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  const pts = (H.v[v.id] || []).filter((p) => p[2] != null);
  if (!pts.length) { cont.innerHTML = ""; return; }
  const hoy = new Date().toISOString().slice(0, 10);
  const serie = [...pts, [hoy, ...pts[pts.length - 1].slice(1)]];
  const t0 = new Date(serie[0][0]).getTime(), t1 = Math.max(new Date(hoy).getTime(), t0 + 86400000);
  const todos = serie.flatMap((p) => p.slice(1)).filter((x) => x != null);
  const lo = Math.floor((Math.min(...todos) - 0.3) * 3) / 3, hi = Math.ceil((Math.max(...todos) + 0.3) * 3) / 3;
  const W = 640, Hh = 200, pl = 36, pr = 10, pt = 10, pb = 24;
  const X = (d) => pl + ((new Date(d).getTime() - t0) / (t1 - t0)) * (W - pl - pr);
  const Y = (b) => pt + (1 - (b - lo) / (hi - lo || 1)) * (Hh - pt - pb);
  const linea = (k) => serie.map((p, i) => (i === 0 ? `M${X(p[0]).toFixed(1)},${Y(p[k]).toFixed(1)}` : `H${X(p[0]).toFixed(1)}V${Y(p[k]).toFixed(1)}`)).join("");
  const ticks = [];
  for (let b = Math.ceil(lo); b <= hi; b += Math.max(1, Math.round((hi - lo) / 4))) ticks.push(b);
  const cambios = pts.length - 1;
  const desde = new Date(H.desde || pts[0][0]).toLocaleDateString(locale(), { month: "short", year: "numeric" });
  cont.innerHTML = `<h3 class="seccion-titulo">${t("hist.titulo")}</h3>
    <div class="hist"><p class="hist-resumen">${cambios ? t("hist.cambios", { n: cambios, d: desde }) : t("hist.sin", { d: desde })}</p>
    <svg viewBox="0 0 ${W} ${Hh}" class="hist-svg" role="img">
      ${ticks.map((b) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(b)}" y2="${Y(b)}" class="hist-rejilla"/><text x="${pl - 6}" y="${Y(b) + 4}" class="hist-eje" text-anchor="end">${b.toFixed(1)}</text>`).join("")}
      <text x="${pl}" y="${Hh - 6}" class="hist-eje">${esc(new Date(serie[0][0]).toLocaleDateString(locale(), { month: "short", year: "2-digit" }))}</text>
      <text x="${W - pr}" y="${Hh - 6}" class="hist-eje" text-anchor="end">${esc(t("sim.hoy"))}</text>
      ${[[1, "ab"], [2, "rb"], [3, "sb"]].map(([k, c]) => `<path d="${linea(k)}" class="hist-linea ${c}" pathLength="1"/>`).join("")}
      ${pts.slice(1).map((p) => `<circle cx="${X(p[0])}" cy="${Y(p[2])}" r="4" class="hist-punto"><title>${esc(fechaLarga(p[0]))}: AB ${brTxt(p[1])} · RB ${brTxt(p[2])} · SB ${brTxt(p[3])}</title></circle>`).join("")}
    </svg>
    <div class="hist-leyenda"><span class="ab">AB</span><span class="rb">RB</span><span class="sb">SB</span></div>
    ${cambios ? `<ul class="hist-lista">${pts.slice(1).reverse().map((p, i) => { const ant = pts[pts.length - 1 - i - 1]; return `<li style="--i:${i}"><span>${esc(fechaLarga(p[0]))}</span>${MODOS_BR.map((md, k) => `<span>${md} ${brTxt(ant[k + 1])} → <b>${brTxt(p[k + 1])}</b>${difBR(ant[k + 1], p[k + 1])}</span>`).join("")}</li>`; }).join("")}</ul>` : ""}
    </div>`;
}

/* ====================================================================== */
/* BUSCADOR POR MUNICIÓN O ARMA (filtro de vehículos)                     */
/* ====================================================================== */
const penA = (p, d) => { // penetración a una distancia (interpola entre las 6 de la tabla)
  const k = DIST.findIndex((x) => x >= d);
  if (k <= 0) return p.pens[0];
  if (k < 0) return p.pens[p.pens.length - 1];
  const [d0, d1, a, b] = [DIST[k - 1], DIST[k], p.pens[k - 1], p.pens[k]];
  return a == null || b == null ? a ?? b : Math.round(a + ((b - a) * (d - d0)) / (d1 - d0));
};

/* ====================================================================== */
/* DUELO DE PENETRACIÓN (ficha de tanques)                                */
/* ====================================================================== */
const Duelo = { rival: null, dist: leer("duelo-dist", 500), proy: 0, ang: leer("duelo-ang", 0) };
const efectivo = (mm) => (Duelo.ang ? Math.round(mm / Math.cos((Duelo.ang * Math.PI) / 180)) : mm);
function zonasBlindaje(v) {
  const z = [];
  if (v.bl) { z.push(["duelo.cascof", v.bl[0]]); if (v.bl[1] != null) z.push(["duelo.lateral", v.bl[1]]); if (v.bl[2] != null) z.push(["duelo.trasera", v.bl[2]]); }
  if (v.blt) { z.splice(1, 0, ["duelo.torretaf", v.blt[0]]); }
  return z.filter(([, mm]) => mm != null && mm > 0);
}
function veredicto(pen, mm) {
  if (pen == null) return ["nada", "—"];
  if (pen >= mm * 1.1) return ["si", t("duelo.si")];
  if (pen >= mm * 0.9) return ["justo", t("duelo.justo")];
  return ["no", t("duelo.no")];
}
async function pintarDuelo(v) {
  const cont = $(`#ficha-duelo[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  if (v.c !== "tierra") { cont.innerHTML = ""; return; }
  let A = await cargarArmamentoDe([v.id]);
  const mios = proyectilesDe(A, v.id);
  if (!mios.length && !zonasBlindaje(v).length) { cont.innerHTML = ""; return; }
  const m = 1;
  const cerca = D.vehiculos.filter((x) => x.c === "tierra" && !x.oc && x.p !== v.p && !x.id.endsWith("_sm") && x.bl && Math.abs((x.br[m] ?? 0) - (v.br[m] ?? 0)) <= 0.71);
  const vistos = new Set();
  const rivalesTipicos = cerca.sort((a, b) => Math.max(b.bl[0], b.blt?.[0] || 0) - Math.max(a.bl[0], a.blt?.[0] || 0))
    .filter((x) => !vistos.has(x.n) && vistos.add(x.n)).slice(0, 8);
  if (!Duelo.rival || !D.porId.get(Duelo.rival) || D.porId.get(Duelo.rival).c !== "tierra" || Duelo.rival === v.id) Duelo.rival = rivalesTipicos[0]?.id || null;
  if (Duelo.proy >= mios.length) Duelo.proy = 0;
  const r = D.porId.get(Duelo.rival);
  if (r) A = await cargarArmamentoDe([v.id, r.id]);
  const suyos = r ? proyectilesDe(A, r.id) : [];
  const mio = mios[Duelo.proy];
  const suyo = suyos[0];
  const bloque = (atac, proy, defen, k) => {
    if (!defen) return "";
    const zonas = zonasBlindaje(defen);
    const pen = proy ? penA(proy, Duelo.dist) : null;
    return `<div class="duelo-lado" style="--i:${k}">
      <div class="duelo-tit"><img src="${imgVehiculo(atac.id)}" alt="" loading="lazy"><b>${esc(atac.n)}</b><svg><use href="#i-flecha"/></svg><img src="${imgVehiculo(defen.id)}" alt="" loading="lazy"><b>${esc(defen.n)}</b></div>
      <p class="duelo-proy">${proy ? `${esc(proy.nom)} <span class="tipo-proy" data-t="${esc(proy.tipo)}">${esc(proy.tipo)}</span> · <b>${num(pen)} mm</b> ${t("duelo.a", { d: num(Duelo.dist) })}` : t("duelo.sinpen")}</p>
      ${zonas.length ? `<ul class="duelo-zonas">${zonas.map(([k2, mm0], i) => {
        const mm = efectivo(mm0);
        const [cls, txt] = veredicto(pen, mm);
        const pct = pen == null ? 0 : Math.min(100, Math.round((pen / Math.max(mm, 1)) * 50));
        return `<li class="${cls}" style="--i:${i}"><span>${t(k2)}</span><span class="duelo-mm" title="${Duelo.ang ? esc(t("duelo.efectivo", { mm: mm0, a: Duelo.ang })) : ""}">${mm} mm</span><span class="duelo-barra"><i style="--p:${pct}%"></i></span><b>${txt}</b></li>`;
      }).join("")}</ul>` : `<p class="duelo-proy">${t("duelo.sinblindaje")}</p>`}
    </div>`;
  };
  cont.innerHTML = `<h3 class="seccion-titulo">${t("duelo.titulo")}</h3>
    <div class="duelo">
      <div class="duelo-ctrl">
        <label class="duelo-buscar"><span>${t("duelo.rival")}</span><input type="search" list="duelo-lista" placeholder="${esc(t("duelo.buscar"))}" value="${esc(r ? `${r.n} · ${nacion(r.p)}` : "")}" data-duelo-rival></label>
        <datalist id="duelo-lista">${(window.__dlGen.set("duelo-lista", () => D.vehiculos.filter((x) => x.c === "tierra" && !x.oc && x.id !== v.id).map((x) => `<option value="${esc(`${x.n} · ${nacion(x.p)}`)}">BR ${brTxt(x.br[1])}</option>`).join("")), "")}</datalist>
        ${mios.length > 1 ? `<label><span>${t("duelo.municion")}</span><select data-duelo-proy>${mios.map((p, i) => `<option value="${i}" ${i === Duelo.proy ? "selected" : ""}>${esc(p.nom)} (${esc(p.tipo)}) · ${num(p.pens[0])} mm</option>`).join("")}</select></label>` : ""}
        <div class="segmentos mini" id="duelo-dist"></div>
        <label class="duelo-ang"><span>${t("duelo.angulo")}</span><div class="segmentos mini" id="duelo-angs"></div></label>
      </div>
      ${rivalesTipicos.length ? `<div class="chips compactos duelo-tipicos"><small>${t("duelo.tipicos")}</small>${rivalesTipicos.map((x, i) => `<button class="chip ${x.id === Duelo.rival ? "activo" : ""}" style="--i:${i}" data-duelo-id="${esc(x.id)}">${bandera(x.p)}${esc(x.n)} <span class="n">${brTxt(x.br[1])}</span></button>`).join("")}</div>` : ""}
      ${r ? `<div class="duelo-res">${bloque(v, mio, r, 0)}${bloque(r, suyo, v, 1)}</div>` : ""}
      <p class="pen-nota">${t("duelo.nota")}</p>
    </div>`;
  segmentos($("#duelo-dist", cont), DIST.map((d) => [d, d >= 1000 ? `${num(d / 1000)} km` : `${d} m`]), Duelo.dist, (d) => { Duelo.dist = Number(d); guardar("duelo-dist", Duelo.dist); pintarDuelo(v); });
  segmentos($("#duelo-angs", cont), [0, 30, 45, 60].map((a) => [a, `${a}°`]), Duelo.ang, (a) => { Duelo.ang = Number(a); guardar("duelo-ang", Duelo.ang); pintarDuelo(v); });
  requestAnimationFrame(() => { moverPastilla($("#duelo-dist", cont)); moverPastilla($("#duelo-angs", cont)); });
  const inp = $("[data-duelo-rival]", cont);
  inp.addEventListener("change", () => {
    const x = D.vehiculos.find((y) => y.c === "tierra" && `${y.n} · ${nacion(y.p)}` === inp.value) || D.vehiculos.find((y) => y.c === "tierra" && norm(y.n) === norm(inp.value.split(" · ")[0]));
    if (x) { Duelo.rival = x.id; pintarDuelo(v); }
  });
  $("[data-duelo-proy]", cont)?.addEventListener("change", (e) => { Duelo.proy = Number(e.target.value); pintarDuelo(v); });
  $$("[data-duelo-id]", cont).forEach((b) => b.addEventListener("click", () => { Duelo.rival = b.dataset.dueloId; pintarDuelo(v); }));
  revelar(cont);
}

/* ====================================================================== */
/* ECONOMÍA: SL ganados o perdidos por batalla                            */
/* ====================================================================== */
function pintarEconomia(v) {
  const cont = $(`#ficha-eco[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  if (!v.mul?.some((x) => x != null)) { cont.innerHTML = ""; return; }
  const m = Eco.modo ?? Veh.f.modo ?? 1;
  const neto = slNeto(v, m);
  const ganado = Math.round(Eco.base[m] * (v.mul[m] || 0) * (Eco.prem ? 2 : 1));
  const rep = Math.round((v.rep[m] || 0) * (Eco.muerte / 100));
  const precio = v.o === "arbol" ? v.pl : null;
  const parecidos = D.vehiculos.filter((x) => x.c === v.c && !x.oc && !x.id.endsWith("_sm") && x.br[m] != null && v.br[m] != null && Math.abs(x.br[m] - v.br[m]) <= 0.31 && slNeto(x, m) != null)
    .sort((a, b) => slNeto(b, m) - slNeto(a, m));
  const puesto = parecidos.findIndex((x) => x.id === v.id) + 1;
  cont.innerHTML = `<h3 class="seccion-titulo">${t("eco.titulo")}</h3>
    <div class="eco">
      <div class="eco-ctrl">
        <div class="segmentos mini" id="eco-modo"></div>
        <label>${t("eco.base")} <input type="number" min="0" step="500" value="${Eco.base[m]}" data-eco="base"></label>
        <label>${t("eco.muerte")} <span class="eco-pct"><input type="number" min="0" max="100" step="5" value="${Eco.muerte}" data-eco="muerte"> %</span></label>
        <label class="interruptor"><input type="checkbox" data-eco="prem" ${Eco.prem ? "checked" : ""}><span></span><i>${t("eco.prem")}</i></label>
      </div>
      <div class="eco-res">
        <div class="eco-n ${neto >= 0 ? "gana" : "pierde"}"><small>${t("eco.neto")}</small><b>${neto >= 0 ? "+" : ""}${num(neto)}</b><span>SL</span></div>
        <div><small>${t("eco.ganas")}</small><b>+${num(ganado)}</b><span>×${v.mul[m] ?? "—"}</span></div>
        <div><small>${t("eco.reparas")}</small><b>−${num(rep)}</b><span>${num(v.rep[m])} SL ${t("eco.completa")}</span></div>
        <div><small>${t("eco.diez")}</small><b>${neto >= 0 ? "+" : ""}${num(neto * 10)}</b><span>SL</span></div>
        ${precio ? `<div><small>${t("eco.paga")}</small><b>${neto > 0 ? num(Math.ceil(precio / neto)) : "∞"}</b><span>${t("eco.batallas")}</span></div>` : ""}
      </div>
      ${parecidos.length > 1 ? `<p class="eco-puesto">${t("eco.puesto", { p: puesto, n: parecidos.length, b: brTxt(v.br[m]), m: MODOS_BR[m] })}</p>
      <div class="mini-lista eco-top">${parecidos.slice(0, 6).map((x, i) => `<button class="mini ${x.id === v.id ? "yo" : ""}" style="--i:${i}" data-veh="${esc(x.id)}"><img src="${imgVehiculo(x.id)}" alt="" loading="lazy"><span>${esc(x.n)} <small class="${slNeto(x, m) >= 0 ? "gana" : "pierde"}">${slNeto(x, m) >= 0 ? "+" : ""}${num(slNeto(x, m))} SL</small></span></button>`).join("")}</div>` : ""}
      <p class="pen-nota">${t("eco.nota")}</p>
    </div>`;
  segmentos($("#eco-modo", cont), MODOS_BR.map((x, i) => [i, x]), m, (x) => { Eco.modo = Number(x); pintarEconomia(v); });
  requestAnimationFrame(() => moverPastilla($("#eco-modo", cont)));
  $$("[data-eco]", cont).forEach((inp) => inp.addEventListener("change", () => {
    const k = inp.dataset.eco;
    if (k === "base") { Eco.base[m] = Math.max(0, Number(inp.value) || 0); guardar("eco-base", Eco.base); }
    if (k === "muerte") { Eco.muerte = Math.min(100, Math.max(0, Number(inp.value) || 0)); guardar("eco-muerte", Eco.muerte); }
    if (k === "prem") { Eco.prem = inp.checked; guardar("eco-prem", Eco.prem); }
    pintarEconomia(v);
  }));
}

/* ====================================================================== */
/* PUESTO POR BR: puntuación objetiva (tanques y aviones)                 */
/* ====================================================================== */
/* Movilidad de los vehículos de tierra en la tabla de datos de la ficha (del resumen del datamine) */
async function pintarMovilidad(v) {
  if (v.c !== "tierra") return;
  const R = await cargarResumen();
  const tabla = $(`#ficha-rank[data-id="${CSS.escape(v.id)}"]`)?.closest(".ficha")?.querySelector(".datos-tabla");
  if (!tabla || $(".dato.mov", tabla)) return;
  const d = Rank.datosDe.call({ R }, v);
  const filas = [];
  if (d.vmax) filas.push([t("d.velmax"), `${num(Math.round(d.vmax))} km/h${d.vrev ? ` <small>${t("mov.atras", { n: num(Math.round(d.vrev)) })}</small>` : ""}`]);
  if (d.hp) filas.push([t("mov.motor"), `${num(Math.round(d.hp))} ${G.L === "es" ? "CV" : "hp"}${d.t ? ` <small>· ${num(Math.round(d.t * 10) / 10)} t</small>` : ""}`]);
  if (d.pw) filas.push([t("mov.pw"), `${num(Math.round(d.pw * 10) / 10)} ${G.L === "es" ? "CV" : "hp"}/t`]);
  if (d.torreta) filas.push([t("mov.torreta"), `${num(Math.round(d.torreta * 10) / 10)} °/s${d.vert ? ` <small>· ${t("mov.vert", { n: num(Math.round(d.vert * 10) / 10) })}</small>` : ""}`]);
  if (d.depn != null || d.elev != null) filas.push([t("mov.angulos"), `${d.depn != null ? `−${num(d.depn)}°` : "—"} / +${d.elev != null ? num(d.elev) : "—"}°${d.arco != null && d.arco < 359 ? ` <small>· ${t("mov.arco", { n: num(d.arco) })}</small>` : ""}`]);
  if (!filas.length) return;
  const n0 = tabla.children.length;
  tabla.insertAdjacentHTML("beforeend", filas.map(([a, x], i) => `<div class="dato mov" style="--i:${n0 + i}"><small>${a}</small><b>${x}</b></div>`).join(""));
}
async function pintarPuesto(v) {
  const cont = $(`#ficha-rank[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  if (!METRICAS[v.c] || v.br[1] == null) { cont.innerHTML = ""; return; }
  await Rank.preparar();
  const m = 1;
  const grupo = Rank.grupo(v, m);
  const pts = Rank.puntuar(grupo, v);
  const orden = grupo.filter((x) => pts.get(x.id)?.total != null).sort((a, b) => pts.get(b.id).total - pts.get(a.id).total);
  const yo = pts.get(v.id);
  if (!yo || yo.total == null || orden.length < 3) { cont.innerHTML = ""; return; }
  const puesto = orden.findIndex((x) => x.id === v.id) + 1;
  const lo = Math.min(...grupo.map((x) => x.br[m])), hi = Math.max(...grupo.map((x) => x.br[m]));
  const barra = ([k, et, , fmt]) => {
    let val = yo.d[k] != null ? fmt(yo.d[k]) : "—";
    if (k === "vmax" && v.c === "tierra" && yo.d.vrev) val += ` <small>/ −${num(Math.round(yo.d.vrev))}</small>`;
    if (k === "recarga" && yo.d.recarga) val += ` <small>/ ${num(Math.round(yo.d.recarga * 13) / 10)}</small>`;
    if (k === "depn" && yo.d.elev != null) val += ` <small>/ +${num(yo.d.elev)}°</small>`;
    return `<div class="rank-barra"><span>${t(et)}</span><span class="rank-pista"><i style="--p:${Math.round((yo.p[k] ?? 0) * 100)}%"></i></span><b>${val}</b></div>`;
  };
  const extras = [];
  if (v.c === "tierra" && yo.d.hp) extras.push(t("rank.motor", { hp: num(yo.d.hp), t: num(yo.d.t) }));
  if (yo.d.recarga) extras.push(t("rank.recarga.nota"));
  if (yo.d.cad) extras.push(t("rank.cad", { n: num(Math.round(yo.d.cad)) }) + (yo.d.rt ? " " + t("rank.rt", { s: num(yo.d.rt) }) : ""));
  if (yo.d.arco != null && yo.d.arco < 359) extras.push(t("rank.arco", { a: num(yo.d.arco) }));
  const extra = extras.length ? `<p class="rank-extra">${extras.map(esc).join(" · ")}</p>` : "";
  cont.innerHTML = `<h3 class="seccion-titulo">${t("rank.titulo")}</h3>
    <div class="rank">
      <div class="rank-cab"><div class="rank-puesto"><b data-contar="${puesto}">${puesto}</b><small>/ ${orden.length}</small></div>
        <p>${t("rank.texto", { a: brTxt(lo), b: brTxt(hi), n: orden.length, s: yo.total, g: t(`rank.g.${grupo.tipo}`) })}</p></div>
      ${METRICAS[v.c].map(barra).join("")}${extra}
      <div class="mini-lista">${orden.slice(0, 5).map((x, i) => `<button class="mini ${x.id === v.id ? "yo" : ""}" style="--i:${i}" data-veh="${esc(x.id)}"><img src="${imgVehiculo(x.id)}" alt="" loading="lazy"><span>${i + 1}. ${esc(x.n)} <small>${pts.get(x.id).total} ${t("rank.pts")}</small></span></button>`).join("")}</div>
      <p class="pen-nota">${t(v.c === "tierra" ? "rank.nota" : "rank.nota.aire")}</p>
    </div>`;
  $$("[data-contar]", cont).forEach((b) => contar(b, Number(b.dataset.contar), 700));
}

/* ====================================================================== */
/* CONTRA QUIÉN JUEGAS: BR del emparejamiento (±1.0) y rivales            */
/* ====================================================================== */
const Mm = { modo: null };
async function pintarRivales(v) {
  const cont = $(`#ficha-mm[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  const m = Mm.modo ?? Veh.f.modo ?? 1;
  const b = v.br[m];
  if (b == null) { cont.innerHTML = ""; return; }
  await Rank.preparar();
  const lo = Math.max(1, Math.round((b - 1) * 10) / 10), hi = Math.round((b + 1) * 10) / 10;
  const todos = D.vehiculos.filter((x) => x.c === v.c && !x.oc && !x.id.endsWith("_sm") && x.br[m] != null && x.br[m] >= lo - 0.01 && x.br[m] <= hi + 0.01);
  const rivales = todos.filter((x) => x.p !== v.p);
  // Cuántos vehículos hay en cada BR del rango
  const porBr = new Map();
  todos.forEach((x) => porBr.set(x.br[m], (porBr.get(x.br[m]) || 0) + 1));
  const brs = [...porBr.keys()].sort((a, c) => a - c);
  const maxN = Math.max(...porBr.values(), 1);
  const porNac = PAISES.map((p) => [p, rivales.filter((x) => x.p === p).length]).filter(([, n]) => n).sort((a, c) => c[1] - a[1]);
  const maxNac = Math.max(...porNac.map(([, n]) => n), 1);
  const yo = Rank.datos.get(v.id) || {};
  const vistos = new Set();
  const unico = (x) => !vistos.has(x.n) && vistos.add(x.n);
  let grupos = [];
  if (v.c === "tierra" && yo.pen && yo.arm) {
    const amenazas = rivales.filter((x) => { const d = Rank.datos.get(x.id) || {}; return d.pen >= yo.arm * 1.1 && d.arm >= yo.pen * 0.9; })
      .sort((a, c) => c.br[m] - a.br[m]).filter(unico).slice(0, 10);
    vistos.clear();
    const presas = rivales.filter((x) => { const d = Rank.datos.get(x.id) || {}; return d.arm && yo.pen >= d.arm * 1.1 && (d.pen ?? 0) < yo.arm * 0.9; })
      .sort((a, c) => c.br[m] - a.br[m]).filter(unico).slice(0, 10);
    grupos = [["mm.amenazas", amenazas, (x) => `${num(Rank.datos.get(x.id)?.pen)} mm`], ["mm.presas", presas, (x) => `${num(Rank.datos.get(x.id)?.arm)} mm`]];
  } else if ((v.c === "aviacion" || v.c === "helicopteros") && yo.vmax) {
    const rapidos = rivales.filter((x) => (Rank.datos.get(x.id)?.vmax || 0) > yo.vmax * 1.03).sort((a, c) => Rank.datos.get(c.id).vmax - Rank.datos.get(a.id).vmax).filter(unico).slice(0, 10);
    vistos.clear();
    const giran = yo.giro ? rivales.filter((x) => (Rank.datos.get(x.id)?.giro || 99) < yo.giro * 0.92).sort((a, c) => Rank.datos.get(a.id).giro - Rank.datos.get(c.id).giro).filter(unico).slice(0, 10) : [];
    grupos = [["mm.rapidos", rapidos, (x) => fmtKmh(Rank.datos.get(x.id).vmax)], ["mm.giran", giran, (x) => `${num(Rank.datos.get(x.id).giro)} s`]];
  }
  const lista = ([k, vs, fmt]) => (vs.length ? `<p class="mm-sub">${t(k, { n: vs.length })}</p><div class="mini-lista">${vs.map((x, i) => `<button class="mini" style="--i:${i}" data-veh="${esc(x.id)}"><img src="${imgVehiculo(x.id)}" alt="" loading="lazy"><span>${esc(x.n)} <small>${brTxt(x.br[m])} · ${fmt(x)}</small></span></button>`).join("")}</div>` : "");
  cont.innerHTML = `<h3 class="seccion-titulo">${t("mm.titulo")}</h3>
    <div class="mm">
      <div class="mm-cab"><div class="segmentos mini" id="mm-modo"></div><p>${t("mm.texto", { a: brTxt(lo), b: brTxt(hi), n: num(rivales.length), k: porNac.length })}</p></div>
      <div class="mm-brs">${brs.map((x, i) => `<div class="mm-br ${Math.abs(x - b) < 0.05 ? "yo" : ""}" style="--i:${i}" title="${num(porBr.get(x))}"><span style="--h:${Math.max(6, Math.round((porBr.get(x) / maxN) * 100))}%"></span><small>${brTxt(x)}</small></div>`).join("")}</div>
      <div class="mm-nac">${porNac.map(([p, n], i) => `<div class="mm-nac-f" style="--i:${i}">${bandera(p)}<span>${esc(nacion(p))}</span><span class="rank-pista"><i style="--p:${Math.round((n / maxNac) * 100)}%"></i></span><b>${n}</b></div>`).join("")}</div>
      ${grupos.map(lista).join("")}
      <p class="pen-nota">${t(v.c === "tierra" ? "mm.nota" : "mm.nota.aire")}</p>
    </div>`;
  segmentos($("#mm-modo", cont), MODOS_BR.map((x, i) => [i, x]), m, (x) => { Mm.modo = Number(x); pintarRivales(v); });
  requestAnimationFrame(() => moverPastilla($("#mm-modo", cont)));
}

/* ====================================================================== */
/* HISTORIAL DE OFERTAS                                                   */
/* ====================================================================== */
/* «Mercado y tienda»: solo para vehículos que se pueden comprar (prémium, de evento o vendidos en el mercado) */
function pintarPrecioFicha(v) {
  if (v.o === "arbol" && !v.mk) return;
  cargarTienda().then((T) => {
    const el = $(`#ficha-precio[data-id="${CSS.escape(v.id)}"]`);
    if (el) return T.ficha(v, el).then((hay) => { if (hay) { prepararPleg(el, "f-ficha-precio", false); revelar(el); } });
  }).catch(() => {});
}
/* En las noticias: las de la web oficial (desde 2015) cuyo título nombra el vehículo (historico.py) */
async function pintarNoticiasVeh(v) {
  const sel = () => $(`#ficha-noticias[data-id="${CSS.escape(v.id)}"]`);
  if (!sel()) return;
  const M = await cargarMenciones();
  const cont = sel();
  const ids = (M?.v?.[v.id] || []).filter((i) => M.n[i]);
  if (!cont || !ids.length) { if (cont) cont.innerHTML = ""; return; }
  const fila = (i, k) => { const [f, e, ti, tes] = M.n[i]; return `<li style="--i:${k % 10}"><button class="fnot" data-noticia="${esc(i)}" data-nfecha="${esc(f)}"><span class="etiqueta" data-e="${esc(e)}">${esc(etiqueta(e))}</span><b>${esc(G.L === "es" && tes ? tes : ti)}</b><small>${esc(fechaDia(f))} ${f.slice(0, 4)}</small></button></li>`; };
  const P = 6;
  cont.innerHTML = `<h3 class="seccion-titulo">${t("fnot.titulo", { n: ids.length })}</h3>
    <ul class="fnot-lista">${ids.slice(0, P).map(fila).join("")}</ul>
    ${ids.length > P ? `<details class="fnot-mas"><summary>${t("fnot.mas", { n: ids.length - P })}</summary><ul class="fnot-lista">${ids.slice(P).map(fila).join("")}</ul></details>` : ""}
    <p class="pen-nota">${t("fnot.nota")}</p>`;
  prepararPleg(cont, "f-ficha-noticias", false);
}
async function pintarOfertas(v) {
  const cont = $(`#ficha-ofertas[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  const O = await cargarOfertas();
  const ids = (O.v?.[v.id] || []).filter((nid) => O.o[nid]);
  if (!ids.length) { cont.innerHTML = v.o === "premium" || v.o === "evento" ? `<h3 class="seccion-titulo">${t("of.titulo")}</h3><p class="nov-nota">${t("of.nunca")}</p>` : ""; return; }
  const ofs = ids.map((nid) => [nid, O.o[nid]]).sort((a, b) => b[1].f.localeCompare(a[1].f));
  const hoy = new Date().toISOString().slice(0, 10);
  const ahora = ofs.find(([, o]) => o.f >= hoy && (!o.i || o.i <= hoy));
  const maxD = Math.max(...ofs.map(([, o]) => o.d || 0));
  const ult = ofs.find(([, o]) => o.f < hoy);
  cont.innerHTML = `<h3 class="seccion-titulo">${t("of.titulo")}</h3>
    <div class="ofertas-res">
      <div><small>${t("of.veces")}</small><b>${ofs.length}</b></div>
      <div><small>${t("of.maxdesc")}</small><b>${maxD ? `−${maxD} %` : "—"}</b></div>
      <div><small>${ahora ? t("of.ahora") : t("of.ultima")}</small><b>${ahora ? `<span data-hasta="${new Date(ahora[1].f + "T11:00:00Z").getTime()}">${cuentaAtras(new Date(ahora[1].f + "T11:00:00Z").getTime())}</span>` : ult ? esc(diaRelativo(ult[1].f)) : "—"}</b></div>
    </div>
    <ul class="ofertas">${ofs.map(([nid, o], i) => filaOferta(o, nid, i, false)).join("")}</ul>
    <p class="pen-nota">${t("of.nota")}</p>`;
}

/* ====================================================================== */
/* CALENDARIO DE EVENTOS y archivo .ics                                   */
/* ====================================================================== */
async function pintarGuia(v) {
  const cont = $(`#ficha-guia[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  if (!METRICAS[v.c] || v.br[1] == null) { cont.innerHTML = ""; return; }
  await Rank.preparar();
  const yo = Rank.puntuar(Rank.grupo(v, 1), v).get(v.id);
  if (!yo) { cont.innerHTML = ""; return; }
  const d = yo.d, p = yo.p;
  const bien = [], mal = [];
  const mira = (k, alto, bajo) => { if (p[k] == null) return; if (p[k] >= 0.75) bien.push(t(alto)); else if (p[k] <= 0.25) mal.push(t(bajo)); };
  if (v.c === "tierra") {
    mira("pen", "guia.pen+", "guia.pen-"); mira("arm", "guia.arm+", "guia.arm-"); mira("pw", "guia.pw+", "guia.pw-");
    mira("vmax", "guia.vmax+", "guia.vmax-"); mira("recarga", "guia.rec+", "guia.rec-"); mira("torreta", "guia.tor+", "guia.tor-");
    if (d.vrev != null && d.vrev < 6) mal.push(t("guia.atras-")); else if (d.vrev >= 15) bien.push(t("guia.atras+"));
    if (d.depn != null && d.depn <= 5) mal.push(t("guia.dep-")); else if (d.depn >= 10) bien.push(t("guia.dep+"));
    if (d.arco != null && d.arco < 300) mal.push(t("guia.arco", { a: num(d.arco) }));
  } else {
    mira("vmax", "guia.avmax+", "guia.avmax-"); mira("giro", "guia.giro+", "guia.giro-"); mira("trepa", "guia.trepa+", "guia.trepa-"); mira("alabeo", "guia.alabeo+", "guia.alabeo-");
    if (d.cad >= 3000) bien.push(t("guia.cad+", { n: num(Math.round(d.cad)) }));
  }
  if (!bien.length && !mal.length) bien.push(t("guia.equilibrado"));
  const frase = [bien.length ? t("guia.fuerte", { x: bien.slice(0, 3).join(", ") }) : "", mal.length ? t("guia.debil", { x: mal.slice(0, 3).join(", ") }) : ""].filter(Boolean).join(" ");
  cont.innerHTML = `<div class="guia"><div class="guia-cab"><svg><use href="#i-chispa"/></svg><b>${t("guia.titulo")}</b><span class="pildora">${yo.total ?? "—"}/100</span></div>
    <p>${esc(frase)}</p>
    <div class="chips compactos">${bien.map((x, i) => `<span class="chip guia-bien" style="--i:${i}">▲ ${esc(x)}</span>`).join("")}${mal.map((x, i) => `<span class="chip guia-mal" style="--i:${i + bien.length}">▼ ${esc(x)}</span>`).join("")}</div></div>`;
}

/* ====================================================================== */
/* TRAYECTORIA: caída del proyectil con la resistencia del aire           */
/* ====================================================================== */
const Tray = { proy: 0 };
function simularTiro(v0, masa, cal, cx) {
  // Disparo horizontal al nivel del mar; paso de 2 ms. Devuelve puntos cada 100 m: [distancia, tiempo, caída, velocidad]
  const rho = 1.225, g = 9.81, A = Math.PI * Math.pow((cal || 75) / 2000, 2), k = (0.5 * rho * (cx || 0.3) * A) / (masa || 5);
  let x = 0, y = 0, vx = v0, vy = 0, tt = 0;
  const pts = [[0, 0, 0, v0]];
  let sig = 100;
  while (x < 3000 && tt < 20) {
    const vel = Math.hypot(vx, vy);
    vx -= k * vel * vx * 0.002; vy -= (g + k * vel * vy) * 0.002;
    x += vx * 0.002; y += vy * 0.002; tt += 0.002;
    if (x >= sig) { pts.push([sig, tt, -y, Math.hypot(vx, vy)]); sig += 100; }
  }
  return pts;
}
async function pintarTrayectoria(v) {
  const cont = $(`#ficha-tray[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  if (v.c !== "tierra" && v.c !== "flota" && v.c !== "costera") { cont.innerHTML = ""; return; }
  const A = await cargarArmamentoDe([v.id]);
  const ps = proyectilesDe(A, v.id).filter((p) => p.vel);
  if (!ps.length) { cont.innerHTML = ""; return; }
  if (Tray.proy >= ps.length) Tray.proy = 0;
  const p = ps[Tray.proy];
  const pts = simularTiro(p.vel, p.masa, p.cal, p.cx).filter((x) => x[0] <= 2000);
  const W = 640, H = 200, pl = 46, pr = 12, pt = 12, pb = 26;
  const maxC = Math.max(...pts.map((x) => x[2]), 1);
  const X = (d) => pl + (d / 2000) * (W - pl - pr), Y = (c) => pt + (c / maxC) * (H - pt - pb);
  const linea = pts.map((x, i) => `${i ? "L" : "M"}${X(x[0]).toFixed(1)},${Y(x[2]).toFixed(1)}`).join("");
  const filas = pts.filter((x) => [100, 200, 400, 500, 800, 1000, 1500, 2000].includes(x[0]));
  cont.innerHTML = `<h3 class="seccion-titulo">${t("tray.titulo")}</h3>
    <div class="tray">
      ${ps.length > 1 ? `<label class="tray-sel"><span>${t("duelo.municion")}</span><select data-tray>${ps.map((x, i) => `<option value="${i}" ${i === Tray.proy ? "selected" : ""}>${esc(x.nom)} (${esc(x.tipo)}) · ${num(x.vel)} m/s</option>`).join("")}</select></label>` : `<p class="duelo-proy">${esc(p.nom)} · ${num(p.vel)} m/s</p>`}
      <svg viewBox="0 0 ${W} ${H}" class="hist-svg" role="img">
        <line x1="${pl}" x2="${W - pr}" y1="${pt}" y2="${pt}" class="hist-rejilla"/>
        ${[0.5, 1].map((f) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(maxC * f)}" y2="${Y(maxC * f)}" class="hist-rejilla"/><text x="${pl - 6}" y="${Y(maxC * f) + 4}" class="hist-eje" text-anchor="end">−${num(Math.round(maxC * f * 10) / 10)} m</text>`).join("")}
        ${[0, 500, 1000, 1500, 2000].map((d) => `<text x="${X(d)}" y="${H - 6}" class="hist-eje" text-anchor="middle">${d >= 1000 ? num(d / 1000) + " km" : d + " m"}</text>`).join("")}
        <path d="${linea}" class="cmun-linea" style="stroke:var(--acento)" pathLength="1"/>
      </svg>
      <div class="tray-tabla"><span>${t("tray.dist")}</span><span>${t("tray.tiempo")}</span><span>${t("tray.caida")}</span><span>${t("tray.mils")}</span><span>${t("tray.vel")}</span>
        ${filas.map(([d, tt, c, vv]) => `<b>${d >= 1000 ? num(d / 1000) + " km" : d + " m"}</b><span>${num(Math.round(tt * 100) / 100)} s</span><span>${num(Math.round(c * 100) / 100)} m</span><span>${num(Math.round((c / d) * 10000) / 10)}</span><span>${num(Math.round(vv))} m/s</span>`).join("")}
      </div>
      <p class="pen-nota">${t(p.cx ? "tray.nota" : "tray.nota.cx")}</p>
    </div>`;
  $("[data-tray]", cont)?.addEventListener("change", (e) => { Tray.proy = Number(e.target.value); pintarTrayectoria(v); });
}

/* ====================================================================== */
/* HERRAMIENTAS: planificador, farmear RP, escuadrón, GE, partida rápida  */
/* y mapas                                                                */
/* ====================================================================== */
async function pintarMunicionRec(v) {
  const cont = $(`#ficha-municion[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  if (v.c !== "tierra") { cont.innerHTML = ""; return; }
  const A = await cargarArmamentoDe([v.id]);
  const ps = proyectilesDe(A, v.id);
  if (ps.length < 1) { cont.innerHTML = ""; return; }
  await Rank.preparar();
  // Blindaje frontal típico de los rivales: mediana de los tanques de otras naciones de su BR (±1.0)
  const rivales = D.vehiculos.filter((x) => x.c === "tierra" && !x.oc && x.p !== v.p && x.br[1] != null && v.br[1] != null && Math.abs(x.br[1] - v.br[1]) <= 1.01)
    .map((x) => Rank.datos.get(x.id)?.arm).filter((x) => x).sort((a, b) => a - b);
  const pesado = rivales.length ? rivales[Math.floor(rivales.length * 0.75)] : 100;
  const medio = rivales.length ? rivales[Math.floor(rivales.length * 0.5)] : 60;
  const filas = [[100, t("mr.cerca")], [500, t("mr.media")], [1000, t("mr.lejos")], [2000, t("mr.muylejos")]].map(([d, et]) => {
    const pens = ps.map((p) => [p, penA(p, d)]).filter(([, x]) => x != null);
    const mejor = pens.sort((a, b) => b[1] - a[1])[0];
    // Contra blindaje medio: la que perfore con más explosivo; si ninguna, la de más penetración
    const perforan = pens.filter(([, x]) => x >= medio * 1.1);
    // Prioridad: perforante con carga explosiva (APHE/APCBC…) > subcalibre (APFSDS/APDS/APCR) > HESH > HEAT y HE
    const prio = (p) => { const tt = (p.tipo || "").toUpperCase(); return /HEAT|^HE$|HE-|HEF/.test(tt) && !/APHE/.test(tt) ? 1 : /HESH/.test(tt) ? 1.5 : /FSDS|APDS|APCR|HVAP/.test(tt) ? 2 : p.exp > 0 ? 3 : 2; };
    const conExp = perforan.slice().sort((a, b) => prio(b[0]) - prio(a[0]) || (b[0].exp || 0) - (a[0].exp || 0) || b[1] - a[1])[0];
    return { d, et, mejor, comoda: conExp || mejor, pesadoOk: mejor && mejor[1] >= pesado * 1.1 };
  });
  const etq = (p) => `${esc(p.nom)} <span class="tipo-proy" data-t="${esc(p.tipo)}">${esc(p.tipo)}</span>`;
  cont.innerHTML = `<h3 class="seccion-titulo">${t("mr.titulo")}</h3>
    <div class="mr">
      <p class="mr-sub">${t("mr.sub", { m: num(medio), p: num(pesado) })}</p>
      <div class="mr-tabla"><span>${t("tray.dist")}</span><span>${t("mr.contrapesado")}</span><span>${t("mr.contramedio")}</span>
        ${filas.map((f, i) => `<b style="--i:${i}">${f.et}<small>${f.d >= 1000 ? num(f.d / 1000) + " km" : f.d + " m"}</small></b>
          <span class="${f.pesadoOk ? "ok" : "mal"}">${f.mejor ? `${etq(f.mejor[0])} <em>${num(f.mejor[1])} mm</em>` : "—"}${f.pesadoOk ? "" : `<small>${t("mr.nopesado")}</small>`}</span>
          <span>${f.comoda ? `${etq(f.comoda[0])} <em>${num(f.comoda[1])} mm</em>` : "—"}</span>`).join("")}</div>
      <p class="pen-nota">${t("mr.nota")}</p>
    </div>`;
}

/* ====================================================================== */
/* NOTAS PERSONALES de cada vehículo                                      */
/* ====================================================================== */
function pintarNotas(v) {
  const cont = $(`#ficha-notas[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  cont.innerHTML = `<h3 class="seccion-titulo">${t("notas.titulo")}</h3>
    <div class="notas"><textarea rows="3" maxlength="2000" placeholder="${esc(t("notas.ph"))}" data-nota="${esc(v.id)}">${esc(Notas.datos[v.id] || "")}</textarea><small class="notas-estado"></small></div>`;
  const ta = $("textarea", cont);
  let tm;
  ta.addEventListener("input", () => {
    clearTimeout(tm);
    tm = setTimeout(() => {
      const x = ta.value.trim();
      if (x) Notas.datos[v.id] = x; else delete Notas.datos[v.id];
      guardar("notas", Notas.datos);
      $(".notas-estado", cont).textContent = t("notas.guardada");
      $$(`.vehiculo[data-id="${CSS.escape(v.id)}"]`).forEach((c) => c.classList.toggle("con-nota", !!x));
    }, 400);
  });
}

/* ====================================================================== */
/* SIMULADOR: tus favoritos en las próximas rotaciones                    */
/* ====================================================================== */
const trozosExtra = new Map();
function cargarExtra(id) {
  const k = trozoDe(id);
  if (!trozosExtra.has(k)) trozosExtra.set(k, cargarJSON(`datos/extra/${k}.json`, false).catch(() => { trozosExtra.delete(k); return { v: {}, n: {}, s: {} }; }));
  return trozosExtra.get(k);
}
const CLASES_MOD = ["p", "a", "f", "v", "o"];
/* Orden sugerido: primero reparar/extinguir, luego munición y puntería, luego movilidad (tierra);
   en aviones, motor y fuselaje primero; en barcos, supervivencia y después armas. */
function prioridadMod(m, v) {
  const [nom, , , , cl] = m;
  if (/tool_kit|extinguisher|repair_kit/.test(nom)) return 0;
  if (v.c === "tierra") return cl === "a" ? 1 : /horizontal|vertical|new_gun|rangefinder|laser|thermal|night_vision/.test(nom) ? 2 : cl === "v" ? 3 : cl === "f" ? 4 : 5;
  if (v.c === "aviacion" || v.c === "helicopteros") return cl === "v" ? 1 : cl === "a" ? 2 : cl === "f" ? 3 : 4;
  return cl === "p" ? 1 : cl === "a" || cl === "f" ? 2 : 3;
}
const ModsHechas = { d: leer("mods-hechas", {}) };
async function pintarExtrasFicha(v) {
  const E = await cargarExtra(v.id);
  const x = E.v[v.id] || {};
  pintarMods(v, x, E);
  pintarTripu(v, x);
  pintarCamos(v, x, E);
  pintarVersiones(v);
}
function pintarMods(v, x, E) {
  const cont = $(`#ficha-mods[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  const ms = x.m || [];
  if (!ms.length) { cont.innerHTML = ""; return; }
  const hechas = new Set(ModsHechas.d[v.id] || []);
  const falta = ms.filter((m) => !hechas.has(m[0]));
  const rp = falta.reduce((s, m) => s + m[2], 0), sl = falta.reduce((s, m) => s + m[3], 0), ge = falta.reduce((s, m) => s + (m[5] || 0), 0);
  const orden = falta.slice().sort((a, b) => a[1] - b[1] || prioridadMod(a, v) - prioridadMod(b, v) || a[2] - b[2]);
  const top = orden.filter((m) => prioridadMod(m, v) <= 2).slice(0, 6);
  const nombre = (m) => esc(nomL(E.n[m[0]], m[0]));
  const tiers = [...new Set(ms.map((m) => m[1]))].sort((a, b) => a - b);
  cont.innerHTML = `<h3 class="seccion-titulo">${t("mod.titulo")}</h3>
    <div class="mods">
      <div class="inv-totales"><div><small>${t("mod.faltan")}</small><b>${num(rp)}</b><span>RP · ${t("mod.de", { a: falta.length, b: ms.length })}</span></div><div><small>${t("mod.sl")}</small><b>${num(sl)}</b><span>SL</span></div><div><small>${t("mod.ge")}</small><b>${num(ge)}</b><span>GE</span></div></div>
      ${top.length ? `<p class="mods-sub">${t("mod.primero")}</p><ol class="mods-top">${top.map((m, i) => `<li style="--i:${i}"><span class="mod-cl" data-cl="${m[4]}">${t(`mod.${m[4]}`)}</span><b>${nombre(m)}</b><small>${ROMANOS[m[1]] || m[1]} · ${num(m[2])} RP</small></li>`).join("")}</ol>` : ""}
      <div class="mods-tiers">${tiers.map((tr, k) => `<div class="mods-tier" style="--i:${k}"><h4>${t("mod.nivel", { n: ROMANOS[tr] || tr })}</h4>
        ${ms.filter((m) => m[1] === tr).sort((a, b) => CLASES_MOD.indexOf(a[4]) - CLASES_MOD.indexOf(b[4])).map((m) => `<label class="mod ${hechas.has(m[0]) ? "hecha" : ""}"><input type="checkbox" data-mod="${esc(m[0])}" ${hechas.has(m[0]) ? "checked" : ""}><span class="inv-check"></span><span class="mod-cl" data-cl="${m[4]}" title="${esc(t(`mod.${m[4]}`))}"></span><span class="mod-n">${nombre(m)}</span><span class="mod-c">${num(m[2])} RP<small>${num(m[3])} SL</small></span></label>`).join("")}</div>`).join("")}</div>
      <p class="pen-nota">${t("mod.nota")}</p>
    </div>`;
  cont.querySelectorAll("[data-mod]").forEach((c) => c.addEventListener("change", () => {
    const s = new Set(ModsHechas.d[v.id] || []);
    if (c.checked) s.add(c.dataset.mod); else s.delete(c.dataset.mod);
    if (s.size) ModsHechas.d[v.id] = [...s]; else delete ModsHechas.d[v.id];
    guardar("mods-hechas", ModsHechas.d); pintarMods(v, x, E);
  }));
}
/* Tripulación: el cargador reduce la recarga hasta un 23 % (wiki oficial, «Crew Skills»).
   Eficiencia: nivel de la habilidad 40 %, experto 20 %, as 20 %, liderazgo del comandante 20 % (aprox.). */
const Tripu = Object.assign({ l: 0, ex: false, as: false, lid: 0 }, leer("tripu", {}));
function eficienciaTripu() {
  return Math.min(1, 0.4 * Tripu.l / 50 + (Tripu.ex || Tripu.as ? 0.2 : 0) + (Tripu.as ? 0.2 : 0) + 0.2 * Tripu.lid / 50);
}
function pintarTripu(v, x) {
  const cont = $(`#ficha-tripu[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  if (v.c !== "tierra" || !x.r) { cont.innerHTML = ""; return; }
  const base = x.r, f = eficienciaTripu();
  const rec = base * (1 - 0.23 * f), min = base * 0.77;
  const fila = (k, et, max, val) => `<label class="tripu-r"><span>${et}</span><input type="range" min="0" max="${max}" value="${val}" data-tripu="${k}"><b>${val}</b></label>`;
  cont.innerHTML = `<h3 class="seccion-titulo">${t("tri.titulo")}</h3>
    <div class="tripu">
      <div class="tripu-ctrl">
        ${fila("l", t("tri.nivel"), 50, Tripu.l)}
        ${fila("lid", t("tri.lid"), 50, Tripu.lid)}
        <div class="chips compactos"><button class="chip ${!Tripu.ex && !Tripu.as ? "activo" : ""}" data-tripuq="0">${t("tri.normal")}</button><button class="chip ${Tripu.ex && !Tripu.as ? "activo" : ""}" data-tripuq="1">${t("tri.experto")}</button><button class="chip ${Tripu.as ? "activo" : ""}" data-tripuq="2">${t("tri.as")}</button></div>
      </div>
      <div class="tripu-res">
        <div class="tripu-grande"><small>${t("tri.recarga")}</small><b>${rec.toFixed(2)} s</b><span>${t("tri.rango", { a: base.toFixed(1), b: min.toFixed(1) })}</span>
          <div class="tripu-barra"><i style="width:${(f * 100).toFixed(0)}%"></i></div><span>${t("tri.efic", { n: Math.round(f * 100) })}</span></div>
        <div class="datos-tabla tripu-otros">
          <div class="dato"><small>${t("tri.dpm")}</small><b>${(60 / rec).toFixed(1)}</b></div>
          <div class="dato"><small>${t("tri.reparar")}</small><b>+${Math.round(50 * f)} %</b></div>
          <div class="dato"><small>${t("tri.marcha")}</small><b>${(1 - 0.36 * f).toFixed(2)} s</b></div>
        </div>
      </div>
      <p class="pen-nota">${t("tri.nota")}</p>
    </div>`;
  cont.querySelectorAll("[data-tripu]").forEach((r) => r.addEventListener("input", () => {
    // Solo se actualizan los números: redibujar cortaría el arrastre del deslizador
    Tripu[r.dataset.tripu] = Number(r.value); guardar("tripu", Tripu);
    r.nextElementSibling.textContent = r.value;
    const f2 = eficienciaTripu(), rec2 = base * (1 - 0.23 * f2);
    $(".tripu-grande b", cont).textContent = `${rec2.toFixed(2)} s`;
    $(".tripu-barra i", cont).style.width = `${(f2 * 100).toFixed(0)}%`;
    $(".tripu-grande > span:last-child", cont).textContent = t("tri.efic", { n: Math.round(f2 * 100) });
    const ds = cont.querySelectorAll(".tripu-otros .dato b");
    ds[0].textContent = (60 / rec2).toFixed(1); ds[1].textContent = `+${Math.round(50 * f2)} %`; ds[2].textContent = `${(1 - 0.36 * f2).toFixed(2)} s`;
  }));
  cont.querySelectorAll("[data-tripuq]").forEach((b) => b.addEventListener("click", () => {
    const q = Number(b.dataset.tripuq); Tripu.ex = q >= 1; Tripu.as = q === 2; guardar("tripu", Tripu); pintarTripu(v, x);
  }));
}
/* Camuflajes y cómo conseguirlos */
function textoCamo(c) {
  const [, cod, n, a, r, s, ge] = c;
  const por = (m) => Math.ceil(n / (m || 1));
  const cifras = () => { const xs = [por(a), por(r), por(s)]; return xs[0] === xs[1] && xs[1] === xs[2] ? num(xs[0]) : `${num(xs[0])} AB · ${num(xs[1])} RB · ${num(xs[2])} SB`; };
  let txt = { k: () => t("camo.k", { n: cifras() }), d: () => t("camo.d", { n: cifras() }), z: () => t("camo.z", { n: cifras() }), g: () => t("camo.g", { n: num(ge) }), e: () => t("camo.e"), u: () => t("camo.u"), m: () => t("camo.m"), o: () => t("camo.o") }[cod]?.() || t("camo.o");
  if (ge && "kdz".includes(cod)) txt += ` ${t("camo.ogeo", { n: num(ge) })}`;
  return txt;
}
const ICONO_CAMO = { k: "i-misil", d: "i-chispa", z: "i-mapa", g: "i-estrella", e: "i-check", u: "i-campana", m: "i-compartir", o: "i-chispa" };
function pintarCamos(v, x, E) {
  const cont = $(`#ficha-camos[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  const cs = (x.c || []).slice().sort((a, b) => "kdzgeumo".indexOf(a[1]) - "kdzgeumo".indexOf(b[1]) || a[2] - b[2]);
  if (!cs.length) { cont.innerHTML = ""; return; }
  cont.innerHTML = `<h3 class="seccion-titulo">${t("camo.titulo", { n: cs.length })}</h3>
    <ul class="camos">${cs.map((c, i) => `<li class="camo" data-cod="${c[1]}" style="--i:${i}"><svg><use href="#${ICONO_CAMO[c[1]] || "i-chispa"}"/></svg><span><b>${esc(nomL(E.s[`${v.id}/${c[0]}`], c[0]))}</b><small>${textoCamo(c)}</small></span></li>`).join("")}</ul>
    <p class="pen-nota">${t("camo.nota")}</p>`;
}
/* Comparar versiones de un vehículo (historial del datamine) */
let promHistV = null;
const cargarHistV = () => (promHistV ||= cargarJSON("datos/historial_v.json", false).catch(() => ({ campos: [], v: {} })));
const CAMPOS_VER = [
  ["br0", "AB", (s) => s.br[0], brTxt, 0], ["br1", "RB", (s) => s.br[1], brTxt, 0], ["br2", "SB", (s) => s.br[2], brTxt, 0],
  ["rep", "ver.rep", (s) => s.rep, (x) => `${num(x)} SL`, -1], ["repmax", "ver.repmax", (s) => s.repmax, (x) => `${num(x)} SL`, -1],
  ["msl", "ver.msl", (s) => s.msl, (x) => `×${x}`, 1], ["mrp", "ver.mrp", (s) => s.mrp, (x) => `×${x}`, 1],
  ["sl", "ver.sl", (s) => s.sl, (x) => `${num(x)} SL`, -1], ["rp", "ver.rp", (s) => s.rp, (x) => `${num(x)} RP`, -1], ["ge", "ver.ge", (s) => s.ge, (x) => `${num(x)} GE`, -1],
  ["rec", "ver.rec", (s) => s.rec, (x) => `${x} s`, -1], ["tri", "ver.tri", (s) => s.tri, num, 0], ["arm", "ver.arm", (s) => s.arm, num, 1], ["mods", "ver.mods", (s) => s.mods, num, 1],
];
const VerSel = {};
async function pintarVersiones(v) {
  const [H, HV] = await Promise.all([cargarHistorial(), cargarHistV()]);
  const cont = $(`#ficha-versiones[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  const b = H.v[v.id] || [], xs = HV.v?.[v.id] || [];
  const fechas = [...new Set([...b.map((p) => p[0]), ...xs.map((p) => p[0])])].sort();
  if (!fechas.length) { cont.innerHTML = ""; return; }
  const en = (arr, f) => { let r = arr[0] || null; for (const p of arr) if (p[0] <= f) r = p; return r; }; // antes del primer registro: el primero
  const foto = (f) => { const pb = en(b, f), px = en(xs, f); return { br: pb ? pb.slice(1) : [null, null, null], ...Object.fromEntries((HV.campos || []).map((c, i) => [c, px ? px[i + 1] : null])) }; };
  const sel = VerSel[v.id] ||= { a: fechas[0], z: fechas[fechas.length - 1] };
  const A = foto(sel.a), Z = foto(sel.z);
  const ver = (f) => H.versiones?.[f] || "";
  const op = (f, s) => `<option value="${f}" ${f === s ? "selected" : ""}>${esc(fechaLarga(f))}${ver(f) ? ` · ${esc(ver(f))}` : ""}</option>`;
  const filas = CAMPOS_VER.map(([k, et, get, fmt, dir]) => {
    const x = get(A), y = get(Z);
    if (x == null && y == null) return "";
    const cambia = x !== y && x != null && y != null;
    const clase = !cambia || !dir ? "" : (y - x) * dir > 0 ? "mejor" : "peor";
    const etq = et.startsWith("ver.") ? t(et) : `BR ${et}`;
    return `<div class="ver-fila ${cambia ? "cambia" : ""}"><span>${etq}</span><span>${x == null ? "—" : fmt(x)}</span><b class="${clase}">${y == null ? "—" : fmt(y)}${cambia && k.startsWith("br") ? difBR(x, y) : ""}</b></div>`;
  }).join("");
  const desde = HV.desde || H.desde;
  cont.innerHTML = `<h3 class="seccion-titulo">${t("ver.titulo")}</h3>
    <div class="vers">
      ${fechas.length < 2 ? `<p class="mods-sub">${t("ver.sin", { d: esc(fechaLarga(desde || fechas[0])) })}</p>` : `<div class="her-fila"><label class="her-campo"><span>${t("ver.antes")}</span><select data-ver="a">${fechas.map((f) => op(f, sel.a)).join("")}</select></label><label class="her-campo"><span>${t("ver.despues")}</span><select data-ver="z">${fechas.map((f) => op(f, sel.z)).join("")}</select></label></div>`}
      <div class="ver-tabla"><div class="ver-fila cab"><span></span><span>${fechas.length < 2 ? "" : esc(fechaLarga(sel.a))}</span><span>${fechas.length < 2 ? t("ver.ahora") : esc(fechaLarga(sel.z))}</span></div>${filas}</div>
      <p class="pen-nota">${t("ver.nota", { d: esc(fechaLarga(desde || fechas[0])) })}</p>
    </div>`;
  cont.querySelectorAll("[data-ver]").forEach((s) => s.addEventListener("change", () => { sel[s.dataset.ver] = s.value; pintarVersiones(v); }));
}

/* ====================================================================== */
/* MI GARAJE: vehículos que tienes, importados de tus repeticiones        */
/* ====================================================================== */

/* Lo que se pinta debajo de la cabecera de la ficha (la cabecera la pone app.js al momento) */
function pintarFicha(v) {
  pintarArmamento(v);
  pintarMovilidad(v);
  pintarHistorial(v);
  pintarCalculadora(v);
  pintarGuia(v);
  pintarPuesto(v);
  pintarRivales(v);
  pintarTrayectoria(v);
  pintarMunicionRec(v);
  pintarNotas(v);
  pintarDuelo(v);
  pintarEconomia(v);
  pintarOfertas(v);
  pintarNoticiasVeh(v);
  pintarPrecioFicha(v);
  pintarExtrasFicha(v);
  plegarFicha($("#modal-contenido"));
}
return { abrirComparador, pintarFicha, textoCamo, ICONO_CAMO };
}
