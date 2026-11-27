// Service worker — A Dois
// Cache do app (funciona offline) + notificações push.
// Ao publicar uma nova versão, altere CACHE para forçar a atualização.
const CACHE = 'adois-v1.1.0';
const SHELL = ['./', './index.html', './styles.css', './app.js', './config.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    // rede primeiro (sempre a versão mais nova), cache se estiver offline
    e.respondWith(
      fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
  } else if (url.hostname === 'www.gstatic.com') {
    // SDK do Firebase: cache primeiro (arquivos versionados)
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));
  }
});

// Push vindo do Firebase Cloud Messaging (mensagens "data")
self.addEventListener('push', (e) => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch { p = { data: { body: e.data && e.data.text() } }; }
  const d = p.data || {};
  const n = p.notification || {};
  const title = d.title || n.title || 'A Dois';
  const body = d.body || n.body || 'Novo lançamento';
  const isIOS = /iphone|ipad|ipod/i.test(self.navigator.userAgent);
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      // Com o app aberto na tela, o próprio app mostra o aviso (evita duplicar).
      if (!isIOS && cs.some((c) => c.visibilityState === 'visible')) return;
      return self.registration.showNotification(title, {
        body, icon: 'icons/icon-192.png', badge: 'icons/badge-72.png', tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || './' },
      });
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      for (const c of cs) if ('focus' in c) return c.focus();
      return self.clients.openWindow((e.notification.data && e.notification.data.url) || './');
    })
  );
});
