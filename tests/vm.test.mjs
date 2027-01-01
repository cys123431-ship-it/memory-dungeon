// 게임 안의 C 실행기(cvm.js)가 진짜 gcc와 같은 결과를 내는지 대조한다.
// 1) 모든 문제의 code와 solution(숫자를 바꿔 여러 벌) 2) 문법 모서리 3) 컴파일 오류가 나야 하는 코드
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { createVM } from '../app/js/cvm.js';
import { STAGES, CONCEPTS } from '../app/js/ch11.js';

let seed = 7;
const rnd = (a, b) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return a + ((seed >> 8) % (b - a + 1)); };

const cases = [];
for (const s of STAGES) {
  assert.ok(CONCEPTS[s.concept], `${s.id}: 없는 개념 ${s.concept}`);
  for (let k = 0; k < 6; k++) {
    const d = s.make(rnd, 50 - 5 * k);
    cases.push({ id: `${s.id}#${k}`, vars: d.vars, src: d.code ?? d.solution, d });
  }
}
const V = [
  { name: 'x', type: 'int', value: 17 }, { name: 'y', type: 'int', value: -5 },
  { name: 'p', type: 'int*', value: { to: 'x' } }, { name: 'q', type: 'int*', value: { to: 'y' } },
];
for (const src of [
  '(*p)++; ++*p; *p -= 3;', 'x = y = 4;', '*p = -*q;', '*p = *p / *q; y = y % 3;', 'int *r = &*p; *r = *&y;',
  'x = 2 + 3 * 4 - 10 / 3;', 'int a = 1, *s = &a, b = a + 1; *s = b * 7;', 'p = q; *p = 9;', 'x = -7 / 2; y = -7 % 2;',
  '*p *= 3; *q /= 2; x %= 7;', 'int k = q - p; x = k;', 'int t = *p; *p = *q; *q = t;', 'x = (y = 3) + 1;',
  'x = 2147483647; y = x / 2;', 'p = &y; p = p - 1; *p = 8;', '/* 주석 */ x = 1; // 끝\n;y = 2;', 'x = y++ + 2; ++y;',
  'x = - -y; y = +x;', 'int z = 5; z -= 2; *p = z--; y = z;', 'p = 1 + p; *p = 77;', 'x = *q++; p = NULL;',
  'x = 10 - 3 - 2; y = 100 / 5 / 2;', 'int *u; u = p; *u = *u * 2;', 'p = 0; x = 3;',
]) cases.push({ id: src, vars: V, src });

const dump = (vm) => vm.cells.map((c) => `${c.name}=${c.type === 'int' ? c.value : c.value === null ? '?' : c.value === 0 ? 'NULL' : (vm.at(c.value)?.type === 'int' ? vm.at(c.value).name : 'other')}`);

