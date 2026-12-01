/* WT Radar · lógica de la web (sin dependencias) */
"use strict";

/* ====================================================================== */
/* Utilidades                                                             */
/* ====================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9а-я]/g, "");
const num = (n) => (n == null ? "—" : new Intl.NumberFormat("es-ES").format(n));
const brTxt = (b) => (b == null ? "—" : b.toFixed(1));
const ROMANOS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
const guardar = (k, v) => { try { localStorage.setItem("wtr-" + k, JSON.stringify(v)); } catch (e) { /* sin espacio */ } };
const leer = (k, d) => { try { const v = localStorage.getItem("wtr-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
function haceCuanto(fecha) {
  const d = typeof fecha === "string" ? new Date(fecha) : fecha;
  const s = (d - Date.now()) / 1000;
  const a = Math.abs(s);
  if (a < 60) return "hace un momento";
  if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
  return rtf.format(Math.round(s / 86400), "day");
}
function diaRelativo(iso) {
  if (!iso) return "";
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const d = new Date(iso + "T00:00:00");
  const dias = Math.round((d - hoy) / 86400000);
  if (dias > -7) return rtf.format(dias, "day");
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: d.getFullYear() !== hoy.getFullYear() ? "numeric" : undefined });
}
function contar(el, hasta, ms = 900) {
  if (!el) return;
  if (reducido) { el.textContent = num(hasta); return; }
  const desde = Number(el.dataset.valor || 0);
  el.dataset.valor = hasta;
  const t0 = performance.now();
  const paso = (t) => {
    const p = Math.min(1, (t - t0) / ms);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = num(Math.round(desde + (hasta - desde) * e));
    if (p < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
async function cargarJSON(ruta, fresco = true) {
  const r = await fetch(ruta + (fresco ? `?t=${Date.now()}` : ""), { cache: "no-store" });
  if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
  return r.json();
}

/* ====================================================================== */
/* Naciones y banderas                                                    */
/* ====================================================================== */
const NACIONES = {
  usa: "EE. UU.", germany: "Alemania", ussr: "URSS", britain: "Gran Bretaña", japan: "Japón",
  china: "China", italy: "Italia", france: "Francia", sweden: "Suecia", israel: "Israel",
};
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
const bandera = (p) => `<span class="bandera" title="${esc(NACIONES[p] || p)}"><svg viewBox="0 0 30 20" preserveAspectRatio="none">${BANDERAS[p] || '<rect width="30" height="20" fill="#666"/>'}</svg></span>`;

const CATEGORIAS = [
  ["todas", "Todos"], ["tierra", "Tierra"], ["aviacion", "Aviación"], ["helicopteros", "Helicópteros"],
  ["costera", "Flota costera"], ["flota", "Flota de altura"],
];
const OBTENCION = { arbol: "Árbol", premium: "Premium", escuadron: "Escuadrón", evento: "Evento / mercado" };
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

/* Las imágenes entran con un fundido cuando terminan de cargar */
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

// Efecto onda al pulsar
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

// Pastilla deslizante de los controles segmentados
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
  cont.innerHTML = opciones.map(([v, t, n]) => `<button role="tab" data-v="${esc(v)}" class="${String(v) === String(actual) ? "activo" : ""}">${t}${n != null ? ` <span class="n">${num(n)}</span>` : ""}</button>`).join("");
  requestAnimationFrame(() => moverPastilla(cont));
  cont.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || b.classList.contains("activo")) return;
    $$("button", cont).forEach((x) => x.classList.toggle("activo", x === b));
    moverPastilla(cont);
    alCambiar(b.dataset.v);
  };
}
window.addEventListener("resize", () => { $$(".segmentos").forEach(moverPastilla); moverIndicador(); });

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
/* Estado global y carga                                                  */
/* ====================================================================== */
const D = { noticias: [], vehiculos: [], porId: new Map(), proximos: null, lineups: null, versionVeh: "" };

/* ====================================================================== */
/* Navegación                                                             */
/* ====================================================================== */
const VISTAS = ["noticias", "vehiculos", "proximos", "lineups"];
let vistaActual = null;
function moverIndicador() {
  const a = $(".nav a.activo");
  const ind = $(".nav-indicador");
  if (!a || !ind) return;
  ind.style.width = a.offsetWidth + "px";
  ind.style.transform = `translateX(${a.offsetLeft}px)`;
}
function irA() {
  const [vista, param] = decodeURIComponent(location.hash.slice(1)).split("/");
  const v = VISTAS.includes(vista) ? vista : vista === "noticia" ? "noticias" : vista === "vehiculo" ? "vehiculos" : "noticias";
  if (modal.open && vista !== "noticia" && vista !== "vehiculo") { hashAntesModal = null; cerrarModal(); }
  if (v !== vistaActual) {
    vistaActual = v;
    $$(".vista").forEach((s) => (s.hidden = s.dataset.vista !== v));
    $$(".nav a").forEach((a) => a.classList.toggle("activo", a.dataset.vista === v));
    moverIndicador();
    const sec = $(`#vista-${v}`);
    sec.style.animation = "none"; void sec.offsetWidth; sec.style.animation = "";
    window.scrollTo({ top: 0, behavior: reducido ? "auto" : "smooth" });
    requestAnimationFrame(() => { $$(".segmentos", sec).forEach(moverPastilla); revelar(sec); });
    document.title = `${{ noticias: "Noticias", vehiculos: "Vehículos", proximos: "Próximos vehículos", lineups: "Lineups" }[v]} · WT Radar`;
    if (v === "vehiculos") Veh.iniciar();
    if (v === "lineups") Lu.iniciar();
  }
  if (vista === "noticia" && param) abrirNoticia(Number(param), false);
  if (vista === "vehiculo" && param) Veh.esperar().then(() => abrirVehiculo(param, false));
}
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
    if (hashAntesModal == null) hashAntesModal = location.hash.split("/")[0] === hash.split("/")[0] ? `#${vistaActual}` : location.hash || `#${vistaActual}`;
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
  if (hashAntesModal != null) { history.replaceState(null, "", hashAntesModal.startsWith("#noticia/") || hashAntesModal.startsWith("#vehiculo/") ? `#${vistaActual}` : hashAntesModal); hashAntesModal = null; }
}
modal.addEventListener("cancel", (e) => { e.preventDefault(); cerrarModal(); });
modal.addEventListener("click", (e) => { if (e.target === modal || e.target.closest("[data-cerrar]")) cerrarModal(); });

