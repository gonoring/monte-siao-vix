/* App do teste dos temperamentos: guarda a página, os dados e as bibliotecas
   para o teste e o PDF funcionarem sem internet. Atua só em /temperamentos/. */
"use strict";
var CACHE = "temperamentos-v1";
var PAGINA = new URL("./", self.location).href;
var DADOS = new URL("../dados/disc.json", self.location).href;
var BASICO = [PAGINA, DADOS, "manifest.webmanifest", "icone-192.png", "icone-512.png", "icone-180.png"];
var EXTERNOS = ["https://cdnjs.cloudflare.com", "https://fonts.googleapis.com", "https://fonts.gstatic.com"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(BASICO); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.filter(function (n) { return n.indexOf("temperamentos-") === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

function permitido(url) {
  return url.origin === self.location.origin || EXTERNOS.indexOf(url.origin) >= 0;
}

/* a página avisa quais arquivos usou (CSS, JS, fontes, jsPDF) para guardá-los também */
self.addEventListener("message", function (e) {
  if (!e.data || e.data.tipo !== "guardar") return;
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(e.data.urls.map(function (u) {
      var url = new URL(u, self.location);
      if (!permitido(url)) return null;
      return c.match(url.href).then(function (ja) {
        if (ja) return null;
        return fetch(url.href).then(function (r) { if (r.ok) return c.put(url.href, r); }).catch(function () {});
      });
    }));
  }));
});

function redePrimeiro(req, chave) {
  return fetch(req).then(function (r) {
    if (r.ok) { var copia = r.clone(); caches.open(CACHE).then(function (c) { c.put(chave, copia); }); }
    return r;
  }).catch(function () {
    return caches.match(chave, { ignoreSearch: true }).then(function (r) { return r || Response.error(); });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (!permitido(url)) return;
  if (req.mode === "navigate") {
    if (url.href.split(/[?#]/)[0] === PAGINA) e.respondWith(redePrimeiro(req, PAGINA));
    return;
  }
  if (url.href.split("?")[0] === DADOS) { e.respondWith(redePrimeiro(req, DADOS)); return; }
  /* CSS e JS do site têm o conteúdo no nome; bibliotecas e fontes têm versão fixa: cache primeiro */
  e.respondWith(caches.match(req).then(function (r) {
    return r || fetch(req).then(function (resp) {
      if (resp.ok) { var copia = resp.clone(); caches.open(CACHE).then(function (c) { c.put(req, copia); }); }
      return resp;
    });
  }));
});
