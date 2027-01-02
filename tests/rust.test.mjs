// 러스트 단원: 코드나 보기에 나오는 문법, 메서드, 매크로, 기호가 그 문제까지의 설명에 먼저 나왔는지 본다.
// 단원을 차례로 배운다고 보고, 앞 단원 설명에 나온 것은 배운 것으로 친다. 힌트와 풀이는 치지 않는다.
//   node tests/rust.test.mjs [장…]   예: node tests/rust.test.mjs 4 5
import { existsSync } from 'node:fs';
import { TRACKS, countOf } from '../app/js/chapters.js';
import { checkText } from './text.mjs';
const WORDS = 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Box Option Some None Result Ok Err Rc Arc Cell RefCell Mutex RwLock Cow HashMap BTreeMap HashSet BTreeSet VecDeque BinaryHeap Default Debug Display Clone Copy PartialEq Eq PartialOrd Ord Hash From Into Iterator Deref DerefMut Drop Fn FnMut FnOnce Error'.split(' ');
const SIGNS = ['->', '=>', '::', '..=', '..', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '&&', '||', '#[', '#![', '//', '/*', '&mut ', '{:?}', '{:#?}', '\\n', '\\t', "'static", "'a", '%', 'r#"', '$(', '_ =>'];
const bad = []; const only = process.argv.slice(2).map(Number); let n = 0;
let told = '{ } ( ) ; , " + - * / if else while for return % == != <= >= && || // /* += -= *= /= %= \\n \\t'; // C에서 배웠고 러스트에서 뜻이 같은 것
for (const no of TRACKS[1].nos) {
  const k0 = no - 100; const look = !only.length || only.includes(k0); const file = new URL(`../app/js/data/r${String(k0).padStart(2, '0')}.js`, import.meta.url);
  if (!existsSync(file)) { if (countOf(no)) bad.push(`러스트 ${k0}장 자료가 없다`); else if (only.includes(k0)) bad.push(`러스트 ${k0}장을 아직 만들지 않았다`); continue; }
  const { default: d } = await import(file); if (look && countOf(no) !== d.stages.length) bad.push(`러스트 ${k0}장: chapters.js의 문제 수 ${countOf(no)}, 실제 ${d.stages.length}`);
  for (const s of d.stages) for (const v of s.list) {
    const at = (m) => look && bad.push(`러스트 ${k0}장 ${s.id}: ${m}`);
    n += 1; told += `\n${v.say}`; const code = [v.kind === 'fix' ? '' : v.code, v.fixedCode, v.pre, v.post, ...(v.blocks || []), ...(v.tokens || [])].filter(Boolean).join('\n');
    const bare = code.replace(/"(\\.|[^"\\])*"/g, '""').replace(/'(\\.|[^'\\])'/g, "' '").replace(/\/\/.*$/gm, '//'); const knows = (w) => new RegExp(`(?<![A-Za-z_])${w}(?![A-Za-z_])`).test(told);
    for (const w of WORDS) if (new RegExp(`\\b${w}\\b`).test(bare) && !knows(w)) at(`"${w}"를 설명하기 전에 썼다`);
    for (const w of SIGNS) if ((/^[{\\r]/.test(w) ? code : bare).includes(w) && !told.includes(w)) at(`"${w}"를 설명하기 전에 썼다`);
    for (const m of code.matchAll(/\{\w*:([^}?#]+)\}/g)) if (!/\{\w*:[<>^.\d]/.test(told)) at(`"${m[0]}" 모양을 설명하기 전에 썼다`);
    for (const [, f] of bare.matchAll(/\b([a-z_]\w*)!\s*[([{]/g)) if (!knows(f) && !bare.includes(`macro_rules! ${f}`)) at(`매크로 ${f}!를 설명하기 전에 썼다`);
    for (const [, f] of bare.matchAll(/(?:\.|::)([a-z_]\w*)(?:::<[^>]*>)?\s*\(/g)) if (!knows(f) && !new RegExp(`fn ${f}\\b`).test(bare)) at(`메서드 ${f}를 설명하기 전에 썼다`);
    checkText(v, at);
    for (const l of code.split('\n')) if ([...l].length > 46) at(`코드 줄이 길다(${[...l].length}자): ${l.trim()}`);
  }
}
if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); }
console.log(`통과: 러스트 문제 ${n}벌`);
