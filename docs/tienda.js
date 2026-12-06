/* SpapeWT · «Tienda» (dentro de Vehículos): ofertas, buenos y baratos, los que suelen rebajarse y el mercado.
   Se descarga la primera vez que entras en la Tienda (app.js → cargarTienda).
   Datos: datos/tienda.json (store.gaijin.net, cada hora), datos/ofertas.json (rebajas anunciadas en las noticias),
   datos/mercado.json (vehículos que se venden en trade.gaijin.net, del datamine). */
export function instalar(G) {
  const { D, Her, Rank, CATS_HER, bandera, brTxt, cargarJSON, cargarOfertas, chipsSel, esc, fechaCorta, imgVehiculo, nacion, num, t } = G;
  const S = { datos: null };
  const hoy = () => new Date().toISOString().slice(0, 10);
  const cargar = async () => {
    if (!S.datos) {
      const [tienda, ofertas, mercado] = await Promise.all([
        cargarJSON("datos/tienda.json").catch(() => null), cargarOfertas(), cargarJSON("datos/mercado.json").catch(() => ({}))]);
      S.datos = { tienda, ofertas, mercado };
    }
    return S.datos;
  };
  const dinero = (p, mon = "EUR") => (p == null ? "—" : new Intl.NumberFormat(G.L === "es" ? "es-ES" : "en-GB", { style: "currency", currency: mon || "EUR" }).format(p));
  const geEur = (ge) => Math.round(((ge * Her.ge.eur) / 1000) * 100) / 100;
  const filtroCat = (v) => Her.tienda.cat === "todas" || v.c === Her.tienda.cat || (Her.tienda.cat === "flota" && v.c === "costera");
  const chipsCat = () => `<div class="chips">${chipsSel([["todas", t("lu.todas")], ...CATS_HER.filter(([k]) => k !== "costera").map(([k, x]) => [k, t(k === "flota" ? "tnd.barcos" : x)])], Her.tienda.cat, 'data-hk="tienda.cat" data-hv')}</div>`;
  const nota = (k, p) => `<p class="pen-nota">${t(k, p)}</p>`;
  const titulo = (k, p) => `<h3 class="seccion-titulo">${t(k, p)}</h3>`;

  /* Una rebaja de verdad dura días o pocas semanas: las «ofertas» de meses suelen ser packs de temporada o camuflajes mal leídos */
  const valida = (o) => o.d && o.i && o.f && (new Date(o.f) - new Date(o.i)) / 864e5 <= 45;
  /* Descuentos en GE activos hoy (de las noticias) */
  const descuentosHoy = (O) => {
    const h = hoy(), m = new Map();
    for (const o of Object.values(O.o || {})) if (valida(o) && o.f >= h && o.i <= h) for (const id of o.v) if (!m.has(id) || m.get(id).d < o.d) m.set(id, o);
    return m;
  };
  /* Historial de rebajas de cada vehículo según las noticias */
  const historial = (O) => {
    const m = new Map(), h = hoy();
    for (const o of Object.values(O.o || {})) {
      if (!valida(o) || o.i > h) continue;
      for (const id of o.v) {
        const x = m.get(id) || { n: 0, dm: 0, ul: "", meses: new Set() };
        x.n++; x.dm = Math.max(x.dm, o.d); if (o.i > x.ul) x.ul = o.i; x.meses.add(Number(o.i.slice(5, 7)));
        m.set(id, x);
      }
    }
    return m;
  };
  const mesNombre = (m) => new Date(2000, m - 1, 1).toLocaleDateString(G.L === "es" ? "es-ES" : "en-GB", { month: "long" });

  /* Fila de vehículo (mismo aspecto que el resto de herramientas) */
  const fila = (v, i, datos, extra = "") => `<button class="her-v" style="--i:${i % 20}" data-veh="${esc(v.id)}" data-o="${v.o}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy">
    <span class="her-n"><b>${esc(v.n)}</b><small>${bandera(v.p)}BR ${brTxt(v.br[1])}${extra}</small></span>${datos.map(([b, s, cls]) => `<span class="her-dato"><b class="${cls || ""}">${b}</b><small>${s}</small></span>`).join("")}</button>`;

  /* Tarjeta de un pack de la tienda */
  const tarjetaPack = (p, i, extra = "") => {
    const vs = p.v.map((id) => D.porId.get(id)).filter(Boolean);
    return `<article class="tnd-pack" style="--i:${i % 20}">
      <a class="tnd-img" href="${esc(p.u)}" target="_blank" rel="noopener" aria-label="${esc(p.t)}">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : ""}${p.d ? `<span class="tnd-desc">−${p.d} %</span>` : ""}</a>
      <div class="tnd-cuerpo">
        <b class="tnd-tit">${esc(p.t)}</b>
        <div class="tnd-vehs">${vs.map((v) => `<button class="enlace" data-veh="${esc(v.id)}">${bandera(v.p)}${esc(v.n)} <small>BR ${brTxt(v.br[1])}${v._pt != null ? ` · ${v._pt} ${t("rank.pts")}` : ""}</small></button>`).join("")}${p.vn.map((n) => `<span class="tnd-sin">${esc(n)}</span>`).join("")}</div>
        ${extra}
        <div class="tnd-pie"><span class="tnd-precio">${p.d ? `<s>${dinero(p.po, p.mon)}</s> ` : ""}<b>${dinero(p.p, p.mon)}</b></span>
          ${p.b.map((b) => `<span class="pildora ${/pre-?order/i.test(b) ? "evento" : "premium"}">${esc(/pre-?order/i.test(b) ? t("tnd.preventa") : /best/i.test(b) ? t("tnd.masvendido") : b)}</span>`).join("")}
          <a class="boton tnd-ir" href="${esc(p.u)}" target="_blank" rel="noopener"><svg><use href="#i-externo"/></svg>${t("tnd.ver")}</a></div>
      </div></article>`;
  };
  const packsDe = (T) => (T?.packs || []).filter((p) => !p.v.length || p.v.some((id) => { const v = D.porId.get(id); return v && filtroCat(v); }));
  const sinTienda = () => `<div class="vacio"><p>${t("tnd.sindatos")}</p></div>`;

  /* ---------------------------------------------------------- Ofertas ahora */
  async function pintarOfertas(cont) {
    await Rank.calcularTodos();
    const { tienda: T, ofertas: O } = await cargar();
    const packs = packsDe(T);
    const rebajados = packs.filter((p) => p.d).sort((a, b) => b.d - a.d);
    const desde = (T?.packs || []).reduce((m, p) => (p.hs?.a && (!m || p.hs.a < m) ? p.hs.a : m), "");
    const hace30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const nuevos = packs.filter((p) => p.hs?.a && p.hs.a > desde && p.hs.a >= hace30);
    const preventa = packs.filter((p) => p.b.some((b) => /pre-?order/i.test(b)));
    const ge = [...descuentosHoy(O).entries()].map(([id, o]) => [D.porId.get(id), o]).filter(([v]) => v && v.oro && filtroCat(v)).sort((a, b) => b[1].d - a[1].d);
    cont.innerHTML = `<p class="nov-nota">${t("tnd.ofertas.sub")}</p>${chipsCat()}
      ${titulo("tnd.rebajados", { n: rebajados.length + ge.length })}
      ${rebajados.length || ge.length ? "" : `<div class="vacio"><p>${t("tnd.nada")}</p></div>`}
      ${rebajados.length ? `<div class="tnd-packs">${rebajados.map((p, i) => tarjetaPack(p, i)).join("")}</div>` : ""}
      ${ge.length ? `<div class="her-tabla">${ge.map(([v, o], i) => { const g = Math.round(v.oro * (1 - o.d / 100)); return fila(v, i, [[`${num(g)} GE`, `<s>${num(v.oro)}</s>`], [`−${o.d} %`, `≈ ${dinero(geEur(g))}`, "gana"]], ` · ${t("tnd.hasta", { f: fechaCorta(o.f) })}`); }).join("")}</div>` : ""}
      ${preventa.length ? `${titulo("tnd.enpreventa")}<div class="tnd-packs">${preventa.map((p, i) => tarjetaPack(p, i)).join("")}</div>` : ""}
      ${nuevos.length ? `${titulo("tnd.nuevos")}<div class="tnd-packs">${nuevos.map((p, i) => tarjetaPack(p, i, `<small class="tnd-cuando">${t("tnd.desde", { f: fechaCorta(p.hs.a) })}</small>`)).join("")}</div>` : ""}
      ${T ? nota("tnd.ofertas.nota", { f: new Date(T.leido).toLocaleString(G.L === "es" ? "es-ES" : "en-GB", { dateStyle: "medium", timeStyle: "short" }) }) : sinTienda()}`;
  }

  /* ---------------------------------------------------------- Buenos y baratos */
  async function pintarBaratos(cont) {
    await Rank.calcularTodos();
    const { tienda: T, ofertas: O } = await cargar();
    const desc = descuentosHoy(O);
    const mejor = new Map(); // id → {precio €, origen}
    const poner = (v, precio, origen, extra) => { const a = mejor.get(v.id); if (!a || precio < a.precio) mejor.set(v.id, { v, precio, origen, ...extra }); };
    for (const p of T?.packs || []) {
      if (p.mon && p.mon !== "EUR") continue;
      const vs = p.v.map((id) => D.porId.get(id)).filter(Boolean);
      for (const v of vs) poner(v, p.p / vs.length, vs.length > 1 ? "packv" : "pack", { pack: p });
    }
    for (const v of D.vehiculos) if (v.oro && !v.oc && v.o === "premium") { const d = desc.get(v.id)?.d || 0; poner(v, geEur(Math.round(v.oro * (1 - d / 100))), "ge", { ge: Math.round(v.oro * (1 - d / 100)), d }); }
    const buenos = [...mejor.values()].filter((x) => x.v._pt != null && x.v._pt >= 60 && filtroCat(x.v) && x.precio > 0);
    const rangos = [...new Set(buenos.map((x) => x.v.r))].sort((a, b) => b - a);
    const filaB = (x, i) => fila(x.v, i, [
        [`${x.v._pt}`, t("rank.pts"), "gana"],
        [x.origen === "ge" ? `${num(x.ge)} GE` : dinero(x.precio), x.origen === "ge" ? `≈ ${dinero(x.precio)}${x.d ? ` · −${x.d} %` : ""}` : x.origen === "packv" ? t("tnd.parte", { p: dinero(x.pack.p) }) : t("tnd.tienda")],
      ], ` · ${esc(G.tipo(x.v.st[0]))}`);
    cont.innerHTML = `<p class="nov-nota">${t("tnd.baratos.sub")}</p>${chipsCat()}
      ${rangos.map((r) => `${titulo("tnd.rango", { r: G.ROMANOS[r] })}<div class="her-tabla">${buenos.filter((x) => x.v.r === r).sort((a, b) => a.precio - b.precio || b.v._pt - a.v._pt).slice(0, 5).map(filaB).join("")}</div>`).join("") || `<div class="vacio"><p>${t("tnd.nadabarato")}</p></div>`}
      ${nota("tnd.baratos.nota", { e: num(Her.ge.eur) })}`;
  }

  /* ---------------------------------------------------------- Suelen rebajarse (mejor esperar) */
  async function pintarEsperar(cont) {
    await Rank.calcularTodos();
    const { tienda: T, ofertas: O } = await cargar();
    const h = historial(O), ahora = descuentosHoy(O);
    const enTienda = new Map();
    for (const p of T?.packs || []) for (const id of p.v) enTienda.set(id, p);
    const lista = [...h.entries()].map(([id, x]) => ({ v: D.porId.get(id), ...x })).filter((x) => x.v && !x.v.oc && filtroCat(x.v) && (x.v.oro || enTienda.has(x.v.id)) && !ahora.has(x.v.id))
      .sort((a, b) => b.n - a.n || b.dm - a.dm || (b.ul > a.ul ? 1 : -1)).slice(0, 40);
    const meses = new Array(13).fill(0);
    for (const o of Object.values(O.o || {})) if (valida(o)) meses[Number(o.i.slice(5, 7))]++;
    const top = meses.map((n, m) => [m, n]).slice(1).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, n]) => n);
    const desdeO = Object.values(O.o || {}).reduce((m, o) => (o.i && (!m || o.i < m) ? o.i : m), "");
    cont.innerHTML = `<p class="nov-nota">${t("tnd.esperar.sub")}</p>${chipsCat()}
      ${top.length ? `<div class="tnd-meses">${top.map(([m, n], i) => `<div style="--i:${i}"><b>${esc(mesNombre(m))}</b><small>${t("tnd.mesrebajas", { n })}</small></div>`).join("")}</div>` : ""}
      <div class="her-tabla">${lista.map((x, i) => {
        const p = enTienda.get(x.v.id);
        return fila(x.v, i, [[`−${x.dm} %`, t("tnd.veces", { n: x.n }), "gana"], [p ? dinero(p.p, p.mon) : `${num(x.v.oro)} GE`, p ? t("tnd.ahora") : `≈ ${dinero(geEur(x.v.oro))}`]], ` · ${t("tnd.ultima", { f: fechaCorta(x.ul) })}`);
      }).join("") || `<div class="vacio"><p>${t("tnd.nadaesperar")}</p></div>`}</div>
      ${nota("tnd.esperar.nota", { f: desdeO ? fechaCorta(desdeO) : "—" })}`;
  }

  /* ---------------------------------------------------------- Mercado */
  const gjn = (x, sin) => (x == null ? "—" : `${new Intl.NumberFormat(G.L === "es" ? "es-ES" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x)}${sin ? "" : " GJN"}`);
  /* «dd.mm» del gráfico → fecha (si el mes es posterior al actual, es del año pasado) */
  const fechaDM = (dm) => {
    const m = /^(\d\d)\.(\d\d)$/.exec(dm || ""); if (!m) return null;
    const h = new Date(); let y = h.getFullYear(); if (+m[2] > h.getMonth() + 1) y--;
    return `${y}-${m[2]}-${m[1]}`;
  };
  function filaMercado(x, i) {
    const v = x.id && D.porId.get(x.id), ult = x.h[x.h.length - 1], precio = ult[1], med = x.m?.med;
    const dif = precio && med ? Math.round((precio / med - 1) * 100) : null;
    const tend = x.m?.med7 && med ? (x.m.med7 < med * 0.95 ? "↓" : x.m.med7 > med * 1.05 ? "↑" : "") : "";
    const cls = x.vd === "bueno" ? "gana" : x.vd === "caro" ? "pierde" : "";
    // Cambio desde el escaneo anterior (cuando hay al menos dos)
    const ant = x.h.length > 1 ? x.h[x.h.length - 2] : null;
    const cam = ant?.[1] && precio ? Math.round((precio / ant[1] - 1) * 100) : null;
    const camTxt = cam ? ` · <span class="${cam < 0 ? "gana" : "pierde"}">${t("tnd.cambio", { s: cam < 0 ? "▼" : "▲", p: Math.abs(cam), f: fechaCorta(ant[0]) })}</span>` : "";
    const datos = [[gjn(precio), t("tnd.desdeventa", { n: num(ult[2]) }) + camTxt],
      [dif == null ? "—" : `${dif > 0 ? "+" : ""}${dif} %`, med ? t("tnd.vsmedia", { m: gjn(med, true), t: tend }) : t("tnd.pocos"), cls]];
    if (!v) return `<a class="her-v" style="--i:${i % 20}" href="${esc(x.u)}" target="_blank" rel="noopener"><span></span><span class="her-n"><b>${esc(x.n)}</b><small>${t("tnd.mercado")}</small></span>${datos.map(([b, sm, c]) => `<span class="her-dato"><b class="${c || ""}">${b}</b><small>${sm}</small></span>`).join("")}</a>`;
    return fila(v, i, datos, ` · ${esc(G.tipo(v.st[0]))}`);
  }
  async function pintarMercado(cont) {
    await Rank.calcularTodos();
    const { mercado: M } = await cargar();
    if (!S.precios) S.precios = await cargarJSON("datos/mercado_precios.json").catch(() => null);
    const P = S.precios;
    const ultimo = P?.escaneos?.[P.escaneos.length - 1], primero = P?.escaneos?.[0];
    const hace14 = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    const todos = Object.entries(P?.v || {}).map(([hn, x]) => ({ ...x, hn, u: `https://trade.gaijin.net/market/1067/${encodeURIComponent(hn)}` }))
      .filter((x) => !x.x && (!x.id || !D.porId.get(x.id) || filtroCat(D.porId.get(x.id))));
    const ratio = (x) => (x.m?.med ? x.h[x.h.length - 1][1] / x.m.med : 1);
    const buenos = todos.filter((x) => x.vd === "bueno").sort((a, b) => ratio(a) - ratio(b));
    const caros = todos.filter((x) => x.vd === "caro").sort((a, b) => ratio(b) - ratio(a));
    const esNuevo = (x) => (x.a && x.a > primero) || (fechaDM(x.m?.ini) || "0") >= hace14;
    const nuevos = todos.filter(esNuevo).sort((a, b) => (fechaDM(b.m?.ini) || "").localeCompare(fechaDM(a.m?.ini) || ""));
    const cambio = (x) => (x.h.length > 1 && x.h[x.h.length - 2][1] ? x.h[x.h.length - 1][1] / x.h[x.h.length - 2][1] - 1 : 0);
    const bajan = todos.filter((x) => cambio(x) <= -0.05).sort((a, b) => cambio(a) - cambio(b));
    const resto = [...todos].sort((a, b) => a.h[a.h.length - 1][1] - b.h[b.h.length - 1][1]);
    const fecha = (v) => M[v.id] || v.fs || "";
    const conPrecio = new Set(todos.map((x) => x.id));
    const llegados = D.vehiculos.filter((v) => v.mk && filtroCat(v) && !conPrecio.has(v.id) && (fecha(v) || "") >= hace14);
    cont.innerHTML = `<p class="nov-nota">${t("tnd.mercado.sub")}</p>
      ${P ? `<div class="tnd-resumen">${[["bueno", buenos.length, "gana"], ["caro", caros.length, "pierde"], ["nuevo", nuevos.length, ""]].map(([k, n, c], i) => `<div style="--i:${i}"><b class="${c}">${n}</b><small>${t("tnd.r." + k)}</small></div>`).join("")}
        <div style="--i:3"><b>${fechaCorta(ultimo)}</b><small>${t("tnd.escaneo", { n: P.escaneos.length })}</small></div></div>` : `<div class="tnd-aviso"><svg><use href="#i-chispa"/></svg><span>${t("tnd.sinescaneo")}</span></div>`}
      ${chipsCat()}
      ${P ? `${titulo("tnd.buenprecio", { n: buenos.length })}<div class="her-tabla">${buenos.map(filaMercado).join("") || `<div class="vacio"><p>${t("tnd.ninguno")}</p></div>`}</div>
      ${bajan.length ? `${titulo("tnd.bajan", { n: bajan.length })}<div class="her-tabla">${bajan.map(filaMercado).join("")}</div>` : ""}
      ${titulo("tnd.nuevosm", { n: nuevos.length })}<div class="her-tabla">${nuevos.map(filaMercado).join("") || `<div class="vacio"><p>${t("tnd.ninguno")}</p></div>`}</div>
      ${titulo("tnd.caros", { n: caros.length })}<div class="her-tabla">${caros.map(filaMercado).join("") || `<div class="vacio"><p>${t("tnd.ninguno")}</p></div>`}</div>
      ${titulo("tnd.todos", { n: resto.length })}<div class="her-tabla">${resto.map(filaMercado).join("")}</div>` : ""}
      ${llegados.length ? `${titulo("tnd.recientes")}<div class="her-tabla">${llegados.map((v, i) => fila(v, i, [[fechaCorta(fecha(v)), t("tnd.llego")]])).join("")}</div>` : ""}
      ${nota("tnd.mercado.nota2", { b: "−10 %", c: "+15 %" })}`;
    G.plegarSecciones(cont, "mercado", [t("tnd.buenprecio", { n: buenos.length }), t("tnd.nuevosm", { n: nuevos.length }), t("tnd.recientes")]);
  }

  return { ofertas: pintarOfertas, baratos: pintarBaratos, esperar: pintarEsperar, mercado: pintarMercado, cargar };
}
