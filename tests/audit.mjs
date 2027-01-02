// 모든 문제의 화면과 글을 빠짐없이 뽑아 잰다: node tests/audit.mjs 2 3 …  → tests/shots/audit/chN.json, chN/문제-상태.jpg
// 재는 것: 누를 것의 크기, 글자 대비와 크기, 잘린 글, 겹친 단추, 320·412·가로 화면·큰 글자에서 넘침, 문제를 풀 때까지 내리는 길이
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { labelOf, load } from '../app/js/chapters.js';

const list = process.argv.slice(2).map(Number); const root = fileURLToPath(new URL('..', import.meta.url));
const { chromium } = createRequire(new URL('../../game/package.json', import.meta.url))('@playwright/test');
const PORT = 8420 + list[0]; const dir = `${root}/tests/shots/audit`;
const srv = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe' });
await new Promise((ok, no) => { srv.stdout.once('data', ok); srv.once('exit', () => no(new Error('서버가 꺼졌다'))); });
const browser = await chromium.launch({ channel: 'msedge' });

const measure = () => {
  const box = document.querySelector('[data-screen]:not([hidden])'); const out = []; const seen = (e) => e.checkVisibility() && e.getBoundingClientRect().width > 0;
  const name = (e) => `${e.className || e.tagName}:${(e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 24)}`.replace(/\n/g, '/');
  const rgb = (s) => { const m = s.match(/[\d.]+/g).map(Number); return s.startsWith('color(') ? [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1] : [m[0], m[1], m[2], m[3] ?? 1]; };
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const back = (e) => { let n = e; while (n) { const c = rgb(getComputedStyle(n).backgroundColor); if (c[3] > 0.95) return c; n = n.parentElement; } return [15, 13, 31, 1]; };
  const buttons = [...box.querySelectorAll('button, textarea, a')].filter((e) => seen(e) && !e.disabled);
  for (const b of buttons) { const r = b.getBoundingClientRect(); if (r.width < 44 || r.height < 40) out.push(['작은 단추', `${name(b)} ${Math.round(r.width)}x${Math.round(r.height)}`]); if (!(b.innerText || b.getAttribute('aria-label') || '').trim() && b.tagName !== 'TEXTAREA') out.push(['이름 없는 단추', b.outerHTML.slice(0, 60)]); }
  for (let i = 0; i < buttons.length; i++) for (let j = i + 1; j < buttons.length; j++) { if (buttons[i].contains(buttons[j]) || buttons[j].contains(buttons[i])) continue; const a = buttons[i].getBoundingClientRect(); const b = buttons[j].getBoundingClientRect(); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) out.push(['겹친 단추', `${name(buttons[i])} / ${name(buttons[j])}`]); }
  const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const e = w.currentNode.parentElement; if (!w.currentNode.data.trim() || !seen(e)) continue; const s = getComputedStyle(e); const c = rgb(s.color); const f = parseFloat(s.fontSize);
    const k = back(e); const [x, y] = [lum(c.slice(0, 3)), lum(k.slice(0, 3))].sort((p, q) => q - p); const ratio = (x + 0.05) / (y + 0.05); const big = f >= 24 || (f >= 18.6 && s.fontWeight >= 700);
    let o = 1; for (let n = e; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); if (ratio * (o < 1 ? o : 1) < (big ? 3 : 4.5)) out.push(['낮은 대비', `${name(e)} ${ratio.toFixed(1)}${o < 1 ? ` 투명도 ${o.toFixed(2)}` : ''}`]);
    if (f < 12) out.push(['작은 글자', `${name(e)} ${f.toFixed(1)}px`]);
    const range = document.createRange(); range.selectNodeContents(w.currentNode); const r = range.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) out.push(['화면 밖 글', name(e)]);
    for (let n = e; n && n !== box; n = n.parentElement) { const q = getComputedStyle(n); if (/hidden|clip/.test(q.overflowX + q.overflowY) && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 2)) { out.push(['잘린 글', name(n)]); break; } }
  }
  // 한 줄이어야 할 코드가 꺾였는지: 글 조각들의 가운데 높이가 한 줄 넘게 벌어졌는지 본다
  for (const e of box.querySelectorAll('.code-line, .program-text')) { if (!seen(e)) continue; const r = document.createRange(); r.selectNodeContents(e); const y = [...r.getClientRects()].filter((q) => q.width > 0).map((q) => (q.top + q.bottom) / 2); if (Math.max(...y) - Math.min(...y) > 14) out.push(['꺾인 코드', e.textContent]); }
  if (document.documentElement.scrollWidth > innerWidth || box.scrollWidth > box.clientWidth) out.push(['가로 넘침', `${Math.max(document.documentElement.scrollWidth, box.scrollWidth)}/${innerWidth}`]);
  return [...new Set(out.map((x) => x.join(' | ')))];
};
const play = async (p, good) => {
  const d = await p.evaluate(() => { const x = window.__game.data(); return { ...JSON.parse(JSON.stringify({ kind: x.kind, answer: x.answer, solution: x.solution, blocks: x.blocks, tokens: x.tokens, also: x.also })), opts: x.options?.map((o, i) => ({ i: o.at ?? i, ok: !!o.ok })) }; });
  const click = (s) => p.locator(`${s}:visible`).first().click();
  if (d.kind === 'choice' || d.kind === 'fix') return click(`[data-opt="${d.opts.find((o) => o.ok === good).i}"]`);
  if (d.kind === 'tap') return click(good ? `.options [data-cell="${d.answer}"]` : '#memory [data-cell="my_hp"]');
  if (d.kind === 'arrange' || d.kind === 'fill') {
    const s = d.kind === 'arrange' ? '[data-remove]' : '.slot.full'; while (await p.locator(`${s}:visible`).count()) await click(s);
    const sol = d.solution; const wrong = d.kind === 'arrange' ? (d.also ? [...sol.slice(1), sol[0]] : [d.blocks.length - 1]) : sol.length > 1 ? [...sol.slice(1), sol[0]] : [sol[0] ? 0 : 1];
    for (const id of good ? sol : wrong) await click(`[data-block="${id}"]`);
  } else if (d.kind === 'switch') {
    const now = await p.locator('[data-bit]').evaluateAll((e) => e.map((x) => (x.getAttribute('aria-pressed') === 'true' ? '1' : '0'))); for (let i = 0; i < now.length; i++) if (good && now[i] !== d.solution[i]) await click(`[data-bit="${i}"]`);
  } else await p.locator('textarea:visible').fill(good ? d.solution : 'x = 1;');
  await click('[data-act="run"]');
};
for (const ch of list) {
  const { STAGES } = await load(ch); mkdirSync(`${dir}/ch${ch}`, { recursive: true }); const rows = []; const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }); const p = await ctx.newPage(); p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => errors.push(String(e))); await p.goto(`http://127.0.0.1:${PORT}/?ch=${ch}&fast=1`); await p.waitForFunction(() => window.__game);
  for (let i = 0; i < STAGES.length; i++) {
    await p.evaluate((k) => window.__game.goto(k), i); const row = { no: i + 1, id: STAGES[i].id, issues: {} };
    const look = async (state) => {
      await p.waitForTimeout(60); const m = await p.evaluate(measure); row.issues[state] = m;
      const h = await p.evaluate(() => document.querySelector('#battle').scrollHeight); row[`h_${state}`] = h; await p.setViewportSize({ width: 360, height: Math.max(740, h) }); await p.waitForTimeout(40);
      await p.screenshot({ path: `${dir}/ch${ch}/${String(i + 1).padStart(2, '0')}-${state}.jpg`, quality: 80, type: 'jpeg' }); await p.setViewportSize({ width: 360, height: 740 });
    };
    row.q = await p.evaluate(() => document.querySelector('#battle').innerText); row.hints = await p.evaluate(() => window.__game.data().hints || []); row.kind = await p.evaluate(() => window.__game.data().kind);
    row.firstTap = await p.evaluate(() => { const e = document.querySelector('#controls button, #controls textarea'); return e ? Math.round(e.getBoundingClientRect().top) : 0; }); await look('q');
    for (const [k, w, h] of [['320', 320, 568], ['412', 412, 915], ['가로', 740, 360]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(120); const m = (await p.evaluate(measure)).filter((x) => /넘침|밖|잘린|겹친/.test(x)); if (m.length) row.issues[k] = m; }
    await p.setViewportSize({ width: 360, height: 740 });
    try { await play(p, false); await p.locator('[data-result="no"]:visible').waitFor(); row.no_text = await p.locator('[data-result]:visible').innerText(); await look('no'); await p.locator('[data-act="retry"]:visible').click(); } catch (e) { row.issues.no = ['오답 길 실패 | ' + e.message.split('\n')[0]]; await p.evaluate((k) => window.__game.goto(k), i); }
    try { await play(p, true); await p.locator('[data-result="ok"]:visible').waitFor(); row.ok_text = await p.locator('[data-result]:visible').innerText(); await look('ok'); } catch (e) { row.issues.ok = ['정답 길 실패 | ' + e.message.split('\n')[0]]; }
    rows.push(row);
  }
  writeFileSync(`${dir}/ch${ch}.json`, JSON.stringify({ rows, errors }, null, 1)); console.log(`${labelOf(ch)} ${rows.length}문제, 걸린 것 ${rows.reduce((n, r) => n + Object.values(r.issues).flat().length, 0)}, 브라우저 오류 ${errors.length}`); await ctx.close();
}
await browser.close(); srv.kill();
