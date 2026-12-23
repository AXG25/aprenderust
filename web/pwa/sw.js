// Guarda la app completa en el celular. Primero responde lo guardado; una versión nueva se baja por detrás y se ve al volver a abrir.
const GUARDADO = "rust-VERSION";
const ARCHIVOS = ["./", "manifest.json", "icono-192.png", "icono-512.png", "icono-lleno.png", "icono-apple.png"];
addEventListener("install", e => {
  skipWaiting();
  e.waitUntil(caches.open(GUARDADO).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: "reload" })))));
});
addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== GUARDADO).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener("fetch", e => {
  if (e.request.url.endsWith(".mp4")) return; // el video no se guarda, y Safari lo pide por partes directo al servidor
  if (e.request.method === "GET" && new URL(e.request.url).origin === location.origin)
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r ?? fetch(e.request)));
});
