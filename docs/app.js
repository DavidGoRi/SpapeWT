/* SpapeWT · lógica de la web (sin dependencias) */
import * as SIM from "./simulador.js?v=20261205c";
import { TEXTOS, NACIONES as NAC, TIPOS_EN, ETIQUETAS_ES, ROLES as ROLES_I18N, MODOS_EN } from "./i18n.js?v=20261205c";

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
let L = document.documentElement.lang === "en" ? "en" : "es";
const locale = () => (L === "es" ? "es-ES" : "en-GB");
const t = (k, vars) => {
  let s = TEXTOS[L][k] ?? TEXTOS.es[k] ?? k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll(`{${a}}`, b);
  return s;
};
const nacion = (p) => NAC[L][p] || p;
const tipo = (s) => (L === "en" ? TIPOS_EN[s] || s : s);
const etiqueta = (e) => (L === "es" ? ETIQUETAS_ES[e] || e : e);
const rol = (r) => ROLES_I18N[L][r] || r;
const modoNombre = (k) => (L === "en" ? MODOS_EN[k] : D.lineups?.modos?.[k]?.nombre) || k;
const tituloN = (n) => (L === "es" && n.titulo_es) || n.titulo;
const resumenN = (n) => (L === "es" && n.titulo_es ? n.resumen_es : n.resumen) || "";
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
const imgVehiculo = (id) => `https://static.encyclopedia.warthunder.com/images/${encodeURIComponent(id.toLowerCase())}.png`;

document.addEventListener("load", (e) => { if (e.target.tagName === "IMG") e.target.classList.add("cargada"); }, true);
document.addEventListener("error", (e) => {
  const img = e.target;
  if (img.tagName !== "IMG") return;
  if (img.dataset.alt && img.src !== img.dataset.alt) { img.src = img.dataset.alt; return; }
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

function moverPastilla(cont) {
  if (!cont) return;
  let p = $(".pastilla", cont);
  if (!p) { p = document.createElement("span"); p.className = "pastilla"; cont.prepend(p); }
  const a = $("button.activo", cont);
  if (!a) { p.style.width = "0"; return; }
  p.style.width = a.offsetWidth + "px";
  p.style.transform = `translateX(${a.offsetLeft - 4 + (cont.classList.contains("mini") ? 1 : 0)}px)`;
}
function segmentos(cont, opciones, actual, alCambiar) {
  cont.innerHTML = opciones.map(([v, txt, n]) => `<button role="tab" data-v="${esc(v)}" class="${String(v) === String(actual) ? "activo" : ""}">${txt}${n != null ? ` <span class="n">${num(n)}</span>` : ""}</button>`).join("");
  requestAnimationFrame(() => moverPastilla(cont));
  cont.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || b.classList.contains("activo")) return;
    $$("button", cont).forEach((x) => x.classList.toggle("activo", x === b));
    moverPastilla(cont);
    alCambiar(b.dataset.v);
  };
}
/* Marca las barras que se desplazan de lado para mostrar un degradado en el borde */
const BARRAS_DESPL = "#her-seg, #nov-seg, #prev-cats, #prev-estados, #par-cats, #arm-modo, #sim-modo, #arm-clases, #lu-modos, #veh-categorias, #noticias-etiquetas, #lu-naciones, #lu-variantes, #prox-filtros";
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
const VISTAS = ["noticias", "vehiculos", "armamento", "proximos", "lineups", "simulador", "mapas", "herramientas"];
let vistaActual = null;
function moverIndicador() {
  const a = $(".nav a.activo");
  const ind = $(".nav-indicador");
  if (!a || !ind) return;
  ind.style.width = a.offsetWidth + "px";
  ind.style.transform = `translateX(${a.offsetLeft}px)`;
}
function tituloVista() {
  const k = { noticias: "nav.noticias", vehiculos: "nav.vehiculos", proximos: "nav.proximos", lineups: "nav.lineups", simulador: "nav.simulador", armamento: "nav.armamento", herramientas: "nav.herramientas", mapas: "nav.mapas" }[vistaActual] || "nav.noticias";
  document.title = `${t(k)} · SpapeWT`;
}
function irA() {
  const [vista, param] = decodeURIComponent(location.hash.slice(1)).split("/");
  if (location.hash === "#herramientas/mapas") { history.replaceState(null, "", "#mapas"); return irA(); } // enlace antiguo
  const ruta = decodeURIComponent(location.hash.slice(1));
  const resto = ruta.slice(vista.length + 1);
  const ENMODAL = ["noticia", "vehiculo", "comparar", "lineup", "estado", "resumen", "mapa"];
  const v = VISTAS.includes(vista) ? vista : vista === "noticia" ? "noticias" : vista === "vehiculo" || vista === "comparar" ? "vehiculos" : vista === "lineup" ? "lineups" : vista === "estado" || vista === "resumen" ? vistaActual || "noticias" : vista === "mapa" ? vistaActual || "mapas" : "noticias";
  if (modal.open && !ENMODAL.includes(vista)) { hashAntesModal = null; cerrarModal(); }
  if (v !== vistaActual) {
    vistaActual = v;
    $$(".vista").forEach((s) => (s.hidden = s.dataset.vista !== v));
    $$(".nav a").forEach((a) => a.classList.toggle("activo", a.dataset.vista === v));
    moverIndicador();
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
    if (v === "mapas") Veh.esperar().then(() => Mapas.iniciar());
  } else if (v === "herramientas" && SEG_HER.includes(param) && param !== Her.seg) { Her.seg = param; Her.mostrar(); }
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
    const seg = ["parches", "eventos", "previstos", "tendencias"].includes(param) ? param : "proximos";
    if (seg !== Nov.seg || !param) { Nov.seg = seg; if (Nov.listo) Nov.mostrar(); }
  }
}
const esperarLineups = () => new Promise((r) => { const f = () => (D.lineups ? r() : setTimeout(f, 120)); f(); });
window.addEventListener("hashchange", irA);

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
const News = { etiqueta: "Todas", texto: "", vistoHasta: leer("visto", 0) };
const imagenGrande = (u) => u.replace(/_thumbs\/\d+x\d+\//, "").replace(/_\d+x\d+_[0-9a-f]{32}(\.\w+)$/, "$1");

function tarjetaNoticia(n, i) {
  const nueva = n.id > News.vistoHasta && News.vistoHasta > 0;
  return `<button class="noticia revela" style="--i:${i % 9}" data-id="${n.id}">
    <div class="noticia-img">${n.imagen ? `<img src="${esc(n.imagen)}" alt="" loading="lazy">` : ""}
      <span class="etiqueta" data-e="${esc(n.etiqueta)}">${esc(etiqueta(n.etiqueta))}</span>
      ${n.fijada ? `<span class="fijada" title="${esc(t("not.fijada"))}"><svg><use href="#i-pin"/></svg></span>` : ""}</div>
    <div class="noticia-cuerpo">
      <h3>${esc(tituloN(n))}</h3>
      ${resumenN(n) ? `<p>${esc(resumenN(n))}</p>` : ""}
      <div class="meta">${nueva ? `<span class="nuevo">${t("not.nuevo")}</span>` : ""}<span>${esc(diaRelativo(n.fecha))}</span>${n.comentarios ? `<span><svg><use href="#i-comentario"/></svg>${num(n.comentarios)}</span>` : ""}</div>
    </div></button>`;
}

function pintarNoticias(recientes = new Set()) {
  const lista = D.noticias.filter((n) => (News.etiqueta === "Todas" || n.etiqueta === News.etiqueta)
    && (!News.texto || norm(`${n.titulo} ${n.resumen} ${n.titulo_es || ""} ${n.resumen_es || ""}`).includes(News.texto)));
  const cuenta = {};
  D.noticias.forEach((n) => (cuenta[n.etiqueta] = (cuenta[n.etiqueta] || 0) + 1));
  const etqs = ["Todas", ...Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])];
  $("#noticias-etiquetas").innerHTML = etqs.map((e, i) => `<button class="chip ${e === News.etiqueta ? "activo" : ""}" style="--i:${i}" data-e="${esc(e)}">${e === "Todas" ? t("not.todas") : esc(etiqueta(e))} <span class="n">${e === "Todas" ? D.noticias.length : cuenta[e]}</span></button>`).join("");

  const [primera, ...resto] = lista;
  const dest = $("#noticias-destacada");
  if (!primera) {
    dest.innerHTML = `<div class="vacio"><svg><use href="#i-radar"/></svg><p>${t("not.vacio")}</p></div>`;
    $("#noticias-lista").innerHTML = "";
    return;
  }
  const nueva = primera.id > News.vistoHasta && News.vistoHasta > 0;
  dest.innerHTML = `<article class="destacada revela ${recientes.has(primera.id) ? "recien" : ""}" data-id="${primera.id}" tabindex="0">
    <div class="destacada-img">${primera.imagen ? `<img src="${esc(imagenGrande(primera.imagen))}" data-alt="${esc(primera.imagen)}" alt="">` : ""}</div>
    <div class="destacada-texto">
      <div class="meta"><span class="etiqueta" data-e="${esc(primera.etiqueta)}">${esc(etiqueta(primera.etiqueta))}</span>${nueva ? `<span class="nuevo">${t("not.nuevo")}</span>` : ""}<span>${esc(diaRelativo(primera.fecha))}</span></div>
      <h2>${esc(tituloN(primera))}</h2>
      <p>${esc(resumenN(primera))}</p>
      <span class="leer">${t("not.leer")} <svg><use href="#i-flecha"/></svg></span>
    </div></article>`;
  $("#noticias-lista").innerHTML = resto.map((n, i) => tarjetaNoticia(n, i)).join("");
  recientes.forEach((id) => $(`.noticia[data-id="${id}"]`)?.classList.add("recien"));
  revelar($("#vista-noticias"));
}

