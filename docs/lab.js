/* SpapeWT · rendimiento de aviones (se descarga al abrirlo) */
export function instalar(G) {
const { D, t, esc, num, brTxt, bandera, nacion, leer, guardar, cargarJSON } = G;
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

return { aviones };
}
