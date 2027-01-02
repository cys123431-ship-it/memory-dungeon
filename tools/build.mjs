// content/chNN.txt(사람이 쓴 원고) → app/js/data/chNN.js(게임 자료). 러스트는 content/rNN.txt → app/js/data/rNN.js이고 단원 번호는 100 + NN이다
// 정답, 변수 변화, 화면 출력, 틀린 조립의 결과는 모두 gcc와 gdb로 실제로 돌려서 얻는다.
//   node tools/build.mjs          모든 단원
//   node tools/build.mjs 5 6      고른 단원만(러스트는 r5 r6)
//   --check                       파일을 쓰지 않고, 지금 있는 자료와 같은지만 본다
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, statSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { josa } from '../app/js/josa.js';
import { causeRust, panicWhy, rustRunner } from './rust.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'); const WORK = join(tmpdir(), 'cgame-build'); const CACHE = join(WORK, 'cache'); mkdirSync(CACHE, { recursive: true });
const TOOL = createHash('md5').update(readFileSync(join(root, 'tools/rt.c'))).update(readFileSync(join(root, 'tools/trace.py'))).digest('hex');
// 끝없이 나오는 출력은 앞의 여섯 줄만 보여 준다
const short = (s = '') => { const t = s.slice(0, 160).split('\n'); return t.length > 8 ? `${t.slice(0, 6).join('\n')}\n⋯` : t.join('\n'); };
const RT = join(WORK, `rt-${TOOL.slice(0, 8)}.o`); if (!existsSync(RT)) execFileSync('gcc', ['-g', '-c', '-w', join(root, 'tools/rt.c'), '-o', RT]);
const KEYS = ['say', 'ask', 'code', 'raw', 'input', 'vars', 'right', 'wrong', 'line', 'fixed', 'tokens', 'answer', 'blocks', 'decoy', 'more', 'hint', 'clue', 'explain', 'check', 'label', 'goal', 'copy', 'titles', 'card', 'warn', 'still', 'test'];
const PRE = '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include <ctype.h>\n#include <math.h>\n#include <time.h>\n#include <limits.h>\n#include <assert.h>\n#include <stdarg.h>\n';
let jobs = 0; const wait = []; let LANES = 4; let rust = false; // rust: 지금 만드는 단원이 러스트인가
const lane = async (f) => { if (jobs >= LANES) await new Promise((r) => wait.push(r)); jobs += 1; try { return await f(); } finally { jobs -= 1; wait.shift()?.(); } };
const sh = (cmd, args, o) => new Promise((r) => execFile(cmd, args, { maxBuffer: 1e7, ...o }, (e, so, se) => r({ code: e ? (e.killed ? 'time' : e.code ?? 1) : 0, out: so, err: se })));
for (const d of readdirSync(WORK)) if (d.startsWith('w-')) try { if (Date.now() - statSync(join(WORK, d)).mtimeMs > 6e5) rmSync(join(WORK, d), { recursive: true, force: true }); } catch { /* 쓰는 중 */ }