/* ====================================================================== */
/* NOTICIAS                                                               */
/* ====================================================================== */
const News = { etiqueta: "Todas", texto: "", vistoHasta: leer("visto", 0), primeraCarga: true };

function tarjetaNoticia(n, i) {
  const nueva = n.id > News.vistoHasta && News.vistoHasta > 0;
  return `<button class="noticia revela" style="--i:${i % 9}" data-id="${n.id}">
    <div class="noticia-img">${n.imagen ? `<img src="${esc(n.imagen)}" alt="" loading="lazy">` : ""}
      <span class="etiqueta" data-e="${esc(n.etiqueta)}">${esc(n.etiqueta)}</span>
      ${n.fijada ? '<span class="fijada" title="Fijada en la web oficial"><svg><use href="#i-pin"/></svg></span>' : ""}</div>
    <div class="noticia-cuerpo">
      <h3>${esc(n.titulo)}</h3>
      ${n.resumen ? `<p>${esc(n.resumen)}</p>` : ""}
      <div class="meta">${nueva ? '<span class="nuevo">NUEVO</span>' : ""}<span>${esc(diaRelativo(n.fecha))}</span>${n.comentarios ? `<span><svg><use href="#i-comentario"/></svg>${num(n.comentarios)}</span>` : ""}</div>
    </div></button>`;
}

function pintarNoticias(recientes = new Set()) {
  const lista = D.noticias.filter((n) => (News.etiqueta === "Todas" || n.etiqueta === News.etiqueta)
    && (!News.texto || norm(n.titulo + " " + n.resumen).includes(News.texto)));
  // Etiquetas con su número
  const cuenta = {};
  D.noticias.forEach((n) => (cuenta[n.etiqueta] = (cuenta[n.etiqueta] || 0) + 1));
  const etqs = ["Todas", ...Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])];
  $("#noticias-etiquetas").innerHTML = etqs.map((e, i) => `<button class="chip ${e === News.etiqueta ? "activo" : ""}" style="--i:${i}" data-e="${esc(e)}">${e === "Todas" ? "Todas" : esc(e)} <span class="n">${e === "Todas" ? D.noticias.length : cuenta[e]}</span></button>`).join("");

  const [primera, ...resto] = lista;
  const dest = $("#noticias-destacada");
  if (!primera) {
    dest.innerHTML = `<div class="vacio"><svg><use href="#i-radar"/></svg><p>No hay noticias que coincidan.</p></div>`;
    $("#noticias-lista").innerHTML = "";
    return;
  }
  const nueva = primera.id > News.vistoHasta && News.vistoHasta > 0;
  dest.innerHTML = `<article class="destacada revela ${recientes.has(primera.id) ? "recien" : ""}" data-id="${primera.id}" tabindex="0">
    <div class="destacada-img">${primera.imagen ? `<img src="${esc(primera.imagen.replace(/_thumbs\/\d+x\d+\//, "").replace(/_\d+x\d+_[0-9a-f]{32}(\.\w+)$/, "$1"))}" data-alt="${esc(primera.imagen)}" alt="">` : ""}</div>
    <div class="destacada-texto">
      <div class="meta"><span class="etiqueta" data-e="${esc(primera.etiqueta)}">${esc(primera.etiqueta)}</span>${nueva ? '<span class="nuevo">NUEVO</span>' : ""}<span>${esc(diaRelativo(primera.fecha))}</span></div>
      <h2>${esc(primera.titulo)}</h2>
      <p>${esc(primera.resumen)}</p>
      <span class="leer">Leer la noticia <svg><use href="#i-flecha"/></svg></span>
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
  const t = e.target.closest("[data-id]");
  if (t) abrirNoticia(Number(t.dataset.id));
});
$("#vista-noticias").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches(".destacada")) abrirNoticia(Number(e.target.dataset.id));
});

async function abrirNoticia(id, conHash = true) {
  let n = D.noticias.find((x) => x.id === id);
  if (!n) {
    const p = D.proximos?.vehiculos.find((x) => x.noticia === id);
    if (!p) return;
    n = { id, titulo: p.titulo, url: p.url, imagen: p.miniatura, etiqueta: "Development", fecha: p.fecha };
  }
  const traducir = `https://translate.google.com/translate?sl=en&tl=es&u=${encodeURIComponent(n.url)}`;
  abrirModal(`<article class="lector">
    <div class="lector-cab">${n.imagen ? `<img src="${esc(n.imagen)}" alt="">` : ""}</div>
    <div class="meta"><span class="etiqueta" data-e="${esc(n.etiqueta)}">${esc(n.etiqueta)}</span><span>${esc(n.fecha_texto || n.fecha || "")}</span>${n.comentarios ? `<span><svg><use href="#i-comentario"/></svg>${num(n.comentarios)} comentarios</span>` : ""}</div>
    <h1>${esc(n.titulo)}</h1>
    <div class="lector-acciones">
      <a class="boton primario" href="${esc(n.url)}" target="_blank" rel="noopener"><svg><use href="#i-externo"/></svg>Abrir en warthunder.com</a>
      <a class="boton" href="${traducir}" target="_blank" rel="noopener"><svg><use href="#i-traducir"/></svg>Traducir al español</a>
      <button class="boton" data-copiar="${esc(location.origin + location.pathname + "#noticia/" + n.id)}"><svg><use href="#i-copiar"/></svg>Copiar enlace</button>
    </div>
    <div class="articulo" id="articulo">${[90, 70, 95, 60, 85].map((w) => `<div class="esqueleto" style="height:14px;width:${w}%;margin:14px 0"></div>`).join("")}<div class="esqueleto" style="aspect-ratio:16/9;margin-top:20px"></div></div>
  </article>`, { hash: conHash ? `#noticia/${id}` : undefined });
  if (!conHash && hashAntesModal == null) hashAntesModal = "#noticias";
  try {
    const a = await cargarJSON(`datos/articulos/${id}.json`, false);
    const cont = $("#articulo");
    if (!cont) return;
    cont.innerHTML = a.html || `<p>Esta noticia no tiene texto. <a href="${esc(n.url)}" target="_blank" rel="noopener">Ábrela en la web oficial</a>.</p>`;
    [...cont.children].forEach((c, i) => (c.style.animationDelay = `${Math.min(i, 12) * 40}ms`));
    $$("video", cont).forEach((v) => { v.muted = true; v.play?.().catch(() => {}); });
    $$("a", cont).forEach((l) => { l.target = "_blank"; l.rel = "noopener"; });
  } catch (err) {
    const cont = $("#articulo");
    if (cont) cont.innerHTML = `<p>No se ha podido cargar el artículo aquí. <a href="${esc(n.url)}" target="_blank" rel="noopener">Ábrelo en la web oficial</a>.</p>`;
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-copiar]");
  if (!b) return;
  navigator.clipboard?.writeText(b.dataset.copiar).then(() => aviso("Enlace copiado", { icono: "i-copiar", ms: 2500 }));
});

