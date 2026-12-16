/* Service worker do BRad: entrega as fotos e vídeos dos pedidos ("_blob/<id>") buscando no Supabase
   com o login de quem está usando, e guarda uma cópia no aparelho (as mídias nunca mudam). */
const CACHE = 'brad-midias-v1';
let cfg = { token: '', url: '', key: '' };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (e.data?.tipo === 'assumir') e.waitUntil(self.clients.claim()); if (e.data?.tipo === 'token') cfg = { token: e.data.token, url: e.data.url, key: e.data.key }; });
async function pedirToken() {
  if (cfg.token) return;
  for (const c of await self.clients.matchAll()) c.postMessage({ tipo: 'pede-token' });
  for (let i = 0; i < 30 && !cfg.token; i++) await new Promise(r => setTimeout(r, 100));
}
// páginas e scripts do app: busca na internet e guarda uma cópia; sem internet, abre a cópia guardada
const APP = 'brad-app-v1';
const LIBS = /^https:\/\/cdn\.jsdelivr\.net\/npm\//;
async function redePrimeiro(req) {
  const cache = await caches.open(APP);
  try {
    const r = await fetch(req);
    if (r.ok && (r.type === 'basic' || r.type === 'cors')) cache.put(req, r.clone()).catch(() => {});
    return r;
  } catch (err) {
    const c = await cache.match(req) || await cache.match(req, { ignoreSearch: true })
      || (req.mode === 'navigate' ? await cache.match(new URL('./', self.registration.scope).href, { ignoreSearch: true }) || await cache.match(new URL('index.html', self.registration.scope).href, { ignoreSearch: true }) : null);
    if (c) return c;
    throw err;
  }
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const i = u.pathname.indexOf('/_blob/');
  if (e.request.method === 'GET' && i < 0) {
    const meu = u.origin === self.location.origin && !/\/mapa\/|versao\.txt$/.test(u.pathname) && !e.request.headers.has('range');
    if (meu || LIBS.test(e.request.url)) e.respondWith(redePrimeiro(e.request));
    return;
  }
  if (u.origin !== self.location.origin || i < 0) return;
  const id = decodeURIComponent(u.pathname.slice(i + 7));
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const chave = new Request(self.location.origin + '/_midia/' + encodeURIComponent(id));
    const guardado = await cache.match(chave);
    if (guardado) return guardado.type === 'basic' || guardado.type === 'default' ? guardado : new Response(await guardado.blob(), { headers: { 'content-type': guardado.headers.get('content-type') || 'image/jpeg' } });
    await pedirToken();
    if (!cfg.token) return new Response('sem login', { status: 401 });
    const buscar = () => fetch(`${cfg.url}/storage/v1/object/authenticated/midias/${encodeURIComponent(id)}`,
      { headers: { Authorization: 'Bearer ' + cfg.token, apikey: cfg.key } });
    let r = await buscar();
    if (!r.ok && r.status < 500) { cfg.token = ''; await pedirToken(); if (cfg.token) r = await buscar(); }
    if (!r.ok) return r;
    // resposta "da própria página" (não de outro site): assim a foto pode ser desenhada com a marca d'água
    const tipo = r.headers.get('content-type') || 'application/octet-stream';
    const local = new Response(await r.blob(), { status: 200, headers: { 'content-type': tipo } });
    try { await cache.put(chave, local.clone()); } catch (_) {}
    return local;
  })());
});
