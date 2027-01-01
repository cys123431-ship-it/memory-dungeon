// 안 가르친 것을 묻지 않는지 모든 단원에서 본다(docs/02-단원-만들기-규칙.md).
// 1) 문제에 필요한 문장 모양이 그 문제의 설명이나 앞 문제에서 먼저 나온다  2) 전문 낱말도 설명에 먼저 나온다
// 3) "생각해 보자"로 설명을 대신하지 않는다  4) 보기 문제의 정답은 하나, 보기는 둘 이상이고 겹치지 않는다
// 힌트는 눌러야 보이므로 가르친 것으로 치지 않는다.
import * as ch01 from '../app/js/ch01.js';
import * as ch11 from '../app/js/ch11.js';
const READY = { 1: ch01, 11: ch11 }; // 나머지 단원은 content.test.mjs가 본다
// 이름과 숫자를 지우고 모양만 남긴다: "*p = *p - 10;" → "*V = *V ~ E"
const forms = (text) => [...text.matchAll(/(int )?(\*?)[a-z_]\w* = ([^;\n]+);/g)].map(([, int = '', star, rhs]) => `${int}${star}V = ${rhs.trim().replace(/([*&]?)([a-z_]\w*|\d+)/g, (_, op) => (op ? `${op}V` : 'E')).replace(/ [-+/] /g, ' ~ ')}`);
const TERMS = ['프로그램', '기계어', '어셈블리 언어', '어셈블러', '고급 언어', '컴파일러', '컴파일', 'CPU', 'ARM', '인텔', 'UNIX', '운영 체제', '객체 지향', '메모리', '폰 노이만', '알고리즘', '순서도', '의사 코드', '마름모', '네모', '둥근 도형', '입력', '출력', '처리', '판단', '←', '>=', '<=', 'while', 'print', 'largest', 'item', '되풀이', '만약', '이식성', '포인터', '주소', 'NULL', '봉인', 'MOV'];
const bad = [];
for (const [no, { STAGES, CONCEPTS, CHAPTER, TITLES }] of Object.entries(READY)) {
  const lesson = (d) => d.say + (d.scene?.type === 'shapes' ? JSON.stringify(d.scene.rows) : ''); // 도형 표는 그림으로 된 설명이다
  const known = new Set(); let told = ''; const at = (i, s, m) => bad.push(`${no}장 ${i + 1}번(${s.id}): ${m}`);
  if (!CHAPTER.copy || !(TITLES?.length >= 3)) bad.push(`${no}장: 소개 글이나 칭호가 없다`);
  const used = new Set(STAGES.map((s) => s.concept)); for (const c of Object.keys(CONCEPTS)) if (!used.has(c)) bad.push(`${no}장: 카드 ${c}를 얻을 수 없다`);
  STAGES.forEach((s, i) => {
    for (const pick of [(a) => a, (a, b) => b, (a, b) => Math.floor((a + b) / 2)]) {
      const d = s.make(pick, 50);
      if (!CONCEPTS[s.concept]) at(i, s, '카드가 없다');
      if (/생각해 보자|살펴보자/.test(d.say)) at(i, s, '설명 대신 생각해 보라고만 했다');
      if (d.code !== undefined || d.solution !== undefined) {
        const need = typeof d.solution === 'string' && d.kind === 'write' ? d.solution : no === '11' ? d.code : '';
        forms(d.say).forEach((f) => known.add(f));
        for (const f of forms(need || '')) if (!known.has(f)) at(i, s, `"${f}" 모양을 먼저 보여 주지 않았다`);
      }
      const asked = [d.ask, d.code, ...(d.options || []).map((o) => o.text), ...(d.blocks || []), JSON.stringify(d.scene || '')].join('\n');
      for (const t of TERMS) if (asked.includes(t) && !(told + lesson(d)).includes(t)) at(i, s, `"${t}"를 먼저 설명하지 않았다`);
      if (d.options && (d.options.filter((o) => o.ok).length !== 1 || d.options.length < 2 || new Set(d.options.map((o) => o.text)).size !== d.options.length)) at(i, s, '보기가 잘못됐다');
      if (d.check && !d.check(d.solution).ok) at(i, s, '모범 답이 틀렸다고 나온다');
      if (['write', 'arrange', 'switch'].includes(d.kind) && !(d.hints?.length)) at(i, s, '힌트가 없다');
      if (no === '11') forms(`${d.code || ''}\n${d.solution || ''}`).forEach((f) => known.add(f));
    }
    told += lesson(s.make((a) => a, 50)) + lesson(s.make((a, b) => b, 50));
  });
}
if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); }
console.log(`통과: ${Object.entries(READY).map(([n, c]) => `${n}장 ${c.STAGES.length}문제`).join(', ')}`);
