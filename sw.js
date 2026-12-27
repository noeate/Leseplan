/* Hält die App offline verfügbar. Lesestellen und Notizen liegen nur im
   Speicher des Geräts und werden hier nicht angefasst. */
var PREFIX = "bibel-";
var CACHE = PREFIX + "2026-12-27k";
/* der Bibeltext ändert sich nicht und liegt deshalb in einem eigenen Speicher */
var TEXT = "bibeltext-lut1912-1";
var TEXT_URL = "./luther1912.json";
var ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./favicon.png"];

function fillCache(){ return caches.open(CACHE).then(function(c){ return c.addAll(ASSETS.map(function(u){ return new Request(u, {cache: "no-cache"}); })); }); }
function fillText(){
  return caches.open(TEXT).then(function(c){
    return c.match(TEXT_URL).then(function(hit){ return hit || c.add(TEXT_URL); });
  }).catch(function(){});
}

self.addEventListener("install", function(e){
  e.waitUntil(fillCache().then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  /* nur eigene alte Stände löschen: das Tagebuch liegt auf derselben Domain */
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){ if(k.indexOf(PREFIX) === 0 && k !== CACHE) return caches.delete(k); }));
  }).then(function(){ fillText(); return self.clients.claim(); }));
});
self.addEventListener("fetch", function(e){
  var req = e.request, url = new URL(req.url);
  if(req.method !== "GET" || url.origin !== self.location.origin) return;
  if(url.pathname.slice(-15) === "luther1912.json"){
    e.respondWith(caches.open(TEXT).then(function(c){
      return c.match(TEXT_URL).then(function(hit){
        return hit || fetch(req).then(function(res){ if(res.ok) c.put(TEXT_URL, res.clone()); return res; });
      });
    }));
    return;
  }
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