// gcc 쪽: 변수 이름과 주소를 비교해 포인터가 어느 변수를 가리키는지 출력한다.
// 지역 변수의 배치는 컴파일러 마음이라, 처음 변수들은 구조체 대신 배열 칸으로 주소를 고정한다.
function toC(c, vm) {
  const ints = c.vars.filter((v) => v.type === 'int');
  let o = 'int mem[16];\n';
  ints.forEach((v, i) => { o += `#define ${v.name} mem[${i}]\n`; });
  o += 'void f(void){\n';
  for (const v of ints) if (v.value !== null) o += `${v.name}=${v.value};\n`;
  for (const v of c.vars) if (v.type === 'int*') o += `int *${v.name}${v.value?.to ? `=&${v.value.to}` : '=NULL'};\n`;
  o += `${c.src}\n`;
  for (const cell of vm.cells) {
    if (cell.type === 'int') o += `printf("${cell.name}=%d\\n",${cell.name});\n`;
    else {
      o += `printf("${cell.name}=%s\\n",${cell.name}==NULL?"NULL"`;
      for (const t of vm.cells) if (t.type === 'int') o += `:${cell.name}==&${t.name}?"${t.name}"`;
      o += ':"other");\n';
    }
  }
  for (const v of ints) o += `#undef ${v.name}\n`.replace(/^/, '\n');
  return `${o}}\n`;
}
const dir = mkdtempSync(join(tmpdir(), 'cvm-'));
let bad = 0;
const fail = (m) => { bad++; console.log('✗', m); };
try {
  // 한 파일에 모아 한 번만 컴파일한다
  let src = '#include <stdio.h>\n'; const want = []; const names = [];
  cases.forEach((c) => {
    const vm = createVM(c.vars); const before = vm.clone(); const r = vm.run(c.src, { sealed: c.d?.sealed, maxPtrDecl: c.d?.maxPtrDecl });
    if (!r.ok) { fail(`${c.id}: 실행 실패 ${JSON.stringify(r.error)}`); return; }
    if (c.d?.goal && !c.d.goal((n) => vm.get(n), (n) => before.get(n))) fail(`${c.id}: solution이 목표를 못 이룸`);
    if (c.d?.kind === 'write') {
      assert.ok(c.d.solution.split('\n').length <= c.d.lines, `${c.id}: 줄 수`);
      if (c.d.starter) { const w = createVM(c.d.vars); const q = w.run(c.d.starter, {}); if (q.ok && c.d.goal((n) => w.get(n), (n) => before.get(n))) fail(`${c.id}: starter가 이미 정답`); }
      if (c.d.goal((n) => before.get(n), (n) => before.get(n))) fail(`${c.id}: 아무것도 안 해도 정답`);
    }
    if (c.d?.kind === 'choice') {
      const ok = c.d.options.filter((o) => o.ok);
      if (ok.length !== 1 || new Set(c.d.options.map((o) => o.text)).size !== c.d.options.length) fail(`${c.id}: 보기 중복`);
      const checks = { addr: () => String(before.cell('slime_hp').addr), read: () => String(before.get('slime_hp')),
        two: () => `박쥐 ${vm.get('bat_hp')}, 고블린 ${vm.get('goblin_hp')}`, alias: () => String(vm.get('goblin_hp')), copy: () => String(vm.get('goblin_hp')),
        bug: () => (vm.get('p') === 0 && vm.get('bat_hp') === before.get('bat_hp') ? ok[0].text : '틀림') };
      const k = c.id.split('#')[0]; if (!checks[k]) fail(`${k}: 정답 대조가 없다`); else if (checks[k]() !== ok[0].text) fail(`${c.id}: 정답 ${ok[0].text} ≠ 실행 ${checks[k]()}`);
    }
    if (c.d?.kind === 'tap') { const w = vm.at(vm.get('p'))?.name; if (w !== c.d.answer) fail(`${c.id}: ${w}`); }
    src += toC(c, vm).replace('int mem[16];', `int mem${want.length}[16];`).replaceAll(' mem[', ` mem${want.length}[`).replace('void f(', `void f${want.length}(`);
    want.push(dump(vm)); names.push(c.id);
  });
  src += `int main(void){\n${want.map((_, i) => `puts("@");f${i}();`).join('\n')}\nreturn 0;}\n`;
  writeFileSync(join(dir, 'a.c'), src);
  execFileSync('gcc', ['-std=c17', '-fwrapv', '-w', '-o', join(dir, 'a.exe'), join(dir, 'a.c')]);
  const out = execFileSync(join(dir, 'a.exe'), { encoding: 'utf8' }).replaceAll('\r', '').split('@\n').slice(1).map((s) => s.trim().split('\n'));
  want.forEach((w, i) => { if (w.join() !== out[i].join()) fail(`${names[i]}\n   게임 ${w}\n   gcc  ${out[i]}`); });

  // 컴파일이 안 되는 코드: gcc도 거절하고, 실행기도 같은 종류로 거절하면서 메모리를 건드리지 않아야 한다
  const rej = [['x = 1', 'syntax'], ['x = (1 + 2;', 'syntax'], ['zz = 1;', 'undeclared'], ['int x2; int x2;', 'redeclare'], ['p = 5;', 'type'],
    ['x = p;', 'type'], ['*x = 1;', 'type'], ['&3;', 'type'], ['3 = x;', 'type'], ['p = p + q;', 'type'], ['p = &p;', 'type'], ['x = 1; p = x;', 'type'], ['p * 2;', 'type'], ['*p = &x;', 'type'], ['int *w = x;', 'type']];
  const head = '#include <stdio.h>\nint main(void){int x=17,y=-5;int *p=&x,*q=&y;(void)p;(void)q;(void)y;\n';
  for (const [s, kind] of rej) {
    const vm = createVM(V); const r = vm.run(s, {});
    if (r.ok || r.error.kind !== kind || r.steps.length || dump(vm).join() !== dump(createVM(V)).join()) fail(`거절: ${s} → ${JSON.stringify(r.error)} 걸음 ${r.steps?.length}`);
    writeFileSync(join(dir, 'r.c'), `${head}${s}\nreturn 0;}\n`);
    if (spawnSync('gcc', ['-std=c17', '-fsyntax-only', '-Werror=int-conversion', '-Werror=incompatible-pointer-types', join(dir, 'r.c')]).status === 0) fail(`gcc는 받아들임: ${s}`);
  }
  // 실행 중에 멈춰야 하는 코드
  const U = [...V, { name: 'r', type: 'int*', value: null }, { name: 'n', type: 'int', value: null }];
  for (const [s, kind, steps] of [['*r = 1;', 'uninit', 0], ['x = n;', 'uninit', 0], ['p = 0;\n*p = 1;', 'null', 1], ['p = p - 10;\n*p = 1;', 'segfault', 1], ['x = 1 / 0;', 'divzero', 0], ['x = 5;\np = p + 2;\n*p = 3;', 'segfault', 2]]) {
    const r = createVM(U).run(s, {}); if (r.ok || r.error.kind !== kind || r.steps.length !== steps || (steps && r.error.line !== steps + 1)) fail(`멈춤: ${s} → ${JSON.stringify(r.error)} 걸음 ${r.steps.length}`);
  }
  for (const s of ['x = 1;', '(x) = 1;', '*&x = 1;', 'x++;', '--x;', 'x += 2;', 'y = x = 3;']) { const r = createVM(V).run(s, { sealed: ['x'] }); if (r.ok || r.error.kind !== 'sealed') fail(`봉인: ${s} → ${JSON.stringify(r.error)}`); }
  for (const s of ['*p = 1;', 'y = x;', 'q = &x; *q = 2;']) { const r = createVM(V).run(s, { sealed: ['x'] }); if (!r.ok) fail(`봉인이 지나침: ${s} ${JSON.stringify(r.error)}`); }
  { const r = createVM(V).run('int *a = p; int *b = q;', { maxPtrDecl: 1 }); if (r.ok || r.error.kind !== 'limit' || r.steps.length) fail('포인터 개수 제한'); }
  { const r = createVM(V).run('int *a = p, b = 3; b = 4;', { maxPtrDecl: 1 }); if (!r.ok) fail(`제한이 지나침 ${JSON.stringify(r.error)}`); }
  for (const s of ['', '가나다', '***', '"', 'x = 99999999999;', '((((', 'int', 'int *', ';;;;', '\u0000']) createVM(V).run(s, {});
  console.log(bad ? `실패 ${bad}` : `통과: gcc 대조 ${want.length}개, 거절 ${rej.length}개`);
} finally { rmSync(dir, { recursive: true, force: true }); }
process.exit(bad ? 1 : 0);
