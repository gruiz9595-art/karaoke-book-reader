// Offline cache: the app shell and pdf.js, so the reader opens without a connection after the first visit.
// The Female / Male voice files (tts/) are kept in their own cache the first time they load; the big
// voice model is saved by the voice worker itself, so it is never stored twice.
const CACHE = 'karaoke-book-v10';
const TTS = 'karaoke-tts-v10'; // bump together with CACHE whenever a tts/ file changes
const KEEP = [CACHE, TTS, 'kokoro-model-v1'];
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './silence.mp3',
  './lib/pdf.min.js', './lib/pdf.worker.min.js'];
// Cross-origin isolation (needed for the voice to use more than one processor core): add the two headers
// GitHub Pages can't send, to every same-origin response that goes through here.
function iso(r) {
  if (!r || r.status === 0 || r.type === 'opaque') return r;
  const h = new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Embedder-Policy', 'require-corp');
  h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !KEEP.includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Network first for the page itself so updates show up; cache first for everything else.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => { if (r.ok && (!url.pathname.endsWith('.html') || url.pathname.endsWith('/index.html'))) { const c = r.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); } return iso(r); })
      .catch(() => caches.match('./index.html').then(iso)));
    return;
  }
  if (url.origin === location.origin && url.pathname.includes('/tts/')) {
    if (/\.onnx$|\.part\d$/.test(url.pathname)) return; // the worker caches the model itself
    e.respondWith(caches.open(TTS).then(c => c.match(e.request).then(hit => hit || fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok) c.put(e.request, r.clone()); return r; }))).then(iso));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)).then(r => url.origin === location.origin ? iso(r) : r));
});
