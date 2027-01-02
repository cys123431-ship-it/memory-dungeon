// 웹앱이 인터넷 없이 열리도록 app/의 파일 목록과 판 번호를 app/sw.js에 적는다.
// node tools/pack.mjs          새로 쓴다
// node tools/pack.mjs --check  sw.js가 지금 파일과 맞는지만 본다
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const app = fileURLToPath(new URL('../app', import.meta.url));
const files = readdirSync(app, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).slice(app.length + 1).replaceAll('\\', '/')).filter((f) => f !== 'sw.js').sort();
const hash = createHash('sha256');
// 줄 끝(CRLF)이 PC와 저장소에서 달라도 판 번호가 같게 한다
for (const f of files) { const b = readFileSync(join(app, f)); hash.update(f).update(f.endsWith('.png') ? b : b.toString('utf8').replaceAll('\r\n', '\n')); }
const text = `// tools/pack.mjs가 만든 파일이다. 직접 고치지 않는다.
const CACHE = 'memory-dungeon-${hash.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(['./', ...files], null, 2)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('memory-dungeon-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// 제목 글꼴은 다른 곳에 있다. 처음 받은 것을 넣어 두고 인터넷이 없을 때 쓴다
const FONT = /^https:\\/\\/cdn\\.jsdelivr\\.net\\/npm\\/galmuri@/;
self.addEventListener('fetch', (e) => {
  if (FONT.test(e.request.url)) { e.respondWith(caches.open('memdungeon-font').then(async (c) => { const old = await c.match(e.request); if (old) return old; const got = await fetch(e.request); if (got.ok) await c.put(e.request, got.clone()); return got; })); return; }
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
`;
const out = join(app, 'sw.js');
if (process.argv.includes('--check')) {
  const same = existsSync(out) && readFileSync(out, 'utf8').replaceAll('\r\n', '\n') === text;
  console.log(same ? `통과: sw.js가 파일 ${files.length}개와 맞다` : '✗ sw.js가 옛것이다. node tools/pack.mjs를 실행한다'); process.exitCode = same ? 0 : 1;
} else { writeFileSync(out, text); console.log(`sw.js: 파일 ${files.length}개`); }
