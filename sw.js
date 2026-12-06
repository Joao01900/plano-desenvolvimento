// Service worker: guarda uma cópia dos arquivos para o app abrir sem internet.
// "Rede primeiro": se tiver internet pega a versão nova (é assim que o app se
// atualiza sozinho quando o código muda no GitHub); se não, usa a cópia.

const CACHE = 'plano-v30';
const ARQUIVOS = [
  './', './index.html', './style.css', './config.js', './treino-plano.js', './estudo-plano.js', './alimentacao-plano.js', './dados.js', './conta.js',
  './sincronizacao.js', './interface.js', './manifest.json', './icone-192.png', './icone-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' = baixa do GitHub de verdade (não a cópia que o navegador guarda por 10 min)
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return; // não mexe no servidor
  e.respondWith(
    // no-cache: sempre pergunta ao GitHub se mudou (se não mudou, a resposta é rápida e não baixa nada)
    fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }))
      .then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
