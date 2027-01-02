// 폰 크기 화면에서 처음부터 끝까지 눌러 본다. 정답 길, 오답 길, 저장, 복습, 화면 넘침을 확인한다.
// Playwright는 옆 프로젝트(makebuild/game)에 설치된 것을 빌려 쓴다. 브라우저는 PC의 Edge.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { load, saveKey, trackOf } from '../app/js/chapters.js';

// 단원 번호를 주면 그 단원을 시험한다: node tests/play.test.mjs 1
const CH = Number(process.argv[2] || 11); const { STAGES, CONCEPTS, CHAPTER } = await load(CH); const KEY = saveKey(CH);

const root = fileURLToPath(new URL('..', import.meta.url));
const { chromium } = createRequire(new URL('../../game/package.json', import.meta.url))('@playwright/test');
const PORT = 8380 + CH; const URL0 = `http://127.0.0.1:${PORT}/`;
const shots = `${root}/tests/shots/ch${CH}`; mkdirSync(shots, { recursive: true });
const srv = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe' });
await new Promise((ok, no) => { srv.stdout.once('data', ok); srv.once('exit', () => no(new Error('서버가 꺼졌다'))); });

const browser = await chromium.launch({ channel: 'msedge' });
const errors = [];
async function open(viewport = { width: 360, height: 740 }, fast = true) {
  const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await ctx.addInitScript((k) => { window.KEY = k; }, KEY); const p = await ctx.newPage(); p.setDefaultTimeout(6000);
  p.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`)); p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(`${URL0}?ch=${CH}${fast ? '&fast=1' : ''}`); return p;
}
const act = (p, a) => p.locator(`[data-act="${a}"]:visible`).first();
const screen = (p) => p.evaluate(() => [...document.querySelectorAll('[data-screen]')].filter((e) => !e.hidden).map((e) => e.dataset.screen).join());
const data = (p) => p.evaluate(() => { const d = window.__game.data(); return { kind: d.kind, ok: d.options?.findIndex((o) => o.ok), bad: d.options?.findIndex((o) => !o.ok), okAt: d.options?.find((o) => o.ok)?.at, badAt: d.options?.find((o) => !o.ok)?.at, also: d.also, pool: d.tokens, answer: d.answer, solution: d.solution, sealed: d.sealed, blocks: d.blocks }; });
const result = async (p, want) => { const r = p.locator('[data-result]:visible'); await r.waitFor(); assert.equal(await r.getAttribute('data-result'), want); return r.innerText(); };
async function fits(p, where) {
  const o = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, v: document.documentElement.clientWidth, t: document.body.innerText }));
  assert.ok(o.w <= o.v, `${where}: 가로로 넘침 ${o.w} > ${o.v}`);
  const cut = await p.evaluate(() => [...document.querySelectorAll('.code-line')].filter((e) => e.offsetParent && !e.querySelector('.slot') && e.getBoundingClientRect().height > (e.matches('.fix-line') ? 48 : 32)).map((e) => e.textContent)); assert.deepEqual(cut, [], `${where}: 코드 줄이 꺾임`);
  assert.ok(!/\d*[2459](은|을)(?![가-힣])|\d*[013678](는|를)(?![가-힣])/.test(o.t), `${where}: 숫자 뒤 조사가 틀림`);
  assert.ok(!/undefined|NaN|\[object|null/.test(o.t), `${where}: 새어 나온 값\n${o.t.match(/.*(undefined|NaN|\[object|null).*/)?.[0]}`);
}
async function solve(p, good = true) {
  const d = await data(p);
  if (d.kind === 'choice') await p.locator(`[data-opt="${good ? d.ok : d.bad}"]:visible`).click();
  else if (d.kind === 'fix') await p.locator(`[data-opt="${good ? d.okAt : d.badAt}"]:visible`).click();
  else if (d.kind === 'tap') { // 정답은 아래 선지로, 오답은 위의 메모리 칸으로 눌러 두 길을 모두 본다
    assert.equal(await p.locator('.options [data-cell]:visible').count(), 3, '칸 고르기 선지가 3개가 아니다');
    await p.locator(good ? `.options [data-cell="${d.answer}"]` : '#memory [data-cell="my_hp"]').click();
  }
  else if (d.kind === 'arrange') {
    while (await p.locator('[data-remove]:visible').count()) await p.locator('[data-remove]:visible').first().click();
    const wrong = d.also ? [...d.solution.slice(1), d.solution[0]] : [d.blocks.length - 1];
    for (const id of good ? d.solution : wrong) await p.locator(`[data-block="${id}"]`).click();
    await act(p, 'run').click();
  } else if (d.kind === 'fill') {
    while (await p.locator('.slot.full:visible').count()) await p.locator('.slot.full:visible').first().click();
    for (const id of good ? d.solution : d.solution.length > 1 ? [...d.solution.slice(1), d.solution[0]] : [d.solution[0] ? 0 : 1]) await p.locator(`[data-block="${id}"]`).click();
    await act(p, 'run').click();
  } else if (d.kind === 'switch') {
    const now = await p.locator('[data-bit]').evaluateAll((e) => e.map((x) => (x.getAttribute('aria-pressed') === 'true' ? '1' : '0')));
    for (let i = 0; i < now.length; i++) if (good && now[i] !== d.solution[i]) await p.locator(`[data-bit="${i}"]`).click();
    await act(p, 'run').click();
  } else { await p.locator('textarea:visible').fill(good ? d.solution : '// 모르겠다\n;'); await act(p, 'run').click(); }
}
const shown = (p) => p.evaluate(() => document.querySelector('[data-screen="battle"]').innerText.replace(document.querySelector('#sayText').innerText, ''));
const ok = (m) => console.log(`✓ ${m}`);
// 서로 무관한 네 갈래를 따로 연 창에서 동시에 돌린다
const total = STAGES.length; const at = (id) => STAGES.findIndex((x) => x.id === id);
async function straight() {
  // 1. 모두 맞히며 끝까지
  let p = await open(); assert.equal(await screen(p), 'title'); await fits(p, '제목'); await p.screenshot({ path: `${shots}/title.png` });
  await act(p, 'start').click(); assert.equal(await screen(p), 'battle');
  for (let i = 0; i < total; i++) {
    assert.equal(await p.evaluate(() => document.querySelector('#battle').scrollTop), 0, `문제 ${i + 1}: 스크롤된 채 시작`);
    await fits(p, `문제 ${i + 1}`); assert.ok(await p.locator('#controls button:visible, #scene button:visible').count() >= 2, `문제 ${i + 1}: 누를 것이 두 개가 안 된다`); assert.ok(!(await p.locator('.code:visible').count()) || await p.locator('.code-label:visible').count(), `문제 ${i + 1}: 코드 상자에 이름표가 없다`); await p.screenshot({ path: `${shots}/s${String(i + 1).padStart(2, '0')}.png` });
    await solve(p); await result(p, 'ok'); await fits(p, `결과 ${i + 1}`); await p.waitForTimeout(450); {
      const v = await act(p, 'next').evaluate((b) => { const s = document.querySelector('#battle'); const top = b.closest('[data-result]').getBoundingClientRect(); return { bottom: b.getBoundingClientRect().bottom, screen: innerHeight, scroll: s.scrollTop, most: s.scrollHeight - s.clientHeight, panel: [top.top, top.bottom] }; });
      assert.ok(v.bottom <= v.screen, `문제 ${i + 1} 결과에서 다음 단추가 화면 밖 ${JSON.stringify(v)}`);
    }
    if ([0, 5, total - 1].includes(i)) await p.screenshot({ path: `${shots}/r${i + 1}.png` });
    await act(p, 'next').click();
  }
  await p.waitForFunction(() => !document.querySelector('[data-screen="clear"]').hidden); await fits(p, '완료');
  await p.locator('[data-act="chest"]').first().click(); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/clear.png` });
  await act(p, 'home').click(); await act(p, 'cards').click(); await fits(p, '도감'); await p.screenshot({ path: `${shots}/cards.png` });
  assert.ok(!(await p.locator('[data-screen="cards"]').innerText()).includes('???'), '얻지 못한 카드가 남음');
  let s = await p.evaluate(() => JSON.parse(localStorage.getItem(KEY)));
  assert.equal(s.cards.length, Object.keys(CONCEPTS).length); assert.equal(Object.keys(s.review).length, 0, '다 맞혔는데 복습이 생김'); assert.equal(s.titles.length, 1);
  ok(`${total}문제 모두 맞혀 완료, 카드 ${s.cards.length}장, 칭호 1개, 화면 넘침 없음`);

}
async function mistakes() {
  let s; let p;
  // 2. 문제마다 먼저 틀려 보고, 새로 고침해도 이어진다
  p = await open({ width: 412, height: 860 }); await act(p, 'start').click();
  for (let i = 0; i < total; i++) {
    await solve(p, false); await result(p, 'no'); await fits(p, `오답 ${i + 1}`); if (CH === 1 || [1, 3].includes(i)) await p.screenshot({ path: `${shots}/no${i + 1}.png` });
    await act(p, 'retry').click(); assert.ok(await p.locator('#sayText').isVisible(), '다시 풀 때 설명이 없다'); await solve(p); await result(p, 'ok'); await act(p, 'next').click();
    if (i === 4) { await p.reload(); await act(p, 'continue').click(); assert.equal(await p.evaluate(() => window.__game.state.stage), 5); }
  }
  await p.waitForFunction(() => !document.querySelector('[data-screen="clear"]').hidden);
  s = await p.evaluate(() => JSON.parse(localStorage.getItem(KEY)));
  assert.equal(Object.keys(s.review).length, total); assert.ok(s.hp >= 1);
  ok('문제마다 한 번씩 틀려도 끝까지 가고, 새로 고침 뒤 이어지고, 틀린 문제가 복습에 들어감');

  // 3. 오늘은 복습이 없고 내일은 있다. 맞히면 3일 뒤로 밀린다
  await act(p, 'home').click(); assert.equal(await p.locator('[data-act="review"]:visible').count(), 0, '오늘 바로 복습이 뜸');
  await p.evaluate(() => { const k = KEY; const v = JSON.parse(localStorage.getItem(k)); const ids = Object.keys(v.review); v.review = { [ids[0]]: { ...v.review[ids[0]], due: v.review[ids[0]].due - 1 }, [ids[3]]: { ...v.review[ids[3]], due: v.review[ids[3]].due - 1 } }; localStorage.setItem(k, JSON.stringify(v)); });
  const before = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem(KEY)).review)[0].due);
  await p.reload(); await act(p, 'review').click(); await p.screenshot({ path: `${shots}/review.png` });
  for (let i = 0; i < 2; i++) { await solve(p); await result(p, 'ok'); await act(p, 'next').click(); }
  s = await p.evaluate(() => JSON.parse(localStorage.getItem(KEY)));
  for (const v of Object.values(s.review)) { assert.equal(v.step, 1); assert.equal(v.due, before + 3); }
  ok('복습: 다음 날 다시 나타나고, 맞히면 3일 뒤로 간다');

}
async function writing() {
  let p;
  // 4. 코드 쓰기에서 일어날 수 있는 일들
  p = await open(); await act(p, 'start').click(); const W = async (i, code) => { await p.evaluate((k) => window.__game.goto(k), i); await p.locator('textarea:visible').fill(code); await act(p, 'run').click(); };
  for (const [id, code, word] of [['hit', 'slime_hp = 0;', '봉인'], ['hit', '*p = *p - 10', ';'], ['hit', 'p = 20;', '주소'], ['hit', '<img src=x onerror=alert(1)>', '문법'], ['boss2', 'int *p = &shield;\nint *q = &boss_hp;', '1개']]) {
    await W(at(id), code); await p.waitForTimeout(80); assert.equal(await p.locator('[data-result]:visible').count(), 0, `${code}: 벌이 없어야 한다`);
    assert.ok((await shown(p)).includes(word), `${code}: "${word}" 안내가 없다`);
    assert.equal(await p.locator('textarea:visible').inputValue(), code);
  }
  for (const [id, code, word] of [['hit', 'p = p - 10;', '964'], ['uninit', '*r = 0;', '주소'], ['fix', 'p = 0;\n', 'NULL'], ['hit', 'p = p - 10;\n*p = 3;', '964번지'], ['boss2', 'int *p = &boss_hp;\n*p = 1;\np = &shield;\n*p = 0;', '방패'], ['boss3', '*a = *b;\n*b = *a;', 'my_hp'], ['turn', '*p = 0;\np = &goblin_hp;\n*p = 0;', 'bat_hp']]) {
    await W(at(id), code); const t = await result(p, 'no'); assert.ok((t + await shown(p)).includes(word), `${code}: "${word}"가 없다\n${t}`); await fits(p, code);
  }
  for (const [id, code] of [['hit', '*p -= 10;'], ['kill', '*p = *p - *p;'], ['boss1', 'int *q;\nq = &boss_hp; *q /= 2;'], ['boss3', 'tmp = *b; *b = *a; *a = tmp;'], ['hit', 'int *z = p;\n*z = *z - 10; // 다른 이름']]) { await W(at(id), code); await result(p, 'ok'); }
  ok('문법 오류는 벌 없이 안내, 위험한 코드는 멈춤, 다른 풀이도 정답');

  // 쓰기 문제는 모두 화면의 입력 단추만으로 모범 코드를 칠 수 있어야 한다
  for (const s of STAGES) {
    await p.evaluate((k) => window.__game.goto(k), at(s.id)); const d = await data(p); if (d.kind !== 'write') continue;
    const keyNames = await p.locator('[data-key]:visible').evaluateAll((e) => e.map((x) => x.dataset.key)); const long = keyNames.filter((k) => !['enter', 'space', 'back'].includes(k)).sort((a, b) => b.length - a.length);
    while (await p.locator('textarea:visible').inputValue()) await p.locator('[data-key="back"]').click();
    for (let rest = d.solution; rest;) {
      const k = rest[0] === '\n' ? 'enter' : rest[0] === ' ' ? 'space' : long.find((x) => rest.startsWith(x)); assert.ok(k, `${s.id}: "${rest}"를 칠 단추가 없다`);
      await p.locator(`[data-key="${k}"]`).click(); rest = rest.slice(['enter', 'space'].includes(k) ? 1 : k.length);
    }
    await act(p, 'run').click(); await result(p, 'ok');
  }
  await W(at('boss1'), 'int *boss_hp = &boss_hp;'); assert.ok((await shown(p)).includes('새 이름'), '이름이 겹칠 때 어떻게 고칠지 안내가 없다');
  await p.locator('[data-key="back"]').click(); assert.ok(!(await shown(p)).includes('새 이름'), '고치기 시작했는데 지난 오류가 남음');
  ok('쓰기 문제를 모두 입력 단추만으로 풀 수 있음');

  // 5. 화면 단추만으로 정답 쓰기, 세 번 실패하면 정답 보기, 힌트
  await p.evaluate((k) => window.__game.goto(k), at('kill')); const keys = p.locator('[data-screen="battle"] button:visible');
  for (const k of ['*', 'p', '=', '0', ';']) await keys.filter({ hasText: new RegExp(`^\\s*${k.replace('*', '\\*')}\\s*$`) }).first().click();
  assert.equal((await p.locator('textarea:visible').inputValue()).replace(/\s/g, ''), '*p=0;'); await act(p, 'run').click(); await result(p, 'ok');
  // 폰 키보드: 입력 단추나 입력창을 눌러서는 안 열리고, '키보드' 단추로만 열고 닫는다
  const mode = () => p.evaluate(() => { const t = document.querySelector('textarea'); return `${t.inputMode} ${document.activeElement === t}`; }); const box = p.locator('textarea:visible');
  await p.evaluate((k) => window.__game.goto(k), at('hit')); await box.click(); assert.equal(await mode(), 'none true');
  await p.locator('[data-key="*"]').click(); assert.equal(await mode(), 'none true');
  await act(p, 'keyboard').click(); assert.equal(await mode(), 'text true'); await p.keyboard.type('p'); assert.equal(await box.inputValue(), '*p');
  await act(p, 'keyboard').click(); assert.equal(await mode(), 'none true'); await act(p, 'keyboard').click();
  await p.locator('[data-key=";"]').click(); assert.equal(await mode(), 'none true'); assert.equal(await box.inputValue(), '*p;');
  await p.evaluate((k) => window.__game.goto(k), at('hit')); await act(p, 'hint').click(); assert.ok((await p.locator('[data-screen="battle"]').innerText()).includes('*p에 대입'));
  for (let i = 0; i < 3; i++) { await p.locator('textarea:visible').fill('*p = 1;'); await act(p, 'run').click(); await result(p, 'no'); if (i < 2) { await act(p, 'retry').click(); assert.equal(await p.locator('textarea:visible').inputValue(), '*p = 1;'); } }
  await act(p, 'show').click(); await p.waitForTimeout(80); assert.ok((await p.locator('[data-screen="battle"]').innerText()).includes('*p = *p - 10;'));
  await act(p, 'retry').click(); assert.ok((await p.locator('.answer-view:visible').innerText()).includes('*p = *p - 10;'), '다시를 누르면 정답이 사라진다');
  p = await open(); await act(p, 'start').click(); const first = () => p.evaluate(() => JSON.parse(localStorage.getItem(KEY)).firstTry);
  for (let i = 0; i < 3; i++) { await solve(p); await result(p, 'ok'); await act(p, 'quit').click(); await act(p, 'continue').click(); } assert.equal(await first(), 1, '나갔다 오면 처음에 맞힌 수가 또 오른다');
  ok('글자 단추로 입력, 힌트, 세 번 실패 뒤 정답 보기');

}
async function rough() {
  let p;
  // 6. 깨진 저장값, 연출을 켠 채 단추 연타와 도중에 나가기
  p = await open({ width: 360, height: 640 }, false); await p.evaluate(() => localStorage.setItem(KEY, '{깨짐')); await p.reload(); assert.equal(await screen(p), 'title');
  await act(p, 'start').click(); await solve(p); await p.waitForTimeout(250); await act(p, 'quit').click(); await p.waitForTimeout(2500); assert.equal(await screen(p), 'title');
  await act(p, 'continue').click().catch(async () => act(p, 'start').click()); await p.evaluate((k) => window.__game.goto(k), at('two')); const d = await data(p);
  const b = p.locator(`[data-opt="${d.ok}"]:visible`); await b.click(); await b.click({ force: true, timeout: 500 }).catch(() => {}); await p.waitForTimeout(900); await p.screenshot({ path: `${shots}/anim.png` });
  await p.locator('[data-result]:visible').waitFor({ timeout: 9000 }); await result(p, 'ok'); await fits(p, '작은 화면');
  const memTop = await p.evaluate(() => { const m = document.querySelector('#memory').getBoundingClientRect(); const r = document.querySelector('[data-result]').getBoundingClientRect(); return { mb: m.bottom, rt: r.top }; }); assert.ok(memTop.rt >= memTop.mb - 1, `결과 창이 메모리를 가림 ${JSON.stringify(memTop)}`);
  ok('깨진 저장값에서 새로 시작, 연출 중 나가기와 연타에도 정상, 결과 창이 메모리를 가리지 않음');
}
// 실제 속도로 프로그램이 도는 모습: 실행 중인 줄이 보이고, 건너뛸 수 있고, 잘못 조립하면 진짜 결과가 나온다
async function machine() {
  const p = await open({ width: 360, height: 740 }, false); await act(p, 'start').click(); let n = 0; const kinds = new Set();
  for (let i = 0; i < total; i++) {
    const s = STAGES[i].make((a) => a); if (!s.frames?.length || (kinds.has(s.kind) && i % 4)) continue; kinds.add(s.kind);
    await p.evaluate((k) => window.__game.goto(k), i); await solve(p); await p.locator('[data-skip]').waitFor(); await p.waitForTimeout(s.frames.length > 2 ? 900 : 200);
    if (await p.locator('.code-line.active').count()) await inView(p, '.code-line.active', `${STAGES[i].id}: 실행 중인 줄`);
    const k = await p.locator('#scene').evaluate((e) => e.getBoundingClientRect().height); assert.ok(k < 480, `${STAGES[i].id}: 실행 장면이 너무 높다 ${k}`);
    await p.screenshot({ path: `${shots}/run${String(i + 1).padStart(2, '0')}.png` }); await p.locator('[data-skip]').click({ timeout: 1500 }).catch(() => {}); await p.locator('[data-result="ok"]').waitFor({ timeout: 9000 }); n++;
  }
  for (const kind of ['fill', 'arrange']) {
    const i = STAGES.findIndex((x) => x.make((a) => a).kind === kind); if (i < 0) continue;
    await p.evaluate((k) => window.__game.goto(k), i); await act(p, 'run').click(); assert.ok(/빈칸|모자란다|아무것도/.test(await p.locator('#writeMessage').innerText()), `${kind}: 덜 채웠을 때 안내가 없다`);
    await solve(p, false); const t = await result(p, 'no'); assert.ok(t.includes('내가 만든 프로그램'), t); await p.waitForTimeout(500); await p.screenshot({ path: `${shots}/wrong-${kind}.png` });
  }
  ok(`실행 장면 ${n}개, 실행 중인 줄이 보임, 잘못 조립한 결과 안내`);
}
const inView = async (p, sel, what) => assert.ok(await p.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1; }), `${what}이(가) 화면 밖`);
async function golem() {
  const p = await open({ width: 360, height: 640 }); const go = (id) => p.evaluate((k) => window.__game.goto(k), at(id)); const put = async (...ids) => { for (const i of ids) await p.locator(`[data-block="${i}"]`).click(); };
  await act(p, 'start').click(); await act(p, 'run').click(); assert.ok((await shown(p)).includes('아직 아무것도')); await put(0); assert.ok(!(await shown(p)).includes('아직 아무것도'), '고치기 시작했는데 안내가 남음');
  await put(0, 0, 0, 0); await act(p, 'run').click(); assert.ok((await result(p, 'no')).includes('몬스터가 있는 칸을 지나쳤으니')); await p.screenshot({ path: `${shots}/bump.png` });
  await act(p, 'retry').click(); assert.equal(await p.locator('[data-remove]').count(), 5, '놓은 명령이 사라짐'); await p.locator('[data-remove="4"]').click(); assert.equal(await p.locator('[data-remove]').count(), 4);
  await go('bossmaze'); await p.evaluate(() => { const b = document.querySelector('#battle'); b.scrollTop = b.scrollHeight; }); await inView(p, '#scene', '명령을 놓을 때 골렘 방'); await inView(p, '[data-block="2"]', '명령 단추'); await p.screenshot({ path: `${shots}/pinned.png` });
  await go('bossmax'); await put(0, 1, 5, 3, 4); await act(p, 'run').click(); assert.ok((await result(p, 'no')).includes('가장 큰 수는')); await act(p, 'retry').click();
  for (let i = 0; i < 2; i++) { await act(p, 'run').click(); await result(p, 'no'); if (!i) await act(p, 'retry').click(); }
  await act(p, 'show').click(); await act(p, 'retry').click(); assert.ok((await p.locator('.answer-view:visible').innerText()).includes('item > largest')); await act(p, 'hint').click(); assert.ok(await p.locator('.hint-list p:visible').count()); await solve(p); await result(p, 'ok'); await fits(p, '최대값');
  ok('골렘: 빈 프로그램 안내, 벽, 고치기, 정답 보기, 힌트');
  // 단원을 바꿔도 진도가 따로 남는다
  await p.goto(`${URL0}?fast=1`); await act(p, 'map').click(); await fits(p, '단원 고르기'); await p.screenshot({ path: `${shots}/map.png` }); assert.equal(await p.locator('[data-chapter]').count(), trackOf(CH).nos.length); await p.locator('[data-track]:not(.here)').click(); assert.notEqual(await p.locator('[data-chapter]').first().getAttribute('data-chapter'), String(trackOf(CH).nos[0]), 'C와 러스트 단추를 눌러도 목록이 그대로다'); await fits(p, '다른 언어 목록'); await p.locator('[data-track]:not(.here)').click();
  // 고르면 제목 화면을 거치지 않고 그 단원의 문제가 열린다
  const pick = async (no, title) => { await p.locator(`[data-chapter="${no}"]`).click(); await p.waitForFunction((n) => document.querySelector('#chapterLabel')?.textContent.includes(` ${n}장`), no); assert.equal(await screen(p), 'battle', `${no}장을 골랐는데 문제가 안 열림`); assert.ok(!p.url().includes('go=')); const at = await p.evaluate(() => window.__game.state.stage); await act(p, 'quit').click(); assert.equal(await p.locator('#titleName').innerText(), title); return at; };
  assert.equal(await pick(11, '화살의 방'), 0); await p.screenshot({ path: `${shots}/title11.png` });
  await act(p, 'map').click(); assert.equal(await pick(1, '명령의 탑'), total - 1, '1장 진도가 사라짐'); await p.screenshot({ path: `${shots}/title1.png` });
  await act(p, 'map').click(); assert.equal(await pick(1, '명령의 탑'), total - 1);
  await p.evaluate(() => { const v = JSON.parse(localStorage.getItem(KEY)); v.cleared = true; localStorage.setItem(KEY, JSON.stringify(v)); }); await p.reload(); await act(p, 'map').click(); await p.locator('[data-chapter="1"]').click(); assert.equal(await screen(p), 'title', '다 깬 단원의 기록이 지워짐');
  // 실제 속도로 한 판, 도중에 나가기
  const q = await open({ width: 360, height: 740 }, false); await act(q, 'start').click(); assert.ok(await q.locator('.grid-foe').isVisible(), '골렘 방에 몬스터가 없다'); assert.equal(await q.locator('#stage').isVisible(), false); await solve(q); await q.locator('.grid-foe.hit').waitFor({ timeout: 5000 }); await q.waitForTimeout(100); await q.screenshot({ path: `${shots}/punch.png` }); await q.locator('[data-result="ok"]').waitFor(); assert.equal(await q.locator('.grid-foe').count(), 0, '맞은 몬스터가 남음'); await q.screenshot({ path: `${shots}/punched.png` });
  await q.evaluate((k) => window.__game.goto(k), at('predict')); assert.equal(await q.locator('.grid-foe').count(), 0, '숨은 몬스터가 보임'); await solve(q); await q.locator('.grid-foe.hit').waitFor({ timeout: 6000 }); await q.waitForTimeout(100); await q.screenshot({ path: `${shots}/hidden.png` });
  await q.evaluate((k) => window.__game.goto(k), at('vague')); await solve(q); await q.locator('.charge').waitFor(); await q.waitForTimeout(120); await q.screenshot({ path: `${shots}/charge.png` }); assert.equal(await q.locator('.arrow-projectile').count(), 0, '1장에서 화살이 나감');
  await q.evaluate((k) => window.__game.goto(k), at('flow')); await solve(q); await q.waitForTimeout(1700); await inView(q, '.flow-node.now', '따라가는 도형'); await q.screenshot({ path: `${shots}/anim.png` }); await q.locator('[data-result="ok"]').waitFor({ timeout: 9000 });
  await q.evaluate((k) => window.__game.goto(k), at('pseudo')); await solve(q); await q.waitForTimeout(600); await act(q, 'quit').click(); await q.waitForTimeout(1500); assert.equal(await screen(q), 'title');
  ok('단원 바꾸기, 진도 따로 저장, 실제 속도, 도중에 나가기');
}
try {
  const r = await Promise.allSettled([straight(), mistakes(), ...(CH === 11 ? [writing(), rough()] : []), ...(CH === 1 ? [golem()] : []), ...(![1, 11].includes(CH) ? [machine()] : [])]);
  const bad = r.filter((x) => x.status === 'rejected'); for (const b of bad.slice(1)) console.error('✗', b.reason.stack);
  if (bad.length) throw bad[0].reason;
  assert.deepEqual(errors.filter(Boolean), []); ok('브라우저 오류 없음');
} catch (e) { console.error('✗', e.message, '\n', e.stack?.split('\n').filter((l) => l.includes('play.test')).slice(0, 3).join('\n'), '\n브라우저 오류:', errors.slice(0, 5)); process.exitCode = 1; } finally { await browser.close(); srv.kill(); }
