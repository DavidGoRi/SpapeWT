/* SpapeWT · service worker: app instalable, funciona sin conexión con los últimos datos y avisa de noticias */
const VERSION = "spapewt-20261208p";
const BASE = ["./", "index.html", "estilos.css", "app.js", "i18n.js", "simulador.js", "mio.js", "guia.js", "tienda.js", "ficha.js", "icono.svg", "icono-192.png", "icono-512.png", "manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== "spapewt-img").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Imágenes de la wiki: primero la caché (cambian muy poco)
  if (/static\.encyclopedia\.warthunder\.com|staticfiles\.warthunder\.com/.test(url.host)) {
    e.respondWith(caches.open("spapewt-img").then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok || r.type === "opaque") c.put(req, r.clone());
        return r;
      } catch (err) { return hit || Response.error(); }
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // Datos: primero la red (para tenerlos al día) y, sin conexión, la última copia
  if (url.pathname.includes("/datos/")) {
    const clave = url.origin + url.pathname;
    // Datos grandes que cambian poco (vehículos, armamento, mapas…; se piden sin "?t="): si la copia
    // guardada tiene menos de 6 horas se usa al momento y se actualiza por detrás para la próxima visita
    if (!url.searchParams.has("t")) {
      e.respondWith(caches.open(VERSION).then(async (c) => {
        const hit = await c.match(clave);
        const red = fetch(req).then((r) => { if (r.ok) c.put(clave, r.clone()); return r; });
        const edad = hit ? Date.now() - (Number(hit.headers.get("x-guardado")) || Date.parse(hit.headers.get("date") || 0) || 0) : Infinity;
        if (hit && edad < 6 * 3600 * 1000) { e.waitUntil(red.catch(() => {})); return hit; }
        return red.catch(() => hit || Response.error());
      }));
      return;
    }
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(clave, copia)); }
      return r;
    }).catch(() => caches.match(clave)));
    return;
  }
  // Resto de la web: primero la red (siempre la versión nueva) y, sin conexión, la copia guardada
  e.respondWith(fetch(req).then((r) => {
    if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(url.origin + url.pathname, copia)); }
    return r;
  }).catch(() => caches.match(url.origin + url.pathname).then((hit) => hit || caches.match(req, { ignoreSearch: true }))));
});

// Comprobación periódica de noticias (navegadores que lo permiten, con la app instalada)
self.addEventListener("periodicsync", (e) => {
  if (e.tag !== "noticias") return;
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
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
