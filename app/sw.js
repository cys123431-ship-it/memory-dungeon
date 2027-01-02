// tools/pack.mjs가 만든 파일이다. 직접 고치지 않는다.
const CACHE = 'memory-dungeon-fc9596ab20af';
const FILES = [
  "./",
  "icon-512.png",
  "icon-mask.png",
  "icon.png",
  "index.html",
  "js/ch01.js",
  "js/ch11.js",
  "js/chapters.js",
  "js/cvm.js",
  "js/data/ch02.js",
  "js/data/ch03.js",
  "js/data/ch04.js",
  "js/data/ch05.js",
  "js/data/ch06.js",
  "js/data/ch07.js",
  "js/data/ch08.js",
  "js/data/ch09.js",
  "js/data/ch10.js",
  "js/data/ch12.js",
  "js/data/ch13.js",
  "js/data/ch14.js",
  "js/data/ch15.js",
  "js/data/ch16.js",
  "js/data/ch17.js",
  "js/data/r00.js",
  "js/data/r01.js",
  "js/data/r02.js",
  "js/data/r03.js",
  "js/data/r04.js",
  "js/data/r05.js",
  "js/data/r06.js",
  "js/data/r07.js",
  "js/data/r08.js",
  "js/data/r09.js",
  "js/data/r10.js",
  "js/data/r11.js",
  "js/data/r12.js",
  "js/data/r13.js",
  "js/data/r14.js",
  "js/data/r15.js",
  "js/data/r16.js",
  "js/data/r17.js",
  "js/data/r18.js",
  "js/data/r19.js",
  "js/data/r20.js",
  "js/data/r21.js",
  "js/data/r22.js",
  "js/game.js",
  "js/josa.js",
  "js/run.js",
  "js/scenes.js",
  "js/sims.js",
  "js/sprites.js",
  "js/webapp.js",
  "manifest.webmanifest",
  "style.css",
  "tokens.css"
];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('memory-dungeon-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// 제목 글꼴은 다른 곳에 있다. 처음 받은 것을 넣어 두고 인터넷이 없을 때 쓴다
const FONT = /^https:\/\/cdn\.jsdelivr\.net\/npm\/galmuri@/;
self.addEventListener('fetch', (e) => {
  if (FONT.test(e.request.url)) { e.respondWith(caches.open('memdungeon-font').then(async (c) => { const old = await c.match(e.request); if (old) return old; const got = await fetch(e.request); if (got.ok) await c.put(e.request, got.clone()); return got; })); return; }
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