async function cargarNoticias(inicial) {
  let datos;
  try { datos = await cargarJSON("datos/noticias.json"); } catch (e) {
    if (inicial) $("#noticias-hora").textContent = "no se han podido cargar";
    return;
  }
  const antes = new Set(D.noticias.map((n) => n.id));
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
    if (!News.vistoHasta) News.vistoHasta = max - 1; // primera visita: solo la última sale como nueva
    setTimeout(() => guardar("visto", max), 4000);
    return;
  }
  const nuevas = D.noticias.filter((n) => !antes.has(n.id));
  if (nuevas.length) {
    const ids = new Set(nuevas.map((n) => n.id));
    pintarNoticias(ids);
    aviso(nuevas.length === 1 ? `Nueva noticia: <b>${esc(nuevas[0].titulo)}</b>` : `<b>${nuevas.length} noticias nuevas</b> en warthunder.com`,
      { accion: { texto: "Ver", fn: () => { location.hash = "#noticias"; } }, ms: 12000 });
    if (document.hidden) document.title = `(${nuevas.length}) Noticias · WT Radar`;
    guardar("visto", Math.max(...D.noticias.map((n) => n.id)));
    cargarProximos();
  }
}
function pintarHora() {
  if (!D.actualizado) return;
  $("#noticias-hora").textContent = `comprobado ${haceCuanto(D.actualizado)}`;
  $("#pie-estado").textContent = `Datos comprobados ${haceCuanto(D.actualizado)} · se actualizan solos cada 15 minutos.`;
}
setInterval(pintarHora, 30000);
setInterval(() => cargarNoticias(false), 3 * 60 * 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) { cargarNoticias(false); if (vistaActual) document.title = document.title.replace(/^\(\d+\) /, ""); }
});

/* ====================================================================== */
/* VEHÍCULOS                                                              */
/* ====================================================================== */
const FILTROS_DEF = { q: "", cat: "tierra", naciones: [], modo: 1, brMin: 0, brMax: 99, rangos: [], tipos: [], obt: [], car: [], nuevos: false, favs: false, ocultos: false, extranjeros: false, orden: "br-asc", vista: "rejilla" };
const Veh = {
  f: { ...FILTROS_DEF, ...leer("filtros", {}) },
  favoritos: new Set(leer("favoritos", [])),
  lista: [], pintados: 0, listo: false, esperas: [],
  maxEr: 42,
  esperar() { return this.listo ? Promise.resolve() : new Promise((r) => this.esperas.push(r)); },
  iniciar() { if (this.listo && !this.montado) this.montar(); },
};
const erABr = (er) => Math.round((1 + er / 3) * 10) / 10;
const brAEr = (br) => Math.round((br - 1) * 3);

Veh.montar = function () {
  this.montado = true;
  const f = this.f;
  const enCat = (v) => f.cat === "todas" || v.c === f.cat;
  segmentos($("#veh-categorias"), CATEGORIAS.map(([k, t]) => [k, t, D.vehiculos.filter((v) => (k === "todas" || v.c === k) && !v.oc).length]), f.cat, (v) => {
    f.cat = v; f.tipos = []; this.pintarFiltros(); this.aplicar();
  });
  segmentos($("#f-modo"), MODOS_BR.map((m, i) => [i, m]), f.modo, (v) => { f.modo = Number(v); this.aplicar(); });
  segmentos($("#veh-vista"), [["rejilla", '<svg><use href="#i-rejilla"/></svg>'], ["lista", '<svg><use href="#i-lista"/></svg>']], f.vista, (v) => {
    f.vista = v; $("#veh-lista").classList.toggle("lista", v === "lista"); this.aplicar(true);
  });
  $("#veh-lista").classList.toggle("lista", f.vista === "lista");
  $("#veh-buscar").value = f.q;
  $("#veh-orden").value = f.orden;
  ["nuevos", "favs", "ocultos", "extranjeros"].forEach((k) => ($(`#f-${{ favs: "favoritos" }[k] || k}`).checked = f[k]));

  // BR doble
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
    const el = cual === rMin ? $("#f-br-min") : $("#f-br-max");
    if (cual) { el.classList.add("cambia"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("cambia"), 200); }
  };
  let tBr;
  [rMin, rMax].forEach((r) => r.addEventListener("input", () => { pintarBr(r); clearTimeout(tBr); tBr = setTimeout(() => this.aplicar(), 90); }));
  pintarBr();
  this.pintarBr = pintarBr;

  let tq;
  $("#veh-buscar").addEventListener("input", (e) => { clearTimeout(tq); tq = setTimeout(() => { f.q = e.target.value; this.aplicar(); }, 120); });
  $("#veh-orden").addEventListener("change", (e) => { f.orden = e.target.value; this.aplicar(); });
  $("#f-nuevos").addEventListener("change", (e) => { f.nuevos = e.target.checked; this.aplicar(); });
  $("#f-favoritos").addEventListener("change", (e) => { f.favs = e.target.checked; this.aplicar(); });
  $("#f-ocultos").addEventListener("change", (e) => { f.ocultos = e.target.checked; this.pintarFiltros(); this.aplicar(); });
  $("#f-extranjeros").addEventListener("change", (e) => { f.extranjeros = e.target.checked; this.aplicar(); });
  const limpiar = () => {
    Object.assign(f, { ...FILTROS_DEF, cat: f.cat, orden: f.orden, vista: f.vista, modo: f.modo, brMax: this.maxEr });
    $("#veh-buscar").value = "";
    ["nuevos", "favoritos", "ocultos", "extranjeros"].forEach((k) => ($(`#f-${k}`).checked = false));
    rMin.value = 0; rMax.value = this.maxEr; pintarBr();
    this.pintarFiltros(); this.aplicar();
  };
  $("#filtros-limpiar").onclick = limpiar;
  $("#veh-vacio-limpiar").onclick = limpiar;
  $("#filtros-abrir").onclick = () => $("#filtros").classList.add("abierto");
  $("#filtros-cerrar").onclick = () => $("#filtros").classList.remove("abierto");

  // Chips de filtros (delegado)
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
    else if (k === "br") { rMin.value = 0; rMax.value = this.maxEr; pintarBr(); }
    else if (typeof f[k] === "boolean") { f[k] = false; $(`#f-${{ favs: "favoritos" }[k] || k}`).checked = false; }
    else { const arr = f[k]; const i = arr.map(String).indexOf(v); if (i >= 0) arr.splice(i, 1); }
    this.pintarFiltros(); this.aplicar();
  });

  // Tarjetas
  $("#veh-lista").addEventListener("click", (e) => {
    const fav = e.target.closest(".vehiculo-fav");
    if (fav) {
      e.stopPropagation();
      const id = fav.dataset.id;
      if (this.favoritos.has(id)) this.favoritos.delete(id); else this.favoritos.add(id);
      fav.classList.toggle("on", this.favoritos.has(id));
      guardar("favoritos", [...this.favoritos]);
      if (this.favoritos.has(id)) aviso("Añadido a favoritos", { icono: "i-estrella", ms: 2000 });
      return;
    }
    const t = e.target.closest(".vehiculo");
    if (t) abrirVehiculo(t.dataset.id);
  });

  // Carga progresiva al hacer scroll
  new IntersectionObserver((ents) => { if (ents[0].isIntersecting) this.pintarMas(); }, { rootMargin: "600px" }).observe($("#veh-centinela"));
  this.pintarFiltros();
  this.aplicar();
};