$("#noticias-etiquetas").addEventListener("click", (e) => {
  const c = e.target.closest(".chip");
  if (!c) return;
  News.etiqueta = c.dataset.e;
  pintarNoticias();
});
$("#noticias-buscar").addEventListener("input", (e) => { News.texto = norm(e.target.value); pintarNoticias(); });
$("#vista-noticias").addEventListener("click", (e) => {
  const c = e.target.closest("[data-id]");
  if (c) abrirNoticia(Number(c.dataset.id));
});
$("#vista-noticias").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches(".destacada")) abrirNoticia(Number(e.target.dataset.id));
});

let lectorActual = null; // { n, art, enOriginal }
async function abrirNoticia(id, conHash = true) {
  // Con un enlace directo, la noticia se abre cuando ya se han cargado las noticias
  for (let i = 0; i < 60 && !D.noticias.length; i++) await new Promise((r) => setTimeout(r, 150));
  let n = D.noticias.find((x) => String(x.id) === String(id));
  if (!n) {
    const p = D.proximos?.vehiculos.find((x) => String(x.noticia) === String(id));
    if (!p) return;
    n = { id, titulo: p.titulo, titulo_es: p.titulo_es, url: p.url, imagen: p.miniatura, etiqueta: "Development", fecha: p.fecha };
  }
  lectorActual = { n, art: null, enOriginal: L === "en" };
  pintarLector(true, conHash);
  if (!conHash && hashAntesModal == null) hashAntesModal = "#noticias";
  try {
    lectorActual.art = await cargarJSON(`datos/articulos/${id}.json`, false);
    if (String(lectorActual?.n.id) === String(id)) pintarCuerpoArticulo();
  } catch (err) {
    const cont = $("#articulo");
    if (cont) cont.innerHTML = `<p>${t("not.fallo")} <a href="${esc(n.url)}" target="_blank" rel="noopener">${t("not.abrela")}</a>.</p>`;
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
  try { datos = await cargarJSON("datos/noticias.json"); } catch (e) {
    if (inicial) $("#noticias-hora").textContent = t("not.error");
    return;
  }
  const antes = new Set(D.noticias.map((n) => n.id));
  const traducidasAntes = D.noticias.filter((n) => n.titulo_es).length;
  D.noticias = datos.noticias || [];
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
function pintarHora() {
  if (!D.actualizado) return;
  $("#noticias-hora").textContent = t("not.comprobado", { t: haceCuanto(D.actualizado) });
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
  segmentos($("#veh-vista"), [["rejilla", '<svg><use href="#i-rejilla"/></svg>'], ["lista", '<svg><use href="#i-lista"/></svg>'], ["arbol", '<svg><use href="#i-arbol"/></svg>']], f.vista, (v) => {
    f.vista = v; $("#veh-lista").classList.toggle("lista", v === "lista"); $("#veh-lista").classList.toggle("en-arbol", v === "arbol"); this.aplicar(true);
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
    <div class="vehiculo-img">${silueta(v.c)}<img src="${imgVehiculo(v.id)}" alt="" loading="lazy">${v.cb ? `<span class="vehiculo-cambio" title="${esc(t("br.cambio"))}">${flechaCambio(v)}</span>` : ""}</div>
    <span class="vehiculo-fav ${fav ? "on" : ""}" data-id="${esc(v.id)}" role="button" aria-label="★"><svg><use href="#i-estrella"/></svg></span>
    <div class="vehiculo-cuerpo">
      <div class="vehiculo-nombre">${bandera(v.p)}<span title="${esc(v.f)}">${esc(v.n)}</span></div>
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
const cargarArmamento = () => (promArmamento ||= cargarJSON("datos/armamento.json", false).catch(() => ({ n: [], v: {} })));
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
    const A = { n: {}, i: {}, o: {}, v: {} };
    for (const x of partes) { Object.assign(A.n, x.n); Object.assign(A.i, x.i); Object.assign(A.o, x.o); Object.assign(A.v, x.v); }
    return A;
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
async function pintarArmamento(v) {
  const A = await cargarArmamentoDe([v.id]);
  const cont = $(`#ficha-armamento[data-id="${CSS.escape(v.id)}"]`);
  if (!cont) return;
  const r = A.v[v.id];
  const nom = (i) => (i === -1 ? t("arm.deposito") : (A.n[i] || ["?", "?"])[L === "es" ? 1 : 0]);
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
      return `<div class="arm-ficha" style="--i:${k % 12}"><div class="arm-ficha-cab">${ico ? `<img src="https://static.encyclopedia.warthunder.com/gui_skin/${encodeURIComponent(ico)}.png" alt="" loading="lazy">` : ""}<div><b>${esc(nom(i))}</b><small>${esc(L === "en" ? nombreEn : "")}</small></div></div><dl>${stats.map(([h, v]) => `<div><dt>${esc(trStat(h))}</dt><dd>${esc(trValor(v))}</dd></div>`).join("")}</dl></div>`;
    }).join("")}</div></div>`);
  }
  cont.innerHTML = `<h3 class="seccion-titulo">${t("arm.titulo")}</h3>${partes.join("") || `<p class="arm-vacio">${t("arm.sin")}</p>`}`;
  $("[data-mas]", cont)?.addEventListener("click", (e) => {
    $$(".arm-carga.oculta", cont).forEach((x) => x.classList.remove("oculta"));
    e.currentTarget.remove();
  });
}
function abrirVehiculo(id, conHash = true) {
  const v = D.porId.get(id);
  if (!v) return;
  const tinte = { premium: "var(--premium)", escuadron: "var(--escuadron)", evento: "var(--evento)" }[v.o] || "var(--acento)";
  const datos = [];
  datos.push([t("d.nacion"), `${esc(nacion(v.p))}${v.op && v.op !== v.p ? ` (${t("d.de", { p: esc(nacion(v.op)) })})` : ""}`]);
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
      <div class="ficha-img">${silueta(v.c)}<img src="${imgVehiculo(v.id)}" alt="${esc(v.n)}"></div>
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
    <div id="ficha-calc" data-id="${esc(v.id)}"></div>
    <div id="ficha-mods" data-id="${esc(v.id)}"></div>
    <div id="ficha-tripu" data-id="${esc(v.id)}"></div>
    <div id="ficha-camos" data-id="${esc(v.id)}"></div>
    <div id="ficha-versiones" data-id="${esc(v.id)}"></div>
    <div id="ficha-armamento" data-id="${esc(v.id)}"><h3 class="seccion-titulo">${t("arm.titulo")}</h3><div class="esqueleto" style="height:90px;border-radius:12px"></div></div>
    ${enLineups.length ? `<h3 class="seccion-titulo">${t("d.enlineups")}</h3><div class="chips">${enLineups.map((l, i) => `<button class="chip" style="--i:${i}" data-lineup="${esc(l.id)}">${bandera(l.nacion)}${esc(luTexto(l, "titulo"))}</button>`).join("")}</div>` : ""}
    <div class="lector-acciones"><button class="boton" data-lineups-veh="${esc(v.id)}"><svg><use href="#i-capas"/></svg>${t("d.verlineups")}</button></div>
    ${parecidos.length ? `<h3 class="seccion-titulo">${t("d.parecidos", { p: esc(nacion(v.p)) })}</h3><div class="mini-lista">${parecidos.map((x, i) => `<button class="mini" style="--i:${i}" data-veh="${esc(x.id)}"><img src="${imgVehiculo(x.id)}" alt="" loading="lazy"><span>${esc(x.n)} <small>${brTxt(x.br[1])}</small></span></button>`).join("")}</div>` : ""}
  </div>`, { hash: conHash ? `#vehiculo/${v.id}` : undefined });
  if (!conHash && hashAntesModal == null) hashAntesModal = "#vehiculos";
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
  pintarExtrasFicha(v);
  $("#ficha-fav").onclick = (e) => {
    if (Veh.favoritos.has(v.id)) Veh.favoritos.delete(v.id); else Veh.favoritos.add(v.id);
    guardar("favoritos", [...Veh.favoritos]);
    const on = Veh.favoritos.has(v.id);
    $("svg", e.currentTarget).style.fill = on ? "currentColor" : "none";
    $("span", e.currentTarget).textContent = on ? t("d.enfav") : t("d.addfav");
    $$(`.vehiculo-fav[data-id="${CSS.escape(v.id)}"]`).forEach((x) => x.classList.toggle("on", on));
  };
}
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
async function cargarProximos() {
  const antes = new Set((D.proximos?.vehiculos || []).map((p) => p.clave));
  try { D.proximos = await cargarJSON("datos/proximos.json"); } catch (e) { D.proximos = { vehiculos: [] }; }
  if (antes.size) for (const p of D.proximos.vehiculos.filter((x) => !antes.has(x.clave) && x.estado !== "en_juego")) notificar(t("av.nuevovehiculo", { n: p.nombre }), (L === "es" && p.resumen_es) || p.resumen || "", "#proximos");
  pintarProximos();
}
function pintarProximos() {
  const todos = D.proximos?.vehiculos || [];
  const pend = todos.filter((p) => p.estado !== "en_juego");
  const disp = todos.filter((p) => p.estado === "en_juego");
  const naciones = [...new Set(pend.map((p) => p.nacion))];
  const corte = D.proximos?.ultima_actualizacion_mayor;
  $("#prox-estadisticas").innerHTML = [
    [t("prox.anunciados"), pend.length, true],
    [t("prox.naciones"), naciones.length, true],
    [t("prox.wip"), pend.filter((p) => p.estado === "wip").length, true],
    [t("prox.ultima"), corte ? new Date(corte + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "short" }) : "—", false],
  ].map(([a, v, n], i) => `<div class="estadistica revela" style="--i:${i}"><small>${a}</small><b ${n ? `data-contar="${v}"` : ""}>${n ? 0 : esc(v)}</b></div>`).join("");
  setTimeout(() => $$("#prox-estadisticas [data-contar]").forEach((b) => contar(b, Number(b.dataset.contar))), 200);
  const ops = [["todos", t("prox.todos"), pend.length], ...naciones.map((p) => [p, nacion(p), pend.filter((x) => x.nacion === p).length])];
  $("#prox-filtros").innerHTML = ops.map(([k, x, n], i) => `<button class="chip ${Prox.filtro === k ? "activo" : ""}" style="--i:${i}" data-k="${esc(k)}">${k !== "todos" ? bandera(k) : ""}${esc(x)} <span class="n">${n}</span></button>`).join("");
  const lista = pend.filter((p) => Prox.filtro === "todos" || p.nacion === Prox.filtro);
  $("#prox-lista").innerHTML = lista.length ? lista.map((p, i) => tarjetaAnuncio(p, i)).join("") : `<div class="vacio"><svg><use href="#i-radar"/></svg><p>${t("prox.vacio")}</p></div>`;
  $("#prox-disponibles").innerHTML = disp.length ? `<h3 class="seccion-titulo">${t("prox.disponibles")}</h3><div class="linea-tiempo">${disp.map((p, i) => tarjetaAnuncio(p, i)).join("")}</div>` : "";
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
      <div class="meta">${bandera(p.nacion)}<span>${esc(nacion(p.nacion))}</span><span class="pildora">${t("prox.rango", { r: ROMANOS[p.rango] || "?" })}</span><span>${esc(tipoTxt)}</span><span class="estado ${p.estado}">${t(`estado.${p.estado}`)}</span>${p.evento ? `<span class="pildora evento">${t("prox.evento")}</span>` : ""}</div>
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
$("#prox-filtros").addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (c) { Prox.filtro = c.dataset.k; pintarProximos(); } });
document.addEventListener("click", (e) => { const b = e.target.closest("[data-noticia]"); if (b) abrirNoticia(Number(b.dataset.noticia)); });

