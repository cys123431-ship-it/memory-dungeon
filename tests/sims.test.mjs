// 1장의 실행기: 숫자를 바꿔 가며 정답과 실제 실행 결과를 맞춰 보고, 틀린 조립은 반드시 틀리는지 본다
import assert from 'node:assert/strict';
import { STAGES } from '../app/js/ch01.js';
import { checkMax, runGrid, runMax } from '../app/js/sims.js';
const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1)); const right = (d) => d.options.find((o) => o.ok).text;
const last = (d, f = () => true) => d.play().frames.filter(f).at(-1);
for (let k = 0; k < 300; k += 1) for (const s of STAGES) {
  const d = s.make(r, 50);
  if (d.check) assert.ok(d.check(d.solution).ok, s.id);
  if (s.id === 'predict') { const e = d.play().end; assert.equal(`${d.scene.marks.find((m) => m.x === e.x && m.y === e.y).text} 칸`, right(d)); }
  if (s.id === 'pseudo') assert.equal(String(last(d).vars.total), right(d));
  if (s.id === 'bosstrace') assert.equal(String(last(d, (f) => f.pos === 2).vars.largest), right(d));
  if (s.id === 'flow') { const v = d.ask.match(/\d+/g).slice(0, 4).map(Number); assert.equal(v.reduce((a, b) => a + b) / 4 >= 60 ? '통과' : '탈락', right(d)); }
  if (s.id === 'repair') assert.equal(d.scene.rows.flatMap((x) => x.side || []).find((x) => x.id === last(d, (f) => /^a/.test(f.node)).node).text, right(d));
}
// 일곱 줄로 만들 수 있는 다섯 줄 이하의 모든 순서 가운데 통과하는 것은 모두 정말로 최대값을 구해야 한다
const pass = []; const go = (p) => { if (p.length && checkMax([24, 15, 47, 33], p).ok) pass.push(p); if (p.length < 5) for (let i = 0; i < 7; i += 1) if (!p.includes(i)) go([...p, i]); }; go([]);
for (const p of pass) for (let k = 0; k < 200; k += 1) { const l = Array.from({ length: r(1, 7) }, () => r(-9, 99)); assert.equal(runMax(l, p).out, Math.max(...l), `${p} / ${l}`); }
assert.ok(pass.some((p) => p.join() === '0,1,2,3,4'));
for (const [p, w] of [[[1, 2, 3, 4], 'largest가 비어'], [[0, 1, 2, 3], '출력하는 줄'], [[0, 2, 3, 4], 'item이 비어'], [[0, 1, 5, 3, 4], '가장 큰 수는'], [[0, 1, 3, 4], '가장 큰 수는'], [[3], 'item이 비어'], [[4], '비어 있다']]) { const x = checkMax([24, 15, 47, 33], p); assert.ok(!x.ok && x.msg.includes(w), `${p}: ${x.msg}`); }
assert.ok(runGrid({ w: 3, h: 1, start: { x: 0, y: 0, d: 0 }, goal: { x: 1, y: 0 } }, ['F', 'F', 'F']).msg.includes('3번째'));
console.log(`통과: 20문제 × 300번, 최대값 조립 중 맞는 것 ${pass.length}가지(${pass.join(' / ')})`);