Veh.pintarFiltros = function () {
  const f = this.f;
  const base = D.vehiculos.filter((v) => (f.cat === "todas" || v.c === f.cat) && (f.ocultos || !v.oc));
  const cuenta = (fn) => { const m = {}; base.forEach((v) => [].concat(fn(v)).forEach((k) => k != null && (m[k] = (m[k] || 0) + 1))); return m; };
  const cN = cuenta((v) => v.p);
  $("#f-naciones").innerHTML = Object.keys(NACIONES).map((p, i) => `<button class="chip ${f.naciones.includes(p) ? "activo" : ""}" style="--i:${i}" data-k="naciones" data-v="${p}">${bandera(p)}${NACIONES[p]} <span class="n">${cN[p] || 0}</span></button>`).join("");
  const cR = cuenta((v) => v.r);
  $("#f-rangos").innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((r) => cR[r]).map((r, i) => `<button class="chip ${f.rangos.includes(r) ? "activo" : ""}" style="--i:${i}" data-k="rangos" data-v="${r}">${ROMANOS[r]}</button>`).join("");
  const cT = cuenta((v) => v.st);
  const tipos = Object.keys(cT).sort((a, b) => cT[b] - cT[a]);
  f.tipos = f.tipos.filter((t) => cT[t]);
  $("#f-tipos").innerHTML = tipos.map((t, i) => `<button class="chip ${f.tipos.includes(t) ? "activo" : ""}" style="--i:${i}" data-k="tipos" data-v="${esc(t)}">${esc(t)} <span class="n">${cT[t]}</span></button>`).join("");
  const cO = cuenta((v) => v.o);
  $("#f-obtencion").innerHTML = Object.entries(OBTENCION).map(([k, t], i) => `<button class="chip ${f.obt.includes(k) ? "activo" : ""}" style="--i:${i}" data-k="obt" data-v="${k}">${t} <span class="n">${cO[k] || 0}</span></button>`).join("");
  const cC = cuenta((v) => v.car);
  const car = Object.keys(cC);
  $("#f-caract").closest(".grupo").hidden = !car.length;
  $("#f-caract").innerHTML = car.map((t, i) => `<button class="chip ${f.car.includes(t) ? "activo" : ""}" style="--i:${i}" data-k="car" data-v="${esc(t)}">${esc(t)} <span class="n">${cC[t]}</span></button>`).join("");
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
    if (f.tipos.length && !v.st.some((t) => f.tipos.includes(t))) return false;
    if (f.obt.length && !f.obt.includes(v.o)) return false;
    if (f.car.length && !f.car.every((c) => v.car.includes(c))) return false;
    if (f.nuevos && !v.nuevo) return false;
    if (f.favs && !this.favoritos.has(v.id)) return false;
    if (f.extranjeros && !(v.op && v.op !== v.p)) return false;
    return true;
  });
};
Veh.ordenar = function (l) {
  const m = this.f.modo;
  const brv = (v) => v.br[m] ?? 99;
  const por = {
    "br-asc": (a, b) => brv(a) - brv(b) || a.n.localeCompare(b.n),
    "br-desc": (a, b) => brv(b) - brv(a) || a.n.localeCompare(b.n),
    nombre: (a, b) => a.n.localeCompare(b.n, "es"),
    rango: (a, b) => a.r - b.r || brv(a) - brv(b),
    nuevo: (a, b) => (b.fs || "").localeCompare(a.fs || ""),
    reparacion: (a, b) => (a.rep[m] ?? 1e9) - (b.rep[m] ?? 1e9),
    recompensa: (a, b) => (b.mul[m] ?? 0) - (a.mul[m] ?? 0),
    arbol: (a, b) => a.p.localeCompare(b.p) || a.c.localeCompare(b.c) || a.ord - b.ord,
  }[this.f.orden] || ((a, b) => 0);
  return l.sort(por);
};

