// =====================================================================
//  Service Worker (modelo): o plugin "pwa" do vite.config.ts preenche
//  a versão e a lista de arquivos abaixo e grava o resultado em dist/sw.js.
//
//  Na instalação baixa TUDO (app + redes neurais + modelo de plantas);
//  depois responde do cache: o app abre rápido e funciona sem internet.
//  Versão nova do app = sw.js diferente → baixa a nova lista e apaga a antiga.
// =====================================================================
const VERSAO = "__VERSAO__";
const ARQUIVOS = __ARQUIVOS__;
const PREFIXO = "guia-plantas-";
const CACHE = PREFIXO + VERSAO;

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith(PREFIXO) && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // páginas: a raiz do app é o index.html
    const chave = req.mode === "navigate" ? new URL("./", self.registration.scope).href : req;
    // ignoreVary: o servidor pode mandar "Vary: Origin" e scripts de módulo pedem com Origin
    const salvo = await cache.match(chave, { ignoreSearch: true, ignoreVary: true });
    if (salvo) return salvo;
    return fetch(req);
  })());
});
