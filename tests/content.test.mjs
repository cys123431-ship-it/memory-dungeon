// content에서 만든 단원들: 코드나 보기에 나오는 문법, 함수, 기호가 그 문제까지의 설명에 먼저 나왔는지 본다.
// 단원을 차례로 배운다고 보고, 앞 단원 설명에 나온 것은 배운 것으로 친다. 힌트와 풀이는 치지 않는다.
//   node tests/content.test.mjs [단원…]
import { existsSync } from 'node:fs';
import { COUNT } from '../app/js/chapters.js';
import * as ch11 from '../app/js/ch11.js';
const WORDS = ['int', 'char', 'double', 'float', 'short', 'long', 'unsigned', 'void', 'const', 'static', 'extern', 'if', 'else', 'switch', 'case', 'break', 'default', 'while', 'do', 'for', 'continue', 'goto', 'return', 'struct', 'union', 'enum', 'typedef', 'sizeof', 'NULL', 'EOF', 'FILE', 'main', 'argc', 'argv', 'size_t', 'volatile', 'register'];
const SIGNS = ['#include', '#define', '#ifdef', '#ifndef', '#endif', '#if', '#else', '->', '++', '--', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>', '\\n', '\\t', '\\0', '\\\\', '\\"', '%d', '%f', '%c', '%s', '%u', '%zu', '%lld', '%p', '%x', '//', '/*'];
const bad = []; const only = process.argv.slice(2).map(Number); let told = '#include int main void return printf ; "'; let n = 0;
for (let no = 2; no <= 17; no += 1) {
  if (no === 11) { told += ch11.STAGES.map((s) => s.make((a) => a, 50).say).join('\n'); continue; }
  const file = new URL(`../app/js/data/ch${String(no).padStart(2, '0')}.js`, import.meta.url); if (!existsSync(file)) { if (COUNT[no - 1]) bad.push(`${no}장 자료가 없다`); continue; }
  const { default: d } = await import(file); const look = !only.length || only.includes(no); const at = (s, m) => look && bad.push(`${no}장 ${s.id}: ${m}`);
  if (look && COUNT[no - 1] !== d.stages.length) bad.push(`${no}장: chapters.js의 문제 수 ${COUNT[no - 1]}, 실제 ${d.stages.length}`);
  for (const s of d.stages) for (const [k, v] of s.list.entries()) {
    n += 1; told += `\n${v.say}`; const code = [v.kind === 'fix' ? '' : v.code, v.fixedCode, v.pre, v.post, ...(v.blocks || []), ...(v.tokens || [])].filter(Boolean).join('\n'); const bare = code.replace(/"(\\.|[^"\\])*"/g, '""');
    for (const w of WORDS) if (new RegExp(`\\b${w}\\b`).test(bare) && !new RegExp(`(?<![A-Za-z_])${w}(?![A-Za-z_])`).test(told)) at(s, `"${w}"를 설명하기 전에 썼다`);
    for (const w of SIGNS) if ((w.startsWith('%') || w.startsWith('\\') ? code : bare).includes(w) && !told.includes(w)) at(s, `"${w}"를 설명하기 전에 썼다`);
    for (const m of code.matchAll(/%(\.\d+|0?\d+)[a-z]+/g)) if (!/%(\.\d|0?\d)/.test(told) || (m[0].startsWith('%.') && !told.includes('%.')) || (m[0].startsWith('%0') && !/%0\d/.test(told))) at(s, `"${m[0]}" 모양을 설명하기 전에 썼다`);
    // 프로그램에서 만들지 않은 함수 = 라이브러리 함수
    for (const [, f] of bare.matchAll(/\b([a-z_]\w*)\s*\(/g)) if (!WORDS.includes(f) && !new RegExp(`\\b(int|void|double|char|float|long|struct \\w+|[A-Z]\\w*|FILE)\\s*\\*?\\s*${f}\\s*\\(|\\(\\*${f}|define ${f}`).test(bare) && !new RegExp(`(?<![A-Za-z_])${f}(?![A-Za-z_])`).test(told)) at(s, `함수 ${f}를 설명하기 전에 썼다`);
    const all = [v.say, v.ask, v.explain, ...(v.hints || []), ...(v.options || []).map((o) => o.text)].join('\n');
    if (/생각해 보자|살펴보자|알아보자/.test(all)) at(s, '설명 대신 생각해 보라고만 했다');
    { const m = all.match(/.{0,10}(?<![\w.])\d*([2459](은|을|이|과)|[013678](는|를|가|와))(?![가-힣])/); if (m) at(s, `숫자 뒤 조사: ${m[0]}`); }
    if (/\ufffd|필라|필도|핏도|필야|핏다|핏서/.test(all)) at(s, `깨진 글자: ${all.match(/.{0,8}(\ufffd|필라|필도|핏도|필야|핏다|핏서)/)[0]}`);
    if (/[\u4e00-\u9fff]/.test(all)) at(s, '한자가 있다'); if (/—|단순히/.test(all)) at(s, '줄표나 "단순히"가 있다');
    if (/(합니다|입니다|하세요|해요|습니다)/.test(all)) at(s, '말끝이 다르다'); if (/\*\*[가-힣]|`/.test(all)) at(s, '꾸밈 표시가 그대로 나온다');
    if (v.say.length < 90) at(s, `설명이 짧다(${v.say.length}자)`); if (v.say.length > 620) at(s, `설명이 길다(${v.say.length}자)`);
    // 답을 미리 말하지 않는다: 여러 글자 출력이 설명에 그대로 있으면 안 된다
    const right = v.options?.find((o) => o.ok)?.text; if (v.kind === 'choice' && right.length > 5 && v.say.includes(right)) at(s, `설명에 정답이 그대로 있다: ${right}`);
    if (v.kind === 'choice' && v.options.length >= 3 && v.options.every((o) => o.ok || o.text.length * 2 < right.length) && right.length > 30) at(s, '정답만 눈에 띄게 길다');
  }
}
if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); }
console.log(`통과: 만든 단원의 문제 ${n}벌`);