// 코드 글을 파일들로 나눈다. "--- 이름" 줄이 있으면 그 이름의 파일이다
export function split(code, raw) {
  const files = []; let cur = { name: 'main.c', lines: [], from: 1 }; files.push(cur);
  code.split('\n').forEach((l, i) => { const m = l.match(/^--- (\S+)$/); if (m) { cur = { name: m[1], lines: [], from: i + 2 }; files.push(cur); } else cur.lines.push(l); });
  return files.filter((f) => f.lines.join('').trim() || f.name !== 'main.c').map((f) => {
    let text = f.lines.join('\n'); let shift = f.from - 1;
    if (f.name.endsWith('.c') && !raw) {
      if (f.name === 'main.c' && !/\bmain\s*\(/.test(text)) { text = `${PRE}int main(void) {\n${text}\nreturn 0;\n}`; shift -= PRE.split('\n').length; } else { text = PRE + text; shift -= PRE.split('\n').length - 1; }
    }
    return { name: f.name, text: `${text}\n`, shift };
  });
}
const runRust = rustRunner({ root, WORK, CACHE, sh, lane });
let seq = 0;
async function run(code, opt = {}) {
  if (rust) return runRust(code, opt);
  const { raw, input = '', trace } = opt;
  const key = createHash('md5').update(JSON.stringify([TOOL, code, raw, input, trace, 3])).digest('hex'); const file = join(CACHE, key);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  return lane(async () => {
    const dir = join(WORK, `w-${key.slice(0, 12)}-${process.pid}-${(seq += 1)}`); mkdirSync(dir, { recursive: true });
    try {
      const files = split(code, raw); for (const f of files) writeFileSync(join(dir, f.name), f.text); writeFileSync(join(dir, 'rt.in'), input);
      const cs = files.filter((f) => f.name.endsWith('.c')).map((f) => f.name);
      const borrow = /\b(malloc|calloc|realloc|free)\b/.test(code); const objs = cs.map((n) => n.replace(/c$/, 'o')); const env = { ...process.env, LC_ALL: 'C' };
      // 문제의 코드가 부르는 malloc, free만 세는 함수로 바꿔 단다
      let c = await sh('gcc', ['-c', '-std=gnu17', '-g', '-O0', '-Wall', '-Wno-unused', '-Wno-main', '-ftrivial-auto-var-init=pattern', '-fno-diagnostics-show-caret', ...cs], { cwd: dir, env });
      if (!c.code && borrow) for (const o of objs) await sh('objcopy', ['malloc', 'calloc', 'realloc', 'free'].flatMap((n) => ['--redefine-sym', `${n}=rt_${n}`, '--redefine-sym', `__imp_${n}=rt_imp_${n}`]).concat(o), { cwd: dir, env });
      if (!c.code) { const l = await sh('gcc', [...objs, RT, '-o', 'a.exe', '-lm'], { cwd: dir, env }); c = { code: l.code, err: c.err + l.err }; }
      const notes = [...c.err.matchAll(/^(\S+?):(\d+):(?:\d+:)? (error|warning|fatal error): (.*)$/gm)].map(([, f, l, kind, text]) => ({ kind: kind.replace('fatal ', ''), line: Number(l) + (files.find((x) => x.name === f)?.shift ?? 0), text: text.replace(/ \[-W.*$/, '').replaceAll('‘', "'").replaceAll('’', "'") }));
      let r;
      if (c.code) r = { kind: 'compile', notes, link: !notes.some((n) => n.kind === 'error') && /undefined reference to [`'](\w+)/.exec(c.err)?.[1], err: c.err.slice(0, 400) };
      else {
        const e = await sh(join(dir, 'a.exe'), [], { cwd: dir, timeout: 3000 }); const buf = existsSync(join(dir, 'rt.out')) ? readFileSync(join(dir, 'rt.out')) : Buffer.alloc(0);
        const end = existsSync(join(dir, 'rt.end')) ? readFileSync(join(dir, 'rt.end'), 'utf8').split(' ').map(Number) : null;
        r = { kind: e.code === 'time' ? 'time' : !end ? 'crash' : 'ok', out: buf.subarray(0, 2000).toString('utf8').replace(/\n+$/, ''), left: end?.[0] || 0, bad: end?.[1] || 0, notes };
        if (trace && r.kind === 'ok') {
          for (const f of files) writeFileSync(join(dir, f.name), f.text);
          const g = await sh('gdb', ['-q', '-batch', '-nx', '-x', join(root, 'tools/trace.py'), 'a.exe'], { cwd: dir, timeout: 90000, env: { ...process.env, RT_FILES: cs.join(',') } });
          if (!existsSync(join(dir, 'trace.json'))) throw Error(`gdb: ${g.err.slice(0, 600)}\n${g.out.slice(-300)}`);
          const t = JSON.parse(readFileSync(join(dir, 'trace.json'), 'utf8')); const full = readFileSync(join(dir, 'rt.out'));
          // 줄 i를 실행한 뒤의 모습 = 다음에 멈춘 곳의 모습
          r.frames = t.log.map(([f, l], i) => { const n = t.log[i + 1]; return { line: l + files.find((x) => x.name === f).shift, stack: (n || t.log[i])[2], out: full.subarray(0, n ? n[3] : full.length).toString('utf8') }; });
          if (!t.full) r.frames.cut = true;
        }
      }
      if (!(r.kind === 'compile' && !notes.length && !r.link)) writeFileSync(file, JSON.stringify(r)); return r;
    } finally { try { rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 60 }); } catch { /* 윈도우가 아직 잡고 있으면 다음에 지운다 */ } }
  });
}
function parse(text) {
  const ch = { cards: [], items: [] }; let cur = ch; let key = null; const put = (k, v) => { if (k === 'card') { ch.cards.push(v); key = null; } else { cur[k] = v; key = k; } };
  for (const line of text.replace(/\r/g, '').split('\n')) {
    let m;
    if ((m = line.match(/^# (.*)$/)) && cur === ch && !ch.head) { ch.head = m[1].split('|').map((s) => s.trim()); continue; }
    if ((m = line.match(/^== (.*)$/))) { const [id, kind, concept, foe] = m[1].split('|').map((s) => s.trim()); cur = { id, kind, concept, foe }; ch.items.push(cur); key = null; continue; }
    if ((m = line.match(/^([a-z]+):(?: (.*))?$/)) && KEYS.includes(m[1])) { put(m[1], m[2] ?? ''); continue; }
    if (key) cur[key] += `${cur[key] === '' ? '' : '\n'}${line}`;
  }
  for (const it of [ch, ...ch.items]) for (const k of Object.keys(it)) if (typeof it[k] === 'string') it[k] = ['code', 'blocks', 'decoy', 'fixed'].includes(k) ? it[k].replace(/^\n+|\s+$/g, '') : it[k].trim();
  return ch;
}
// 긴 문단은 폰에서 읽기 어려우니 문장 두세 개마다, 그리고 '예를 들어' 앞에서 나눈다
const paragraphs = (s) => s.split('\n').flatMap((p) => {
  if (p.length < 130) return [p];
  const out = ['']; for (const x of p.split(/(?<=[다라]\.) (?=[^ ])/)) { const cur = out.at(-1); if (cur && (cur.length + x.length > 125 || x.startsWith('예를 들어'))) out.push(x); else out[out.length - 1] = cur ? `${cur} ${x}` : x; }
  return out;
}).join('\n');
const lines = (s) => (s || '').split('\n').filter((l) => l.trim());
// 자주 나오는 컴파일 오류는 무엇이 잘못됐는지까지 말해 준다
const cause = (text, at) => {
  const m = text.match(/'(\w+)' undeclared/); if (m) return `${at}에 그 앞에서 선언하지 않은 이름이 있다: ${m[1]}`;
  if (/'else' without a previous 'if'/.test(text)) return `${at}의 else 바로 앞에 짝이 되는 if가 없다.`;
  if (/lvalue required/.test(text)) return `${at}에서 = 왼쪽에 값을 넣을 수 없는 것이 놓였다.`;
  if (/case label does not reduce/.test(text)) return `${at}의 case 뒤에는 정해진 값만 적을 수 있다.`;
  return '';
};
// 깨진 글자와 눈에 안 보이는 글자는 □로, 탭은 (탭)으로 바꿔 보여 준다
const veil = (s) => s.replaceAll('\t', '(탭)').replace(/(?! )[\p{C}\p{Z}\ufffd]/gu, '□');
// 처음으로 달라진 줄과 그 내용을 말한다. 긴 줄은 20자까지만 보이고, 앞의 20자가 같으면 달라진 곳 둘레를 보인다
const differ = (out, goal) => {
  const want = goal.split('\n'); const got = out === '' ? [] : out.split('\n'); const k = want.findIndex((l, i) => l !== got[i]); const n = k < 0 ? want.length : k;
  const [a, b] = [want, got].map((ls) => [...(ls[n] || '')].map((c) => veil(c))); const p = a.findIndex((c, i) => c !== b[i]); const at = p < 0 ? a.length : p; const from = at < 20 ? 0 : at - 5;
  const show = (c) => (!c.join('').trim() ? (c.length ? '띄어쓰기만 있는 줄이' : '빈 줄이') : `"${from ? '⋯' : ''}${c.slice(from, from + 20).join('')}${c.length > from + 20 ? '⋯' : ''}" 글자가`);
  let t = `처음으로 달라진 줄은 ${n + 1}번째 줄이다. ${show(a)} 나와야 하는데 ${show(b)} 나왔다.`;
  if (n >= got.length) t = `${n + 1}번째 줄이 모자란다. ${show(a)} 더 나와야 하는데 출력이 끝났다.`;
  else if (n >= want.length) t = `${n + 1}번째 줄부터 남는다. 출력은 ${want.length}줄이면 되는데 ${show(b)} 더 나왔다.`;
  else if (want[n].replace(/\s/g, '') === got[n].replace(/\s/g, '')) t += ' 이 줄은 띄어쓰기만 다르다.';
  if (t.includes('□') && !(out + goal).includes('□')) t += ' □는 깨졌거나 눈에 안 보이는 글자다.';
  if (t.includes('(탭)') && (out + goal).includes('\t')) t += ' (탭)은 탭으로 띄운 자리다.';
  return t;
};
// 컴파일러 경고로 확실히 알 수 있는 까닭만 한 문장으로 말한다. 정답 코드에도 나오는 경고는 틀린 까닭이 아니므로 건너뛴다
const whyWarned = (r, goal) => {
  for (const { line, text } of r.notes || []) {
    if (!(line > 0) || goal.notes?.some((n) => n.text === text)) continue;
    const empty = text.match(/^'(\*?\w[\w.[\]>-]*)' is used uninitialized/); if (empty) return `코드의 ${line}번째 줄에서 읽는 ${empty[1]}에는 아직 값을 넣지 않아서 무엇이 들어 있을지 알 수 없다.`;
    const form = text.match(/^format '(%[^']+)' expects argument of type .* has type /); if (form) return `코드의 ${line}번째 줄에 있는 ${form[1]}와 쉼표 뒤에서 짝이 되는 값은 종류가 서로 맞지 않는다.`;
  }
  return '';
};
const say = (r, goal) => {
  if (r.kind === 'compile') { const e = r.notes.find((n) => n.kind === 'error'); const at = e?.line > 0 ? `${e.line}번째 줄` : '프로그램'; const why = e && (rust ? causeRust(e, at) : cause(e.text || '', at)); if (why) return `컴파일되지 않았다. ${why}`; return e ? `컴파일되지 않았다. 컴파일러가 ${e.line > 0 ? `${e.line}번째 줄 근처에서 ` : ''}받아들일 수 없는 곳을 찾았다.` : `컴파일은 됐지만 링크에서 멈췄다.${r.link ? ` ${r.link}라는 함수를 찾지 못했다.` : ''}`; }
  const sure = whyWarned(r, goal); const more = sure && ` ${sure}`;
  if (r.kind === 'time') return `프로그램이 끝나지 않고 계속 돈다.${more}`;
  if (r.kind === 'panic') return `${r.panic?.line ? `${r.panic.line}번째 줄에서 ` : ''}패닉이 나서 프로그램이 멈췄다. ${panicWhy(r.panic?.text || '')}`.trim();
  if (r.kind === 'crash') return `실행하는 도중에 프로그램이 죽었다. ${sure || '첫 줄부터 실행되는 순서대로 따라가며 변수에 든 값을 적어 보고, 그 값으로 실행할 수 없는 줄을 찾아라.'}`;
  if (r.bad & 2) return '빌린 크기를 넘겨서 썼다. 빌리지 않은 자리의 값이 망가진다.';
  if (r.bad) return '이미 돌려준 메모리를 또 돌려주거나, 빌리지 않은 것을 돌려줬다.';
  if (r.out === goal.out && r.left) return `출력은 맞지만 빌린 메모리 ${r.left}개를 돌려주지 않았다.`;
  if (r.out === goal.out) return `출력은 맞지만 컴파일러가 잘못 쓴 곳이 있다고 경고했다.${more}`;
  return r.out === '' ? `아무것도 출력되지 않았다.${more}` : `출력이 목표와 다르다. ${differ(r.out, goal.out)}${more}`;
};
const warned = (r, goal) => (r.notes?.length || 0) > (goal.notes?.length || 0);
const same = (r, goal) => r.kind === 'ok' && r.out === goal.out && r.left <= goal.left && !r.bad && !warned(r, goal);
function thin(frames) { // 긴 반복은 앞 20장면과 뒤 8장면만
  const f = frames.map((x) => ({ line: x.line, stack: x.stack, out: x.out })); return f.length <= 32 ? f : [...f.slice(0, 20), { skip: f.length - 28 }, ...f.slice(-8)];
}
function* orders(pool_, n, head = []) { if (head.length === n) { yield head; return; } for (const i of pool_) if (!head.includes(i)) yield* orders(pool_, n, [...head, i]); }

async function item(it, no, first, bossHp, bad) {
  const note = (m) => bad.push(`${no}장 ${it.id}: ${m}`); const raw = Boolean(it.raw);
  const sets = it.vars ? it.vars.split(';').map((s) => Object.fromEntries(s.split(',').map((p) => p.trim().split('=').map((x) => x.trim())))) : [{}];
  const list = [];
  for (const set of sets) {
    const fillIn = (s, more = {}) => { let t = s || ''; for (const [k, v] of Object.entries({ ...set, ...more }).sort((a, b) => b[0].length - a[0].length)) t = t.replace(new RegExp(`\\$${k}(?:\\{(은|을|이|과)\\})?`, 'g'), (_, j) => (j ? josa(v, j) : v)); return t; };
    const d = { say: paragraphs(fillIn(it.say)), ask: fillIn(it.ask), input: it.input ? fillIn(it.input) : undefined };
    if (first && first === it) d.say = `문제에 나오는 코드는 화면에 글자를 출력하는 것처럼 컴퓨터가 할 일을 적은 글이고, 몬스터를 때리는 명령은 들어 있지 않다. ${rust ? '꽃게가' : '골렘이'} 몬스터를 치는 것은 네가 답을 맞혀서 받는 보상이다.\n${d.say}`;
    const opt = { raw, input: d.input || '', still: Boolean(it.still) || undefined, test: Boolean(it.test) || undefined }; let goal; let shown = fillIn(it.code); let out = '';
    if (bossHp) { d.foeHp = bossHp; d.foeAfter = bossHp - 30; }
    if (it.kind === 'out') {
      goal = await run(shown, { ...opt, trace: true }); if (goal.kind !== 'ok') { note(`실행 실패 ${goal.kind} ${goal.err || ''}`); continue; }
      out = goal.out; if (!out) note('출력이 없다'); if (goal.notes.length && !it.warn) note(`경고: ${goal.notes[0].line}줄 ${goal.notes[0].text}`);
      const wrong = lines(fillIn(it.wrong)).map((w) => w.replaceAll('\\n', '\n')); d.options = [{ text: out, ok: true }, ...wrong.map((text) => ({ text }))]; d.code = shown; d.kind = 'choice';
      if (it.right && it.right !== out) note(`원고의 정답 ${it.right}, 실제 출력 ${out}`);
    } else if (it.kind === 'pick') {
      d.options = [{ text: fillIn(it.right), ok: true }, ...lines(fillIn(it.wrong)).map((text) => ({ text }))]; d.kind = 'choice'; if (shown) d.code = shown;
      if (it.check !== undefined) { const c = await run(fillIn(it.check) || shown, opt); if (c.kind !== 'ok' || c.out !== fillIn(it.right)) note(`확인 코드의 결과가 정답과 다르다: ${c.kind} ${c.out}`); }
      if (shown && !it.check && it.goal !== 'none') { goal = await run(shown, { ...opt, trace: true }); if (goal.kind !== 'ok') note(`보여 준 코드가 안 돈다(일부러면 goal: none): ${goal.kind} ${goal.err || ''}`); }
    } else if (it.kind === 'fix') {
      const n = Number(it.line); const ls = shown.split('\n'); const broken = await run(shown, opt); const fixed = it.fixed === '(지움)' ? [] : fillIn(it.fixed).split('\n').map((l, _, all) => (rust && !/^\s/.test(all[0]) ? ls[n - 1]?.match(/^\s*/)[0] + l : l)); const good = [...ls.slice(0, n - 1), ...fixed, ...ls.slice(n)].join('\n');
      goal = await run(good, { ...opt, trace: true }); if (goal.kind !== 'ok') { note(`고친 코드가 안 돈다: ${goal.kind} ${goal.err || ''}`); continue; }
      out = goal.out; if (goal.notes.length) note(`고친 코드에 경고: ${goal.notes[0].text}`);
      if (broken.kind === 'ok' && broken.out === goal.out && broken.left === goal.left && !broken.notes.length) note('고치기 전과 후가 같다');
      d.kind = 'fix'; d.clue = it.clue || ''; if (!d.clue) note('clue(틀린 줄을 골랐을 때 알려 줄 단서)가 없다'); d.code = shown; d.line = n; d.fixedCode = good; d.goal = out;
      const e = broken.notes?.find((x) => x.kind === 'error') || broken.notes?.[0];
      d.trouble = broken.kind === 'compile' ? { title: '컴파일러의 오류 안내', text: e ? `${e.line}번째 줄: ${e.text}${rust && e.code.startsWith('E') ? ` (${e.code})` : ''}${e.label ? `\n${e.label}` : ''}` : `링크 오류: ${broken.link || ''} 함수를 찾을 수 없음` } : { title: '지금 실행한 결과', text: broken.kind === 'time' ? '끝나지 않고 계속 돈다' : broken.kind === 'panic' ? `${broken.out ? `${broken.out}\n` : ''}패닉(${broken.panic?.line || '?'}번째 줄): ${broken.panic?.text || ''}` : broken.kind === 'crash' ? `${broken.out ? `${broken.out}\n` : ''}실행하는 도중에 죽었다` : broken.left > goal.left ? `${broken.out}\n(빌린 메모리 ${broken.left}개를 돌려주지 않았다)` : broken.out || '(아무것도 나오지 않음)' };
      { const t = d.trouble.text.split('\n'); if (t.length > 8) d.trouble.text = `${t.slice(0, 6).join('\n')}\n⋯ 이렇게 계속 나온다`; }
      if (d.trouble.text.includes('\ufffd')) d.trouble.text = '알아볼 수 없는 글자가 나온다';
      if (!ls[n - 1]?.trim() || /^--- /.test(ls[n - 1])) note('고칠 줄이 비어 있거나 파일 이름 줄이다');
      d.options = ls.map((text, i) => ({ text, at: i, ok: i === n - 1 })).filter((o) => o.text.trim() && !/^--- /.test(o.text));
    } else if (it.kind === 'fill') {
      const tokens = it.tokens.split(' | ').map((s) => s.trim()); const ans = it.answer.split(' | ').map((s) => tokens.indexOf(s.trim())); const slots = new Set(shown.match(/@\d@/g) || []).size;
      if (ans.includes(-1) || ans.length !== slots) { note('answer가 tokens에 없거나 빈칸 수와 다르다'); continue; }
      const made = (ids) => shown.replace(/@(\d)@/g, (_, k) => tokens[ids[k - 1]]);
      goal = await run(made(ans), { ...opt, trace: true }); if (goal.kind !== 'ok') { note(`정답 코드가 안 돈다: ${goal.kind} ${goal.err || ''}`); continue; }
      if (goal.notes.length) note(`정답 코드에 경고: ${goal.notes[0].text}`);
      const all = [...orders(tokens.map((_, i) => i), slots)]; if (all.length > 130) note(`조합이 너무 많다 ${all.length}`);
      d.kind = 'fill'; d.code = shown; d.tokens = tokens; d.solution = ans; d.goal = goal.out; out = goal.out; d.also = []; d.outcomes = {};
      await Promise.all(all.map(async (ids) => { if (ids.join() === ans.join()) return; const r = await run(made(ids), opt); if (same(r, goal)) d.also.push(ids.join()); else d.outcomes[ids.join()] = [say(r, goal), short(r.out)]; }));
      if (d.also.length) note(`다른 답도 통과한다: ${d.also.slice(0, 4).map((k) => k.split(',').map((i) => tokens[i]).join(' / ')).join(' ; ')}`);
    } else if (it.kind === 'order') {
      const blocks = it.blocks.split('\n').filter((l) => l.trim()); const fake = lines(it.decoy); const gap = rust ? shown.match(/^( *)@@/m)?.[1] || '' : ''; const all = [...blocks, ...fake].map((b) => (gap && !b.startsWith(gap) ? gap : '') + fillIn(b)); const [pre, post] = shown.replace(/^\s*@@(\n\s*@@)*$/m, '@@').split(/^@@$/m).map((s) => s.replace(/^\n|\n$/g, ''));
      if (post === undefined) { note('code에 @@ 줄이 없다'); continue; }
      const made = (ids) => [pre, ...ids.map((i) => all[i]), post].filter((s) => s !== '').join('\n'); const ans = blocks.map((_, i) => i);
      goal = await run(made(ans), { ...opt, trace: true }); if (goal.kind !== 'ok') { note(`정답 코드가 안 돈다: ${goal.kind} ${goal.err || ''}`); continue; }
      if (goal.notes.length) note(`정답 코드에 경고: ${goal.notes[0].text}`);
      const tries = [...orders(all.map((_, i) => i), blocks.length)]; if (tries.length > 130) note(`순서가 너무 많다 ${tries.length}(필요한 줄 4개, 가짜 1개까지)`);
      Object.assign(d, { kind: 'arrange', blocks: all, pre, post, solution: ans, goal: goal.out, also: [], outcomes: {} }); out = goal.out;
      // more: 지금 값에서만 출력이 같은 순서를 가려내려고, 코드의 값을 바꿔 정답 순서와 한 번 더 견준다
      const swaps = [];
      for (const l of lines(fillIn(it.more))) {
        const [from, to] = l.split(' => ').map((s) => s.trim()); if (!from || to === undefined || made(ans).split(from).length !== 2) { note(`more는 "찾을 글 => 바꿀 글"로 적고, 찾을 글이 정답 코드에 꼭 한 번 나와야 한다: ${l}`); continue; }
        const g = await run(made(ans).replaceAll(from, () => to), opt); if (g.kind !== 'ok') { note(`more로 바꾼 정답 코드가 안 돈다: ${l} ${g.kind} ${g.err || ''}`); continue; }
        swaps.push({ from, to, g });
      }
      await Promise.all(tries.slice(0, 130).map(async (ids) => {
        if (ids.join() === ans.join()) return; const r = await run(made(ids), opt); if (!same(r, goal)) { d.outcomes[ids.join()] = [say(r, goal), short(r.out)]; return; }
        for (const { from, to, g } of swaps) {
          const q = await run(made(ids).replaceAll(from, () => to), opt); if (same(q, g)) continue;
          d.outcomes[ids.join()] = [`지금 값에서는 출력이 맞지만, 코드의 "${from}" 부분을 "${to}" 코드로 바꿔 돌리면 틀린다. ${q.kind === 'ok' && q.out !== g.out ? differ(q.out, g.out) : say(q, g)}`, short(q.out)]; return;
        }
        d.also.push(ids.join());
      }));
      d.also.sort();
    } else { note(`모르는 종류 ${it.kind}`); continue; }
    if (rust && goal?.kind === 'ok') { const g = await run(d.fixedCode || (d.kind === 'fill' ? shown.replace(/@(\d)@/g, (_, k) => d.tokens[d.solution[k - 1]]) : d.pre !== undefined ? [d.pre, ...d.solution.map((i) => d.blocks[i]), d.post].filter((s) => s !== '').join('\n') : shown), { ...opt, again: 1 }); if (g.out !== goal.out) note('돌릴 때마다 출력이 다르다'); if (goal.odd) note(`변수를 보여 주지 못했다: ${goal.odd.join(' / ')}`); }
    if (goal?.frames) { const total = (d.fixedCode || (d.pre !== undefined ? [d.pre, ...d.solution.map((i) => d.blocks[i]), d.post].filter((s) => s !== '').join('\n') : shown)).split('\n').length; d.frames = thin(goal.frames.filter((f) => f.line > 0 && f.line <= total)); }
    // 문제 글이 말한 출력과 실제 출력이 같아야 한다. 정답이라고 적은 답이 엉뚱한 결과를 내는 원고를 여기서 잡는다
    if (d.outcomes) { d.outcomes = Object.fromEntries(Object.entries(d.outcomes).sort(([a], [b]) => (a < b ? -1 : 1))); d.also.sort(); } // 동시에 돌린 결과라 끝난 순서가 매번 다르다
    if (['fix', 'fill', 'order'].includes(it.kind)) { const miss = (out.match(/-?\d+(\.\d+)?/g) || []).filter((w) => !d.ask.includes(w)); if (miss.length) note(`문제 글에 없는 출력: ${miss.slice(0, 6).join(' ')} (실제 출력 ${JSON.stringify(out.slice(0, 80))})`); if (!out) note('출력이 없다'); }
    d.explain = fillIn(it.explain, { OUT: out.replaceAll('\n', ' ') }); if (it.label) d.codeLabel = it.label;
    if (['fill', 'arrange'].includes(d.kind)) { d.hints = lines(it.hint); if (!d.hints.length) note('힌트가 없다'); }
    if (!d.say || !d.ask || !d.explain) note('say, ask, explain 중 빈 것이 있다');
    if (d.kind === 'choice' && (d.options.length < 3 || new Set(d.options.map((o) => o.text.trim())).size !== d.options.length)) note(`보기가 3개보다 적거나 겹친다: ${d.options.map((o) => o.text).join(' / ')}`);
    for (const l of `${shown}\n${it.blocks || ''}`.split('\n')) if (l.length > 42) note(`폰에서 넘칠 만큼 긴 줄(${l.length}): ${l}`);
    if (/\$[A-Z]/.test(d.say + d.ask + d.explain + shown)) note('채우지 못한 $이름이 있다');
    list.push(d);
  }
  return list;
}
const fileName = (no) => (no >= 100 ? `r${String(no - 100).padStart(2, '0')}` : `ch${String(no).padStart(2, '0')}`);
export async function build(no) {
  rust = no >= 100; LANES = rust ? 2 : 4; // 러스트 컴파일러는 메모리를 많이 쓴다
  const src = join(root, 'content', `${fileName(no)}.txt`); const ch = parse(readFileSync(src, 'utf8')); const bad = []; const [num, title, boss, art] = ch.head || [];
  if (Number(num) !== no % 100) bad.push(`${no}장: 머리줄이 잘못됐다`);
  const concepts = Object.fromEntries(ch.cards.map((c) => { const [id, name, code, back] = c.split(' | ').map((s) => s.trim()); if (!back) bad.push(`${no}장 카드: ${c}`); return [id, { name, code: (code || '').replace(/\\(\\|n)/g, (_, c) => (c === 'n' ? '\n' : '\\')), back }]; }));
  const bosses = ch.items.filter((i) => i.foe?.endsWith('!')); const stages = await Promise.all(ch.items.map(async (it) => {
    const boss_ = it.foe?.endsWith('!'); if (!concepts[it.concept]) bad.push(`${no}장 ${it.id}: 카드 ${it.concept}가 없다`);
    const list = await item(it, no, ch.items[0], boss_ ? 30 * (bosses.length - bosses.indexOf(it)) : 0, bad);
    const names = { slime: '슬라임', bat: '박쥐', goblin: '고블린', mimic: '미믹', ghost: '유령', spider: '거미', skull: '해골' }; const key = (it.foe || '').replace('!', '');
    if (!boss_ && !names[key]) bad.push(`${no}장 ${it.id}: 없는 몬스터 ${it.foe}`);
    return { id: it.id, concept: it.concept, ...(boss_ ? { boss: true } : {}), enemies: [{ v: 'foe', sprite: boss_ ? `boss~${no}` : key, name: boss_ ? boss : names[key] }], list };
  }));
  for (const c of Object.keys(concepts)) if (!ch.items.some((i) => i.concept === c)) bad.push(`${no}장: 카드 ${c}를 얻을 문제가 없다`);
  if (new Set(ch.items.map((i) => i.id)).size !== ch.items.length) bad.push(`${no}장: id가 겹친다`);
  const data = { chapter: { no, floor: 1, title, boss, copy: `${ch.copy} 틀리면 ${rust ? '꽃게' : '골렘'}의 체력이 5 줄지만 게임이 끝나지는 않고, 틀린 문제는 다음 날 다시 나온다.`, art: [[rust ? 'crab' : 'golem', rust ? 7 : 8], [art || `boss~${no}`, art ? 6 : 5]], fighter: [rust ? 'crab' : 'golem', rust ? 3 : 4], win: rust ? '싹둑! 정답이다' : '퍽! 정답이다', lose: '틀렸다!' }, titles: (ch.titles || '').split(',').map((s) => s.trim()), concepts, stages };
  return { data, bad, src: ch };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const check = args.includes('--check'); let nos = args.filter((a) => /^r?\d+$/.test(a)).map((a) => (a[0] === 'r' ? 100 + Number(a.slice(1)) : Number(a)));
  if (!nos.length) nos = readdirSync(join(root, 'content')).map((f) => f.match(/^(ch|r)(\d+)\.txt$/)).filter(Boolean).map((m) => Number(m[2]) + (m[1] === 'r' ? 100 : 0));
  let fail = 0;
  for (const no of nos) {
    const t = Date.now(); const { data, bad } = await build(no); const out = join(root, 'app/js/data', `${fileName(no)}.js`); const text = `// tools/build.mjs가 content에서 만든 파일이다. 직접 고치지 않는다\nexport default ${JSON.stringify(data)};\n`;
    if (check && !bad.length && (!existsSync(out) || readFileSync(out, 'utf8') !== text)) bad.push(`${no}장: 원고와 게임 자료가 다르다. node tools/build.mjs ${no}을 돌려라`);
    if (!check) writeFileSync(out, text);
    console.log(`${bad.length ? '✗' : '✓'} ${no}장 ${data.stages.length}문제, ${Math.round(text.length / 1024)}KB, ${((Date.now() - t) / 1000).toFixed(0)}초`); bad.forEach((b) => console.log(`   ${b}`)); fail += bad.length;
  }
  process.exit(fail ? 1 : 0);
}
