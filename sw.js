/* Hält die App offline verfügbar. Lesestellen und Notizen liegen nur im
   Speicher des Geräts und werden hier nicht angefasst. */
var PREFIX = "bibel-";
var CACHE = PREFIX + "2026-12-27b";
var ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./favicon.png"];

function fillCache(){ return caches.open(CACHE).then(function(c){ return c.addAll(ASSETS.map(function(u){ return new Request(u, {cache: "no-cache"}); })); }); }

self.addEventListener("install", function(e){
  e.waitUntil(fillCache().then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  /* nur eigene alte Stände löschen: das Tagebuch liegt auf derselben Domain */
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){ if(k.indexOf(PREFIX) === 0 && k !== CACHE) return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if(req.mode === "navigate"){
    /* neue Fassung sofort zeigen, ohne Netz oder bei langsamem Netz die gespeicherte */
    var net = fetch(req).then(function(res){ if(!res.ok) throw new Error("status"); return res; });
    e.waitUntil(net.then(fillCache).catch(function(){}));
    e.respondWith(caches.open(CACHE).then(function(c){ return c.match("./index.html"); }).then(function(hit){
      if(!hit) return net;
      return Promise.race([net, new Promise(function(ok){ setTimeout(function(){ ok(hit); }, 2500); })]).catch(function(){ return hit; });
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(function(c){ return c.match(req); }).then(function(hit){ return hit || fetch(req); }));
});
