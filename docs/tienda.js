/* SpapeWT · «Tienda» (dentro de Vehículos): ofertas, buenos y baratos, los que suelen rebajarse y el mercado.
   Se descarga la primera vez que entras en la Tienda (app.js → cargarTienda).
   Datos: datos/tienda.json (store.gaijin.net, cada hora), datos/ofertas.json (rebajas anunciadas en las noticias),
   datos/mercado.json (vehículos que se venden en trade.gaijin.net, del datamine). */
export function instalar(G) {
  const { D, cargarHistoria, diasEntre, hoyISO, Her, Rank, CATS_HER, bandera, brTxt, cargarJSON, cargarOfertas, cargarPrecios, chipsSel, esc, fechaCorta, imgVehiculo, nacion, num, t } = G;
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
  const dinero = (p, mon = "EUR") => (p == null ? "—" : new Intl.NumberFormat(G.locale(), { style: "currency", currency: mon || "EUR" }).format(p));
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
  const mesNombre = (m) => new Date(2000, m - 1, 1).toLocaleDateString(G.locale(), { month: "long" });

  /* Fila de vehículo (mismo aspecto que el resto de herramientas) */
  const fila = (v, i, datos, extra = "") => `<button class="her-v" style="--i:${i % 20}" data-veh="${esc(v.id)}" data-o="${v.o}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy">
    <span class="her-n"><b>${esc(v.n)}</b><small>${bandera(v.p)}BR ${brTxt(v.br[1])}${extra}</small></span>${datos.map(([b, s, cls]) => `<span class="her-dato"><b class="${cls || ""}">${b}</b><small>${s}</small></span>`).join("")}</button>`;

  /* Tarjeta de un pack de la tienda */
  const tarjetaPack = (p, i, extra = "") => {
    const vs = p.v.map((id) => D.porId.get(id)).filter(Boolean);
    return `<article class="tnd-pack" style="--i:${i % 20}">
      <a class="tnd-img" href="${esc(p.u)}" target="_blank" rel="noopener" aria-label="${esc(p.t)}${p.d ? ` −${p.d} %` : ""}">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : ""}${p.d ? `<span class="tnd-desc">−${p.d} %</span>` : ""}</a>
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
      ${T ? nota("tnd.ofertas.nota", { f: new Date(T.leido).toLocaleString(G.locale(), { dateStyle: "medium", timeStyle: "short" }) }) : sinTienda()}`;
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

  /* ---------------------------------------------------------- Rebajas grandes de cada año (historico.py) */
  const REB = ["invierno", "mayo", "verano", "cumple", "blackfriday"];
  const fechaReb = (iso) => new Date(iso + "T00:00:00").toLocaleDateString(G.locale(), { day: "numeric", month: "short" });
  function bloqueRebajas(h) {
    const R = h?.rebajas;
    if (!R) return "";
    const hoy = hoyISO(), anio = Number(hoy.slice(0, 4));
    // Día del año de temporada: las de invierno de enero cuentan como diciembre (+365)
    const tarjetas = REB.filter((k) => (R[k] || []).length >= 3).map((k) => {
      const l = R[k].slice(-6);
      const ds = l.map(([f]) => { let x = diasEntre("2001-01-01", `2001${f.slice(4).replace("-02-29", "-02-28")}`); if (k === "invierno" && x < 120) x += 365; return x; }).sort((a, b) => a - b);
      const med = ds[(ds.length - 1) >> 1], min = ds[0], max = ds.at(-1);
      const enAnio = (a, x) => { const base = Date.parse(`${a}-01-01T00:00:00Z`); return new Date(base + x * 864e5).toISOString().slice(0, 10); };
      const temp = (f) => (k === "invierno" && f.slice(5, 7) === "01" ? Number(f.slice(0, 4)) - 1 : Number(f.slice(0, 4)));
      const ultima = R[k].at(-1);
      // Temporada actual: si ya salieron este año (o en esta temporada de invierno), la próxima es la del año que viene
      let a = anio;
      if (k === "invierno" && hoy.slice(5, 7) === "01") a = anio - 1;
      const hecha = temp(ultima[0]) >= a;
      if (hecha) a += 1;
      const prev = enAnio(a, med);
      const dias = diasEntre(hoy, prev);
      const tarde = !hecha && hoy > enAnio(a, max);
      return `<div class="tnd-reb" style="--i:${REB.indexOf(k)}"><b>${t("tnd.reb." + k)}</b>
        <small>${t("tnd.reb.suelen", { a: fechaReb(enAnio(anio, min)), b: fechaReb(enAnio(anio, max)), n: l.length })}</small>
        <span class="tnd-reb-prox ${hecha ? "" : "pronto"}">${hecha ? t("tnd.reb.este", { f: fechaReb(ultima[0]) }) : tarde ? t("tnd.reb.tarde") : t("tnd.reb.prox", { f: fechaReb(prev), n: dias })}</span>
        <button class="enlace" data-noticia="${esc(ultima[1])}" data-nfecha="${esc(ultima[0])}">${t("tnd.reb.ver", { a: ultima[0].slice(0, 4) })}</button></div>`;
    });
    return tarjetas.length ? `${titulo("tnd.reb.titulo")}<div class="tnd-rebajas">${tarjetas.join("")}</div>${nota("tnd.reb.nota", { a: h.actualizaciones?.[0]?.salida?.[0]?.slice(0, 4) || "2015" })}` : "";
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
    const hist = await cargarHistoria();
    cont.innerHTML = `<p class="nov-nota">${t("tnd.esperar.sub")}</p>${bloqueRebajas(hist)}${chipsCat()}
      ${top.length ? `<div class="tnd-meses">${top.map(([m, n], i) => `<div style="--i:${i}"><b>${esc(mesNombre(m))}</b><small>${t("tnd.mesrebajas", { n })}</small></div>`).join("")}</div>` : ""}
      <div class="her-tabla">${lista.map((x, i) => {
        const p = enTienda.get(x.v.id);
        return fila(x.v, i, [[`−${x.dm} %`, t("tnd.veces", { n: x.n }), "gana"], [p ? dinero(p.p, p.mon) : `${num(x.v.oro)} GE`, p ? t("tnd.ahora") : `≈ ${dinero(geEur(x.v.oro))}`]], ` · ${t("tnd.ultima", { f: fechaCorta(x.ul) })}`);
      }).join("") || `<div class="vacio"><p>${t("tnd.nadaesperar")}</p></div>`}</div>
      ${nota("tnd.esperar.nota", { f: desdeO ? fechaCorta(desdeO) : "—" })}`;
  }

  /* ---------------------------------------------------------- Mercado */
  const gjn = (x, sin) => (x == null ? "—" : `${new Intl.NumberFormat(G.locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x)}${sin ? "" : " GJN"}`);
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
    const P = await cargarPrecios();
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
    const { tienda: T } = await cargar();
    const vig = vigilaP();
    const vigilados = todos.filter((x) => x.id && vig.has(x.id));
    const comparados = todos.map((x) => ({ x, c: comparar(x, T) })).filter((y) => y.c).sort((a, b) => a.c.dif - b.c.dif);
    const conPrecio = new Set(todos.map((x) => x.id));
    const revs = todos.map((x) => ({ x, r: cambioSerie(x, 92) })).filter((y) => y.r != null && Math.abs(y.r) >= 0.02);
    const llegados = D.vehiculos.filter((v) => v.mk && filtroCat(v) && !conPrecio.has(v.id) && (fecha(v) || "") >= hace14);
    cont.innerHTML = `<p class="nov-nota">${t("tnd.mercado.sub")}</p>
      ${P ? `<div class="tnd-resumen">${[["bueno", buenos.length, "gana"], ["caro", caros.length, "pierde"], ["nuevo", nuevos.length, ""]].map(([k, n, c], i) => `<div style="--i:${i}"><b class="${c}">${n}</b><small>${t("tnd.r." + k)}</small></div>`).join("")}
        <div style="--i:3"><b>${fechaCorta(ultimo)}</b><small>${t("tnd.escaneo", { n: P.escaneos.length })}</small></div></div>` : `<div class="tnd-aviso"><svg><use href="#i-chispa"/></svg><span>${t("tnd.sinescaneo")}</span></div>`}
      ${chipsCat()}
      ${P ? `${titulo("tnd.buenprecio", { n: buenos.length })}<div class="her-tabla">${buenos.map(filaMercado).join("") || `<div class="vacio"><p>${t("tnd.ninguno")}</p></div>`}</div>
      ${vigilados.length ? `${titulo("tnd.vigilados", { n: vigilados.length })}<div class="her-tabla">${vigilados.map(filaMercado).join("")}</div>` : ""}
      ${comparados.length ? `${titulo("tnd.mot", { n: comparados.length })}<div class="her-tabla">${comparados.map(({ x, c }, i) => filaComparada(x, c, i)).join("")}</div>${nota("tnd.mot.nota")}` : ""}
      ${revs.length ? `${titulo("hp.suben", { n: revs.filter((y) => y.r > 0).length })}<div class="her-tabla">${revs.filter((y) => y.r > 0).sort((a, b) => b.r - a.r).slice(0, 15).map(({ x }, i) => filaMercado(x, i)).join("") || `<div class="vacio"><p>${t("tnd.ninguno")}</p></div>`}</div>
        ${titulo("hp.bajan", { n: revs.filter((y) => y.r < 0).length })}<div class="her-tabla">${revs.filter((y) => y.r < 0).sort((a, b) => a.r - b.r).slice(0, 15).map(({ x }, i) => filaMercado(x, i)).join("") || `<div class="vacio"><p>${t("tnd.ninguno")}</p></div>`}</div>${nota("hp.ranking.nota")}` : ""}
      ${bajan.length ? `${titulo("tnd.bajan", { n: bajan.length })}<div class="her-tabla">${bajan.map(filaMercado).join("")}</div>` : ""}
      ${titulo("tnd.nuevosm", { n: nuevos.length })}<div class="her-tabla">${nuevos.map(filaMercado).join("") || `<div class="vacio"><p>${t("tnd.ninguno")}</p></div>`}</div>
      ${titulo("tnd.caros", { n: caros.length })}<div class="her-tabla">${caros.map(filaMercado).join("") || `<div class="vacio"><p>${t("tnd.ninguno")}</p></div>`}</div>
      ${titulo("tnd.todos", { n: resto.length })}<div class="her-tabla">${resto.map(filaMercado).join("")}</div>` : ""}
      ${llegados.length ? `${titulo("tnd.recientes")}<div class="her-tabla">${llegados.map((v, i) => fila(v, i, [[fechaCorta(fecha(v)), t("tnd.llego")]])).join("")}</div>` : ""}
      ${nota("tnd.mercado.nota2", { b: "−10 %", c: "+15 %" })}`;
    G.plegarSecciones(cont, "mercado", [t("tnd.vigilados", { n: vigilados.length }), t("tnd.buenprecio", { n: buenos.length }), t("tnd.nuevosm", { n: nuevos.length }), t("tnd.recientes")]);
  }

  /* ------------------------------------------------- ¿Mercado o tienda? y vigilar precios */
  const vigilaP = () => new Set(G.leer("precio-vigila", []));
  /* Solo se comparan packs de la tienda con un único vehículo (los demás traen más cosas y no son comparables) */
  function comparar(x, T) {
    const ult = x.h[x.h.length - 1], mercado = ult?.[1];
    if (!x.id || !mercado) return null;
    const packs = (T?.packs || []).filter((p) => p.v.length === 1 && !p.vn.length && p.v[0] === x.id && p.p);
    if (!packs.length) return null;
    const pack = packs.reduce((a, b) => (b.p < a.p ? b : a));
    return { mercado, tienda: pack.p, pack, dif: Math.round((mercado / pack.p - 1) * 100) };
  }
  function filaComparada(x, c, i) {
    const v = D.porId.get(x.id);
    const gana = c.dif <= -3 ? ["tnd.mot.mercado", "gana"] : c.dif >= 3 ? ["tnd.mot.tienda", "pierde"] : ["tnd.mot.igual", ""];
    return fila(v, i, [[gjn(c.mercado), t("tnd.mot.enmercado")], [dinero(c.tienda, c.pack.mon), c.pack.d ? `${t("tnd.mot.entienda")} · −${c.pack.d} %` : t("tnd.mot.entienda")],
      [`${c.dif > 0 ? "+" : ""}${c.dif} %`, t(gana[0]), gana[1]]]);
  }
  /* Bloque «Mercado y tienda» de la ficha del vehículo */
  /* Evolución del precio: el más bajo a la venta en cada escaneo (línea), la franja de ventas del último
     mes (mín.–máx.) y su mediana. Con pocos escaneos tiene pocos puntos: se completa con cada uno. */
  function graficaPrecio(x) {
    const pts = x.h.filter((r) => r[1] > 0).map((r) => ({ f: r[0], p: r[1], t: Date.parse(r[0]) }));
    if (!pts.length) return "";
    const estrecho = matchMedia("(max-width: 600px)").matches; // en el móvil, un lienzo más estrecho para que el texto no se encoja
    const W = estrecho ? 340 : 600, H = estrecho ? 190 : 170, I = estrecho ? 46 : 54, D = 14, A = 24, B = 30; // ancho, alto y márgenes (izq., der., arriba, abajo)
    const vals = [...pts.map((q) => q.p), x.m?.min, x.m?.max, x.m?.med].filter((n) => n > 0);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = Math.max((hi - lo) * 0.18, hi * 0.04, 0.5);
    lo = Math.max(0, lo - pad); hi += pad;
    const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    const X = (q) => (t1 > t0 ? I + ((q.t - t0) / (t1 - t0)) * (W - I - D) : (I + W - D) / 2);
    const Y = (p) => A + (1 - (p - lo) / (hi - lo)) * (H - A - B);
    const r1 = (n) => Math.round(n * 10) / 10;
    let s = `<svg class="tnd-graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("tnd.g.titulo"))}">`;
    for (const k of [0, 0.5, 1]) { // tres líneas guía con su precio
      const y = r1(Y(lo + (hi - lo) * k));
      s += `<line class="guia" x1="${I}" x2="${W - D}" y1="${y}" y2="${y}"/><text class="eje" x="${I - 8}" y="${y + 4}" text-anchor="end">${gjn(lo + (hi - lo) * k, true)}</text>`;
    }
    if (x.m?.min > 0 && x.m?.max > 0) s += `<rect class="franja" x="${I}" width="${W - I - D}" y="${r1(Y(x.m.max))}" height="${r1(Math.max(2, Y(x.m.min) - Y(x.m.max)))}" rx="4"/>`;
    if (x.m?.med > 0) s += `<line class="mediana" x1="${I}" x2="${W - D}" y1="${r1(Y(x.m.med))}" y2="${r1(Y(x.m.med))}"/>`;
    if (pts.length > 1) {
      const d = pts.map((q, i) => `${i ? "L" : "M"}${r1(X(q))},${r1(Y(q.p))}`).join("");
      s += `<path class="linea" pathLength="1" d="${d}"/>`;
    }
    pts.forEach((q, i) => {
      const cx = r1(X(q)), cy = r1(Y(q.p)), ancla = pts.length > 1 && i === 0 ? "start" : pts.length > 1 && i === pts.length - 1 ? "end" : "middle";
      s += `<circle class="punto" style="--i:${i}" cx="${cx}" cy="${cy}" r="5"><title>${esc(`${fechaCorta(q.f)}: ${gjn(q.p)}`)}</title></circle>`
        + `<text class="valor" style="--i:${i}" x="${cx}" y="${r1(cy - 11)}" text-anchor="${ancla}">${gjn(q.p, true)}</text>`
        + `<text class="eje" x="${cx}" y="${H - 9}" text-anchor="${ancla}">${esc(fechaCorta(q.f))}</text>`;
    });
    s += "</svg>";
    return `<figure class="tnd-grafica">${s}<figcaption>
      <span><i class="l-linea"></i>${t("tnd.g.desde")}</span>
      ${x.m?.min > 0 ? `<span><i class="l-franja"></i>${t("tnd.g.franja", { min: gjn(x.m.min), max: gjn(x.m.max) })}</span>` : ""}
      ${x.m?.med > 0 ? `<span><i class="l-mediana"></i>${t("tnd.g.mediana", { m: gjn(x.m.med) })}</span>` : ""}
      ${pts.length < 3 ? `<span class="tnd-g-pocos">${t("tnd.g.pocos", { n: pts.length })}</span>` : ""}
    </figcaption></figure>`;
  }

  /* ------------------------------------------------- Historial completo de precios (serie diaria «s») */
  const H = { rango: G.leer("precio-rango", "todo") };
  const cambioSerie = (x, dias) => {
    const s = x.s || [];
    if (s.length < 2) return null;
    const fin = s[s.length - 1], lim = dias ? new Date(Date.parse(fin[0]) - dias * 864e5).toISOString().slice(0, 10) : "";
    const ini = s.find((q) => q[0] >= lim) || s[0];
    return ini === fin || !ini[1] ? null : fin[1] / ini[1] - 1;
  };
  function historiaPrecio(x, v, O) {
    const todo = (x.s || []).filter((q) => q[1] > 0).map(([f, p]) => ({ f, p, t: Date.parse(f) }));
    if (todo.length < 3) return "";
    const dias = { "1m": 31, "3m": 92, "1a": 366 }[H.rango];
    const desde = dias ? todo[todo.length - 1].t - dias * 864e5 : 0;
    const pts = todo.filter((q) => q.t >= desde).length >= 3 ? todo.filter((q) => q.t >= desde) : todo;
    const estrecho = matchMedia("(max-width: 600px)").matches;
    const W = estrecho ? 340 : 600, Hh = estrecho ? 200 : 190, I = estrecho ? 46 : 54, Dd = 14, A = 18, B = 28;
    const ps = pts.map((q) => q.p);
    let lo = Math.min(...ps), hi = Math.max(...ps);
    const pad = Math.max((hi - lo) * 0.12, hi * 0.03, 0.3);
    lo = Math.max(0, lo - pad); hi += pad;
    const t0 = pts[0].t, t1 = pts[pts.length - 1].t || t0 + 1;
    const X = (tt) => I + ((tt - t0) / Math.max(1, t1 - t0)) * (W - I - Dd);
    const Y = (pp) => A + (1 - (pp - lo) / (hi - lo)) * (Hh - A - B);
    const r1 = (n) => Math.round(n * 10) / 10;
    let g = `<svg class="tnd-graf tnd-hist" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(t("hp.titulo"))}">`;
    // Épocas en que el vehículo estuvo en un evento o en oferta (tienda): suelen mover el precio
    const epocas = (O?.v?.[v.id] || []).map((id) => O.o?.[id]).filter((o) => o?.i && o?.f).map((o) => ({ a: Date.parse(o.i), b: Date.parse(o.f) + 864e5, e: o.e, txt: (G.L === "es" && o.te) || o.t }))
      .filter((o) => o.b > t0 && o.a < t1);
    for (const o of epocas) {
      const a = Math.max(I, X(o.a)), b = Math.min(W - Dd, X(o.b));
      g += `<rect class="epoca ${o.e === "Shop" ? "oferta" : ""}" x="${r1(a)}" y="${A - 6}" width="${r1(Math.max(2, b - a))}" height="${Hh - A - B + 6}" rx="3"><title>${esc(o.txt || "")}</title></rect>`;
    }
    for (const k of [0, 0.5, 1]) {
      const y = r1(Y(lo + (hi - lo) * k));
      g += `<line class="guia" x1="${I}" x2="${W - Dd}" y1="${y}" y2="${y}"/><text class="eje" x="${I - 8}" y="${y + 4}" text-anchor="end">${gjn(lo + (hi - lo) * k, true)}</text>`;
    }
    const d = pts.map((q, i) => `${i ? "L" : "M"}${r1(X(q.t))},${r1(Y(q.p))}`).join("");
    g += `<path class="area" d="${d}L${r1(X(t1))},${Hh - B}L${r1(X(t0))},${Hh - B}Z"/><path class="linea" pathLength="1" d="${d}"/>`;
    const mn = pts.reduce((a, b) => (b.p < a.p ? b : a)), mx = pts.reduce((a, b) => (b.p > a.p ? b : a));
    for (const [q, c] of [[mn, "min"], [mx, "max"]]) g += `<circle class="punto ${c}" cx="${r1(X(q.t))}" cy="${r1(Y(q.p))}" r="4.5"><title>${esc(`${fechaCorta(q.f)}: ${gjn(q.p)}`)}</title></circle>`;
    const fechasEje = [pts[0], pts[Math.floor(pts.length / 2)], pts[pts.length - 1]];
    fechasEje.forEach((q, i) => { g += `<text class="eje" x="${r1(X(q.t))}" y="${Hh - 8}" text-anchor="${["start", "middle", "end"][i]}">${esc(fechaCorta(q.f))}</text>`; });
    g += "</svg>";
    // Datos: revalorización, mínimo y máximo de todo el historial, y media por mes
    const primero = todo[0], ultimo = todo[todo.length - 1];
    const rev = primero.p ? ultimo.p / primero.p - 1 : null;
    const minT = todo.reduce((a, b) => (b.p < a.p ? b : a)), maxT = todo.reduce((a, b) => (b.p > a.p ? b : a));
    // Media por mes del rango elegido; con más de 2 años de datos, por año (si no, son más de 100 barras)
    const nMeses = new Set(pts.map((q) => q.f.slice(0, 7))).size;
    const porAnio = nMeses > 24;
    const porMes = {};
    for (const q of pts) (porMes[q.f.slice(0, porAnio ? 4 : 7)] ||= []).push(q.p);
    const meses = Object.entries(porMes).map(([m, l]) => [m, l.reduce((a, b) => a + b, 0) / l.length, l.length]).filter((m) => m[2] >= 5);
    const mMin = meses.length >= 3 ? meses.reduce((a, b) => (b[1] < a[1] ? b : a)) : null;
    const nomMes = (m) => porAnio ? m : new Date(`${m}-15T00:00:00`).toLocaleDateString(G.locale(), { month: "short", year: "2-digit" });
    const pc = (r) => `${r > 0 ? "▲" : r < 0 ? "▼" : ""} ${Math.abs(Math.round(r * 100))} %`;
    const maxMes = meses.length ? Math.max(...meses.map((m) => m[1])) : 1, minMes = meses.length ? Math.min(...meses.map((m) => m[1])) * 0.92 : 0;
    return `<h4 class="tnd-hist-tit">${t("hp.titulo")}</h4>
      <div class="chips compactos" role="group" aria-label="${esc(t("hp.rango"))}">${chipsSel([["1m", t("hp.1m")], ["3m", t("hp.3m")], ["1a", t("hp.1a")], ["todo", t("hp.todo")]], H.rango, "data-hp-rango")}</div>
      <figure class="tnd-grafica">${g}<figcaption>
        <span><i class="l-linea"></i>${t("hp.mediana")}</span>
        ${epocas.some((o) => o.e !== "Shop") ? `<span><i class="l-epoca"></i>${t("hp.evento")}</span>` : ""}
        ${epocas.some((o) => o.e === "Shop") ? `<span><i class="l-epoca oferta"></i>${t("hp.oferta")}</span>` : ""}
      </figcaption></figure>
      <div class="tnd-resumen tnd-ficha">
        <div style="--i:0"><b class="${rev == null ? "" : rev < 0 ? "gana" : rev > 0 ? "pierde" : ""}">${rev == null ? "—" : pc(rev)}</b><small>${t("hp.rev", { f: fechaCorta(primero.f), p: gjn(primero.p) })}</small></div>
        <div style="--i:1"><b>${gjn(minT.p)}</b><small>${t("hp.min", { f: fechaCorta(minT.f) })}</small></div>
        <div style="--i:2"><b>${gjn(maxT.p)}</b><small>${t("hp.max", { f: fechaCorta(maxT.f) })}</small></div>
        <div style="--i:3"><b>${num(todo.length)}</b><small>${t("hp.dias")}</small></div>
      </div>
      ${meses.length >= 2 ? `<div class="hp-meses" role="list" aria-label="${esc(t(porAnio ? "hp.poranio" : "hp.pormes"))}">${meses.map(([m, p], i) => `<div role="listitem" class="${mMin && m === mMin[0] ? "barato" : ""}" style="--i:${i};--h:${Math.max(8, ((p - minMes) / Math.max(0.01, maxMes - minMes)) * 100).toFixed(0)}%" title="${esc(`${nomMes(m)}: ${gjn(p)}`)}"><i></i><small>${esc(nomMes(m))}</small></div>`).join("")}</div>
        <p class="pen-nota">${mMin ? t(porAnio ? "hp.aniobarato" : "hp.mesbarato", { m: esc(nomMes(mMin[0])), p: gjn(mMin[1]) }) : t("hp.pormes.nota")}</p>` : ""}
      <p class="pen-nota">${t("hp.nota")}</p>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-hp-rango]");
    if (!b) return;
    H.rango = b.dataset.hpRango; G.guardar("precio-rango", H.rango);
    const cont = b.closest("[data-hp-cont]");
    if (cont && cont._x) { cont.innerHTML = historiaPrecio(cont._x, cont._v, cont._o); cont.querySelector(`[data-hp-rango="${H.rango}"]`)?.focus(); }
  });
  /* ------------------------------------------------- Precio justo: ¿compro ahora o espero?
     Con lo que se sabe de cada vehículo: el precio más bajo de ahora, lo que se ha pagado el último mes (mediana,
     mínimo y máximo), la tendencia de la última semana, la mejor orden de compra y sus ofertas en la tienda.
     Si ya hay historial diario (escaneos con gráfico), también en qué lugar queda el precio frente a los últimos 3 meses. */
  function precioJusto(x, v, O) {
    const ult = x.h[x.h.length - 1], precio = ult[1], compra = ult[3], m = x.m || {};
    if (!precio || !m.med || (m.pts || 0) < 10) return null;
    const r = precio / m.med - 1, tend = m.med7 ? m.med7 / m.med - 1 : 0;
    const obj = Math.round(Math.min(m.min + (m.med - m.min) * 0.4, precio * 0.97) * 100) / 100;
    const motivos = [];
    let consejo;
    if (r <= -0.08) consejo = tend <= -0.05 ? "bajando" : "comprar";
    else if (r >= 0.1) consejo = "esperar";
    else consejo = "normal";
    motivos.push(t(r < 0 ? "pj.m.bajo" : "pj.m.alto", { p: Math.abs(Math.round(r * 100)), m: gjn(m.med) }));
    if (Math.abs(tend) >= 0.05) motivos.push(t(tend < 0 ? "pj.m.baja7" : "pj.m.sube7", { p: Math.abs(Math.round(tend * 100)) }));
    // Historial diario: cuántos días de los últimos 3 meses se vendió más barato que ahora
    const s = (x.s || []).filter((q) => q[1] > 0);
    if (s.length >= 30) {
      const lim = new Date(Date.parse(s[s.length - 1][0]) - 92 * 864e5).toISOString().slice(0, 10);
      const ult3 = s.filter((q) => q[0] >= lim);
      const mas = ult3.filter((q) => q[1] < precio).length;
      motivos.push(t("pj.m.dias", { n: mas, d: ult3.length }));
    }
    // Ofertas o eventos de la tienda ahora o pronto: suelen traer más vendedores
    const hoy = new Date().toISOString().slice(0, 10);
    const of = (O?.v?.[v.id] || []).map((id) => O.o?.[id]).filter((o) => o?.f && o.f >= hoy).sort((a, b) => (a.i || "").localeCompare(b.i || ""))[0];
    if (of) {
      motivos.push(t(of.i && of.i > hoy ? "pj.m.ofertaprox" : "pj.m.oferta", { f: fechaCorta(of.i > hoy ? of.i : of.f), e: esc((G.L === "es" && of.te) || of.t || "") }));
      if (consejo === "normal" || consejo === "esperar") consejo = "esperaroferta";
    }
    if (compra) motivos.push(t("pj.m.venta", { c: gjn(compra), p: Math.round((1 - compra / precio) * 100) }));
    return { consejo, obj, lo: m.min, hi: m.max, med: m.med, precio, pos: m.max > m.min ? Math.min(1, Math.max(0, (precio - m.min) / (m.max - m.min))) : 0.5, motivos };
  }
  function bloquePrecioJusto(x, v, O) {
    const j = precioJusto(x, v, O);
    if (!j) return `<p class="pen-nota">${t("pj.pocos")}</p>`;
    const cls = { comprar: "gana", bajando: "gana", esperar: "pierde", esperaroferta: "pierde", normal: "" }[j.consejo];
    const pc = (p) => `${(p * 100).toFixed(1)}%`;
    const pmed = j.hi > j.lo ? (j.med - j.lo) / (j.hi - j.lo) : 0.5;
    return `<div class="pj">
      <div class="pj-cab"><small>${t("pj.titulo")}</small><b class="${cls}">${t(`pj.c.${j.consejo}`)}</b></div>
      <div class="pj-barra" role="img" aria-label="${esc(t("pj.barra", { a: gjn(j.lo), b: gjn(j.hi), p: gjn(j.precio) }))}">
        <span class="pj-pista"></span><i class="pj-med" style="left:${pc(pmed)}"></i><i class="pj-ahora ${cls}" style="left:${pc(j.pos)}"></i>
      </div>
      <div class="pj-ejes"><span>${gjn(j.lo)}</span><span>${t("pj.mediana", { m: gjn(j.med) })}</span><span>${gjn(j.hi)}</span></div>
      <ul class="pj-motivos">${j.motivos.map((m) => `<li>${m}</li>`).join("")}</ul>
      <p class="pj-obj">${t("pj.obj", { p: gjn(j.obj) })}</p>
      <p class="pen-nota">${t("pj.nota")}</p>
    </div>`;
  }
  async function fichaPrecio(v, cont) {
    const [{ tienda: T }, P] = await Promise.all([cargar(), cargarPrecios()]);
    if (!cont.isConnected) return false;
    const x = P?.porId?.get(v.id) || null;
    const packs = (T?.packs || []).filter((p) => p.v.includes(v.id));
    if (!x && !packs.length) { cont.innerHTML = ""; return false; }
    let h = `<h3 class="seccion-titulo">${t("tnd.ficha")}</h3>`;
    if (x) {
      const ult = x.h[x.h.length - 1], ant = x.h.length > 1 ? x.h[x.h.length - 2] : null;
      const cam = ant?.[1] && ult[1] ? Math.round((ult[1] / ant[1] - 1) * 100) : null;
      const cls = x.vd === "bueno" ? "gana" : x.vd === "caro" ? "pierde" : "";
      const vig = vigilaP().has(v.id);
      h += `<div class="tnd-resumen tnd-ficha">
          <div style="--i:0"><b>${gjn(ult[1])}</b><small>${t("tnd.desdeventa", { n: num(ult[2]) })}</small></div>
          <div style="--i:1"><b>${gjn(x.m?.med)}</b><small>${t("tnd.f.med")}</small></div>
          <div style="--i:2"><b class="${cls}">${t(`tnd.vd.${x.vd || "pocos"}`)}</b><small>${t("tnd.f.vd")}</small></div>
          <div style="--i:3"><b class="${cam == null ? "" : cam < 0 ? "gana" : cam > 0 ? "pierde" : ""}">${cam == null ? "—" : `${cam < 0 ? "▼" : cam > 0 ? "▲" : ""} ${Math.abs(cam)} %`}</b><small>${ant ? t("tnd.f.desde", { f: fechaCorta(ant[0]) }) : t("tnd.f.unescaneo")}</small></div>
        </div>
        <div data-pj-cont></div>
        ${x.s?.length >= 3 ? `<div data-hp-cont></div>` : graficaPrecio(x)}
        <p class="pen-nota">${t("tnd.f.nota", { f: fechaCorta(ult[0]), min: gjn(x.m?.min), max: gjn(x.m?.max) })}</p>
        <div class="lector-acciones"><button class="boton ${vig ? "on" : ""}" data-pvig="${esc(v.id)}"><svg><use href="#i-campana"/></svg><span>${t(vig ? "tnd.f.vigilando" : "tnd.f.vigilar")}</span></button>
          <a class="boton" href="https://trade.gaijin.net/market/1067/${encodeURIComponent(x.hn)}" target="_blank" rel="noopener"><svg><use href="#i-externo"/></svg>${t("tnd.f.vermercado")}</a></div>`;
    }
    if (packs.length) {
      h += `<ul class="tnd-fpacks">${packs.map((p, i) => `<li style="--i:${i}"><a href="${esc(p.u)}" target="_blank" rel="noopener"><b>${esc(p.t)}</b><span>${p.d ? `<s>${dinero(p.po, p.mon)}</s> ` : ""}<b>${dinero(p.p, p.mon)}</b>${p.d ? ` <span class="gana">−${p.d} %</span>` : ""}</span></a></li>`).join("")}</ul>`;
      const c = x && comparar(x, T);
      if (c) h += `<p class="tnd-veredicto ${c.dif <= -3 ? "gana" : c.dif >= 3 ? "pierde" : ""}">${t(c.dif <= -3 ? "tnd.f.mejormercado" : c.dif >= 3 ? "tnd.f.mejortienda" : "tnd.f.igual", { m: gjn(c.mercado), t: dinero(c.tienda, c.pack.mon), p: Math.abs(c.dif) })}</p>`;
      else if (x) h += `<p class="pen-nota">${t("tnd.f.packvarios")}</p>`;
      h += `<p class="pen-nota">${t("tnd.mot.nota")}</p>`;
    }
    cont.innerHTML = h;
    const pjc = cont.querySelector("[data-pj-cont]");
    if (pjc) pjc.innerHTML = bloquePrecioJusto(x, v, await cargarOfertas());
    const hc = cont.querySelector("[data-hp-cont]");
    if (hc) {
      // El historial completo (años) va en un archivo propio por vehículo: solo se baja al abrir su ficha
      if (x.sf && !x.sCompleta) {
        const full = await cargarJSON(`datos/mercado-serie/${x.sf}.json`).catch(() => null);
        if (Array.isArray(full) && full.length) { x.s = full; x.sCompleta = true; }
      }
      hc._x = x; hc._v = v; hc._o = await cargarOfertas(); hc.innerHTML = historiaPrecio(x, v, hc._o);
    }
    return true;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pvig]");
    if (!b) return;
    const id = b.dataset.pvig, s0 = vigilaP();
    if (s0.has(id)) s0.delete(id); else s0.add(id);
    G.guardar("precio-vigila", [...s0]);
    const on = s0.has(id);
    b.classList.toggle("on", on);
    b.querySelector("span").textContent = t(on ? "tnd.f.vigilando" : "tnd.f.vigilar");
    G.aviso(t(on ? "tnd.f.avisoon" : "tnd.f.avisooff"), { icono: "i-campana", ms: 3500 });
  });

  return { ofertas: pintarOfertas, baratos: pintarBaratos, esperar: pintarEsperar, mercado: pintarMercado, cargar, ficha: fichaPrecio };
}
