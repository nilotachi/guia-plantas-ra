// =====================================================================
//  Service Worker (modelo): o plugin "pwa" do vite.config.ts preenche
//  as versões e as listas de arquivos abaixo e grava o resultado em dist/sw.js.
//
//  Dois caches:
//   - APP: código, estilo, fontes, ícones (pequeno; muda a cada publicação)
//   - IA:  redes neurais e modelo de plantas (~20 MB; só muda quando um
//          modelo muda). Assim, publicar uma mudança de tela NÃO faz o
//          celular baixar a IA de novo.
//  Na instalação baixa o que faltar; depois responde do cache: o app abre
//  rápido e funciona sem internet.
// =====================================================================
const PREFIXO = "guia-plantas-";
const CACHE_APP = PREFIXO + "app-__VERSAO_APP__";
const CACHE_IA = PREFIXO + "ia-__VERSAO_IA__";
const ARQUIVOS_APP = __ARQUIVOS_APP__;
const ARQUIVOS_IA = __ARQUIVOS_IA__;

self.addEventListener("install", (ev) => {
  ev.waitUntil((async () => {
    const app = await caches.open(CACHE_APP);
    await app.addAll(ARQUIVOS_APP);
    // IA: se a versão é a mesma, os arquivos já estão no cache e nada é baixado
    const ia = await caches.open(CACHE_IA);
    const faltam = [];
    for (const a of ARQUIVOS_IA) if (!(await ia.match(a))) faltam.push(a);
    await ia.addAll(faltam);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes
        .filter((n) => n.startsWith(PREFIXO) && n !== CACHE_APP && n !== CACHE_IA)
        .map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith((async () => {
    // páginas: a raiz do app é o index.html
    const chave = req.mode === "navigate" ? new URL("./", self.registration.scope).href : req;
    // procura em todos os caches: durante uma troca de versão o arquivo ainda
    // pode estar só no cache antigo (evita baixar a IA duas vezes ao mesmo tempo).
    // ignoreVary: o servidor pode mandar "Vary: Origin" e scripts de módulo pedem com Origin
    const salvo = await caches.match(chave, { ignoreSearch: true, ignoreVary: true });
    if (salvo) return salvo;
    return fetch(req);
  })());
});
