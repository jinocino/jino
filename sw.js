"use strict";
// Jino – service worker: tutti i file in cache, così l'app si apre anche senza rete.
// AD OGNI MODIFICA DEI FILE: aumenta VERSION (e APP_VERSION in app.js).
// Il telefono scarica i nuovi file e l'app mostra "Nuova versione disponibile, tocca per aggiornare".

const VERSION = "1.0.2";
const CACHE = "contaspese-" + VERSION;
const ASSETS = [
  "./",
  "index.html",
  "style.css",
  "core.js",
  "i18n.js",
  "db.js",
  "app.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  // cache: "reload" evita di mettere in cache copie vecchie prese dalla cache HTTP
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" })))));
  // Niente skipWaiting automatico: aspetta il tocco sull'avviso di aggiornamento.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("contaspese-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

// Prova sul PC (localhost): prima la rete, così le modifiche si vedono subito; la cache serve solo offline.
const DEV = ["localhost", "127.0.0.1"].includes(self.location.hostname);

// Online: prima la cache, poi la rete (l'app è tutta statica e versionata).
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (DEV) {
    event.respondWith(fetch(req, { cache: "no-store" }).catch(() =>
      caches.match(req.mode === "navigate" ? "index.html" : req, { cacheName: CACHE, ignoreSearch: true })));
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(caches.match("index.html", { cacheName: CACHE }).then((r) => r || fetch(req)));
    return;
  }
  event.respondWith(
    caches.match(req, { cacheName: CACHE, ignoreSearch: true }).then((cached) => cached || fetch(req))
  );
});
