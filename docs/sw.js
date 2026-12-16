/* SpapeWT · service worker: app instalable, funciona sin conexión con los últimos datos y avisa de noticias */
const VERSION = "spapewt-20261216b";
const BASE = ["./", "index.html", "estilos.css", "app.js", "i18n.js", "simulador.js", "mio.js", "guia.js", "tienda.js", "ficha.js", "calc.js", "lab.js", "icono.svg", "icono-192.png", "icono-512.png", "manifest.webmanifest"];

// Cachés: la web (se renueva con cada versión), los datos y las imágenes (se conservan entre versiones para
// que sin conexión siga habiendo algo que ver aunque la web se haya actualizado entre medias)
const DATOS = "spapewt-datos";
const IMG = "spapewt-img";
const MAX_IMG = 1500; // fotos guardadas como mucho (unos 30-60 MB); se borran las más antiguas

// Los .js y .css se piden con ?v=<versión> (index.html y app.js): se guardan también con esa dirección exacta
const V = VERSION.replace("spapewt-", "");
const CON_V = (f) => /\.(js|css)$/.test(f) ? `${f}?v=${V}` : f;
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE.map(CON_V))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("spapewt-2")).filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Guarda una respuesta apuntando cuándo y con qué versión de la web se guardó
async function guardar(c, clave, r) {
  const h = new Headers(r.headers);
  h.set("x-guardado", String(Date.now()));
  h.set("x-ver", VERSION);
  await c.put(clave, new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: h }));
}
let puestas = 0;
async function recortarImg(c) {
  if (++puestas % 40) return;
  const ks = await c.keys();
  for (const k of ks.slice(0, Math.max(0, ks.length - MAX_IMG))) await c.delete(k);
}
// Imágenes: primero la caché (no cambian)
function imagen(e, req, clave) {
  e.respondWith(caches.open(IMG).then(async (c) => {
    const hit = await c.match(clave || req);
    if (hit) return hit;
    try {
      const r = await fetch(req);
      if (r.ok || r.type === "opaque") { c.put(clave || req, r.clone()).then(() => recortarImg(c)).catch(() => {}); }
      return r;
    } catch (err) { return Response.error(); }
  }));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (/static\.encyclopedia\.warthunder\.com|staticfiles\.warthunder\.com/.test(url.host)) return imagen(e, req);
  if (url.origin !== location.origin) return;
  // Miniaturas de los vehículos (datos/mini/*.webp)
  if (url.pathname.includes("/datos/mini/") && url.pathname.endsWith(".webp")) return imagen(e, req, url.origin + url.pathname);
  // Datos: primero la red (para tenerlos al día) y, sin conexión, la última copia
  if (url.pathname.includes("/datos/")) {
    const clave = url.origin + url.pathname;
    // Datos grandes que cambian poco (vehículos, armamento, mapas…; se piden sin "?t="): si la copia
    // guardada es de esta versión de la web y tiene menos de 6 horas se usa al momento y se actualiza
    // por detrás para la próxima visita
    if (!url.searchParams.has("t")) {
      e.respondWith(caches.open(DATOS).then(async (c) => {
        const hit = await c.match(clave);
        const red = fetch(req).then((r) => { if (r.ok) e.waitUntil(guardar(c, clave, r.clone()).catch(() => {})); return r; });
        const edad = hit ? Date.now() - (Number(hit.headers.get("x-guardado")) || 0) : Infinity;
        if (hit && hit.headers.get("x-ver") === VERSION && edad < 6 * 3600 * 1000) { e.waitUntil(red.catch(() => {})); return hit; }
        return red.catch(() => hit || Response.error());
      }));
      return;
    }
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(DATOS).then((c) => guardar(c, clave, copia))); }
      return r;
    }).catch(() => caches.match(clave, { cacheName: DATOS }).then((hit) => hit || Response.error())));
    return;
  }
  // Archivos de la web con versión en la dirección (app.js?v=…, estilos.css?v=…): no cambian hasta la
  // versión siguiente, así que salen de la caché al momento (antes se esperaba a la red en cada visita)
  if (url.searchParams.has("v") && /\.(js|css)$/.test(url.pathname)) {
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const hit = await c.match(req.url);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok) c.put(req.url, r.clone()).catch(() => {});
        return r;
      } catch (err) { return (await caches.match(req, { ignoreSearch: true })) || Response.error(); }
    }));
    return;
  }
  // Resto de la web (la página): primero la red (siempre la versión nueva) y, sin conexión, la copia guardada
  e.respondWith(fetch(req).then((r) => {
    if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(url.origin + url.pathname, copia)); }
    return r;
  }).catch(() => caches.match(url.origin + url.pathname).then((hit) => hit || caches.match(req, { ignoreSearch: true }))));
});

// Comprobación periódica de noticias (navegadores que lo permiten, con la app instalada)
self.addEventListener("periodicsync", (e) => {
  if (e.tag !== "noticias") return;
  e.waitUntil((async () => {
    const c = await caches.open(DATOS);
    const base = self.registration.scope;
    const anterior = await c.match(base + "datos/noticias.json");
    const viejas = anterior ? new Set(((await anterior.json()).noticias || []).map((n) => n.id)) : null;
    const r = await fetch(base + "datos/noticias.json?t=" + Date.now());
    if (!r.ok) return;
    const datos = await r.clone().json();
    await c.put(base + "datos/noticias.json", r);
    if (!viejas) return;
    for (const n of (datos.noticias || []).filter((x) => !viejas.has(x.id)).slice(0, 3)) {
      await self.registration.showNotification(n.titulo_es || n.titulo, {
        body: (n.resumen_es || n.resumen || "").slice(0, 140), icon: "icono-192.png", badge: "icono-192.png",
        data: { url: base + "#noticia/" + n.id }, tag: "noticia-" + n.id,
      });
    }
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((cs) => {
    for (const c of cs) if ("focus" in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