Veh.aplicar = function (soloRepintar) {
  const f = this.f;
  guardar("filtros", f);
  if (!soloRepintar) this.lista = this.ordenar(this.filtrar());
  contar($("#veh-cuenta"), this.lista.length, 500);
  $("#veh-vacio").hidden = this.lista.length > 0;
  // Filtros activos
  const act = [];
  if (f.q) act.push(["q", "", `“${esc(f.q)}”`]);
  f.naciones.forEach((p) => act.push(["naciones", p, NACIONES[p]]));
  if (f.brMin > 0 || f.brMax < this.maxEr) act.push(["br", "", `BR ${brTxt(erABr(f.brMin))}–${brTxt(erABr(f.brMax))} ${MODOS_BR[f.modo]}`]);
  f.rangos.forEach((r) => act.push(["rangos", r, `Rango ${ROMANOS[r]}`]));
  f.tipos.forEach((t) => act.push(["tipos", t, esc(t)]));
  f.obt.forEach((o) => act.push(["obt", o, OBTENCION[o]]));
  f.car.forEach((c) => act.push(["car", c, esc(c)]));
  if (f.nuevos) act.push(["nuevos", "", "Recientes"]);
  if (f.favs) act.push(["favs", "", "Favoritos"]);
  if (f.ocultos) act.push(["ocultos", "", "Con retirados"]);
  if (f.extranjeros) act.push(["extranjeros", "", "Subárbol"]);
  $("#filtros-activos").innerHTML = act.map(([k, v, t]) => `<button class="activo-chip" data-k="${k}" data-v="${esc(v)}">${t}<svg><use href="#i-x"/></svg></button>`).join("");
  $("#filtros-cuenta").textContent = act.length || "";
  $("#veh-lista").innerHTML = "";
  this.pintados = 0;
  this.pintarMas();
};
Veh.tarjeta = function (v, i) {
  const m = this.f.modo;
  const fav = this.favoritos.has(v.id);
  const obt = v.o !== "arbol" ? `<span class="pildora ${v.o}">${OBTENCION[v.o].split(" ")[0]}</span>` : "";
  return `<button class="vehiculo revela" style="--i:${i % 12}" data-id="${esc(v.id)}" data-o="${v.o}">
    <div class="vehiculo-img">${silueta(v.c)}<img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span class="vehiculo-br">${brTxt(v.br[m])}</span></div>
    <span class="vehiculo-fav ${fav ? "on" : ""}" data-id="${esc(v.id)}" role="button" aria-label="Favorito"><svg><use href="#i-estrella"/></svg></span>
    <div class="vehiculo-cuerpo">
      <div class="vehiculo-nombre">${bandera(v.p)}<span title="${esc(v.f)}">${esc(v.n)}</span></div>
      <div class="vehiculo-datos"><span class="pildora">${ROMANOS[v.r] || "?"}</span><span>${esc(v.st[0])}</span>${obt}${v.nuevo ? '<span class="pildora nuevo-v">Nuevo</span>' : ""}</div>
    </div></button>`;
};
Veh.pintarMas = function () {
  if (!this.montado || this.pintados >= this.lista.length) return;
  const lote = this.lista.slice(this.pintados, this.pintados + 60);
  $("#veh-lista").insertAdjacentHTML("beforeend", lote.map((v, i) => this.tarjeta(v, i)).join(""));
  this.pintados += lote.length;
  revelar($("#veh-lista"));
};

