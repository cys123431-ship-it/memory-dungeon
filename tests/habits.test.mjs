// 게임 점검표 시험: 뒤로 단추, 이어하기, 소리 설정, 시간 멈춤, 처음부터 확인, 체력, 움직임 줄이기, 키보드, 저장 불가
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(new URL('../../game/package.json', import.meta.url))('@playwright/test');
const U = 'http://127.0.0.1:8377/';
const srv = spawn(process.execPath, ['serve.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, PORT: '8377' }, stdio: 'pipe' }); await new Promise((r) => srv.stdout.once('data', r));
const b = await chromium.launch({ channel: 'msedge' }); const errors = [];
const open = async (path = '?ch=2', opt = {}, init) => { const c = await b.newContext({ viewport: { width: 375, height: 740 }, ...opt }); if (init) await c.addInitScript(init); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(U + path); await p.waitForFunction(() => window.__game); return p; };
const screen = (p) => p.evaluate(() => document.querySelector('[data-screen]:not([hidden])').dataset.screen);
const wrong = async (p) => { const i = await p.evaluate(() => window.__game.data().options.findIndex((o) => !o.ok)); await p.locator(`[data-opt="${i}"]`).click(); await p.locator('[data-result="no"]').waitFor(); };
const right = async (p) => { const i = await p.evaluate(() => window.__game.data().options.findIndex((o) => o.ok)); await p.locator(`[data-opt="${i}"]`).click(); await p.locator('[data-result="ok"]').waitFor({ timeout: 20000 }); };
try {
  const p = await open();
  const first = p.locator('#titleStart [data-act]').first(); await first.click(); assert.equal(await screen(p), 'battle'); console.log('✓ 첫 화면에서 한 번 누르면 바로 문제가 시작된다');
  await p.goBack(); await p.waitForTimeout(150); assert.equal(await screen(p), 'title'); await p.locator('#titleStart [data-act]').first().click(); await p.locator('#quitButton').click(); await p.waitForTimeout(200); assert.equal(await screen(p), 'title');
  await p.locator('#titleCards').click(); await p.goBack(); await p.waitForTimeout(150); assert.equal(await screen(p), 'title'); console.log('✓ 폰의 뒤로 단추는 제목으로 돌아간다(앱이 꺼지지 않는다)');

  await p.evaluate(() => window.__game.goto(0)); await right(p); await p.locator('[data-act="next"]').click(); const hp = await p.evaluate(() => window.__game.state.hp);
  await wrong(p); assert.equal(await p.evaluate(() => window.__game.state.hp), hp - 5); await p.reload(); await p.waitForFunction(() => window.__game);
  await p.locator('[data-act="continue"]').click(); assert.deepEqual(await p.evaluate(() => [window.__game.state.stage, window.__game.state.hp]), [1, hp - 5]); console.log('✓ 푸는 도중에 꺼져도 같은 문제, 같은 체력에서 이어진다');
  await p.evaluate(() => { window.__game.state.hp = 1; }); await wrong(p); assert.equal(await p.evaluate(() => window.__game.state.hp), 1); await p.locator('[data-act="retry"]').click(); await right(p); assert.ok(await p.evaluate(() => window.__game.state.hp) >= 1); console.log('✓ 많이 틀려도 쫓겨나지 않고 계속 풀 수 있다');

  await p.locator('#quitButton').click(); await p.waitForTimeout(200); let asked = ''; p.once('dialog', (d) => { asked = d.message(); return d.dismiss(); }); await p.locator('[data-act="restart"]').click(); assert.ok(asked.includes('진도')); assert.equal(await screen(p), 'title'); assert.ok(await p.evaluate(() => window.__game.state.stage) >= 1); console.log('✓ 처음부터는 먼저 묻고, 아니라고 하면 진도가 남는다');
  await p.locator('#soundButton').click(); await p.goto(`${U}?ch=5`); await p.waitForFunction(() => window.__game); assert.ok((await p.locator('#soundButton').innerText()).includes('끔')); console.log('✓ 소리 끔이 다른 단원에서도 유지된다');

  const q = await open('?ch=2', { reducedMotion: 'reduce' }); await q.evaluate(() => window.__game.goto(0)); await q.waitForTimeout(300);
  const moving = await q.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 50).length); assert.equal(moving, 0); console.log('✓ 움직임 줄이기를 켜면 움직이는 그림이 없다');
  await q.keyboard.press('Tab'); assert.ok(await q.evaluate(() => { const s = getComputedStyle(document.activeElement); return document.activeElement.tagName === 'BUTTON' && s.outlineStyle !== 'none'; })); console.log('✓ 키보드로 고른 단추가 보인다');

  // 화면이 꺼져 있던 시간은 걸린 시간에 들어가지 않는다
  const t = await open('?ch=2'); await t.evaluate(() => { let d = 0; const now = Date.now.bind(Date); Date.now = () => now() + d; window.skip = (ms) => { d += ms; }; window.hide = (v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }; window.__game.goto(0); });
  const total = () => t.evaluate(() => { window.hide(true); const s = JSON.stringify(window.__game.state); window.hide(false); return s; }); const before = JSON.parse(await total());
  await t.evaluate(() => { window.hide(true); window.skip(3600000); window.hide(false); }); const after = JSON.parse(await total());
  const sum = (o) => Object.entries(o).filter(([k, v]) => typeof v === 'number' && /time|elapsed|ms|sec/i.test(k)).map(([, v]) => v); assert.ok(sum(before).length, `시간 칸을 못 찾음 ${Object.keys(before)}`); sum(after).forEach((v, i) => assert.ok(v - sum(before)[i] < 60000)); console.log('✓ 화면을 꺼 둔 한 시간은 걸린 시간에 들어가지 않는다');

  const s = await open('?ch=2', {}, () => { Storage.prototype.setItem = () => { throw new Error('막힘'); }; Storage.prototype.getItem = () => { throw new Error('막힘'); }; }); await s.locator('#titleStart [data-act]').first().click(); assert.equal(await screen(s), 'battle'); console.log('✓ 저장이 막힌 브라우저에서도 시작된다');
  assert.deepEqual(errors, []);
} finally { await b.close(); srv.kill(); }
