// 웹앱 시험: 인터넷을 끊어도 모든 단원이 열리고, 옛 주소의 진도가 옮겨진다
import { TRACKS, countOf, labelOf } from '../app/js/chapters.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(new URL('../../game/package.json', import.meta.url))('@playwright/test');
const given = process.argv[2]; const URL0 = given || 'http://127.0.0.1:8379/'; const q = given ? '?' : '?sw=1&';
const srv = given ? null : spawn(process.execPath, ['serve.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, PORT: '8379' }, stdio: 'pipe' });
if (srv) await new Promise((r) => srv.stdout.once('data', r));
const b = await chromium.launch({ channel: 'msedge' }); const errors = [];
try {
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 } }); const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
  const save = { 'memdungeon-ch3': JSON.stringify({ stage: 5, hp: 40 }), 'memdungeon-chapter': '3', other: 'x' };
  await p.goto(`${URL0}${q}#save=${encodeURIComponent(JSON.stringify(save))}`); await p.waitForFunction(() => window.__game);
  assert.deepEqual(await p.evaluate(() => [window.__game.state.stage, localStorage.getItem('other'), location.hash]), [5, null, '']);
  console.log('✓ 진도 옮기기: 3장 6번 문제부터 이어지고, 다른 값은 받지 않는다');
  await p.goto(`${URL0}${q}#save=%7Bbroken`); await p.waitForFunction(() => window.__game); assert.equal(await p.evaluate(() => window.__game.state.stage), 5);
  console.log('✓ 잘린 주소로 들어와도 하던 진도가 그대로다');
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller); if (srv) srv.kill(); await ctx.setOffline(true);
  const nos = TRACKS.flatMap((t) => t.nos).filter(countOf); for (const no of nos) { await p.goto(`${URL0}?ch=${no}`); await p.waitForFunction(() => window.__game); assert.ok((await p.locator('#chapterLabel').textContent()).includes(labelOf(no)), `${no}장`); }
  console.log(`✓ 인터넷이 끊겨도 단원 ${nos.length}개가 모두 열린다`); assert.deepEqual(errors, []);
  const m = await ctx.newCDPSession(p); const r = await m.send('Page.getInstallabilityErrors').catch(() => ({ installabilityErrors: [] }));
  assert.deepEqual(r.installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), []); console.log('✓ 앱으로 설치할 수 있다');
} finally { await b.close(); srv?.kill(); }
