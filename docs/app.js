/* SpapeWT · lógica de la web (sin dependencias) */
import * as SIM from "./simulador.js?v=20261219a";
import { TEXTOS, NACIONES as NAC, TIPOS_EN, ETIQUETAS_ES, ROLES as ROLES_I18N, MODOS_EN } from "./i18n.js?v=20261219a";

/* ====================================================================== */
/* Utilidades                                                             */
/* ====================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9а-я]/g, "");
const ROMANOS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
const guardar = (k, v) => { try { localStorage.setItem("wtr-" + k, JSON.stringify(v)); } catch (e) { /* sin espacio */ } };
const leer = (k, d) => { try { const v = localStorage.getItem("wtr-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };

/* ---------------------------------------------------------------- Idioma */
// Español e inglés van en i18n.js; francés, alemán y portugués (traducción automática con idiomas.py) se
// descargan solo si se eligen. Lo que no está traducido sale en inglés (y si no, en español).
const IDIOMAS = [["es", "Español"], ["en", "English"], ["fr", "Français"], ["de", "Deutsch"], ["pt", "Português"]];
const LOCALES = { es: "es-ES", en: "en-GB", fr: "fr-FR", de: "de-DE", pt: "pt-BR" };
const EXTRA = {};
async function cargarIdioma(l) {
  if (l === "es" || l === "en" || EXTRA[l]) return;
  EXTRA[l] = (await import(`./i18n-${l}.js?v=20261219a`)).default;
}
let L = IDIOMAS.some(([c]) => c === document.documentElement.lang) ? document.documentElement.lang : "es";
try { await cargarIdioma(L); } catch (e) { L = "en"; }
const locale = () => LOCALES[L] || "en-GB";
const t = (k, vars) => {
  let s = (TEXTOS[L] || EXTRA[L]?.TEXTOS)?.[k] ?? (L !== "es" ? TEXTOS.en[k] : undefined) ?? TEXTOS.es[k] ?? k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll(`{${a}}`, b);
  return s;
};
const nacion = (p) => (NAC[L] || EXTRA[L]?.NACIONES || NAC.en)[p] || NAC.en[p] || p;
/* País que usó el vehículo cuando no es el de su árbol (F-35A australiano en el árbol británico…), traducido por el navegador.
   Las variantes históricas del mismo país (Reino de Italia, RDA…) no se marcan en las tarjetas. */
const ISO_OP = {finland:"FI",hungary:"HU",south_africa:"ZA",australia:"AU",netherlands:"NL",thailand:"TH",canada:"CA",norway:"NO",romania:"RO",greece:"GR",belgium:"BE",india:"IN",indonesia:"ID",israel:"IL",switzerland:"CH",pakistan:"PK",france:"FR",argentina:"AR",malaysia:"MY",czech:"CZ",turkey:"TR",denmark:"DK",egypt:"EG",poland:"PL",new_zealand:"NZ",uae:"AE",austria:"AT",iran:"IR",syria:"SY",spain:"ES",vietnam:"VN",bangladesh:"BD",china:"CN",saudi_arabia:"SA",north_korea:"KP",colombia:"CO",portugal:"PT",brazil:"BR",philippines:"PH",serbia:"RS",cuba:"CU",kazakhstan:"KZ",venezuela:"VE",ireland:"IE",jordan:"JO",kuwait:"KW",lithuania:"LT",singapore:"SG",somalia:"SO",oman:"OM",britain:"GB",slovakia:"SK",sweden:"SE",republic_china:"TW",germany:"DE",usa:"US",japan:"JP",italy:"IT",south_vietnam:"VN"};
const ISO_ARBOL = { usa: "US", germany: "DE", britain: "GB", japan: "JP", china: "CN", italy: "IT", france: "FR", sweden: "SE", israel: "IL" };
let nombresPais = null, nombresPaisL = "";
const operador = (v) => {
  if (!v.op || v.op === v.p || !ISO_OP[v.op] || ISO_OP[v.op] === ISO_ARBOL[v.p]) return "";
  if (nombresPaisL !== L) { try { nombresPais = new Intl.DisplayNames([L], { type: "region" }); } catch (e) { nombresPais = null; } nombresPaisL = L; }
  return nombresPais?.of(ISO_OP[v.op]) || "";
};
const tipo = (s) => (L === "es" ? s : (L !== "en" && EXTRA[L]?.TIPOS?.[s]) || TIPOS_EN[s] || s);
const etiqueta = (e) => (L === "es" ? ETIQUETAS_ES[e] || e : (L !== "en" && EXTRA[L]?.ETIQUETAS?.[e]) || e);
const rol = (r) => (ROLES_I18N[L] || EXTRA[L]?.ROLES || ROLES_I18N.en)[r] || ROLES_I18N.en[r] || r;
const modoNombre = (k) => (L === "es" ? D.lineups?.modos?.[k]?.nombre : (L !== "en" && EXTRA[L]?.MODOS?.[k]) || MODOS_EN[k]) || k;
// Noticias: en español, la traducción guardada; en francés, alemán y portugués, la que hace el navegador (trNoticias)
const tituloN = (n) => (L === "es" && n.titulo_es) || (L !== "en" && n[`titulo_${L}`]) || n.titulo;
const resumenN = (n) => (L === "es" && n.titulo_es ? n.resumen_es : L !== "en" && n[`titulo_${L}`] ? n[`resumen_${L}`] : n.resumen) || "";
const num = (n) => (n == null ? "—" : new Intl.NumberFormat(locale()).format(n));
const brTxt = (b) => (b == null ? "—" : b.toFixed(1));

function haceCuanto(fecha) {
  const rtf = new Intl.RelativeTimeFormat(L, { numeric: "auto" });
  const s = (new Date(fecha) - Date.now()) / 1000;
  const a = Math.abs(s);
  if (a < 60) return t("ahora");
  if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
  return rtf.format(Math.round(s / 86400), "day");
}
function diaRelativo(iso) {
  if (!iso) return "";
  const rtf = new Intl.RelativeTimeFormat(L, { numeric: "auto" });
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const d = new Date(iso + "T00:00:00");
  const dias = Math.round((d - hoy) / 86400000);
  if (dias > -7) return rtf.format(dias, "day");
  return d.toLocaleDateString(locale(), { day: "numeric", month: "short", year: d.getFullYear() !== hoy.getFullYear() ? "numeric" : undefined });
}
const fechaLarga = (iso) => new Date(iso + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" });
function contar(el, hasta, ms = 900) {
  if (!el) return;
  if (reducido) { el.textContent = num(hasta); return; }
  const desde = Number(el.dataset.valor || 0);
  el.dataset.valor = hasta;
  const t0 = performance.now();
  const paso = (tt) => {
    const p = Math.min(1, (tt - t0) / ms);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = num(Math.round(desde + (hasta - desde) * e));
    if (p < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
async function cargarJSON(ruta, fresco = true) {
  const r = await fetch(ruta + (fresco ? `?t=${Date.now()}` : ""), { cache: fresco ? "no-store" : "default" });
  if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
  return r.json();
}

/* ====================================================================== */
/* Banderas, categorías e imágenes                                        */
/* ====================================================================== */
const BANDERAS = {
  usa: `<rect width="30" height="20" fill="#fff"/>${[0, 2, 4, 6, 8, 10, 12].map((i) => `<rect y="${i * 1.539}" width="30" height="1.539" fill="#b22234"/>`).join("")}<rect width="13" height="10.77" fill="#3c3b6e"/><g fill="#fff">${[[2, 2], [5, 2], [8, 2], [11, 2], [3.5, 4.5], [6.5, 4.5], [9.5, 4.5], [2, 7], [5, 7], [8, 7], [11, 7]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".6"/>`).join("")}</g>`,
  germany: `<rect width="30" height="6.67" fill="#000"/><rect y="6.67" width="30" height="6.67" fill="#dd0000"/><rect y="13.33" width="30" height="6.67" fill="#ffce00"/>`,
  ussr: `<rect width="30" height="20" fill="#cc0000"/><path d="M5 2.6l.7 2 2.1.1-1.7 1.3.6 2-1.7-1.2-1.7 1.2.6-2-1.7-1.3 2.1-.1z" fill="#ffd900"/>`,
  britain: `<rect width="30" height="20" fill="#012169"/><path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="3.4"/>`,
  japan: `<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>`,
  china: `<rect width="30" height="20" fill="#de2910"/><path d="M5 2.5l1 3 3.2 0-2.6 1.9 1 3-2.6-1.9-2.6 1.9 1-3L.8 5.5 4 5.5z" fill="#ffde00"/>`,
  italy: `<rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce2b37"/>`,
  france: `<rect width="10" height="20" fill="#0055a4"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ef4135"/>`,
  sweden: `<rect width="30" height="20" fill="#006aa7"/><rect x="9" width="4" height="20" fill="#fecc00"/><rect y="8" width="30" height="4" fill="#fecc00"/>`,
  israel: `<rect width="30" height="20" fill="#fff"/><rect y="2.2" width="30" height="2.6" fill="#0038b8"/><rect y="15.2" width="30" height="2.6" fill="#0038b8"/><g fill="none" stroke="#0038b8" stroke-width=".9"><path d="M15 6.2l3.3 5.7h-6.6z"/><path d="M15 13.8l3.3-5.7h-6.6z"/></g>`,
};
const PAISES = Object.keys(BANDERAS);
const bandera = (p) => `<span class="bandera" title="${esc(nacion(p))}"><svg viewBox="0 0 30 20" preserveAspectRatio="none">${BANDERAS[p] || '<rect width="30" height="20" fill="#666"/>'}</svg></span>`;
const CATEGORIAS = ["todas", "tierra", "aviacion", "helicopteros", "costera", "flota"];
const OBTENCION = ["arbol", "premium", "escuadron", "evento"];
const MODOS_BR = ["AB", "RB", "SB"];
const SILUETAS = {
  tierra: '<path d="M3 15h18l-2 4H5l-2-4Zm3-1 1-4h8l2 4M11 10V7h2l7-1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  aviacion: '<path d="M2 13l8-2 2-7h1l1 7 8 2v1l-8 .5-.5 4 2.5 1.5v1l-4-1-4 1v-1l2.5-1.5-.5-4L2 14z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>',
  helicopteros: '<path d="M3 5h16M11 5v3M6 8h8a4 4 0 0 1 4 4v1H9a3 3 0 0 1-3-3V8Zm12 4h3M8 17h9M10 13v4M15 13v4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  costera: '<path d="M3 15h18l-3 4H6l-3-4Zm4 0 2-4h6l2 4M11 11V7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  flota: '<path d="M2 14h20l-3 5H5l-3-5Zm3 0V11h4V8h3v3h4v3M12 8V4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
};
const silueta = (c) => `<svg class="silueta" viewBox="0 0 24 24">${SILUETAS[c] || SILUETAS.tierra}</svg>`;
const siluetaImg = (c) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -4 36 32" color="#8a94a6" opacity=".6">${SILUETAS[c] || SILUETAS.tierra}</svg>`)}`;
// Entrada por el enlace de una ficha (o del comparador): la lista que queda detrás baja sus fotos sin prisa
// (y no se ve hasta cerrarla: index.html le pone la clase «entrada-ficha»)
let entradaFicha = /^#(vehiculo|comparar)\//.test(location.hash);
function finEntradaFicha() { entradaFicha = false; document.documentElement.classList.remove("entrada-ficha"); }
const fotoGrande = (id) => `https://static.encyclopedia.warthunder.com/images/${encodeURIComponent(id.toLowerCase())}.png`;
// Foto de un vehículo: en tarjetas y listas, la miniatura WebP de 320 px (miniaturas.py, ~9 KB en vez de ~90 KB);
// en la ficha y el comparador (grande = true), la foto de la enciclopedia. Sin foto (fo 0): la silueta de su tipo.
const imgVehiculo = (id, grande = false) => {
  const v = D.porId?.get(id);
  if (v?.fo === 0) return siluetaImg(v.c);
  if (grande || !v || v.fo === 2 || !D.huellaVeh) return fotoGrande(id);
  return `datos/mini/${encodeURIComponent(id.toLowerCase())}.webp`;
};

document.addEventListener("load", (e) => { if (e.target.tagName === "IMG") e.target.classList.add("cargada"); }, true);
// «Saltar al contenido» (teclado): lleva el foco al contenido sin cambiar la dirección (#app no es un apartado)
document.querySelector(".saltar")?.addEventListener("click", (e) => { e.preventDefault(); document.getElementById("app").focus(); });
document.addEventListener("error", (e) => {
  const img = e.target;
  if (img.tagName !== "IMG") return;
  if (img.dataset.alt && img.src !== img.dataset.alt) { img.src = img.dataset.alt; return; }
  const mini = img.src.match(/\/datos\/mini\/([^/?#]+)\.webp/);
  if (mini) { img.src = fotoGrande(decodeURIComponent(mini[1])); return; } // miniatura que aún no está: la foto grande
  const m = img.src.match(/static\.encyclopedia\.warthunder\.com\/images\/([^/?#]+)\.png/);
  if (m) {
    // Imagen de vehículo que no existe (variantes de evento como «ah_1f_event»): primero la del vehículo base y,
    // si tampoco hay, la silueta de su tipo en lugar de un hueco
    const id = decodeURIComponent(m[1]);
    const base = id.replace(/_(event|killstreak|race|tutorial|ny|nw|prem(ium)?|[a-z]{2,3}_event)$/, "");
    if (base !== id && !img.dataset.base) { img.dataset.base = "1"; img.src = fotoGrande(base); return; }
    const v = D.porId.get(id) || D.vehiculos?.find((x) => x.id.toLowerCase() === id);
    img.classList.add("sin-img", "cargada");
    img.src = siluetaImg(v?.c);
    return;
  }
  img.style.visibility = "hidden";
}, true);

/* ====================================================================== */
/* Animaciones comunes                                                    */
/* ====================================================================== */
const observadorRevela = "IntersectionObserver" in window ? new IntersectionObserver((ents) => {
  for (const e of ents) if (e.isIntersecting) { e.target.classList.add("visto"); observadorRevela.unobserve(e.target); }
}, { rootMargin: "0px 0px -40px 0px" }) : null;
function revelar(raiz) {
  $$(".revela:not(.visto)", raiz).forEach((el) => (observadorRevela ? observadorRevela.observe(el) : el.classList.add("visto")));
}

document.addEventListener("pointerdown", (e) => {
  const b = e.target.closest(".boton, .chip, .segmentos button, .lu-v, .mini");
  if (!b || reducido) return;
  const r = b.getBoundingClientRect();
  const s = Math.max(r.width, r.height);
  const o = document.createElement("span");
  o.className = "onda";
  o.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
  if (getComputedStyle(b).position === "static") b.style.position = "relative";
  b.style.overflow = "hidden";
  b.appendChild(o);
  setTimeout(() => o.remove(), 650);
});

/* La pastilla de las pestañas se coloca en el siguiente fotograma y todas a la vez: primero se mide todo y después
   se escribe. Medir una barra, escribir y medir la siguiente obligaba a recalcular la página entera cada vez
   (era lo que más bloqueaba el móvil al entrar). Las barras ocultas se colocan al mostrarse (irA, plegables). */
const pastillasPend = new Set();
let pastillaRaf = 0;
function moverPastilla(cont) {
  if (!cont) return;
  pastillasPend.add(cont);
  if (!pastillaRaf) pastillaRaf = requestAnimationFrame(colocarPastillas);
}
function colocarPastillas() {
  pastillaRaf = 0;
  const lista = [...pastillasPend].filter((c) => c.isConnected);
  pastillasPend.clear();
  const medidas = lista.map((cont) => {
    const a = $("button.activo", cont);
    if (!a) return [cont, 0];
    return [cont, a.offsetParent ? [a.offsetWidth, a.offsetLeft] : null];
  });
  for (const [cont, m] of medidas) {
    if (m === null) continue; // oculta: sin medidas todavía
    let p = $(".pastilla", cont);
    if (!p) { p = document.createElement("span"); p.className = "pastilla"; cont.prepend(p); }
    if (!m) { p.style.width = "0"; continue; }
    p.style.width = m[0] + "px";
    p.style.transform = `translateX(${m[1] - 4 + (cont.classList.contains("mini") ? 1 : 0)}px)`;
  }
}
/* Listas de sugerencias (datalist) con miles de vehículos: se rellenan al tocar su buscador, no al pintar.
   Los módulos registran el contenido con window.__dlGen.set(id, () => html) y ponen el <datalist> vacío. */
window.__dlGen ||= new Map();
document.addEventListener("focusin", (e) => {
  const id = e.target.matches?.("input[list]") && e.target.getAttribute("list");
  const dl = id && document.getElementById(id);
  const gen = id && window.__dlGen.get(id);
  if (dl && gen && !dl.childElementCount) dl.innerHTML = gen();
});
// Pestañas: [valor, contenido, número opcional, nombre para lectores de pantalla si el contenido es solo un icono]
function segmentos(cont, opciones, actual, alCambiar) {
  cont.setAttribute("role", "tablist");
  cont.innerHTML = opciones.map(([v, txt, n, nombre]) => { const on = String(v) === String(actual); return `<button role="tab" aria-selected="${on}" data-v="${esc(v)}" class="${on ? "activo" : ""}"${nombre ? ` aria-label="${esc(nombre)}" title="${esc(nombre)}"` : ""}>${txt}${n != null ? ` <span class="n">${num(n)}</span>` : ""}</button>`; }).join("");
  moverPastilla(cont);
  cont.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || b.classList.contains("activo")) return;
    $$("button", cont).forEach((x) => { x.classList.toggle("activo", x === b); x.setAttribute("aria-selected", x === b); });
    moverPastilla(cont);
    alCambiar(b.dataset.v);
  };
}
/* Marca las barras que se desplazan de lado para mostrar un degradado en el borde */
const BARRAS_DESPL = "#her-seg, #mio-seg, #tienda-seg, #subnav, #nov-seg, #prev-cats, #prev-estados, #par-cats, #arm-modo, #sim-modo, #arm-clases, #lu-modos, #veh-categorias, #noticias-etiquetas, #lu-naciones, #lu-variantes, #prox-filtros";
function marcarDesborde(el) {
  if (!el) return;
  const hay = el.scrollWidth > el.clientWidth + 2;
  el.classList.toggle("desborda-der", hay && el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  el.classList.toggle("desborda-izq", hay && el.scrollLeft > 4);
}
document.addEventListener("scroll", (e) => { if (e.target.matches?.(BARRAS_DESPL)) marcarDesborde(e.target); }, true);
let tDesborde;
new MutationObserver(() => { clearTimeout(tDesborde); tDesborde = setTimeout(() => $$(BARRAS_DESPL).forEach(marcarDesborde), 120); }).observe(document.body, { childList: true, subtree: true });
window.addEventListener("resize", () => { $$(".segmentos").forEach(moverPastilla); moverIndicador(); $$(BARRAS_DESPL).forEach(marcarDesborde); });
// Si un apartado del menú cambia de ancho (avisos, idioma, fuentes que cargan tarde) la pastilla se recoloca
if ("ResizeObserver" in window) { const roNav = new ResizeObserver(() => moverIndicador()); $$(".nav a").forEach((a) => roNav.observe(a)); }

/* ====================================================================== */
/* Sin conexión                                                           */
/* ====================================================================== */
/* Sin red se ve la última copia guardada (sw.js) y una pastilla lo dice, con la hora de esos datos */
function marcarRed() {
  let el = $("#sin-red");
  if (navigator.onLine) { el?.remove(); return; }
  if (!el) {
    el = document.createElement("div");
    el.id = "sin-red";
    el.setAttribute("role", "status");
    if (el.showPopover) el.popover = "manual"; // capa superior: así también se ve con una ficha abierta
    document.body.appendChild(el);
  }
  if (el.showPopover) { if (el.matches(":popover-open")) el.hidePopover(); el.showPopover(); }
  el.innerHTML = `<svg><use href="#i-reloj"/></svg><b>${esc(t("red.sin"))}</b>${D.actualizado ? `<span> · ${esc(t("red.datos", { t: haceCuanto(D.actualizado) }))}</span>` : ""}`;
}
window.addEventListener("offline", marcarRed);
window.addEventListener("online", () => { marcarRed(); aviso(esc(t("red.vuelta")), { icono: "i-check", ms: 4000 }); });

/* Favoritos para ver sin conexión: con buena conexión y en reposo se bajan (con prioridad baja) sus fotos y
   los datos de sus fichas, y el service worker los guarda. Una vez al día o cuando cambian los favoritos. */
async function guardarSinConexion() {
  const cx = navigator.connection;
  if (!navigator.onLine || !navigator.serviceWorker?.controller || cx?.saveData || /(^|-)2g$/.test(cx?.effectiveType || "")) return;
  const favs = [...Veh.favoritos].filter((id) => D.porId.has(id)).sort().slice(0, 60);
  if (!favs.length) return;
  const firma = `${new Date().toISOString().slice(0, 10)}|${favs.join(",")}`;
  if (localStorage.getItem("wtr-sinred") === firma) return;
  const urls = new Set(["datos/historial_br.json", "datos/historial_v.json", "datos/resumen.json", "datos/rangos.json"]);
  for (const id of favs) {
    urls.add(`datos/armamento/${trozoDe(id)}.json`);
    urls.add(`datos/extra/${trozoDe(id)}.json`);
    const v = D.porId.get(id);
    if (v.fo !== 0) { urls.add(imgVehiculo(id)); urls.add(fotoGrande(id)); }
  }
  const cola = [...new Set(urls)];
  const uno = async () => {
    for (let u; (u = cola.shift()); ) {
      const fuera = /^https?:/.test(u) && !u.startsWith(location.origin);
      await fetch(u, { priority: "low", ...(fuera ? { mode: "no-cors" } : {}) }).catch(() => {});
    }
  };
  await Promise.all([uno(), uno(), uno()]);
  localStorage.setItem("wtr-sinred", firma);
}

function aviso(html, { icono = "i-noticias", accion, ms = 6000 } = {}) {
  const el = document.createElement("div");
  el.className = "aviso";
  el.innerHTML = `<span class="icono"><svg><use href="#${icono}"/></svg></span><span>${html}</span>${accion ? `<button class="boton primario">${esc(accion.texto)}</button>` : ""}`;
  $("#avisos").appendChild(el);
  const cerrar = () => { el.classList.add("sale"); setTimeout(() => el.remove(), 350); };
  if (accion) $("button", el).onclick = () => { accion.fn(); cerrar(); };
  setTimeout(cerrar, ms);
}

/* ====================================================================== */
/* Tema claro / oscuro                                                    */
/* ====================================================================== */
$("#cambiar-tema").addEventListener("click", (e) => {
  const nuevo = document.documentElement.dataset.tema === "oscuro" ? "claro" : "oscuro";
  const aplicar = () => { document.documentElement.dataset.tema = nuevo; localStorage.setItem("wtr-tema", nuevo); };
  if (!document.startViewTransition || reducido) { aplicar(); return; }
  const x = e.clientX || innerWidth - 40, y = e.clientY || 30;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(aplicar).ready.then(() => {
    document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 650, easing: "cubic-bezier(.22,.8,.24,1)", pseudoElement: "::view-transition-new(root)" });
  });
});

/* ====================================================================== */
/* Estado global                                                          */
/* ====================================================================== */
const D = { noticias: [], vehiculos: [], porId: new Map(), proximos: null, lineups: null, versionVeh: "", actualizado: null };

/* ====================================================================== */
/* Navegación                                                             */
/* ====================================================================== */
const VISTAS = ["noticias", "vehiculos", "armamento", "proximos", "lineups", "simulador", "mapas", "mio", "tienda", "herramientas", "guia"];
/* Menú de 5 apartados: cada uno agrupa vistas que se eligen con la barra de debajo del menú */
const GRUPOS = { noticias: ["noticias", "proximos"], vehiculos: ["vehiculos", "armamento", "tienda"], lineups: ["lineups", "simulador", "mapas"], mio: ["mio"], herramientas: ["herramientas"] };
const GRUPO_DE = Object.fromEntries(Object.entries(GRUPOS).flatMap(([g, vs]) => vs.map((v) => [v, g])));
const CLAVE_VISTA = { noticias: "nav.noticias", vehiculos: "nav.vehiculos", proximos: "nav.proximos", lineups: "nav.lineups", simulador: "nav.simulador", armamento: "nav.armamento", herramientas: "nav.herramientas", mapas: "nav.mapas", mio: "nav.mio", tienda: "nav.tienda", guia: "ayuda.titulo" };
function pintarSubnav() {
  const el = $("#subnav"), g = GRUPOS[GRUPO_DE[vistaActual]];
  if (!el) return;
  el.hidden = !g || g.length < 2;
  if (el.hidden) return;
  segmentos(el, g.map((v) => [v, t(CLAVE_VISTA[v])]), vistaActual, (v) => { location.hash = `#${v}`; });
}
let vistaActual = null;
function moverIndicador() {
  const a = $(".nav a.activo");
  const ind = $(".nav-indicador");
  if (ind) ind.style.opacity = a ? "" : "0"; // en la guía no hay apartado activo: sin pastilla debajo de otro
  if (!a || !ind) return;
  ind.style.width = a.offsetWidth + "px";
  ind.style.transform = `translateX(${a.offsetLeft}px)`;
}
function tituloVista() {
  const k = CLAVE_VISTA[vistaActual] || "nav.noticias";
  document.title = `${t(k)} · SpapeWT`;
}
/* Al salir de una vista pesada se vacía lo que se vuelve a pintar al entrar: así la página no acumula decenas de
   miles de elementos ocultos después de recorrer la web. Los filtros y pestañas elegidos se conservan. */
const VACIAR_AL_SALIR = { herramientas: ["#her-cont"], mio: ["#mio-cont"], tienda: ["#tienda-cont"], simulador: ["#sim-lista", "#sim-calendario"] };
function vaciarVista(v) {
  for (const sel of VACIAR_AL_SALIR[v] || []) { const el = $(sel); if (el) el.replaceChildren(); }
}
function irA() {
  const [vista, param] = decodeURIComponent(location.hash.slice(1)).split("/");
  if (location.hash === "#herramientas/mapas") { history.replaceState(null, "", "#mapas"); return irA(); } // enlace antiguo
  if (vista === "herramientas" && param === "ge") { history.replaceState(null, "", "#tienda/ge"); return irA(); } // los precios en GE están ahora en la Tienda
  if (vista === "herramientas" && SEG_MIO.includes(param)) { history.replaceState(null, "", `#mio/${param}`); return irA(); } // garaje, estadísticas, medallas y Adivina están ahora en «Lo mío»
  const ruta = decodeURIComponent(location.hash.slice(1));
  const resto = ruta.slice(vista.length + 1);
  const ENMODAL = ["noticia", "vehiculo", "comparar", "lineup", "estado", "resumen", "mapa"];
  const v = VISTAS.includes(vista) ? vista : vista === "noticia" ? "noticias" : vista === "vehiculo" || vista === "comparar" ? "vehiculos" : vista === "lineup" ? "lineups" : vista === "estado" || vista === "resumen" ? vistaActual || "noticias" : vista === "mapa" ? vistaActual || "mapas" : "noticias";
  if (modal.open && !ENMODAL.includes(vista)) { hashAntesModal = null; cerrarModal(); }
  if (v !== vistaActual) {
    vaciarVista(vistaActual);
    vistaActual = v;
    $$(".vista").forEach((s) => (s.hidden = s.dataset.vista !== v));
    $$(".nav a").forEach((a) => a.classList.toggle("activo", a.dataset.vista === GRUPO_DE[v]));
    moverIndicador();
    pintarSubnav();
    const sec = $(`#vista-${v}`);
    sec.style.animation = "none"; void sec.offsetWidth; sec.style.animation = "";
    window.scrollTo({ top: 0, behavior: reducido ? "auto" : "smooth" });
    requestAnimationFrame(() => { $$(".segmentos", sec).forEach(moverPastilla); revelar(sec); });
    tituloVista();
    if (v === "vehiculos") Veh.iniciar();
    if (v === "lineups") Lu.iniciar();
    if (v === "simulador") Sim.iniciar();
    if (v === "armamento") Arm.iniciar();
    if (v === "herramientas") { if (SEG_HER.includes(param)) Her.seg = param; Her.iniciar(); }
    if (v === "mio") { if (SEG_MIO.includes(param)) Her.segMio = param; Her.iniciar(); }
    if (v === "tienda") { if (SEG_TIENDA.includes(param)) Her.segTienda = param; Her.iniciar(); }
    if (v === "guia") pintarGuia_();
    if (v === "mapas") Veh.esperar().then(() => Mapas.iniciar());
  } else if (v === "herramientas" && SEG_HER.includes(param) && param !== Her.seg) { Her.seg = param; Her.mostrar(); }
  else if (v === "mio" && SEG_MIO.includes(param) && param !== Her.segMio) { Her.segMio = param; Her.mostrar(); }
  else if (v === "tienda" && SEG_TIENDA.includes(param) && param !== Her.segTienda) { Her.segTienda = param; Her.mostrar(); }
  if (vista === "noticia" && param) abrirNoticia(Number(param), false);
  if (vista === "vehiculo" && param) Veh.esperar().then(() => abrirVehiculo(param, false));
  if (vista === "comparar" && param) Veh.esperar().then(() => {
    const ids = param.split(",").filter((id) => D.porId.has(id)).slice(0, 3);
    if (ids.length > 1) { Cmp.ids = ids; Cmp.guardar(); abrirComparador(); }
  });
  if (vista === "lineup" && resto) Veh.esperar().then(esperarLineups).then(() => abrirLineupCompartida(resto));
  if (vista === "estado") abrirEstado();
  if (vista === "resumen") Veh.esperar().then(() => abrirResumen());
  if (vista === "mapa" && resto) { const [c, id] = resto.split("/"); abrirMapa(c, id, false); }
  if (vista === "vehiculos" && resto) Veh.esperar().then(() => {
    Veh.f = enlaceAFiltros(resto);
    if (Veh.montado) Veh.sincronizar(); else Veh.iniciar();
    history.replaceState(null, "", "#vehiculos");
  });
  if (vista === "proximos") {
    const seg = ["parches", "ocultos", "eventos", "previstos", "tendencias"].includes(param) ? param : "proximos";
    if (seg !== Nov.seg || !param) { Nov.seg = seg; if (Nov.listo) Nov.mostrar(); }
  }
}
/* Las lineups (9 KB) se piden al entrar en Lineups, Partida rápida o un enlace de lineup, o con el navegador libre */
let promLineups = null;
const cargarLineups = () => (promLineups ||= cargarJSON("datos/lineups.json").then((d) => (D.lineups = d)).catch(() => (D.lineups = { modos: {}, lineups: [] })));
const esperarLineups = () => cargarLineups();
window.addEventListener("hashchange", irA);
/* Ko-fi: en cuanto bajas, el botón se reduce al icono para no tapar lo que lees */
{
  let kofiT = 0;
  const kofi = () => { const k = document.getElementById("kofi-float"); if (k) k.classList.toggle("mini", window.scrollY > 240); };
  window.addEventListener("scroll", () => { if (!kofiT) kofiT = requestAnimationFrame(() => { kofiT = 0; kofi(); }); }, { passive: true });
}

/* ====================================================================== */
/* Modal                                                                  */
/* ====================================================================== */
const modal = $("#modal");
let hashAntesModal = null;
function abrirModal(html, { estrecha = false, hash } = {}) {
  $("#modal-contenido").innerHTML = html;
  $(".modal-caja", modal).classList.toggle("estrecha", estrecha);
  $(".modal-caja", modal).scrollTop = 0;
  if (!modal.open) {
    modal.classList.remove("cerrando");
    modal.showModal();
    if (!navigator.onLine) marcarRed(); // la pastilla «Sin conexión», por encima de la ventana
    document.body.style.overflow = "hidden";
  } else {
    const caja = $(".modal-caja", modal);
    caja.style.animation = "none"; void caja.offsetWidth; caja.style.animation = "";
  }
  if (hash) {
    if (hashAntesModal == null) hashAntesModal = `#${vistaActual}`;
    history.replaceState(null, "", hash);
  }
  revelar(modal);
}
function cerrarModal() {
  if (!modal.open) return;
  finEntradaFicha();
  modal.classList.add("cerrando");
  setTimeout(() => {
    modal.close(); modal.classList.remove("cerrando"); document.body.style.overflow = "";
    $$("video", modal).forEach((v) => v.pause());
  }, reducido ? 0 : 240);
  if (hashAntesModal != null) { history.replaceState(null, "", hashAntesModal); hashAntesModal = null; }
}
modal.addEventListener("cancel", (e) => { e.preventDefault(); cerrarModal(); });
modal.addEventListener("click", (e) => { if (e.target === modal || e.target.closest("[data-cerrar]")) cerrarModal(); });

/* ====================================================================== */
/* NOTICIAS                                                               */
/* ====================================================================== */
const News = { etiqueta: "Todas", anio: "", texto: "", vistoHasta: leer("visto", 0), lista: [], pintadas: 0, POR: 24 };
/* Archivo: las noticias que ya no están en noticias.json (solo tiene las primeras páginas) se piden por años
   (datos/noticias-archivo/<año>.json) a medida que se baja, o todas de golpe al buscar */
const Archivo = { indice: null, cargados: new Set(), cargando: null, lista: [] };
/* Sin «anio»: el año siguiente que falta (o todos con «todo»); con «anio»: solo ese año (salto con el selector) */
async function cargarArchivo(todo = false, anio = null) {
  while (Archivo.cargando) await Archivo.cargando;
  Archivo.cargando = (async () => {
    try {
      if (!Archivo.indice) Archivo.indice = await cargarJSON("datos/noticias-archivo/indice.json");
      const faltan = (Archivo.indice.anios || []).map((x) => x.anio).filter((a) => !Archivo.cargados.has(a));
      for (const a of anio != null ? faltan.filter((x) => x === anio) : todo ? faltan : faltan.slice(0, 1)) {
        const d = await cargarJSON(`datos/noticias-archivo/${a}.json`);
        Archivo.cargados.add(a);
        Archivo.lista.push(...(d.noticias || []).map((n) => ({ ...n, archivo: true })));
      }
      Archivo.lista.sort((a, b) => b.fecha.localeCompare(a.fecha) || Number(b.id) - Number(a.id));
    } catch (e) { if (!Archivo.indice) Archivo.indice = { anios: [] }; }
    finally { Archivo.cargando = null; }
  })();
  return Archivo.cargando;
}
const archivoCompleto = () => !!Archivo.indice && (Archivo.indice.anios || []).every((x) => Archivo.cargados.has(x.anio));
/* ¿Queda algo del archivo por pedir? Con un año elegido, solo cuenta ese año */
const faltaArchivo = () => !News.anio ? !archivoCompleto()
  : !Archivo.indice || (Archivo.indice.anios || []).some((x) => String(x.anio) === News.anio && !Archivo.cargados.has(x.anio));
/* Años ya cargados sin huecos desde el más nuevo: los de un salto (p. ej. 2018) no se mezclan en «Todos los años»
   hasta que se llega a ellos bajando, para que el orden sea siempre de la más nueva a la más antigua */
function aniosSeguidos() {
  const s = new Set();
  for (const x of Archivo.indice?.anios || []) { if (!Archivo.cargados.has(x.anio)) break; s.add(x.anio); }
  return s;
}
function todasNoticias() {
  if (!Archivo.lista.length) return D.noticias;
  const ids = new Set(D.noticias.map((n) => String(n.id)));
  const seg = aniosSeguidos();
  return [...D.noticias, ...Archivo.lista.filter((n) => !ids.has(String(n.id)) && (seg.has(Number(n.fecha.slice(0, 4))) || (News.anio && n.fecha.startsWith(News.anio))))];
}
const imagenGrande = (u) => u.replace(/_thumbs\/\d+x\d+\//, "").replace(/_\d+x\d+_[0-9a-f]{32}(\.\w+)$/, "$1");

function tarjetaNoticia(n, i, animar = true) {
  const nueva = n.id > News.vistoHasta && News.vistoHasta > 0;
  return `<button class="noticia${animar ? " revela" : ""}" style="--i:${i % 9}" data-id="${n.id}">
    <div class="noticia-img">${n.imagen ? `<img src="${esc(n.imagen)}" alt="" loading="lazy">` : ""}
      <span class="etiqueta" data-e="${esc(n.etiqueta)}">${esc(etiqueta(n.etiqueta))}</span>
      ${n.fijada ? `<span class="fijada" title="${esc(t("not.fijada"))}"><svg><use href="#i-pin"/></svg></span>` : ""}</div>
    <div class="noticia-cuerpo">
      <h3>${esc(tituloN(n))}</h3>
      ${resumenN(n) ? `<p>${esc(resumenN(n))}</p>` : ""}
      <div class="meta">${n.directo ? `<span class="nuevo">${t("not.recien")}</span>` : nueva ? `<span class="nuevo">${t("not.nuevo")}</span>` : ""}<span>${esc(diaRelativo(n.fecha))}</span>${n.comentarios ? `<span><svg><use href="#i-comentario"/></svg>${num(n.comentarios)}</span>` : ""}</div>
    </div></button>`;
}

/* Botones de categoría: cuentan todas las noticias (las recientes y el archivo entero, aunque aún no se
   haya cargado: el índice del archivo trae cuántas hay de cada una) */
function pintarEtiquetas() {
  const cuenta = {};
  const ids = new Set(D.noticias.map((n) => String(n.id)));
  D.noticias.forEach((n) => (cuenta[n.etiqueta] = (cuenta[n.etiqueta] || 0) + 1));
  if (Archivo.indice?.etiquetas) Object.entries(Archivo.indice.etiquetas).forEach(([e, k]) => (cuenta[e] = (cuenta[e] || 0) + k));
  else Archivo.lista.forEach((n) => { if (!ids.has(String(n.id))) cuenta[n.etiqueta] = (cuenta[n.etiqueta] || 0) + 1; });
  const total = Object.values(cuenta).reduce((a, b) => a + b, 0);
  const etqs = ["Todas", ...Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])];
  pintarAnios();
  $("#noticias-etiquetas").innerHTML = etqs.map((e, i) => `<button class="chip ${e === News.etiqueta ? "activo" : ""}" style="--i:${i}" data-e="${esc(e)}">${e === "Todas" ? t("not.todas") : esc(etiqueta(e))} <span class="n">${num(e === "Todas" ? total : cuenta[e])}</span></button>`).join("");
  if (!Archivo.indice && !Archivo.cargando && !Archivo.pideIndice) {
    Archivo.pideIndice = cargarJSON("datos/noticias-archivo/indice.json").then((d) => { if (!Archivo.indice) Archivo.indice = d; pintarEtiquetas(); pintarFinNoticias(); }, () => {});
  }
}
function pintarAnios() {
  const sel = $("#noticias-anio");
  if (!sel) return;
  const cuenta = {};
  const ids = new Set(D.noticias.map((n) => String(n.id)));
  (Archivo.indice?.anios || []).forEach((x) => (cuenta[x.anio] = x.n));
  D.noticias.forEach((n) => { const a = Number(String(n.fecha).slice(0, 4)); if (a && !(Archivo.indice?.anios || []).some((x) => x.anio === a)) cuenta[a] = (cuenta[a] || 0) + 1; });
  const anios = Object.keys(cuenta).map(Number).sort((a, b) => b - a);
  const html = `<option value="">${t("not.anios")}</option>` + anios.map((a) => `<option value="${a}" ${String(a) === News.anio ? "selected" : ""}>${a} · ${num(cuenta[a])}</option>`).join("");
  if (sel.dataset.html !== html) { sel.innerHTML = html; sel.dataset.html = html; }
  sel.value = News.anio;
}
function pintarNoticias(recientes = new Set()) {
  if (L !== "es" && L !== "en") { for (const n of D.noticias) if (!n[`titulo_${L}`]) { setTimeout(traducirNoticias, 0); break; } }
  const lista = todasNoticias().filter(filtroNoticia);
  pintarEtiquetas();

  const [primera, ...resto] = lista;
  const dest = $("#noticias-destacada");
  if (!primera) {
    dest.innerHTML = `<div class="vacio"><svg><use href="#i-radar"/></svg><p>${t("not.vacio")}</p></div>`;
    $("#noticias-lista").innerHTML = "";
    News.lista = []; News.pintadas = 0; pintarFinNoticias();
    return;
  }
  const nueva = primera.id > News.vistoHasta && News.vistoHasta > 0;
  dest.innerHTML = `<article class="destacada revela ${recientes.has(primera.id) ? "recien" : ""}" data-id="${primera.id}" tabindex="0">
    <div class="destacada-img">${primera.imagen ? `<img src="${esc(imagenGrande(primera.imagen))}" data-alt="${esc(primera.imagen)}" alt="" ${vistaActual === "noticias" ? `fetchpriority="high"` : `loading="lazy"`} decoding="async">` : ""}</div>
    <div class="destacada-texto">
      <div class="meta"><span class="etiqueta" data-e="${esc(primera.etiqueta)}">${esc(etiqueta(primera.etiqueta))}</span>${primera.directo ? `<span class="nuevo">${t("not.recien")}</span>` : nueva ? `<span class="nuevo">${t("not.nuevo")}</span>` : ""}<span>${esc(diaRelativo(primera.fecha))}</span></div>
      <h2>${esc(tituloN(primera))}</h2>
      <p>${esc(resumenN(primera))}</p>
      <span class="leer">${t("not.leer")} <svg><use href="#i-flecha"/></svg></span>
    </div></article>`;
  // Se pintan por tandas de 24 (las mismas que había, como mínimo) y el resto al bajar. Las tandas que ya se
  // habían vaciado por estar lejos se dejan vacías con su altura (no se vuelven a crear cientos de tarjetas)
  const vacias = new Set($$("#noticias-lista .not-tanda.vacia").map((x) => Number(x.dataset.t)));
  News.lista = resto;
  News.pintadas = Math.min(resto.length, Math.max(News.POR, News.pintadas));
  Tandas.obs?.disconnect();
  const nT = Math.ceil(News.pintadas / News.POR);
  $("#noticias-lista").innerHTML = Array.from({ length: nT }, (_, k) => htmlTanda(k, !vacias.has(k))).join("");
  $$("#noticias-lista .not-tanda").forEach((x) => Tandas.obs?.observe(x));
  pintarFinNoticias();
  recientes.forEach((id) => $(`.noticia[data-id="${id}"]`)?.classList.add("recien"));
  revelar($("#vista-noticias"));
}

/* Tandas de noticias: la lista se pinta en bloques de 24. Los que quedan lejos de la pantalla (más de ~2
   pantallas) se vacían y guardan su altura, y se vuelven a pintar al acercarse. Antes se quedaban todas las
   tarjetas y sus fotos en la página: tras bajar un rato había casi mil fotos en memoria y cada tanda nueva
   costaba más (el móvil se bloqueaba). */
const Tandas = {
  alturas: new Map(),
  obs: "IntersectionObserver" in window ? new IntersectionObserver((ents) => {
    for (const e of ents) {
      const el = e.target, k = Number(el.dataset.t);
      if (!e.isIntersecting && !el.classList.contains("vacia") && e.boundingClientRect.height > 0) {
        Tandas.alturas.set(k, e.boundingClientRect.height);
        el.style.height = `${e.boundingClientRect.height}px`;
        el.classList.add("vacia");
        el.innerHTML = "";
      } else if (e.isIntersecting && el.classList.contains("vacia")) {
        el.innerHTML = News.lista.slice(k * News.POR, (k + 1) * News.POR).map((n, i) => tarjetaNoticia(n, i, false)).join("");
        el.classList.remove("vacia");
        el.style.height = "";
      }
    }
  }, { rootMargin: "1600px 0px" }) : null,
};
function htmlTanda(k, llena = true) {
  const items = News.lista.slice(k * News.POR, (k + 1) * News.POR);
  if (!items.length) return "";
  if (!llena && Tandas.alturas.has(k)) return `<div class="rejilla-noticias not-tanda vacia" data-t="${k}" data-n="${items.length}" style="height:${Tandas.alturas.get(k)}px"></div>`;
  return `<div class="rejilla-noticias not-tanda" data-t="${k}" data-n="${items.length}">${items.map((n, i) => tarjetaNoticia(n, i)).join("")}</div>`;
}
const filtroNoticia = (n) => (News.etiqueta === "Todas" || n.etiqueta === News.etiqueta)
  && (!News.anio || String(n.fecha).startsWith(News.anio))
  && (!News.texto || norm(`${n.titulo} ${n.resumen} ${n.titulo_es || ""} ${n.resumen_es || ""}`).includes(News.texto));
async function masNoticias() {
  if (vistaActual !== "noticias" || !D.noticias.length || Archivo.cargando) return;
  if (News.pintadas < News.lista.length) {
    const cont = $("#noticias-lista");
    const ult = $("#noticias-lista > .not-tanda:last-child");
    // La última tanda estaba a medias (se acababa la lista) y ahora hay más: se completa en su sitio
    if (ult && Number(ult.dataset.n) < News.POR && !ult.classList.contains("vacia")) {
      const k = Number(ult.dataset.t);
      ult.insertAdjacentHTML("afterend", htmlTanda(k));
      ult.remove();
    } else {
      cont.insertAdjacentHTML("beforeend", htmlTanda(cont.querySelectorAll(":scope > .not-tanda").length));
    }
    const nueva = $("#noticias-lista > .not-tanda:last-child");
    if (nueva) Tandas.obs?.observe(nueva);
    News.pintadas = Math.min(News.lista.length, (Number(nueva?.dataset.t) + 1) * News.POR);
    revelar(nueva || cont);
    pintarFinNoticias();
  } else if (faltaArchivo()) {
    // Otro año del archivo: lo nuevo es siempre más antiguo, así que va al final sin repintar lo que ya hay
    pintarFinNoticias(true);
    const antes = Archivo.cargados.size;
    await cargarArchivo(false, News.anio ? Number(News.anio) : null);
    if (Archivo.cargados.size === antes) { pintarFinNoticias(); return; } // no ha llegado (sin conexión…): queda el botón para reintentar
    if (!$("#noticias-destacada .destacada")) { pintarNoticias(); }
    else {
      News.lista = todasNoticias().filter(filtroNoticia).slice(1);
      pintarFinNoticias();
      pintarEtiquetas();
    }
  } else return;
  // Si la pantalla es alta y el final sigue a la vista, otra tanda
  requestAnimationFrame(() => { const r = $("#noticias-fin").getBoundingClientRect(); if (r.top < innerHeight + 700 && (News.pintadas < News.lista.length || faltaArchivo())) masNoticias(); });
}
function pintarFinNoticias(cargando = false) {
  const fin = $("#noticias-fin");
  if (!fin) return;
  const quedan = News.pintadas < News.lista.length || faltaArchivo();
  fin.innerHTML = cargando ? `<span class="girando"></span>${t("not.cargandoant")}`
    : quedan ? `<button class="boton" data-masnot>${t("not.masant")}</button>`
    : News.anio ? ($("#noticias-destacada .destacada") ? t("not.finanio", { a: News.anio }) : "")
    : News.lista.length ? (Archivo.indice?.completo ? t("not.finarchivo") : t("not.archivosigue")) : "";
}
new IntersectionObserver((ents) => { if (ents[0].isIntersecting) masNoticias(); }, { rootMargin: "700px" }).observe($("#noticias-fin"));
// Por si el observador no vuelve a avisar (el final ya estaba a la vista): también al desplazarse
let scrollNot = 0;
addEventListener("scroll", () => {
  if (vistaActual !== "noticias" || Date.now() - scrollNot < 400) return;
  scrollNot = Date.now();
  if ($("#noticias-fin").getBoundingClientRect().top < innerHeight + 700) masNoticias();
}, { passive: true });
document.addEventListener("click", (e) => { if (e.target.closest("[data-masnot]")) masNoticias(); });

$("#noticias-etiquetas").addEventListener("click", (e) => {
  const c = e.target.closest(".chip");
  if (!c) return;
  News.etiqueta = c.dataset.e;
  News.pintadas = 0; Tandas.alturas.clear();
  pintarNoticias();
});
$("#noticias-anio").addEventListener("change", async (e) => {
  News.anio = e.target.value; News.pintadas = 0; Tandas.alturas.clear();
  if (News.anio && faltaArchivo()) {
    // Mientras llega ese año, solo el aviso de carga (no un «no hay noticias»)
    $("#noticias-destacada").innerHTML = ""; $("#noticias-lista").innerHTML = ""; News.lista = [];
    pintarFinNoticias(true);
    const pedido = News.anio;
    await cargarArchivo(false, Number(pedido));
    if (News.anio !== pedido) return;
  }
  pintarNoticias();
  const ancla = $("#noticias-etiquetas");
  if (ancla.getBoundingClientRect().top < 0) ancla.scrollIntoView({ block: "start", behavior: "smooth" });
});
$("#noticias-buscar").addEventListener("input", (e) => {
  News.texto = norm(e.target.value); News.pintadas = 0; Tandas.alturas.clear();
  pintarNoticias();
  // Al buscar, también en las antiguas
  if (News.texto && !archivoCompleto()) cargarArchivo(true).then(() => pintarNoticias());
});
$("#vista-noticias").addEventListener("click", (e) => {
  const c = e.target.closest("[data-id]");
  if (c) abrirNoticia(Number(c.dataset.id));
});
$("#vista-noticias").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches(".destacada")) abrirNoticia(Number(e.target.dataset.id));
});

let lectorActual = null; // { n, art, enOriginal }
async function abrirNoticia(id, conHash = true, fecha = null) {
  // Con un enlace directo, la noticia se abre cuando ya se han cargado las noticias
  for (let i = 0; i < 60 && !D.noticias.length; i++) await new Promise((r) => setTimeout(r, 150));
  const busca = () => D.noticias.find((x) => String(x.id) === String(id)) || Archivo.lista.find((x) => String(x.id) === String(id));
  let n = busca();
  // Del archivo antiguo (ficha del vehículo, rebajas, actualizaciones...): se baja su año, o todo si no se sabe
  if (!n && !D.proximos?.vehiculos.some((x) => String(x.noticia) === String(id))) {
    await cargarArchivo(!fecha, fecha ? Number(String(fecha).slice(0, 4)) : null);
    n = busca();
  }
  if (!n) {
    const p = D.proximos?.vehiculos.find((x) => String(x.noticia) === String(id));
    if (!p) return;
    n = { id, titulo: p.titulo, titulo_es: p.titulo_es, url: p.url, imagen: p.miniatura, etiqueta: "Development", fecha: p.fecha };
  }
  lectorActual = { n, art: null, enOriginal: L !== "es" };
  pintarLector(true, conHash);
  if (!conHash && hashAntesModal == null) hashAntesModal = "#noticias";
  try {
    if (n.directo) throw new Error("aún sin descargar"); // recién publicada: evita pedir un artículo que no existe
    lectorActual.art = await cargarJSON(`datos/articulos/${id}.json`, false);
    if (String(lectorActual?.n.id) === String(id)) pintarCuerpoArticulo();
  } catch (err) {
    const cont = $("#articulo");
    if (cont && (n.directo || n.archivo)) cont.innerHTML = `${n.resumen ? `<p>${esc(L === "es" && !lectorActual.enOriginal && n.resumen_es ? n.resumen_es : n.resumen)}</p>` : ""}<p class="pen-nota">${t(n.archivo ? "not.archivo" : "not.directo")} <a href="${esc(n.url)}" target="_blank" rel="noopener">${t("not.abrela")}</a>.</p>`;
    else if (cont) cont.innerHTML = `<p>${t("not.fallo")} <a href="${esc(n.url)}" target="_blank" rel="noopener">${t("not.abrela")}</a>.</p>`;
  }
}
function pintarLector(nuevo, conHash) {
  const { n } = lectorActual;
  const es = L === "es" && !lectorActual.enOriginal;
  const titulo = es ? n.titulo_es || lectorActual.art?.es?.titulo || n.titulo : n.titulo;
  const html = `<article class="lector">
    <div class="lector-cab">${n.imagen ? `<img src="${esc(imagenGrande(n.imagen))}" data-alt="${esc(n.imagen)}" alt="">` : ""}</div>
    <div class="meta"><span class="etiqueta" data-e="${esc(n.etiqueta)}">${esc(etiqueta(n.etiqueta))}</span><span>${esc(n.fecha ? fechaLarga(n.fecha) : "")}</span>${n.comentarios ? `<span><svg><use href="#i-comentario"/></svg>${t("not.comentarios", { n: num(n.comentarios) })}</span>` : ""}</div>
    <h1 id="lector-titulo">${esc(titulo)}</h1>
    <div class="lector-acciones">
      <a class="boton primario" href="${esc(n.url)}" target="_blank" rel="noopener"><svg><use href="#i-externo"/></svg>${t("not.abrir")}</a>
      ${L === "es" ? `<button class="boton" id="lector-idioma"><svg><use href="#i-traducir"/></svg><span>${es ? t("not.original") : t("not.traducida")}</span></button>` : ""}
      <button class="boton" data-copiar="${esc(location.origin + location.pathname.replace(/index\.html$/, "") + "n/" + n.id + ".html")}"><svg><use href="#i-copiar"/></svg>${t("not.copiar")}</button>
    </div>
    <div class="traduccion-aviso" id="lector-aviso"></div>
    <div class="articulo" id="articulo">${[90, 70, 95, 60, 85].map((w) => `<div class="esqueleto" style="height:14px;width:${w}%;margin:14px 0"></div>`).join("")}<div class="esqueleto" style="aspect-ratio:16/9;margin-top:20px"></div></div>
  </article>`;
  if (nuevo) abrirModal(html, { hash: conHash ? `#noticia/${n.id}` : undefined });
  else $("#modal-contenido").innerHTML = html;
  $("#lector-idioma")?.addEventListener("click", () => {
    lectorActual.enOriginal = !lectorActual.enOriginal;
    const art = $("#articulo");
    art.style.transition = "opacity .2s, filter .2s"; art.style.opacity = "0"; art.style.filter = "blur(4px)";
    setTimeout(() => {
      pintarLector(false);
      if (lectorActual.art) pintarCuerpoArticulo();
    }, reducido ? 0 : 200);
  });
}
function pintarCuerpoArticulo() {
  const { n, art } = lectorActual;
  const cont = $("#articulo");
  if (!cont) return;
  const quiereEs = L === "es" && !lectorActual.enOriginal;
  const tieneEs = !!art.es?.html;
  const html = quiereEs && tieneEs ? art.es.html : art.html;
  if (quiereEs && art.es?.titulo) $("#lector-titulo").textContent = art.es.titulo;
  const aviso = $("#lector-aviso");
  if (aviso) aviso.innerHTML = quiereEs ? `<svg><use href="#i-traducir"/></svg>${tieneEs ? t("not.aviso_trad") : t("not.sintrad")}` : "";
  cont.innerHTML = html || `<p>${t("not.sintexto")} <a href="${esc(n.url)}" target="_blank" rel="noopener">${t("not.abrela")}</a>.</p>`;
  [...cont.children].forEach((c, i) => (c.style.animationDelay = `${Math.min(i, 12) * 40}ms`));
  $$("video", cont).forEach((v) => { v.muted = true; v.play?.().catch(() => {}); });
  $$("a", cont).forEach((l) => { l.target = "_blank"; l.rel = "noopener"; });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-copiar]");
  if (!b) return;
  navigator.clipboard?.writeText(b.dataset.copiar).then(() => aviso(t("not.copiado"), { icono: "i-copiar", ms: 2500 }));
});

async function cargarNoticias(inicial) {
  let datos;
  // La primera vez, las noticias que index.html ya empezó a pedir (se ahorra esperar a que cargue app.js)
  const pre = inicial && window.__pNoticias; window.__pNoticias = null;
  try { datos = await (pre ? pre.catch(() => cargarJSON("datos/noticias.json")) : cargarJSON("datos/noticias.json")); } catch (e) {
    if (inicial) $("#noticias-hora").textContent = t("not.error");
    return;
  }
  const antes = new Set(D.noticias.map((n) => n.id));
  const traducidasAntes = D.noticias.filter((n) => n.titulo_es).length;
  D.noticias = unirDirecto(datos.noticias || []);
  D.actualizado = datos.actualizado;
  try {
    const est = await cargarJSON("datos/estado.json");
    if (est.ultima_ejecucion && est.ultima_ejecucion > (D.actualizado || "")) D.actualizado = est.ultima_ejecucion;
  } catch (e) { /* opcional */ }
  pintarHora();
  if (inicial) {
    pintarNoticias();
    const max = Math.max(0, ...D.noticias.map((n) => n.id));
    if (!News.vistoHasta) News.vistoHasta = max - 1;
    setTimeout(() => guardar("visto", max), 4000);
    return;
  }
  const nuevas = D.noticias.filter((n) => !antes.has(n.id));
  if (nuevas.length) {
    pintarNoticias(new Set(nuevas.map((n) => n.id)));
    aviso(nuevas.length === 1 ? t("not.nueva1", { t: esc(tituloN(nuevas[0])) }) : t("not.nuevas", { n: nuevas.length }),
      { accion: { texto: t("ver"), fn: () => { location.hash = "#noticias"; } }, ms: 12000 });
    if (document.hidden) document.title = `(${nuevas.length}) ${t("nav.noticias")} · SpapeWT`;
    for (const n of nuevas.slice(0, 3)) notificar(tituloN(n), resumenN(n).slice(0, 140), `#noticia/${n.id}`);
    guardar("visto", Math.max(...D.noticias.map((n) => n.id)));
    cargarProximos();
  } else if (D.noticias.filter((n) => n.titulo_es).length !== traducidasAntes) {
    pintarNoticias(); // han llegado traducciones nuevas
  }
}
/* Noticias en directo: GitHub solo actualiza los datos unas pocas veces al día, así que la web lee
   la portada de warthunder.com cada minuto a través de r.jina.ai (gratis y sin cuenta, que deja leerla
   desde el navegador). Las que aún no están en noticias.json salen arriba en inglés y con el enlace
   al original; la traducción y el artículo completo llegan con la siguiente actualización. */
const DIRECTO = "https://r.jina.ai/https://warthunder.com/en/news/";
const ETQ_SLUG = [["development", "Development"], ["event", "Event"], ["shop", "Shop"], ["market", "Market"], ["esports", "Esports"], ["fair-play", "Fair Play"], ["changelog", "Changelog"], ["update", "Update"], ["special", "Special"], ["video", "Video"], ["technical", "Technical"], ["tournament", "Esports"], ["community", "Community"], ["wallpaper", "Community"]];
const MESES_EN = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
D.directo = [];
function leerDirecto(md) {
  const out = [];
  // Cada noticia: ![imagen](url) · título · resumen · [comentarios](url#comments) · fecha
  for (const b of md.split(/\n(?=!\[Image \d+\])/).slice(1)) {
    const img = b.match(/^!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/)?.[1];
    const enl = b.match(/\[(\d*)\]\((https:\/\/warthunder\.com\/en\/news\/(\d+)-([a-z0-9-]+?))(?:#comments)?\)/);
    const f = b.match(/^\*\s+(\d{1,2}) ([A-Za-z]+) (\d{4})\s*$/m);
    if (!enl || !f) continue;
    const lineas = b.split("\n").map((x) => x.trim()).filter((x) => x && !x.startsWith("!") && !x.startsWith("*"));
    const mes = MESES_EN.indexOf(f[2].toLowerCase());
    if (mes < 0 || !lineas[0]) continue;
    const slug = enl[4].replace(/-en$/, "");
    out.push({
      id: enl[3], titulo: lineas[0], resumen: lineas.slice(1).join(" ").slice(0, 400), imagen: img || "",
      fecha: `${f[3]}-${String(mes + 1).padStart(2, "0")}-${f[1].padStart(2, "0")}`, fecha_texto: `${f[1]} ${f[2]} ${f[3]}`,
      url: enl[2], etiqueta: ETQ_SLUG.find(([pre]) => slug.startsWith(pre + "-"))?.[1] || "News",
      comentarios: enl[1] || "", directo: true,
    });
  }
  return out;
}
// Añade las noticias en directo que todavía no están en los datos de GitHub
function unirDirecto(lista) {
  const ids = new Set(lista.map((n) => String(n.id)));
  const extra = D.directo.filter((n) => !ids.has(n.id));
  if (!extra.length) return lista;
  return [...extra, ...lista].sort((a, b) => (b.fijada === true) - (a.fijada === true) || b.fecha.localeCompare(a.fecha) || Number(b.id) - Number(a.id));
}
// Título y resumen en español con el mismo traductor gratuito que usa GitHub (solo las que faltan)
const trDirecto = new Map();
// Las mismas correcciones que GLOSARIO_ES de traductor.py (lo que el traductor deja en inglés o traduce mal)
const NAC_ES = { Russian: "ruso", Soviet: "soviético", German: "alemán", American: "estadounidense", British: "británico", Japanese: "japonés", Chinese: "chino", Italian: "italiano", French: "francés", Swedish: "sueco", Israeli: "israelí", Finnish: "finlandés", Hungarian: "húngaro", Dutch: "neerlandés" };
const MODO_ES = { Ground: "terrestres", Air: "aéreas", Naval: "navales", Arcade: "arcade", Realistic: "realistas", Simulator: "simuladas" };
const corregirEs = (s) => s
  .replace(/\balineaci[oó]n(es)?\b/g, (_, p) => "lineup" + (p ? "s" : "")).replace(/\bLeopardo\b/g, "Leopard").replace(/\bPantera\b/g, "Panther")
  .replace(/\bÁguilas de Oro\b|\bGolden Eagles\b/g, "Águilas de oro").replace(/\bALMACENAR\b/g, "TIENDA")
  .replace(/\b(Ground|Air|Naval|Arcade|Realistic|Simulator) Battles\b/g, (_, m) => `batallas ${MODO_ES[m]}`)
  .replace(new RegExp(`\\b(${Object.keys(NAC_ES).join("|")}) [Pp]remium\\b`, "g"), (_, m) => `premium ${NAC_ES[m]}`);
async function traducirDirecto(lista) {
  const tr = async (txt) => {
    if (!txt) return "";
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=es&dt=t&q=${encodeURIComponent(txt)}`);
    return r.ok ? corregirEs((await r.json())[0].map((x) => x[0]).join("")) : "";
  };
  for (const n of lista) {
    try {
      if (!trDirecto.has(n.id)) trDirecto.set(n.id, await Promise.all([tr(n.titulo), tr(n.resumen)]));
      const [ti, re] = trDirecto.get(n.id);
      if (ti) { n.titulo_es = ti; n.resumen_es = re || n.resumen; }
    } catch (e) { /* se queda en inglés */ }
  }
}
/* Francés, alemán y portugués: títulos y resúmenes de las últimas noticias traducidos en el navegador (con el
   mismo traductor gratuito), en lotes y guardados en este navegador para no repetir */
const trNoticias = { ocupado: false };
async function traducirNoticias() {
  if (L === "es" || L === "en" || trNoticias.ocupado || !navigator.onLine) return;
  const l = L, clave = `trad-${l}`, guardadas = leer(clave, {});
  const poner = () => { for (const n of D.noticias) { const x = guardadas[n.id]; if (x) { n[`titulo_${l}`] = x[0]; n[`resumen_${l}`] = x[1]; } } };
  poner();
  const faltan = D.noticias.slice(0, 60).filter((n) => !guardadas[n.id] && n.titulo);
  if (!faltan.length) return;
  trNoticias.ocupado = true;
  try {
    for (let i = 0; i < faltan.length && L === l; i += 8) {
      const lote = faltan.slice(i, i + 8);
      const lineas = lote.flatMap((n) => [n.titulo, n.resumen || "-"].map((x) => String(x).replace(/\s+/g, " ").trim()));
      const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${l}&dt=t&q=${encodeURIComponent(lineas.join("\n"))}`);
      if (!r.ok) break;
      const sal = (await r.json())[0].map((x) => x[0]).join("").split("\n").map((x) => x.trim());
      if (sal.length !== lineas.length) continue; // el lote no ha vuelto entero: se queda en inglés
      lote.forEach((n, k) => { guardadas[n.id] = [sal[2 * k], lineas[2 * k + 1] === "-" ? "" : sal[2 * k + 1]]; });
    }
    const ids = Object.keys(guardadas);
    for (const id of ids.slice(0, Math.max(0, ids.length - 300))) delete guardadas[id];
    guardar(clave, guardadas);
    poner();
    if (L === l && D.noticias.length) pintarNoticias();
  } catch (e) { /* sin conexión o el traductor no responde: se quedan en inglés */ }
  finally { trNoticias.ocupado = false; }
}
let directoOcupado = false;
async function comprobarDirecto() {
  if (directoOcupado || document.hidden || !navigator.onLine || !D.noticias.length) return;
  directoOcupado = true;
  const ctl = new AbortController(), tope = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(DIRECTO, { signal: ctl.signal, cache: "no-store" });
    if (!r.ok) return;
    const vivas = leerDirecto(await r.text());
    if (vivas.length < 3) return; // la página ha cambiado de formato: mejor no tocar nada
    D.directoHora = new Date().toISOString();
    if (L === "es") await traducirDirecto(vivas.filter((n) => !D.noticias.some((x) => !x.directo && String(x.id) === n.id)));
    const antes = new Set(D.noticias.map((n) => String(n.id)));
    D.directo = vivas;
    D.noticias = unirDirecto(D.noticias.filter((n) => !n.directo));
    const nuevas = D.noticias.filter((n) => n.directo && !antes.has(String(n.id)));
    pintarHora();
    if (!nuevas.length) return;
    pintarNoticias(new Set(nuevas.map((n) => n.id)));
    aviso(nuevas.length === 1 ? t("not.nueva1", { t: esc(tituloN(nuevas[0])) }) : t("not.nuevas", { n: nuevas.length }),
      { accion: { texto: t("ver"), fn: () => { location.hash = "#noticias"; } }, ms: 12000 });
    if (document.hidden) document.title = `(${nuevas.length}) ${t("nav.noticias")} · SpapeWT`;
    for (const n of nuevas.slice(0, 3)) notificar(tituloN(n), resumenN(n).slice(0, 140), `#noticia/${n.id}`);
    guardar("visto", Math.max(...D.noticias.map((n) => Number(n.id))));
  } catch (e) { /* sin conexión o r.jina.ai no responde: se queda lo de GitHub */ }
  finally { clearTimeout(tope); directoOcupado = false; }
}
setTimeout(comprobarDirecto, 2500);
setInterval(comprobarDirecto, 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - Date.parse(D.directoHora || 0) > 50000) comprobarDirecto(); });

function pintarHora() {
  // Noticias: la comprobación más reciente (la de GitHub o la de en directo); el pie, solo la de GitHub
  const hn = [D.actualizado, D.directoHora].filter(Boolean).sort().pop();
  if (hn) $("#noticias-hora").textContent = t("not.comprobado", { t: haceCuanto(hn) });
  if (!D.actualizado) return;
  $("#pie-estado").innerHTML = `${esc(t("pie.estado", { t: haceCuanto(D.actualizado) }))} · <a href="#estado">${esc(t("est.enlace"))}</a>`;
}
setInterval(pintarHora, 30000);
setInterval(() => cargarNoticias(false), 3 * 60 * 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) { cargarNoticias(false); if (vistaActual) tituloVista(); }
});

/* ====================================================================== */
/* VEHÍCULOS                                                              */
/* ====================================================================== */
const FILTROS_DEF = { q: "", cat: "tierra", naciones: [], modo: 1, brMin: 0, brMax: 99, rangos: [], tipos: [], obt: [], car: [], cambiados: false, armamento: false, arma: "", nuevos: false, favs: false, ocultos: false, extranjeros: false, orden: "br-asc", vista: "rejilla" };
const Veh = {
  f: { ...FILTROS_DEF, ...leer("filtros", {}) },
  favoritos: new Set(leer("favoritos", [])),
  lista: [], pintados: 0, listo: false, esperas: [], maxEr: 42, montado: false,
  esperar() { return this.listo ? Promise.resolve() : new Promise((r) => this.esperas.push(r)); },
  // La lista llega en dos partes (vehiculos-base.json primero y vehiculos-detalle.json después): lo que use
  // economía, datos de vuelo, blindaje, investigación o el árbol espera aquí a tener el detalle
  det: false, esperasDet: [],
  esperarDet() { return this.det ? Promise.resolve() : new Promise((r) => this.esperasDet.push(r)); },
  iniciar() { if (this.listo && !this.montado) this.montar(); },
};
const erABr = (er) => Math.round((1 + er / 3) * 10) / 10;
const brAEr = (br) => Math.round((br - 1) * 3);
const CHECKS = { cambiados: "f-cambiados", armamento: "f-armamento", nuevos: "f-nuevos", favs: "f-favoritos", ocultos: "f-ocultos", extranjeros: "f-extranjeros" };

Veh.pintarSegmentos = function () {
  const f = this.f;
  segmentos($("#veh-categorias"), CATEGORIAS.map((k) => [k, t(`cat.${k}`), D.vehiculos.filter((v) => (k === "todas" || v.c === k) && !v.oc).length]), f.cat, (v) => {
    f.cat = v; f.tipos = []; this.pintarFiltros(); this.aplicar();
  });
  segmentos($("#f-modo"), MODOS_BR.map((m, i) => [i, m]), f.modo, (v) => { f.modo = Number(v); this.aplicar(); });
  // Debajo de las categorías: ver la lista o el árbol como en el juego
  segmentos($("#veh-como"), [["lista", `<svg><use href="#i-rejilla"/></svg>${t("arbol.verlista")}`], ["arbol", `<svg><use href="#i-arbol"/></svg>${t("arbol.verarbol")}`]], f.vista === "arbol" ? "arbol" : "lista", (v) => {
    if (v === "arbol") { f.vista = "arbol"; if (f.cat === "todas") { f.cat = "tierra"; f.tipos = []; this.pintarSegmentos(); this.pintarFiltros(); } }
    else f.vista = leer("vista-lista", "rejilla");
    $("#veh-lista").classList.toggle("lista", f.vista === "lista"); $("#veh-lista").classList.toggle("en-arbol", f.vista === "arbol");
    this.pintarSegmentos(); this.aplicar(true);
  });
  segmentos($("#veh-vista"), [["rejilla", '<svg><use href="#i-rejilla"/></svg>', null, t("veh.v.rejilla")], ["lista", '<svg><use href="#i-lista"/></svg>', null, t("veh.v.lista")]], f.vista === "arbol" ? leer("vista-lista", "rejilla") : f.vista, (v) => {
    f.vista = v; if (v !== "arbol") guardar("vista-lista", v); $("#veh-lista").classList.toggle("lista", v === "lista"); $("#veh-lista").classList.toggle("en-arbol", v === "arbol"); this.pintarSegmentos(); this.aplicar(true);
  });
};

Veh.montar = function () {
  this.montado = true;
  const f = this.f;
  this.pintarSegmentos();
  $("#veh-lista").classList.toggle("lista", f.vista === "lista");
  $("#veh-buscar").value = f.q;
  $("#veh-orden").value = f.orden;
  Object.entries(CHECKS).forEach(([k, id]) => ($(`#${id}`).checked = f[k]));

  const [rMin, rMax] = $$("#f-br input");
  [rMin, rMax].forEach((r) => { r.min = 0; r.max = this.maxEr; r.step = 1; });
  rMin.value = Math.max(0, Math.min(f.brMin, this.maxEr));
  rMax.value = Math.min(this.maxEr, f.brMax);
  const pintarBr = (cual) => {
    let a = Number(rMin.value), b = Number(rMax.value);
    if (a > b) { if (cual === rMin) rMin.value = a = b; else rMax.value = b = a; }
    f.brMin = a; f.brMax = b;
    $("#f-br-min").textContent = brTxt(erABr(a));
    $("#f-br-max").textContent = brTxt(erABr(b));
    const pista = $(".doble-rango-pista span");
    pista.style.left = (a / this.maxEr) * 100 + "%";
    pista.style.right = 100 - (b / this.maxEr) * 100 + "%";
    if (cual) {
      const el = cual === rMin ? $("#f-br-min") : $("#f-br-max");
      el.classList.add("cambia"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("cambia"), 200);
    }
  };
  let tBr;
  [rMin, rMax].forEach((r) => r.addEventListener("input", () => { pintarBr(r); clearTimeout(tBr); tBr = setTimeout(() => this.aplicar(), 90); }));
  pintarBr();

  let tq;
  $("#veh-vacio-otras").addEventListener("click", (e) => {
    const b = e.target.closest("[data-veh-cat]");
    if (!b) return;
    f.cat = b.dataset.vehCat; f.tipos = []; this.pintarSegmentos(); this.pintarFiltros(); this.aplicar();
  });
  $("#veh-buscar").addEventListener("input", (e) => { clearTimeout(tq); tq = setTimeout(() => { f.q = e.target.value; this.aplicar(); }, 120); });
  $("#veh-orden").addEventListener("change", (e) => { f.orden = e.target.value; this.aplicar(); });
  Object.entries(CHECKS).forEach(([k, id]) => $(`#${id}`).addEventListener("change", (e) => {
    f[k] = e.target.checked;
    if (k === "ocultos") this.pintarFiltros();
    this.aplicar();
  }));
  const limpiar = () => {
    $("#f-arma").value = "";
    Object.assign(f, { ...FILTROS_DEF, cat: f.cat, orden: f.orden, vista: f.vista, modo: f.modo, brMax: this.maxEr, naciones: [], rangos: [], tipos: [], obt: [], car: [] });
    $("#veh-buscar").value = "";
    Object.values(CHECKS).forEach((id) => ($(`#${id}`).checked = false));
    rMin.value = 0; rMax.value = this.maxEr; pintarBr();
    this.pintarFiltros(); this.aplicar();
  };
  $("#filtros-limpiar").onclick = limpiar;
  $("#veh-vacio-limpiar").onclick = limpiar;
  $("#filtros-abrir").onclick = () => $("#filtros").classList.add("abierto");
  $("#f-arma").value = f.arma || "";
  $("#f-arma-sug").innerHTML = SUGERENCIAS_ARMA.map((x, i) => `<button class="chip" style="--i:${i}" data-armasug="${esc(x)}">${esc(x)}</button>`).join("");
  let ta;
  const aplicarArma = async (txt) => { f.arma = txt.trim(); if (f.arma) { $("#f-arma-estado").textContent = t("fa.cargando"); await cargarIndiceArmas(); $("#f-arma-estado").textContent = ""; } this.aplicar(); };
  $("#f-arma").addEventListener("input", (e) => { clearTimeout(ta); ta = setTimeout(() => aplicarArma(e.target.value), 250); });
  $("#f-arma-sug").addEventListener("click", (e) => { const b = e.target.closest("[data-armasug]"); if (b) { $("#f-arma").value = b.dataset.armasug; aplicarArma(b.dataset.armasug); } });
  if (f.arma) cargarIndiceArmas().then(() => this.aplicar());
  $("#filtros-cerrar").onclick = () => $("#filtros").classList.remove("abierto");

  $("#filtros").addEventListener("click", (e) => {
    const c = e.target.closest(".chip[data-k]");
    if (!c) return;
    const arr = f[c.dataset.k];
    const v = c.dataset.k === "rangos" ? Number(c.dataset.v) : c.dataset.v;
    const i = arr.indexOf(v);
    if (i >= 0) arr.splice(i, 1); else arr.push(v);
    c.classList.toggle("activo", i < 0);
    this.aplicar();
  });
  $("#filtros-activos").addEventListener("click", (e) => {
    const c = e.target.closest(".activo-chip");
    if (!c) return;
    const { k, v } = c.dataset;
    if (k === "q") { f.q = ""; $("#veh-buscar").value = ""; }
    else if (k === "arma") { f.arma = ""; $("#f-arma").value = ""; }
    else if (k === "br") { rMin.value = 0; rMax.value = this.maxEr; pintarBr(); }
    else if (typeof f[k] === "boolean") { f[k] = false; $(`#${CHECKS[k]}`).checked = false; }
    else { const arr = f[k]; const i = arr.map(String).indexOf(v); if (i >= 0) arr.splice(i, 1); }
    this.pintarFiltros(); this.aplicar();
  });

  $("#veh-lista").addEventListener("click", (e) => {
    const fav = e.target.closest(".vehiculo-fav");
    if (fav) {
      e.stopPropagation();
      const id = fav.dataset.id;
      if (this.favoritos.has(id)) this.favoritos.delete(id); else this.favoritos.add(id);
      fav.classList.toggle("on", this.favoritos.has(id));
      guardar("favoritos", [...this.favoritos]);
      if (this.favoritos.has(id)) aviso(t("veh.fav"), { icono: "i-estrella", ms: 2000 });
      return;
    }
    const c = e.target.closest(".vehiculo");
    if (c) abrirVehiculo(c.dataset.id);
  });

  new IntersectionObserver((ents) => { if (ents[0].isIntersecting) this.pintarMas(); }, { rootMargin: "600px" }).observe($("#veh-centinela"));
  this.pintarFiltros();
  this.aplicar();
};

Veh.pintarFiltros = function () {
  const f = this.f;
  const base = D.vehiculos.filter((v) => (f.cat === "todas" || v.c === f.cat) && (f.ocultos || !v.oc));
  const cuenta = (fn) => { const m = {}; base.forEach((v) => [].concat(fn(v)).forEach((k) => k != null && (m[k] = (m[k] || 0) + 1))); return m; };
  const cN = cuenta((v) => v.p);
  $("#f-naciones").innerHTML = PAISES.map((p, i) => `<button class="chip ${f.naciones.includes(p) ? "activo" : ""}" style="--i:${i}" data-k="naciones" data-v="${p}">${bandera(p)}${esc(nacion(p))} <span class="n">${cN[p] || 0}</span></button>`).join("");
  const cR = cuenta((v) => v.r);
  $("#f-rangos").innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((r) => cR[r]).map((r, i) => `<button class="chip ${f.rangos.includes(r) ? "activo" : ""}" style="--i:${i}" data-k="rangos" data-v="${r}">${ROMANOS[r]}</button>`).join("");
  const cT = cuenta((v) => v.st);
  const tipos = Object.keys(cT).sort((a, b) => cT[b] - cT[a]);
  f.tipos = f.tipos.filter((x) => cT[x]);
  $("#f-tipos").innerHTML = tipos.map((x, i) => `<button class="chip ${f.tipos.includes(x) ? "activo" : ""}" style="--i:${i}" data-k="tipos" data-v="${esc(x)}">${esc(tipo(x))} <span class="n">${cT[x]}</span></button>`).join("");
  const cO = cuenta((v) => v.o);
  $("#f-obtencion").innerHTML = OBTENCION.map((k, i) => `<button class="chip ${f.obt.includes(k) ? "activo" : ""}" style="--i:${i}" data-k="obt" data-v="${k}">${t(`obt.${k}`)} <span class="n">${cO[k] || 0}</span></button>`).join("");
  const cC = cuenta((v) => v.car);
  const car = Object.keys(cC);
  $("#f-caract").closest(".grupo").hidden = !car.length;
  $("#f-caract").innerHTML = car.map((x, i) => `<button class="chip ${f.car.includes(x) ? "activo" : ""}" style="--i:${i}" data-k="car" data-v="${esc(x)}">${esc(tipo(x))} <span class="n">${cC[x]}</span></button>`).join("");
};

Veh.filtrar = function () {
  const f = this.f, m = f.modo, q = norm(f.q);
  const lo = erABr(f.brMin) - 0.01, hi = erABr(f.brMax) + 0.01;
  const todoBr = f.brMin <= 0 && f.brMax >= this.maxEr;
  return D.vehiculos.filter((v) => {
    if (f.cat !== "todas" && v.c !== f.cat) return false;
    if (!f.ocultos && v.oc) return false;
    if (q && !v._q.includes(q)) return false;
    if (f.naciones.length && !f.naciones.includes(v.p)) return false;
    if (!todoBr) { const b = v.br[m]; if (b == null || b < lo || b > hi) return false; }
    if (f.rangos.length && !f.rangos.includes(v.r)) return false;
    if (f.tipos.length && !v.st.some((x) => f.tipos.includes(x))) return false;
    if (f.obt.length && !f.obt.includes(v.o)) return false;
    if (f.car.length && !f.car.every((c) => v.car.includes(c))) return false;
    if (f.nuevos && !v.nuevo) return false;
    if (f.cambiados && !v.cb) return false;
    if (f.armamento && !v.brc) return false;
    if (f.favs && !this.favoritos.has(v.id)) return false;
    if (f.extranjeros && !(v.op && v.op !== v.p)) return false;
    if (f.arma && !cumpleArma(v, f.arma)) return false;
    return true;
  });
};
Veh.ordenar = function (l) {
  const m = this.f.modo;
  const brv = (v) => v.br[m] ?? 99;
  const loc = locale();
  const por = {
    "br-asc": (a, b) => brv(a) - brv(b) || a.n.localeCompare(b.n),
    "br-desc": (a, b) => brv(b) - brv(a) || a.n.localeCompare(b.n),
    nombre: (a, b) => a.n.localeCompare(b.n, loc),
    rango: (a, b) => a.r - b.r || brv(a) - brv(b),
    nuevo: (a, b) => (b.fs || "").localeCompare(a.fs || ""),
    reparacion: (a, b) => (a.rep[m] ?? 1e9) - (b.rep[m] ?? 1e9),
    recompensa: (a, b) => (b.mul[m] ?? 0) - (a.mul[m] ?? 0),
    arbol: (a, b) => a.p.localeCompare(b.p) || a.c.localeCompare(b.c) || a.ord - b.ord,
    cambio: (a, b) => cambioBR(b, m) - cambioBR(a, m),
    rentable: (a, b) => (slNeto(b, m) ?? -1e9) - (slNeto(a, m) ?? -1e9),
    puntuacion: (a, b) => (b._pt ?? -1) - (a._pt ?? -1) || brv(a) - brv(b),
  }[this.f.orden] || (() => 0);
  if (this.f.orden === "puntuacion" && !Rank.todos) Rank.calcularTodos().then(() => this.aplicar());
  return l.sort(por);
};

const cambioBR = (v, m) => (v.cb ? 1 + Math.abs((v.br[m] ?? 0) - (v.cb.br?.[m] ?? v.br[m] ?? 0)) : 0);
Veh.aplicar = function (soloRepintar) {
  const f = this.f;
  guardar("filtros", f);
  if (!soloRepintar) this.lista = this.ordenar(this.filtrar());
  contar($("#veh-cuenta"), this.lista.length, 500);
  $("#veh-vacio").hidden = this.lista.length > 0;
  // Sin resultados en esta pestaña pero sí en otras (buscar «F-35» con Tierra puesta): botones para ir a ellas
  const otras = !this.lista.length && f.cat !== "todas" ? CATEGORIAS.filter((k) => k !== "todas" && k !== f.cat)
    .map((k) => [k, this.filtrar.call({ ...this, f: { ...f, cat: k, tipos: [] } }).length]).filter(([, n]) => n) : [];
  $("#veh-vacio-otras").innerHTML = otras.map(([k, n]) => `<button class="chip" data-veh-cat="${k}">${esc(t(`cat.${k}`))} <span class="n">${num(n)}</span></button>`).join("");
  $("#veh-vacio-otras").hidden = !otras.length;
  const act = [];
  if (f.q) act.push(["q", "", `“${esc(f.q)}”`]);
  if (f.arma) act.push(["arma", "", `${t("fa.lleva")} “${esc(f.arma)}”`]);
  f.naciones.forEach((p) => act.push(["naciones", p, esc(nacion(p))]));
  if (f.brMin > 0 || f.brMax < this.maxEr) act.push(["br", "", `BR ${brTxt(erABr(f.brMin))}–${brTxt(erABr(f.brMax))} ${MODOS_BR[f.modo]}`]);
  f.rangos.forEach((r) => act.push(["rangos", r, t("a.rango", { r: ROMANOS[r] })]));
  f.tipos.forEach((x) => act.push(["tipos", x, esc(tipo(x))]));
  f.obt.forEach((o) => act.push(["obt", o, t(`obt.${o}`)]));
  f.car.forEach((c) => act.push(["car", c, esc(tipo(c))]));
  ["cambiados", "armamento", "nuevos", "favs", "ocultos", "extranjeros"].forEach((k) => f[k] && act.push([k, "", t(`a.${k}`)]));
  $("#filtros-activos").innerHTML = act.map(([k, v, x]) => `<button class="activo-chip" data-k="${k}" data-v="${esc(v)}">${x}<svg><use href="#i-x"/></svg></button>`).join("");
  $("#filtros-cuenta").textContent = act.length || "";
  $("#veh-lista").innerHTML = "";
  this.pintados = 0;
  if (f.vista === "arbol") { pintarArbol(); return; }
  $("#veh-lista").classList.remove("en-arbol"); $("#veh-lista").classList.toggle("lista", f.vista === "lista");
  this.pintarMas();
};
Veh.tarjeta = function (v, i) {
  const m = this.f.modo;
  const fav = this.favoritos.has(v.id);
  const obt = v.o !== "arbol" ? `<span class="pildora ${v.o}">${t(`obt.corto.${v.o}`)}</span>` : "";
  return `<button class="vehiculo revela ${Notas.datos[v.id] ? "con-nota" : ""}" style="--i:${i % 12}" data-id="${esc(v.id)}" data-o="${v.o}">
    <div class="vehiculo-img">${silueta(v.c)}${v.fo === 0 ? `<span class="vehiculo-sinfoto">${t("veh.sinfoto")}</span>` : ""}<img src="${imgVehiculo(v.id)}" alt="" ${i < 4 && !entradaFicha ? 'fetchpriority="high"' : 'loading="lazy" fetchpriority="low"'}>${v.cb ? `<span class="vehiculo-cambio" title="${esc(t("br.cambio"))}">${flechaCambio(v)}</span>` : ""}</div>
    <span class="vehiculo-fav ${fav ? "on" : ""}" data-id="${esc(v.id)}" role="button" aria-label="★"><svg><use href="#i-estrella"/></svg></span>
    <div class="vehiculo-cuerpo">
      <div class="vehiculo-nombre">${bandera(v.p)}<span title="${esc(v.f)}">${esc(v.n)}</span>${operador(v) ? `<small class="vehiculo-op">${esc(operador(v))}</small>` : ""}</div>
      ${filaBR(v, m)}
      <div class="vehiculo-datos"><span class="pildora">${ROMANOS[v.r] || "?"}</span><span>${esc(tipo(v.st[0]))}</span>${obt}${v.nuevo ? `<span class="pildora nuevo-v">${t("veh.nuevo")}</span>` : ""}</div>
    </div></button>`;
};
/* Los tres BR (AB / RB / SB) y, si son distintos, los de batallas de tierra o navales */
function difBR(antes, ahora) {
  if (antes == null || ahora == null || Math.abs(antes - ahora) < 0.05) return "";
  const sube = ahora > antes;
  return `<i class="br-dif ${sube ? "sube" : "baja"}" title="${esc(t(sube ? "br.subio" : "br.bajo", { b: brTxt(antes) }))}">${sube ? "▲" : "▼"}</i>`;
}
function flechaCambio(v) {
  const total = v.br.reduce((a, b, i) => a + (b != null && v.cb.br?.[i] != null ? b - v.cb.br[i] : 0), 0);
  return total > 0 ? "▲" : total < 0 ? "▼" : "↕";
}
const nombreArma = (a) => (L === "es" && a.es) || a.n;
function filaBR(v, sel) {
  const celdas = MODOS_BR.map((md, i) => `<span class="br-celda ${i === sel ? "sel" : ""}"><small>${md}</small><b>${brTxt(v.br[i])}${v.cb ? difBR(v.cb.br?.[i], v.br[i]) : ""}</b></span>`).join("");
  const extra = [];
  if (v.brt && (v.brt[1] !== v.br[1] || v.brt[2] !== v.br[2])) extra.push(`<span class="br-extra" title="${esc(t("br.tierra_t"))}"><svg><use href="#i-tanque"/></svg>${brTxt(v.brt[1])}${v.brt[2] != null && v.brt[2] !== v.brt[1] ? `<em>/</em>${brTxt(v.brt[2])}` : ""}</span>`);
  if (v.brn && (v.brn[0] !== v.br[0] || v.brn[1] !== v.br[1])) extra.push(`<span class="br-extra naval" title="${esc(t("br.naval_t"))}"><svg><use href="#i-barco"/></svg>${brTxt(v.brn[1])}</span>`);
  if (v.brc) {
    const maxi = v.brc[v.brc.length - 1];
    const armas = v.brc.map((g) => `${g.armas.map(nombreArma).join(", ")} → ${brTxt(g.br[sel])}`).join("\n");
    extra.push(`<span class="br-extra armas" title="${esc(t("brc.t") + "\n" + armas)}"><svg><use href="#i-misil"/></svg>${brTxt(maxi.br[sel])}</span>`);
  }
  return `<div class="br-fila">${celdas}${extra.join("")}</div>`;
}

Veh.pintarMas = function () {
  if (!this.montado || this.pintados >= this.lista.length || this.f.vista === "arbol") return;
  const lote = this.lista.slice(this.pintados, this.pintados + 60);
  $("#veh-lista").insertAdjacentHTML("beforeend", lote.map((v, i) => this.tarjeta(v, i)).join(""));
  this.pintados += lote.length;
  revelar($("#veh-lista"));
};

/* Armamento (se carga la primera vez que se abre una ficha) */
let promArmamento = null;
/* Armamento por tipo (tierra 84 KB, naval 48 KB, aire 128 KB comprimidos): el apartado Armamento baja solo el que miras */
const promGrupoArm = {};
const cargarGrupoArm = (g) => (promGrupoArm[g] ||= cargarJSON(`datos/armamento/g_${g}.json`, false).catch(() => null));
const unirArm = (partes) => {
  const A = { n: {}, i: {}, o: {}, v: {} };
  for (const x of partes) { Object.assign(A.n, x.n); Object.assign(A.i, x.i); Object.assign(A.o, x.o); Object.assign(A.v, x.v); }
  return A;
};
/* Todo el armamento (buscar vehículos por arma): los tres tipos; si faltara alguno, el archivo completo */
const cargarArmamento = () => (promArmamento ||= Promise.all(["tierra", "naval", "aire"].map(cargarGrupoArm)).then((ps) => (ps.every(Boolean) ? unirArm(ps)
  : cargarJSON("datos/armamento.json", false).catch(() => ({ n: [], v: {} })))));
/* La ficha solo baja el trozo de armamento de sus vehículos (unos 80 KB en vez de todo el archivo) */
const trozoDe = (id) => [...id].reduce((s, c) => s + c.charCodeAt(0), 0) % 64;
const trozosArm = new Map();
async function cargarArmamentoDe(ids) {
  if (promArmamento) return cargarArmamento();
  const ks = [...new Set(ids.filter(Boolean).map(trozoDe))];
  try {
    const partes = await Promise.all(ks.map((k) => {
      if (!trozosArm.has(k)) trozosArm.set(k, cargarJSON(`datos/armamento/${k}.json`, false).catch((e) => { trozosArm.delete(k); throw e; }));
      return trozosArm.get(k);
    }));
    return unirArm(partes);
  } catch (e) { return cargarArmamento(); }
}
/* Munición de un arma: proyectiles sueltos (cañones) o cintas (ametralladoras y cañones automáticos) */
const iconoProy = (A, b) => (b[7] != null && A.i?.[b[7]] ? `<img class="ico-proy ${A.i[b[7]].startsWith("bullet_gun") ? "bala" : ""}" src="https://static.encyclopedia.warthunder.com/gui_skin/${encodeURIComponent(A.i[b[7]])}.png" alt="" loading="lazy">` : "");
const DIST = [10, 100, 500, 1000, 1500, 2000];
function celdaPen(pens) {
  if (!pens || pens[0] == null) return `<span class="pen vacia">—</span>`;
  const max = Math.max(...pens.filter((x) => x != null), 1);
  const titulo = DIST.map((d, k) => `${d} m: ${pens[k] ?? "—"} mm`).join("\n");
  return `<span class="pen" title="${esc(titulo)}"><b>${num(pens[0])}</b><small>mm</small><span class="pen-barras">${pens.map((x) => `<i style="--h:${Math.max(6, Math.round(((x || 0) / max) * 100))}%"></i>`).join("")}</span></span>`;
}
const STATS_ES = {
  "Projectile Mass": "Masa", "Explosive Type": "Tipo de explosivo", "Explosive Mass": "Masa explosiva", "TNT equivalent": "Equivalente en TNT",
  "Guidance": "Guiado", "Aspect": "Aspecto", "Lock range in rear-aspect": "Fijación por detrás", "Lock range in all-aspect": "Fijación en todos los aspectos",
  "Lock range": "Alcance de fijación", "IRCCM": "Contra-contramedidas IR", "Launch range": "Alcance de lanzamiento", "Maximum speed": "Velocidad máxima",
  "Maximum overload": "Sobrecarga máxima", "Missile guidance time": "Tiempo de guiado", "Band": "Banda", "Shoot down": "Derriba en",
  "Armor penetration": "Penetración", "Ammunition": "Munición", "Fuse": "Espoleta", "Fuze": "Espoleta", "Proximity fuze": "Espoleta de proximidad",
  "Speed": "Velocidad", "Range": "Alcance", "Travel distance": "Recorrido", "Depth": "Profundidad", "Maximum speed in water": "Velocidad en el agua",
  "Distance": "Distancia", "Mass": "Masa", "Caliber": "Calibre", "Burn time": "Tiempo de combustión", "Fuel": "Combustible", "Volume": "Volumen",
};
const VALORES_ES = { "All-aspects": "Todos los aspectos", "Rear-aspect": "Por detrás", "rounds": "proyectiles", "Yes": "Sí", "No": "No" };
const trStat = (h) => (L === "es" ? STATS_ES[h] || h : h);
const trValor = (v) => (L === "es" ? v.replace(/All-aspects|Rear-aspect|rounds|\bYes\b/g, (x) => VALORES_ES[x] || x) : v);
function abrirVehiculo(id, conHash = true) {
  if (!Veh.det) { Veh.esperarDet().then(() => abrirVehiculo(id, conHash)); return; }
  const v = D.porId.get(id);
  if (!v) return;
  const tinte = { premium: "var(--premium)", escuadron: "var(--escuadron)", evento: "var(--evento)" }[v.o] || "var(--acento)";
  const datos = [];
  datos.push([t("d.nacion"), `${esc(nacion(v.p))}${operador(v) ? ` (${t("d.de", { p: esc(operador(v)) })})` : ""}`]);
  datos.push([t("d.rango"), ROMANOS[v.r] || "?"]);
  datos.push([t("d.tipo"), esc(v.st.map(tipo).join(" · "))]);
  datos.push([t("d.obtencion"), t(`obt.${v.o}`)]);
  if (v.oro) datos.push([t("d.precio"), `${num(v.oro)} GE`]);
  else if (v.pl) datos.push([t("d.precio"), `${num(v.pl)} SL`]);
  if (v.rp && v.o === "arbol") datos.push([t("d.investigacion"), `${num(v.rp)} RP`]);
  if (v.o === "escuadron" && v.rp) datos.push([t("d.investigacion"), `${num(v.rp)} SRP`]);
  datos.push([t("d.reparacion"), v.rep.map(num).join(" / ") + " SL"]);
  if (v.mul[1]) datos.push([t("d.mulsl"), v.mul.map((x) => (x == null ? "—" : `×${x}`)).join(" / ")]);
  if (v.xp) datos.push([t("d.mulrp"), `×${v.xp}`]);
  if (v.tri) datos.push([t("d.tripulacion"), v.tri]);
  if (v.cb) datos.push([t("br.cambio"), new Date(v.cb.f + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "long" })]);
  if (v.bl) datos.push([t("d.casco"), v.bl.join(" / ") + " mm"]);
  if (v.blt) datos.push([t("d.torreta"), v.blt.join(" / ") + " mm"]);
  if (v.fv) {
    if (v.fv[0]) datos.push([t("d.velmax"), `${num(v.fv[0])} km/h${v.fv[1] ? ` <small>${t("d.a", { m: num(v.fv[1]) })}</small>` : ""}`]);
    if (v.fv[2]) datos.push([t("d.giro"), `${num(v.fv[2])} s`]);
    if (v.fv[3]) datos.push([t("d.trepada"), `${num(v.fv[3])} m/s`]);
    if (v.fv[4]) datos.push([t("d.alabeo"), `${num(v.fv[4])} °/s`]);
    if (v.fv[5]) datos.push([t("d.techo"), `${num(v.fv[5])} m`]);
  }
  if (v.nv) {
    datos.push([t("d.velmax"), `${num(v.nv[0])} km/h <small>(${num(Math.round(v.nv[0] / 1.852))} kn)</small>`]);
    if (v.nv[1]) datos.push([t("d.desplaz"), `${num(v.nv[1])} t`]);
  }
  if (v.car.length) datos.push([t("d.caract"), esc(v.car.map(tipo).join(", "))]);
  if (v.fs) datos.push([t("d.llego"), fechaLarga(v.fs)]);
  const parecidos = D.vehiculos.filter((x) => x.id !== v.id && x.p === v.p && x.c === v.c && !x.oc && Math.abs((x.br[1] ?? 0) - (v.br[1] ?? 0)) <= 0.31)
    .sort((a, b) => Math.abs(a.br[1] - v.br[1]) - Math.abs(b.br[1] - v.br[1])).slice(0, 14);
  const enLineups = (D.lineups?.lineups || []).filter((l) => l.vehiculos.some((x) => x.id === v.id));
  const fav = Veh.favoritos.has(v.id);
  abrirModal(`<div class="ficha" style="--tinte:${tinte}">
    <div class="ficha-cab">
      <div class="ficha-img">${silueta(v.c)}<img src="${imgVehiculo(v.id, entradaFicha)}"${!entradaFicha && imgVehiculo(v.id) !== imgVehiculo(v.id, true) ? ` data-grande="${imgVehiculo(v.id, true)}"` : ""} alt="${esc(v.n)}" fetchpriority="high"></div>
      <div>
        <div class="meta">${bandera(v.p)}<span>${esc(nacion(v.p))}</span>${v.o !== "arbol" ? `<span class="pildora ${v.o}">${t(`obt.${v.o}`)}</span>` : ""}${v.nuevo ? `<span class="pildora nuevo-v">${t("veh.nuevo")}</span>` : ""}${v.oc ? `<span class="pildora">${t("d.retirado")}</span>` : ""}</div>
        <h2>${esc(v.n)}</h2>
        <p class="completo">${esc(v.f)}${L === "es" && v.es && v.es !== v.f ? ` · ${esc(v.es)}` : ""}</p>
        <div class="br-tabla">${MODOS_BR.map((m, i) => `<div style="--i:${i}"><small>${m}</small><b>${brTxt(v.br[i])}${v.cb ? difBR(v.cb.br?.[i], v.br[i]) : ""}</b>${v.cb && v.cb.br?.[i] != null && Math.abs(v.cb.br[i] - v.br[i]) > 0.05 ? `<span class="br-antes">${t("br.antes", { b: brTxt(v.cb.br[i]) })}</span>` : ""}</div>`).join("")}</div>
        ${v.brt ? `<p class="br-sub"><svg><use href="#i-tanque"/></svg>${t("br.tierra")}</p><div class="br-tabla">${[1, 2].map((i, k) => `<div style="--i:${k + 3}"><small>${MODOS_BR[i]}</small><b>${brTxt(v.brt[i])}${v.cb?.brt ? difBR(v.cb.brt[i], v.brt[i]) : ""}</b></div>`).join("")}</div>` : ""}
        ${v.brc ? `<p class="br-sub"><svg><use href="#i-misil"/></svg>${t("brc.titulo")}</p><div class="brc-lista">${v.brc.map((g, k) => `<div class="brc" style="--i:${k}"><div class="brc-armas">${g.armas.map((a) => `<span class="pildora">${esc(nombreArma(a))}</span>`).join("")}</div><div class="brc-br">${MODOS_BR.map((m, i) => `<span><small>${m}</small><b>${brTxt(g.br[i])}</b></span>`).join("")}${g.brt ? `<span class="tierra"><small><svg><use href="#i-tanque"/></svg>RB</small><b>${brTxt(g.brt[1])}</b></span>` : ""}</div></div>`).join("")}<p class="brc-nota">${t("brc.nota")}</p></div>` : ""}
        ${v.brn ? `<p class="br-sub"><svg><use href="#i-barco"/></svg>${t("br.naval")}</p><div class="br-tabla">${[0, 1].map((i, k) => `<div style="--i:${k + 5}"><small>${MODOS_BR[i]}</small><b>${brTxt(v.brn[i])}</b></div>`).join("")}</div>` : ""}
        <div class="ficha-avisos">${pildorasFicha(v)}</div>
        <div class="lector-acciones">
          <a class="boton primario" href="https://wiki.warthunder.com/unit/${encodeURIComponent(v.id)}" target="_blank" rel="noopener"><svg><use href="#i-externo"/></svg>${t("d.wiki")}</a>
          <button class="boton" id="ficha-fav"><svg style="fill:${fav ? "currentColor" : "none"}"><use href="#i-estrella"/></svg><span>${fav ? t("d.enfav") : t("d.addfav")}</span></button>
          <button class="boton ${Garaje.ids.has(v.id) ? "on" : ""}" data-garaje="${esc(v.id)}"><svg><use href="#i-check"/></svg><span>${Garaje.ids.has(v.id) ? t("gar.en") : t("gar.anadir")}</span></button>
          <button class="boton ${Cmp.ids.includes(v.id) ? "on" : ""}" data-cmp="${esc(v.id)}"><svg><use href="#i-comparar"/></svg><span>${Cmp.ids.includes(v.id) ? t("cmp.quitar") : t("cmp.anadir")}</span></button>
          <button class="boton" data-compartir="vehiculo" data-valor="${esc(v.id)}"><svg><use href="#i-compartir"/></svg><span>${t("comp.boton")}</span></button>
          <button class="boton" data-imagen="vehiculo" data-valor="${esc(v.id)}"><svg><use href="#i-descargar"/></svg><span>${t("img.boton")}</span></button>
        </div>
      </div>
    </div>
    <div class="datos-tabla">${datos.map(([a, x], i) => `<div class="dato" style="--i:${i}"><small>${a}</small><b>${x}</b></div>`).join("")}</div>
    <div id="ficha-guia" data-id="${esc(v.id)}"></div>
    <div id="ficha-notas" data-id="${esc(v.id)}"></div>
    <div id="ficha-hist" data-id="${esc(v.id)}"></div>
    <div id="ficha-rank" data-id="${esc(v.id)}"></div>
    <div id="ficha-mm" data-id="${esc(v.id)}"></div>
    <div id="ficha-duelo" data-id="${esc(v.id)}"></div>
    <div id="ficha-tray" data-id="${esc(v.id)}"></div>
    <div id="ficha-municion" data-id="${esc(v.id)}"></div>
    <div id="ficha-eco" data-id="${esc(v.id)}"></div>
    <div id="ficha-ofertas" data-id="${esc(v.id)}"></div>
    <div id="ficha-noticias" data-id="${esc(v.id)}"></div>
    <div id="ficha-precio" data-id="${esc(v.id)}"></div>
    <div id="ficha-calc" data-id="${esc(v.id)}"></div>
    <div id="ficha-mods" data-id="${esc(v.id)}"></div>
    <div id="ficha-tripu" data-id="${esc(v.id)}"></div>
    <div id="ficha-camos" data-id="${esc(v.id)}"></div>
    <div id="ficha-versiones" data-id="${esc(v.id)}"></div>
    <div id="ficha-armamento" data-id="${esc(v.id)}"><h3 class="seccion-titulo">${t("arm.titulo")}</h3><div class="esqueleto" style="height:90px;border-radius:12px"></div></div>
    ${enLineups.length ? `<h3 class="seccion-titulo">${t("d.enlineups")}</h3><div class="chips">${enLineups.map((l, i) => `<button class="chip" style="--i:${i}" data-lineup="${esc(l.id)}">${bandera(l.nacion)}${esc(luTexto(l, "titulo"))}</button>`).join("")}</div>` : ""}
    <div class="lector-acciones"><button class="boton" data-lineups-veh="${esc(v.id)}"><svg><use href="#i-capas"/></svg>${t("d.verlineups")}</button></div>
    <div id="ficha-otras" data-id="${esc(v.id)}"></div>
    ${parecidos.length ? `<h3 class="seccion-titulo">${t("d.parecidos", { p: esc(nacion(v.p)) })}</h3><div class="mini-lista">${parecidos.map((x, i) => `<button class="mini" style="--i:${i}" data-veh="${esc(x.id)}"><img src="${imgVehiculo(x.id)}" alt="" loading="lazy" fetchpriority="low"><span>${esc(x.n)} <small>${brTxt(x.br[1])}</small></span></button>`).join("")}</div>` : ""}
  </div>`, { hash: conHash ? `#vehiculo/${v.id}` : undefined });
  if (!conHash && hashAntesModal == null) hashAntesModal = "#vehiculos";
  // Desde la web se ve al momento la miniatura (ya descargada en la lista) y la foto grande se pone encima
  // cuando llega. Entrando por un enlace va directamente la grande, que index.html pide desde el principio.
  const fotoF = $(".ficha-img img", modal);
  if (fotoF?.dataset.grande) {
    const g = new Image();
    g.fetchPriority = "high";
    g.onload = () => { if (fotoF.isConnected) fotoF.src = g.src; };
    g.src = fotoF.dataset.grande;
  }
  // El resto de la ficha va en ficha.js (se descarga una vez; mientras, se ve la cabecera). Sus datos
  // (historial, armamento, ofertas...) se piden cuando ya se ve la foto, para que no le quiten la conexión.
  const fotoLista = fotoF && !fotoF.complete ? new Promise((r) => { fotoF.addEventListener("load", r, { once: true }); fotoF.addEventListener("error", r, { once: true }); setTimeout(r, 1500); }) : null;
  Promise.all([cargarFicha(), fotoLista]).then(([F]) => { if ($("#ficha-guia")?.dataset.id === v.id) F.pintarFicha(v); });
  Promise.resolve(fotoLista).then(() => pintarOtrasNaciones(v));
  // Si se vende en trade.gaijin.net, un botón que abre su página del mercado en otra pestaña
  const bFav = $("#ficha-fav");
  cargarPrecios().then((P) => {
    const x = P?.porId?.get(v.id);
    if (x && bFav.isConnected) bFav.insertAdjacentHTML("beforebegin", `<a class="boton" id="ficha-mercado" href="https://trade.gaijin.net/market/1067/${encodeURIComponent(x.hn)}" target="_blank" rel="noopener"><svg><use href="#i-tienda"/></svg>${t("tnd.f.vermercado")}</a>`);
  });
  $("#ficha-fav").onclick = (e) => {
    if (Veh.favoritos.has(v.id)) Veh.favoritos.delete(v.id); else Veh.favoritos.add(v.id);
    guardar("favoritos", [...Veh.favoritos]);
    const on = Veh.favoritos.has(v.id);
    $("svg", e.currentTarget).style.fill = on ? "currentColor" : "none";
    $("span", e.currentTarget).textContent = on ? t("d.enfav") : t("d.addfav");
    $$(`.vehiculo-fav[data-id="${CSS.escape(v.id)}"]`).forEach((x) => x.classList.toggle("on", on));
  };
}
/* «Si te gusta este, prueba…»: el vehículo más parecido de cada otra nación (mismo tipo, BR RB a ±0.7 y datos técnicos
   parecidos: velocidad, blindaje, penetración, giro… comparados en percentiles) */
function otrasNaciones(v) {
  const m = 1;
  if (v.br[m] == null) return [];
  const tp = TIPO_RANK(v);
  let cand = D.vehiculos.filter((x) => x.p !== v.p && x.c === v.c && !x.oc && !x.id.endsWith("_sm") && x.br[m] != null && Math.abs(x.br[m] - v.br[m]) <= 0.71 && TIPO_RANK(x) === tp);
  if (!cand.length) return [];
  const mets = (METRICAS[v.c] || []).map(([k]) => k);
  let dist, conDatos = false;
  if (mets.length && Rank.listo) {
    const g = [v, ...cand]; g.tipo = tp;
    const P = Rank.puntuar(g, v), pv = P.get(v.id)?.p || {};
    conDatos = mets.filter((k) => pv[k] != null).length >= 2;
    dist = (x) => {
      const px = P.get(x.id)?.p || {};
      const ks = mets.filter((k) => pv[k] != null && px[k] != null);
      const d = conDatos && ks.length >= 2 ? ks.reduce((s, k) => s + Math.abs(pv[k] - px[k]), 0) / ks.length : 0.5;
      return { d, total: d * 0.8 + Math.abs(x.br[m] - v.br[m]) * 0.3 };
    };
  } else {
    // Sin datos técnicos (barcos): por los tipos que comparten (lancha torpedera, cañonera…) y el BR
    const sv = new Set(v.st || []);
    const comun = (x) => { const sx = new Set(x.st || []); const i = [...sx].filter((y) => sv.has(y)).length; return i / Math.max(1, new Set([...sv, ...sx]).size); };
    dist = (x) => ({ d: null, total: Math.abs(x.br[m] - v.br[m]) + (1 - comun(x)) + ((x.st?.[0] || "") === (v.st?.[0] || "") ? 0 : 0.3) });
    if (sv.size && cand.some((x) => comun(x) > 0)) cand = cand.filter((x) => comun(x) > 0);
  }
  const orden = cand.map((x) => ({ v: x, ...dist(x) })).sort((a, b) => a.total - b.total);
  // El mismo modelo en otra nación (F-16A, F-16AM…) sale como mucho una vez: el resto, modelos distintos
  const familia = (x) => { const n = norm(x.n).replace(/[\s\-.]/g, ""); return (n.match(/^[a-z]+\d+/) || [n.slice(0, 6)])[0]; };
  const usadas = new Set(), porNac = new Map();
  for (const o of orden) {
    const fa = familia(o.v);
    if (porNac.has(o.v.p) || usadas.has(fa)) continue;
    porNac.set(o.v.p, o); usadas.add(fa);
  }
  return [...porNac.values()].slice(0, 5).map((o) => ({ ...o, pc: conDatos && o.d != null ? Math.round((1 - Math.min(1, o.d * 2)) * 100) : null }));
}
async function pintarOtrasNaciones(v) {
  const el = $("#ficha-otras");
  if (!el || el.dataset.id !== v.id) return;
  try { await Rank.preparar(); } catch (e) { /* sin datos técnicos: se compara solo por tipo y BR */ }
  if (el.dataset.id !== v.id || !el.isConnected) return;
  const l = otrasNaciones(v);
  if (!l.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<h3 class="seccion-titulo">${t("otn.titulo")}</h3><p class="nov-nota">${t("otn.sub")}</p>
    <div class="mini-lista">${l.map((o, i) => `<button class="mini" style="--i:${i}" data-veh="${esc(o.v.id)}"><img src="${imgVehiculo(o.v.id)}" alt="" loading="lazy" fetchpriority="low"><span>${bandera(o.v.p)}${esc(o.v.n)} <small>BR ${brTxt(o.v.br[1])}${o.pc != null ? ` · ${t("otn.pc", { n: o.pc })}` : ""}</small></span></button>`).join("")}</div>`;
  revelar(el);
}
/* La ficha completa (armamento, duelo, economía, trayectoria, extras...) y el comparador van en ficha.js */
let promFicha = null;
const cargarFicha = () => (promFicha ||= import("./ficha.js?v=20261219a").then((m) => m.instalar({ $, $$, Cmp, D, cargarMenciones, etiqueta, fechaDia, DIST, Eco, Garaje, Her, Inv, METRICAS, MODOS_BR, Notas, PAISES, ROMANOS, Rank, Veh, abrirModal, bandera, brTxt, cadenaInvestigacion, cargarArmamentoDe, cargarHistorial, cargarJSON, cargarOfertas, cargarRangos, cargarResumen, cargarTienda, celdaPen, compartir, contar, cuentaAtras, diaRelativo, difBR, esc, fechaLarga, filaOferta, fmtKmh, guardar, iconoProy, imgVehiculo, investigado, leer, locale, moverPastilla, nacion, nomL, norm, num, plegarFicha, prepararPleg, proyectilesDe, revelar, segmentos, silueta, slNeto, t, tipo, trStat, trValor, trozoDe, get L() { return L; } })));
let promCalc = null;
const cargarCalc = () => (promCalc ||= import("./calc.js?v=20261219a").then((m) => m.instalar({ $, D, t, esc, num, brTxt, bandera, nacion, tipo, imgVehiculo, leer, guardar, chipsSel, PAISES, ROMANOS, investigado, cargarJSON, locale, CATS_HER, nomL, norm, aviso, revelar, cargarFicha, fechaLarga, get L() { return L; } })));
async function abrirComparador() { (await cargarFicha()).abrirComparador(); }
document.addEventListener("click", (e) => {
  const m = e.target.closest("[data-veh]");
  if (m) { abrirVehiculo(m.dataset.veh); return; }
  const lv = e.target.closest("[data-lineups-veh]");
  if (lv) {
    const v = D.porId.get(lv.dataset.lineupsVeh);
    hashAntesModal = null;
    cerrarModal();
    Lu.modo = { tierra: "tierra_rb", aviacion: "aire_rb", helicopteros: "helis", flota: "naval_flota", costera: "naval_costera" }[v.c] || "tierra_rb";
    Lu.nacion = v.p; Lu.variante = "todas"; Lu.brMin = Lu.brMax = null; Lu.q = norm(v.n);
    location.hash = "#lineups";
    setTimeout(async () => {
      $("#lu-buscar").value = v.n;
      if (Lu.montado) { Lu.pintarSegmentos(); await Lu.pintar(true); } else await Lu.iniciar();
    }, 300);
    return;
  }
  const l = e.target.closest("[data-lineup]");
  if (l) {
    const lu = D.lineups.lineups.find((x) => x.id === l.dataset.lineup);
    if (!lu) return;
    hashAntesModal = null;
    cerrarModal();
    Lu.modo = lu.modo; Lu.nacion = "todas"; Lu.variante = "recomendadas"; Lu.q = ""; Lu.brMin = Lu.brMax = null;
    location.hash = "#lineups";
    setTimeout(async () => {
      if (Lu.montado) { Lu.pintarSegmentos(); await Lu.pintar(true); } else await Lu.iniciar();
      const card = $(`.lineup[data-id="${CSS.escape(lu.id)}"]`);
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
      card?.animate([{ boxShadow: "0 0 0 0 var(--acento)" }, { boxShadow: "0 0 0 4px var(--acento)" }, { boxShadow: "0 0 0 0 transparent" }], { duration: 1600 });
    }, 350);
  }
});

/* ====================================================================== */
/* PRÓXIMOS                                                               */
/* ====================================================================== */
const Prox = { filtro: "todos" };
async function cargarProximos(pre) {
  const antes = new Set((D.proximos?.vehiculos || []).map((p) => p.clave));
  try { D.proximos = await (pre || cargarJSON("datos/proximos.json")); } catch (e) { D.proximos = { vehiculos: [] }; }
  if (antes.size) for (const p of D.proximos.vehiculos.filter((x) => !antes.has(x.clave) && x.estado !== "en_juego")) notificar(t("av.nuevovehiculo", { n: p.nombre }), (L === "es" && p.resumen_es) || p.resumen || "", "#proximos");
  pintarProximos();
}
// Un anuncio puede llegar a varias naciones a la vez (el F-35A: EE. UU., Alemania, Gran Bretaña...)
const nacsP = (p) => (p.naciones?.length ? p.naciones : [p.nacion]);
function pintarProximos() {
  const todos = D.proximos?.vehiculos || [];
  const pend = todos.filter((p) => p.estado !== "en_juego");
  const disp = todos.filter((p) => p.estado === "en_juego");
  const naciones = [...new Set(pend.flatMap(nacsP))];
  const corte = D.proximos?.ultima_actualizacion_mayor;
  $("#prox-estadisticas").innerHTML = [
    [t("prox.anunciados"), pend.length, true],
    [t("prox.naciones"), naciones.length, true],
    [t("prox.wip"), pend.filter((p) => p.estado === "wip").length, true],
    [t("prox.ultima"), corte ? new Date(corte + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "short" }) : "—", false],
  ].map(([a, v, n], i) => `<div class="estadistica revela" style="--i:${i}"><small>${a}</small><b ${n ? `data-contar="${v}"` : ""}>${n ? 0 : esc(v)}</b></div>`).join("");
  setTimeout(() => $$("#prox-estadisticas [data-contar]").forEach((b) => contar(b, Number(b.dataset.contar))), 200);
  const ops = [["todos", t("prox.todos"), pend.length], ...naciones.map((p) => [p, nacion(p), pend.filter((x) => nacsP(x).includes(p)).length])];
  $("#prox-filtros").innerHTML = ops.map(([k, x, n], i) => `<button class="chip ${Prox.filtro === k ? "activo" : ""}" style="--i:${i}" data-k="${esc(k)}">${k !== "todos" ? bandera(k) : ""}${esc(x)} <span class="n">${n}</span></button>`).join("");
  const lista = pend.filter((p) => Prox.filtro === "todos" || nacsP(p).includes(Prox.filtro));
  $("#prox-lista").innerHTML = lista.length ? lista.map((p, i) => tarjetaAnuncio(p, i)).join("") : `<div class="vacio"><svg><use href="#i-radar"/></svg><p>${t("prox.vacio")}</p></div>`;
  $("#prox-disponibles").innerHTML = disp.length ? `<h3 class="seccion-titulo">${t("prox.disponibles")}</h3><div class="linea-tiempo">${disp.map((p, i) => tarjetaAnuncio(p, i)).join("")}</div>` : "";
  pintarActualizacion();
  pintarEstimacion();
  revelar($("#vista-proximos"));
}
function tarjetaAnuncio(p, i) {
  const v = p.en_juego && D.porId.get(p.en_juego);
  const es = L === "es";
  const tipoTxt = es && p.tipo_es ? p.tipo_es : p.tipo;
  const resumen = es && p.resumen_es ? p.resumen_es : p.resumen;
  const vistazo = es && p.vistazo_es?.length ? p.vistazo_es : p.vistazo;
  return `<article class="anuncio revela" style="--i:${i}">
    <div class="anuncio-media"><img src="${esc(p.imagen || p.miniatura)}" data-alt="${esc(p.miniatura)}" alt="" loading="lazy"></div>
    <div class="anuncio-texto">
      <div class="meta">${nacsP(p).length > 1 ? `<span class="banderas" title="${esc(nacsP(p).map(nacion).join(", "))}">${nacsP(p).map((x) => bandera(x)).join("")}</span><span>${t("prox.nnaciones", { n: nacsP(p).length })}</span>` : `${bandera(p.nacion)}<span>${esc(nacion(p.nacion))}</span>`}<span class="pildora">${t("prox.rango", { r: ROMANOS[p.rango] || "?" })}</span><span>${esc(tipoTxt)}</span><span class="estado ${p.estado}">${t(`estado.${p.estado}`)}</span>${p.evento ? `<span class="pildora evento">${t("prox.evento")}</span>` : ""}</div>
      <h2>${esc(p.nombre)}</h2>
      ${resumen ? `<p>${esc(resumen)}</p>` : ""}
      ${vistazo?.length ? `<ul class="vistazo">${vistazo.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <div class="anuncio-acciones">
        <button class="boton primario" data-noticia="${p.noticia}"><svg><use href="#i-noticias"/></svg>${t("prox.leer")}</button>
        ${v ? `<button class="boton" data-veh="${esc(v.id)}"><svg><use href="#i-tanque"/></svg>${t("prox.ficha")}</button>` : ""}
        <span class="meta" style="margin-left:auto">${esc(diaRelativo(p.fecha))}</span>
      </div>
    </div></article>`;
}
/* Próxima actualización: los vehículos que en los archivos del juego ya tienen fecha de salida futura, los cambios de BR
   anunciados que aún no se han aplicado y lo que de todo eso toca a tu garaje y a tus favoritos */
const Act = { cat: "todas", nac: "todas" };
const hoyISO = () => new Date().toLocaleDateString("sv");
const tarjetaAct = (v, i, f0) => `<button class="parche-v" style="--i:${i % 16}" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span><b>${esc(v.n)}</b><small>${bandera(v.p)}${esc(operador(v) || nacion(v.p))} · ${esc(tipo(v.st[0]))} · BR ${brTxt(v.br[1])}${v.o !== "arbol" ? ` · ${t(`obt.corto.${v.o}`)}` : ""}${v.fs !== f0 ? ` · ${esc(diaCorto(new Date(v.fs + "T00:00:00")))}` : ""}</small></span></button>`;
const tarjetaPrevista = (f, i) => {
  const v = D.porId.get(f.id);
  const cambios = [["AB", f.ab], ["RB", f.rb], ["SB", f.sb]].filter(([, x]) => x).map(([m, x]) => `${m} ${brTxt(x[0])}→${brTxt(x[1])}`).join(" · ");
  return `<button class="parche-v" style="--i:${i % 16}" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span><b>${esc(v.n)}</b><small>${bandera(v.p)}${cambios}</small></span></button>`;
};
/* Datos sacados del archivo de noticias (historico.py) */
const Hist = { h: null, v: null, ph: null, pv: null };
const cargarHistoria = () => (Hist.ph ||= cargarJSON("datos/noticias-archivo/historia.json").then((d) => (Hist.h = d), () => { Hist.ph = null; return null; }));
const cargarMenciones = () => (Hist.pv ||= cargarJSON("datos/noticias-archivo/vehiculos.json").then((d) => (Hist.v = d), () => { Hist.pv = null; return null; }));
const diasEntre = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
const sumarDias = (f, n) => new Date(Date.parse(f + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const medianaN = (l) => { const s = [...l].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const fechaDia = (iso) => new Date(iso + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "short" });
/* Próxima actualización grande: si ya hay avance (teaser/trailer), avance + lo que suele tardar en salir;
   si no, última salida + lo que suele pasar entre una y otra. Con las 8-10 últimas, que el ritmo ha cambiado */
function estimarActualizacion(h) {
  const act = h?.actualizaciones || [];
  const salidas = act.filter((a) => a.salida);
  if (salidas.length < 5) return null;
  const ult = salidas.slice(-9);
  const inter = ult.slice(1).map((a, i) => diasEntre(ult[i].salida[0], a.salida[0]));
  const gaps = salidas.filter((a) => a.avance).slice(-10).map((a) => diasEntre(a.avance[0], a.salida[0]));
  const pend = act.at(-1)?.salida ? null : act.at(-1);
  const conAvance = !!pend && gaps.length >= 3;
  const base = conAvance ? pend.avance[0] : salidas.at(-1).salida[0];
  const l = conAvance ? gaps : inter;
  const med = medianaN(l), min = Math.min(...l), max = Math.max(...l);
  return { conAvance, pend, ultima: salidas.at(-1), base, med, min, max, k: l.length, fecha: sumarDias(base, med), desde: sumarDias(base, min), hasta: sumarDias(base, max),
    medInter: medianaN(inter), medGap: gaps.length ? medianaN(gaps) : null, lista: salidas.slice(-10).reverse() };
}
async function pintarEstimacion() {
  const cont = $("#prox-estimacion");
  if (!cont) return;
  const h = await cargarHistoria();
  const e = estimarActualizacion(h);
  if (!e) { cont.innerHTML = ""; return; }
  const hoy = hoyISO();
  const dm = D.vehiculos?.filter((v) => v.fs && v.fs > hoy && !v.oc).map((v) => v.fs).sort()[0];
  const dias = diasEntre(hoy, e.fecha);
  const tarde = hoy > e.hasta;
  const nom = (a) => `${esc(a.nombre)}${a.ver ? ` <small>${esc(a.ver)}</small>` : ""}`;
  const enlace = (x) => x ? `<button class="enlace" data-noticia="${esc(x[1])}" data-nfecha="${esc(x[0])}">${esc(fechaDia(x[0]))} ${x[0].slice(0, 4)}</button>` : "—";
  cont.innerHTML = `<section class="act estim revela" aria-labelledby="estim-titulo">
    <div class="act-cab"><div><small>${t("pact.titulo")}</small>
      <h3 id="estim-titulo">${e.conAvance ? t("pact.llega", { n: esc(e.pend.nombre) }) : t("pact.siguiente")}</h3>
      <p class="nov-nota">${e.conAvance ? t("pact.nota.avance", { f: esc(fechaLarga(e.pend.avance[0])), k: e.k, d: e.med, a: e.min, b: e.max })
        : t("pact.nota.inter", { n: esc(e.ultima.nombre), f: esc(fechaLarga(e.ultima.salida[0])), k: e.k, d: e.med, a: e.min, b: e.max, g: e.medGap ?? "—" })}</p>
      ${tarde ? `<p class="nov-nota"><b>${t("pact.tarde")}</b></p>` : ""}
      ${dm ? `<p class="nov-nota">${t("pact.datamine", { f: esc(fechaLarga(dm)) })}</p>` : ""}</div>
      <div class="act-cuenta estim-cuenta"><small>${t("pact.hacia")}</small><b>${esc(fechaDia(e.fecha))}</b><small>${t("pact.entre", { a: esc(fechaDia(e.desde)), b: esc(fechaDia(e.hasta)) })}</small>${!tarde && dias > 0 ? `<small>${t("pact.endias", { n: dias })}</small>` : ""}</div></div>
    <details class="parche-bloque"><summary><svg><use href="#i-flecha"/></svg>${t("pact.historial", { n: e.lista.length })}</summary>
      <div class="estim-tabla"><div class="estim-fila cab"><span>${t("pact.c.nombre")}</span><span>${t("pact.c.avance")}</span><span>${t("pact.c.salida")}</span><span>${t("pact.c.dias")}</span></div>
      ${e.conAvance ? `<div class="estim-fila prox"><span>${nom(e.pend)}</span><span>${enlace(e.pend.avance)}</span><span>≈ ${esc(fechaDia(e.fecha))}</span><span>—</span></div>` : ""}
      ${e.lista.map((a) => `<div class="estim-fila"><span>${nom(a)}</span><span>${enlace(a.avance)}</span><span>${enlace(a.salida)}</span><span>${a.avance ? diasEntre(a.avance[0], a.salida[0]) : "—"}</span></div>`).join("")}</div>
      <p class="pen-nota">${t("pact.aviso", { n: (h.actualizaciones || []).filter((a) => a.salida).length, a: (h.actualizaciones || [])[0]?.salida?.[0].slice(0, 4) || "" })}</p></details>
  </section>`;
  revelar(cont);
}
function pintarActualizacion() {
  const cont = $("#prox-actualizacion");
  if (!cont || !D.vehiculos?.length) return;
  const hoy = hoyISO();
  const vs = D.vehiculos.filter((v) => v.fs && v.fs > hoy && !v.oc);
  if (!vs.length) { cont.innerHTML = ""; return; }
  if (!promPrevistos) cargarPrevistos().then(() => { if (Nov.seg === "proximos") pintarActualizacion(); });
  const f0 = [...new Set(vs.map((v) => v.fs))].sort()[0];
  const dias = Math.max(0, Math.round((new Date(f0 + "T00:00:00") - new Date(hoy + "T00:00:00")) / 864e5));
  const prev = Nov.previstos ? (Nov.previstos.filas || []).filter((f) => f.id && D.porId.has(f.id) && Nov.estadoPrevisto(f) === "pendiente") : null;
  const naciones = PAISES.filter((p) => vs.some((v) => v.p === p));
  if (Act.nac !== "todas" && !naciones.includes(Act.nac)) Act.nac = "todas";
  const cats = CATS_NOV[Act.cat];
  const orden = (a, b) => a.fs.localeCompare(b.fs) || PAISES.indexOf(a.p) - PAISES.indexOf(b.p) || a.r - b.r || (a.br[1] ?? 0) - (b.br[1] ?? 0);
  const lista = vs.filter((v) => (!cats || cats.includes(v.c)) && (Act.nac === "todas" || v.p === Act.nac)).sort(orden);
  // Lo tuyo: los nuevos de las naciones que juegas (según tu garaje) y los BR anunciados de tus vehículos y favoritos
  const mios = new Set([...Garaje.ids, ...Veh.favoritos]);
  const tusNac = new Set([...Garaje.ids].map((id) => D.porId.get(id)?.p).filter(Boolean));
  const nuevosTuyos = vs.filter((v) => tusNac.has(v.p)).sort(orden);
  const brTuyos = (prev || []).filter((f) => mios.has(f.id));
  let tuyo;
  if (!mios.size) tuyo = `<p class="nov-nota">${t("act.singaraje")} <a href="#mio/garaje">${t("act.irgaraje")}</a></p>`;
  else if (!nuevosTuyos.length && !brTuyos.length) tuyo = `<p class="nov-nota">${t("act.tuyo.nada")}</p>`;
  else tuyo = (brTuyos.length ? `<p class="act-sub">${t("act.tuyo.br", { n: brTuyos.length })}</p><div class="parche-lista">${brTuyos.map(tarjetaPrevista).join("")}</div>` : "")
    + (nuevosTuyos.length ? `<p class="act-sub">${t("act.tuyo.nuevos", { n: nuevosTuyos.length })}</p><div class="parche-lista">${nuevosTuyos.map((v, i) => tarjetaAct(v, i, f0)).join("")}</div>` : "");
  cont.innerHTML = `<section class="act revela" aria-labelledby="act-titulo">
    <div class="act-cab"><div><small>${t("act.titulo")}</small><h3 id="act-titulo">${t("act.llega", { f: esc(fechaLarga(f0)) })}</h3><p class="nov-nota">${t("act.nota")}</p></div>
      <div class="act-cuenta"><b>${dias}</b><small>${t(dias === 1 ? "act.dia" : "act.dias")}</small></div></div>
    <div class="estadisticas act-est">${[[t("act.nuevos"), vs.length], [t("act.naciones"), naciones.length], [t("act.arbol"), vs.filter((v) => v.o === "arbol").length], [t("act.prev"), prev ? prev.length : "…"]]
      .map(([a, n]) => `<div class="estadistica"><small>${a}</small><b>${n}</b></div>`).join("")}</div>
    <div class="act-tuyo"><h4>${t("act.tuyo")}</h4>${tuyo}</div>
    <details class="parche-bloque act-todos" open><summary><svg><use href="#i-flecha"/></svg>${t("act.vehiculos", { n: vs.length })}</summary>
      <div class="chips compactos">${chipsCat(Act.cat, "data-act-cat")}</div>
      <div class="chips compactos">${[["todas", t("prox.todos"), vs.length], ...naciones.map((p) => [p, nacion(p), vs.filter((v) => v.p === p).length])].map(([k, x, n]) => `<button class="chip ${Act.nac === k ? "activo" : ""}" data-act-nac="${k}">${k !== "todas" ? bandera(k) : ""}${esc(x)} <span class="n">${n}</span></button>`).join("")}</div>
      <div class="parche-lista">${lista.map((v, i) => tarjetaAct(v, i, f0)).join("") || `<p class="nov-nota">${t("res.nada")}</p>`}</div></details>
    ${prev?.length ? `<details class="parche-bloque"><summary><svg><use href="#i-flecha"/></svg>${t("act.br", { n: prev.length })}</summary><p class="nov-nota">${t("act.br.nota")} <a href="#proximos/previstos">${t("nov.previstos")}</a></p><div class="parche-lista">${prev.slice(0, 120).map(tarjetaPrevista).join("")}</div></details>` : ""}
  </section>`;
  revelar(cont);
}
$("#prox-actualizacion").addEventListener("click", (e) => {
  const c = e.target.closest("[data-act-cat]");
  if (c) { Act.cat = c.dataset.actCat; pintarActualizacion(); return; }
  const n = e.target.closest("[data-act-nac]");
  if (n) { Act.nac = n.dataset.actNac; pintarActualizacion(); }
});
$("#prox-filtros").addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (c) { Prox.filtro = c.dataset.k; pintarProximos(); } });
document.addEventListener("click", (e) => { const b = e.target.closest("[data-noticia]"); if (b) abrirNoticia(Number(b.dataset.noticia), true, b.dataset.nfecha || null); });

/* ====================================================================== */
/* LINEUPS                                                                */
/* ====================================================================== */
const luTexto = (l, k) => (l.auto ? textoAuto(l)[k] : (L !== "es" && l.en?.[k]) || l[k]);
const Lu = { modo: leer("lu-modo", "tierra_rb"), nacion: "todas", variante: "todas", brMin: null, brMax: null, q: "", montado: false, lista: [], pintados: 0, cargando: null };
D.luAuto = {};
D.luIndice = {};

/* Textos de las lineups automáticas: se componen aquí en el idioma de la web */
const VAR_TXT = {
  es: { arbol: "Solo árbol", premium: "Con premium", blindaje: "Blindaje", movilidad: "Movilidad", cazas: "Cazas", ataque: "Ataque a tierra", pesados: "Barcos pesados", ligeros: "Barcos ligeros", torpedos: "Torpederas", canoneras: "Cañoneras", ataque_h: "Ataque", utilitarios: "Utilitarios", trio: "Trío", pareja: "Pareja" },
  en: { arbol: "Tech tree only", premium: "With premiums", blindaje: "Armour", movilidad: "Mobility", cazas: "Fighters", ataque: "Ground attack", pesados: "Heavy ships", ligeros: "Light ships", torpedos: "Torpedo boats", canoneras: "Gunboats", ataque_h: "Attack", utilitarios: "Utility", trio: "Trio", pareja: "Pair" },
};
const VAR_TITULO = {
  es: { arbol: "{b} y compañía", premium: "{b} con premium", blindaje: "Blindaje pesado: {b}", movilidad: "Ataque rápido: {b}", cazas: "Escuadrilla de cazas: {b}", ataque: "Ataque a tierra: {b}", pesados: "Flota pesada: {b}", ligeros: "Flota ligera: {b}", torpedos: "Torpederas: {b}", canoneras: "Cañoneras: {b}", ataque_h: "Helicópteros de ataque: {b}", utilitarios: "Helicópteros ligeros: {b}", trio: "Trío con {b}", pareja: "Pareja con {b}" },
  en: { arbol: "{b} and company", premium: "{b} with premiums", blindaje: "Heavy armour: {b}", movilidad: "Fast attack: {b}", cazas: "Fighter squadron: {b}", ataque: "Ground attack: {b}", pesados: "Heavy fleet: {b}", ligeros: "Light fleet: {b}", torpedos: "Torpedo boats: {b}", canoneras: "Gunboats: {b}", ataque_h: "Attack helicopters: {b}", utilitarios: "Light helicopters: {b}", trio: "Trio with {b}", pareja: "Pair with {b}" },
};
const CONSEJO = {
  es: {
    mejor: "Saca primero el {x}: es el de BR más alta de la lineup.",
    explorador: "Usa el {x} para explorar y capturar puntos al principio.",
    antiaereo: "Guarda el {x} para cuando aparezcan aviones o helicópteros.",
    aire: "Cuando tengas puntos de aparición, el {x} da apoyo aéreo.",
    heli: "El {x} rinde mejor disparando desde detrás de colinas; cuidado con los antiaéreos.",
    cazacarros: "El {x} rinde mejor emboscando desde lejos que en primera línea.",
    caza: "Con el {x}, gana altura antes de entrar en combate.",
    ataque: "El {x} va a por los objetivos de tierra y las bases.",
    bombardero: "Con el {x}, sube alto y bombardea las bases o el aeródromo.",
    naval: "El {x} es el que más aguanta: úsalo para capturar los puntos.",
    premium: "Incluye vehículos premium ({x}); si no los tienes, mira la versión «Solo árbol».",
  },
  en: {
    mejor: "Start with the {x}: it has the highest BR in the lineup.",
    explorador: "Use the {x} to scout and capture points early.",
    antiaereo: "Save the {x} for when planes or helicopters show up.",
    aire: "Once you have enough spawn points, the {x} gives air support.",
    heli: "The {x} works best firing from behind hills; watch out for SPAA.",
    cazacarros: "The {x} is better at ambushing from range than on the front line.",
    caza: "In the {x}, gain altitude before engaging.",
    ataque: "The {x} goes after ground targets and bases.",
    bombardero: "In the {x}, climb high and bomb the bases or the airfield.",
    naval: "The {x} is the toughest: use it to capture points.",
    premium: "Includes premium vehicles ({x}); if you don't own them, check the “Tech tree only” version.",
  },
};
function textoAuto(l) {
  if (l._txt && l._txt.L === L) return l._txt;
  const vs = l.vehiculos.map((x) => ({ ...x, v: D.porId.get(x.id) })).filter((x) => x.v);
  const mejor = vs[0]?.v.n || "";
  const cuenta = {};
  vs.forEach((x) => (cuenta[x.rol] = (cuenta[x.rol] || 0) + 1));
  const comp = Object.entries(cuenta).map(([r, n]) => `${n}× ${rol(r)}`).join(" · ");
  const prem = vs.filter((x) => x.v.o !== "arbol").map((x) => x.v.n);
  const igual = Math.abs(l.b - l.top) < 0.05;
  const desc = L === "es"
    ? `${comp}. ${igual ? `Todos a BR ${brTxt(l.top)}` : `Todos entre BR ${brTxt(l.b)} y ${brTxt(l.top)}`} en ${modoNombre(l.modo)}.`
    : `${comp}. ${igual ? `All at BR ${brTxt(l.top)}` : `All between BR ${brTxt(l.b)} and ${brTxt(l.top)}`} in ${modoNombre(l.modo)}.`;
  const C = CONSEJO[L] || CONSEJO.en;
  const consejos = [C.mejor.replace("{x}", mejor)];
  const naval = l.modo.startsWith("naval");
  for (const r of ["explorador", "cazacarros", "antiaereo", "aire", "heli", "caza", "ataque", "bombardero"]) {
    const x = vs.find((y, k) => y.rol === r && k > 0);
    if (x && C[r] && consejos.length < 4) consejos.push(C[r].replace("{x}", x.v.n));
  }
  if (naval && vs[1]) consejos.push(C.naval.replace("{x}", vs[0].v.n));
  if (prem.length) consejos.push(C.premium.replace("{x}", prem.slice(0, 3).join(", ")));
  l._txt = { L, titulo: (VAR_TITULO[L] || VAR_TITULO.en)[l.var].replace("{b}", mejor), estilo: (VAR_TXT[L] || VAR_TXT.en)[l.var], descripcion: desc, consejos };
  return l._txt;
}

async function cargarAuto(modo) {
  if (D.luAuto[modo]) return D.luAuto[modo];
  const d = await cargarJSON(`datos/lineups/${modo}.json`, false).catch(() => ({ lineups: [] }));
  D.luAuto[modo] = d.lineups.map((x, k) => ({
    id: `a-${modo}-${k}`, auto: true, modo, nacion: x.p, top: x.t, b: x.b, var: x.var,
    vehiculos: x.v.map(([id, r]) => ({ id, rol: r })),
  })).filter((l) => l.vehiculos.every((x) => D.porId.has(x.id)));
  D.luAuto[modo].forEach((l) => (l._q = norm(l.vehiculos.map((x) => D.porId.get(x.id).n).join(" "))));
  return D.luAuto[modo];
}
const totalModo = (k) => (D.luIndice[k] || 0) + D.lineups.lineups.filter((l) => l.modo === k).length;
Lu.pintarSegmentos = function () {
  segmentos($("#lu-modos"), Object.keys(D.lineups.modos).map((k) => [k, esc(modoNombre(k)), totalModo(k)]), this.modo, (v) => {
    this.modo = v; this.nacion = "todas"; this.variante = "todas"; this.brMin = this.brMax = null;
    guardar("lu-modo", v); this.pintar(true);
  });
};
Lu.iniciar = async function () {
  if (!D.vehiculos.length) return;
  if (!D.lineups) { await cargarLineups(); if (vistaActual !== "lineups") return; }
  if (!this.montado) {
    this.montado = true;
    D.luIndice = await cargarJSON("datos/lineups/indice.json", false).catch(() => ({}));
    this.pintarSegmentos();
    let tq;
    $("#lu-buscar").addEventListener("input", (e) => { clearTimeout(tq); tq = setTimeout(() => { this.q = norm(e.target.value); this.pintar(); }, 150); });
    $("#lu-br-min").addEventListener("change", (e) => { this.brMin = e.target.value === "" ? null : Number(e.target.value); this.pintar(); });
    $("#lu-br-max").addEventListener("change", (e) => { this.brMax = e.target.value === "" ? null : Number(e.target.value); this.pintar(); });
    $("#lu-variantes").addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (c) { this.variante = c.dataset.k; this.pintar(); } });
    new IntersectionObserver((ents) => { if (ents[0].isIntersecting) this.pintarMas(); }, { rootMargin: "800px" }).observe($("#lu-centinela"));
  }
  this.pintar(true);
};
Lu.brDe = function (id, modoKey) {
  const v = D.porId.get(id); const m = D.lineups.modos[modoKey];
  if (!v || !m) return null;
  return this.brEn(v, modoKey, m.i);
};
/* BR del vehículo en el modo i (0 AB, 1 RB, 2 SB) dentro de un tipo de batalla: en tierra, los aviones usan su BR de tierra */
Lu.brEn = function (v, modoKey, i) {
  if (modoKey.startsWith("tierra") && v.c === "aviacion" && Array.isArray(v.brt) && v.brt[i] != null) return v.brt[i];
  return v.br[i];
};
Lu.filaTres = function (brs, sel) {
  return `<span class="lu-tres">${MODOS_BR.map((m, i) => `<span class="${i === sel ? "sel" : ""}"><i>${m}</i>${brTxt(brs[i])}</span>`).join("")}</span>`;
};
Lu.tarjetaVeh = function (it, modoKey, tope, i) {
  const v = D.porId.get(it.id);
  if (!v) return "";
  const b = this.brDe(it.id, modoKey);
  const fuera = tope != null && b != null && b < tope - 1.01;
  const sel = D.lineups.modos[modoKey]?.i ?? 1;
  return `<button class="lu-v ${fuera ? "fuera" : ""} ${v.o !== "arbol" ? "lu-" + v.o : ""}" style="--i:${i}" data-veh="${esc(v.id)}" title="${esc(v.f)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span>${esc(v.n)}</span><small>${esc(rol(it.rol))}</small>${this.filaTres([0, 1, 2].map((k) => this.brEn(v, modoKey, k)), sel)}</button>`;
};
Lu.cabeceraTres = function (items, modoKey) {
  const vs = items.map((x) => D.porId.get(x.id)).filter(Boolean);
  if (!vs.length) return "";
  const sel = D.lineups.modos[modoKey]?.i ?? 1;
  return `<div class="lu-cab-tres">${MODOS_BR.map((m, i) => {
    const bs = vs.map((v) => this.brEn(v, modoKey, i)).filter((b) => b != null);
    if (!bs.length) return "";
    const hi = Math.max(...bs), lo = Math.min(...bs);
    return `<span class="${i === sel ? "sel" : ""}"><small>${m}</small><b>${brTxt(hi)}</b><em>${lo !== hi ? t("lu.desde", { b: brTxt(lo) }) : "&nbsp;"}</em></span>`;
  }).join("")}</div>`;
};
Lu.tarjeta = function (l, i) {
  const brs = l.vehiculos.map((x) => this.brDe(x.id, l.modo)).filter((b) => b != null);
  const tope = brs.length ? Math.max(...brs) : null;
  const min = brs.length ? Math.min(...brs) : null;
  const desfase = !l.auto && tope != null && tope - min > 1.01 && !l.modo.startsWith("helis") && !l.modo.startsWith("aire");
  const consejos = luTexto(l, "consejos") || [];
  return `<article class="lineup revela ${l.auto ? "" : "recomendada"}" style="--i:${i % 6}" data-id="${esc(l.id)}">
    <div class="lineup-cab">${bandera(l.nacion)}<div><h3>${esc(luTexto(l, "titulo"))}</h3><div class="meta"><span>${esc(nacion(l.nacion))}</span>${l.auto ? "" : `<span class="pildora destacada-lu">★ ${t("lu.recomendada")}</span>`}<span class="pildora">${esc(luTexto(l, "estilo"))}</span><span>${t("lu.vehiculos", { n: l.vehiculos.length })}</span></div></div></div>
    ${this.cabeceraTres(l.vehiculos, l.modo)}
    <p>${esc(luTexto(l, "descripcion"))}</p>
    <div class="lineup-vehiculos">${l.vehiculos.map((x, j) => this.tarjetaVeh(x, l.modo, desfase ? tope : null, j)).join("")}</div>
    ${desfase ? `<p class="aviso-br">${t("lu.desfase")}</p>` : ""}
    ${consejos.length ? `<details class="consejos"><summary><svg><use href="#i-flecha"/></svg>${t("lu.consejos", { n: consejos.length })}</summary><ul>${consejos.map((c, k) => `<li style="--i:${k}">${esc(c)}</li>`).join("")}</ul></details>` : ""}
    <div class="lineup-pie"><button class="boton" data-lucmp="${esc(l.modo)}/${esc(l.vehiculos.map((x) => x.id).join(","))}" data-titulo="${esc(luTexto(l, "titulo"))}"><svg><use href="#i-comparar"/></svg>${t("lcmp.boton")}</button><button class="boton" data-compartir="lineup" data-valor="${esc(l.modo)}/${esc(l.vehiculos.map((x) => x.id).join(","))}" aria-label="${esc(t("comp.boton"))}"><svg><use href="#i-compartir"/></svg>${t("comp.boton")}</button><button class="boton" data-generar="${esc(l.modo)}|${esc(l.nacion)}|${tope ?? ""}"><svg><use href="#i-dado"/></svg>${t("lu.parecida")}</button></div>
  </article>`;
};
Lu.pintar = async function (cambioModo) {
  const modo = this.modo;
  if (cambioModo) {
    $("#lu-lista").innerHTML = Array.from({ length: 4 }, () => `<div class="esqueleto" style="height:420px;border-radius:18px"></div>`).join("");
    $("#lu-buscar").value = this.q ? $("#lu-buscar").value : "";
  }
  const auto = await cargarAuto(modo);
  if (modo !== this.modo) return;
  const curadas = D.lineups.lineups.filter((l) => l.modo === modo).map((l) => {
    if (l.top == null) { const bs = l.vehiculos.map((x) => this.brDe(x.id, modo)).filter((b) => b != null); l.top = Math.max(...bs); l.b = Math.min(...bs); }
    if (l._q == null) l._q = norm(l.vehiculos.map((x) => D.porId.get(x.id)?.n || "").join(" ") + " " + l.titulo + " " + (l.en?.titulo || ""));
    return l;
  });
  const todas = [...curadas, ...auto];
  // Naciones, BR y versiones disponibles en este modo
  const nac = PAISES.filter((p) => todas.some((l) => l.nacion === p));
  $("#lu-naciones").innerHTML = [["todas", t("lu.todas"), todas.length], ...nac.map((p) => [p, nacion(p), todas.filter((l) => l.nacion === p).length])]
    .map(([k, x, n], i) => `<button class="chip ${this.nacion === k ? "activo" : ""}" style="--i:${i}" data-k="${k}">${k !== "todas" ? bandera(k) : ""}${esc(x)} <span class="n">${num(n)}</span></button>`).join("");
  const brs = [...new Set(todas.map((l) => l.top))].sort((a, b) => a - b);
  const opc = (sel, vacio) => `<option value="">${vacio}</option>` + brs.map((b) => `<option value="${b}" ${sel === b ? "selected" : ""}>${brTxt(b)}</option>`).join("");
  $("#lu-br-min").innerHTML = opc(this.brMin, t("lu.brcualquiera"));
  $("#lu-br-max").innerHTML = opc(this.brMax, t("lu.brcualquiera"));
  const vars = [...new Set(auto.map((l) => l.var))];
  $("#lu-variantes").innerHTML = [["todas", t("lu.todas")], ["recomendadas", "★ " + t("lu.recomendadas")], ...vars.map((k) => [k, (VAR_TXT[L] || VAR_TXT.en)[k]])]
    .filter(([k]) => k !== "recomendadas" || curadas.length)
    .map(([k, x], i) => `<button class="chip ${this.variante === k ? "activo" : ""}" style="--i:${i}" data-k="${k}">${esc(x)}</button>`).join("");
  // Filtrado
  this.lista = todas.filter((l) => (this.nacion === "todas" || l.nacion === this.nacion)
    && (this.variante === "todas" || (this.variante === "recomendadas" ? !l.auto : l.var === this.variante))
    && (this.brMin == null || l.top >= this.brMin - 0.01) && (this.brMax == null || l.top <= this.brMax + 0.01)
    && (!this.q || l._q.includes(this.q)));
  contar($("#lu-cuenta"), this.lista.length, 500);
  $("#lu-lista").innerHTML = this.lista.length ? "" : `<div class="vacio"><svg><use href="#i-radar"/></svg><p>${t("lu.vacio")}</p></div>`;
  this.pintados = 0;
  this.pintarMas();
};
Lu.pintarMas = function () {
  if (!this.montado || this.pintados >= this.lista.length) return;
  const lote = this.lista.slice(this.pintados, this.pintados + 12);
  $("#lu-lista").insertAdjacentHTML("beforeend", lote.map((l, k) => this.tarjeta(l, k)).join(""));
  this.pintados += lote.length;
  revelar($("#vista-lineups"));
};
$("#lu-naciones").addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (c) { Lu.nacion = c.dataset.k; Lu.pintar(); } });

/* Generador automático */
const Gen = { modo: "tierra_rb", nacion: "germany", br: 6.7, premium: true, semilla: 0, abierto: false };
function generarLineup() {
  const modo = D.lineups.modos[Gen.modo];
  const mi = modo.i;
  const tope = Gen.br, suelo = tope - 1.0 - 0.01;
  const azar = (id) => { let h = Gen.semilla * 9301 + 49297; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 233280; return Gen.semilla ? (h / 233280) * 0.9 : 0; };
  const valido = (v) => v.p === Gen.nacion && !v.oc && !v.id.endsWith("_sm") && (Gen.premium || v.o === "arbol");
  const brv = (v) => Lu.brDe(v.id, Gen.modo);
  const pool = (cats, extra = () => true) => D.vehiculos.filter((v) => valido(v) && cats.includes(v.c) && extra(v) && brv(v) != null && brv(v) <= tope + 0.01 && brv(v) >= suelo)
    .map((v) => ({ v, s: (brv(v) - suelo) * 1.4 + (v.o === "arbol" ? 0.15 : 0) + (v.mul[mi] || 0) * 0.05 + azar(v.id) }))
    .sort((a, b) => b.s - a.s);
  const elegidos = [];
  const tomar = (lista, n, r, max = 2) => {
    const usados = {};
    for (const { v } of lista) {
      if (elegidos.some((e) => e.id === v.id)) continue;
      const x = v.st[0];
      if ((usados[x] || 0) >= max) continue;
      usados[x] = (usados[x] || 0) + 1;
      elegidos.push({ id: v.id, rol: typeof r === "function" ? r(v) : r });
      if (!--n) break;
    }
  };
  const esAA = (v) => v.st.includes("Antiaéreo");
  if (Gen.modo.startsWith("tierra")) {
    tomar(pool(["tierra"], (v) => !esAA(v)), 5, (v) => (v.st[0] === "Cazacarros" ? "cazacarros" : v.st[0] === "Tanque ligero" ? "explorador" : "principal"), 3);
    tomar(pool(["tierra"], esAA), 1, "antiaereo");
    tomar(pool(["aviacion"], (v) => v.st.some((x) => /ataque|Asalto|Caza/.test(x))), 1, "aire");
    tomar(pool(["helicopteros"]), 1, "heli");
  } else if (Gen.modo.startsWith("aire")) {
    tomar(pool(["aviacion"], (v) => !/Bombardero/.test(v.st[0])), 4, (v) => (/ataque|Asalto/.test(v.st[0]) ? "ataque" : "caza"), 3);
    tomar(pool(["aviacion"], (v) => /Bombardero/.test(v.st[0])), 1, "bombardero");
  } else if (Gen.modo === "helis") {
    tomar(pool(["helicopteros"]), 4, "heli", 4);
  } else {
    tomar(pool(modo.c), 5, "principal", 3);
  }
  return elegidos;
}
function pintarGenerador() {
  const elegidos = generarLineup();
  const corto = D.lineups.modos[Gen.modo].corto;
  const brs = elegidos.map((x) => Lu.brDe(x.id, Gen.modo));
  $("#gen-resultado").innerHTML = elegidos.length
    ? `<div class="lineup"><div class="lineup-cab">${bandera(Gen.nacion)}<div><h3>${t("gen.generada", { p: esc(nacion(Gen.nacion)) })}</h3><div class="meta"><span>${esc(modoNombre(Gen.modo))}</span><span>${t("lu.vehiculos", { n: elegidos.length })}</span></div></div><div class="lineup-br"><small>BR ${corto}</small><b>${brTxt(Math.max(...brs))}</b><small>${t("lu.desde", { b: brTxt(Math.min(...brs)) })}</small></div></div>
       ${Lu.cabeceraTres(elegidos, Gen.modo)}
       <div class="lineup-vehiculos">${elegidos.map((x, i) => Lu.tarjetaVeh(x, Gen.modo, null, i)).join("")}</div></div>`
    : `<div class="vacio"><svg><use href="#i-radar"/></svg><p>${t("gen.vacio", { p: esc(nacion(Gen.nacion)) })}</p></div>`;
}
function abrirGenerador(modo, nac, br) {
  if (modo) Gen.modo = modo;
  if (nac && nac !== "todas") Gen.nacion = nac;
  if (br) Gen.br = Number(br);
  Gen.semilla = 0;
  Gen.abierto = true;
  const brs = [...new Set(D.vehiculos.map((v) => v.br[1]).filter(Boolean))].sort((a, b) => a - b);
  abrirModal(`<div class="generador"><h2>${t("gen.titulo")}</h2><p>${t("gen.sub")}</p>
    <div class="gen-controles">
      <label>${t("gen.nacion")}<select id="gen-nacion">${PAISES.map((k) => `<option value="${k}" ${k === Gen.nacion ? "selected" : ""}>${esc(nacion(k))}</option>`).join("")}</select></label>
      <label>${t("gen.modo")}<select id="gen-modo">${Object.keys(D.lineups.modos).map((k) => `<option value="${k}" ${k === Gen.modo ? "selected" : ""}>${esc(modoNombre(k))}</option>`).join("")}</select></label>
      <label>${t("gen.br")}<div class="gen-br"><input type="range" id="gen-br" min="0" max="${brs.length - 1}" value="${Math.max(0, brs.findIndex((b) => b >= Gen.br))}"><output id="gen-br-v">${brTxt(Gen.br)}</output></div></label>
      <label>${t("gen.opciones")}<span class="interruptor" style="text-transform:none;letter-spacing:0;font-weight:500"><input type="checkbox" id="gen-premium" ${Gen.premium ? "checked" : ""}><span></span>${t("gen.premium")}</span></label>
    </div>
    <div class="gen-resultado" id="gen-resultado"></div>
    <div class="lector-acciones"><button class="boton primario" id="gen-barajar"><svg><use href="#i-dado"/></svg>${t("gen.otra")}</button></div>
  </div>`, { estrecha: true });
  const brIn = $("#gen-br");
  brIn.oninput = () => { Gen.br = brs[brIn.value]; $("#gen-br-v").textContent = brTxt(Gen.br); Gen.semilla = 0; pintarGenerador(); };
  $("#gen-nacion").onchange = (e) => { Gen.nacion = e.target.value; Gen.semilla = 0; pintarGenerador(); };
  $("#gen-modo").onchange = (e) => { Gen.modo = e.target.value; Gen.semilla = 0; pintarGenerador(); };
  $("#gen-premium").onchange = (e) => { Gen.premium = e.target.checked; pintarGenerador(); };
  $(".interruptor", modal).onclick = (e) => { if (e.target.tagName !== "INPUT") { const c = $("#gen-premium"); c.checked = !c.checked; c.dispatchEvent(new Event("change")); e.preventDefault(); } };
  $("#gen-barajar").onclick = () => { Gen.semilla = (Gen.semilla + 1) % 997 || 1; pintarGenerador(); };
  pintarGenerador();
}
$("#abrir-generador").addEventListener("click", () => abrirGenerador());
document.addEventListener("click", (e) => { const b = e.target.closest("[data-generar]"); if (b) { const [m, n, br] = b.dataset.generar.split("|"); abrirGenerador(m, n, br); } });


/* ====================================================================== */
/* SIMULADOR: lineups de tierra y brackets de aire                        */
/* ====================================================================== */
const Sim = { modo: leer("sim-modo", "tierra"), sel: null, q: "", cat: "todas", nacion: "todas", montado: false, tierra: null, error: false };
const hora = (ms) => new Date(ms).toLocaleString(locale(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const diaCorto = (ms) => new Date(ms).toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" });
function cuentaAtras(hasta) {
  let s = Math.max(0, Math.floor((hasta - Date.now()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  return `${d ? d + "d " : ""}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
setInterval(() => $$("[data-hasta]").forEach((el) => { el.textContent = cuentaAtras(Number(el.dataset.hasta)); if (Number(el.dataset.hasta) <= Date.now() && Sim.montado) Sim.pintar(); }), 1000);

Sim.iniciar = function () {
  if (!D.vehiculos.length) return;
  if (!this.montado) {
    this.montado = true;
    $("#sim-buscar").addEventListener("input", (e) => { this.q = norm(e.target.value); this.pintarDetalle(); });
    $("#vista-simulador").addEventListener("click", (e) => {
      const c = e.target.closest("[data-sim]");
      if (c) { this.sel = c.dataset.sim; this.q = ""; $("#sim-buscar").value = ""; this.pintar(); $("#sim-detalle").scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "start" }); return; }
      const f = e.target.closest("[data-simcat]");
      if (f) { this.cat = f.dataset.simcat; this.pintarDetalle(); return; }
      const ld = e.target.closest("[data-simlado]");
      if (ld) { this.lado = ld.dataset.simlado; this.pintarDetalle(); return; }
      const nn = e.target.closest("[data-simnac]");
      if (nn) { this.nacion = nn.dataset.simnac; this.pintarDetalle(); }
    });
  }
  this.pintar();
};
Sim.pintar = function () {
  segmentos($("#sim-modo"), [["tierra", t("sim.tierra")], ["aire", t("sim.aire")]], this.modo, (v) => {
    this.modo = v; this.sel = null; this.cat = "todas"; this.nacion = "todas"; guardar("sim-modo", v); this.pintar();
  });
  if (this.modo === "tierra") this.pintarTierra(); else this.pintarAire();
  this.pintarFavs();
  this.pintarTuyo();
  revelar($("#vista-simulador"));
};
const etiquetaLineup = (l) => (Sim.tierra ? Sim.rangoTierra(l, true) || "…" : "…");
Sim.pintarTierra = function () {
  const rot = SIM.rotacionTierra(Date.now(), 7);
  const ahora = rot[0];
  if (!this.sel) this.sel = ahora.baja;
  $("#sim-ahora").innerHTML = [["baja", ahora.baja], ["alta", ahora.alta]].map(([k, l], i) => `
    <button class="sim-ahora revela ${this.sel === l ? "activa" : ""}" style="--i:${i}" data-sim="${l}">
      <small>${t(k === "baja" ? "sim.bajaahora" : "sim.altaahora")}</small>
      <b>${this.tierra ? `BR ${esc(this.rangoTierra(l, true))}` : `<span class="esqueleto" style="display:inline-block;width:180px;height:38px;border-radius:10px"></span>`}</b>
      <span class="sim-rango">${this.tierra ? `${this.tierra[l].length} ${t("sim.vehiculos")}` : "&nbsp;"}</span>
      <span class="sim-cuenta"><svg><use href="#i-reloj"/></svg>${t("sim.cambia")} <i data-hasta="${ahora.hasta}">${cuentaAtras(ahora.hasta)}</i></span>
    </button>`).join("");
  $("#sim-calendario").innerHTML = `<h3 class="seccion-titulo">${t("sim.proximos")}</h3><div class="sim-dias">${rot.map((d, i) => `
    <div class="sim-dia revela ${i === 0 ? "hoy" : ""}" style="--i:${i}"><small>${i === 0 ? t("sim.hoy") : esc(diaCorto(d.desde))}</small><span>${new Date(d.desde).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}</span>
      <button class="chip ${this.sel === d.baja ? "activo" : ""}" data-sim="${d.baja}">BR ${esc(etiquetaLineup(d.baja))}</button><button class="chip ${this.sel === d.alta ? "activo" : ""}" data-sim="${d.alta}">BR ${esc(etiquetaLineup(d.alta))}</button></div>`).join("")}</div>`;
  $("#sim-elegir").innerHTML = `<h3 class="seccion-titulo">${t("sim.todas")}</h3><div class="chips">${SIM.TODAS_TIERRA.map((l, i) => `<button class="chip ${this.sel === l ? "activo" : ""}" style="--i:${i}" data-sim="${l}">BR ${esc(etiquetaLineup(l))}${this.tierra ? ` <span class="n">${this.tierra[l].length}</span>` : ""}</button>`).join("")}</div>`;
  this.cargarTierra();
};
Sim.cargarTierra = async function () {
  if (this.tierra) { this.pintarDetalle(); return; }
  $("#sim-lista").innerHTML = Array.from({ length: 8 }, () => `<div class="esqueleto" style="height:120px"></div>`).join("");
  try {
    const d = await SIM.listaTierra();
    this.tierra = this.emparejar(d.v);
    this.error = false;
  } catch (e) {
    this.error = true;
  }
  if (this.modo === "tierra") { this.pintarTierra(); }
  this.pintarFavs();
  this.pintarTuyo();
  // Lo repintado tras la carga también tiene que aparecer (si no, se queda con opacidad 0)
  revelar($("#vista-simulador"));
};
/* Empareja la lista comunitaria (nombres en inglés) con nuestros vehículos */
Sim.emparejar = function (lista) {
  const idx = new Map();
  D.vehiculos.filter((v) => !v.oc).forEach((v) => {
    for (const k of [norm(v.n), norm(v.f)]) { const c = `${v.p}|${k}`; if (!idx.has(c)) idx.set(c, v); }
  });
  const miembros = {};
  SIM.TODAS_TIERRA.forEach((l) => (miembros[l] = []));
  const vistos = new Set();
  for (const x of lista) {
    const v = idx.get(`${x.p}|${norm(x.n)}`) || D.vehiculos.find((y) => y.p === x.p && norm(y.n).startsWith(norm(x.n)) && norm(x.n).length > 3);
    const ls = x.l.filter((l) => miembros[l]);
    const avion = ["fighter", "attacker", "bomber"].includes(x.c);
    // Los aviones entran solos en las lineups bajas según su BR de tierra (salvo que la lista diga otra cosa)
    if (avion && v && !ls.some((l) => l.endsWith("_1"))) {
      const b = Lu.brEn(v, "tierra_sb", 2);
      for (const [l, [lo, hi]] of Object.entries(SIM.BR_AVIONES_BAJAS)) if (b != null && b > lo - 0.1 && b < hi + 0.1) ls.push(l);
    }
    for (const l of new Set(ls)) {
      const clave = `${l}|${v ? v.id : x.n}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      miembros[l].push({ v, n: x.n, p: x.p, c: x.c });
    }
  }
  return miembros;
};
Sim.rangoTierra = function (l, corto) {
  if (!this.tierra) return corto ? "" : "&nbsp;";
  const bs = this.tierra[l].filter((m) => m.v && m.v.c === "tierra").map((m) => m.v.br[2]).filter((b) => b != null);
  if (!bs.length) return "";
  bs.sort((x, y) => x - y);
  const q = (f) => bs[Math.min(bs.length - 1, Math.max(0, Math.round(f * (bs.length - 1))))];
  const r = `${brTxt(q(0.03))}–${brTxt(q(0.97))}`;
  return corto ? r : `BR SB ${r} · ${this.tierra[l].length} ${t("sim.vehiculos")}`;
};
Sim.pintarAire = function () {
  const rot = SIM.rotacionAire();
  const ahora = rot[0];
  const tabla = SIM.TABLAS_AIRE[ahora.tabla];
  if (!this.sel || !this.sel.includes("-")) this.sel = `${tabla[4][0]}-${tabla[4][1]}`;
  $("#sim-ahora").innerHTML = `<div class="sim-ahora aire revela" style="--i:0"><small>${t("sim.aireahora")}</small>
      <div class="chips sim-brackets">${tabla.map(([a, b], i) => `<button class="chip ${this.sel === `${a}-${b}` ? "activo" : ""}" style="--i:${i}" data-sim="${a}-${b}">${brTxt(a)}–${brTxt(b)} <span class="n">${this.cuentaAire(a, b)}</span></button>`).join("")}</div>
      <span class="sim-cuenta"><svg><use href="#i-reloj"/></svg>${t("sim.cambia")} <i data-hasta="${ahora.hasta}">${cuentaAtras(ahora.hasta)}</i> · ${esc(hora(ahora.hasta))}</span></div>`;
  $("#sim-calendario").innerHTML = `<h3 class="seccion-titulo">${t("sim.proximos")}</h3><div class="sim-periodos">${rot.slice(1).map((pd, i) => `
    <div class="sim-periodo revela" style="--i:${i}"><small>${esc(diaCorto(pd.desde))} → ${esc(diaCorto(pd.hasta))}</small><div class="chips compactos">${SIM.TABLAS_AIRE[pd.tabla].map(([a, b]) => `<button class="chip ${this.sel === `${a}-${b}` ? "activo" : ""}" data-sim="${a}-${b}">${brTxt(a)}–${brTxt(b)}</button>`).join("")}</div></div>`).join("")}</div>`;
  $("#sim-elegir").innerHTML = "";
  this.pintarDetalle();
};
const avionesEnBracket = (a, b) => D.vehiculos.filter((v) => v.c === "aviacion" && !v.oc && !v.id.endsWith("_sm") && v.br[2] != null && v.br[2] >= a - 0.01 && v.br[2] <= b + 0.01);
Sim.cuentaAire = (a, b) => avionesEnBracket(a, b).length;

function tarjetaSim(m, i, sb) {
  const v = m.v;
  if (!v) return `<div class="sim-veh sin revela" style="--i:${i % 12}"><div class="sim-veh-img">${silueta("tierra")}</div><div><b>${esc(m.n)}</b><small>${bandera(m.p)}${esc(nacion(m.p))}</small></div></div>`;
  const b = sb != null ? sb : v.br[2];
  return `<button class="sim-veh revela" style="--i:${i % 12}" data-veh="${esc(v.id)}" data-o="${v.o}"><div class="sim-veh-img">${silueta(v.c)}<img src="${imgVehiculo(v.id)}" alt="" loading="lazy"></div><div><b>${esc(v.n)}</b><small>${bandera(v.p)}${esc(tipo(v.st[0]))}</small></div><span class="sim-br">${brTxt(b)}</span></button>`;
}
Sim.pintarDetalle = function () {
  const cont = $("#sim-lista");
  const q = this.q;
  const filtraCat = (c) => this.cat === "todas" || c === this.cat;
  if (this.modo === "aire") {
    const [a, b] = this.sel.split("-").map(Number);
    let lista = avionesEnBracket(a, b);
    const nacs = PAISES.filter((p) => lista.some((v) => v.p === p));
    if (this.nacion !== "todas") lista = lista.filter((v) => v.p === this.nacion);
    if (q) lista = lista.filter((v) => v._q.includes(q));
    lista.sort((x, y) => y.br[2] - x.br[2] || x.n.localeCompare(y.n));
    $("#sim-titulo").innerHTML = `<h2>${t("sim.bracket")} ${brTxt(a)}–${brTxt(b)}</h2><p class="sub">${t("sim.airetxt", { n: num(avionesEnBracket(a, b).length) })}</p>`;
    $("#sim-filtros").innerHTML = [["todas", t("lu.todas")], ...nacs.map((p) => [p, nacion(p)])].map(([k, x], i) => `<button class="chip ${this.nacion === k ? "activo" : ""}" style="--i:${i}" data-simnac="${k}">${k !== "todas" ? bandera(k) : ""}${esc(x)}</button>`).join("");
    cont.className = "sim-rejilla";
    cont.innerHTML = lista.map((v, i) => tarjetaSim({ v }, i)).join("") || `<div class="vacio"><p>${t("sim.vacio")}</p></div>`;
    $("#sim-fuente").innerHTML = `<p class="sim-nota">${t("sim.notaaire")}</p>`;
    revelar(cont);
    return;
  }
  const l = this.sel;
  const alta = SIM.esAlta(l);
  $("#sim-titulo").innerHTML = `<h2>BR ${esc(etiquetaLineup(l))}</h2><p class="sub">${this.tierra ? `${this.tierra[l].length} ${t("sim.vehiculos")}` : ""}</p>`;
  $("#sim-fuente").innerHTML = `<p class="sim-nota">${t("sim.notatierra", { web: `<a href="${SIM.WEB_WTLINEUP}" target="_blank" rel="noopener">WTLineup</a>` })}</p>`;
  if (this.error) { cont.className = ""; cont.innerHTML = `<div class="vacio"><p>${t("sim.error")}</p><button class="boton" id="sim-reintentar">${t("sim.reintentar")}</button></div>`; $("#sim-reintentar").onclick = () => { this.tierra = null; this.cargarTierra(); }; $("#sim-filtros").innerHTML = ""; return; }
  if (!this.tierra) return;
  const cats = { todas: t("lu.todas"), tierra: t("cat.tierra"), aviacion: t("cat.aviacion"), helicopteros: t("cat.helicopteros") };
  $("#sim-filtros").innerHTML = Object.entries(cats).map(([k, x], i) => `<button class="chip ${this.cat === k ? "activo" : ""}" style="--i:${i}" data-simcat="${k}">${esc(x)}</button>`).join("");
  const miembros = this.tierra[l].filter((m) => (!q || norm(m.v ? m.v._q : m.n).includes(q) || norm(m.n).includes(q)) && filtraCat(m.v ? m.v.c : m.c === "heli" ? "helicopteros" : ["fighter", "attacker", "bomber"].includes(m.c) ? "aviacion" : "tierra"));
  const brOrden = (m) => (m.v ? Lu.brEn(m.v, "tierra_sb", 2) ?? 0 : 0);
  const lado = (eq) => miembros.filter((m) => SIM.equipo(m.p, alta) === eq).sort((x, y) => brOrden(y) - brOrden(x));
  const azul = lado("azul"), rojo = lado("rojo");
  const nAzul = alta ? t("sim.otan") : t("sim.eje"), nRojo = alta ? t("sim.pacto") : t("sim.aliados");
  const banderas = (eq) => PAISES.filter((p) => SIM.equipo(p, alta) === eq).map(bandera).join("");
  cont.className = `sim-equipos ver-${this.lado || "azul"}`;
  cont.innerHTML = `<div class="sim-lados"><button class="${(this.lado || "azul") === "azul" ? "activo" : ""}" data-simlado="azul">${esc(nAzul)} <span class="n">${azul.length}</span></button><button class="${this.lado === "rojo" ? "activo" : ""}" data-simlado="rojo">${esc(nRojo)} <span class="n">${rojo.length}</span></button></div>` + [["azul", nAzul, azul], ["rojo", nRojo, rojo]].map(([eq, nombre, lista]) => `
    <div class="sim-equipo ${eq}"><div class="sim-equipo-cab"><b>${esc(nombre)}</b><span class="sim-equipo-banderas">${banderas(eq)}</span><span class="n">${lista.length}</span></div>
      <div class="sim-rejilla">${lista.map((m, i) => tarjetaSim(m, i, m.v ? Lu.brEn(m.v, "tierra_sb", 2) : null)).join("") || `<p class="arm-vacio">${t("sim.vacio")}</p>`}</div></div>`).join("");
  revelar(cont);
};


/* ====================================================================== */
/* ARMAMENTO: catálogo de toda la munición y las armas                     */
/* ====================================================================== */
const Arm = { modo: leer("arm-modo", "tierra"), clase: "todas", tipo: "todas", nacion: "todas", q: "", orden: "pen", lista: [], pintados: 0, montado: false, idx: null };
const GRUPO = { tierra: "tierra", flota: "naval", costera: "naval", aviacion: "aire", helicopteros: "aire" };
function claseLanzable(ico, nombre) {
  const i = (ico || "").toLowerCase(), n = (nombre || "").toLowerCase();
  if (/torpedo/.test(i + n)) return "torpedos";
  if (/^ptb|drop/.test(i)) return "depositos";
  if (/bomb|glide/.test(i)) return "bombas";
  if (/air_to_air|missile_type|sam\b|^sam|midrange/.test(i)) return "aa";
  if (/atgm|agm|guided/.test(i) || /\bagm|kh-|hellfire|maverick|vikhr|ataka|shturm|9m1/.test(n)) return "ag";
  if (/rocket|nar_/.test(i)) return "cohetes";
  if (/machine_gun/.test(i)) return "canones";
  return "otros";
}
/* Índice de munición y armas de un tipo (tierra, naval o aire); los demás tipos se añaden cuando se miran */
Arm.construir = function (g = this.modo) {
  const idx = (this.idx ||= { tierra: new Map(), naval: new Map(), aire: new Map(), A: { n: {}, i: {}, o: {}, v: {} }, prom: {} });
  idx.nom ||= (i) => (i === -1 ? "" : (idx.A.n[i] || ["?", "?"])[L === "es" ? 1 : 0]);
  return (idx.prom[g] ||= (async () => {
    const P = (await cargarGrupoArm(g)) || (await cargarArmamento());
    const A = idx.A;
    for (const k of ["n", "i", "o", "v"]) Object.assign(A[k], P[k] || {});
    this.indexar(idx, P, g);
    return idx;
  })());
};
Arm.indexar = function (idx, P, grupo) {
  const A = idx.A;
  for (const [vid, r] of Object.entries(P.v)) {
    const v = D.porId.get(vid);
    if (!v || v.oc) continue;
    const g = GRUPO[v.c];
    if (g !== grupo) continue;
    const M = idx[g];
    for (const a of r.a || []) {
      const opciones = a.length > 3 ? a[3] : [];
      const cintas = opciones.filter((op) => op[0] >= 0);
      for (const op of opciones.filter((o) => o[0] < 0)) {
        const b = op[1][0];
        const k = `p|${b[0]}|${b[1]}|${b[3]}`;
        let it = M.get(k);
        if (!it) M.set(k, (it = { k, clase: "proy", n: b[0], t: b[1], tl: b[2], cal: b[3], vel: b[4], masa: b[5], exp: b[6], ico: b[7], pen: op[2] || null, usos: new Set(), armas: new Set() }));
        if (!it.pen && op[2]) it.pen = op[2];
        it.usos.add(vid); it.armas.add(a[0]);
      }
      if (cintas.length) {
        const k = `c|${a[0]}`;
        let it = M.get(k);
        if (!it) M.set(k, (it = { k, clase: "auto", arma: a[0], cal: cintas[0][1][0][3], vel: cintas[0][1][0][4], cintas: new Map(), usos: new Set(), pen: null }));
        for (const op of cintas) {
          const ck = `${op[0]}|${op[1].map((b) => b[1]).join(",")}`;
          if (!it.cintas.has(ck)) it.cintas.set(ck, op);
          if (op[2] && (!it.pen || (op[2][0] || 0) > (it.pen[0] || 0))) it.pen = op[2];
        }
        it.usos.add(vid);
      }
    }
    if (g === "aire") {
      const ids = new Set([...(r.c || []).flatMap((cg) => cg.map((x) => x[0])), ...(r.s || [])].filter((i) => i >= 0));
      for (const i of ids) {
        const o = A.o?.[i];
        const k = `l|${i}`;
        let it = M.get(k);
        if (!it) M.set(k, (it = { k, clase: claseLanzable(o?.[0], (A.n[i] || [""])[0]), id: i, ico: o?.[0], masaTxt: o?.[1], stats: o?.[2] || [], usos: new Set() }));
        it.usos.add(vid);
      }
    }
  }
};
const ARM_CLASES = {
  tierra: ["proy", "auto"], naval: ["proy", "auto"],
  aire: ["bombas", "cohetes", "aa", "ag", "torpedos", "canones", "auto", "depositos", "otros"],
};
Arm.iniciar = async function () {
  if (!D.vehiculos.length) return;
  if (!this.montado) {
    this.montado = true;
    let tq;
    $("#arm-buscar").addEventListener("input", (e) => { clearTimeout(tq); tq = setTimeout(() => { this.q = norm(e.target.value); this.aplicar(); }, 150); });
    $("#arm-orden").addEventListener("change", (e) => { this.orden = e.target.value; this.aplicar(); });
    $("#vista-armamento").addEventListener("click", (e) => {
      const c = e.target.closest("[data-armcl]");
      if (c) { this.clase = c.dataset.armcl; this.tipo = "todas"; this.aplicar(); return; }
      const tp = e.target.closest("[data-armtipo]");
      if (tp) { this.tipo = tp.dataset.armtipo; this.aplicar(); return; }
      const nc = e.target.closest("[data-armnac]");
      if (nc) { this.nacion = nc.dataset.armnac; this.aplicar(); return; }
      const it = e.target.closest("[data-armit]");
      if (it) abrirArma(it.dataset.armit);
    });
    new IntersectionObserver((ents) => { if (ents[0].isIntersecting) this.pintarMas(); }, { rootMargin: "700px" }).observe($("#arm-centinela"));
  }
  this.pintar();
};
Arm.pintar = async function () {
  segmentos($("#arm-modo"), [["tierra", t("armc.tierra")], ["naval", t("armc.naval")], ["aire", t("armc.aire")]], this.modo, (v) => {
    this.modo = v; this.clase = "todas"; this.tipo = "todas"; this.nacion = "todas"; guardar("arm-modo", v); this.pintar();
  });
  $("#arm-lista").innerHTML = Array.from({ length: 9 }, () => `<div class="esqueleto" style="height:150px"></div>`).join("");
  await this.construir();
  this.aplicar();
};
Arm.items = function () { return [...this.idx[this.modo].values()]; };
Arm.nombre = function (it) {
  const nom = this.idx.nom;
  if (it.clase === "proy") { const x = nom(it.n); return x && x !== "?" && x !== nom(it.t) ? x : it.tl >= 0 ? nom(it.tl) : nom(it.t); }
  if (it.clase === "auto") return nom(it.arma);
  return nom(it.id);
};
Arm.aplicar = function () {
  if (!this.idx) return;
  const nom = this.idx.nom;
  const todos = this.items();
  // Clases (proyectiles / automáticas / bombas…)
  const clases = ARM_CLASES[this.modo].filter((c) => todos.some((x) => x.clase === c));
  $("#arm-clases").innerHTML = [["todas", t("lu.todas"), todos.length], ...clases.map((c) => [c, t(`armc.cl.${c}`), todos.filter((x) => x.clase === c).length])]
    .map(([k, x, n], i) => `<button class="chip ${this.clase === k ? "activo" : ""}" style="--i:${i}" data-armcl="${k}">${esc(x)} <span class="n">${num(n)}</span></button>`).join("");
  let lista = todos.filter((x) => this.clase === "todas" || x.clase === this.clase);
  // Tipos de proyectil (solo para proyectiles)
  const tipos = {};
  lista.filter((x) => x.clase === "proy").forEach((x) => { const tt = nom(x.t); tipos[tt] = (tipos[tt] || 0) + 1; });
  const tiposOrden = Object.entries(tipos).sort((a, b) => b[1] - a[1]).slice(0, 18);
  $("#arm-tipos").innerHTML = tiposOrden.length > 1 ? [["todas", t("lu.todas")], ...tiposOrden.map(([k]) => [k, k])].map(([k, x], i) => `<button class="chip ${this.tipo === k ? "activo" : ""}" style="--i:${i}" data-armtipo="${esc(k)}">${esc(x)}${tipos[k] ? ` <span class="n">${tipos[k]}</span>` : ""}</button>`).join("") : "";
  if (this.tipo !== "todas") lista = lista.filter((x) => x.clase === "proy" && nom(x.t) === this.tipo);
  // Naciones de los vehículos que la usan
  const nacs = PAISES.filter((p) => lista.some((x) => [...x.usos].some((id) => D.porId.get(id)?.p === p)));
  $("#arm-naciones").innerHTML = [["todas", t("lu.todas")], ...nacs.map((p) => [p, nacion(p)])].map(([k, x], i) => `<button class="chip ${this.nacion === k ? "activo" : ""}" style="--i:${i}" data-armnac="${k}">${k !== "todas" ? bandera(k) : ""}${esc(x)}</button>`).join("");
  if (this.nacion !== "todas") lista = lista.filter((x) => [...x.usos].some((id) => D.porId.get(id)?.p === this.nacion));
  if (this.q) lista = lista.filter((x) => norm(this.nombre(x) + " " + (x.t != null ? nom(x.t) : "") + " " + (x.clase === "proy" ? [...x.armas].map(nom).join(" ") : "")).includes(this.q));
  const pen0 = (x) => (x.pen ? x.pen[0] || 0 : -1);
  const cmp = {
    pen: (a, b) => pen0(b) - pen0(a),
    cal: (a, b) => (b.cal || 0) - (a.cal || 0),
    vel: (a, b) => (b.vel || 0) - (a.vel || 0),
    masa: (a, b) => (b.masa || 0) - (a.masa || 0),
    exp: (a, b) => (b.exp || 0) - (a.exp || 0),
    usos: (a, b) => b.usos.size - a.usos.size,
    nombre: (a, b) => this.nombre(a).localeCompare(this.nombre(b), locale()),
  }[this.orden] || (() => 0);
  this.lista = lista.sort((a, b) => cmp(a, b) || b.usos.size - a.usos.size);
  contar($("#arm-cuenta"), this.lista.length, 400);
  MCmp.pintarBarra();
  $("#arm-lista").innerHTML = this.lista.length ? "" : `<div class="vacio"><svg><use href="#i-radar"/></svg><p>${t("sim.vacio")}</p></div>`;
  this.pintados = 0;
  this.pintarMas();
};
const imgGui = (ico, cls = "") => (ico ? `<img class="${cls}" src="https://static.encyclopedia.warthunder.com/gui_skin/${encodeURIComponent(ico)}.png" alt="" loading="lazy">` : "");
Arm.tarjeta = function (it, i) {
  const nom = this.idx.nom, A = this.idx.A;
  const usos = `<span class="arm-usos"><svg><use href="#i-tanque"/></svg>${num(it.usos.size)}</span>`;
  if (it.clase === "proy") {
    return `<button class="arm-card revela" style="--i:${i % 12}" data-armit="${esc(it.k)}">
      <div class="arm-card-cab">${imgGui(A.i?.[it.ico], "arm-card-ico" + (A.i?.[it.ico]?.startsWith("bullet") ? " bala" : ""))}<div><b>${esc(this.nombre(it))}</b><small><span class="tipo-proy" data-t="${esc(nom(it.t))}">${esc(nom(it.t))}</span> ${it.cal ? `${num(it.cal)} mm` : ""}</small></div>${usos}</div>
      <div class="arm-card-datos"><span><small>${t("mun.pen")}</small>${celdaPen(it.pen)}</span><span><small>${t("mun.velocidad")}</small><b>${it.vel ? `${num(it.vel)} m/s` : "—"}</b></span><span><small>${t("mun.masa")}</small><b>${it.masa ? `${num(it.masa)} kg` : "—"}</b></span><span><small>${t("mun.explosivo")}</small><b>${it.exp ? `${num(Math.round(it.exp * 1000))} g` : "—"}</b></span></div></button>`;
  }
  if (it.clase === "auto") {
    const tiposCintas = [...new Set([...it.cintas.values()].flatMap((op) => op[1].map((b) => nom(b[1]))))].slice(0, 8);
    return `<button class="arm-card revela" style="--i:${i % 12}" data-armit="${esc(it.k)}">
      <div class="arm-card-cab">${imgGui("machine_gun", "arm-card-ico")}<div><b>${esc(this.nombre(it))}</b><small>${t("armc.cintasN", { n: it.cintas.size })}${it.cal ? ` · ${num(it.cal)} mm` : ""}</small></div>${usos}</div>
      <div class="arm-card-datos"><span><small>${t("armc.penmax")}</small>${celdaPen(it.pen)}</span><span class="ancho"><small>${t("mun.tipo")}</small><span class="mun-seq">${tiposCintas.map((x) => `<span class="tipo-proy" data-t="${esc(x)}">${esc(x)}</span>`).join("")}</span></span></div></button>`;
  }
  const st = (it.stats || []).slice(0, 4);
  return `<button class="arm-card revela" style="--i:${i % 12}" data-armit="${esc(it.k)}">
    <div class="arm-card-cab">${imgGui(it.ico, "arm-card-ico")}<div><b>${esc(this.nombre(it))}</b><small>${esc(t(`armc.cl.${it.clase}`))}${it.masaTxt ? ` · ${esc(it.masaTxt)}` : ""}</small></div>${usos}</div>
    ${st.length ? `<dl class="arm-card-stats">${st.map(([h, v]) => `<div><dt>${esc(trStat(h))}</dt><dd>${esc(trValor(v))}</dd></div>`).join("")}</dl>` : ""}</button>`;
};
Arm.pintarMas = function () {
  if (!this.idx || this.pintados >= this.lista.length) return;
  const lote = this.lista.slice(this.pintados, this.pintados + 48);
  $("#arm-lista").insertAdjacentHTML("beforeend", lote.map((x, i) => this.tarjeta(x, i)).join(""));
  this.pintados += lote.length;
  revelar($("#arm-lista"));
};
function abrirArma(k) {
  const idx = Arm.idx;
  const it = idx[Arm.modo].get(k) || idx.tierra.get(k) || idx.naval.get(k) || idx.aire.get(k);
  if (!it) return;
  const nom = idx.nom, A = idx.A;
  const vehs = [...it.usos].map((id) => D.porId.get(id)).filter(Boolean).sort((a, b) => (b.br[1] || 0) - (a.br[1] || 0));
  let cuerpo = "";
  if (it.clase === "proy") {
    cuerpo = `<div class="datos-tabla">${[[t("mun.tipo"), it.tl >= 0 ? nom(it.tl) : nom(it.t)], [t("armc.calibre"), it.cal ? `${num(it.cal)} mm` : "—"], [t("mun.velocidad"), it.vel ? `${num(it.vel)} m/s` : "—"], [t("mun.masa"), it.masa ? `${num(it.masa)} kg` : "—"], [t("mun.explosivo"), it.exp ? `${num(Math.round(it.exp * 1000))} g` : "—"], [t("armc.armas"), [...it.armas].map(nom).join(", ")]].map(([a, b], i) => `<div class="dato" style="--i:${i}"><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join("")}</div>
      ${it.pen ? `<h3 class="seccion-titulo">${t("armc.pendist")}</h3><div class="pen-tabla">${DIST.map((d, i) => `<div style="--i:${i}"><small>${d} m</small><b>${it.pen[i] ?? "—"}</b><span class="pen-barra" style="--h:${Math.round(((it.pen[i] || 0) / Math.max(...it.pen.filter((x) => x != null), 1)) * 100)}%"></span></div>`).join("")}</div>` : ""}`;
  } else if (it.clase === "auto") {
    cuerpo = `<h3 class="seccion-titulo">${t("mun.cintas", { n: it.cintas.size })}</h3><div class="mun-cintas">${[...it.cintas.values()].map((op, i) => `<div class="mun-cinta" style="--i:${i}"><b>${esc(nom(op[0]))}</b><span class="mun-seq">${op[1].map((b) => `<span class="mun-bala">${iconoProy(A, b)}<span class="tipo-proy" data-t="${esc(nom(b[1]))}">${esc(nom(b[1]))}</span></span>`).join("")}</span>${celdaPen(op[2])}</div>`).join("")}</div>`;
  } else {
    cuerpo = it.stats?.length ? `<dl class="arm-modal-stats">${it.stats.map(([h, v], i) => `<div style="--i:${i}"><dt>${esc(trStat(h))}</dt><dd>${esc(trValor(v))}</dd></div>`).join("")}</dl>` : "";
  }
  const icono = it.clase === "proy" ? A.i?.[it.ico] : it.clase === "auto" ? "machine_gun" : it.ico;
  abrirModal(`<div class="ficha arm-modal">
    <div class="arm-modal-cab">${imgGui(icono, "arm-modal-ico")}<div><div class="meta"><span class="pildora">${esc(it.clase === "proy" ? nom(it.t) : t(`armc.cl.${it.clase}`))}</span></div><h2>${esc(Arm.nombre(it))}</h2><p class="completo">${t("armc.usadapor", { n: num(vehs.length) })}</p>
      ${it.pen ? `<div class="lector-acciones"><button class="boton ${MCmp.ks.includes(it.k) ? "on" : ""}" data-cmun="${esc(it.k)}"><svg><use href="#i-comparar"/></svg><span>${MCmp.ks.includes(it.k) ? t("cmun.quitar") : t("cmun.anadir")}</span></button>${MCmp.ks.length > 1 ? `<button class="boton" data-cmunabrir><svg><use href="#i-comparar"/></svg>${t("cmun.ver")}</button>` : ""}</div>` : ""}</div></div>
    ${cuerpo}
    <h3 class="seccion-titulo">${t("armc.vehiculos", { n: num(vehs.length) })}</h3>
    <div class="sim-rejilla">${vehs.slice(0, 120).map((v, i) => tarjetaSim({ v }, i, v.br[1])).join("")}</div>
    ${vehs.length > 120 ? `<p class="sim-nota">${t("armc.ymas", { n: num(vehs.length - 120) })}</p>` : ""}
  </div>`);
}


/* ====================================================================== */
/* COMPARADOR de vehículos (hasta 3)                                      */
/* ====================================================================== */
const Cmp = { ids: leer("comparar", []).filter(Boolean).slice(0, 3) };
Cmp.guardar = function () { guardar("comparar", this.ids); this.pintarBandeja(); };
Cmp.alternar = function (id) {
  const i = this.ids.indexOf(id);
  if (i >= 0) this.ids.splice(i, 1);
  else {
    if (this.ids.length >= 3) { aviso(t("cmp.max"), { icono: "i-capas", ms: 2500 }); return false; }
    this.ids.push(id);
  }
  this.guardar();
  return this.ids.includes(id);
};
Cmp.pintarBandeja = function () {
  let b = $("#cmp-bandeja");
  if (!b) { b = document.createElement("div"); b.id = "cmp-bandeja"; b.className = "cmp-bandeja"; document.body.appendChild(b); }
  const vs = this.ids.map((id) => D.porId.get(id)).filter(Boolean);
  b.classList.toggle("visible", vs.length > 0);
  document.body.classList.toggle("con-bandeja", vs.length > 0);
  b.innerHTML = vs.length ? `${vs.map((v) => `<span class="cmp-mini" title="${esc(v.n)}"><img src="${imgVehiculo(v.id)}" alt=""><button data-cmpquitar="${esc(v.id)}" aria-label="×">×</button></span>`).join("")}
    <button class="boton primario" data-cmpabrir ${vs.length < 2 ? "disabled" : ""}>${t("cmp.comparar")} (${vs.length})</button><button class="boton-icono" data-cmplimpiar aria-label="${esc(t("f.limpiar"))}"><svg><use href="#i-x"/></svg></button>` : "";
};
document.addEventListener("click", (e) => {
  const q = e.target.closest("[data-cmpquitar]");
  if (q) { Cmp.alternar(q.dataset.cmpquitar); return; }
  if (e.target.closest("[data-cmplimpiar]")) { Cmp.ids = []; Cmp.guardar(); return; }
  if (e.target.closest("[data-cmpabrir]")) { abrirComparador(); return; }
  const c = e.target.closest("[data-cmp]");
  if (c) {
    const dentro = Cmp.alternar(c.dataset.cmp);
    c.classList.toggle("on", dentro);
    const sp = $("span", c); if (sp) sp.textContent = dentro ? t("cmp.quitar") : t("cmp.anadir");
  }
});
const Arbol = { nacion: leer("arbol-nacion", "usa"), marcar: false, RG: null };
function pintarArbol() {
  const f = Veh.f;
  const cat = f.cat === "todas" ? "tierra" : f.cat;
  const nac = f.naciones.length === 1 ? f.naciones[0] : Arbol.nacion;
  const m = f.modo;
  const vs = D.vehiculos.filter((v) => v.p === nac && v.c === cat && !v.oc && !v.id.endsWith("_sm"));
  const cont = $("#veh-lista");
  cont.classList.add("en-arbol"); cont.classList.remove("lista");
  $("#veh-vacio").hidden = true;
  const selNac = PAISES.map((p) => `<button class="chip ${p === nac ? "activo" : ""}" data-arbolnac="${p}">${bandera(p)}${esc(nacion(p))}</button>`).join("");
  const selModo = MODOS_BR.map((x, i) => `<button class="chip ${i === m ? "activo" : ""}" data-arbolmodo="${i}">BR ${x}</button>`).join("");
  if (!Arbol.RG) cargarRangos().then((rg) => { Arbol.RG = rg || {}; if (Veh.f.vista === "arbol" && vistaActual === "vehiculos") pintarArbol(); });
  if (!Rank.listo) Rank.preparar().catch(() => {}); // para los puntos fuertes de la tarjeta al pasar el ratón
  // Progreso: lo investigado (garaje y lo que marcas) a todo color y lo demás apagado, como en el hangar
  const delArbol0 = vs.filter((v) => v.o === "arbol"), hechos = delArbol0.filter((v) => investigado(v.id));
  const atenuar = Arbol.marcar || vs.some((v) => investigado(v.id));
  const rpFalta = delArbol0.filter((v) => !investigado(v.id)).reduce((s, v) => s + (v.rp || 0), 0);
  const pc = delArbol0.length ? Math.round((hechos.length / delArbol0.length) * 100) : 0;
  const prog = `<div class="ar-prog ${Arbol.marcar ? "marcando" : ""}">
      <div class="ar-prog-txt"><b>${t("arbol.prog", { a: num(hechos.length), b: num(delArbol0.length), p: pc })}</b>${rpFalta ? `<span>${t("arbol.rpfalta", { n: num(rpFalta) })}</span>` : `<span>${t("arbol.completo")}</span>`}</div>
      <span class="rank-pista"><i style="--p:${pc}%"></i></span>
      <button class="boton ${Arbol.marcar ? "primario" : ""}" data-armarcar><svg><use href="#i-check"/></svg>${t(Arbol.marcar ? "arbol.marcarfin" : "arbol.marcar")}</button>
    </div>${Arbol.marcar ? `<p class="ar-marcar-nota">${t("arbol.marcarnota")}</p>` : ""}`;
  const cab = `<div class="arbol-cab"><div class="chips compactos arbol-naciones">${selNac}</div><div class="chips compactos">${selModo}</div>${vs.length ? prog : ""}<p class="arbol-nota">${t("arbol.nota", { m: MODOS_BR[m] })}</p></div>`;
  if (!vs.length) { cont.innerHTML = `${cab}<div class="vacio"><p>${t("sim.vacio")}</p></div>`; return; }
  // Como en el juego: a la izquierda el árbol de investigación (columnas con flechas y carpetas), a la derecha
  // los prémium, de escuadrón y de evento en dos columnas por rango
  const delArbol = vs.filter((v) => v.o === "arbol"), fuera = vs.filter((v) => v.o !== "arbol");
  const cols = [...new Set(delArbol.map((v) => v.col))].sort((a, b) => a - b);
  const rangos = [...new Set(vs.map((v) => v.r))].sort((a, b) => a - b);
  const nodos = {}; // nodos[col][rango] = [{ g, vs }]
  for (const c of cols) {
    nodos[c] = {};
    for (const r of rangos) {
      const grupos = [];
      for (const v of delArbol.filter((x) => x.col === c && x.r === r).sort((a, b) => a.ord - b.ord)) {
        const ult = grupos[grupos.length - 1];
        if (v.g && ult && ult.g === v.g) ult.vs.push(v); else grupos.push({ g: v.g, vs: [v] });
      }
      nodos[c][r] = grupos;
    }
  }
  const premDe = (r) => fuera.filter((v) => v.r === r).sort((a, b) => (a.br[m] ?? 0) - (b.br[m] ?? 0) || a.ord - b.ord);
  const nP = fuera.length ? 2 : 0, nC = cols.length;
  // Filas: 1 de títulos y, por rango, una fina con su nombre y tantas como el máximo de vehículos en una columna
  const filas = ["auto"], inicio = {};
  for (const r of rangos) {
    filas.push("30px"); inicio[r] = filas.length + 1;
    const n = Math.max(1, ...cols.map((c) => nodos[c][r].length), Math.ceil(premDe(r).length / 2));
    for (let k = 0; k < n; k++) filas.push("var(--ar-alto)");
  }
  const colP = nC + 2; // columna 1 + nC del árbol, una de separación y las dos de prémium
  const brDe = (l) => { const b = l.map((v) => v.br[m]).filter((x) => x != null); if (!b.length) return ""; const a = Math.min(...b), z = Math.max(...b); return a === z ? brTxt(a) : `${brTxt(a)}–${brTxt(z)}`; };
  // Nombre de la carpeta: lo que tienen en común sus nombres (Pz.IV E y Pz.IV F1 → Pz.IV), si no la clave del grupo
  // cuando es un modelo (p-38_group → P-38) y si no el principio de cada nombre (Marder/StuG)
  const nombreCarpeta = (g, l) => {
    let pre = l[0].n;
    for (const v of l) { let k = 0; while (k < pre.length && pre[k] === v.n[k]) k++; pre = pre.slice(0, k); }
    pre = pre.replace(/[\s\-.(/]+$/, "");
    if (pre.length >= 3) return pre;
    const clave = String(g).replace(/_group$/i, "").replace(/^(germ|us|ussr|uk|jp|cn|it|fr|sw|il)_/i, "").split("_").map((w) => (w.toLowerCase() === "ealy" ? "early" : w));
    if (/^[a-z]+-?\d/i.test(clave[0])) return [clave[0].toUpperCase(), ...clave.slice(1)].join(" ");
    return [...new Set(l.map((v) => v.n.split(" ")[0]))].join("/");
  };
  const tarjeta = (v, extra = "") => `<button class="ar-t ${extra} ${atenuar && !investigado(v.id) ? "no-inv" : ""}" data-veh="${esc(v.id)}" data-o="${v.o}" title="${esc(v.f || v.n)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span class="ar-n">${esc(v.n)}</span><b class="ar-br">${brTxt(v.br[m])}</b>${investigado(v.id) ? `<i class="ar-mio" title="${esc(t("arbol.tuyo"))}">✓</i>` : ""}</button>`;
  const piezas = [];
  piezas.push(`<div class="ar-titulo" style="grid-row:1;grid-column:2/${nC + 2}">${t("arbol.investigables")}</div>`);
  if (nP) piezas.push(`<div class="ar-titulo" style="grid-row:1;grid-column:${colP + 1}/${colP + 3}">${t("arbol.premium")}</div>`);
  if (nP) piezas.push(`<div class="ar-sep" style="grid-row:2/${filas.length + 1};grid-column:${colP}"></div>`);
  for (const r of rangos) {
    const fr = inicio[r] - 1;
    // Lo que llevas de este rango y cuántos hacen falta para abrir el siguiente (cuentan también los prémium que tienes)
    const enR = vs.filter((v) => v.r === r && v.o === "arbol"), mios = vs.filter((v) => v.r === r && investigado(v.id)).length;
    const need = Arbol.RG?.[nac]?.[cat]?.[r - 1], hay = ROMANOS[r + 1] && rangos.includes(r + 1);
    piezas.push(`<div class="ar-rango" style="grid-row:${fr};grid-column:1/${nC + 2}"><div class="ar-rango-t"><span>${t("d.rango")} ${ROMANOS[r]}</span>${atenuar ? `<small>${t("nac.tienes", { a: Math.min(mios, enR.length), b: enR.length })}${need && hay ? ` · ${t("arbol.abre", { n: need, r: ROMANOS[r + 1] })}${mios >= need ? " ✓" : ""}` : ""}</small>` : ""}</div></div>`);
    if (nP) piezas.push(`<div class="ar-rango" style="grid-row:${fr};grid-column:${colP + 1}/${colP + 3}"></div>`);
    premDe(r).forEach((v, k) => piezas.push(`<div class="ar-celda" style="grid-row:${inicio[r] + Math.floor(k / 2)};grid-column:${colP + 1 + (k % 2)}">${tarjeta(v)}</div>`));
  }
  cols.forEach((c, ci) => {
    const gc = ci + 2;
    // Posición de cada nodo y flechas entre los seguidos de la misma columna (las largas cruzan rangos)
    const lista = [];
    for (const r of rangos) nodos[c][r].forEach((n, k) => lista.push({ ...n, fila: inicio[r] + k }));
    lista.forEach((n, k) => {
      const sig = lista[k + 1];
      const flecha = sig && sig.fila === n.fila + 1 ? "con-flecha" : "";
      const html = n.vs.length > 1
        ? `<div class="ar-carpeta"><button class="ar-t carpeta ${atenuar && !n.vs.some((v) => investigado(v.id)) ? "no-inv" : ""}" data-arcarpeta aria-expanded="false" title="${esc(n.vs.map((v) => v.n).join(" · "))}"><img src="${imgVehiculo(n.vs[0].id)}" alt="" loading="lazy"><span class="ar-n">${esc(nombreCarpeta(n.g, n.vs))}</span><b class="ar-br">${brDe(n.vs)}</b><i class="ar-num">${n.vs.length}</i>${n.vs.some((v) => investigado(v.id)) ? `<i class="ar-mio">✓</i>` : ""}</button>
            <div class="ar-abierta" hidden>${n.vs.map((v) => tarjeta(v)).join("")}</div></div>`
        : tarjeta(n.vs[0]);
      piezas.push(`<div class="ar-celda ${flecha}" style="grid-row:${n.fila};grid-column:${gc}">${html}</div>`);
      if (sig && sig.fila > n.fila + 1) for (let fl = n.fila + 1; fl < sig.fila; fl++) piezas.push(`<div class="ar-paso ${fl === sig.fila - 1 ? "fin" : ""}" style="grid-row:${fl};grid-column:${gc}"></div>`);
    });
  });
  const scrollX = $(".arbol-scroll", cont)?.scrollLeft || 0;
  cont.innerHTML = `${cab}<div class="arbol-scroll"><div class="ar ${Arbol.marcar ? "marcando" : ""}" style="grid-template-columns:0 repeat(${nC}, var(--ar-ancho))${nP ? " 14px repeat(2, var(--ar-ancho))" : ""};grid-template-rows:${filas.join(" ")}">${piezas.join("")}</div></div>`;
  $$(".ar-t img", cont).forEach((im) => { if (im.complete) im.classList.add("cargada"); else im.addEventListener("load", () => im.classList.add("cargada"), { once: true }); });
  if (scrollX) $(".arbol-scroll", cont).scrollLeft = scrollX;
}
/* Marcar progreso: cada pulsación en un vehículo lo marca o desmarca como investigado (en vez de abrir su ficha) */
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-armarcar]")) { Arbol.marcar = !Arbol.marcar; ocultarPopArbol(); pintarArbol(); return; }
  if (!Arbol.marcar) return;
  const b = e.target.closest("#veh-lista .ar-t[data-veh]");
  if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const id = b.dataset.veh;
  if (Garaje.ids.has(id)) { aviso(t("arbol.engaraje"), { icono: "i-check", ms: 2200 }); return; }
  if (Inv.tengo.has(id)) Inv.tengo.delete(id); else Inv.tengo.add(id);
  guardar("investigados", [...Inv.tengo]);
  pintarArbol();
}, true);
/* Tarjeta al pasar el ratón (o con pulsación larga en el móvil): lo que enseña el juego en el hangar */
function popArbol(v) {
  let fuertes = "";
  if (Rank.listo && METRICAS[v.c] && v.br[1] != null) {
    const r = Rank.puntuar(Rank.grupo(v, 1), v).get(v.id);
    if (r) {
      const ps = METRICAS[v.c].map(([k, et]) => [et, r.p[k]]).filter(([, p]) => p != null);
      const bien = ps.filter(([, p]) => p >= 0.65).sort((a, b) => b[1] - a[1]).slice(0, 3), mal = ps.filter(([, p]) => p <= 0.3).sort((a, b) => a[1] - b[1]).slice(0, 2);
      fuertes = `${bien.length ? `<p class="ar-pop-f bien">▲ ${bien.map(([et]) => esc(t(et))).join(" · ")}</p>` : ""}${mal.length ? `<p class="ar-pop-f mal">▼ ${mal.map(([et]) => esc(t(et))).join(" · ")}</p>` : ""}${r.total != null ? `<p class="ar-pop-pt">${t("arbol.pop.pt", { n: r.total })}</p>` : ""}`;
    }
  }
  const fila = (a, b) => (b == null || b === "" ? "" : `<div><span>${a}</span><b>${b}</b></div>`);
  return `<div class="ar-pop-cab">${bandera(v.p)}<b>${esc(v.n)}</b>${investigado(v.id) ? `<span class="ar-pop-mio">✓ ${t("arbol.tuyo")}</span>` : ""}</div>
    <p class="ar-pop-tipo">${esc(v.st.slice(0, 2).map(tipo).join(" · "))} · ${t("d.rango")} ${ROMANOS[v.r] || "?"}</p>
    <div class="ar-pop-br">${MODOS_BR.map((x, i) => `<div><small>${x}</small><b>${brTxt(v.br[i])}</b></div>`).join("")}</div>
    <div class="ar-pop-datos">
      ${v.o === "arbol" ? fila(t("d.investigacion"), v.rp ? `${num(v.rp)} RP` : "") : fila(t("d.obtencion"), t(`obt.${v.o}`))}
      ${fila(t("d.precio"), v.oro ? `${num(v.oro)} GE` : v.pl ? `${num(v.pl)} SL` : "")}
      ${fila(t("arbol.pop.rep"), v.rep?.[Veh.f.modo] ? `${num(v.rep[Veh.f.modo])} SL` : "")}
      ${fila(t("d.tripulacion"), v.tri || "")}
    </div>${fuertes}
    <p class="ar-pop-pie">${t(Arbol.marcar ? "arbol.pop.marcar" : "arbol.pop.abrir")}</p>`;
}
let popT = null, popLargo = false;
function ocultarPopArbol() { clearTimeout(popT); const p = $("#ar-pop"); if (p) p.hidden = true; }
function mostrarPopArbol(b) {
  const v = D.porId.get(b.dataset.veh);
  if (!v || !b.isConnected) return;
  let p = $("#ar-pop");
  if (!p) { p = document.createElement("div"); p.id = "ar-pop"; p.className = "ar-pop"; p.setAttribute("role", "tooltip"); document.body.appendChild(p); }
  p.innerHTML = popArbol(v); p.hidden = false;
  const r = b.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  let x = r.right + 10, y = r.top;
  if (x + w > innerWidth - 8) x = r.left - w - 10;
  if (x < 8) { x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)); y = r.bottom + 8; }
  if (y + h > innerHeight - 8) y = Math.max(8, (x === r.right + 10 || x === r.left - w - 10 ? innerHeight - h - 8 : r.top - h - 8));
  p.style.left = `${Math.round(x)}px`; p.style.top = `${Math.round(y)}px`;
}
document.addEventListener("mouseover", (e) => {
  if (!matchMedia("(hover: hover)").matches) return;
  const b = e.target.closest("#veh-lista .ar-t[data-veh]");
  if (!b) return;
  clearTimeout(popT); popT = setTimeout(() => mostrarPopArbol(b), 220);
});
document.addEventListener("mouseout", (e) => { if (e.target.closest("#veh-lista .ar-t[data-veh]") && !e.relatedTarget?.closest?.("#veh-lista .ar-t[data-veh]")) ocultarPopArbol(); });
document.addEventListener("focusin", (e) => { const b = e.target.closest?.("#veh-lista .ar-t[data-veh]"); if (b) { if (matchMedia("(hover: hover)").matches) mostrarPopArbol(b); } else ocultarPopArbol(); });
document.addEventListener("touchstart", (e) => {
  const b = e.target.closest("#veh-lista .ar-t[data-veh]");
  ocultarPopArbol(); popLargo = false;
  if (!b) return;
  popT = setTimeout(() => { popLargo = true; mostrarPopArbol(b); navigator.vibrate?.(15); }, 450);
}, { passive: true });
document.addEventListener("touchmove", () => clearTimeout(popT), { passive: true });
document.addEventListener("touchend", () => clearTimeout(popT), { passive: true });
document.addEventListener("contextmenu", (e) => { if (e.target.closest("#veh-lista .ar-t[data-veh]") && popLargo) e.preventDefault(); });
// Tras una pulsación larga, el «clic» que llega al soltar no abre la ficha
document.addEventListener("click", (e) => { if (popLargo && e.target.closest("#veh-lista .ar-t[data-veh]")) { e.preventDefault(); e.stopImmediatePropagation(); popLargo = false; } }, true);
addEventListener("scroll", ocultarPopArbol, { passive: true, capture: true });
// Carpetas del árbol: se abren al pulsarlas (y se cierran al pulsar fuera)
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-arcarpeta]");
  for (const x of $$(".ar-carpeta.abierta")) if (!b || !x.contains(b)) { x.classList.remove("abierta"); $(".ar-abierta", x).hidden = true; $("[data-arcarpeta]", x).setAttribute("aria-expanded", "false"); }
  if (!b) return;
  const c = b.closest(".ar-carpeta"), abrir = !c.classList.contains("abierta");
  c.classList.toggle("abierta", abrir); $(".ar-abierta", c).hidden = !abrir; b.setAttribute("aria-expanded", String(abrir));
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-arbolmodo]");
  if (!b) return;
  Veh.f.modo = Number(b.dataset.arbolmodo); Veh.pintarSegmentos(); pintarArbol();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-arbolnac]");
  if (!b) return;
  Arbol.nacion = b.dataset.arbolnac; guardar("arbol-nacion", Arbol.nacion);
  Veh.f.naciones = []; Veh.pintarFiltros(); pintarArbol();
});

/* ====================================================================== */
/* CALCULADORA DE INVESTIGACIÓN                                           */
/* ====================================================================== */
const Inv = { tengo: new Set(leer("investigados", [])), rpBatalla: leer("rp-batalla", 1500) };
/* Un vehículo del árbol cuenta como investigado si lo marcaste o si está en tu garaje */
const investigado = (id) => Inv.tengo.has(id) || Garaje.ids.has(id);
function cadenaInvestigacion(v) {
  return D.vehiculos.filter((x) => x.p === v.p && x.c === v.c && x.col === v.col && x.o === "arbol" && !x.oc && x.ord <= v.ord && x.r <= v.r)
    .sort((a, b) => a.ord - b.ord);
}
let promHist = null;
const cargarHistorial = () => (promHist ||= cargarJSON("datos/historial_br.json", false).catch(() => ({ v: {} })));
let indiceArmas = null;
async function cargarIndiceArmas() {
  if (indiceArmas) return indiceArmas;
  const A = await cargarArmamento();
  const nn = (i) => (i >= 0 && A.n[i] ? A.n[i].join(" ") : "");
  indiceArmas = new Map();
  for (const [vid, r] of Object.entries(A.v)) {
    const partes = [];
    for (const a of r.a || []) {
      partes.push(nn(a[0]));
      for (const op of a[3] || []) for (const b of op[1] || []) partes.push(nn(b[0]), nn(b[1]));
    }
    for (const cg of r.c || []) for (const x of cg) partes.push(nn(x[0]));
    for (const i of r.s || []) partes.push(nn(i));
    for (const p of r.p || []) partes.push(nn(p));
    indiceArmas.set(vid, " " + partes.map((x) => x.toLowerCase()).join(" | ") + " ");
  }
  return indiceArmas;
}
const SUGERENCIAS_ARMA = ["APFSDS", "HEATFS", "HESH", "APHE", "APDS", "ATGM", "HE-VT", "AIM-9L", "AIM-120", "R-73", "R-77", "AGM-65", "Hellfire", "GBU", "Torpedos"];
function cumpleArma(v, q) {
  if (!q) return true;
  const s = indiceArmas?.get(v.id);
  if (!s) return false;
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((tk) => s.includes(tk));
}

/* ====================================================================== */
/* AVISOS DE NOTICIAS Y APP INSTALABLE                                    */
/* ====================================================================== */
const Avisos = { activos: leer("avisos", false) && "Notification" in window && Notification.permission === "granted" };
function pintarBotonAvisos() {
  const b = $("#avisos-boton");
  if (!b) return;
  if (!("Notification" in window)) { b.hidden = true; return; }
  b.classList.toggle("on", Avisos.activos);
  $("span", b).textContent = Avisos.activos ? t("av.activos") : t("av.activar");
}
async function alternarAvisos() {
  if (Avisos.activos) { Avisos.activos = false; guardar("avisos", false); pintarBotonAvisos(); aviso(t("av.off"), { icono: "i-campana", ms: 2500 }); return; }
  const p = await Notification.requestPermission();
  Avisos.activos = p === "granted";
  guardar("avisos", Avisos.activos);
  pintarBotonAvisos();
  if (Avisos.activos) {
    notificar(t("av.titulo"), t("av.prueba"), "#noticias");
    const reg = await navigator.serviceWorker?.getRegistration?.();
    try { if (reg?.periodicSync) await reg.periodicSync.register("noticias", { minInterval: 30 * 60 * 1000 }); } catch (e) { /* no soportado */ }
  } else aviso(t("av.denegado"), { icono: "i-campana", ms: 4000 });
}
async function notificar(titulo, cuerpo, enlace) {
  if (!Avisos.activos) return;
  const ops = { body: cuerpo, icon: "icono-192.png", badge: "icono-192.png", data: { url: location.pathname + (enlace || "") }, tag: enlace || "spapewt" };
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg) await reg.showNotification(titulo, ops); else new Notification(titulo, ops);
  } catch (e) { /* sin permiso */ }
}
document.addEventListener("click", (e) => { if (e.target.closest("#avisos-boton")) alternarAvisos(); });
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-plan]");
  if (!b) return;
  const id = b.dataset.plan;
  if (Her.plan.includes(id)) Her.plan = Her.plan.filter((x) => x !== id); else Her.plan.push(id);
  guardar("plan", Her.plan);
  const on = Her.plan.includes(id);
  b.classList.toggle("on", on); $("span", b).textContent = on ? t("plan.en") : t("plan.anadirlo");
  if (on) aviso(t("plan.anadido"), { icono: "i-arbol", ms: 2500 });
});
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
let eventoInstalar = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); eventoInstalar = e;
  const b = $("#instalar-boton"); if (b) b.hidden = false;
});
document.addEventListener("click", async (e) => {
  if (!e.target.closest("#instalar-boton") || !eventoInstalar) return;
  eventoInstalar.prompt();
  await eventoInstalar.userChoice.catch(() => {});
  eventoInstalar = null; $("#instalar-boton").hidden = true;
});

/* ====================================================================== */
/* MUNICIÓN PRINCIPAL (para el duelo, la puntuación y la imagen)          */
/* ====================================================================== */
/* Proyectiles del arma principal con penetración: [{nom, tipo, pens[6], vel}] */
function proyectilesDe(A, id) {
  const r = A.v[id];
  if (!r?.a) return [];
  const nom = (i) => (A.n[i] || ["?", "?"])[L === "es" ? 1 : 0];
  for (const a of r.a) {
    const lista = [];
    for (const [c, bs, pens] of a[3] || []) {
      if (!pens || pens[0] == null) continue;
      const b = bs[0];
      const n0 = nom(b[0]);
      const nombre = c >= 0 ? nom(c) : (n0 && n0 !== "?" && n0 !== nom(b[1]) ? n0 : (b[2] >= 0 ? nom(b[2]) : nom(b[1])));
      lista.push({ nom: nombre, tipo: nom(b[1]), te: (A.n[b[1]] || [])[0], pens, vel: Math.max(...bs.map((x) => x[4] || 0)) || null, cal: b[3], masa: b[5], cx: b[8] ?? null, exp: b[6] || 0 });
    }
    if (lista.length) return lista.sort((x, y) => y.pens[0] - x.pens[0]);
  }
  return [];
}
const Eco = { base: leer("eco-base", [3000, 6000, 8000]), muerte: leer("eco-muerte", 60), prem: leer("eco-prem", false), modo: null };
const slNeto = (v, m) => {
  if (v.mul?.[m] == null || v.br[m] == null) return null;
  return Math.round(Eco.base[m] * v.mul[m] * (Eco.prem ? 2 : 1) - (v.rep?.[m] || 0) * (Eco.muerte / 100));
};
let promResumen = null;
/* resumen.json -> {id: [penetración, vel. proyectil, caballos, toneladas, vel. máx., vel. atrás]} */
const cargarResumen = () => (promResumen ||= cargarJSON("datos/resumen.json", false).catch(() => ({})));
const fmtKmh = (x) => `${num(Math.round(x))} km/h`;
/* [clave, texto, dirección (1 más es mejor, -1 menos es mejor), formato] */
const METRICAS = {
  tierra: [["pen", "rank.pen", 1, (x) => `${num(x)} mm`], ["arm", "rank.arm", 1, (x) => `${num(x)} mm`], ["vel", "rank.vel", 1, (x) => `${num(x)} m/s`],
    ["pw", "rank.pw", 1, (x) => `${num(Math.round(x * 10) / 10)} hp/t`], ["vmax", "rank.vmax", 1, fmtKmh],
    ["recarga", "rank.recarga", -1, (x) => `${num(Math.round(x * 10) / 10)} s`], ["torreta", "rank.torreta", 1, (x) => `${num(x)} °/s`], ["depn", "rank.dep", 1, (x) => `−${num(x)}°`]],
  aviacion: [["vmax", "rank.vmax", 1, fmtKmh], ["giro", "rank.giro", -1, (x) => `${num(x)} s`], ["trepa", "rank.trepa", 1, (x) => `${num(x)} m/s`], ["alabeo", "rank.alabeo", 1, (x) => `${num(x)} °/s`]],
};
METRICAS.helicopteros = METRICAS.aviacion.filter(([k]) => k !== "alabeo");
const Rank = { listo: false, datos: new Map(), R: {} };
Rank.datosDe = function (v) {
  const r = this.R[v.id] || [];
  if (v.c === "tierra") return {
    pen: r[0] ?? null, vel: r[1] ?? null,
    arm: v.bl ? Math.max(v.bl[0] || 0, v.blt?.[0] || 0) || null : null,
    pw: r[2] && r[3] ? r[2] / r[3] : null, vmax: r[4] ?? null, vrev: r[5] ?? null, hp: r[2] ?? null, t: r[3] ?? null,
    recarga: r[6] && r[6] <= 1.5 ? 1 / r[6] : null, cad: r[6] > 1.5 ? r[6] * 60 : null, rt: r[7] ?? null,
    torreta: r[8] ?? null, vert: r[9] ?? null, depn: r[10] != null ? -r[10] : null, elev: r[11] ?? null, arco: r[12] ?? null,
  };
  const f = v.fv || [];
  return { vmax: f[0] ?? null, alt: f[1] ?? null, giro: f[2] ?? null, trepa: f[3] ?? null, alabeo: f[4] ?? null, techo: f[5] ?? null, pw: f[6] ?? null, cad: r[6] > 1.5 ? r[6] * 60 : null };
};
Rank.preparar = async function () {
  if (this.listo) return;
  await Veh.esperarDet(); // la puntuación usa blindaje y datos de vuelo
  this.R = await cargarResumen();
  for (const v of D.vehiculos) if (METRICAS[v.c]) this.datos.set(v.id, this.datosDe(v));
  this.listo = true;
};
/* Tipo de vehículo para comparar: un tanque ligero solo se compara con tanques ligeros, etc. */
const TIPO_RANK = (v) => {
  const s = v.st?.[0] || "";
  if (v.c === "tierra") return /ligero/i.test(s) ? "ligero" : /cazacarros|lanzamisiles/i.test(s) ? "cazacarros" : /antia/i.test(s) ? "aa" : "mbt";
  if (v.c === "aviacion") return /caza|interceptor/i.test(s) ? "caza" : "ataque";
  return v.c;
};
/* Peso de cada dato según el tipo: en un ligero cuentan más la movilidad y menos el blindaje */
const PESOS_RANK = {
  ligero: { pen: 1, arm: 0.4, vel: 0.6, pw: 1.4, vmax: 1.4, recarga: 0.6, torreta: 0.8, depn: 0.5 },
  mbt: { pen: 1.2, arm: 1.2, vel: 0.8, pw: 1, vmax: 0.7, recarga: 1, torreta: 0.8, depn: 0.8 },
  cazacarros: { pen: 1.5, arm: 0.6, vel: 1, pw: 0.8, vmax: 0.7, recarga: 1, torreta: 0.5, depn: 0.8 },
  aa: { pen: 0.3, arm: 0.3, vel: 1, pw: 1, vmax: 1, recarga: 0.3, torreta: 1.5, depn: 0.3 },
  caza: { vmax: 1.2, giro: 1.2, trepa: 1.2, alabeo: 0.8 },
  ataque: { vmax: 1, giro: 0.6, trepa: 0.8, alabeo: 0.6 },
};
Rank.grupo = function (v, m) {
  const base = D.vehiculos.filter((x) => x.c === v.c && !x.oc && !x.id.endsWith("_sm") && x.br[m] != null && v.br[m] != null);
  const tipo = TIPO_RANK(v);
  const mismo = base.filter((x) => TIPO_RANK(x) === tipo);
  let g = mismo.filter((x) => Math.abs(x.br[m] - v.br[m]) <= 0.31);
  if (g.length < 8) g = mismo.filter((x) => Math.abs(x.br[m] - v.br[m]) <= 0.71);
  if (g.length < 5) { g = base.filter((x) => Math.abs(x.br[m] - v.br[m]) <= 0.31); g.tipo = "mezcla"; } else g.tipo = tipo;
  return g;
};
/* Percentil de cada dato entre los vehículos de BR parecido (±0.3) y media de todos */
Rank.puntuar = function (grupo, ref) {
  ref = ref || grupo[0];
  const mets = METRICAS[ref?.c] || [];
  const pesos = { ...(PESOS_RANK[grupo.tipo === "mezcla" ? "" : TIPO_RANK(ref)] || {}) };
  // Por encima de 8.0 el blindaje compuesto no sale en el dato nominal: cuenta menos
  if (ref?.c === "tierra" && (ref.br[1] ?? 0) >= 8 && pesos.arm) pesos.arm = Math.min(pesos.arm, 0.4);
  const fs = {};
  for (const [k, , dir] of mets) {
    const vals = grupo.map((x) => this.datos.get(x.id)?.[k]).filter((x) => x != null).sort((a, b) => a - b);
    fs[k] = (x) => {
      if (x == null || vals.length < 2) return null;
      const menores = vals.filter((y) => y < x).length, iguales = vals.filter((y) => y === x).length;
      const p = (menores + (iguales - 1) / 2) / (vals.length - 1);
      return dir > 0 ? p : 1 - p;
    };
  }
  const res = new Map();
  for (const x of grupo) {
    const d = this.datos.get(x.id) || {};
    const p = Object.fromEntries(mets.map(([k]) => [k, fs[k](d[k])]));
    const ks = Object.keys(p).filter((k) => p[k] != null);
    const suma = ks.reduce((a, k) => a + (pesos[k] ?? 1), 0);
    res.set(x.id, { p, total: ks.length >= 2 && suma ? Math.round((ks.reduce((a, k) => a + p[k] * (pesos[k] ?? 1), 0) / suma) * 100) : null, d });
  }
  return res;
};
Rank.calcularTodos = async function () { // puntuación de todos (para ordenar la lista)
  await this.preparar();
  if (this.todos) return;
  for (const v of D.vehiculos) {
    if (!METRICAS[v.c] || v.oc || v.br[1] == null) continue;
    v._pt = this.puntuar(this.grupo(v, 1), v).get(v.id)?.total ?? null;
  }
  this.todos = true;
};
let promOfertas = null;
const cargarOfertas = () => (promOfertas ||= cargarJSON("datos/ofertas.json").catch(() => ({ o: {}, v: {} })));
const fechaCorta = (iso) => new Date(iso + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
function filaOferta(o, nid, i, conVeh) {
  const noticia = D.noticias.find((n) => String(n.id) === String(nid));
  const enLista = !!noticia;
  const etq = o.d ? `<span class="oferta-desc">−${o.d} %</span>` : `<span class="oferta-desc otra">${t(o.e === "Event" ? "of.evento" : "of.vuelve")}</span>`;
  const vs = conVeh ? (o.v || []).map((id) => D.porId.get(id)).filter(Boolean) : [];
  const titulo = esc(noticia ? tituloN(noticia) : o.t);
  return `<li class="oferta" style="--i:${i % 16}">${etq}<span class="oferta-t">${enLista ? `<button class="enlace" data-noticia="${esc(nid)}">${titulo}</button>` : o.u ? `<a href="${esc(o.u)}" target="_blank" rel="noopener">${titulo}</a>` : titulo}
    <small>${o.i ? `${esc(fechaCorta(o.i))} → ` : ""}${esc(fechaCorta(o.f))}</small>${vs.length ? `<span class="chips compactos">${vs.map((v) => `<button class="chip" data-veh="${esc(v.id)}">${bandera(v.p)}${esc(v.n)}</button>`).join("")}</span>` : ""}</span></li>`;
}
function calendarioEventos(evs) {
  const DIA = 86400000;
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const t0 = hoy.getTime() - 7 * DIA, t1 = hoy.getTime() + 28 * DIA;
  const visibles = evs.filter((e) => new Date(e.fin).getTime() > t0 && (!e.inicio || new Date(e.inicio).getTime() < t1))
    .sort((a, b) => new Date(a.inicio || a.fecha) - new Date(b.inicio || b.fecha));
  if (!visibles.length) return "";
  const X = (ms) => Math.max(0, Math.min(100, ((ms - t0) / (t1 - t0)) * 100));
  const semanas = [];
  for (let d = t0; d <= t1; d += 7 * DIA) semanas.push(d);
  return `<h3 class="seccion-titulo">${t("cal.titulo")}</h3>
    <div class="cal">
      <div class="cal-eje">${semanas.map((d) => `<span style="left:${X(d)}%">${esc(new Date(d).toLocaleDateString(locale(), { day: "numeric", month: "short" }))}</span>`).join("")}</div>
      <div class="cal-filas">
        <i class="cal-hoy" style="left:${X(Date.now())}%"><b>${t("sim.hoy")}</b></i>
        ${visibles.map((e, i) => {
          const a = X(new Date(e.inicio || e.fecha + "T00:00:00").getTime()), b = X(new Date(e.fin).getTime());
          const fin = new Date(e.fin).getTime() < Date.now();
          const corta = b - a < 22 ? (a > 55 ? "corta izq" : "corta") : "";
          return `<button class="cal-barra ${fin ? "fin" : ""} ${e.etiqueta === "Shop" ? "tienda" : ""} ${corta}" style="--i:${i};left:${a}%;width:${Math.max(2.5, b - a)}%" data-noticia="${esc(e.id)}" title="${esc(titEvento(e))}"><span>${esc(titEvento(e))}</span></button>`;
        }).join("")}
      </div>
      <div class="lector-acciones"><button class="boton" data-ics="todos"><svg><use href="#i-reloj"/></svg>${t("cal.todos")}</button></div>
      ${calSuscribir()}
    </div>`;
}
/* Calendario para suscribirse: calendario.py lo rehace en GitHub con cada evento u oferta nueva y los
   calendarios lo vuelven a leer solos cada pocas horas (en inglés para los demás idiomas) */
const urlCalendario = () => new URL(L === "es" ? "calendario.ics" : "calendario-en.ics", location.href.split("#")[0]).href;
function calSuscribir() {
  const url = urlCalendario(), webcal = url.replace(/^https?:/, "webcal:");
  return `<details class="cal-sus">
    <summary class="boton"><svg><use href="#i-campana"/></svg>${t("cal.sus")}</summary>
    <div class="cal-sus-cuerpo">
      <p>${t("cal.sus.texto")}</p>
      <div class="lector-acciones">
        <a class="boton primario" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}" target="_blank" rel="noopener"><svg><use href="#i-externo"/></svg>Google Calendar</a>
        <a class="boton" href="${esc(webcal)}"><svg><use href="#i-reloj"/></svg>${t("cal.sus.movil")}</a>
        <button class="boton" data-copiar-cal><svg><use href="#i-copiar"/></svg>${t("cal.sus.copiar")}</button>
      </div>
      <p class="cal-sus-nota">${t("cal.sus.nota")}</p>
    </div>
  </details>`;
}
document.addEventListener("click", async (e) => {
  if (!e.target.closest("[data-copiar-cal]")) return;
  const url = urlCalendario();
  try { await navigator.clipboard.writeText(url); aviso(esc(t("comp.copiado")), { icono: "i-copiar", ms: 2500 }); } catch { prompt(t("comp.copia"), url); }
});
const fechaIcs = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const textoIcs = (s) => String(s || "").replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
function eventoIcs(e) {
  const fin = new Date(e.fin).getTime();
  const ini = e.inicio ? new Date(e.inicio).getTime() : new Date((e.fecha || "") + "T11:00:00Z").getTime() || fin - 3600000;
  return ["BEGIN:VEVENT", `UID:spapewt-${e.id}@davidgori.github.io`, `DTSTAMP:${fechaIcs(Date.now())}`, `DTSTART:${fechaIcs(ini)}`, `DTEND:${fechaIcs(fin)}`,
    `SUMMARY:${textoIcs("War Thunder: " + titEvento(e))}`, `URL:${e.url || ""}`, `DESCRIPTION:${textoIcs((e.url || "") + "\n" + t("cal.desc"))}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${textoIcs(t("cal.aviso", { e: titEvento(e) }))}`, "TRIGGER:-PT24H", "END:VALARM", "END:VEVENT"].join("\r\n");
}
function descargarIcs(evs, nombre) {
  const txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SpapeWT//War Thunder//ES", "CALSCALE:GREGORIAN", ...evs.map(eventoIcs), "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([txt], { type: "text/calendar;charset=utf-8" }));
  a.download = nombre; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  aviso(t("cal.listo"), { icono: "i-reloj", ms: 3000 });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ics]");
  if (!b) return;
  const ahora = Date.now();
  const evs = (Nov.eventos?.eventos || []).filter((x) => new Date(x.fin).getTime() > ahora);
  if (b.dataset.ics === "todos") descargarIcs(evs, "spapewt-eventos.ics");
  else { const ev = evs.find((x) => String(x.id) === b.dataset.ics); if (ev) descargarIcs([ev], `spapewt-${ev.id}.ics`); }
});
async function ultimasOfertas() {
  const O = await cargarOfertas();
  const ofs = Object.entries(O.o || {}).filter(([, o]) => o.d || o.e === "Shop").sort((a, b) => b[1].f.localeCompare(a[1].f)).slice(0, 24);
  if (!ofs.length) return "";
  return `<h3 class="seccion-titulo">${t("of.ultimas")}</h3><ul class="ofertas">${ofs.map(([nid, o], i) => filaOferta(o, nid, i, true)).join("")}</ul>`;
}

/* ====================================================================== */
/* COMPARAR MUNICIÓN (gráfica de penetración por distancia)               */
/* ====================================================================== */
const MCmp = { ks: leer("cmp-mun", []).slice(0, 4) };
MCmp.guardar = function () { guardar("cmp-mun", this.ks); this.pintarBarra(); };
MCmp.alternar = function (k) {
  const i = this.ks.indexOf(k);
  if (i >= 0) this.ks.splice(i, 1);
  else { if (this.ks.length >= 4) { aviso(t("cmun.max"), { icono: "i-comparar", ms: 2500 }); return false; } this.ks.push(k); }
  this.guardar();
  return this.ks.includes(k);
};
MCmp.item = (k) => Arm.idx && (Arm.idx.tierra.get(k) || Arm.idx.naval.get(k) || Arm.idx.aire.get(k));
MCmp.pintarBarra = function () {
  const b = $("#arm-cmp");
  if (!b) return;
  const its = this.ks.map((k) => [k, this.item(k)]).filter(([, x]) => x);
  b.hidden = !its.length;
  b.innerHTML = its.length ? `<span class="arm-cmp-t">${t("cmun.titulo")}</span>${its.map(([k, x]) => `<span class="chip activo">${esc(Arm.nombre(x))}<button data-cmunquitar="${esc(k)}" aria-label="×">×</button></span>`).join("")}<button class="boton primario" data-cmunabrir ${its.length < 2 ? "disabled" : ""}><svg><use href="#i-comparar"/></svg>${t("cmun.ver")} (${its.length})</button>` : "";
};
const COLORES_CMP = ["var(--acento)", "var(--info)", "var(--ok)", "var(--evento)"];
function abrirCmpMun() {
  const its = MCmp.ks.map((k) => MCmp.item(k)).filter((x) => x?.pen);
  if (its.length < 2) return;
  const nom = Arm.idx.nom;
  const W = 640, H = 260, pl = 44, pr = 14, pt = 12, pb = 28;
  const maxP = Math.max(...its.flatMap((x) => x.pen.filter((p) => p != null)), 1);
  const X = (d) => pl + 14 + (DIST.indexOf(d) / (DIST.length - 1)) * (W - pl - pr - 28); // distancias a la misma separación
  const Y = (p) => pt + (1 - p / (maxP * 1.08)) * (H - pt - pb);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round((maxP * f) / 10) * 10);
  const linea = (x) => DIST.map((d, i) => (x.pen[i] == null ? "" : `${i ? "L" : "M"}${X(d).toFixed(1)},${Y(x.pen[i]).toFixed(1)}`)).join("");
  abrirModal(`<div class="cmun"><h2>${t("cmun.titulo")}</h2>
    <svg viewBox="0 0 ${W} ${H}" class="hist-svg cmun-svg" role="img">
      ${ticks.map((p) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(p)}" y2="${Y(p)}" class="hist-rejilla"/><text x="${pl - 6}" y="${Y(p) + 4}" class="hist-eje" text-anchor="end">${p}</text>`).join("")}
      ${DIST.map((d) => `<text x="${X(d)}" y="${H - 8}" class="hist-eje" text-anchor="middle">${d >= 1000 ? num(d / 1000) + " km" : d}</text>`).join("")}
      ${its.map((x, i) => `<path d="${linea(x)}" class="cmun-linea" style="stroke:${COLORES_CMP[i]}" pathLength="1"/>${DIST.map((d, k) => (x.pen[k] == null ? "" : `<circle cx="${X(d)}" cy="${Y(x.pen[k])}" r="4" style="fill:${COLORES_CMP[i]}"><title>${esc(Arm.nombre(x))} · ${d} m: ${x.pen[k]} mm</title></circle>`)).join("")}`).join("")}
    </svg>
    <div class="cmun-tabla" style="--n:${DIST.length}">
      <span class="cmun-cab">${t("mun.proyectil")}</span>${DIST.map((d) => `<span class="cmun-cab">${d >= 1000 ? num(d / 1000) + " km" : d + " m"}</span>`).join("")}
      ${its.map((x, i) => `<span class="cmun-n" style="--c:${COLORES_CMP[i]}"><i></i><b>${esc(Arm.nombre(x))}</b><small>${esc(nom(x.t))}${x.cal ? ` · ${num(x.cal)} mm` : ""}${x.vel ? ` · ${num(x.vel)} m/s` : ""}</small></span>${DIST.map((d, k) => {
        const mejor = Math.max(...its.map((y) => y.pen[k] ?? -1));
        return `<span class="cmun-v ${x.pen[k] === mejor ? "mejor" : ""}">${x.pen[k] ?? "—"}</span>`;
      }).join("")}`).join("")}
    </div>
    <p class="pen-nota">${t("cmun.nota")}</p></div>`);
}
document.addEventListener("click", (e) => {
  const q = e.target.closest("[data-cmunquitar]"); if (q) { MCmp.alternar(q.dataset.cmunquitar); return; }
  if (e.target.closest("[data-cmunabrir]")) { abrirCmpMun(); return; }
  const c = e.target.closest("[data-cmun]");
  if (c) {
    const dentro = MCmp.alternar(c.dataset.cmun);
    c.classList.toggle("on", dentro);
    const sp = $("span", c); if (sp) sp.textContent = dentro ? t("cmun.quitar") : t("cmun.anadir");
  }
});

/* ====================================================================== */
/* BUSCADOR GLOBAL: secciones, munición, lineups y eventos                */
/* ====================================================================== */
const SECCIONES_PALETA = () => [
  ["#noticias", t("nav.noticias"), "i-noticias"], ["#vehiculos", t("nav.vehiculos"), "i-tanque"], ["#armamento", t("nav.armamento"), "i-misil"],
  ["#proximos", t("nov.proximos"), "i-radar"], ["#proximos/parches", t("nov.parches"), "i-radar"], ["#proximos/eventos", t("nov.eventos"), "i-campana"],
  ["#proximos/previstos", t("nov.previstos"), "i-reloj"], ["#proximos/tendencias", t("nov.tendencias"), "i-radar"], ["#lineups", t("nav.lineups"), "i-capas"], ["#simulador", t("nav.simulador"), "i-sim"], ["#estado", t("est.titulo"), "i-check"],
  ["#mapas", t("nav.mapas"), "i-mapa"], ["#resumen", t("res.titulo"), "i-noticias"], ...SEG_HER.map((k) => [`#herramientas/${k}`, t(`her.${k}`), "i-herramienta"]), ...SEG_MIO.map((k) => [`#mio/${k}`, t(`her.${k}`), "i-estrella"]), ...SEG_TIENDA.map((k) => [`#tienda/${k}`, `${t("nav.tienda")} · ${t(`her.${k}`)}`, "i-tienda"]), ["#guia", t("ayuda.titulo"), "i-ayuda"],
];
function resultadosExtra(q, i0) {
  let i = i0;
  const grupo = (tit, items) => (items.length ? `<div class="paleta-grupo">${tit}</div>${items.join("")}` : "");
  const secs = SECCIONES_PALETA().filter(([, n]) => norm(n).includes(q)).slice(0, 4)
    .map(([h, n, ico]) => `<button class="paleta-item" style="--i:${i}" data-i="${i++}" data-irhash="${h}"><span class="paleta-ico"><svg><use href="#${ico}"/></svg></span><span class="t"><b>${esc(n)}</b><small>${t("paleta.seccion")}</small></span><svg><use href="#i-flecha"/></svg></button>`);
  let mun = [];
  if (Arm.idx) {
    const vistos = new Set();
    for (const g of ["tierra", "naval", "aire"]) for (const it of Arm.idx[g].values()) {
      if (mun.length >= 6) break;
      const n = Arm.nombre(it);
      if (!n || vistos.has(n) || !norm(n).includes(q)) continue;
      vistos.add(n);
      mun.push(`<button class="paleta-item" style="--i:${i}" data-i="${i++}" data-armk="${esc(it.k)}" data-armg="${g}"><span class="paleta-ico"><svg><use href="#i-misil"/></svg></span><span class="t"><b>${esc(n)}</b><small>${esc(it.clase === "proy" ? Arm.idx.nom(it.t) : t(`armc.cl.${it.clase}`))} · ${t("armc.usadapor", { n: num(it.usos.size) })}</small></span><svg><use href="#i-flecha"/></svg></button>`);
    }
  }
  if (!mun.length && q.length >= 2) mun = [`<button class="paleta-item" style="--i:${i}" data-i="${i++}" data-armq="${esc(q)}"><span class="paleta-ico"><svg><use href="#i-misil"/></svg></span><span class="t"><b>${t("paleta.buscarmun", { q: esc(q) })}</b><small>${t("nav.armamento")}</small></span><svg><use href="#i-flecha"/></svg></button>`];
  const lus = (D.lineups?.lineups || []).filter((l) => norm(luTexto(l, "titulo")).includes(q) || l._q?.includes(q)).slice(0, 4)
    .map((l) => `<button class="paleta-item" style="--i:${i}" data-i="${i++}" data-lineup="${esc(l.id)}"><span class="paleta-ico">${bandera(l.nacion)}</span><span class="t"><b>${esc(luTexto(l, "titulo"))}</b><small>${esc(modoNombre(l.modo))}</small></span><svg><use href="#i-flecha"/></svg></button>`);
  const evs = (Nov.eventos?.eventos || []).filter((e) => new Date(e.fin).getTime() > Date.now() && norm(titEvento(e) + " " + e.titulo).includes(q)).slice(0, 4) // solo los que siguen activos
    .map((e) => `<button class="paleta-item" style="--i:${i}" data-i="${i++}" data-noticia="${esc(e.id)}"><img src="${esc(e.imagen)}" alt="" loading="lazy" style="object-fit:cover"><span class="t"><b>${esc(titEvento(e))}</b><small>${t("ev.hasta")} ${esc(hora(new Date(e.fin).getTime()))}</small></span><svg><use href="#i-campana"/></svg></button>`);
  return { html: grupo(t("paleta.secciones"), secs) + grupo(t("paleta.municion"), mun) + grupo(t("paleta.lineups"), lus) + grupo(t("paleta.eventos"), evs), n: i - i0 };
}
document.addEventListener("click", async (e) => {
  const h = e.target.closest("[data-irhash]");
  if (h) { location.hash = h.dataset.irhash; return; }
  const q = e.target.closest("[data-armq]");
  if (q) {
    location.hash = "#armamento";
    Arm.q = norm(q.dataset.armq);
    setTimeout(() => { const inp = $("#arm-buscar"); if (inp) inp.value = q.dataset.armq; Arm.aplicar(); }, 400);
    return;
  }
  const k = e.target.closest("[data-armk]");
  if (k) {
    if (Arm.modo !== k.dataset.armg) { Arm.modo = k.dataset.armg; guardar("arm-modo", Arm.modo); }
    location.hash = "#armamento";
    await Arm.construir();
    setTimeout(() => { Arm.aplicar(); abrirArma(k.dataset.armk); }, 350);
  }
});

/* ====================================================================== */
/* NOVEDADES: BR previstos, eventos y ofertas                             */
/* ====================================================================== */
const Nov = { seg: "proximos", previstos: null, eventos: null, porVeh: new Map(), ofertas: new Map(), cat: "todas", prevEstado: "pendiente", parchesCat: "todas" };
/* Los BR previstos no hacen falta para la primera pantalla: se piden al entrar en su pestaña, al abrir el resumen
   o los avisos, o cuando el navegador queda libre tras el arranque. */
let promPrevistos = null;
const cargarPrevistos = () => (promPrevistos ||= cargarJSON("datos/previstos.json").catch(() => null).then((p) => {
  Nov.previstos = p;
  Nov.porVeh = new Map();
  for (const f of p?.filas || []) if (f.id) Nov.porVeh.set(f.id, f);
  repintarAvisosFicha();
  return p;
}));
Nov.cargar = async function (pre) {
  const e = await (pre || cargarJSON("datos/eventos.json")).catch(() => null);
  this.eventos = e;
  this.ofertas = new Map();
  const ahora = Date.now();
  for (const ev of e?.eventos || []) {
    const fin = new Date(ev.fin).getTime();
    if (fin <= ahora) continue;
    for (const id of ev.v || []) if (!this.ofertas.has(id) || new Date(this.ofertas.get(id).fin) > fin) this.ofertas.set(id, ev);
  }
  repintarAvisosFicha();
};
/* Estado de un cambio previsto: "aplicado" (el BR ya es el nuevo), "pendiente" (sigue el anterior) o "distinto" */
Nov.estadoPrevisto = function (f) {
  const v = D.porId.get(f.id);
  if (!v) return "distinto";
  const pares = [["ab", v.br[0]], ["rb", f.c === "aviones" ? v.br[1] : v.br[1]], ["sb", v.br[2]], ["rbt", v.brt?.[1]]].filter(([k]) => f[k]);
  if (!pares.length) return "distinto";
  if (pares.every(([k, b]) => b != null && Math.abs(b - f[k][1]) < 0.05)) return "aplicado";
  if (pares.some(([k, b]) => b != null && Math.abs(b - f[k][0]) < 0.05)) return "pendiente";
  return "distinto";
};
const titEvento = (e) => (L === "es" && e.titulo_es) || e.titulo;
/* Entrando por el enlace de una ficha, se pinta antes de que lleguen los eventos y los BR previstos */
function repintarAvisosFicha() {
  const c = $(".ficha-avisos", modal), v = D.porId.get($("#ficha-guia")?.dataset.id);
  if (c && v) c.innerHTML = pildorasFicha(v);
}
function pildorasFicha(v) {
  const h = [];
  const f = Nov.porVeh.get(v.id);
  if (f) {
    const est = Nov.estadoPrevisto(f);
    if (est === "pendiente") {
      const cambios = [["AB", f.ab], ["RB", f.rb], ["SB", f.sb]].filter(([, x]) => x).map(([m, x]) => `${m} ${brTxt(x[0])}→<b>${brTxt(x[1])}</b>`).join(" · ");
      h.push(`<a class="ficha-aviso previsto" href="#proximos/previstos"><svg><use href="#i-reloj"/></svg><span>${t("prev.ficha")}: ${cambios}</span></a>`);
    }
  }
  const ev = Nov.ofertas.get(v.id);
  if (ev) h.push(`<button class="ficha-aviso oferta" data-noticia="${ev.id}"><svg><use href="#i-campana"/></svg><span>${t("ev.ficha", { e: esc(titEvento(ev)) })} · <b data-hasta="${new Date(ev.fin).getTime()}">${cuentaAtras(new Date(ev.fin).getTime())}</b></span></button>`);
  return h.join("");
}
Nov.pintarSeg = function () {
  segmentos($("#nov-seg"), [["proximos", t("nov.proximos")], ["parches", t("nov.parches")], ["ocultos", t("nov.ocultos")], ["eventos", t("nov.eventos")], ["previstos", t("nov.previstos")], ["tendencias", t("nov.tendencias")]], this.seg, (s) => {
    this.seg = s; history.replaceState(null, "", s === "proximos" ? "#proximos" : `#proximos/${s}`); this.mostrar();
  });
};
Nov.mostrar = function () {
  this.pintarSeg();
  $$("[data-nov]").forEach((el) => (el.hidden = el.dataset.nov !== this.seg));
  if (this.seg === "parches") this.pintarParches();
  if (this.seg === "eventos") this.pintarEventos();
  if (this.seg === "previstos") {
    if (!promPrevistos) $("#nov-previstos").innerHTML = `<div class="esqueleto" style="height:260px;border-radius:16px"></div>`;
    cargarPrevistos().then(() => { if (this.seg === "previstos") { this.pintarPrevistos(); revelar($("#nov-previstos")); } });
  }
  if (this.seg === "tendencias") this.pintarTendencias();
  if (this.seg === "proximos") pintarActualizacion();
  if (this.seg === "ocultos") { const c = $("#nov-ocultos"); if (!c.innerHTML) c.innerHTML = `<div class="esqueleto" style="height:300px;border-radius:18px"></div>`; cargarCalc().then((C) => C.ocultos(c)).then(() => revelar(c)); }
  revelar($("#vista-proximos"));
};
const CATS_NOV = { todas: null, tierra: ["tierra"], aire: ["aviacion", "helicopteros"], naval: ["flota", "costera"] };
const chipsCat = (sel, attr) => Object.keys(CATS_NOV).map((k, i) => `<button class="chip ${sel === k ? "activo" : ""}" style="--i:${i}" ${attr}="${k}">${t(`nov.cat.${k}`)}</button>`).join("");
Nov.pintarParches = async function () {
  const cont = $("#nov-parches");
  if (!cont.innerHTML) cont.innerHTML = `<div class="esqueleto" style="height:300px;border-radius:18px"></div>`;
  const H = await cargarHistorial();
  const cats = CATS_NOV[this.parchesCat];
  const porFecha = new Map();
  for (const [id, pts] of Object.entries(H.v || {})) {
    const v = D.porId.get(id);
    if (!v || (cats && !cats.includes(v.c))) continue;
    pts.forEach((p, i) => {
      if (p[0] === H.desde) return;
      if (!porFecha.has(p[0])) porFecha.set(p[0], { nuevos: [], suben: [], bajan: [] });
      const g = porFecha.get(p[0]);
      if (i === 0) { g.nuevos.push({ v, p }); return; }
      const ant = pts[i - 1];
      const suma = [1, 2, 3].reduce((s, k) => s + ((p[k] ?? 0) - (ant[k] ?? 0)), 0);
      (suma >= 0 ? g.suben : g.bajan).push({ v, p, ant });
    });
  }
  const fechas = [...porFecha.keys()].sort().reverse();
  const tarjetaCambio = ({ v, p, ant }, i) => `<button class="parche-v" style="--i:${i % 16}" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span><b>${esc(v.n)}</b><small>${bandera(v.p)}${ant ? MODOS_BR.map((md, k) => (ant[k + 1] !== p[k + 1] ? `${md} ${brTxt(ant[k + 1])}→${brTxt(p[k + 1])}` : "")).filter(Boolean).join(" · ") : `BR ${MODOS_BR.map((md, k) => brTxt(p[k + 1])).join(" / ")}`}</small></span></button>`;
  // Las listas cerradas no se pintan hasta que se abren: con todos los parches eran ~1.700 botones (22.000 nodos).
  const pendientes = [];
  const bloque = (lista, clave, abierto) => {
    if (!lista.length) return "";
    const k = pendientes.push(lista) - 1;
    return `<details class="parche-bloque ${clave}" ${abierto ? "open" : ""} data-pend="${abierto ? "" : k}"><summary><svg><use href="#i-flecha"/></svg>${t(`par.${clave}`, { n: lista.length })}</summary><div class="parche-lista">${abierto ? lista.map(tarjetaCambio).join("") : ""}</div></details>`;
  };
  cont.innerHTML = `<div class="chips" id="par-cats">${chipsCat(this.parchesCat, "data-parcat")}</div>
    <p class="nov-nota">${t("par.nota", { d: fechaLarga(H.desde || "2025-05-22") })}</p>
    <div class="parches">${fechas.map((f, i) => {
      const g = porFecha.get(f);
      const ver = H.versiones?.[f];
      return `<article class="parche revela" style="--i:${i % 6}">
        <div class="parche-cab"><div><small>${esc(fechaLarga(f))}</small><h3>${ver ? t("par.version", { v: esc(ver) }) : esc(fechaLarga(f))}</h3></div>
          <div class="parche-cuentas">${g.nuevos.length ? `<span class="nuevo">+${g.nuevos.length} ${t("par.vehs")}</span>` : ""}${g.suben.length ? `<span class="sube">▲ ${g.suben.length}</span>` : ""}${g.bajan.length ? `<span class="baja">▼ ${g.bajan.length}</span>` : ""}</div></div>
        ${bloque(g.nuevos, "nuevos", i === 0)}${bloque(g.suben, "suben", false)}${bloque(g.bajan, "bajan", false)}
      </article>`;
    }).join("") || `<div class="vacio"><p>${t("sim.vacio")}</p></div>`}</div>`;
  cont.querySelectorAll("details[data-pend]:not([data-pend=''])").forEach((d) => d.addEventListener("toggle", () => {
    if (!d.open || d.dataset.pend === "") return;
    d.querySelector(".parche-lista").innerHTML = pendientes[+d.dataset.pend].map(tarjetaCambio).join("");
    d.dataset.pend = "";
  }));
  revelar(cont);
};
Nov.pintarEventos = function () {
  const cont = $("#nov-eventos");
  const ahora = Date.now();
  const evs = (this.eventos?.eventos || []).filter((e) => new Date(e.fin).getTime() > ahora - 86400000);
  const activos = evs.filter((e) => new Date(e.fin).getTime() > ahora && (!e.inicio || new Date(e.inicio).getTime() <= ahora));
  const futuros = evs.filter((e) => e.inicio && new Date(e.inicio).getTime() > ahora);
  const seVan = [...this.ofertas.entries()].map(([id, e]) => ({ v: D.porId.get(id), e })).filter((x) => x.v && (!x.e.inicio || new Date(x.e.inicio).getTime() <= ahora))
    .sort((a, b) => new Date(a.e.fin) - new Date(b.e.fin));
  const tarjeta = (e, i, futuro) => {
    const fin = new Date(e.fin).getTime(), ini = e.inicio ? new Date(e.inicio).getTime() : null;
    const total = ini ? fin - ini : null;
    const pct = total ? Math.max(0, Math.min(100, ((ahora - ini) / total) * 100)) : null;
    const vs = (e.v || []).map((id) => D.porId.get(id)).filter(Boolean);
    return `<article class="evento revela ${fin < ahora ? "acabado" : ""}" style="--i:${i % 6}">
      <button class="evento-img" data-noticia="${e.id}"><img src="${esc(e.imagen)}" alt="" loading="lazy"><span class="pildora">${esc(etiqueta(e.etiqueta))}</span></button>
      <div class="evento-cuerpo">
        <h3><button class="enlace" data-noticia="${e.id}">${esc(titEvento(e))}</button></h3>
        <p class="evento-fechas">${ini ? `${esc(hora(ini))} → ` : `${t("ev.hasta")} `}${esc(hora(fin))}</p>
        ${fin < ahora ? `<p class="evento-cuenta fin">${t("ev.acabado")}</p>` : futuro ? `<p class="evento-cuenta">${t("ev.empieza")} <b data-hasta="${ini}">${cuentaAtras(ini)}</b></p>` : `<p class="evento-cuenta">${t("ev.quedan")} <b data-hasta="${fin}">${cuentaAtras(fin)}</b></p>`}
        ${pct != null && !futuro ? `<div class="evento-barra"><i style="--p:${pct.toFixed(1)}%"></i></div>` : ""}
        ${vs.length ? `<div class="chips compactos">${vs.map((v, k) => `<button class="chip" style="--i:${k}" data-veh="${esc(v.id)}">${bandera(v.p)}${esc(v.n)}</button>`).join("")}</div>` : ""}
        ${fin > ahora ? `<div class="evento-acc"><button class="boton" data-ics="${esc(e.id)}"><svg><use href="#i-reloj"/></svg>${t("cal.anadir")}</button>${e.etiqueta !== "Shop" ? `<a class="boton" href="#herramientas/evento" data-evcalc="${esc(e.id)}"><svg><use href="#i-herramienta"/></svg>${t("evc.calcular")}</a>` : ""}</div>` : ""}
      </div></article>`;
  };
  cont.innerHTML = `${seVan.length ? `<h3 class="seccion-titulo">${t("ev.sevan")}</h3><p class="nov-nota">${t("ev.sevan.sub")}</p>
    <div class="sevan">${seVan.map(({ v, e }, i) => `<button class="sevan-v revela" style="--i:${i % 8}" data-veh="${esc(v.id)}" data-o="${v.o}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span class="sevan-n">${bandera(v.p)}<b>${esc(v.n)}</b></span><small>${t(`obt.${v.o}`)} · BR ${brTxt(v.br[1])}</small><span class="sevan-t"><svg><use href="#i-reloj"/></svg><b data-hasta="${new Date(e.fin).getTime()}">${cuentaAtras(new Date(e.fin).getTime())}</b></span></button>`).join("")}</div>` : ""}
    ${calendarioEventos(evs)}
    <h3 class="seccion-titulo">${t("ev.activos", { n: activos.length })}</h3>
    ${activos.length ? `<div class="eventos">${activos.map((e, i) => tarjeta(e, i, false)).join("")}</div>` : `<div class="vacio"><svg><use href="#i-campana"/></svg><p>${t("ev.vacio")}</p></div>`}
    ${futuros.length ? `<h3 class="seccion-titulo">${t("ev.futuros")}</h3><div class="eventos">${futuros.map((e, i) => tarjeta(e, i, true)).join("")}</div>` : ""}
    <p class="nov-nota">${t("ev.nota")}</p><div id="nov-ofertas"></div>`;
  revelar(cont);
  ultimasOfertas().then((h) => { const c = $("#nov-ofertas"); if (c) { c.innerHTML = h; revelar(c); } });
};
Nov.pintarPrevistos = function () {
  const cont = $("#nov-previstos");
  const P = this.previstos;
  if (!P?.filas?.length) { cont.innerHTML = `<div class="vacio"><svg><use href="#i-reloj"/></svg><p>${t("prev.vacio")}</p></div>`; return; }
  const cats = { todas: null, tierra: ["tierra"], aire: ["aviones"], naval: ["barcos"] }[this.cat];
  const filas = P.filas.filter((f) => !cats || cats.includes(f.c)).map((f) => ({ f, est: f.id ? this.estadoPrevisto(f) : "distinto" }));
  const cuenta = (e) => filas.filter((x) => x.est === e).length;
  const lista = filas.filter((x) => this.prevEstado === "todos" || x.est === this.prevEstado);
  const celda = (x, m) => (x ? `<span class="prev-br ${x[1] > x[0] ? "sube" : x[1] < x[0] ? "baja" : ""}"><small>${m}</small>${brTxt(x[0])}<i>→</i><b>${brTxt(x[1])}</b></span>` : "");
  cont.innerHTML = `<div class="prev-cab">
      <div><h3>${esc(P.titulo)}</h3><p class="nov-nota">${t("prev.fuente", { f: fechaLarga(P.fecha) })} · <a href="${esc(P.url)}" target="_blank" rel="noopener">${t("prev.foro")}</a> · <a href="${esc(P.hoja)}" target="_blank" rel="noopener">${t("prev.hoja")}</a></p></div>
    </div>
    <div class="chips" id="prev-cats">${chipsCat(this.cat, "data-prevcat")}</div>
    <div class="chips" id="prev-estados">${[["pendiente", cuenta("pendiente")], ["aplicado", cuenta("aplicado")], ["todos", filas.length]].map(([k, n], i) => `<button class="chip ${this.prevEstado === k ? "activo" : ""}" style="--i:${i}" data-prevest="${k}">${t(`prev.${k}`)} <span class="n">${n}</span></button>`).join("")}</div>
    ${this.prevEstado === "pendiente" && !cuenta("pendiente") ? `<p class="nov-nota destacada">${t("prev.todos_aplicados")}</p>` : ""}
    <div class="prev-lista">${lista.slice(0, 400).map(({ f, est }, i) => {
      const v = f.id && D.porId.get(f.id);
      return `<${v ? `button data-veh="${esc(v.id)}"` : "div"} class="prev-fila ${est}" style="--i:${i % 20}">
        ${v ? `<img src="${imgVehiculo(v.id)}" alt="" loading="lazy">` : `<span class="prev-sin"></span>`}
        <span class="prev-n">${v ? bandera(v.p) : ""}<b>${esc(v ? v.n : f.n)}</b>${f.nota ? `<small>${esc(f.nota)}</small>` : ""}</span>
        <span class="prev-brs">${celda(f.ab, "AB")}${celda(f.rb, f.c === "aviones" ? "RB" : f.c === "tierra" ? "RB/SB" : "RB")}${celda(f.rbt, t("prev.rbt"))}${celda(f.sb, "SB")}</span>
        <span class="estado ${est === "aplicado" ? "en_juego" : est === "pendiente" ? "anunciado" : "wip"}">${t(`prev.est.${est}`)}</span>
      </${v ? "button" : "div"}>`;
    }).join("")}</div>
    ${P.notas?.length ? `<h3 class="seccion-titulo">${t("prev.notas")}</h3><ul class="prev-notas">${P.notas.map((n) => `<li>${n.id ? `<button class="enlace" data-veh="${esc(n.id)}">${esc(n.n)}</button>` : `<b>${esc(n.n)}</b>`}: ${esc(n.t)}</li>`).join("")}</ul>` : ""}`;
  revelar(cont);
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-parcat]"); if (a) { Nov.parchesCat = a.dataset.parcat; Nov.pintarParches(); return; }
  const b = e.target.closest("[data-prevcat]"); if (b) { Nov.cat = b.dataset.prevcat; Nov.pintarPrevistos(); return; }
  const c = e.target.closest("[data-prevest]"); if (c) { Nov.prevEstado = c.dataset.prevest; Nov.pintarPrevistos(); }
});

/* ====================================================================== */
/* COMPARTIR: enlaces a una ficha, una comparación, una lineup o búsqueda */
/* ====================================================================== */
const urlBase = () => location.origin + location.pathname;
/* Enlace con vista previa (página estática de docs/v o docs/n) o con # */
const compartirUrl = (ruta, titulo) => compartir(ruta, titulo, urlBase().replace(/index\.html$/, "") + ruta);
async function compartir(hash, titulo, urlFija) {
  const url = urlFija || urlBase() + hash;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ title: titulo, url }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); aviso(t("comp.copiado"), { icono: "i-copiar", ms: 2500 }); }
  catch (e) { prompt(t("comp.copia"), url); }
}
/* Filtros de vehículos <-> texto del enlace (solo lo que no es por defecto) */
const CLAVES_F = { q: "q", cat: "c", naciones: "n", modo: "m", brMin: "b0", brMax: "b1", rangos: "r", tipos: "t", obt: "o", car: "k", cambiados: "cb", armamento: "ar", arma: "a", nuevos: "nv", favs: "fv", ocultos: "oc", extranjeros: "ex", orden: "s", vista: "v" };
function filtrosAEnlace(f) {
  const p = new URLSearchParams();
  for (const [k, c] of Object.entries(CLAVES_F)) {
    const x = f[k], d = FILTROS_DEF[k];
    if (k === "brMax" && x >= Veh.maxEr) continue;
    if (Array.isArray(x)) { if (x.length) p.set(c, x.join(",")); }
    else if (typeof x === "boolean") { if (x) p.set(c, "1"); }
    else if (x !== d && x !== "" && x != null) p.set(c, x);
  }
  return p.toString();
}
function enlaceAFiltros(txt) {
  const p = new URLSearchParams(txt);
  const f = { ...FILTROS_DEF, brMax: Veh.maxEr, vista: Veh.f.vista };
  for (const [k, c] of Object.entries(CLAVES_F)) {
    if (!p.has(c)) continue;
    const x = p.get(c), d = FILTROS_DEF[k];
    if (Array.isArray(d)) f[k] = x.split(",").filter(Boolean).map((y) => (k === "rangos" ? Number(y) : y));
    else if (typeof d === "boolean") f[k] = x === "1";
    else if (typeof d === "number") f[k] = Number(x);
    else f[k] = x;
  }
  return f;
}
Veh.sincronizar = function () { // vuelve a pintar los controles con los filtros actuales
  if (!this.montado) return;
  const f = this.f;
  $("#veh-buscar").value = f.q; $("#veh-orden").value = f.orden; $("#f-arma").value = f.arma || "";
  Object.entries(CHECKS).forEach(([k, id]) => ($(`#${id}`).checked = f[k]));
  const [rMin, rMax] = $$("#f-br input");
  rMin.value = f.brMin; rMax.value = f.brMax; rMin.dispatchEvent(new Event("input"));
  this.pintarSegmentos(); this.pintarFiltros();
  if (f.arma) cargarIndiceArmas().then(() => this.aplicar()); else this.aplicar();
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-compartir]");
  if (!b) return;
  const [tipoC, x] = [b.dataset.compartir, b.dataset.valor];
  if (tipoC === "vehiculo") { const v = D.porId.get(x); compartirUrl(v && !v.oc && /^[\w.-]+$/.test(x) ? `v/${x}.html` : `#vehiculo/${x}`, v ? `${v.n} · SpapeWT` : "SpapeWT"); }
  if (tipoC === "comparar") compartir(`#comparar/${Cmp.ids.join(",")}`, `${t("cmp.titulo")} · SpapeWT`);
  if (tipoC === "busqueda") compartir(`#vehiculos/${filtrosAEnlace(Veh.f)}`, `${t("nav.vehiculos")} · SpapeWT`);
  if (tipoC === "lineup") compartir(`#lineup/${x}`, `Lineup · SpapeWT`);
  if (tipoC === "mapa") compartir(`#mapa/${x}`, `${VMapa.m ? (L === "es" ? VMapa.m.es : VMapa.m.en) : t("her.mapas")} · SpapeWT`);
});
/* Lineup compartida: modo/ids separados por comas */
function abrirLineupCompartida(param) {
  const [modo, lista] = param.split("/");
  const ids = (lista || "").split(",").filter((id) => D.porId.has(id));
  if (!ids.length || !D.lineups?.modos?.[modo]) return;
  const items = ids.map((id) => ({ id, rol: "" }));
  abrirModal(`<div class="lu-compartida"><h2>${t("comp.lineup")}</h2><p class="meta">${esc(modoNombre(modo))} · ${t("lu.vehiculos", { n: ids.length })}</p>
    ${Lu.cabeceraTres(items, modo)}
    <div class="lineup-vehiculos">${items.map((x, j) => Lu.tarjetaVeh(x, modo, null, j)).join("")}</div>
    <div class="lector-acciones"><button class="boton" data-compartir="lineup" data-valor="${esc(param)}"><svg><use href="#i-compartir"/></svg>${t("comp.boton")}</button></div></div>`, { hash: `#lineup/${param}` });
}

/* ====================================================================== */
/* IMAGEN PARA REDES (canvas)                                             */
/* ====================================================================== */
const imgDatamine = (id) => `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/atlases.vromfs.bin_u/units/${encodeURIComponent(id.toLowerCase())}.png`;
const cargarImagen = (src) => new Promise((res) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const COLORES_IMG = { fondo1: "#0b0f14", fondo2: "#16202b", texto: "#e9eef4", suave: "#8b98a8", acento: "#f5a524", linea: "rgba(255,255,255,.08)" };
function fondoImagen(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, COLORES_IMG.fondo1); g.addColorStop(1, COLORES_IMG.fondo2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = ctx.createRadialGradient(W * 0.8, H * 0.2, 10, W * 0.8, H * 0.2, W * 0.6);
  r.addColorStop(0, "rgba(245,165,36,.18)"); r.addColorStop(1, "rgba(245,165,36,0)");
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = COLORES_IMG.acento; ctx.fillRect(0, 0, W, 8);
  ctx.font = "800 30px system-ui, sans-serif"; ctx.fillStyle = COLORES_IMG.texto; ctx.textBaseline = "alphabetic";
  ctx.fillText("Spape", 48, H - 40); const w = ctx.measureText("Spape").width;
  ctx.fillStyle = COLORES_IMG.acento; ctx.fillText("WT", 48 + w, H - 40);
  ctx.font = "500 20px system-ui, sans-serif"; ctx.fillStyle = COLORES_IMG.suave; ctx.textAlign = "right";
  ctx.fillText(location.host + location.pathname.replace(/index\.html$/, ""), W - 48, H - 42); ctx.textAlign = "left";
}
function textoAjustado(ctx, txt, x, y, maxW, tam, peso = 800, min = 18) {
  let s = tam;
  do { ctx.font = `${peso} ${s}px system-ui, sans-serif`; s -= 2; } while (ctx.measureText(txt).width > maxW && s > min);
  ctx.fillText(txt, x, y);
}
function dibujarImagen(ctx, img, x, y, w, h) {
  if (!img) return;
  const k = Math.min(w / img.width, h / img.height);
  ctx.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k);
}
async function datosImagen(v) {
  const A = await cargarArmamentoDe([v.id]);
  const ps = proyectilesDe(A, v.id);
  const filas = [[t("d.rango"), ROMANOS[v.r] || "?"], [t("d.tipo"), v.st.map(tipo).slice(0, 2).join(" · ")]];
  if (ps.length) filas.push([t("armc.penmax"), `${num(ps[0].pens[0])} mm`]);
  if (v.bl) filas.push([t("d.casco"), v.bl.join(" / ") + " mm"]);
  filas.push([t("cmp.reprb"), `${num(v.rep[1])} SL`]);
  if (v.oro) filas.push([t("d.precio"), `${num(v.oro)} GE`]);
  return filas;
}
async function imagenVehiculo(v) {
  const W = 1200, H = 630, c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  fondoImagen(ctx, W, H);
  const [img, filas] = await Promise.all([cargarImagen(imgDatamine(v.id)), datosImagen(v)]);
  dibujarImagen(ctx, img, 600, 70, 560, 330);
  ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 24px system-ui, sans-serif";
  ctx.fillText(`${nacion(v.p)} · ${t(`obt.${v.o}`)}`, 48, 92);
  ctx.fillStyle = COLORES_IMG.texto; textoAjustado(ctx, v.n, 48, 160, 540, 64);
  MODOS_BR.forEach((m, i) => {
    const x = 48 + i * 170, y = 200;
    ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.roundRect(x, y, 150, 104, 18); ctx.fill();
    ctx.fillStyle = COLORES_IMG.suave; ctx.font = "700 20px system-ui, sans-serif"; ctx.fillText(m, x + 20, y + 34);
    ctx.fillStyle = i === 1 ? COLORES_IMG.acento : COLORES_IMG.texto; ctx.font = "800 46px system-ui, sans-serif"; ctx.fillText(brTxt(v.br[i]), x + 20, y + 86);
  });
  filas.slice(0, 6).forEach(([a, b], i) => {
    const x = 48 + (i % 2) * 280, y = 360 + Math.floor(i / 2) * 64;
    ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 18px system-ui, sans-serif"; ctx.fillText(a, x, y);
    ctx.fillStyle = COLORES_IMG.texto; textoAjustado(ctx, String(b), x, y + 30, 260, 26, 700);
  });
  return c;
}
async function imagenComparacion(vs) {
  const W = 1200, H = 630, c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  fondoImagen(ctx, W, H);
  const A = await cargarArmamentoDe(vs.map((v) => v.id));
  const imgs = await Promise.all(vs.map((v) => cargarImagen(imgDatamine(v.id))));
  const col = (W - 96) / vs.length;
  ctx.fillStyle = COLORES_IMG.texto; ctx.font = "800 34px system-ui, sans-serif"; ctx.fillText(t("cmp.titulo"), 48, 70);
  const filas = [["BR AB", (v) => brTxt(v.br[0])], ["BR RB", (v) => brTxt(v.br[1])], ["BR SB", (v) => brTxt(v.br[2])],
    [t("armc.penmax"), (v) => { const p = proyectilesDe(A, v.id); return p.length ? `${num(p[0].pens[0])} mm` : "—"; }],
    [t("d.casco"), (v) => (v.bl ? `${v.bl[0]} mm` : "—")], [t("cmp.reprb"), (v) => `${num(v.rep[1])} SL`]];
  vs.forEach((v, i) => {
    const x = 48 + i * col;
    if (i) { ctx.fillStyle = COLORES_IMG.linea; ctx.fillRect(x - 10, 100, 2, 440); }
    dibujarImagen(ctx, imgs[i], x, 96, col - 30, 150);
    ctx.fillStyle = COLORES_IMG.texto; textoAjustado(ctx, v.n, x, 284, col - 30, 32);
    ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 18px system-ui, sans-serif"; ctx.fillText(nacion(v.p), x, 310);
    filas.forEach(([et, fn], k) => {
      const y = 350 + k * 32;
      ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 17px system-ui, sans-serif"; ctx.fillText(et, x, y);
      ctx.fillStyle = k === 1 ? COLORES_IMG.acento : COLORES_IMG.texto; ctx.font = "700 19px system-ui, sans-serif";
      ctx.textAlign = "right"; ctx.fillText(fn(v), x + col - 40, y); ctx.textAlign = "left";
    });
  });
  return c;
}
/* Tarjeta de tu garaje: vehículos por nación, tu nación más fuerte y tus 3 mejores (puntuación de la web) */
const imgBandera = (p) => cargarImagen("data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20" width="60" height="40" preserveAspectRatio="none">${BANDERAS[p] || '<rect width="30" height="20" fill="#666"/>'}</svg>`));
async function imagenGaraje() {
  await Rank.calcularTodos();
  const mios = [...Garaje.ids].map((id) => D.porId.get(id)).filter(Boolean);
  const nac = {};
  for (const v of mios) (nac[v.p] ||= []).push(v);
  const filas = Object.entries(nac).sort((a, b) => b[1].length - a[1].length);
  const fuerza = (l) => l.map((v) => v._pt ?? 0).sort((a, b) => b - a).slice(0, 5).reduce((s, x) => s + x, 0);
  const fuerte = filas.slice().sort((a, b) => fuerza(b[1]) - fuerza(a[1]))[0];
  const top = mios.filter((v) => v._pt != null).sort((a, b) => b._pt - a._pt || b.br[1] - a.br[1]).slice(0, 3);
  const yo = Garaje.imp?.jug.find((j) => Garaje.imp.mias.includes(j.uid));
  const W = 1200, H = 630, c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  fondoImagen(ctx, W, H);
  const [banderas, imgs] = await Promise.all([Promise.all(filas.slice(0, 7).map(([p]) => imgBandera(p))), Promise.all(top.map((v) => cargarImagen(imgDatamine(v.id))))]);
  ctx.fillStyle = COLORES_IMG.suave; ctx.font = "700 22px system-ui, sans-serif"; ctx.fillText((yo ? t("gimg.titulo") : "War Thunder").toLocaleUpperCase(), 48, 70);
  ctx.fillStyle = COLORES_IMG.texto; textoAjustado(ctx, yo ? `${yo.clan ? `${yo.clan} ` : ""}${yo.nombre}` : t("gimg.mio"), 48, 126, 540, 48);
  ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 22px system-ui, sans-serif";
  ctx.fillText(t("gimg.resumen", { n: num(mios.length), p: filas.length }), 48, 162);
  // Barras por nación
  const maxN = Math.max(1, ...filas.map(([, l]) => l.length));
  filas.slice(0, 7).forEach(([p, l], i) => {
    const y = 200 + i * 46;
    if (banderas[i]) ctx.drawImage(banderas[i], 48, y, 36, 24);
    ctx.fillStyle = COLORES_IMG.texto; ctx.font = "600 19px system-ui, sans-serif"; textoAjustado(ctx, nacion(p), 96, y + 19, 150, 19, 600, 13);
    ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.beginPath(); ctx.roundRect(256, y + 4, 270, 16, 8); ctx.fill();
    ctx.fillStyle = COLORES_IMG.acento; ctx.beginPath(); ctx.roundRect(256, y + 4, Math.max(16, 270 * (l.length / maxN)), 16, 8); ctx.fill();
    ctx.fillStyle = COLORES_IMG.texto; ctx.font = "700 19px system-ui, sans-serif"; ctx.textAlign = "right"; ctx.fillText(num(l.length), 576, y + 19); ctx.textAlign = "left";
  });
  // Nación más fuerte y mejores vehículos
  const X = 640;
  ctx.fillStyle = "rgba(255,255,255,.05)"; ctx.beginPath(); ctx.roundRect(X - 20, 44, W - X - 28, 500, 22); ctx.fill();
  if (fuerte) {
    ctx.fillStyle = COLORES_IMG.suave; ctx.font = "700 18px system-ui, sans-serif"; ctx.fillText(t("gimg.fuerte").toLocaleUpperCase(), X, 82);
    const bf = await imgBandera(fuerte[0]);
    if (bf) ctx.drawImage(bf, X, 98, 48, 32);
    ctx.fillStyle = COLORES_IMG.acento; textoAjustado(ctx, nacion(fuerte[0]), X + 62, 126, W - X - 130, 36);
  }
  ctx.fillStyle = COLORES_IMG.suave; ctx.font = "700 18px system-ui, sans-serif"; ctx.fillText(t("gimg.mejores").toLocaleUpperCase(), X, 178);
  top.forEach((v, i) => {
    const y = 196 + i * 112;
    ctx.fillStyle = "rgba(255,255,255,.05)"; ctx.beginPath(); ctx.roundRect(X, y, W - X - 68, 98, 16); ctx.fill();
    dibujarImagen(ctx, imgs[i], X + 10, y + 8, 150, 82);
    ctx.fillStyle = COLORES_IMG.texto; textoAjustado(ctx, v.n, X + 176, y + 42, W - X - 340, 26, 800, 15);
    ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 17px system-ui, sans-serif"; ctx.fillText(`${nacion(v.p)} · BR ${brTxt(v.br[1])}`, X + 176, y + 72);
    ctx.fillStyle = COLORES_IMG.acento; ctx.font = "800 34px system-ui, sans-serif"; ctx.textAlign = "right"; ctx.fillText(String(v._pt), W - 88, y + 50);
    ctx.fillStyle = COLORES_IMG.suave; ctx.font = "600 15px system-ui, sans-serif"; ctx.fillText(t("rank.pts"), W - 88, y + 74); ctx.textAlign = "left";
  });
  return c;
}
async function descargarCanvas(c, nombre) {
  const blob = await new Promise((r) => c.toBlob(r, "image/png"));
  if (!blob) { aviso(t("img.error"), { icono: "i-x", ms: 3000 }); return; }
  const archivo = new File([blob], nombre, { type: "image/png" });
  if (navigator.canShare?.({ files: [archivo] }) && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ files: [archivo], title: "SpapeWT" }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  aviso(t("img.lista"), { icono: "i-descargar", ms: 2500 });
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-imagen]");
  if (!b || b.disabled) return;
  b.disabled = true; b.classList.add("cargando");
  try {
    if (b.dataset.imagen === "stats") { const M = await cargarMio(); if (M.Est.img) await descargarCanvas(await M.imagenStats(M.Est.img), "spapewt-estadisticas.png"); }
    else if (b.dataset.imagen === "garaje") { if (Garaje.ids.size) await descargarCanvas(await imagenGaraje(), "spapewt-garaje.png"); }
    else if (b.dataset.imagen === "vehiculo") { const v = D.porId.get(b.dataset.valor); if (v) await descargarCanvas(await imagenVehiculo(v), `spapewt-${v.id}.png`); }
    else { const vs = Cmp.ids.map((id) => D.porId.get(id)).filter(Boolean); if (vs.length > 1) await descargarCanvas(await imagenComparacion(vs), `spapewt-comparacion.png`); }
  } catch (err) { aviso(t("img.error"), { icono: "i-x", ms: 3000 }); }
  b.disabled = false; b.classList.remove("cargando");
});

/* ====================================================================== */
/* ESTADO DE LOS DATOS                                                    */
/* ====================================================================== */
const FUENTES = ["noticias", "vehiculos", "proximos", "eventos", "previstos", "validacion"];
async function abrirEstado() {
  abrirModal(`<div class="estado-pag"><h2>${t("est.titulo")}</h2><p class="meta">${t("est.sub")}</p><div class="esqueleto" style="height:260px;border-radius:14px"></div></div>`, { estrecha: true, hash: "#estado" });
  const [E, runs] = await Promise.all([
    cargarJSON("datos/estado.json").catch(() => null),
    fetch("https://api.github.com/repos/DavidGoRi/SpapeWT/actions/runs?per_page=6").then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  if (location.hash !== "#estado") return;
  const F = E?.fuentes || {};
  const fila = (k, i) => {
    const f = F[k] || {};
    const ok = !f.error;
    return `<li class="est-fila ${ok ? "ok" : "mal"}" style="--i:${i}"><span class="est-punto"></span><span class="est-n"><b>${t(`est.f.${k}`)}</b><small>${f.datos ? t("est.datos", { t: haceCuanto(f.datos) }) : "—"}</small></span>
      <span class="est-t">${ok ? (f.ok ? t("est.ok", { t: haceCuanto(f.ok) }) : "—") : `${t("est.fallo", { t: haceCuanto(f.fallo) })}<small>${esc(f.error)}</small>`}</span></li>`;
  };
  const ejec = (runs?.workflow_runs || []).map((r, i) => {
    const est = r.status !== "completed" ? "curso" : r.conclusion === "success" ? "ok" : "mal";
    return `<li class="est-fila ${est}" style="--i:${i}"><span class="est-punto"></span><span class="est-n"><b>${esc(r.event === "schedule" ? t("est.auto") : r.event === "push" ? t("est.push") : t("est.manual"))}</b><small>${esc(haceCuanto(r.run_started_at || r.created_at))}</small></span>
      <span class="est-t"><a href="${esc(r.html_url)}" target="_blank" rel="noopener">${t(`est.run.${est}`)}</a></span></li>`;
  }).join("");
  const errores = FUENTES.filter((k) => F[k]?.error).length;
  $("#modal-contenido").innerHTML = `<div class="estado-pag"><h2>${t("est.titulo")}</h2><p class="meta">${t("est.sub")}</p>
    <div class="est-resumen ${errores ? "mal" : "ok"}"><svg><use href="#${errores ? "i-x" : "i-check"}"/></svg><span>${errores ? t("est.errores", { n: errores }) : t("est.todo")}</span><small>${E?.ultima_ejecucion ? t("est.ultima", { t: haceCuanto(E.ultima_ejecucion) }) : ""}</small></div>
    <h3 class="seccion-titulo">${t("est.fuentes")}</h3><ul class="est-lista">${FUENTES.map(fila).join("")}</ul>
    <h3 class="seccion-titulo">${t("est.ejecuciones")}</h3>${ejec ? `<ul class="est-lista">${ejec}</ul>` : `<p class="nov-nota">${t("est.singh")}</p>`}
    <p class="nov-nota">${t("est.nota")}</p></div>`;
  revelar(modal);
}

/* ====================================================================== */
/* GUÍA RÁPIDA: puntos fuertes y débiles a partir de los datos            */
/* ====================================================================== */
const Her = { seg: "plan", montado: false, plan: leer("plan", []), farm: { cat: "tierra", nacion: "todas", modo: 1 }, esc: { cat: "todas" }, ge: { eur: leer("ge-eur", 6.6), cat: "todas", q: "" }, pr: { modo: "tierra_rb", nacion: "germany", br: 6.7 }, tienda: { cat: "todas" }, mapas: { cat: "tierra", q: "" }, datosMapas: null };
const SEG_HER = ["plan", "evento", "nac", "avi", "farm", "esc", "pr", "datos"];
const SEG_TIENDA = ["ofertas", "baratos", "esperar", "mercado", "ge", "camos"];
Her.segTienda = "ofertas";
const SEG_MIO = ["garaje", "stats", "repe", "directo", "med", "quiz", "cartas", "mayor"];
Her.segMio = "garaje";
const enMio = (seg) => vistaActual === "mio" && Her.segMio === seg;
Her.iniciar = function () {
  if (!D.vehiculos.length) return;
  if (!Veh.det) { if (!this._esperaDet) { this._esperaDet = true; Veh.esperarDet().then(() => { this._esperaDet = false; if (["herramientas", "mio", "tienda"].includes(vistaActual)) this.iniciar(); }); } return; }
  if (!this.montado) {
    this.montado = true;
    for (const id of ["#vista-herramientas", "#vista-mio", "#vista-tienda"]) {
      $(id).addEventListener("click", (e) => this.clic(e));
      $(id).addEventListener("change", (e) => this.cambio(e));
      $(id).addEventListener("input", (e) => { if (e.target.matches("[data-her-q]")) { clearTimeout(this._tq); this._tq = setTimeout(() => this.cambio(e), 150); } });
    }
  }
  this.mostrar();
};
/* Herramientas, «Lo mío» y la Tienda comparten este sistema de pestañas */
const PESTANAS_VISTA = { herramientas: [SEG_HER, "seg", "her"], mio: [SEG_MIO, "segMio", "mio"], tienda: [SEG_TIENDA, "segTienda", "tienda"] };
Her.mostrar = async function () {
  const vista = PESTANAS_VISTA[vistaActual] ? vistaActual : "herramientas";
  const [segs, campo, pre] = PESTANAS_VISTA[vista], sel = this[campo], mio = vista === "mio";
  segmentos($(`#${pre}-seg`), segs.map((k) => [k, t(`her.${k}`)]), sel, (s) => { this[campo] = s; history.replaceState(null, "", `#${vista}/${s}`); this.mostrar(); });
  const cont = $(`#${pre}-cont`);
  if (mio) await cargarMio();
  if (vista === "tienda" && sel !== "ge" && sel !== "camos") {
    cont.innerHTML = `<div class="esqueleto" style="height:260px;border-radius:16px"></div>`;
    const T = await cargarTienda();
    if (vistaActual !== "tienda" || this.segTienda !== sel) return;
    await T[sel](cont);
    revelar(cont);
    return;
  }
  const f = { plan: this.pintarPlan, evento: this.pintarEvento, avi: this.pintarAvi, camos: this.pintarCamos, nac: this.pintarNaciones, farm: this.pintarFarm, esc: this.pintarEsc, ge: this.pintarGe, pr: this.pintarPr, datos: this.pintarDatos, mapas: this.pintarMapas, garaje: this.pintarGaraje, stats: this.pintarStats, repe: this.pintarRepe, directo: this.pintarDirecto, med: this.pintarMedallas, quiz: this.pintarQuiz, cartas: this.pintarCartas, mayor: this.pintarMayor }[sel];
  await f.call(this, cont);
  if (mio) plegarSecciones(cont, sel, { garaje: [t("ag.titulo"), t("gar.importar"), t("gar.tus")], stats: [t("mst.anadir")] }[sel]);
  revelar(cont);
};
const chipsSel = (ops, sel, attr) => ops.map(([k, x], i) => `<button class="chip ${String(sel) === String(k) ? "activo" : ""}" style="--i:${i}" ${attr}="${esc(k)}">${x}</button>`).join("");
const chipsNac = (sel, attr) => chipsSel([["todas", t("lu.todas")], ...PAISES.map((p) => [p, `${bandera(p)}${esc(nacion(p))}`])], sel, attr);
const CATS_HER = [["tierra", "cat.tierra"], ["aviacion", "cat.aviacion"], ["helicopteros", "cat.helicopteros"], ["costera", "cat.costera"], ["flota", "cat.flota"]];
Her.clic = function (e) {
  const b = e.target.closest("[data-hk]");
  if (!b) return;
  const [grupo, clave] = b.dataset.hk.split(".");
  if (grupo === "plan" && clave === "quitar") { this.plan = this.plan.filter((x) => x !== b.dataset.hv); guardar("plan", this.plan); }
  else if (grupo === "plan" && clave === "limpiar") { this.plan = []; guardar("plan", this.plan); }
  else if (grupo === "pr" && clave === "otra") { this.pr.semilla = (this.pr.semilla || 0) + 1; }
  else this[grupo][clave] = isNaN(Number(b.dataset.hv)) || clave !== "modo" ? b.dataset.hv : Number(b.dataset.hv);
  this.repintar(grupo);
};
Her.repintar = function (grupo) {
  if (grupo === "mapas") { const c = $("#mapas-cont"); Promise.resolve(this.pintarMapas(c)).then(() => revelar(c)); }
  else this.mostrar();
};
/* Apartado Mapas (menú principal) */
const Mapas = { montado: false };
Mapas.iniciar = function () {
  if (!this.montado) {
    this.montado = true;
    $("#vista-mapas").addEventListener("click", (e) => Her.clic(e));
    $("#vista-mapas").addEventListener("input", (e) => { if (e.target.matches("[data-her-q]")) { clearTimeout(Her._tq); Her._tq = setTimeout(() => Her.cambio(e), 150); } });
  }
  Her.repintar("mapas");
};
Her.cambio = function (e) {
  const el = e.target.closest("[data-hc]");
  const q = e.target.closest("[data-her-q]");
  if (q) {
    const k = q.dataset.herQ, raw = q.value;
    this[k].q = norm(raw); this[k].raw = raw; this.repintar(k);
    setTimeout(() => { const i = $(`[data-her-q="${k}"]`); if (i) { i.value = raw; i.focus(); i.setSelectionRange(raw.length, raw.length); } }, 40);
    return;
  }
  if (!el) return;
  const [grupo, clave] = el.dataset.hc.split(".");
  if (grupo === "plan" && clave === "anadir") {
    const v = D.vehiculos.find((x) => x.o === "arbol" && `${x.n} · ${nacion(x.p)}` === el.value);
    if (v && !this.plan.includes(v.id)) { this.plan.push(v.id); guardar("plan", this.plan); }
    el.value = "";
  } else if (grupo === "ge" && clave === "eur") { this.ge.eur = Math.max(0.1, Number(el.value) || 6.6); guardar("ge-eur", this.ge.eur); }
  else if (grupo === "pr") this.pr[clave] = clave === "br" ? Number(el.value) : el.value;
  else if (grupo === "inv" && clave === "rp") { Inv.rpBatalla = Math.max(100, Number(el.value) || 1500); guardar("rp-batalla", Inv.rpBatalla); }
  this.mostrar();
};
/* Planificador: varios objetivos, une sus caminos por el árbol y suma RP, SL y batallas */
Her.pintarPlan = function (cont) {
  const objetivos = this.plan.map((id) => D.porId.get(id)).filter(Boolean);
  const pasos = new Map();
  for (const o of objetivos) for (const x of cadenaInvestigacion(o)) if (!investigado(x.id)) pasos.set(x.id, x);
  const lista = [...pasos.values()].sort((a, b) => a.r - b.r || (a.br[1] ?? 0) - (b.br[1] ?? 0));
  const rp = lista.reduce((s, x) => s + (x.rp || 0), 0), sl = lista.reduce((s, x) => s + (x.pl || 0), 0);
  cont.innerHTML = `<p class="nov-nota">${t("plan.sub")}</p>
    <div class="her-fila"><label class="her-campo ancho"><span>${t("plan.anadir")}</span><input type="search" list="plan-lista" placeholder="${esc(t("duelo.buscar").replace("tanque", "vehículo"))}" data-hc="plan.anadir"></label>
      <datalist id="plan-lista">${(window.__dlGen.set("plan-lista", () => D.vehiculos.filter((x) => x.o === "arbol" && !x.oc).map((x) => `<option value="${esc(`${x.n} · ${nacion(x.p)}`)}">${ROMANOS[x.r]} · BR ${brTxt(x.br[1])}</option>`).join("")), "")}</datalist>
      <label class="her-campo"><span>${t("inv.rpbat")}</span><input type="number" min="100" step="100" value="${Inv.rpBatalla}" data-hc="inv.rp"></label></div>
    ${objetivos.length ? `<div class="chips plan-obj">${objetivos.map((v, i) => `<span class="chip activo" style="--i:${i}">${bandera(v.p)}${esc(v.n)}<button data-hk="plan.quitar" data-hv="${esc(v.id)}" aria-label="×">×</button></span>`).join("")}<button class="enlace" data-hk="plan.limpiar">${t("f.limpiar")}</button></div>
    <div class="inv-totales plan-tot"><div><small>${t("inv.rp")}</small><b>${num(rp)}</b><span>RP</span></div><div><small>${t("inv.sl")}</small><b>${num(sl)}</b><span>SL</span></div><div><small>${t("inv.batallas")}</small><b>${num(Math.ceil(rp / Inv.rpBatalla))}</b><span>${t("plan.vehs", { n: lista.length })}</span></div></div>
    <h3 class="seccion-titulo">${t("plan.orden")}</h3>
    <ol class="inv-cadena plan-pasos">${lista.map((x, i) => `<li style="--i:${i % 20}" class="${this.plan.includes(x.id) ? "objetivo" : ""}"><span class="plan-n">${i + 1}</span><img src="${imgVehiculo(x.id)}" alt="" loading="lazy"><span class="inv-n"><button class="enlace" data-veh="${esc(x.id)}">${esc(x.n)}</button> <small>${bandera(x.p)} ${ROMANOS[x.r]} · BR ${brTxt(x.br[1])}</small></span><span class="inv-c">${num(x.rp || 0)} RP<small>${x.pl ? `${num(x.pl)} SL` : ""}</small></span></li>`).join("") || `<li>${t("plan.hecho")}</li>`}</ol>
    <p class="pen-nota">${t("plan.nota")}</p>` : `<div class="vacio"><svg><use href="#i-arbol"/></svg><p>${t("plan.vacio")}</p></div>`}`;
  if (lista.length) htmlRangosPlan([...lista, ...objetivos]).then((h) => { const ol = $(".plan-pasos", cont); if (h && ol) ol.insertAdjacentHTML("beforebegin", h); });
};
/* Farmear RP: multiplicador de RP del vehículo */
Her.pintarFarm = function (cont) {
  const f = this.farm, m = f.modo;
  const vs = D.vehiculos.filter((v) => v.c === f.cat && !v.oc && v.xp && v.br[m] != null && (f.nacion === "todas" || v.p === f.nacion))
    .sort((a, b) => b.xp - a.xp || (b.mul[m] || 0) - (a.mul[m] || 0)).slice(0, 40);
  cont.innerHTML = `<p class="nov-nota">${t("farm.sub")}</p>
    <div class="chips">${chipsSel(CATS_HER.map(([k, x]) => [k, t(x)]), f.cat, 'data-hk="farm.cat" data-hv')}</div>
    <div class="chips">${chipsNac(f.nacion, 'data-hk="farm.nacion" data-hv')}</div>
    <div class="chips compactos">${chipsSel(MODOS_BR.map((x, i) => [i, x]), m, 'data-hk="farm.modo" data-hv')}</div>
    <div class="her-tabla">${vs.map((v, i) => `<button class="her-v" style="--i:${i % 20}" data-veh="${esc(v.id)}" data-o="${v.o}"><span class="her-pos">${i + 1}</span><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span class="her-n"><b>${esc(v.n)}</b><small>${bandera(v.p)}${t(`obt.${v.o}`)} · BR ${brTxt(v.br[m])}</small></span><span class="her-dato"><b>×${v.xp}</b><small>RP</small></span><span class="her-dato"><b>×${v.mul[m] ?? "—"}</b><small>SL</small></span></button>`).join("")}</div>
    <p class="pen-nota">${t("farm.nota")}</p>`;
};
/* Calculadora de eventos y galería de camuflajes (calc.js) */
Her.pintarEvento = async function (cont) { const C = await cargarCalc(); const p = this.evPedido; this.evPedido = null; await C.evento(cont, p); };
let promLab = null;
const cargarLab = () => (promLab ||= import("./lab.js?v=20261219a").then((m) => m.instalar({ D, t, esc, num, brTxt, bandera, nacion, leer, guardar, cargarJSON, cargarArmamentoDe, proyectilesDe, aviso, esperarDet: () => Veh.esperarDet(), get L() { return L; } })));
Her.pintarAvi = async function (cont) { await (await cargarLab()).aviones(cont); };
Her.pintarCamos = async function (cont) { await (await cargarCalc()).camos(cont); };
document.addEventListener("click", (e) => { const b = e.target.closest("[data-evcalc]"); if (b) Her.evPedido = b.dataset.evcalc; });
/* Escuadrón */
Her.pintarEsc = async function (cont) {
  await Rank.calcularTodos();
  const f = this.esc;
  const vs = D.vehiculos.filter((v) => v.o === "escuadron" && !v.oc && (f.cat === "todas" || v.c === f.cat)).sort((a, b) => (a.br[1] ?? 0) - (b.br[1] ?? 0));
  cont.innerHTML = `<p class="nov-nota">${t("esc.sub")}</p>
    <div class="chips">${chipsSel([["todas", t("lu.todas")], ...CATS_HER.map(([k, x]) => [k, t(x)])].filter(([k]) => k === "todas" || D.vehiculos.some((v) => v.o === "escuadron" && v.c === k)), f.cat, 'data-hk="esc.cat" data-hv')}</div>
    <div class="her-tabla">${vs.map((v, i) => `<button class="her-v" style="--i:${i % 20}" data-veh="${esc(v.id)}" data-o="escuadron"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span class="her-n"><b>${esc(v.n)}</b><small>${bandera(v.p)}${esc(tipo(v.st[0]))} · BR ${brTxt(v.br[1])}</small></span><span class="her-dato"><b>${num(v.rp || 0)}</b><small>SRP</small></span><span class="her-dato">${v._pt != null ? `<b class="${v._pt >= 60 ? "gana" : v._pt <= 30 ? "pierde" : ""}">${v._pt}</b><small>${t("rank.pts")}</small>` : "<b>—</b>"}</span>${v._pt >= 60 ? `<span class="pildora escuadron">${t("esc.merece")}</span>` : ""}</button>`).join("")}</div>
    <p class="pen-nota">${t("esc.nota")}</p>`;
};
/* Golden Eagles: precio de cada prémium en GE y en euros, con el descuento si está de oferta */
Her.pintarGe = async function (cont) {
  const O = await cargarOfertas();
  const hoy = new Date().toISOString().slice(0, 10);
  const desc = new Map();
  for (const o of Object.values(O.o || {})) if (o.d && o.f >= hoy && (!o.i || o.i <= hoy) && (!o.i || (new Date(o.f) - new Date(o.i)) / 864e5 <= 45)) for (const id of o.v) desc.set(id, Math.max(desc.get(id) || 0, o.d));
  const f = this.ge;
  const eur = (ge) => (ge * f.eur) / 1000;
  const vs = D.vehiculos.filter((v) => v.oro && !v.oc && (f.cat === "todas" || v.c === f.cat) && (!f.q || v._q.includes(f.q)))
    .sort((a, b) => (desc.has(b.id) - desc.has(a.id)) || b.oro - a.oro).slice(0, 120);
  cont.innerHTML = `<p class="nov-nota">${t("ge.sub")}</p>
    <div class="her-fila"><label class="her-campo"><span>${t("ge.eur")}</span><input type="number" min="0.1" step="0.1" value="${f.eur}" data-hc="ge.eur"></label>
      <label class="her-campo ancho"><span>${t("veh.buscar")}</span><input type="search" value="${esc(f.raw || "")}" data-her-q="ge" placeholder="${esc(t("veh.buscar"))}"></label></div>
    <div class="chips">${chipsSel([["todas", t("lu.todas")], ...CATS_HER.map(([k, x]) => [k, t(x)])], f.cat, 'data-hk="ge.cat" data-hv')}</div>
    <div class="her-tabla">${vs.map((v, i) => {
      const d = desc.get(v.id) || 0, ge = Math.round(v.oro * (1 - d / 100));
      return `<button class="her-v" style="--i:${i % 20}" data-veh="${esc(v.id)}" data-o="${v.o}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span class="her-n"><b>${esc(v.n)}</b><small>${bandera(v.p)}BR ${brTxt(v.br[1])}${v.o === "evento" ? ` · ${t("obt.evento")}` : ""}</small></span>
        <span class="her-dato"><b>${num(ge)}</b><small>GE${d ? ` <s>${num(v.oro)}</s>` : ""}</small></span><span class="her-dato"><b>${num(Math.round(eur(ge) * 100) / 100)} €</b><small>${d ? `−${d} %` : t("ge.aprox")}</small></span></button>`;
    }).join("")}</div>
    <p class="pen-nota">${t("ge.nota")}</p>`;
};
/* Partida rápida: lineup con los vehículos de mejor puntuación */
Her.pintarPr = async function (cont) {
  await Promise.all([Rank.calcularTodos(), cargarLineups()]);
  const f = this.pr;
  const modos = Object.keys(D.lineups?.modos || {});
  if (!modos.includes(f.modo)) f.modo = modos[0];
  const md = D.lineups.modos[f.modo];
  const mi = md.i ?? 1;
  const cats = md.c || ["tierra"];
  const brDe = (v) => Lu.brEn(v, f.modo, mi);
  // «Con mi garaje»: solo vehículos que tienes (los de tus repeticiones o los que has marcado en la ficha)
  const mio = f.mio === "1", tengo = (v) => !mio || Garaje.ids.has(v.id);
  const nMio = D.vehiculos.filter((v) => Garaje.ids.has(v.id) && cats.includes(v.c) && v.p === f.nacion).length;
  const brs = [...new Set(D.vehiculos.filter((v) => cats.includes(v.c) && v.p === f.nacion && brDe(v) != null && tengo(v)).map(brDe))].sort((a, b) => a - b);
  if (!brs.includes(f.br)) f.br = brs.reduce((a, b) => (Math.abs(b - f.br) < Math.abs(a - f.br) ? b : a), brs[0] ?? 1);
  const enRango = (v) => !v.oc && !v.id.endsWith("_sm") && v.p === f.nacion && tengo(v) && brDe(v) != null && brDe(v) <= f.br + 0.01 && brDe(v) >= f.br - 0.71;
  const pts = (v) => (v._pt ?? 40) + (brDe(v) - f.br) * 8 + (((f.semilla || 0) * 37 + v.id.length * 13) % 10) * (f.semilla ? 1 : 0);
  const principal = cats[0];
  const vistos = new Set();
  const uno = (v) => !vistos.has(v.n) && vistos.add(v.n);
  const base = D.vehiculos.filter((v) => v.c === principal && enRango(v)).sort((a, b) => pts(b) - pts(a)).filter(uno);
  const items = [];
  if (principal === "tierra") {
    const aa = (v) => v.st.some((x) => /antia|anti-air|spaa/i.test(x));
    base.filter((v) => !aa(v)).slice(0, 4).forEach((v) => items.push({ id: v.id, rol: "principal" }));
    const spaa = base.find(aa); if (spaa) items.push({ id: spaa.id, rol: "antiaereo" });
    if (cats.includes("aviacion")) { const av = D.vehiculos.filter((v) => v.c === "aviacion" && enRango(v)).sort((a, b) => pts(b) - pts(a))[0]; if (av) items.push({ id: av.id, rol: "aire" }); }
  } else base.slice(0, 5).forEach((v) => items.push({ id: v.id, rol: "principal" }));
  cont.innerHTML = `<p class="nov-nota">${t("pr.sub")}</p>
    <div class="her-fila">
      <label class="her-campo"><span>${t("pr.modo")}</span><select data-hc="pr.modo">${modos.map((k) => `<option value="${k}" ${k === f.modo ? "selected" : ""}>${esc(modoNombre(k))}</option>`).join("")}</select></label>
      <label class="her-campo"><span>${t("f.nacion")}</span><select data-hc="pr.nacion">${PAISES.map((p) => `<option value="${p}" ${p === f.nacion ? "selected" : ""}>${esc(nacion(p))}</option>`).join("")}</select></label>
      <label class="her-campo"><span>BR</span><select data-hc="pr.br">${brs.map((b) => `<option value="${b}" ${b === f.br ? "selected" : ""}>${brTxt(b)}</option>`).join("")}</select></label>
    </div>
    <div class="chips compactos">${chipsSel([["0", t("pr.todos")], ["1", t("pr.mio", { n: nMio })]], mio ? "1" : "0", 'data-hk="pr.mio" data-hv')}</div>
    ${mio && !Garaje.ids.size ? `<div class="tnd-aviso"><svg><use href="#i-chispa"/></svg><span>${t("pr.sinGaraje")} <a class="enlace" href="#mio/garaje">${t("pr.irGaraje")}</a></span></div>` : ""}
    ${items.length ? `<article class="lineup pr-lineup">${Lu.cabeceraTres(items, f.modo)}<div class="lineup-vehiculos">${items.map((x, j) => Lu.tarjetaVeh(x, f.modo, null, j)).join("")}</div>
      <div class="lineup-pie"><button class="boton" data-hk="pr.otra"><svg><use href="#i-dado"/></svg>${t("pr.otra")}</button><button class="boton" data-compartir="lineup" data-valor="${esc(f.modo)}/${esc(items.map((x) => x.id).join(","))}"><svg><use href="#i-compartir"/></svg>${t("comp.boton")}</button></div></article>` : `<div class="vacio"><p>${t("sim.vacio")}</p></div>`}
    <p class="pen-nota">${t(mio ? "pr.notaMio" : "pr.nota")}</p>`;
};
/* Mapas */
Her.pintarMapas = async function (cont) {
  if (!this.datosMapas) {
    cont.innerHTML = `<div class="esqueleto" style="height:260px;border-radius:16px"></div>`;
    await cargarMapas();
  }
  const f = this.mapas;
  const todos = this.datosMapas.mapas || [];
  const lista = todos.filter((m) => m.c === f.cat && (!f.q || norm(m.es + " " + m.en + " " + m.id).includes(f.q)));
  const nom = (x) => (L === "es" ? x.es : x.en);
  cont.innerHTML = `<div class="her-fila"><div class="chips">${chipsSel([["tierra", t("cat.tierra")], ["aire", t("sim.aire").split(" ")[0]], ["naval", t("nov.cat.naval")]].map(([k, x]) => [k, `${x} <span class="n">${todos.filter((m) => m.c === k).length}</span>`]), f.cat, 'data-hk="mapas.cat" data-hv')}</div>
      <label class="her-campo ancho"><span>${t("mapas.buscar")}</span><input type="search" value="${esc(f.raw || "")}" data-her-q="mapas" placeholder="${esc(t("mapas.buscar"))}"></label></div>
    <div class="mapas">${lista.map((m, i) => `<article class="mapa revela" style="--i:${i % 12}" data-mapa="${esc(m.c)}|${esc(m.id)}" role="button" tabindex="0">
      <div class="mapa-img ${m.tex || m.img ? "" : "sin"}">${m.tex ? `<img src="${imgMapa(m.tex, true)}" alt="" loading="lazy">` : m.img ? `<img src="${esc(m.img)}" alt="" loading="lazy">` : `<svg><use href="#${m.c === "aire" ? "i-misil" : m.c === "naval" ? "i-barco" : "i-tanque"}"/></svg>`}<b>${esc(nom(m))}</b>${m.va?.length ? `<span class="mapa-nvar">${t("mapa.nvar", { n: m.va.length })}</span>` : ""}</div>
      <ul class="mapa-modos">${m.modos.map((x) => `<li><span>${esc(nom(x))}${x.n > 1 ? ` <small>×${x.n}</small>` : ""}</span><span class="mapa-b">${x.b.map((b) => `<i>${b}</i>`).join("")}</span></li>`).join("")}</ul>
    </article>`).join("") || `<div class="vacio"><p>${t("sim.vacio")}</p></div>`}</div>
    <p class="pen-nota">${t("mapas.nota")}</p>`;
};

/* ====================================================================== */
/* RESUMEN DE LA SEMANA                                                   */
/* ====================================================================== */
async function abrirResumen() {
  await Veh.esperarDet();
  abrirModal(`<div class="resumen"><h2>${t("res.titulo")}</h2><div class="esqueleto" style="height:300px;border-radius:14px"></div></div>`, { hash: "#resumen" });
  const [H, O] = await Promise.all([cargarHistorial(), cargarOfertas(), cargarPrevistos()]);
  if (location.hash !== "#resumen") return;
  const hace = (d) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
  const desde = hace(7), hoy = hace(0), en7 = new Date(Date.now() + 7 * 86400000).toISOString();
  const noticias = D.noticias.filter((n) => n.fecha >= desde);
  const cambios = [], nuevos = [];
  for (const [id, pts] of Object.entries(H.v || {})) {
    const v = D.porId.get(id);
    if (!v || v.oc) continue;
    pts.forEach((p, i) => { if (p[0] >= desde && p[0] !== H.desde) (i ? cambios : nuevos).push({ v, p, ant: pts[i - 1] }); });
  }
  const ofertas = Object.entries(O.o || {}).filter(([, o]) => (o.i || o.f) >= desde && o.f >= hoy);
  const acaban = (Nov.eventos?.eventos || []).filter((e) => e.fin > new Date().toISOString() && e.fin <= en7);
  const pend = (Nov.previstos?.filas || []).filter((f) => f.id && Nov.estadoPrevisto(f) === "pendiente").length;
  const bloque = (tit, n, cuerpo, enlace) => `<section class="res-bloque"><div class="res-cab"><h3>${tit}</h3><b>${n}</b>${enlace ? `<a href="${enlace}" class="enlace">${t("res.ver")}</a>` : ""}</div>${cuerpo}</section>`;
  const veh = (v, extra) => `<button class="chip" data-veh="${esc(v.id)}">${bandera(v.p)}${esc(v.n)}${extra ? ` <span class="n">${extra}</span>` : ""}</button>`;
  $("#modal-contenido").innerHTML = `<div class="resumen"><h2>${t("res.titulo")}</h2><p class="meta">${t("res.sub", { a: fechaCorta(desde), b: fechaCorta(hoy) })}</p>
    <div class="res-rejilla">
      ${bloque(t("res.noticias"), noticias.length, `<ul class="res-lista">${noticias.slice(0, 6).map((n) => `<li><button class="enlace" data-noticia="${esc(n.id)}">${esc(tituloN(n))}</button></li>`).join("")}</ul>`, "#noticias")}
      ${bloque(t("res.acaban"), acaban.length, acaban.length ? `<ul class="res-lista">${acaban.map((e) => `<li><button class="enlace" data-noticia="${esc(e.id)}">${esc(titEvento(e))}</button> <small data-hasta="${new Date(e.fin).getTime()}">${cuentaAtras(new Date(e.fin).getTime())}</small></li>`).join("")}</ul>` : `<p class="nov-nota">${t("res.nada")}</p>`, "#proximos/eventos")}
      ${bloque(t("res.ofertas"), ofertas.length, ofertas.length ? `<div class="chips compactos">${ofertas.flatMap(([, o]) => o.v.map((id) => D.porId.get(id)).filter(Boolean).map((v) => veh(v, o.d ? `−${o.d} %` : ""))).slice(0, 14).join("")}</div>` : `<p class="nov-nota">${t("res.nada")}</p>`, "#proximos/eventos")}
      ${bloque(t("res.cambios"), cambios.length, cambios.length ? `<div class="chips compactos">${cambios.slice(0, 20).map(({ v, p, ant }) => veh(v, `${brTxt(ant[2])}→${brTxt(p[2])}`)).join("")}</div>` : `<p class="nov-nota">${t("res.nada")}</p>`, "#proximos/parches")}
      ${bloque(t("res.nuevos"), nuevos.length, nuevos.length ? `<div class="chips compactos">${nuevos.slice(0, 20).map(({ v }) => veh(v, brTxt(v.br[1]))).join("")}</div>` : `<p class="nov-nota">${t("res.nada")}</p>`, "#proximos/parches")}
      ${bloque(t("res.previstos"), pend, `<p class="nov-nota">${pend ? t("res.previstos.si", { n: pend }) : t("prev.todos_aplicados")}</p>`, "#proximos/previstos")}
    </div></div>`;
  revelar(modal);
}

/* ====================================================================== */
/* MAPA: imagen táctica real con las zonas, bases y límites de cada variante */
/* ====================================================================== */
const VMapa = { m: null, v: 0, bt: null, ver: "zona", dist: leer("mapa-dist", true), regla: [], calor: null };
// Partidas tuyas en este mapa (las guarda «Lo mío › Repeticiones»): dónde mueres, dónde destruyes, dónde cae todo el mundo y por dónde vas
const calorDeMapa = (m) => { const ks = new Set((m.va || []).map((v) => v.k)); return Object.values(leer("calor", {})).filter((c) => ks.has(c.m)); };
/* Tu estrategia en un mapa: con tus repeticiones de ese mapa, cómo te va según el bando desde el que sales,
   a qué distancia sueles destruir y con qué vehículo. No se sabe si ganaste (la repetición no lo dice siempre). */
function estrategiaMapa(m) {
  const cs = calorDeMapa(m).filter((c) => c.v >= 2 && c.sc != null);
  const viejas = calorDeMapa(m).length - cs.length;
  if (!cs.length) return viejas ? `<div class="mapa-estr"><h4>${t("estr.titulo")}</h4><p class="nov-nota">${t("estr.releer", { n: viejas })}</p></div>` : "";
  const media = (l, k) => l.reduce((s, c) => s + (c[k] || 0), 0) / Math.max(1, l.length);
  const fila = (l, nombre, cls) => `<tr class="${cls || ""}"><th scope="row">${nombre}</th><td>${l.length}</td><td>${num(Math.round(media(l, "ki") * 10) / 10)}</td><td>${num(Math.round(media(l, "de") * 10) / 10)}</td><td>${num(Math.round(media(l, "sc")))}</td></tr>`;
  // El número de bando de la repetición no es la salida 1/2 del mapa (cambia con la variante): las salidas se
  // separan en dos grupos (2-medias desde el par más alejado) y cada grupo se nombra por dónde queda respecto al otro
  // (norte arriba: z crece hacia el norte)
  const pts = cs.filter((c) => c.sp);
  let lado = () => "x";
  if (pts.length >= 2) {
    let A = pts[0].sp, B = pts[1].sp, dmax = -1;
    for (const p of pts) for (const q of pts) { const d = Math.hypot(p.sp[0] - q.sp[0], p.sp[1] - q.sp[1]); if (d > dmax) { dmax = d; A = p.sp; B = q.sp; } }
    let grA = [], grB = [];
    for (let it = 0; it < 8; it++) {
      grA = pts.filter((c) => Math.hypot(c.sp[0] - A[0], c.sp[1] - A[1]) <= Math.hypot(c.sp[0] - B[0], c.sp[1] - B[1]));
      grB = pts.filter((c) => !grA.includes(c));
      const cen = (l, d) => (l.length ? [l.reduce((s, c) => s + c.sp[0], 0) / l.length, l.reduce((s, c) => s + c.sp[1], 0) / l.length] : d);
      A = cen(grA, A); B = cen(grB, B);
    }
    const [x0, z0, x1, z1] = m.co;
    // Si todas salen en el mismo sitio (menos de un 15 % del mapa entre los dos grupos), es una sola salida
    if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 0.15 * Math.max(x1 - x0, z1 - z0)) lado = (c) => (c.sp ? "u" : "x");
    else {
      const dx = A[0] - B[0], dz = A[1] - B[1];
      const [nA, nB] = Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? ["e", "o"] : ["o", "e"]) : (dz >= 0 ? ["n", "s"] : ["s", "n"]);
      const setA = new Set(grA);
      lado = (c) => (!c.sp ? "x" : setA.has(c) ? nA : nB);
    }
  } else if (pts.length) lado = (c) => (c.sp ? "u" : "x");
  const grupos = ["n", "s", "e", "o", "u", "x"].map((k) => [k, cs.filter((c) => lado(c) === k)]).filter(([, l]) => l.length);
  const comparables = grupos.filter(([k, l]) => k !== "x" && l.length >= 2).map(([k, l]) => [k, media(l, "sc")]).sort((a, b) => b[1] - a[1]);
  let consejo;
  if (comparables.length >= 2) {
    const [mk, ms] = comparables[0], [pk, ps] = comparables[comparables.length - 1], dif = (ms - ps) / Math.max(1, ps);
    consejo = dif >= 0.15 ? t("estr.mejor", { a: t(`estr.dir.${mk}`).toLocaleLowerCase(), b: t(`estr.dir.${pk}`).toLocaleLowerCase(), p: Math.round(dif * 100) }) : t("estr.igual");
  } else consejo = t("estr.pocas");
  const dks = cs.flatMap((c) => c.dk || []).sort((a, b) => a - b);
  const dmed = dks.length ? dks[Math.floor(dks.length / 2)] : null;
  const vehs = {};
  for (const c of cs) if (c.vh) (vehs[c.vh] ||= []).push(c);
  const topV = Object.entries(vehs).filter(([, l]) => l.length >= 2).map(([k, l]) => [k, media(l, "sc"), l.length]).sort((a, b) => b[1] - a[1])[0];
  const nomV = (k) => D.porId.get(k)?.n || D.porId.get(k.toLowerCase())?.n || k;
  return `<div class="mapa-estr"><h4>${t("estr.titulo")}</h4>
    <div class="tabla-cont"><table class="estr-tabla"><thead><tr><th scope="col">${t("estr.bando")}</th><th scope="col">${t("estr.partidas")}</th><th scope="col">${t("estr.bajas")}</th><th scope="col">${t("estr.muertes")}</th><th scope="col">${t("estr.puntos")}</th></tr></thead>
      <tbody>${grupos.map(([k, l]) => fila(l, t(`estr.dir.${k}`))).join("")}${grupos.length > 1 ? fila(cs, t("estr.total"), "total") : ""}</tbody></table></div>
    <ul class="estr-lista"><li>${consejo}</li>
      ${dmed != null ? `<li>${t("estr.dist", { d: txtDist(dmed), n: dks.length })}</li>` : ""}
      ${topV ? `<li>${t("estr.veh", { v: esc(nomV(topV[0])), n: topV[2], p: num(Math.round(topV[1])) })}</li>` : ""}
      ${cs.some((c) => c.mu?.length) ? `<li>${t("estr.mueres")} <button class="enlace" data-mapa-calor="mu">${t("mapa.calor.mu")}</button> · <button class="enlace" data-mapa-calor="sp">${t("mapa.calor.sp")}</button></li>` : ""}</ul>
    <p class="pen-nota">${t("estr.nota")}${viejas ? " " + t("estr.releer", { n: viejas }) : ""}</p></div>`;
}
function capaCalor(m, cs, tipo, P, esc1) {
  const [x0, z0, x1, z1] = m.co, lado = Math.max(x1 - x0, z1 - z0) / 70, celdas = new Map();
  // Tus puntos de salida, del color de cada bando
  if (tipo === "sp") return `<g class="calor-sp">${cs.filter((c) => c.sp).map((c) => { const [px, pz] = P(...c.sp); return `<circle cx="${px}" cy="${pz}" r="${esc1 * 1.4}"/>`; }).join("")}</g>`;
  if (tipo === "tr") {
    return `<g class="calor-tr">${cs.map((c) => (c.tr.length > 1 ? `<polyline points="${c.tr.map((p) => P(...p).join(",")).join(" ")}" style="stroke-width:${esc1 * 0.25}"/>` : "")).join("")}</g>`;
  }
  for (const c of cs) for (const [x, z] of c[tipo] || []) { const k = `${Math.floor(x / lado)},${Math.floor(z / lado)}`; celdas.set(k, (celdas.get(k) || 0) + 1); }
  const max = Math.max(1, ...celdas.values());
  return `<g class="calor ${tipo}" filter="url(#calor-blur)">${[...celdas.entries()].map(([k, n]) => {
    const [i, j] = k.split(",").map(Number), [px, pz] = P((i + 0.5) * lado, (j + 0.5) * lado);
    return `<circle cx="${px}" cy="${pz}" r="${lado * (0.8 + 0.7 * Math.sqrt(n / max))}" style="opacity:${(0.25 + 0.75 * n / max).toFixed(2)}"/>`;
  }).join("")}</g>`;
}
const txtDist = (d) => (d >= 1000 ? `${num(Math.round(d / 100) / 10)} km` : `${num(Math.round(d / 10) * 10)} m`);
const imgMapa = (tex, mini) => `datos/mapas/${encodeURIComponent(tex)}${mini ? "_thumb" : ""}.webp`;
const cargarMapas = async () => (Her.datosMapas ||= await cargarJSON("datos/mapas.json").catch(() => ({ mapas: [] })));
async function abrirMapa(cat, id, conHash = true) {
  const D2 = await cargarMapas();
  const m = (D2.mapas || []).find((x) => x.c === cat && x.id === id);
  if (!m) return;
  if (VMapa.m !== m) {
    VMapa.m = m; VMapa.bt = null; VMapa.todos = false; VMapa.regla = [];
    const va = m.va || [];
    const pref = ["dom", "ndom", "bfd", "gs", "conq", "bttl"];
    let i = -1;
    for (const c of pref) { i = va.findIndex((v) => codigoVariante(m, v) === c); if (i >= 0) break; }
    VMapa.v = i >= 0 ? i : Math.max(0, va.findIndex((v) => infoVariante(m, v)[0]));
  }
  pintarMapa(conHash);
}
function planoSvg(m, g) {
  const [x0, z0, x1, z1] = m.co;
  const W = x1 - x0, H = z1 - z0;
  // El mapa táctico va con el norte (z mayor) arriba
  const P = (x, z) => [x - x0, z1 - z];
  let vb = [0, 0, W, H];
  if (g?.a && VMapa.ver === "zona") {
    const [cx, cz, w, d] = g.a;
    const lado = Math.max(w, d) * 1.08;
    const [px, pz] = P(cx, cz);
    vb = [px - lado / 2, pz - lado / 2, lado, lado];
  } else if (g && VMapa.ver === "zona") {
    const pts = [...g.c.map((c) => c.slice(0, 2)), ...g.s1, ...g.s2, ...(g.o1 || []).map((o) => o.slice(0, 2)), ...(g.o2 || []).map((o) => o.slice(0, 2))].map(([x, z]) => P(x, z));
    if (pts.length) {
      const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
      const lado = Math.min(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), m.c === "aire" ? 8000 : 600) * 1.25, Math.max(W, H));
      vb = [(Math.max(...xs) + Math.min(...xs)) / 2 - lado / 2, (Math.max(...zs) + Math.min(...zs)) / 2 - lado / 2, lado, lado];
    }
  }
  const esc1 = vb[2] / 100; // tamaño de los símbolos según el zoom
  let capa = "";
  if (g) {
    if (g.a) {
      const [cx, cz, w, d, ang] = g.a;
      const [px, pz] = P(cx, cz);
      const rect = `<rect x="${px - w / 2}" y="${pz - d / 2}" width="${w}" height="${d}" transform="rotate(${-ang} ${px} ${pz})"`;
      capa += `<mask id="mapa-mask"><rect x="${vb[0] - W}" y="${vb[1] - H}" width="${W * 3}" height="${H * 3}" fill="#fff"/>${rect} fill="#000"/></mask>
        <rect x="${vb[0] - W}" y="${vb[1] - H}" width="${W * 3}" height="${H * 3}" class="mapa-fuera" mask="url(#mapa-mask)"/>
        ${rect} class="mapa-zona" style="stroke-width:${esc1 * 0.35}"/>`;
    }
    const base = (pts, cls, txt) => {
      if (!pts.length) return "";
      const c = pts.reduce((a, [x, z]) => [a[0] + x / pts.length, a[1] + z / pts.length], [0, 0]);
      const [bx, bz] = P(...c);
      return pts.map(([x, z]) => { const [px, pz] = P(x, z); return `<circle cx="${px}" cy="${pz}" r="${esc1 * 0.55}" class="${cls}"/>`; }).join("")
        + `<g class="mapa-base ${cls}" transform="translate(${bx} ${bz})"><circle r="${esc1 * 2.4}"/><text y="${esc1 * 0.9}" style="font-size:${esc1 * 2.4}px">${txt}</text></g>`;
    };
    // Aire: objetivos de cada equipo (bases, aeródromos, zonas de bombardeo)
    const obj = (lista, cls) => (lista || []).map(([x, z, r]) => {
      const [px, pz] = P(x, z), lado = Math.max(r * 1.6, esc1 * 2.2);
      return `<rect class="mapa-obj ${cls}" x="${px - lado / 2}" y="${pz - lado / 2}" width="${lado}" height="${lado}" transform="rotate(45 ${px} ${pz})"/>`;
    }).join("");
    capa += obj(g.o1, "eq1") + obj(g.o2, "eq2");
    capa += base(g.s1, "eq1", "1") + base(g.s2, "eq2", "2");
    // Distancia desde la salida de cada equipo hasta cada zona de captura
    if (VMapa.dist && g.c.length) {
      const centro = (pts) => (pts.length ? pts.reduce((a, [x, z]) => [a[0] + x / pts.length, a[1] + z / pts.length], [0, 0]) : null);
      for (const [pts, cls] of [[g.s1, "eq1"], [g.s2, "eq2"]]) {
        const c = centro(pts);
        if (!c) continue;
        const [ax, az] = P(...c);
        capa += g.c.map(([x, z], i) => {
          const [bx, bz] = P(x, z), d = Math.hypot(x - c[0], z - c[1]);
          const mx = ax + (bx - ax) * 0.55, mz = az + (bz - az) * 0.55;
          return `<g class="mapa-dist ${cls}" style="--i:${i}"><line x1="${ax}" y1="${az}" x2="${bx}" y2="${bz}" />
            <text x="${mx}" y="${mz}" style="font-size:${esc1 * 2}px;stroke-width:${esc1 * 0.5}px">${txtDist(d)}</text></g>`;
        }).join("");
      }
    }
    const letras = "ABCDEFGHIJKL";
    const caps = [...g.c].sort((a, b) => (a[3] ?? 0) - (b[3] ?? 0) || a[0] - b[0]); // A, B, C según su número en el juego
    capa += caps.map(([x, z, r], i) => {
      const [px, pz] = P(x, z);
      return `<g class="mapa-cap" style="--i:${i}"><circle cx="${px}" cy="${pz}" r="${Math.max(r, esc1 * 1.6)}" style="stroke-width:${esc1 * 0.35}"/><text x="${px}" y="${pz + esc1 * 1}" style="font-size:${esc1 * 3}px">${caps.length > 1 ? letras[i] : "★"}</text></g>`;
    }).join("");
  }
  const cs = VMapa.calor ? calorDeMapa(m) : [];
  const calor = cs.length ? capaCalor(m, cs, VMapa.calor, P, esc1) : "";
  return `<svg class="mapa-svg" viewBox="${vb.join(" ")}" preserveAspectRatio="xMidYMid meet" role="img" data-mapa-regla data-esc="${esc1}">
    <defs><filter id="calor-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${(Math.max(W, H) / 140).toFixed(1)}"/></filter></defs>
    <image href="${imgMapa(m.tex)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>${calor}${capa}<g class="mapa-regla"></g></svg>`;
}
/* Modos de cada variante: si salen en las batallas aleatorias normales y en qué consisten */
const MODOS_MAPA = {
  dom: [1, "Tres puntos (A, B y C): cada punto que tienes resta tickets al enemigo.", "Three points (A, B and C): every point you hold drains enemy tickets."],
  conq: [1, "Un solo punto en el centro que se disputan los dos equipos.", "A single central point both teams fight over."],
  bttl: [1, "Hay que capturar el del enemigo.", "Capture the enemy's one."],
  bto: [1, "Un equipo ataca zonas por fases y el otro las defiende. Sale en algunos mapas.", "One team attacks zones in stages and the other defends. Only on some maps."],
  cnv: [0, "Un equipo escolta un convoy por una ruta y el otro intenta destruirlo. Es de eventos, no de las batallas aleatorias normales.", "One team escorts a convoy along a route and the other tries to destroy it. Event mode, not in normal random battles."],
  dbttl: [0, "Un equipo defiende un punto y el otro ataca. Es de eventos u operaciones especiales.", "One team holds a point and the other attacks. Event or special-operation mode."],
  deepdef: [0, "El atacante va tomando varias líneas de defensa. Modo de eventos.", "The attacker takes several defensive lines. Event mode."],
  ctf: [0, "Capturar la bandera. Modo de eventos.", "Capture the flag. Event mode."],
  capt: [0, "Escaramuza con muchos puntos pequeños. Modo de eventos.", "Skirmish with many small points. Event mode."],
  tdm: [0, "Gana quien destruya más enemigos. Modo de eventos.", "The team that destroys more enemies wins. Event mode."],
  dbldom: [0, "Dominación doble. Modo de eventos.", "Double domination. Event mode."],
  ndom: [1, "Cada punto que tienes resta tickets al enemigo.", "Every point you hold drains enemy tickets."],
  nbttl: [1, "Puntos y objetivos repartidos por el mapa.", "Points and objectives across the map."],
  nconq: [1, "Un solo punto en disputa.", "A single contested point."],
  ncnv: [0, "Escoltar o hundir un convoy. Modo de eventos.", "Escort or sink a convoy. Event mode."],
  ntdm: [0, "Gana quien hunda más. Modo de eventos.", "The team that sinks more wins. Event mode."],
  gs: [1, "Destruir objetivos terrestres y las bases enemigas.", "Destroy ground targets and enemy bases."],
  gsn: [1, "Ataque a tierra con objetivos navales.", "Ground strike with naval targets."],
  ad: [1, "Una zona en el aire que hay que controlar.", "An airborne zone to control."],
  afd: [1, "Capturar aterrizando en los aeródromos del mapa.", "Capture airfields by landing on them."],
  afdn: [1, "Dominación de aeródromos con objetivos navales.", "Airfield domination with naval targets."],
  afdto: [1, "Dominación de aeródromos saliendo desde pista.", "Airfield domination taking off from a runway."],
  bfd: [1, "Destruir objetivos y aviones enemigos, saliendo desde aeródromo o en el aire.", "Destroy targets and enemy aircraft, starting on an airfield or in the air."],
  bfdn: [1, "Batalla aérea con objetivos navales.", "Air battle with naval targets."],
  altbfd: [1, "Batalla aérea en la versión alternativa del mapa.", "Air battle on the alternative version of the map."],
  bfdfrontline: [1, "Batalla aérea con frente de tierra.", "Air battle with a ground front line."],
  bfdec: [1, "Confrontación prolongada (simulador): partida larga con objetivos que van cambiando.", "Enduring confrontation (simulator): long match with changing objectives."],
  airbttl: [1, "Batalla aérea.", "Air battle."],
  aconq: [0, "Conquista aérea. Modo de eventos.", "Air conquest. Event mode."],
};
const codigoVariante = (m, v) => {
  let c = v.k.startsWith(m.id + "_") ? v.k.slice(m.id.length + 1) : v.k;
  c = c.replace(/^\d+_/, "").replace(/_norespawn$/, "");
  if (MODOS_MAPA[c]) return c;
  c = c.replace(/\d+$/, "");
  if (MODOS_MAPA[c]) return c;
  c = c.replace(/[ab]$/, "");
  return MODOS_MAPA[c] ? c : c.replace(/a$/, "");
};
const infoVariante = (m, v) => MODOS_MAPA[codigoVariante(m, v)] || [1, "", ""];
function pintarMapa(conHash) {
  const m = VMapa.m;
  VMapa.regla = [];
  const nom = (x) => (L === "es" ? x.es : x.en);
  const va = m.va || [];
  const v = va[VMapa.v];
  const bts = v ? Object.keys(v.g) : [];
  if (!bts.includes(VMapa.bt)) VMapa.bt = bts.includes("RB") ? "RB" : bts[0] || null;
  const g = v && VMapa.bt ? v.g[VMapa.bt] : null;
  const tam = g?.a ? `${num(Math.round(g.a[2] / 100) / 10)} × ${num(Math.round(g.a[3] / 100) / 10)} km` : null;
  abrirModal(`<div class="mapa-modal">
    <div class="mapa-modal-cab"><div><div class="meta"><span class="pildora">${t(m.c === "tierra" ? "cat.tierra" : m.c === "naval" ? "nov.cat.naval" : "nov.cat.aire")}</span>${tam ? `<span>${t("mapa.zona", { t: tam })}</span>` : ""}</div><h2>${esc(nom(m))}</h2></div>
      <button class="boton" data-compartir="mapa" data-valor="${esc(m.c)}/${esc(m.id)}"><svg><use href="#i-compartir"/></svg><span>${t("comp.boton")}</span></button></div>
    ${va.length ? (() => {
      const hab = va.map((x, i) => [x, i]).filter(([x]) => infoVariante(m, x)[0]);
      const otros = va.map((x, i) => [x, i]).filter(([x]) => !infoVariante(m, x)[0]);
      const todos = VMapa.todos || !hab.length || otros.some(([, i]) => i === VMapa.v);
      const chip = ([x, i]) => `<button class="chip ${i === VMapa.v ? "activo" : ""} ${infoVariante(m, x)[0] ? "" : "evento"}" style="--i:${i}" data-mapav="${i}">${esc(nom(x))}</button>`;
      const inf = v ? infoVariante(m, v) : null;
      return `<p class="mapa-ayuda">${t("mapa.variantes2", { n: hab.length })}</p>
        <div class="chips mapa-vars">${hab.map(chip).join("")}${todos ? otros.map(chip).join("") : ""}${otros.length ? `<button class="enlace mapa-otros" data-mapatodos>${todos && hab.length ? t("mapa.ocultar") : t("mapa.vereventos", { n: otros.length })}</button>` : ""}</div>
        ${inf && inf[1] ? `<p class="mapa-desc ${inf[0] ? "" : "evento"}"><b>${esc(nom(v))}:</b> ${esc(L === "es" ? inf[1] : inf[2])}</p>` : ""}`;
    })() : ""}
    <div class="mapa-ctrl">${bts.length ? `<div class="segmentos mini" id="mapa-bt"></div>` : ""}${m.co && (g?.a || g) ? `<div class="segmentos mini" id="mapa-ver"></div>` : ""}${g?.c.length && m.co ? `<button class="chip ${VMapa.dist ? "activo" : ""}" data-mapa-dist aria-pressed="${VMapa.dist}">${t("mapa.dist")}</button>` : ""}</div>
    ${m.tex && m.co ? (() => { const n = calorDeMapa(m).length; return n ? `<div class="mapa-ctrl mapa-calor-ctrl"><span class="mapa-ayuda">${t("mapa.calor", { n: num(n) })}</span><div class="chips compactos">${chipsSel([["", t("mapa.calor.no")], ["mu", t("mapa.calor.mu")], ["ba", t("mapa.calor.ba")], ["to", t("mapa.calor.to")], ["tr", t("mapa.calor.tr")], ...(calorDeMapa(m).some((c) => c.sp) ? [["sp", t("mapa.calor.sp")]] : [])], VMapa.calor || "", "data-mapa-calor")}</div></div>` : ""; })() : ""}
    ${m.tex && m.co ? estrategiaMapa(m) : ""}
    ${m.tex && m.co ? `<p class="mapa-ayuda mapa-regla-ayuda"><span>${t("mapa.regla")}</span><button class="enlace" data-mapa-borrar hidden>${t("mapa.reglaq")}</button></p>` : ""}
    <div class="mapa-vista">${m.tex && m.co ? planoSvg(m, g) : m.tex ? `<img class="mapa-sola" src="${imgMapa(m.tex)}" alt="">` : `<div class="vacio"><p>${t("mapa.sinimg")}</p></div>`}</div>
    ${g ? `<div class="mapa-leyenda"><span class="ley-cap">${t("mapa.captura", { n: g.c.length })}</span>${g.s1.length || g.o1?.length ? `<span class="ley-eq1">${t("mapa.eq1")}</span>` : ""}${g.s2.length || g.o2?.length ? `<span class="ley-eq2">${t("mapa.eq2")}</span>` : ""}${g.a ? `<span class="ley-zona">${t("mapa.limite")}</span>` : ""}${g.o1?.length || g.o2?.length ? `<span class="ley-obj">${t("mapa.objetivos")}</span>` : ""}</div>` : ""}
    <h3 class="seccion-titulo">${t("mapa.modos")}</h3>
    <ul class="mapa-modos ancho">${m.modos.map((x) => `<li><span>${esc(nom(x))}${x.n > 1 ? ` <small>×${x.n}</small>` : ""}</span><span class="mapa-b">${x.b.map((b) => `<i>${b}</i>`).join("")}</span></li>`).join("")}</ul>
    <p class="pen-nota">${t("mapa.nota")}</p>
  </div>`, { hash: conHash ? `#mapa/${m.c}/${m.id}` : undefined });
  if (!conHash && hashAntesModal == null) hashAntesModal = "#mapas";
  if (bts.length) segmentos($("#mapa-bt"), bts.map((b) => [b, b]), VMapa.bt, (b) => { VMapa.bt = b; pintarMapa(false); });
  if ($("#mapa-ver")) segmentos($("#mapa-ver"), [["zona", t("mapa.verzona")], ["todo", t("mapa.vertodo")]], VMapa.ver, (x) => { VMapa.ver = x; pintarMapa(false); });
  requestAnimationFrame(() => $$(".mapa-modal .segmentos").forEach(moverPastilla));
}
document.addEventListener("keydown", (e) => { const a = e.key === "Enter" && e.target.closest?.("[data-mapa]"); if (a) a.click(); });
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-mapa]");
  if (a) { const [c, id] = a.dataset.mapa.split("|"); abrirMapa(c, id); return; }
  if (e.target.closest("[data-mapatodos]")) {
    const m = VMapa.m, va = m?.va || [];
    VMapa.todos = !VMapa.todos;
    if (!VMapa.todos && va[VMapa.v] && !infoVariante(m, va[VMapa.v])[0]) VMapa.v = Math.max(0, va.findIndex((x) => infoVariante(m, x)[0]));
    pintarMapa(false); return;
  }
  const v = e.target.closest("[data-mapav]");
  if (v) { VMapa.v = Number(v.dataset.mapav); pintarMapa(false); return; }
  const mc = e.target.closest("[data-mapa-calor]");
  if (mc) { VMapa.calor = mc.dataset.mapaCalor || null; if (VMapa.calor) VMapa.ver = "todo"; pintarMapa(false); return; }
  if (e.target.closest("[data-mapa-dist]")) { VMapa.dist = !VMapa.dist; guardar("mapa-dist", VMapa.dist); pintarMapa(false); return; }
  if (e.target.closest("[data-mapa-borrar]")) { VMapa.regla = []; pintarRegla(); return; }
  const svg = e.target.closest("[data-mapa-regla]");
  if (svg) {
    // Regla: cada toque pone un punto; con dos, la distancia (y cuánto se tarda a 40 km/h, o a 500 km/h en aire)
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    VMapa.regla = VMapa.regla.length >= 2 ? [[q.x, q.y]] : [...VMapa.regla, [q.x, q.y]];
    pintarRegla();
  }
});
function pintarRegla() {
  const svg = $(".mapa-svg"), g = svg?.querySelector(".mapa-regla");
  if (!g) return;
  const e1 = Number(svg.dataset.esc) || 10, r = VMapa.regla;
  const aire = VMapa.m?.c === "aire";
  let h = r.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${e1 * 0.8}"/>`).join("");
  if (r.length === 2) {
    const [[x1, y1], [x2, y2]] = r, d = Math.hypot(x2 - x1, y2 - y1), seg = d / ((aire ? 500 : 40) / 3.6);
    const tt = seg >= 60 ? `${Math.floor(seg / 60)} min ${Math.round(seg % 60)} s` : `${Math.round(seg)} s`;
    h = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke-width:${e1 * 0.4}" pathLength="1"/>${h}
      <text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - e1 * 1.2}" style="font-size:${e1 * 2.6}px;stroke-width:${e1 * 0.6}px">${txtDist(d)}</text>
      <text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + e1 * 2.6}" class="sub" style="font-size:${e1 * 1.9}px;stroke-width:${e1 * 0.5}px">${t(aire ? "mapa.a500" : "mapa.a40", { s: tt })}</text>`;
  }
  g.innerHTML = h;
  const b = $("[data-mapa-borrar]"); if (b) b.hidden = !r.length;
}

/* ====================================================================== */
/* MUNICIÓN RECOMENDADA (ficha de tanques)                                */
/* ====================================================================== */
const Notas = { datos: leer("notas", {}) };
Sim.ranurasFavoritos = function () {
  const favs = [...Veh.favoritos].map((id) => D.porId.get(id)).filter(Boolean);
  const out = [];
  if (!favs.length) return { favs, out };
  if (this.tierra) {
    for (const d of SIM.rotacionTierra(Date.now(), 7)) {
      for (const l of [d.baja, d.alta]) {
        const ids = new Set(this.tierra[l].filter((m) => m.v).map((m) => m.v.id));
        const vs = favs.filter((v) => ids.has(v.id));
        if (vs.length) out.push({ tipo: "tierra", desde: d.desde, hasta: d.hasta, etiqueta: `BR ${etiquetaLineup(l)}`, l, vs });
      }
    }
  }
  for (const pd of SIM.rotacionAire(Date.now(), 5)) {
    for (const [a, b] of SIM.TABLAS_AIRE[pd.tabla]) {
      const vs = favs.filter((v) => v.c === "aviacion" && v.br[2] != null && v.br[2] >= a - 0.01 && v.br[2] <= b + 0.01);
      if (vs.length) out.push({ tipo: "aire", desde: pd.desde, hasta: pd.hasta, etiqueta: `${t("sim.bracket")} ${brTxt(a)}–${brTxt(b)}`, sel: `${a}-${b}`, vs });
    }
  }
  return { favs, out: out.sort((x, y) => x.desde - y.desde) };
};
/* Tu lineup para hoy: con tu garaje (y lo investigado), la nación con la que mejor vas en cada lineup o bracket de hoy,
   una lineup propuesta (hasta 5 de tierra, el mejor avión y el mejor helicóptero) y lo mejor que te falta */
Sim.pintarTuyo = async function () {
  const cont = $("#sim-tuyo");
  if (!cont) return;
  const tengo = D.vehiculos.filter((v) => investigado(v.id));
  if (!tengo.length) { cont.innerHTML = `<div class="sim-tuyo"><h3 class="seccion-titulo">${t("simt.titulo")}</h3><p class="nov-nota">${t("simt.sin")} <a href="#mio/garaje">${t("act.irgaraje")}</a></p></div>`; return; }
  if (this.modo === "tierra" && !this.tierra) { cont.innerHTML = ""; return; }
  await Rank.calcularTodos();
  const pt = (v) => v._pt ?? 0;
  const chipV = (v, extra) => `<button class="chip" data-veh="${esc(v.id)}">${bandera(v.p)}${esc(v.n)}${extra ? ` <span class="n">${extra}</span>` : ""}</button>`;
  const bloque = (titulo, cand) => {
    // cand: vehículos que entran (con su BR para mostrar). Se elige la nación con mejor suma de sus 5 mejores de tierra/avión
    const porNac = new Map();
    for (const x of cand) (porNac.get(x.v.p) || porNac.set(x.v.p, []).get(x.v.p)).push(x);
    const opciones = [...porNac.entries()].map(([p, l]) => {
      const mias = l.filter((x) => investigado(x.v.id)).sort((a, b) => pt(b.v) - pt(a.v));
      const base = mias.filter((x) => this.modo === "aire" || x.v.c === "tierra").slice(0, 5);
      const avion = this.modo === "tierra" ? mias.find((x) => x.v.c === "aviacion") : null;
      const heli = this.modo === "tierra" ? mias.find((x) => x.v.c === "helicopteros") : null;
      const faltan = l.filter((x) => !investigado(x.v.id) && (this.modo === "aire" || x.v.c === "tierra") && !x.v.oc).sort((a, b) => pt(b.v) - pt(a.v)).slice(0, 3);
      const nota = base.reduce((s, x) => s + pt(x.v), 0) + (avion ? pt(avion.v) * 0.5 : 0) + (heli ? pt(heli.v) * 0.3 : 0);
      return { p, mias, base, avion, heli, faltan, nota };
    }).filter((o) => o.mias.length).sort((a, b) => b.nota - a.nota || b.mias.length - a.mias.length);
    if (!opciones.length) return `<div class="simt-bloque"><h4>${titulo}</h4><p class="nov-nota">${t("simt.nada")}</p></div>`;
    const o = opciones[0];
    return `<div class="simt-bloque"><h4>${titulo}</h4>
      <p class="simt-nac">${bandera(o.p)}<b>${esc(nacion(o.p))}</b> <span>${t("simt.tienes", { n: o.mias.length })}</span></p>
      <div class="chips compactos">${[...o.base, o.avion, o.heli].filter(Boolean).map((x) => chipV(x.v, brTxt(x.br))).join("")}</div>
      ${o.faltan.length ? `<p class="simt-falta">${t("simt.faltan")}</p><div class="chips compactos">${o.faltan.map((x) => chipV(x.v, brTxt(x.br))).join("")}</div>` : ""}
      ${opciones.length > 1 ? `<p class="simt-otras">${t("simt.otras")} ${opciones.slice(1, 4).map((x) => `${bandera(x.p)}${esc(nacion(x.p))} (${x.mias.length})`).join(" · ")}</p>` : ""}</div>`;
  };
  let html = "";
  if (this.modo === "tierra") {
    const ahora = SIM.rotacionTierra(Date.now(), 1)[0];
    html = [["baja", ahora.baja], ["alta", ahora.alta]].map(([k, l]) => bloque(`${t(k === "baja" ? "sim.bajaahora" : "sim.altaahora")} · BR ${esc(this.rangoTierra(l, true))}`,
      this.tierra[l].filter((m) => m.v).map((m) => ({ v: m.v, br: Lu.brEn(m.v, "tierra_sb", 2) })))).join("");
  } else {
    const tabla = SIM.TABLAS_AIRE[SIM.rotacionAire()[0].tabla];
    // Solo los brackets en los que tienes algún avión, del que más tienes al que menos (máximo 3)
    const conMios = tabla.map(([a, b]) => [a, b, avionesEnBracket(a, b)]).map(([a, b, l]) => [a, b, l, l.filter((v) => investigado(v.id)).length]).filter((x) => x[3]).sort((x, y) => y[3] - x[3]).slice(0, 3);
    html = conMios.map(([a, b, l]) => bloque(`${t("sim.bracket")} ${brTxt(a)}–${brTxt(b)}`, l.map((v) => ({ v, br: v.br[2] })))).join("") || `<p class="nov-nota">${t("simt.nada")}</p>`;
  }
  cont.innerHTML = `<div class="sim-tuyo"><h3 class="seccion-titulo">${t("simt.titulo")}</h3><div class="simt-rejilla">${html}</div><p class="pen-nota">${t("simt.nota")}</p></div>`;
};
Sim.pintarFavs = function () {
  const cont = $("#sim-favs");
  if (!cont) return;
  const { favs, out } = this.ranurasFavoritos();
  if (!favs.length) { cont.innerHTML = `<p class="nov-nota">${t("simf.sinfavs")}</p>`; return; }
  const ahora = Date.now();
  cont.innerHTML = `<h3 class="seccion-titulo">${t("simf.titulo")}</h3>
    ${out.length ? `<div class="simf">${out.slice(0, 12).map((r, i) => `<div class="simf-fila revela ${r.desde <= ahora ? "ahora" : ""}" style="--i:${i}">
      <div class="simf-cuando"><b>${r.desde <= ahora ? t("sim.hoy") : esc(diaCorto(r.desde))}</b><small>${t(r.tipo === "tierra" ? "sim.tierra" : "sim.aire")} · ${esc(r.etiqueta)}</small></div>
      <div class="chips compactos">${r.vs.map((v) => `<button class="chip" data-veh="${esc(v.id)}">${bandera(v.p)}${esc(v.n)}</button>`).join("")}</div>
      ${r.desde > ahora ? `<span class="simf-t" data-hasta="${r.desde}">${cuentaAtras(r.desde)}</span>` : `<span class="simf-t ya">${t("simf.ahora")}</span>`}</div>`).join("")}</div>
      <div class="lector-acciones"><button class="boton" data-simics><svg><use href="#i-reloj"/></svg>${t("cal.todos")}</button>${"Notification" in window ? `<button class="boton ${Avisos.activos ? "on" : ""}" data-simaviso><svg><use href="#i-campana"/></svg>${Avisos.activos ? t("simf.avisando") : t("simf.avisar")}</button>` : ""}</div>`
    : `<p class="nov-nota">${t("simf.ninguno", { n: favs.length })}</p>`}
    <p class="pen-nota">${t(this.tierra ? "simf.nota" : "simf.notacarga")}</p>`;
  revelar(cont);
};
Sim.avisoDiario = async function () {
  if (!Avisos.activos || !Veh.favoritos.size) return;
  const hoy = new Date().toISOString().slice(0, 10);
  if (leer("simf-dia", "") === hoy) return;
  try { if (!this.tierra) this.tierra = this.emparejar((await SIM.listaTierra()).v); } catch (e) { /* sin lista de tierra */ }
  const ahora = Date.now();
  const hoyR = this.ranurasFavoritos().out.filter((r) => r.desde <= ahora && r.hasta > ahora);
  if (!hoyR.length) return;
  guardar("simf-dia", hoy);
  notificar(t("simf.notif"), hoyR.map((r) => `${r.etiqueta}: ${r.vs.map((v) => v.n).join(", ")}`).join(" · ").slice(0, 160), "#simulador");
};
document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-simics]")) {
    const { out } = Sim.ranurasFavoritos();
    const evs = out.filter((r) => r.hasta > Date.now()).map((r, i) => ({ id: `sim-${r.tipo}-${r.desde}-${i}`, inicio: new Date(r.desde).toISOString(), fin: new Date(r.hasta).toISOString(),
      titulo: `SB ${r.etiqueta}: ${r.vs.map((v) => v.n).join(", ")}`, titulo_es: `SB ${r.etiqueta}: ${r.vs.map((v) => v.n).join(", ")}`, url: location.origin + location.pathname + "#simulador" }));
    descargarIcs(evs, "spapewt-simulador.ics");
    return;
  }
  if (e.target.closest("[data-simaviso]")) { await alternarAvisos(); Sim.pintarFavs(); Sim.avisoDiario(); }
});

/* ====================================================================== */
/* COMPARAR LINEUPS                                                       */
/* ====================================================================== */
const LCmp = { sel: [] };
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-lucmp]");
  if (!b) return;
  const [modo, ids] = b.dataset.lucmp.split("/");
  const clave = b.dataset.lucmp;
  const i = LCmp.sel.findIndex((x) => x.clave === clave);
  if (i >= 0) LCmp.sel.splice(i, 1);
  else {
    if (LCmp.sel.length && LCmp.sel[0].modo.split("_")[0] !== modo.split("_")[0]) { aviso(t("lcmp.otromodo"), { icono: "i-capas", ms: 3000 }); return; }
    LCmp.sel.push({ clave, modo, ids: ids.split(","), titulo: b.dataset.titulo || "Lineup" });
    if (LCmp.sel.length > 2) LCmp.sel.shift();
  }
  $$("[data-lucmp]").forEach((x) => x.classList.toggle("on", LCmp.sel.some((s) => s.clave === x.dataset.lucmp)));
  if (LCmp.sel.length === 2) abrirCmpLineups();
  else if (LCmp.sel.length === 1) aviso(t("lcmp.elige"), { icono: "i-capas", ms: 3000 });
});
async function abrirCmpLineups() {
  await Promise.all([Rank.calcularTodos(), cargarLineups()]);
  const cols = LCmp.sel.map((s) => {
    const md = D.lineups.modos[s.modo] || {}, mi = md.i ?? 1;
    const vs = s.ids.map((id) => D.porId.get(id)).filter(Boolean);
    const brs = vs.map((v) => Lu.brEn(v, s.modo, mi)).filter((x) => x != null);
    const d = vs.map((v) => Rank.datos.get(v.id) || {});
    const media = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
    return {
      s, vs, mi,
      brMax: brs.length ? Math.max(...brs) : null, brMin: brs.length ? Math.min(...brs) : null,
      pts: media(vs.map((v) => v._pt).filter((x) => x != null)),
      pen: Math.max(0, ...d.map((x) => x.pen || 0)) || null,
      arm: Math.max(0, ...d.map((x) => x.arm || 0)) || null,
      vel: media(d.map((x) => x.vmax).filter((x) => x)),
      rep: vs.reduce((a, v) => a + (v.rep?.[mi] || 0), 0),
      sl: media(vs.map((v) => slNeto(v, mi)).filter((x) => x != null)),
      aa: vs.some((v) => v.st.some((x) => /antia/i.test(x))), aire: vs.some((v) => v.c === "aviacion" || v.c === "helicopteros"),
    };
  });
  const filas = [
    [t("lcmp.vehs"), (c) => c.vs.length, null],
    [t("lcmp.brmax"), (c) => c.brMax, null, brTxt],
    [t("lcmp.brmin"), (c) => c.brMin, "max", brTxt],
    [t("lcmp.pts"), (c) => c.pts, "max", (x) => `${num(Math.round(x))}/100`],
    [t("lcmp.pen"), (c) => c.pen, "max", (x) => `${num(x)} mm`],
    [t("lcmp.arm"), (c) => c.arm, "max", (x) => `${num(x)} mm`],
    [t("lcmp.vel"), (c) => c.vel, "max", (x) => `${num(Math.round(x))} km/h`],
    [t("lcmp.rep"), (c) => c.rep, "min", (x) => `${num(x)} SL`],
    [t("lcmp.sl"), (c) => c.sl, "max", (x) => `${x >= 0 ? "+" : ""}${num(Math.round(x))} SL`],
    [t("lcmp.aa"), (c) => (c.aa ? 1 : 0), "max", (x) => (x ? "✓" : "—")],
    [t("lcmp.aire"), (c) => (c.aire ? 1 : 0), "max", (x) => (x ? "✓" : "—")],
  ];
  abrirModal(`<div class="lcmp"><h2>${t("lcmp.titulo")}</h2>
    <div class="cmp-tabla" style="--n:2">
      <div class="cmp-esquina"></div>
      ${cols.map((c, i) => `<div class="cmp-cab lcmp-cab" style="--i:${i}"><b>${esc(c.s.titulo)}</b><small>${esc(modoNombre(c.s.modo))}</small><div class="lcmp-imgs">${c.vs.slice(0, 6).map((v) => `<img src="${imgVehiculo(v.id)}" alt="" title="${esc(v.n)}" loading="lazy">`).join("")}</div></div>`).join("")}
      ${filas.map(([et, f, modo, fmt], k) => {
        const vals = cols.map(f);
        const nums = vals.filter((x) => typeof x === "number");
        const m = modo && nums.length === 2 && nums[0] !== nums[1] ? (modo === "max" ? Math.max(...nums) : Math.min(...nums)) : null;
        return `<div class="cmp-et" style="--i:${k}">${esc(et)}</div>${vals.map((x) => `<div class="cmp-val ${m != null && x === m ? "mejor" : ""}" style="--i:${k}">${x == null ? "—" : (fmt || ((y) => y))(x)}</div>`).join("")}`;
      }).join("")}
    </div>
    <p class="pen-nota">${t("lcmp.nota")}</p></div>`);
  LCmp.sel = [];
  $$("[data-lucmp]").forEach((x) => x.classList.remove("on"));
}

/* ====================================================================== */
/* NACIONES: resumen de cada árbol                                        */
/* ====================================================================== */
let promRangos = null;
const cargarRangos = () => (promRangos ||= cargarJSON("datos/rangos.json", false).catch(() => ({})));
Her.nac = { p: leer("her-nac", "germany"), cat: "tierra" };
Her.pintarNaciones = async function (cont) {
  const f = this.nac;
  const [RG] = await Promise.all([cargarRangos(), Rank.calcularTodos()]);
  const req = RG[f.p]?.[f.cat] || [];
  const vs = D.vehiculos.filter((v) => v.p === f.p && v.c === f.cat && !v.oc);
  const arbol = vs.filter((v) => v.o === "arbol");
  const tengo = arbol.filter((v) => investigado(v.id));
  const rangos = [...new Set(vs.map((v) => v.r))].sort((a, b) => a - b);
  const m = 1;
  const mejor = (lista) => lista.filter((v) => v._pt != null).sort((a, b) => b._pt - a._pt)[0];
  const prem = vs.filter((v) => v.o !== "arbol" && slNeto(v, m) != null).sort((a, b) => slNeto(b, m) - slNeto(a, m)).slice(0, 6);
  cont.innerHTML = `<p class="nov-nota">${t("nac.sub")}</p>
    <div class="chips">${chipsSel(PAISES.map((p) => [p, `${bandera(p)}${esc(nacion(p))}`]), f.p, 'data-hk="nac.p" data-hv')}</div>
    <div class="chips">${chipsSel(CATS_HER.map(([k, x]) => [k, t(x)]).filter(([k]) => D.vehiculos.some((v) => v.p === f.p && v.c === k)), f.cat, 'data-hk="nac.cat" data-hv')}</div>
    <div class="inv-totales nac-tot">
      <div><small>${t("nac.vehs")}</small><b>${num(vs.length)}</b><span>${t("nac.dearbol", { n: num(arbol.length) })}</span></div>
      <div><small>${t("nac.tengo")}</small><b>${num(tengo.length)}</b><span>${arbol.length ? Math.round((tengo.length / arbol.length) * 100) : 0} %</span></div>
      <div><small>${t("nac.br")}</small><b>${brTxt(Math.min(...vs.map((v) => v.br[m] ?? 99)))}–${brTxt(Math.max(...vs.map((v) => v.br[m] ?? 0)))}</b><span>RB</span></div>
    </div>
    <h3 class="seccion-titulo">${t("nac.porrango")}</h3>
    <div class="nac-rangos">${rangos.map((r, i) => {
      const enR = arbol.filter((v) => v.r === r), mio = enR.filter((v) => investigado(v.id)).length;
      const need = req[r - 1];
      const mj = mejor(vs.filter((v) => v.r === r));
      return `<div class="nac-rango revela" style="--i:${i}">
        <span class="nac-r">${ROMANOS[r]}</span>
        <span class="nac-prog"><span class="rank-pista"><i style="--p:${enR.length ? Math.round((mio / enR.length) * 100) : 0}%"></i></span><small>${t("nac.tienes", { a: mio, b: enR.length })}${need ? ` · ${t("nac.abre", { n: need, r: ROMANOS[r + 1] || "" })}${mio >= need ? " ✓" : ""}` : ""}</small></span>
        ${mj ? `<button class="mini nac-mejor" data-veh="${esc(mj.id)}"><img src="${imgVehiculo(mj.id)}" alt="" loading="lazy"><span>${esc(mj.n)} <small>${mj._pt} ${t("rank.pts")}</small></span></button>` : "<span></span>"}
      </div>`;
    }).join("")}</div>
    ${prem.length ? `<h3 class="seccion-titulo">${t("nac.prem")}</h3><div class="mini-lista">${prem.map((v, i) => `<button class="mini" style="--i:${i}" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span>${esc(v.n)} <small class="${slNeto(v, m) >= 0 ? "gana" : "pierde"}">${slNeto(v, m) >= 0 ? "+" : ""}${num(slNeto(v, m))} SL</small></span></button>`).join("")}</div>` : ""}
    <div class="lector-acciones"><a class="boton" href="#vehiculos" data-arbolde="${esc(f.p)}|${esc(f.cat)}"><svg><use href="#i-arbol"/></svg>${t("nac.verarbol")}</a></div>
    <p class="pen-nota">${t("nac.nota")}</p>
    <div class="mbr-cont"></div>`;
  const C = await cargarCalc();
  const mc = $(".mbr-cont", cont);
  if (mc) C.mapa(mc, f.cat);
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-arbolde]");
  if (!a) return;
  const [p, c] = a.dataset.arbolde.split("|");
  Veh.f.cat = c; Veh.f.naciones = [p]; Veh.f.vista = "arbol"; Arbol.nacion = p;
  if (Veh.montado) setTimeout(() => Veh.sincronizar(), 200);
});

/* ====================================================================== */
/* MIS DATOS: exportar e importar (favoritos, planificador, notas…)       */
/* ====================================================================== */
const misClaves = () => Object.keys(localStorage).filter((k) => k.startsWith("wtr-") && !k.startsWith("wtr-sim-tierra"));
async function codigoDatos() {
  const datos = Object.fromEntries(misClaves().map((k) => [k, localStorage.getItem(k)]));
  const txt = JSON.stringify({ v: 1, d: datos });
  if ("CompressionStream" in window) {
    const buf = await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
    return "SWT1:" + btoa(String.fromCharCode(...new Uint8Array(buf)));
  }
  return "SWT0:" + btoa(unescape(encodeURIComponent(txt)));
}
async function leerCodigo(cod) {
  cod = cod.trim();
  let txt;
  if (cod.startsWith("SWT1:")) {
    const bin = Uint8Array.from(atob(cod.slice(5)), (c) => c.charCodeAt(0));
    txt = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  } else if (cod.startsWith("SWT0:")) txt = decodeURIComponent(escape(atob(cod.slice(5))));
  else txt = cod;
  const o = JSON.parse(txt);
  if (!o || typeof o.d !== "object") throw new Error("formato");
  return o.d;
}
Her.pintarDatos = function (cont) {
  const n = (k, def) => { const x = leer(k, def); return Array.isArray(x) ? x.length : Object.keys(x || {}).length; };
  cont.innerHTML = `<p class="nov-nota">${t("datos.sub")}</p>
    <div class="inv-totales nac-tot">
      <div><small>${t("datos.favs")}</small><b>${n("favoritos", [])}</b></div>
      <div><small>${t("datos.inv")}</small><b>${n("investigados", [])}</b></div>
      <div><small>${t("datos.plan")}</small><b>${n("plan", [])}</b></div>
      <div><small>${t("datos.notas")}</small><b>${n("notas", {})}</b></div>
      <div><small>${t("datos.garaje")}</small><b>${n("garaje", [])}</b></div>
    </div>
    <h3 class="seccion-titulo">${t("datos.exportar")}</h3>
    <div class="lector-acciones"><button class="boton primario" data-datos="archivo"><svg><use href="#i-descargar"/></svg>${t("datos.archivo")}</button><button class="boton" data-datos="copiar"><svg><use href="#i-copiar"/></svg>${t("datos.copiar")}</button></div>
    <h3 class="seccion-titulo">${t("datos.importar")}</h3>
    <textarea class="datos-codigo" rows="3" placeholder="${esc(t("datos.pega"))}"></textarea>
    <div class="lector-acciones"><button class="boton" data-datos="pegar">${t("datos.usarcodigo")}</button><label class="boton"><svg><use href="#i-descargar"/></svg>${t("datos.abrir")}<input type="file" accept=".json,.txt" hidden data-datosarchivo></label></div>
    ${Object.keys(Notas.datos).length ? `<h3 class="seccion-titulo">${t("datos.misnotas")}</h3><ul class="ofertas">${Object.entries(Notas.datos).map(([id, x], i) => { const v = D.porId.get(id); return v ? `<li class="oferta" style="--i:${i}"><img class="datos-mini" src="${imgVehiculo(id)}" alt=""><span class="oferta-t"><button class="enlace" data-veh="${esc(id)}">${esc(v.n)}</button><small>${esc(x)}</small></span></li>` : ""; }).join("")}</ul>` : ""}
    <p class="pen-nota">${t("datos.nota")}</p>`;
};
async function importarDatos(d) {
  const ks = Object.keys(d).filter((k) => k.startsWith("wtr-"));
  if (!ks.length) throw new Error("vacío");
  if (!confirm(t("datos.confirmar", { n: ks.length }))) return;
  ks.forEach((k) => localStorage.setItem(k, d[k]));
  aviso(t("datos.importados"), { icono: "i-check", ms: 2500 });
  setTimeout(() => location.reload(), 900);
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-datos]");
  if (!b) return;
  try {
    if (b.dataset.datos === "archivo") {
      const txt = JSON.stringify({ v: 1, d: Object.fromEntries(misClaves().map((k) => [k, localStorage.getItem(k)])) }, null, 1);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" }));
      a.download = `spapewt-mis-datos-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } else if (b.dataset.datos === "copiar") {
      const cod = await codigoDatos();
      await navigator.clipboard.writeText(cod).catch(() => prompt(t("comp.copia"), cod));
      aviso(t("datos.copiado"), { icono: "i-copiar", ms: 2500 });
    } else if (b.dataset.datos === "pegar") {
      await importarDatos(await leerCodigo($(".datos-codigo").value));
    }
  } catch (err) { aviso(t("datos.error"), { icono: "i-x", ms: 3500 }); }
});
document.addEventListener("change", async (e) => {
  const inp = e.target.closest("[data-datosarchivo]");
  if (!inp || !inp.files[0]) return;
  try { await importarDatos(await leerCodigo(await inp.files[0].text())); } catch (err) { aviso(t("datos.error"), { icono: "i-x", ms: 3500 }); }
});

/* ====================================================================== */
/* DATOS EXTRA DE LA FICHA: modificaciones, tripulación, camuflajes y     */
/* comparación de versiones                                               */
/* ====================================================================== */
const nomL = (x, def = "") => (x ? (L === "es" ? x[0] || x[1] : x[1] || x[0]) : def);
const Garaje = { ids: new Set(leer("garaje", [])), uso: leer("garaje-uso", {}), partidas: leer("partidas", []), imp: null, ver: null, modo: 1, br: leer("garaje-br", 7.0), cargando: false };
const guardarGaraje = () => { guardar("garaje", [...Garaje.ids]); guardar("garaje-uso", Garaje.uso); if (typeof revisarGaraje === "function" && D.vehiculos.length) revisarGaraje(false).catch(() => {}); };
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-garaje]");
  if (!b) return;
  const id = b.dataset.garaje;
  if (Garaje.ids.has(id)) Garaje.ids.delete(id); else Garaje.ids.add(id);
  guardarGaraje();
  const on = Garaje.ids.has(id);
  b.classList.toggle("on", on);
  $("span", b).textContent = on ? t("gar.en") : t("gar.anadir");
});




/* ====================================================================== */
/* SECCIONES PLEGABLES: se ve el resumen y el detalle se abre al tocarlo  */
/* ====================================================================== */
const Pleg = { estado: leer("plegados", {}) };
const clavePleg = (prefijo, h) => `${prefijo}-${norm(h.textContent).replace(/[^a-z0-9]+/g, "-").slice(0, 28)}`;
function prepararPleg(sec, clave, abierta) {
  sec.classList.add("pleg"); sec.dataset.pleg = clave;
  const ab = Pleg.estado[clave] ?? abierta;
  sec.classList.toggle("cerrado", !ab);
  const h = sec.querySelector(":scope > .seccion-titulo");
  if (h) { h.tabIndex = 0; h.setAttribute("role", "button"); h.setAttribute("aria-expanded", String(ab)); }
}
/* Agrupa cada título (h3.seccion-titulo hijo directo) con lo que le sigue; «abiertas» son los títulos que empiezan abiertos */
function plegarSecciones(cont, prefijo, abiertas = []) {
  let sec = null;
  for (const el of [...cont.children]) {
    if (el.matches("h3.seccion-titulo")) {
      sec = document.createElement("section");
      el.before(sec); sec.appendChild(el);
      prepararPleg(sec, clavePleg(prefijo, el), abiertas.some((x) => el.textContent.trim().startsWith(x)));
    } else if (sec) sec.appendChild(el);
  }
}
/* Ficha: cada bloque (#ficha-…) se rellena solo; se pliega su contenido cuando tiene título */
const FICHA_ABIERTAS = new Set(["ficha-guia", "ficha-rank", "ficha-armamento", "ficha-notas"]);
function plegarFicha(raiz) {
  for (const b of raiz.querySelectorAll('.ficha > div[id^="ficha-"]')) {
    if (b.classList.contains("pleg")) continue;
    prepararPleg(b, `f-${b.id}`, FICHA_ABIERTAS.has(b.id));
  }
}
function alternarPleg(h) {
  const sec = h.parentElement;
  const ab = sec.classList.toggle("cerrado") === false;
  h.setAttribute("aria-expanded", String(ab));
  Pleg.estado[sec.dataset.pleg] = ab; guardar("plegados", Pleg.estado);
  if (ab) { revelar(sec); $$(".segmentos", sec).forEach(moverPastilla); }
}
document.addEventListener("click", (e) => { const h = e.target.closest(".pleg > .seccion-titulo"); if (h) alternarPleg(h); });
document.addEventListener("keydown", (e) => { const h = e.target.closest?.(".pleg > .seccion-titulo"); if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); alternarPleg(h); } });
/* Visor de repeticiones y panel en directo (repes.js + lector wtacrp/): solo se descargan al abrir su pestaña */
let promRepes = null;
const cargarRepes = () => (promRepes ||= import("./repes.js?v=20261219a").then((m) => m.instalar({ $, D, Garaje, aviso, cargarMapas, esc, guardar, leer, locale, num, t, get L() { return L; } })));
Her.pintarRepe = async (cont) => (await cargarRepes()).pintarRepe(cont);
Her.pintarDirecto = async (cont) => (await cargarRepes()).pintarDirecto(cont);
/* «Lo mío» va en mio.js y se descarga la primera vez que hace falta */
let promMio = null;
/* La Tienda va en tienda.js y se descarga la primera vez que hace falta */
let promTienda = null;
/* Precios del mercado (escaneos de trade.gaijin.net), con un índice por vehículo (el más barato si hay varios) */
let promPrecios = null;
const cargarPrecios = () => (promPrecios ||= cargarJSON("datos/mercado_precios.json").catch(() => null).then((P) => {
  if (P) {
    P.porId = new Map();
    for (const x of Object.values(P.v || {})) {
      // Serie corta compacta (últimos 95 días): primer día + un precio por día (null si ese día no hubo ventas)
      if (x.s0 && x.sp) {
        const t0 = Date.parse(`${x.s0}T12:00:00Z`);
        x.s = x.sp.map((p, i) => [new Date(t0 + i * 864e5).toISOString().slice(0, 10), p]).filter((q) => q[1] != null);
      }
    }
    for (const [hn, x] of Object.entries(P.v || {})) {
      if (!x.id || x.x || !x.h?.length) continue;
      const y = { ...x, hn }, ya = P.porId.get(x.id);
      if (!ya || y.h[y.h.length - 1][1] < ya.h[ya.h.length - 1][1]) P.porId.set(x.id, y);
    }
  }
  return P;
}));
const cargarTienda = () => (promTienda ||= import("./tienda.js?v=20261219a").then((m) => m.instalar({ D, cargarHistoria, diasEntre, hoyISO, ROMANOS, locale, plegarSecciones, Her, Rank, CATS_HER, aviso, bandera, brTxt, cargarJSON, cargarOfertas, cargarPrecios, chipsSel, guardar, leer, esc, fechaCorta, imgVehiculo, nacion, num, t, tipo, get L() { return L; } })));
const cargarMio = () => (promMio ||= import("./mio.js?v=20261219a").then((m) => m.instalar({ $, $$, CATS_HER, COLORES_IMG, D, Garaje, Her, METRICAS, MODOS_BR, ROMANOS, Rank, TIPO_RANK, aviso, bandera, brTxt, cargarImagen, cargarJSON, cargarMapas, chipsNac, chipsSel, compartir, cuentaAtras, dibujarImagen, enMio, esc, fondoImagen, guardar, guardarGaraje, htmlAlertasGaraje, imgDatamine, imgVehiculo, investigado, leer, locale, nacion, nomL, norm, num, silueta, t, textoAjustado, tipo, get L() { return L; } })));
/* Guía «Cómo usar» (docs/guia.js, se descarga solo al abrirla) */
const Guia = { datos: null, q: "" };
async function pintarGuia_() {
  const cont = $("#guia-cont");
  if (!cont) return;
  if (!Guia.datos) {
    cont.innerHTML = `<div class="esqueleto" style="height:220px;border-radius:16px"></div>`;
    Guia.datos = (await import("./guia.js?v=20261219a")).GUIA;
    const b = $("#guia-buscar");
    b.addEventListener("input", () => { clearTimeout(Guia._t); Guia._t = setTimeout(() => { Guia.q = norm(b.value.trim()); pintarGuia_(); }, 150); });
  }
  const q = Guia.q;
  const secs = (Guia.datos[L] || EXTRA[L]?.GUIA || Guia.datos.en).map((g) => ({ ...g, items: q ? g.items.filter(([a, b]) => norm(`${a} ${b} ${g.titulo}`).includes(q)) : g.items })).filter((g) => g.items.length);
  const marca = (x) => { const e = esc(x); if (!q) return e; const n = norm(e), i = n.indexOf(q); return i < 0 || n.length !== e.length ? e : `${e.slice(0, i)}<mark>${e.slice(i, i + q.length)}</mark>${e.slice(i + q.length)}`; };
  cont.innerHTML = `${q ? "" : `<div class="chips guia-indice">${secs.map((g, i) => `<button class="chip" style="--i:${i}" data-guia-ir="${g.id}"><svg><use href="#${g.icono}"/></svg>${esc(g.titulo)}</button>`).join("")}</div>`}
    ${secs.length ? secs.map((g, i) => `<section class="guia-sec" id="guia-${g.id}" style="--i:${i}"><h3 class="seccion-titulo"><svg><use href="#${g.icono}"/></svg>${esc(g.titulo)}</h3>
      <p class="guia-intro">${esc(g.intro)}</p>
      <dl class="guia-lista">${g.items.map(([a, b], j) => `<div style="--i:${j}"><dt>${marca(a)}</dt><dd>${marca(b)}</dd></div>`).join("")}</dl>
      ${g.ir ? `<a class="boton" href="${g.ir}"><svg><use href="#i-flecha"/></svg>${t("ayuda.ir", { s: esc(g.titulo) })}</a>` : ""}</section>`).join("") : `<p class="mods-sub">${t("ayuda.nada")}</p>`}`;
  for (const sec of $$(".guia-sec", cont)) prepararPleg(sec, sec.id, !!q || sec.id === "guia-empezar");
  revelar(cont);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-guia-ir]");
  if (!b) return;
  const sec = $(`#guia-${b.dataset.guiaIr}`);
  if (!sec) return;
  if (sec.classList.contains("cerrado")) alternarPleg($(":scope > .seccion-titulo", sec));
  sec.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "start" });
});

/* ====================================================================== */
/* NOVEDADES DE TU GARAJE: cambios de BR, ofertas y BR previstos          */
/* ====================================================================== */
const AlG = { lista: [], nuevas: 0 };
const vigilados = () => new Set([...Garaje.ids, ...Veh.favoritos]);
async function revisarGaraje(conAviso = true) {
  await cargarPrevistos();
  const ids = [...vigilados()].filter((id) => D.porId.has(id));
  let foto = leer("garaje-foto", null);
  const vistas = new Set(leer("garaje-vistas", []));
  if (!foto) { foto = {}; for (const id of ids) foto[id] = D.porId.get(id).br; guardar("garaje-foto", foto); }
  const O = await cargarOfertas();
  const hoy = new Date().toISOString().slice(0, 10);
  const lista = [];
  for (const id of ids) {
    const v = D.porId.get(id), antes = foto[id];
    if (!antes) { foto[id] = v.br; continue; } // recién añadido: se vigila a partir de ahora
    if (v.br.some((b, i) => b != null && antes[i] != null && Math.abs(b - antes[i]) > 0.05)) lista.push({ tipo: "br", id, clave: `br-${id}-${v.br.join("/")}`, antes });
    const f = Nov.porVeh.get(id);
    if (f && Nov.estadoPrevisto(f) === "pendiente") lista.push({ tipo: "previsto", id, clave: `prev-${id}-${Nov.previstos?.fecha}`, f });
    const ev = Nov.ofertas.get(id);
    if (ev) lista.push({ tipo: "evento", id, clave: `ev-${id}-${ev.id}`, ev });
    for (const [nid, o] of Object.entries(O.o || {})) if (o.f >= hoy && (o.v || []).includes(id) && !ev) lista.push({ tipo: "oferta", id, clave: `of-${id}-${nid}`, o, nid });
  }
  guardar("garaje-foto", foto);
  // Precios vigilados: ha bajado un 5 % o más desde el escaneo anterior, o está a buen precio
  const vigP = leer("precio-vigila", []);
  if (vigP.length) {
    const P = await cargarPrecios();
    for (const id of vigP) {
      const x = P?.porId?.get(id);
      if (!x || !D.porId.has(id)) continue;
      const ult = x.h[x.h.length - 1], ant = x.h.length > 1 ? x.h[x.h.length - 2] : null;
      const cam = ant?.[1] && ult[1] ? ult[1] / ant[1] - 1 : 0;
      if (cam <= -0.05 || x.vd === "bueno") lista.push({ tipo: "precio", id, clave: `pm-${id}-${ult[0]}`, x, cam, ant });
    }
  }
  const cambio = lista.map((x) => x.clave).join() !== AlG.lista.map((x) => x.clave).join();
  AlG.lista = lista;
  const nuevas = lista.filter((x) => !vistas.has(x.clave));
  AlG.nuevas = nuevas.length;
  pintarBurbujaHer();
  if (cambio && enMio("garaje")) Her.mostrar();
  if (conAviso && nuevas.length) {
    aviso(t(nuevas.length === 1 ? "ag.aviso1" : "ag.aviso", { n: nuevas.length }), { icono: "i-campana", accion: { texto: t("ag.ver"), fn: () => { location.hash = "#mio/garaje"; } }, ms: 9000 });
    const ya = new Set(leer("garaje-notif", []));
    const sin = nuevas.filter((x) => !ya.has(x.clave));
    if (sin.length) {
      notificar(t("ag.titulo"), sin.slice(0, 4).map((x) => `${D.porId.get(x.id).n}: ${textoAlerta(x, true)}`).join(" · ").slice(0, 180), "#mio/garaje");
      guardar("garaje-notif", [...ya, ...sin.map((x) => x.clave)].slice(-400));
    }
  }
}
function textoAlerta(x, plano = false) {
  const v = D.porId.get(x.id), b = (h) => (plano ? h.replace(/<[^>]+>/g, "") : h);
  if (x.tipo === "br") return b(MODOS_BR.map((m, i) => (x.antes[i] != null && v.br[i] != null && Math.abs(x.antes[i] - v.br[i]) > 0.05 ? `${m} ${brTxt(x.antes[i])} → <b>${brTxt(v.br[i])}</b>` : "")).filter(Boolean).join(" · "));
  if (x.tipo === "previsto") return b(`${t("ag.previsto")}: ${[["AB", x.f.ab], ["RB", x.f.rb], ["SB", x.f.sb]].filter(([, y]) => y).map(([m, y]) => `${m} ${brTxt(y[0])} → <b>${brTxt(y[1])}</b>`).join(" · ")}`);
  if (x.tipo === "precio") {
    const ult = x.x.h[x.x.h.length - 1];
    const precio = `${new Intl.NumberFormat(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(ult[1])} GJN`;
    return b(`${t("ag.mercado")}: <b>${precio}</b>${x.cam <= -0.05 ? ` · ▼ ${Math.round(-x.cam * 100)} % ${t("ag.desde", { f: fechaCorta(x.ant[0]) })}` : ""}${x.x.vd === "bueno" ? ` · ${t("tnd.vd.bueno")}` : ""}`);
  }
  if (x.tipo === "evento") return b(`${esc(titEvento(x.ev))} · ${t("ag.hasta", { f: new Date(x.ev.fin).toLocaleDateString(locale(), { day: "numeric", month: "short" }) })}`);
  return b(`${esc((L === "es" && x.o.te) || x.o.t)}${x.o.d ? ` · <b>−${x.o.d} %</b>` : ""} · ${t("ag.hasta", { f: new Date(x.o.f + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "short" }) })}`);
}
function htmlAlertasGaraje() {
  if (!AlG.lista.length) return "";
  const vistas = new Set(leer("garaje-vistas", []));
  const ico = { br: "i-flecha", previsto: "i-reloj", evento: "i-campana", oferta: "i-campana", precio: "i-campana" };
  const orden = { br: 0, previsto: 1, precio: 2, evento: 3, oferta: 4 };
  return `<h3 class="seccion-titulo">${t("ag.titulo")} ${AlG.nuevas ? `<span class="burbuja">${AlG.nuevas}</span>` : ""}</h3>
    <ul class="ag-lista">${[...AlG.lista].sort((a, b) => vistas.has(a.clave) - vistas.has(b.clave) || orden[a.tipo] - orden[b.tipo]).map((x, i) => { const v = D.porId.get(x.id); return `<li class="ag ag-${x.tipo} ${vistas.has(x.clave) ? "" : "nueva"}" style="--i:${i % 20}"><button class="gar-img" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"></button><span class="ag-t"><b><svg><use href="#${ico[x.tipo]}"/></svg>${esc(v.n)} <small>${t(`ag.t.${x.tipo}`)}</small></b><small>${textoAlerta(x)}</small></span>${x.tipo === "precio" ? `<a class="boton" href="https://trade.gaijin.net/market/1067/${encodeURIComponent(x.x.hn)}" target="_blank" rel="noopener">${t("tnd.f.vermercado")}</a>` : x.tipo === "oferta" ? `<button class="boton" data-noticia="${esc(x.nid)}">${t("ag.leer")}</button>` : x.tipo === "evento" ? `<button class="boton" data-noticia="${esc(x.ev.id)}">${t("ag.leer")}</button>` : ""}</li>`; }).join("")}</ul>
    ${AlG.nuevas ? `<div class="lector-acciones"><button class="boton" data-ag="vistas"><svg><use href="#i-check"/></svg>${t("ag.marcar")}</button></div>` : ""}
    <p class="pen-nota">${t("ag.nota")}</p>`;
}
function pintarBurbujaHer() {
  const a = $('.nav a[data-vista="mio"]');
  if (!a) return;
  let b = $(".nav-burbuja", a);
  if (!AlG.nuevas) { b?.remove(); return; }
  if (!b) { b = document.createElement("i"); b.className = "nav-burbuja"; a.appendChild(b); }
  b.textContent = AlG.nuevas;
}
document.addEventListener("click", (e) => {
  if (!e.target.closest('[data-ag="vistas"]')) return;
  const vistas = new Set(leer("garaje-vistas", []));
  const foto = leer("garaje-foto", {});
  for (const x of AlG.lista) { vistas.add(x.clave); if (x.tipo === "br") foto[x.id] = D.porId.get(x.id).br; }
  guardar("garaje-vistas", [...vistas].slice(-600)); guardar("garaje-foto", foto);
  revisarGaraje(false).then(() => Her.mostrar());
});

/* ====================================================================== */
/* TENDENCIAS DE BR POR NACIÓN                                            */
/* ====================================================================== */
const COLOR_NAC = { usa: "#5aa9ff", germany: "#9aa3ad", ussr: "#e23b4b", britain: "#2b7de9", japan: "#ff8fa3", china: "#f5c451", italy: "#3ddc97", france: "#7d8cff", sweden: "#ffd23f", israel: "#7fd6ff" };
Nov.tendCat = "tierra";
Nov.pintarTendencias = async function () {
  const cont = $("#nov-tendencias");
  if (!cont.innerHTML) cont.innerHTML = `<div class="esqueleto" style="height:300px;border-radius:18px"></div>`;
  const H = await cargarHistorial();
  const cats = { tierra: ["tierra"], aire: ["aviacion", "helicopteros"], naval: ["flota", "costera"] }[this.tendCat];
  const fechas = [...new Set(Object.values(H.v || {}).flatMap((pts) => pts.map((p) => p[0])))].filter((f) => f !== H.desde).sort();
  const serie = Object.fromEntries(PAISES.map((p) => [p, Object.fromEntries(fechas.map((f) => [f, { suma: 0, sube: 0, baja: 0 }]))]));
  for (const [id, pts] of Object.entries(H.v || {})) {
    const v = D.porId.get(id);
    if (!v || !cats.includes(v.c) || !serie[v.p]) continue;
    for (let i = 1; i < pts.length; i++) {
      const dlt = (pts[i][2] ?? 0) - (pts[i - 1][2] ?? 0);
      const s = serie[v.p][pts[i][0]];
      if (!s || Math.abs(dlt) < 0.05) continue;
      s.suma += dlt; if (dlt > 0) s.sube++; else s.baja++;
    }
  }
  const acum = Object.fromEntries(PAISES.map((p) => { let a = 0; return [p, fechas.map((f) => (a += serie[p][f].suma))]; }));
  const todos = Object.values(acum).flat();
  const lo = Math.min(0, ...todos), hi = Math.max(0.5, ...todos);
  const W = 680, Hh = 260, pl = 40, pr = 12, pt = 12, pb = 26;
  const X = (i) => pl + (fechas.length > 1 ? i / (fechas.length - 1) : 0) * (W - pl - pr);
  const Y = (x) => pt + (1 - (x - lo) / (hi - lo || 1)) * (Hh - pt - pb);
  const totales = PAISES.map((p) => ({ p, sube: fechas.reduce((a, f) => a + serie[p][f].sube, 0), baja: fechas.reduce((a, f) => a + serie[p][f].baja, 0), neto: acum[p][acum[p].length - 1] || 0 }))
    .sort((a, b) => b.neto - a.neto);
  const ticks = [lo, 0, hi].filter((x, i, a) => a.indexOf(x) === i);
  cont.innerHTML = `<div class="chips">${[["tierra", t("nov.cat.tierra")], ["aire", t("nov.cat.aire")], ["naval", t("nov.cat.naval")]].map(([k, x], i) => `<button class="chip ${this.tendCat === k ? "activo" : ""}" style="--i:${i}" data-tendcat="${k}">${x}</button>`).join("")}</div>
    <p class="nov-nota">${t("tend.sub", { d: fechaLarga(H.desde || "2025-05-22") })}</p>
    <div class="tend"><svg viewBox="0 0 ${W} ${Hh}" class="hist-svg" role="img">
      ${ticks.map((x) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(x)}" y2="${Y(x)}" class="hist-rejilla"/><text x="${pl - 6}" y="${Y(x) + 4}" class="hist-eje" text-anchor="end">${x > 0 ? "+" : ""}${num(Math.round(x * 10) / 10)}</text>`).join("")}
      ${fechas.length ? `<text x="${pl}" y="${Hh - 6}" class="hist-eje">${esc(new Date(fechas[0]).toLocaleDateString(locale(), { month: "short", year: "2-digit" }))}</text><text x="${W - pr}" y="${Hh - 6}" class="hist-eje" text-anchor="end">${esc(new Date(fechas[fechas.length - 1]).toLocaleDateString(locale(), { month: "short", year: "2-digit" }))}</text>` : ""}
      ${PAISES.map((p) => `<path d="${acum[p].map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(x).toFixed(1)}`).join("")}" class="cmun-linea tend-linea" style="stroke:${COLOR_NAC[p]}" pathLength="1"><title>${esc(nacion(p))}</title></path>`).join("")}
    </svg></div>
    <div class="tend-tabla">${totales.map((x, i) => `<div class="tend-fila" style="--i:${i}"><i style="background:${COLOR_NAC[x.p]}"></i>${bandera(x.p)}<span>${esc(nacion(x.p))}</span><b class="${x.neto > 0.05 ? "sube" : x.neto < -0.05 ? "baja" : ""}">${x.neto > 0 ? "+" : ""}${num(Math.round(x.neto * 10) / 10)}</b><small>▲ ${x.sube} · ▼ ${x.baja}</small></div>`).join("")}</div>
    <p class="pen-nota">${t("tend.nota")}</p>`;
  revelar(cont);
};
document.addEventListener("click", (e) => { const b = e.target.closest("[data-tendcat]"); if (b) { Nov.tendCat = b.dataset.tendcat; Nov.pintarTendencias(); } });

/* Planificador: requisitos para abrir cada rango */
async function htmlRangosPlan(lista) {
  const RG = await cargarRangos();
  const grupos = new Map();
  for (const x of lista) { const k = `${x.p}|${x.c}`; if (!grupos.has(k)) grupos.set(k, Math.max(...lista.filter((y) => y.p === x.p && y.c === x.c).map((y) => y.r))); }
  const filas = [];
  for (const [k, rmax] of grupos) {
    const [p, c] = k.split("|");
    const req = RG[p]?.[c] || [];
    for (let r = 2; r <= rmax; r++) {
      const need = req[r - 2];
      if (!need) continue;
      const tengo = D.vehiculos.filter((v) => v.p === p && v.c === c && v.r === r - 1 && investigado(v.id)).length;
      filas.push(`<li class="${tengo >= need ? "hecho" : ""}">${bandera(p)} ${esc(t(`cat.${c}`))} · ${t("nac.abre", { n: need, r: ROMANOS[r] })}: <b>${Math.min(tengo, need)}/${need}</b>${tengo >= need ? " ✓" : ""}</li>`);
    }
  }
  return filas.length ? `<h3 class="seccion-titulo">${t("plan.rangos")}</h3><ul class="plan-rangos">${filas.join("")}</ul>` : "";
}

/* ====================================================================== */
/* Búsqueda global (Ctrl+K)                                               */
/* ====================================================================== */
const paleta = $("#paleta");
let paletaSel = 0;
function abrirPaleta() {
  if (paleta.open) return;
  paleta.showModal();
  $("#paleta-texto").value = "";
  pintarPaleta("");
  setTimeout(() => $("#paleta-texto").focus(), 30);
}
function pintarPaleta(texto) {
  const q = norm(texto);
  const cont = $("#paleta-resultados");
  if (!q) { cont.innerHTML = `<div class="paleta-vacia">${t("paleta.ayuda")}</div>`; return; }
  const veh = D.vehiculos.filter((v) => !v.oc && v._q.includes(q)).sort((a, b) => (norm(a.n).startsWith(q) ? 0 : 1) - (norm(b.n).startsWith(q) ? 0 : 1) || a.n.length - b.n.length).slice(0, 8);
  const not = D.noticias.filter((n) => norm(`${n.titulo} ${n.titulo_es || ""}`).includes(q)).slice(0, 6);
  let i = 0;
  const html0 = (veh.length ? `<div class="paleta-grupo">${t("paleta.vehiculos")}</div>` + veh.map((v) => `<button class="paleta-item" style="--i:${i}" data-i="${i++}" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span class="t"><b>${esc(v.n)}</b><small>${esc(nacion(v.p))} · ${esc(tipo(v.st[0]))} · BR ${brTxt(v.br[1])}</small></span>${bandera(v.p)}</button>`).join("") : "")
    + (not.length ? `<div class="paleta-grupo">${t("paleta.noticias")}</div>` + not.map((n) => `<button class="paleta-item" style="--i:${i}" data-i="${i++}" data-noticia="${n.id}"><img src="${esc(n.imagen)}" alt="" loading="lazy" style="object-fit:cover"><span class="t"><b>${esc(tituloN(n))}</b><small>${esc(etiqueta(n.etiqueta))} · ${esc(diaRelativo(n.fecha))}</small></span><svg><use href="#i-flecha"/></svg></button>`).join("") : "")
    ;
  i = veh.length + not.length;
  const extra = resultadosExtra(q, i);
  cont.innerHTML = html0 + extra.html || `<div class="paleta-vacia">${t("paleta.nada", { q: esc(texto) })}</div>`;
  paletaSel = 0;
  marcarPaleta();
}
function marcarPaleta() { $$(".paleta-item", paleta).forEach((b) => b.classList.toggle("sel", Number(b.dataset.i) === paletaSel)); $(".paleta-item.sel", paleta)?.scrollIntoView({ block: "nearest" }); }
$("#paleta-texto").addEventListener("input", (e) => pintarPaleta(e.target.value));
$("#paleta-texto").addEventListener("keydown", (e) => {
  const n = $$(".paleta-item", paleta).length;
  if (e.key === "ArrowDown") { paletaSel = (paletaSel + 1) % Math.max(n, 1); marcarPaleta(); e.preventDefault(); }
  if (e.key === "ArrowUp") { paletaSel = (paletaSel - 1 + n) % Math.max(n, 1); marcarPaleta(); e.preventDefault(); }
  if (e.key === "Enter") { $(".paleta-item.sel", paleta)?.click(); e.preventDefault(); }
});
paleta.addEventListener("click", (e) => { if (e.target === paleta) paleta.close(); if (e.target.closest(".paleta-item")) paleta.close(); });
$("#abrir-busqueda").addEventListener("click", abrirPaleta);
document.addEventListener("keydown", (e) => {
  if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !e.target.closest("input, textarea, select"))) { e.preventDefault(); abrirPaleta(); }
});

/* ====================================================================== */
/* Idioma: textos fijos y cambio en caliente                              */
/* ====================================================================== */
function textosFijos() {
  document.documentElement.lang = L;
  const cod = $(".idioma-cod"); if (cod) cod.textContent = L.toUpperCase();
  $$("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  const rss = $("#rss-boton"); if (rss) rss.href = L === "es" ? "rss.xml" : "rss-en.xml";
  $$("[data-i18n-html]").forEach((el) => (el.innerHTML = t(el.dataset.i18nHtml)));
  $$("[data-i18n-ph]").forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
  $$("[data-i18n-title]").forEach((el) => (el.title = t(el.dataset.i18nTitle)));
  $$("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  // En inglés la noticia es la original
  const sub = $('[data-i18n="not.sub1"]');
  if (sub) sub.textContent = t("not.sub1");
  const meta = $('meta[name="description"]');
  if (meta) meta.content = t("titulo.pagina");
  if (D.vehiculos.length) $("#veh-version").textContent = D.versionVeh ? `v${D.versionVeh}` : "";
}
function pintarFechasBR() {
  const el = $("#veh-fechas");
  if (!el || !D.vehActualizado) return;
  const f = (x) => new Date(x).toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
  el.innerHTML = `<svg><use href="#i-reloj"/></svg>${t("br.fechas", { a: f(D.vehActualizado), p: D.vehProxima ? f(D.vehProxima) : "—" })}`;
}
function repintarTodo() {
  textosFijos();
  tituloVista();
  pintarHora();
  if (D.noticias.length) pintarNoticias();
  if (Veh.montado) { Veh.pintarSegmentos(); Veh.pintarFiltros(); Veh.aplicar(true); }
  if (D.proximos) pintarProximos();
  if (Nov.listo) Nov.mostrar();
  if (Her.montado) Her.mostrar();
  if (Mapas.montado) Her.repintar("mapas");
  pintarFechasBR();
  if (Sim.montado) Sim.pintar();
  if (Arm.montado && Arm.idx) Arm.pintar();
  Cmp.pintarBandeja();
  pintarBotonAvisos();
  if (Lu.montado) { Lu.pintarSegmentos(); Lu.pintar(); }
  requestAnimationFrame(() => { moverIndicador(); $$(".segmentos").forEach(moverPastilla); });
}
const menuIdioma = $("#idioma-menu"), botonIdioma = $("#cambiar-idioma");
function abrirMenuIdioma(abrir = menuIdioma.hidden) {
  menuIdioma.hidden = !abrir;
  botonIdioma.setAttribute("aria-expanded", abrir);
  if (abrir) {
    menuIdioma.innerHTML = IDIOMAS.map(([c, n]) => `<button role="menuitemradio" aria-checked="${c === L}" lang="${c}" data-idioma="${c}"><b>${c.toUpperCase()}</b>${n}</button>`).join("");
    $(`[data-idioma="${L}"]`, menuIdioma).focus();
  }
}
botonIdioma.addEventListener("click", (e) => { e.stopPropagation(); abrirMenuIdioma(); });
document.addEventListener("click", (e) => { if (!menuIdioma.hidden && !e.target.closest("#idioma-menu")) abrirMenuIdioma(false); });
menuIdioma.addEventListener("keydown", (e) => {
  const bs = $$("button", menuIdioma), i = bs.indexOf(document.activeElement);
  if (e.key === "Escape") { abrirMenuIdioma(false); botonIdioma.focus(); }
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); bs[(i + (e.key === "ArrowDown" ? 1 : bs.length - 1)) % bs.length].focus(); }
});
menuIdioma.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-idioma]");
  if (!b) return;
  abrirMenuIdioma(false);
  const nuevo = b.dataset.idioma;
  if (nuevo === L) return;
  try { await cargarIdioma(nuevo); } catch (err) { aviso(esc(t("not.fallo")), { icono: "i-traducir" }); return; }
  const aplicar = () => {
    L = nuevo;
    guardar("idioma", L);
    // Si hay una ventana abierta, se vuelve a pintar en el nuevo idioma
    if (modal.open) {
      const h = location.hash;
      if (h.startsWith("#noticia/") && lectorActual) { lectorActual.enOriginal = L !== "es"; pintarLector(false); if (lectorActual.art) pintarCuerpoArticulo(); }
      else if (h.startsWith("#vehiculo/")) abrirVehiculo(h.split("/")[1], false);
      else if (Gen.abierto) abrirGenerador();
      else if (h.startsWith("#comparar/")) abrirComparador();
      else if (h.startsWith("#estado")) abrirEstado();
      else if (h.startsWith("#resumen")) abrirResumen();
      else if (h.startsWith("#mapa/") && VMapa.m) pintarMapa(false);
      else if (h.startsWith("#lineup/")) abrirLineupCompartida(decodeURIComponent(h.slice(8)));
    }
    repintarTodo();
  };
  document.documentElement.classList.remove("cambiando-idioma");
  void document.documentElement.offsetWidth;
  document.documentElement.classList.add("cambiando-idioma");
  setTimeout(aplicar, reducido ? 0 : 200);
  setTimeout(() => document.documentElement.classList.remove("cambiando-idioma"), 600);
});
modal.addEventListener("close", () => { Gen.abierto = false; });

/* ====================================================================== */
/* Arranque                                                               */
/* ====================================================================== */
// Campos que van en vehiculos-detalle.json (partir_vehiculos.py). Mientras no llega, valen vacíos.
const VACIOS_DET = { rep: [], mul: [], ord: 0, col: 0 };
async function unirDetalle(pDet) {
  if (D.huellaVeh) {
    let det = await pDet;
    if (!det || det.huella !== D.huellaVeh || det.d?.length !== D.vehiculos.length) {
      // Partes de versiones distintas (se actualizó entre una descarga y otra): se pide la lista entera
      const todo = await cargarJSON("datos/vehiculos.json", false).catch(() => null);
      det = todo && { campos: VEH_CAMPOS_DET, d: todo.vehiculos.map((v) => VEH_CAMPOS_DET.map((k) => v[k])) };
    }
    if (det) {
      const campos = det.campos || VEH_CAMPOS_DET;
      D.vehiculos.forEach((v, i) => { const fila = det.d[i] || []; campos.forEach((k, j) => { if (fila[j] != null) v[k] = fila[j]; }); });
    }
  }
  D.vehiculos.forEach((v) => { for (const [k, x] of Object.entries(VACIOS_DET)) if (v[k] == null) v[k] = Array.isArray(x) ? [] : x; });
  Veh.det = true;
  Veh.esperasDet.forEach((r) => r()); Veh.esperasDet = [];
  // Solo se vuelve a pintar la lista si su orden o el árbol dependen del detalle: si no, las tarjetas (y sus fotos)
  // ya están bien y repintarlas retrasaría lo que se ve
  const usaDetalle = Veh.f && (Veh.f.vista === "arbol" || ["nuevo", "reparacion", "recompensa", "arbol", "rentable", "puntuacion"].includes(Veh.f.orden));
  if (Veh.montado && vistaActual === "vehiculos" && usaDetalle) Veh.aplicar();
}
/* Espera a la foto de la noticia destacada (como mucho 2,5 s) */
function fotoDestacada() {
  return new Promise((r) => {
    requestAnimationFrame(() => {
      const img = $("#noticias-destacada img");
      if (!img || img.complete) return r();
      img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true });
      setTimeout(r, 2500);
    });
  });
}
const VEH_CAMPOS_DET = ["rep", "mul", "fv", "xp", "rp", "tri", "nv", "ord", "col", "fs", "bl", "blt"];
(async function arrancar() {
  textosFijos();
  pintarBotonAvisos();
  $("#noticias-destacada").innerHTML = `<div class="esqueleto" style="height:340px;border-radius:20px;margin-bottom:26px"></div>`;
  $("#noticias-lista").innerHTML = `<div class="rejilla-noticias">${Array.from({ length: 6 }, () => `<div class="esqueleto" style="height:330px"></div>`).join("")}</div>`;
  $("#veh-lista").innerHTML = Array.from({ length: 12 }, () => `<div class="esqueleto" style="height:200px"></div>`).join("");
  irA();
  requestAnimationFrame(moverIndicador);

  const pNoticias = cargarNoticias(true);
  // Entrando por Noticias, la lista de vehículos (~190 KB) espera a que se vean las noticias y la foto destacada:
  // en el móvil competían por la conexión. En el resto de apartados se pide ya (index.html la adelanta).
  const esperaVeh = vistaActual === "noticias" ? pNoticias.then(fotoDestacada, () => {}) : Promise.resolve();
  // Primero la parte básica de la lista (tarjetas, filtros, búsqueda) y a la vez el detalle, que se une al llegar.
  // Si faltase alguna de las dos, se usa vehiculos.json entero como antes.
  const pDet = esperaVeh.then(() => cargarJSON("datos/vehiculos-detalle.json", false)).catch(() => null);
  const pVeh = esperaVeh.then(() => cargarJSON("datos/vehiculos-base.json", false)).catch(() => cargarJSON("datos/vehiculos.json", false)).then((d) => {
    D.vehiculos = d.vehiculos || [];
    D.huellaVeh = d.huella || null; // sin huella = vehiculos.json completo (ya trae el detalle)
    D.versionVeh = d.version;
    D.vehiculos.forEach((v) => { v.car ||= []; v.f ||= v.n; v.rep ||= []; v.mul ||= []; }); // el archivo no trae los campos vacíos
    D.vehiculos.forEach((v) => { v._q = norm(`${v.n} ${v.f} ${v.es || ""} ${v.id}`) + (v.brc ? " " + norm(v.brc.flatMap((g) => g.armas.map((a) => a.n)).join(" ")) : ""); D.porId.set(v.id, v); });
    Veh.maxEr = Math.max(...D.vehiculos.flatMap((v) => v.br.filter(Boolean).map(brAEr)));
    if (Veh.f.brMax > Veh.maxEr) Veh.f.brMax = Veh.maxEr;
    contar($("#veh-total"), D.vehiculos.filter((v) => !v.oc).length);
    $("#veh-version").textContent = d.version ? `v${d.version}` : "";
    D.vehActualizado = d.actualizado; D.vehProxima = d.proxima;
    Cmp.pintarBandeja();
    pintarFechasBR();
    Veh.listo = true;
    Veh.esperas.forEach((r) => r());
    if (vistaActual === "vehiculos") Veh.iniciar();
    unirDetalle(pDet);
  }).catch(() => { $("#veh-lista").innerHTML = `<div class="vacio"><p>${t("veh.error")}</p></div>`; });
  const pLu = vistaActual === "lineups" || /^#lineup\//.test(location.hash) ? cargarLineups() : null;
  // Próximos y eventos se piden ya, a la vez que la lista (antes iban uno detrás de otro)
  const pProx = cargarJSON("datos/proximos.json"), pEv = cargarJSON("datos/eventos.json");
  pProx.catch(() => {}); pEv.catch(() => {});
  await Promise.all([pNoticias, pVeh, pLu]);
  await cargarProximos(pProx);
  await Nov.cargar(pEv);
  Nov.listo = true;
  Nov.mostrar();
  if (vistaActual === "lineups") Lu.iniciar();
  if (vistaActual === "simulador") Sim.iniciar();
  if (vistaActual === "armamento") Arm.iniciar();
  if (vistaActual === "herramientas" || vistaActual === "mio" || vistaActual === "tienda") Her.iniciar();
  if (vistaActual === "mapas") Mapas.iniciar();
  marcarRed();
  setTimeout(() => { if (!modal.open) finEntradaFicha(); }, 1500); // el enlace no era de una ficha que exista
  const enReposo = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  enReposo(() => { cargarLineups(); cargarPrevistos(); cargarFicha(); }, { timeout: 4000 });
  setTimeout(() => Sim.avisoDiario(), 4000);
  setTimeout(() => revisarGaraje().catch(() => {}), 2500);
  setTimeout(() => enReposo(() => guardarSinConexion().catch(() => {}), { timeout: 8000 }), 6000);
})();