function filaDato(t, v, i) { return `<div class="dato" style="--i:${i}"><small>${t}</small><b>${v}</b></div>`; }
function abrirVehiculo(id, conHash = true) {
  const v = D.porId.get(id);
  if (!v) return;
  const tinte = { premium: "var(--premium)", escuadron: "var(--escuadron)", evento: "var(--evento)" }[v.o] || "var(--acento)";
  const datos = [];
  datos.push(["Nación", `${NACIONES[v.p] || v.p}${v.op && v.op !== v.p ? ` (de ${esc(NACIONES[v.op] || v.op)})` : ""}`]);
  datos.push(["Rango", ROMANOS[v.r] || "?"]);
  datos.push(["Tipo", esc(v.st.join(" · "))]);
  datos.push(["Cómo se consigue", OBTENCION[v.o]]);
  if (v.oro) datos.push(["Precio", `${num(v.oro)} GE`]);
  else if (v.pl) datos.push(["Precio", `${num(v.pl)} SL`]);
  if (v.rp && v.o === "arbol") datos.push(["Investigación", `${num(v.rp)} RP`]);
  if (v.o === "escuadron" && v.rp) datos.push(["Investigación", `${num(v.rp)} SRP`]);
  datos.push(["Reparación AB / RB / SB", v.rep.map(num).join(" / ") + " SL"]);
  if (v.mul[1]) datos.push(["Multiplicador SL (AB / RB / SB)", v.mul.map((x) => (x == null ? "—" : `×${x}`)).join(" / ")]);
  if (v.xp) datos.push(["Multiplicador RP", `×${v.xp}`]);
  if (v.tri) datos.push(["Tripulación", v.tri]);
  if (v.brt) datos.push(["BR en batallas de tierra", brTxt(v.brt)]);
  if (v.bl) datos.push(["Blindaje del casco", v.bl.join(" / ") + " mm"]);
  if (v.blt) datos.push(["Blindaje de la torreta", v.blt.join(" / ") + " mm"]);
  if (v.car.length) datos.push(["Características", esc(v.car.join(", "))]);
  if (v.fs) datos.push(["Llegó al juego", new Date(v.fs + "T00:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })]);
  const parecidos = D.vehiculos.filter((x) => x.id !== v.id && x.p === v.p && x.c === v.c && !x.oc && Math.abs((x.br[1] ?? 0) - (v.br[1] ?? 0)) <= 0.31)
    .sort((a, b) => Math.abs(a.br[1] - v.br[1]) - Math.abs(b.br[1] - v.br[1])).slice(0, 14);
  const enLineups = (D.lineups?.lineups || []).filter((l) => l.vehiculos.some((x) => x.id === v.id));
  const fav = Veh.favoritos.has(v.id);
  abrirModal(`<div class="ficha" style="--tinte:${tinte}">
    <div class="ficha-cab">
      <div class="ficha-img">${silueta(v.c)}<img src="${imgVehiculo(v.id)}" alt="${esc(v.n)}"></div>
      <div>
        <div class="meta">${bandera(v.p)}<span>${esc(NACIONES[v.p])}</span>${v.o !== "arbol" ? `<span class="pildora ${v.o}">${OBTENCION[v.o]}</span>` : ""}${v.nuevo ? '<span class="pildora nuevo-v">Nuevo</span>' : ""}${v.oc ? '<span class="pildora">Retirado u oculto</span>' : ""}</div>
        <h2>${esc(v.n)}</h2>
        <p class="completo">${esc(v.f)}${v.es && v.es !== v.f ? ` · ${esc(v.es)}` : ""}</p>
        <div class="br-tabla">${MODOS_BR.map((m, i) => `<div style="--i:${i}"><small>${m}</small><b>${brTxt(v.br[i])}</b></div>`).join("")}</div>
        <div class="lector-acciones">
          <a class="boton primario" href="https://wiki.warthunder.com/unit/${encodeURIComponent(v.id)}" target="_blank" rel="noopener"><svg><use href="#i-externo"/></svg>Ver en la wiki</a>
          <button class="boton" id="ficha-fav"><svg style="fill:${fav ? "currentColor" : "none"}"><use href="#i-estrella"/></svg><span>${fav ? "En favoritos" : "Añadir a favoritos"}</span></button>
        </div>
      </div>
    </div>
    <div class="datos-tabla">${datos.map(([t, x], i) => filaDato(t, x, i)).join("")}</div>
    ${enLineups.length ? `<h3 class="seccion-titulo">Aparece en estas lineups</h3><div class="chips">${enLineups.map((l, i) => `<button class="chip" style="--i:${i}" data-lineup="${esc(l.id)}">${bandera(l.nacion)}${esc(l.titulo)}</button>`).join("")}</div>` : ""}
    ${parecidos.length ? `<h3 class="seccion-titulo">Otros de ${esc(NACIONES[v.p])} con BR parecida</h3><div class="mini-lista">${parecidos.map((x, i) => `<button class="mini" style="--i:${i}" data-veh="${esc(x.id)}"><img src="${imgVehiculo(x.id)}" alt="" loading="lazy"><span>${esc(x.n)} <small>${brTxt(x.br[1])}</small></span></button>`).join("")}</div>` : ""}
  </div>`, { hash: conHash ? `#vehiculo/${v.id}` : undefined });
  if (!conHash && hashAntesModal == null) hashAntesModal = "#vehiculos";
  $("#ficha-fav").onclick = (e) => {
    if (Veh.favoritos.has(v.id)) Veh.favoritos.delete(v.id); else Veh.favoritos.add(v.id);
    guardar("favoritos", [...Veh.favoritos]);
    const on = Veh.favoritos.has(v.id);
    $("svg", e.currentTarget).style.fill = on ? "currentColor" : "none";
    $("span", e.currentTarget).textContent = on ? "En favoritos" : "Añadir a favoritos";
    $$(`.vehiculo-fav[data-id="${CSS.escape(v.id)}"]`).forEach((x) => x.classList.toggle("on", on));
  };
}
document.addEventListener("click", (e) => {
  const m = e.target.closest("[data-veh]");
  if (m) { abrirVehiculo(m.dataset.veh); return; }
  const l = e.target.closest("[data-lineup]");
  if (l) {
    const lu = D.lineups.lineups.find((x) => x.id === l.dataset.lineup);
    if (!lu) return;
    cerrarModal();
    Lu.modo = lu.modo; Lu.nacion = "todas"; Lu.montado = false;
    location.hash = "#lineups";
    setTimeout(() => { Lu.iniciar(); const card = $(`.lineup[data-id="${CSS.escape(lu.id)}"]`); card?.scrollIntoView({ behavior: "smooth", block: "center" }); card?.animate([{ boxShadow: "0 0 0 0 var(--acento)" }, { boxShadow: "0 0 0 4px var(--acento)" }, { boxShadow: "0 0 0 0 transparent" }], { duration: 1600 }); }, 350);
  }
});

/* ====================================================================== */
/* PRÓXIMOS                                                               */
/* ====================================================================== */
const Prox = { filtro: "todos" };
async function cargarProximos() {
  try { D.proximos = await cargarJSON("datos/proximos.json"); } catch (e) { D.proximos = { vehiculos: [] }; }
  pintarProximos();
}
function pintarProximos() {
  const todos = D.proximos?.vehiculos || [];
  const pend = todos.filter((p) => p.estado !== "en_juego");
  const disp = todos.filter((p) => p.estado === "en_juego");
  const naciones = new Set(pend.map((p) => p.nacion));
  const corte = D.proximos?.ultima_actualizacion_mayor;
  $("#prox-estadisticas").innerHTML = [
    ["Vehículos anunciados", pend.length, true],
    ["Naciones", naciones.size, true],
    ["En desarrollo (WIP)", pend.filter((p) => p.estado === "wip").length, true],
    ["Última gran actualización", corte ? new Date(corte + "T00:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : "—", false],
  ].map(([t, v, n], i) => `<div class="estadistica revela" style="--i:${i}"><small>${t}</small><b ${n ? `data-contar="${v}"` : ""}>${n ? 0 : esc(v)}</b></div>`).join("");
  setTimeout(() => $$("#prox-estadisticas [data-contar]").forEach((b) => contar(b, Number(b.dataset.contar))), 200);

  const ops = [["todos", "Todos", pend.length], ...[...naciones].map((p) => [p, NACIONES[p] || p, pend.filter((x) => x.nacion === p).length])];
  $("#prox-filtros").innerHTML = ops.map(([k, t, n], i) => `<button class="chip ${Prox.filtro === k ? "activo" : ""}" style="--i:${i}" data-k="${esc(k)}">${k !== "todos" ? bandera(k) : ""}${esc(t)} <span class="n">${n}</span></button>`).join("");
  const lista = pend.filter((p) => Prox.filtro === "todos" || p.nacion === Prox.filtro);
  $("#prox-lista").innerHTML = lista.length ? lista.map((p, i) => tarjetaAnuncio(p, i)).join("") : `<div class="vacio"><svg><use href="#i-radar"/></svg><p>Todavía no hay vehículos anunciados para la próxima actualización.<br>Aparecerán aquí en cuanto Gaijin publique los dev blogs.</p></div>`;
  $("#prox-disponibles").innerHTML = disp.length ? `<h3 class="seccion-titulo">Anunciados hace poco que ya puedes conseguir</h3><div class="linea-tiempo">${disp.map((p, i) => tarjetaAnuncio(p, i)).join("")}</div>` : "";
  revelar($("#vista-proximos"));
}
function tarjetaAnuncio(p, i) {
  const estado = { anunciado: "Anunciado", wip: "En desarrollo", en_juego: "Ya en el juego" }[p.estado];
  const v = p.en_juego && D.porId.get(p.en_juego);
  return `<article class="anuncio revela" style="--i:${i}">
    <div class="anuncio-media"><img src="${esc(p.imagen || p.miniatura)}" data-alt="${esc(p.miniatura)}" alt="" loading="lazy"></div>
    <div class="anuncio-texto">
      <div class="meta">${bandera(p.nacion)}<span>${esc(NACIONES[p.nacion] || p.nacion)}</span><span class="pildora">Rango ${ROMANOS[p.rango] || "?"}</span><span>${esc(p.tipo)}</span><span class="estado ${p.estado}">${estado}</span>${p.evento ? '<span class="pildora evento">Evento / premium</span>' : ""}</div>
      <h2>${esc(p.nombre)}</h2>
      ${p.resumen ? `<p>${esc(p.resumen)}</p>` : ""}
      ${p.vistazo?.length ? `<ul class="vistazo">${p.vistazo.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <div class="anuncio-acciones">
        <button class="boton primario" data-noticia="${p.noticia}"><svg><use href="#i-noticias"/></svg>Leer el dev blog</button>
        ${v ? `<button class="boton" data-veh="${esc(v.id)}"><svg><use href="#i-tanque"/></svg>Ficha del vehículo</button>` : ""}
        <span class="meta" style="margin-left:auto">${esc(diaRelativo(p.fecha))}</span>
      </div>
    </div></article>`;
}
$("#prox-filtros").addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (c) { Prox.filtro = c.dataset.k; pintarProximos(); } });
document.addEventListener("click", (e) => { const b = e.target.closest("[data-noticia]"); if (b) abrirNoticia(Number(b.dataset.noticia)); });

/* ====================================================================== */
/* LINEUPS                                                                */
/* ====================================================================== */
const ROLES = { principal: "Principal", apoyo: "Apoyo", antiaereo: "Antiaéreo", explorador: "Explorador", cazacarros: "Cazacarros", aire: "Avión", heli: "Helicóptero", caza: "Caza", ataque: "Ataque", bombardero: "Bombardero" };
const Lu = { modo: leer("lu-modo", "tierra_rb"), nacion: "todas", montado: false };
Lu.iniciar = function () {
  if (!D.lineups || !D.vehiculos.length) return;
  if (!this.montado) {
    this.montado = true;
    const modos = D.lineups.modos;
    segmentos($("#lu-modos"), Object.entries(modos).map(([k, m]) => [k, m.nombre, D.lineups.lineups.filter((l) => l.modo === k).length]), this.modo, (v) => {
      this.modo = v; this.nacion = "todas"; guardar("lu-modo", v); this.pintar();
    });
  }
  this.pintar();
};
Lu.brDe = function (id, modoKey) {
  const v = D.porId.get(id); const m = D.lineups.modos[modoKey];
  if (!v) return null;
  // En tierra, aviones y helicópteros usan su BR de batallas de tierra
  if (modoKey.startsWith("tierra") && (v.c === "aviacion" || v.c === "helicopteros") && v.brt && m.i === 1) return v.brt;
  return v.br[m.i];
};
Lu.tarjetaVeh = function (it, modoKey, tope, i) {
  const v = D.porId.get(it.id);
  if (!v) return "";
  const b = this.brDe(it.id, modoKey);
  const fuera = tope != null && b != null && b < tope - 1.01;
  return `<button class="lu-v ${fuera ? "fuera" : ""}" style="--i:${i}" data-veh="${esc(v.id)}" title="${esc(v.f)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span>${esc(v.n)}</span><small>${esc(ROLES[it.rol] || it.rol)}<b>${brTxt(b)}</b></small></button>`;
};
Lu.pintar = function () {
  const todas = D.lineups.lineups.filter((l) => l.modo === this.modo);
  const nac = [...new Set(todas.map((l) => l.nacion))];
  $("#lu-naciones").innerHTML = [["todas", "Todas"], ...nac.map((p) => [p, NACIONES[p]])].map(([k, t], i) => `<button class="chip ${this.nacion === k ? "activo" : ""}" style="--i:${i}" data-k="${k}">${k !== "todas" ? bandera(k) : ""}${t}</button>`).join("");
  const lista = todas.filter((l) => this.nacion === "todas" || l.nacion === this.nacion);
  const corto = D.lineups.modos[this.modo].corto;
  $("#lu-lista").innerHTML = lista.map((l, i) => {
    const brs = l.vehiculos.map((x) => this.brDe(x.id, l.modo)).filter((b) => b != null);
    const tope = brs.length ? Math.max(...brs) : null;
    const min = brs.length ? Math.min(...brs) : null;
    const desfase = tope != null && tope - min > 1.01 && !l.modo.startsWith("helis") && !l.modo.startsWith("aire");
    return `<article class="lineup revela" style="--i:${i % 6}" data-id="${esc(l.id)}">
      <div class="lineup-cab">${bandera(l.nacion)}<div><h3>${esc(l.titulo)}</h3><div class="meta"><span>${esc(NACIONES[l.nacion])}</span><span class="pildora">${esc(l.estilo)}</span><span>${l.vehiculos.length} vehículos</span></div></div>
        <div class="lineup-br"><small>BR ${esc(corto)}</small><b>${brTxt(tope)}</b><small>${min != null && min !== tope ? `desde ${brTxt(min)}` : ""}</small></div></div>
      <p>${esc(l.descripcion)}</p>
      <div class="lineup-vehiculos">${l.vehiculos.map((x, j) => this.tarjetaVeh(x, l.modo, desfase ? tope : null, j)).join("")}</div>
      ${desfase ? '<p class="aviso-br">Las BR han cambiado desde que se hizo esta lineup: los marcados en rojo quedan más de 1.0 por debajo.</p>' : ""}
      ${l.consejos?.length ? `<details class="consejos"><summary><svg><use href="#i-flecha"/></svg>Consejos (${l.consejos.length})</summary><ul>${l.consejos.map((c, k) => `<li style="--i:${k}">${esc(c)}</li>`).join("")}</ul></details>` : ""}
      <div class="lineup-pie"><button class="boton" data-generar="${esc(l.modo)}|${esc(l.nacion)}|${tope ?? ""}"><svg><use href="#i-dado"/></svg>Generar una parecida</button></div>
    </article>`;
  }).join("") || `<div class="vacio"><p>No hay lineups para este modo todavía.</p></div>`;
  revelar($("#vista-lineups"));
};
$("#lu-naciones").addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (c) { Lu.nacion = c.dataset.k; Lu.pintar(); } });

/* Generador automático a partir de los datos del juego */
const Gen = { modo: "tierra_rb", nacion: "germany", br: 6.7, premium: true, semilla: 0 };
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
  const tomar = (lista, n, rol, max = 2) => {
    const usados = {};
    for (const { v } of lista) {
      if (elegidos.length && elegidos.some((e) => e.id === v.id)) continue;
      const t = v.st[0];
      if ((usados[t] || 0) >= max) continue;
      usados[t] = (usados[t] || 0) + 1;
      elegidos.push({ id: v.id, rol: typeof rol === "function" ? rol(v) : rol });
      if (!--n) break;
    }
  };
  const esAA = (v) => v.st.includes("Antiaéreo");
  if (Gen.modo.startsWith("tierra")) {
    tomar(pool(["tierra"], (v) => !esAA(v)), 5, (v) => (v.st[0] === "Cazacarros" ? "cazacarros" : v.st[0] === "Tanque ligero" ? "explorador" : "principal"), 3);
    tomar(pool(["tierra"], esAA), 1, "antiaereo");
    tomar(pool(["aviacion"], (v) => v.st.some((t) => /ataque|Asalto|Caza/.test(t))), 1, "aire");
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
    ? `<div class="lineup"><div class="lineup-cab">${bandera(Gen.nacion)}<div><h3>Lineup generada · ${esc(NACIONES[Gen.nacion])}</h3><div class="meta"><span>${esc(D.lineups.modos[Gen.modo].nombre)}</span><span>${elegidos.length} vehículos</span></div></div><div class="lineup-br"><small>BR ${corto}</small><b>${brTxt(Math.max(...brs))}</b><small>desde ${brTxt(Math.min(...brs))}</small></div></div>
       <div class="lineup-vehiculos">${elegidos.map((x, i) => Lu.tarjetaVeh(x, Gen.modo, null, i)).join("")}</div></div>`
    : `<div class="vacio"><svg><use href="#i-radar"/></svg><p>No hay vehículos de ${esc(NACIONES[Gen.nacion])} para esa BR en este modo.</p></div>`;
}
function abrirGenerador(modo, nacion, br) {
  if (modo) Gen.modo = modo;
  if (nacion && nacion !== "todas") Gen.nacion = nacion;
  if (br) Gen.br = Number(br);
  Gen.semilla = 0;
  const brs = [...new Set(D.vehiculos.map((v) => v.br[1]).filter(Boolean))].sort((a, b) => a - b);
  abrirModal(`<div class="generador"><h2>Generador de lineups</h2><p>Elige nación, modo y BR máxima: se escogen los mejores vehículos del juego dentro de 1.0 de BR, con variedad de tipos.</p>
    <div class="gen-controles">
      <label>Nación<select id="gen-nacion">${Object.entries(NACIONES).map(([k, t]) => `<option value="${k}" ${k === Gen.nacion ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label>Modo<select id="gen-modo">${Object.entries(D.lineups.modos).filter(([k]) => k !== "naval_costera" || true).map(([k, m]) => `<option value="${k}" ${k === Gen.modo ? "selected" : ""}>${m.nombre}</option>`).join("")}</select></label>
      <label>BR máxima<div class="gen-br"><input type="range" id="gen-br" min="0" max="${brs.length - 1}" value="${Math.max(0, brs.findIndex((b) => b >= Gen.br))}"><output id="gen-br-v">${brTxt(Gen.br)}</output></div></label>
      <label>Opciones<span class="interruptor" style="text-transform:none;letter-spacing:0;font-weight:500"><input type="checkbox" id="gen-premium" ${Gen.premium ? "checked" : ""}><span></span>Incluir premium y eventos</span></label>
    </div>
    <div class="gen-resultado" id="gen-resultado"></div>
    <div class="lector-acciones"><button class="boton primario" id="gen-barajar"><svg><use href="#i-dado"/></svg>Otra combinación</button></div>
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
  if (!q) { cont.innerHTML = `<div class="paleta-vacia">Escribe el nombre de un vehículo (p. ej. «Tiger», «F-16») o de una noticia.</div>`; return; }
  const veh = D.vehiculos.filter((v) => !v.oc && v._q.includes(q)).sort((a, b) => (norm(a.n).startsWith(q) ? 0 : 1) - (norm(b.n).startsWith(q) ? 0 : 1) || a.n.length - b.n.length).slice(0, 8);
  const not = D.noticias.filter((n) => norm(n.titulo).includes(q)).slice(0, 6);
  let i = 0;
  cont.innerHTML = (veh.length ? `<div class="paleta-grupo">Vehículos</div>` + veh.map((v) => `<button class="paleta-item" style="--i:${i}" data-i="${i++}" data-veh="${esc(v.id)}"><img src="${imgVehiculo(v.id)}" alt="" loading="lazy"><span class="t"><b>${esc(v.n)}</b><small>${esc(NACIONES[v.p])} · ${esc(v.st[0])} · BR ${brTxt(v.br[1])}</small></span>${bandera(v.p)}</button>`).join("") : "")
    + (not.length ? `<div class="paleta-grupo">Noticias</div>` + not.map((n) => `<button class="paleta-item" style="--i:${i}" data-i="${i++}" data-noticia="${n.id}"><img src="${esc(n.imagen)}" alt="" loading="lazy" style="object-fit:cover"><span class="t"><b>${esc(n.titulo)}</b><small>${esc(n.etiqueta)} · ${esc(diaRelativo(n.fecha))}</small></span><svg><use href="#i-flecha"/></svg></button>`).join("") : "")
    || `<div class="paleta-vacia">Sin resultados para «${esc(texto)}».</div>`;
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
/* Arranque                                                               */
/* ====================================================================== */
(async function arrancar() {
  // Esqueletos mientras carga
  $("#noticias-destacada").innerHTML = `<div class="esqueleto" style="height:340px;border-radius:20px;margin-bottom:26px"></div>`;
  $("#noticias-lista").innerHTML = Array.from({ length: 6 }, () => `<div class="esqueleto" style="height:330px"></div>`).join("");
  $("#veh-lista").innerHTML = Array.from({ length: 12 }, () => `<div class="esqueleto" style="height:200px"></div>`).join("");
  irA();
  requestAnimationFrame(moverIndicador);

  const pNoticias = cargarNoticias(true);
  const pVeh = cargarJSON("datos/vehiculos.json", false).then((d) => {
    D.vehiculos = d.vehiculos || [];
    D.versionVeh = d.version;
    D.vehiculos.forEach((v) => { v._q = norm(`${v.n} ${v.f} ${v.es || ""} ${v.id}`); D.porId.set(v.id, v); });
    Veh.maxEr = Math.max(...D.vehiculos.flatMap((v) => v.br.filter(Boolean).map(brAEr)));
    if (Veh.f.brMax > Veh.maxEr) Veh.f.brMax = Veh.maxEr;
    contar($("#veh-total"), D.vehiculos.filter((v) => !v.oc).length);
    $("#veh-version").textContent = d.version ? `v${d.version}` : "";
    Veh.listo = true;
    Veh.esperas.forEach((r) => r());
    if (vistaActual === "vehiculos") Veh.iniciar();
  }).catch(() => { $("#veh-lista").innerHTML = `<div class="vacio"><p>No se han podido cargar los vehículos.</p></div>`; });
  const pLu = cargarJSON("datos/lineups.json", false).then((d) => (D.lineups = d)).catch(() => (D.lineups = { modos: {}, lineups: [] }));
  await Promise.all([pNoticias, pVeh, pLu]);
  await cargarProximos();
  if (vistaActual === "lineups") Lu.iniciar();
})();
