// 게임을 폰에서 여는 작은 서버. 이 PC와 PC 핫스팟(192.168.137.x)에만 연다.
// 공인 IP에는 열지 않는다. 그래서 0.0.0.0을 쓰지 않는다.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('./app', import.meta.url));
const PORT = Number(process.env.PORT || 8311);
const TYPE = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
};

async function handle(req, res) {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(ROOT, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPE[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('없는 파일');
  }
}

const hosts = ['127.0.0.1'];
for (const list of Object.values(networkInterfaces())) {
  for (const a of list) if (a.family === 'IPv4' && a.address.startsWith('192.168.137.')) hosts.push(a.address);
}
for (const host of hosts) {
  http.createServer(handle).on('error', (e) => console.error(`${host}:${PORT} 열기 실패: ${e.code}`))
    .listen(PORT, host, () => console.log(`http://${host}:${PORT}/`));
}
if (hosts.length === 1) console.log('PC 핫스팟이 꺼져 있어 폰에서는 열 수 없다. 핫스팟을 켜고 다시 실행한다.');