/* ====================================================================== */
/* LINEUPS                                                                */
/* ====================================================================== */
const luTexto = (l, k) => (l.auto ? textoAuto(l)[k] : (L === "en" && l.en?.[k]) || l[k]);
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
  const C = CONSEJO[L];
  const consejos = [C.mejor.replace("{x}", mejor)];
  const naval = l.modo.startsWith("naval");
  for (const r of ["explorador", "cazacarros", "antiaereo", "aire", "heli", "caza", "ataque", "bombardero"]) {
    const x = vs.find((y, k) => y.rol === r && k > 0);
    if (x && C[r] && consejos.length < 4) consejos.push(C[r].replace("{x}", x.v.n));
  }
  if (naval && vs[1]) consejos.push(C.naval.replace("{x}", vs[0].v.n));
  if (prem.length) consejos.push(C.premium.replace("{x}", prem.slice(0, 3).join(", ")));
  l._txt = { L, titulo: VAR_TITULO[L][l.var].replace("{b}", mejor), estilo: VAR_TXT[L][l.var], descripcion: desc, consejos };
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
  if (!D.lineups || !D.vehiculos.length) return;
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
  $("#lu-variantes").innerHTML = [["todas", t("lu.todas")], ["recomendadas", "★ " + t("lu.recomendadas")], ...vars.map((k) => [k, VAR_TXT[L][k]])]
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
Arm.construir = async function () {
  if (this.idx) return this.idx;
  const A = await cargarArmamento();
  const nom = (i) => (i === -1 ? "" : (A.n[i] || ["?", "?"])[L === "es" ? 1 : 0]);
  const idx = { tierra: new Map(), naval: new Map(), aire: new Map(), A };
  for (const [vid, r] of Object.entries(A.v)) {
    const v = D.porId.get(vid);
    if (!v || v.oc) continue;
    const g = GRUPO[v.c];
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
  idx.nom = nom;
  this.idx = idx;
  return idx;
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
    this.modo = v; this.clase = "todas"; this.tipo = "todas"; this.nacion = "todas"; guardar("arm-modo", v); this.aplicar();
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
async function abrirComparador() {
  const vs = Cmp.ids.map((id) => D.porId.get(id)).filter(Boolean);
  if (vs.length < 2) return;
  const A = await cargarArmamentoDe(vs.map((v) => v.id));
  await Rank.preparar();
  const dd = vs.map((v) => (METRICAS[v.c] ? Rank.datosDe(v) : {}));
  const nomA = (i) => (A.n[i] || ["?", "?"])[L === "es" ? 1 : 0];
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
      ${vs.map((v, i) => `<div class="cmp-cab" style="--i:${i}"><div class="cmp-img">${silueta(v.c)}<img src="${imgVehiculo(v.id)}" alt=""></div><b>${esc(v.n)}</b><small>${bandera(v.p)}${esc(nacion(v.p))}</small><button class="enlace" data-veh="${esc(v.id)}">${t("cmp.ficha")}</button></div>`).join("")}
      ${filas.filter(([, vals]) => vals.some((x) => x != null && x !== "—")).map(([et, vals, modo, fmt], k) => {
        const m = mejor(vals, modo);
        return `<div class="cmp-et" style="--i:${k}">${esc(et)}</div>${vals.map((x, i) => `<div class="cmp-val ${m != null && x === m ? "mejor" : ""}" style="--i:${k}">${fmt(x, i)}</div>`).join("")}`;
      }).join("")}
    </div></div>`, { hash: `#comparar/${vs.map((v) => v.id).join(",")}` });
}

/* ====================================================================== */
/* ÁRBOL TECNOLÓGICO                                                      */
/* ====================================================================== */
const Arbol = { nacion: leer("arbol-nacion", "usa") };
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
  if (!vs.length) { cont.innerHTML = `<div class="arbol-cab"><div class="chips compactos arbol-naciones">${selNac}</div></div><div class="vacio"><p>${t("sim.vacio")}</p></div>`; return; }
  const cols = [...new Set(vs.map((v) => v.col))].sort((a, b) => a - b);
  const rangos = [...new Set(vs.map((v) => v.r))].sort((a, b) => a - b);
  // Las columnas de premium/evento van al final, como en el juego
  const esPrem = (c) => vs.filter((v) => v.col === c).every((v) => v.o !== "arbol");
  const orden = [...cols.filter((c) => !esPrem(c)), ...cols.filter(esPrem)];
  const celda = (c, r) => {
    const lista = vs.filter((v) => v.col === c && v.r === r).sort((a, b) => a.ord - b.ord);
    const grupos = [];
    for (const v of lista) {
      const ult = grupos[grupos.length - 1];
      if (v.g && ult && ult.g === v.g) ult.vs.push(v); else grupos.push({ g: v.g, vs: [v] });
    }
    return grupos.map((gr) => `<div class="arbol-grupo ${gr.vs.length > 1 ? "carpeta" : ""}">${gr.vs.map((v) => `<button class="arbol-v" data-veh="${esc(v.id)}" data-o="${v.o}" title="${esc(v.f)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span>${esc(v.n)}</span><b>${brTxt(v.br[m])}</b></button>`).join("")}</div>`).join("");
  };
  cont.innerHTML = `<div class="arbol-cab"><div class="chips compactos arbol-naciones">${selNac}</div><p class="arbol-nota">${t("arbol.nota", { m: MODOS_BR[m] })}</p></div>
    <div class="arbol-scroll"><div class="arbol" style="--cols:${orden.length}">
      ${rangos.map((r, k) => `<div class="arbol-rango" style="--i:${k}"><span>${ROMANOS[r]}</span></div>${orden.map((c) => `<div class="arbol-celda ${esPrem(c) ? "prem" : ""}" style="--i:${k}">${celda(c, r)}</div>`).join("")}`).join("")}
    </div></div>`;
}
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
let promHist = null;
const cargarHistorial = () => (promHist ||= cargarJSON("datos/historial_br.json", false).catch(() => ({ v: {} })));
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
      lista.push({ nom: nombre, tipo: nom(b[1]), pens, vel: Math.max(...bs.map((x) => x[4] || 0)) || null, cal: b[3], masa: b[5], cx: b[8] ?? null, exp: b[6] || 0 });
    }
    if (lista.length) return lista.sort((x, y) => y.pens[0] - x.pens[0]);
  }
  return [];
}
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
        <datalist id="duelo-lista">${D.vehiculos.filter((x) => x.c === "tierra" && !x.oc && x.id !== v.id).map((x) => `<option value="${esc(`${x.n} · ${nacion(x.p)}`)}">BR ${brTxt(x.br[1])}</option>`).join("")}</datalist>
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
const Eco = { base: leer("eco-base", [3000, 6000, 8000]), muerte: leer("eco-muerte", 60), prem: leer("eco-prem", false), modo: null };
const slNeto = (v, m) => {
  if (v.mul?.[m] == null || v.br[m] == null) return null;
  return Math.round(Eco.base[m] * v.mul[m] * (Eco.prem ? 2 : 1) - (v.rep?.[m] || 0) * (Eco.muerte / 100));
};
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
/* Movilidad de los vehículos de tierra en la tabla de datos de la ficha (del resumen del datamine) */
async function pintarMovilidad(v) {
  if (v.c !== "tierra") return;
  const R = await cargarResumen();
  const tabla = $(`#ficha-rank[data-id="${CSS.escape(v.id)}"]`)?.closest(".ficha")?.querySelector(".datos-tabla");
  if (!tabla || $(".dato.mov", tabla)) return;
  const d = Rank.datosDe.call({ R }, v);
  const filas = [];
  if (d.vmax) filas.push([t("d.velmax"), `${num(Math.round(d.vmax))} km/h${d.vrev ? ` <small>${t("mov.atras", { n: num(Math.round(d.vrev)) })}</small>` : ""}`]);
  if (d.hp) filas.push([t("mov.motor"), `${num(Math.round(d.hp))} ${L === "es" ? "CV" : "hp"}${d.t ? ` <small>· ${num(Math.round(d.t * 10) / 10)} t</small>` : ""}`]);
  if (d.pw) filas.push([t("mov.pw"), `${num(Math.round(d.pw * 10) / 10)} ${L === "es" ? "CV" : "hp"}/t`]);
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
    </div>`;
}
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
  ["#mapas", t("nav.mapas"), "i-mapa"], ["#resumen", t("res.titulo"), "i-noticias"], ...SEG_HER.map((k) => [`#herramientas/${k}`, t(`her.${k}`), "i-herramienta"]),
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
  const evs = (Nov.eventos?.eventos || []).filter((e) => norm(titEvento(e) + " " + e.titulo).includes(q)).slice(0, 4)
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
Nov.cargar = async function () {
  const [p, e] = await Promise.all([
    cargarJSON("datos/previstos.json").catch(() => null),
    cargarJSON("datos/eventos.json").catch(() => null),
  ]);
  this.previstos = p; this.eventos = e;
  this.porVeh = new Map();
  for (const f of p?.filas || []) if (f.id) this.porVeh.set(f.id, f);
  this.ofertas = new Map();
  const ahora = Date.now();
  for (const ev of e?.eventos || []) {
    const fin = new Date(ev.fin).getTime();
    if (fin <= ahora) continue;
    for (const id of ev.v || []) if (!this.ofertas.has(id) || new Date(this.ofertas.get(id).fin) > fin) this.ofertas.set(id, ev);
  }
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
  segmentos($("#nov-seg"), [["proximos", t("nov.proximos")], ["parches", t("nov.parches")], ["eventos", t("nov.eventos")], ["previstos", t("nov.previstos")], ["tendencias", t("nov.tendencias")]], this.seg, (s) => {
    this.seg = s; history.replaceState(null, "", s === "proximos" ? "#proximos" : `#proximos/${s}`); this.mostrar();
  });
};
Nov.mostrar = function () {
  this.pintarSeg();
  $$("[data-nov]").forEach((el) => (el.hidden = el.dataset.nov !== this.seg));
  if (this.seg === "parches") this.pintarParches();
  if (this.seg === "eventos") this.pintarEventos();
  if (this.seg === "previstos") this.pintarPrevistos();
  if (this.seg === "tendencias") this.pintarTendencias();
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
  const bloque = (lista, clave, abierto) => (lista.length ? `<details class="parche-bloque ${clave}" ${abierto ? "open" : ""}><summary><svg><use href="#i-flecha"/></svg>${t(`par.${clave}`, { n: lista.length })}</summary><div class="parche-lista">${lista.map(tarjetaCambio).join("")}</div></details>` : "");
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
        ${fin > ahora ? `<div class="evento-acc"><button class="boton" data-ics="${esc(e.id)}"><svg><use href="#i-reloj"/></svg>${t("cal.anadir")}</button></div>` : ""}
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
    if (b.dataset.imagen === "stats") { if (Est.img) await descargarCanvas(await imagenStats(Est.img), "spapewt-estadisticas.png"); }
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
const Her = { seg: "plan", montado: false, plan: leer("plan", []), farm: { cat: "tierra", nacion: "todas", modo: 1 }, esc: { cat: "todas" }, ge: { eur: leer("ge-eur", 6.6), cat: "todas", q: "" }, pr: { modo: "tierra_rb", nacion: "germany", br: 6.7 }, mapas: { cat: "tierra", q: "" }, datosMapas: null };
const SEG_HER = ["plan", "garaje", "stats", "nac", "farm", "esc", "ge", "pr", "med", "quiz", "datos"];
Her.iniciar = function () {
  if (!D.vehiculos.length) return;
  if (!this.montado) {
    this.montado = true;
    $("#vista-herramientas").addEventListener("click", (e) => this.clic(e));
    $("#vista-herramientas").addEventListener("change", (e) => this.cambio(e));
    $("#vista-herramientas").addEventListener("input", (e) => { if (e.target.matches("[data-her-q]")) { clearTimeout(this._tq); this._tq = setTimeout(() => this.cambio(e), 150); } });
  }
  this.mostrar();
};
Her.mostrar = function () {
  segmentos($("#her-seg"), SEG_HER.map((k) => [k, t(`her.${k}`)]), this.seg, (s) => { this.seg = s; history.replaceState(null, "", `#herramientas/${s}`); this.mostrar(); });
  const cont = $("#her-cont");
  const f = { plan: this.pintarPlan, nac: this.pintarNaciones, farm: this.pintarFarm, esc: this.pintarEsc, ge: this.pintarGe, pr: this.pintarPr, datos: this.pintarDatos, mapas: this.pintarMapas, garaje: this.pintarGaraje, stats: this.pintarStats, med: this.pintarMedallas, quiz: this.pintarQuiz }[this.seg];
  Promise.resolve(f.call(this, cont)).then(() => revelar(cont));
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
      <datalist id="plan-lista">${D.vehiculos.filter((x) => x.o === "arbol" && !x.oc).map((x) => `<option value="${esc(`${x.n} · ${nacion(x.p)}`)}">${ROMANOS[x.r]} · BR ${brTxt(x.br[1])}</option>`).join("")}</datalist>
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
  for (const o of Object.values(O.o || {})) if (o.d && o.f >= hoy && (!o.i || o.i <= hoy)) for (const id of o.v) desc.set(id, Math.max(desc.get(id) || 0, o.d));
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
  await Rank.calcularTodos();
  const f = this.pr;
  const modos = Object.keys(D.lineups?.modos || {});
  if (!modos.includes(f.modo)) f.modo = modos[0];
  const md = D.lineups.modos[f.modo];
  const mi = md.i ?? 1;
  const cats = md.c || ["tierra"];
  const brDe = (v) => Lu.brEn(v, f.modo, mi);
  const brs = [...new Set(D.vehiculos.filter((v) => cats.includes(v.c) && v.p === f.nacion && brDe(v) != null).map(brDe))].sort((a, b) => a - b);
  if (!brs.includes(f.br)) f.br = brs.reduce((a, b) => (Math.abs(b - f.br) < Math.abs(a - f.br) ? b : a), brs[0] ?? 1);
  const enRango = (v) => !v.oc && !v.id.endsWith("_sm") && v.p === f.nacion && brDe(v) != null && brDe(v) <= f.br + 0.01 && brDe(v) >= f.br - 0.71;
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
    ${items.length ? `<article class="lineup pr-lineup">${Lu.cabeceraTres(items, f.modo)}<div class="lineup-vehiculos">${items.map((x, j) => Lu.tarjetaVeh(x, f.modo, null, j)).join("")}</div>
      <div class="lineup-pie"><button class="boton" data-hk="pr.otra"><svg><use href="#i-dado"/></svg>${t("pr.otra")}</button><button class="boton" data-compartir="lineup" data-valor="${esc(f.modo)}/${esc(items.map((x) => x.id).join(","))}"><svg><use href="#i-compartir"/></svg>${t("comp.boton")}</button></div></article>` : `<div class="vacio"><p>${t("sim.vacio")}</p></div>`}
    <p class="pen-nota">${t("pr.nota")}</p>`;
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
  abrirModal(`<div class="resumen"><h2>${t("res.titulo")}</h2><div class="esqueleto" style="height:300px;border-radius:14px"></div></div>`, { hash: "#resumen" });
  const [H, O] = await Promise.all([cargarHistorial(), cargarOfertas()]);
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
const VMapa = { m: null, v: 0, bt: null, ver: "zona" };
const imgMapa = (tex, mini) => `datos/mapas/${encodeURIComponent(tex)}${mini ? "_thumb" : ""}.webp`;
const cargarMapas = async () => (Her.datosMapas ||= await cargarJSON("datos/mapas.json").catch(() => ({ mapas: [] })));
async function abrirMapa(cat, id, conHash = true) {
  const D2 = await cargarMapas();
  const m = (D2.mapas || []).find((x) => x.c === cat && x.id === id);
  if (!m) return;
  if (VMapa.m !== m) {
    VMapa.m = m; VMapa.bt = null; VMapa.todos = false;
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
    const letras = "ABCDEFGHIJKL";
    const caps = [...g.c].sort((a, b) => (a[3] ?? 0) - (b[3] ?? 0) || a[0] - b[0]); // A, B, C según su número en el juego
    capa += caps.map(([x, z, r], i) => {
      const [px, pz] = P(x, z);
      return `<g class="mapa-cap" style="--i:${i}"><circle cx="${px}" cy="${pz}" r="${Math.max(r, esc1 * 1.6)}" style="stroke-width:${esc1 * 0.35}"/><text x="${px}" y="${pz + esc1 * 1}" style="font-size:${esc1 * 3}px">${caps.length > 1 ? letras[i] : "★"}</text></g>`;
    }).join("");
  }
  return `<svg class="mapa-svg" viewBox="${vb.join(" ")}" preserveAspectRatio="xMidYMid meet" role="img">
    <image href="${imgMapa(m.tex)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>${capa}</svg>`;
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
    <div class="mapa-ctrl">${bts.length ? `<div class="segmentos mini" id="mapa-bt"></div>` : ""}${m.co && (g?.a || g) ? `<div class="segmentos mini" id="mapa-ver"></div>` : ""}</div>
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
  if (v) { VMapa.v = Number(v.dataset.mapav); pintarMapa(false); }
});

/* ====================================================================== */
/* MUNICIÓN RECOMENDADA (ficha de tanques)                                */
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
const Notas = { datos: leer("notas", {}) };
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
  await Rank.calcularTodos();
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
    <p class="pen-nota">${t("nac.nota")}</p>`;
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
const trozosExtra = new Map();
function cargarExtra(id) {
  const k = trozoDe(id);
  if (!trozosExtra.has(k)) trozosExtra.set(k, cargarJSON(`datos/extra/${k}.json`, false).catch(() => { trozosExtra.delete(k); return { v: {}, n: {}, s: {} }; }));
  return trozosExtra.get(k);
}
const nomL = (x, def = "") => (x ? (L === "es" ? x[0] || x[1] : x[1] || x[0]) : def);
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
const Garaje = { ids: new Set(leer("garaje", [])), uso: leer("garaje-uso", {}), partidas: leer("partidas", []), imp: null, ver: null, modo: 1, br: leer("garaje-br", 7.0), cargando: false };
const guardarGaraje = () => { guardar("garaje", [...Garaje.ids]); guardar("garaje-uso", Garaje.uso); if (typeof revisarGaraje === "function" && D.vehiculos.length) revisarGaraje(false).catch(() => {}); };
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
      <datalist id="gar-lista-dl">${D.vehiculos.filter((x) => !x.oc && !G.ids.has(x.id)).map((x) => `<option value="${esc(`${x.n} · ${nacion(x.p)}`)}">${ROMANOS[x.r]} · BR ${brTxt(x.br[1])}</option>`).join("")}</datalist></div>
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
  if (Her.seg === "garaje") Her.mostrar();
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
/* NOVEDADES DE TU GARAJE: cambios de BR, ofertas y BR previstos          */
/* ====================================================================== */
const AlG = { lista: [], nuevas: 0 };
const vigilados = () => new Set([...Garaje.ids, ...Veh.favoritos]);
async function revisarGaraje(conAviso = true) {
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
  const cambio = lista.map((x) => x.clave).join() !== AlG.lista.map((x) => x.clave).join();
  AlG.lista = lista;
  const nuevas = lista.filter((x) => !vistas.has(x.clave));
  AlG.nuevas = nuevas.length;
  pintarBurbujaHer();
  if (cambio && vistaActual === "herramientas" && Her.seg === "garaje") Her.mostrar();
  if (conAviso && nuevas.length) {
    aviso(t("ag.aviso", { n: nuevas.length }), { icono: "i-campana", accion: { texto: t("ag.ver"), fn: () => { location.hash = "#herramientas/garaje"; } }, ms: 9000 });
    const ya = new Set(leer("garaje-notif", []));
    const sin = nuevas.filter((x) => !ya.has(x.clave));
    if (sin.length) {
      notificar(t("ag.titulo"), sin.slice(0, 4).map((x) => `${D.porId.get(x.id).n}: ${textoAlerta(x, true)}`).join(" · ").slice(0, 180), "#herramientas/garaje");
      guardar("garaje-notif", [...ya, ...sin.map((x) => x.clave)].slice(-400));
    }
  }
}
function textoAlerta(x, plano = false) {
  const v = D.porId.get(x.id), b = (h) => (plano ? h.replace(/<[^>]+>/g, "") : h);
  if (x.tipo === "br") return b(MODOS_BR.map((m, i) => (x.antes[i] != null && v.br[i] != null && Math.abs(x.antes[i] - v.br[i]) > 0.05 ? `${m} ${brTxt(x.antes[i])} → <b>${brTxt(v.br[i])}</b>` : "")).filter(Boolean).join(" · "));
  if (x.tipo === "previsto") return b(`${t("ag.previsto")}: ${[["AB", x.f.ab], ["RB", x.f.rb], ["SB", x.f.sb]].filter(([, y]) => y).map(([m, y]) => `${m} ${brTxt(y[0])} → <b>${brTxt(y[1])}</b>`).join(" · ")}`);
  if (x.tipo === "evento") return b(`${esc(titEvento(x.ev))} · ${t("ag.hasta", { f: new Date(x.ev.fin).toLocaleDateString(locale(), { day: "numeric", month: "short" }) })}`);
  return b(`${esc((L === "es" && x.o.te) || x.o.t)}${x.o.d ? ` · <b>−${x.o.d} %</b>` : ""} · ${t("ag.hasta", { f: new Date(x.o.f + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "short" }) })}`);
}
function htmlAlertasGaraje() {
  if (!AlG.lista.length) return "";
  const vistas = new Set(leer("garaje-vistas", []));
  const ico = { br: "i-flecha", previsto: "i-reloj", evento: "i-campana", oferta: "i-campana" };
  const orden = { br: 0, previsto: 1, evento: 2, oferta: 3 };
  return `<h3 class="seccion-titulo">${t("ag.titulo")} ${AlG.nuevas ? `<span class="burbuja">${AlG.nuevas}</span>` : ""}</h3>
    <ul class="ag-lista">${[...AlG.lista].sort((a, b) => vistas.has(a.clave) - vistas.has(b.clave) || orden[a.tipo] - orden[b.tipo]).map((x, i) => { const v = D.porId.get(x.id); return `<li class="ag ag-${x.tipo} ${vistas.has(x.clave) ? "" : "nueva"}" style="--i:${i % 20}"><button class="gar-img" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"></button><span class="ag-t"><b><svg><use href="#${ico[x.tipo]}"/></svg>${esc(v.n)} <small>${t(`ag.t.${x.tipo}`)}</small></b><small>${textoAlerta(x)}</small></span>${x.tipo === "oferta" ? `<button class="boton" data-noticia="${esc(x.nid)}">${t("ag.leer")}</button>` : x.tipo === "evento" ? `<button class="boton" data-noticia="${esc(x.ev.id)}">${t("ag.leer")}</button>` : ""}</li>`; }).join("")}</ul>
    ${AlG.nuevas ? `<div class="lector-acciones"><button class="boton" data-ag="vistas"><svg><use href="#i-check"/></svg>${t("ag.marcar")}</button></div>` : ""}
    <p class="pen-nota">${t("ag.nota")}</p>`;
}
function pintarBurbujaHer() {
  const a = $('.nav a[data-vista="herramientas"]');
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
  const nomMapa = (x) => (x.m ? (L === "es" ? x.m.es : x.m.en) : bonitoVariante(x.var));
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
    <ul class="ofertas">${mejores.map((p, i) => { const m = idx.get(p.m); const v = D.porId.get(p.v[0]); return `<li class="oferta" style="--i:${i}">${v ? `<img class="datos-mini" src="${imgVehiculo(v.id)}" alt="">` : ""}<span class="oferta-t"><b>${num(p.s)} ${t("mst.puntos")} · ${p.ki}/${p.d}${etiquetaTier(p)}</b><small>${esc(fecha(p))} · ${esc(m ? (L === "es" ? m.es : m.en) : bonitoVariante(p.m))} · ${p.v.map((id) => esc(D.porId.get(id)?.n || id)).join(", ")}</small></span></li>`; }).join("")}</ul>` : `<p class="mods-sub">${t("mst.nada")}</p>`}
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
  if (Her.seg === "stats") Her.mostrar();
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
const Quiz = { modo: "diario", cat: "tierra", dif: "normal", racha: 0, record: leer("quiz-record", 0), aciertos: 0, total: 0, preg: null, resp: null, fallos: 0 };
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
function estadoDiario() {
  let e = leer("diario", null);
  if (!e || e.fecha !== hoyUTC()) e = { fecha: hoyUTC(), resp: [] };
  return e;
}
const numeroDiario = () => Math.floor((Date.parse(hoyUTC()) - DIARIO_INICIO) / 86400000) + 1;
function textoDiario(e, preg) {
  const cuadros = e.resp.map((r, i) => (r === preg[i].id ? "🟩" : "🟥")).join("");
  const n = e.resp.filter((r, i) => r === preg[i].id).length;
  return `SpapeWT · ${t("quiz.diario")} #${numeroDiario()}\n${cuadros} ${n}/${DIARIO_N}\n${location.origin}${location.pathname}#herramientas/quiz`;
}
function pintarDiario(cont, cabecera) {
  const e = estadoDiario(), preg = preguntasDiario(e.fecha);
  const R = leer("diario-racha", { ultimo: null, racha: 0, max: 0 });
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
      <div class="quiz-img">${silueta(v.c)}<img src="${imgVehiculo(v.id)}" alt=""></div>
      ${respondida ? `<p class="quiz-pista">${bandera(v.p)}${esc(nacion(v.p))} · ${ROMANOS[v.r]} · BR ${brTxt(v.br[1])}</p>` : `<p class="quiz-pista">${t("quiz.diapreg", { n: i + 1, t: DIARIO_N })}</p>`}
      <div class="quiz-ops">${p.ops.map((id, k) => { const x = D.porId.get(id); const cl = !respondida ? "" : id === v.id ? "correcta" : id === resp ? "fallo" : "apagada"; return `<button class="quiz-op ${cl}" style="--i:${k}" data-quiz="dresp" data-qv="${esc(id)}" ${respondida ? "disabled" : ""}>${esc(x.n)}</button>`; }).join("")}</div>
      ${respondida ? `<div class="lector-acciones quiz-sig"><button class="boton primario" data-quiz="dsig"><svg><use href="#i-flecha"/></svg>${i + 1 < DIARIO_N ? t("quiz.siguiente") : t("quiz.diaver")}</button></div>` : ""}
    </div>
    <p class="pen-nota">${t("quiz.dianota2")}</p>`;
}
Her.pintarQuiz = function (cont) {
  const Q = Quiz;
  const cabecera = `<p class="nov-nota">${t("quiz.sub")}</p><div class="chips quiz-modo">${[["diario", t("quiz.diario")], ["libre", t("quiz.libre")]].map(([k, x], i) => `<button class="chip ${Q.modo === k ? "activo" : ""}" style="--i:${i}" data-quiz="modo" data-qv="${k}">${k === "diario" && estadoDiario().resp.length < DIARIO_N ? `<i class="dia-nuevo"></i>` : ""}${x}</button>`).join("")}</div>`;
  if (Q.modo === "diario") { pintarDiario(cont, cabecera); return; }
  if (!Q.preg) nuevaPregunta();
  const v = D.porId.get(Q.preg?.id);
  if (!v) { cont.innerHTML = ""; return; }
  const respondida = Q.resp != null;
  cont.innerHTML = `${cabecera}
    <div class="chips">${chipsSel([["tierra", t("cat.tierra")], ["aviacion", t("cat.aviacion")], ["flota", t("cat.flota")], ["costera", t("cat.costera")], ["todas", t("lu.todas")]], Q.cat, 'data-quiz="cat" data-qv')}</div>
    <div class="chips compactos">${chipsSel([["facil", t("quiz.facil")], ["normal", t("quiz.normal")], ["silueta", t("quiz.silueta")]], Q.dif, 'data-quiz="dif" data-qv')}</div>
    <div class="inv-totales quiz-tot"><div><small>${t("quiz.racha")}</small><b class="${Q.racha >= 5 ? "fuego" : ""}">${Q.racha}</b></div><div><small>${t("quiz.record")}</small><b>${Q.record}</b></div><div><small>${t("quiz.aciertos")}</small><b>${Q.aciertos}/${Q.total}</b></div></div>
    <div class="quiz ${respondida ? (Q.resp === v.id ? "bien" : "mal") : ""}">
      <div class="quiz-img ${Q.dif === "silueta" && !respondida ? "silueta" : ""}">${silueta(v.c)}<img src="${imgVehiculo(v.id)}" alt="" data-quizimg></div>
      ${Q.dif === "facil" || respondida ? `<p class="quiz-pista">${bandera(v.p)}${esc(nacion(v.p))} · ${ROMANOS[v.r]} · BR ${brTxt(v.br[1])}</p>` : `<p class="quiz-pista">${t("quiz.pregunta")}</p>`}
      <div class="quiz-ops">${Q.preg.ops.map((id, i) => { const x = D.porId.get(id); const cl = !respondida ? "" : id === v.id ? "correcta" : id === Q.resp ? "fallo" : "apagada"; return `<button class="quiz-op ${cl}" style="--i:${i}" data-quiz="resp" data-qv="${esc(id)}" ${respondida ? "disabled" : ""}>${Q.dif === "facil" ? bandera(x.p) : ""}${esc(x.n)}</button>`; }).join("")}</div>
      ${respondida ? `<div class="lector-acciones quiz-sig"><button class="boton primario" data-quiz="sig"><svg><use href="#i-flecha"/></svg>${t("quiz.siguiente")}</button><button class="boton" data-veh="${esc(v.id)}">${t("quiz.ficha")}</button></div>` : ""}
    </div>
    <p class="pen-nota">${t("quiz.nota")}</p>`;
  const img = $("[data-quizimg]", cont);
  if (img) img.addEventListener("error", () => { if (Quiz.resp == null && Quiz.fallos++ < 8) { nuevaPregunta(); Her.mostrar(); } }, { once: true });
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-quiz]");
  if (!b) return;
  const Q = Quiz, k = b.dataset.quiz;
  if (k === "modo") { Q.modo = b.dataset.qv; Q.dIdx = null; }
  else if (k === "dresp") {
    const e = estadoDiario(), i = e.resp.length;
    if (i >= DIARIO_N) return;
    e.resp.push(b.dataset.qv); guardar("diario", e); Q.dIdx = i;
    if (e.resp.length === DIARIO_N) {
      const R = leer("diario-racha", { ultimo: null, racha: 0, max: 0 });
      const ayer = new Date(Date.parse(e.fecha) - 86400000).toISOString().slice(0, 10);
      if (R.ultimo !== e.fecha) { R.racha = R.ultimo === ayer ? R.racha + 1 : 1; R.max = Math.max(R.max, R.racha); R.ultimo = e.fecha; guardar("diario-racha", R); }
    }
  } else if (k === "dsig") Q.dIdx = estadoDiario().resp.length >= DIARIO_N ? null : estadoDiario().resp.length;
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
$("#cambiar-idioma").addEventListener("click", () => {
  const nuevo = L === "es" ? "en" : "es";
  const aplicar = () => {
    L = nuevo;
    guardar("idioma", L);
    // Si hay una ventana abierta, se vuelve a pintar en el nuevo idioma
    if (modal.open) {
      const h = location.hash;
      if (h.startsWith("#noticia/") && lectorActual) { lectorActual.enOriginal = L === "en"; pintarLector(false); if (lectorActual.art) pintarCuerpoArticulo(); }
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
(async function arrancar() {
  textosFijos();
  pintarBotonAvisos();
  $("#noticias-destacada").innerHTML = `<div class="esqueleto" style="height:340px;border-radius:20px;margin-bottom:26px"></div>`;
  $("#noticias-lista").innerHTML = Array.from({ length: 6 }, () => `<div class="esqueleto" style="height:330px"></div>`).join("");
  $("#veh-lista").innerHTML = Array.from({ length: 12 }, () => `<div class="esqueleto" style="height:200px"></div>`).join("");
  irA();
  requestAnimationFrame(moverIndicador);

  const pNoticias = cargarNoticias(true);
  const pVeh = cargarJSON("datos/vehiculos.json", false).then((d) => {
    D.vehiculos = d.vehiculos || [];
    D.versionVeh = d.version;
    D.vehiculos.forEach((v) => { v.car ||= []; v.f ||= v.n; }); // el archivo no trae los campos vacíos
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
  }).catch(() => { $("#veh-lista").innerHTML = `<div class="vacio"><p>${t("veh.error")}</p></div>`; });
  const pLu = cargarJSON("datos/lineups.json").then((d) => (D.lineups = d)).catch(() => (D.lineups = { modos: {}, lineups: [] }));
  await Promise.all([pNoticias, pVeh, pLu]);
  await cargarProximos();
  await Nov.cargar();
  Nov.listo = true;
  Nov.mostrar();
  if (vistaActual === "lineups") Lu.iniciar();
  if (vistaActual === "simulador") Sim.iniciar();
  if (vistaActual === "armamento") Arm.iniciar();
  if (vistaActual === "herramientas") Her.iniciar();
  if (vistaActual === "mapas") Mapas.iniciar();
  setTimeout(() => Sim.avisoDiario(), 4000);
  setTimeout(() => revisarGaraje().catch(() => {}), 2500);
})();
