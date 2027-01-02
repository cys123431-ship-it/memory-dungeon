// 러스트 문제의 코드를 rustc로 컴파일해 실행하고 gdb로 따라간다. tools/build.mjs가 쓴다.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

// 오류 번호마다 무엇이 잘못됐는지 우리말로 알려 준다. 작은따옴표 안의 이름은 컴파일러가 알려 준 것이다
const name = (t) => t.match(/`([^`]+)`/)?.[1] || '';
const WHY = {
  E0382: (t, at) => `${at}에서 이미 주인이 바뀐 값을 다시 썼다: ${name(t)}`,
  E0384: (t, at) => `${at}에서 mut 없이 만든 변수의 값을 바꾸려고 했다: ${name(t)}`,
  E0596: (t, at) => `${at}에서 바꿀 수 없는 것을 바꾸려고 빌렸다: ${name(t)}`,
  E0594: (t, at) => `${at}에서 바꿀 수 없는 것에 새 값을 넣으려고 했다: ${name(t)}`,
  E0499: (t, at) => `${at}에서 같은 값을 바꿀 수 있는 참조로 동시에 두 번 빌렸다: ${name(t)}`,
  E0502: (t, at) => `${at}에서 읽는 참조와 바꿀 수 있는 참조를 동시에 빌렸다: ${name(t)}`,
  E0505: (t, at) => `${at}에서 아직 빌려 쓰는 값의 주인을 옮겼다: ${name(t)}`,
  E0506: (t, at) => `${at}에서 아직 빌려 쓰는 값을 바꾸려고 했다: ${name(t)}`,
  E0507: (t, at) => `${at}에서 빌린 것 안의 값을 꺼내 가지려고 했다: ${name(t)}`,
  E0381: (t, at) => `${at}에서 아직 값을 넣지 않은 변수를 썼다: ${name(t)}`,
  E0425: (t, at) => `${at}에 그 앞에서 만들지 않은 이름이 있다: ${name(t)}`,
  E0433: (t, at) => `${at}에서 어디에 있는지 알 수 없는 이름을 썼다: ${name(t)}`,
  E0412: (t, at) => `${at}에 없는 타입 이름이 있다: ${name(t)}`,
  E0308: (t, at) => `${at} 근처에서 필요한 타입과 실제 타입이 다르다.`,
  E0277: (t, at) => `${at}에서 그 타입이 할 수 없는 일을 시켰다.`,
  E0369: (t, at) => `${at}에서 그 타입에는 쓸 수 없는 연산자를 썼다.`,
  E0599: (t, at) => `${at}에서 그 타입에 없는 메서드나 이름을 불렀다: ${name(t)}`,
  E0061: (t, at) => `${at}에서 함수에 넘긴 값의 개수가 맞지 않는다.`,
  E0004: (t, at) => `${at}의 match가 나올 수 있는 경우를 모두 다루지 않았다.`,
  E0106: (t, at) => `${at}의 참조에 수명을 적어야 한다.`,
  E0373: (t, at) => `${at}의 클로저가 빌린 값보다 오래 살 수 있다: ${name(t)}`,
  E0597: (t, at) => `${at}에서 빌린 값이 참조보다 먼저 사라진다: ${name(t)}`,
  E0515: (t, at) => `${at}에서 함수가 끝나면 사라질 값의 참조를 돌려주려고 했다.`,
  E0282: (t, at) => `${at}의 타입을 컴파일러가 알아낼 수 없다.`,
  E0603: (t, at) => `${at}에서 공개하지 않은 것을 밖에서 썼다: ${name(t)}`,
  E0616: (t, at) => `${at}에서 공개하지 않은 필드를 밖에서 썼다: ${name(t)}`,
  E0046: (t, at) => `${at}에서 트레이트가 요구하는 것을 다 만들지 않았다: ${name(t)}`,
  E0368: (t, at) => `${at}에서 그 타입에는 쓸 수 없는 대입 연산자를 썼다.`,
  E0423: (t, at) => `${at}에서 값을 적어야 할 자리에 타입 이름을 적었다: ${name(t)}`,
  E0614: (t, at) => `${at}에서 참조가 아닌 값 앞에 *를 붙였다.`,
  E0600: (t, at) => `${at}에서 그 타입에는 쓸 수 없는 기호를 앞에 붙였다.`,
  E0608: (t, at) => `${at}에서 칸 번호로 읽을 수 없는 타입에 [ ]를 붙였다.`,
  E0610: (t, at) => `${at}에서 필드가 없는 타입에 점을 찍어 필드를 읽었다.`,
  E0609: (t, at) => `${at}에서 그 타입에 없는 필드를 읽었다: ${name(t)}`,
  E0560: (t, at) => `${at}에서 구조체에 없는 필드를 적었다.`,
  E0063: (t, at) => `${at}에서 구조체의 필드를 다 적지 않았다: ${name(t)}`,
  E0023: (t, at) => `${at}에서 꺼내려는 값의 개수가 실제와 다르다.`,
  E0026: (t, at) => `${at}에서 없는 필드를 꺼내려고 했다.`,
  E0027: (t, at) => `${at}에서 꺼내지 않은 필드가 남았다. 남은 것은 ..로 적어야 한다.`,
  E0005: (t, at) => `${at}의 패턴이 나올 수 있는 경우를 모두 다루지 않았다.`,
  E0107: (t, at) => `${at}에서 < > 안에 적은 것의 개수가 맞지 않는다.`,
  E0261: (t, at) => `${at}에서 먼저 선언하지 않은 수명 이름을 썼다: ${name(t)}`,
  E0621: (t, at) => `${at}에서 돌려주는 참조의 수명이 매개변수에 적은 것과 맞지 않는다.`,
  E0204: (t, at) => `${at}에서 Copy가 될 수 없는 것이 든 타입에 Copy를 붙였다.`,
  E0403: (t, at) => `${at}에서 같은 타입 이름을 두 번 적었다: ${name(t)}`,
  E0404: (t, at) => `${at}에서 트레이트가 아닌 것을 트레이트 자리에 썼다: ${name(t)}`,
  E0405: (t, at) => `${at}에 없는 트레이트 이름이 있다: ${name(t)}`,
  E0407: (t, at) => `${at}에서 트레이트에 없는 메서드를 만들었다.`,
  E0424: (t, at) => `${at}에서 self를 받지 않는 함수 안에 self를 썼다.`,
  E0428: (t, at) => `${at}에서 같은 이름을 두 번 만들었다: ${name(t)}`,
  E0432: (t, at) => `${at}에서 없는 것을 use로 가져오려고 했다.`,
  E0503: (t, at) => `${at}에서 바꿀 수 있는 참조로 빌려 준 값을 썼다: ${name(t)}`,
  E0521: (t, at) => `${at}에서 빌린 값이 함수 밖으로 나갈 수 있다.`,
  E0525: (t, at) => `${at}의 클로저가 잡은 값을 써 버려서 여러 번 부를 수 없다.`,
  E0070: (t, at) => `${at}에서 값을 넣을 수 없는 것에 값을 넣으려고 했다.`,
  E0072: (t, at) => `${at}의 타입이 자기 자신을 바로 담아서 크기를 정할 수 없다: ${name(t)}`,
  E0283: (t, at) => `${at}의 타입을 컴파일러가 하나로 정할 수 없다.`,
  E0604: (t, at) => `${at}에서 as로 바꿀 수 없는 타입이다.`,
  E0605: (t, at) => `${at}에서 as로 바꿀 수 없는 타입이다.`,
  E0606: (t, at) => `${at}에서 as로 바꿀 수 없는 타입이다.`,
  E0618: (t, at) => `${at}에서 함수가 아닌 것을 ( )로 불렀다: ${name(t)}`,
  E0689: (t, at) => `${at}에서 실수의 타입을 정하지 않고 메서드를 불렀다.`,
  E0716: (t, at) => `${at}에서 빌린 임시 값이 그 줄이 끝날 때 사라진다.`,
  E0746: (t, at) => `${at}의 반환 타입은 크기를 알 수 없다. Box나 impl이 필요하다.`,
  E0782: (t, at) => `${at}에서 트레이트를 타입 자리에 그대로 적었다. dyn이나 impl이 필요하다.`,
  E0573: (t, at) => `${at}에서 타입을 적어야 할 자리에 다른 것을 적었다: ${name(t)}`,
  E0777: (t, at) => `${at}의 derive 안에는 트레이트 이름을 따옴표 없이 적어야 한다.`,
  E0531: (t, at) => `${at}에서 값을 꺼낼 수 있는 모양의 이름이 아닌 것을 적었다: ${name(t)}`,
  E0532: (t, at) => `${at}에서 안에 값이 없는 것에서 값을 꺼내려고 했다: ${name(t)}`,
  E0053: (t, at) => `${at}의 메서드가 트레이트에 적은 모양과 다르다: ${name(t)}`,
  E0726: (t, at) => `${at}에서 수명을 적어야 하는 타입에 수명을 적지 않았다.`,
  E0411: (t, at) => `${at}에서 Self를 쓸 수 없는 자리에 Self를 썼다.`,
  E0049: (t, at) => `${at}의 메서드가 트레이트에 적은 모양과 다르다: ${name(t)}`,
  E0774: (t, at) => `${at}의 derive는 구조체나 열거형 바로 앞에만 적을 수 있다.`,
  E0391: (t, at) => `${at}의 이름이 자기 자신을 가리켜 뜻을 정할 수 없다: ${name(t)}`,
  E0585: (t, at) => `${at}의 문서 주석 바로 뒤에 설명할 것이 없다.`,
  unconditional_panic: (t, at) => `${at}은 실행하면 반드시 패닉이 난다는 것을 컴파일러가 알아냈다.`,
  overflowing_literals: (t, at) => `${at}의 수가 그 타입에 담을 수 있는 범위를 벗어난다.`,
  E0758: (t, at) => `${at}에서 시작한 주석이 끝나지 않았다.`,
  E0765: (t, at) => `${at}에서 시작한 큰따옴표가 닫히지 않았다.`,
  arithmetic_overflow: (t, at) => `${at}의 계산 결과가 그 타입에 담기지 않는다.`,
};
// 번호가 없는 오류는 대부분 문장을 읽는 단계에서 난다
const plain = (t, at) => (/^expected type, found/.test(t) ? `${at}에서 타입 이름이 와야 할 자리에 다른 것이 있다: ${name(t)}` : /^expected `;`, found|^expected `;`$/.test(t) ? `${at}의 문장이 ;으로 끝나지 않은 채 다음 문장이 시작되었다.`
  : /^expected expression, found/.test(t) ? `${at}에서 값이나 식이 와야 할 자리에 다른 것이 있다: ${name(t)}` : /^expected (pattern|identifier|parameter name), found/.test(t) ? `${at}에서 이름이 와야 할 자리에 다른 것이 있다: ${name(t)}` : /unknown format trait/.test(t) ? `${at}의 { } 안에 적은 출력 모양을 컴파일러가 알지 못한다.` : /cannot find macro/.test(t) ? `${at}에서 아직 만들지 않은 매크로를 불렀다: ${name(t)}` : /no rules expected|unexpected end of macro/.test(t) ? `${at}에 적은 것이 매크로의 어느 갈래와도 맞지 않는다.`
  : /positional argument|argument never used|unused formatting argument|arguments? in format|no argument named|there (is|are) .* argument/.test(t) ? `${at}에서 { }의 수나 그 안에 적은 번호, 이름이 뒤에 적은 값과 맞지 않는다.` : /^(expected|unexpected|missing|invalid|unmatched|mismatched|this file|cannot|leading|unterminated|found)/.test(t) ? `${at} 근처의 문장을 컴파일러가 읽을 수 없다. 낱말이나 기호의 자리가 맞지 않는다.` : /format argument must/.test(t) ? `${at}에서 출력할 모양을 큰따옴표로 적지 않았다.` : `${at} 근처의 문장을 컴파일러가 읽을 수 없다.`);
export const causeRust = (note, at) => (note.code ? WHY[note.code]?.(note.text, at) : plain(note.text, at)) || '';
// 패닉 안내에서 자주 나오는 것만 우리말로 덧붙인다
export const panicWhy = (text) => (/index out of bounds/.test(text) ? '없는 칸 번호를 읽었다.' : /divide by zero/.test(text) ? '0으로 나눴다.' : /with overflow/.test(text) ? '계산 결과가 그 타입에 담기지 않는다.'
  : /`Option::unwrap\(\)` on a `None`/.test(text) ? 'None에서 값을 꺼내려고 했다.' : /`Result::unwrap\(\)` on an `Err`/.test(text) ? 'Err에서 값을 꺼내려고 했다.' : /already (mutably )?borrowed/i.test(text) ? '이미 빌려 쓰는 RefCell을 또 빌렸다.' : '');

export function splitRust(code) {
  const files = []; let cur = { name: 'main.rs', lines: [], from: 1 }; files.push(cur);
  code.split('\n').forEach((l, i) => { const m = l.match(/^--- (\S+)$/); if (m) { cur = { name: m[1], lines: [], from: i + 2 }; files.push(cur); } else cur.lines.push(l); });
  return files.filter((f) => f.lines.join('').trim() || f.name !== 'main.rs').map((f) => {
    let text = f.lines.join('\n'); if (f.name === 'main.rs' && !/\bfn main\s*\(/.test(text)) text = `fn main() { ${text}\n}`; // 줄 번호가 밀리지 않게 첫 줄 앞에 붙인다
    return { name: f.name, text: `${text}\n`, shift: f.from - 1 };
  });
}
// 되풀이문과 클로저 안의 줄. 여기 말고는 같은 줄이 다시 나오면 gdb가 순서를 섞어 보여 준 것이다
function loops(text) {
  const inside = new Set(); const stack = []; let depth = 0;
  text.split('\n').forEach((l, i) => {
    const s = l.replace(/"(\\.|[^"\\])*"|\/\/.*$/g, ''); if (/\b(for|while|loop)\b.*\{\s*$|\|[^|]*\|\s*\{?\s*$|\|.*\|/.test(s)) stack.push({ d: depth, n: i + 1 }); if (stack.length) inside.add(i + 1);
    for (const c of s) { if (c === '{') depth += 1; if (c === '}') depth -= 1; } while (stack.length && depth <= stack.at(-1).d) stack.pop();
  });
  return inside;
}
export function rustRunner({ root, WORK, CACHE, sh, lane }) {
  let env; let rt; let sys; const TOOL = createHash('md5').update(readFileSync(join(root, 'tools/rt_rs.c'))).update(readFileSync(join(root, 'tools/trace_rs.py'))).digest('hex');
  const ready = () => {
    if (env) return; sys = execFileSync('rustc', ['--print', 'sysroot'], { encoding: 'utf8' }).trim();
    const host = execFileSync('rustc', ['-vV'], { encoding: 'utf8' }).match(/host: (\S+)/)[1]; if (!host.endsWith('gnu')) throw Error(`러스트 문제는 windows-gnu 툴체인으로 만든다. 지금은 ${host}`);
    rt = join(WORK, `rt-rs-${TOOL.slice(0, 8)}.o`); if (!existsSync(rt)) execFileSync('gcc', ['-c', '-w', join(root, 'tools/rt_rs.c'), '-o', rt]);
    const key = Object.keys(process.env).find((k) => k.toLowerCase() === 'path'); env = { ...process.env, RUST_BACKTRACE: '0', [key]: [process.env[key], join(sys, 'bin'), join(sys, 'lib/rustlib', host, 'lib')].join(delimiter) };
  };
  let seq = 0;
  return async function run(code, { input = '', trace, still, test, again } = {}) {
    const key = createHash('md5').update(JSON.stringify(['rust', TOOL, code, input, trace, still, test, again, 3])).digest('hex'); const file = join(CACHE, key);
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
    return lane(async () => {
      ready(); const dir = join(WORK, `w-${key.slice(0, 12)}-${process.pid}-${(seq += 1)}`); mkdirSync(dir, { recursive: true });
      try {
        const files = splitRust(code); for (const f of files) writeFileSync(join(dir, f.name), f.text); writeFileSync(join(dir, 'rt.in'), input);
        const base = ['--edition', '2021', '-A', 'warnings', '--error-format=json', ...(test ? ['--test'] : []), 'main.rs']; const o = { cwd: dir, env };
        // 대부분의 틀린 조립은 검사만 해도 걸러진다. 실행 파일은 통과한 것만 만든다
        let c = await sh('rustc', ['--emit=metadata', '-o', 'm.rmeta', ...base], o);
        if (!c.code) c = await sh('rustc', ['-g', '-C', 'prefer-dynamic', '-C', `link-arg=${rt}`, '-C', 'link-arg=-lkernel32', '-o', 'a.exe', ...base], o);
        const notes = c.err.split('\n').flatMap((l) => { try { const m = JSON.parse(l); return m.level === 'error' && m.spans?.length ? [m] : []; } catch { return []; } }).map((m) => {
          let s = m.spans.find((x) => x.is_primary) || m.spans[0]; const mine = (x) => files.some((f) => f.name === x.file_name.split(/[\\/]/).pop() && !/library|rustc/.test(x.file_name));
          while (!mine(s) && s.expansion?.span) s = { ...s.expansion.span, label: s.label }; // assert_eq! 같은 표준 매크로 안에서 난 오류는 그 매크로를 부른 줄로 옮긴다
          return { kind: 'error', line: s.line_start + (files.find((f) => f.name === s.file_name.split(/[\\/]/).pop())?.shift ?? 0), text: m.message, code: m.code?.code || '', label: m.code?.code === 'E0308' ? s.label || '' : '' };
        });
        let r;
        if (c.code) { if (!notes.length) throw Error(`rustc: ${c.err.slice(0, 900)}`); r = { kind: 'compile', notes, left: 0 }; } else {
          const e = await sh(join(dir, 'a.exe'), test ? ['--test-threads=1'] : [], { ...o, timeout: 4000 }); let out = existsSync(join(dir, 'rt.out')) ? readFileSync(join(dir, 'rt.out')).subarray(0, 4000).toString('utf8') : '';
          const p = out.match(/\n?thread '[^']*' (?:\(\d+\) )?panicked at (\S+?):(\d+):\d+:\n([\s\S]*?)\nnote: run with[^\n]*\n?/); if (p) out = out.replace(p[0], p.index ? '\n' : '');
          if (test) out = out.split('\n').filter((l) => /^test .* \.\.\. \w+/.test(l)).join('\n');
          r = { kind: e.code === 'time' ? 'time' : e.code && !test ? (p || e.code === 101 ? 'panic' : 'crash') : 'ok', out: out.replace(/\n+$/, ''), left: 0, bad: 0, notes: [] };
          if (p) { const f = files.find((x) => x.name === p[1].split(/[\\/]/).pop()); r.panic = { line: f ? Number(p[2]) + f.shift : 0, text: p[3] }; }
          const total = code.split('\n').length;
          if (trace && r.kind === 'ok' && (still || test)) r.frames = [{ line: total, stack: [], out: r.out }];
          else if (trace && r.kind === 'ok') {
            const py = join(sys, 'lib/rustlib/etc').replaceAll('\\', '/');
            const g = await sh('gdb', ['-q', '-batch', '-nx', '-iex', `python import sys; sys.path.insert(0, '${py}')`, '-iex', 'python import gdb_load_rust_pretty_printers', '-x', join(root, 'tools/trace_rs.py'), 'a.exe'], { ...o, timeout: 90000, env: { ...env, RT_FILES: files.map((f) => f.name).join(','), RT_CRATE: 'main' } });
            if (!existsSync(join(dir, 'trace.json'))) throw Error(`gdb: ${g.err.slice(0, 600)}\n${g.out.slice(-300)}`);
            const t = JSON.parse(readFileSync(join(dir, 'trace.json'), 'utf8')); const full = readFileSync(join(dir, 'rt.out')); if (t.err.length) r.odd = [...new Set(t.err)].slice(0, 3);
            const inside = Object.fromEntries(files.map((f) => [f.name, loops(f.text)])); const seen = []; const out2 = [];
            t.log.forEach(([f, l, , , depth, fn], i) => {
              const n = t.log[i + 1]; const line = l + files.find((x) => x.name === f).shift; seen.length = Math.min(seen.length, depth + 1); if (!seen[depth] || seen[depth].fn !== fn) seen[depth] = { fn, was: new Set(), last: 0 };
              const fr = { line, stack: (n || t.log[i])[2], out: full.subarray(0, n ? n[3] : full.length).toString('utf8') }; const s = seen[depth]; const prev = out2.at(-1);
              const flick = s.was.has(`${f}${l}`) && s.last !== l && !inside[f].has(l); s.was.add(`${f}${l}`); s.last = l;
              if (prev && prev.line === line && prev.depth === depth) Object.assign(prev, fr); else if (flick && prev) { prev.stack = fr.stack; prev.out = fr.out; } else out2.push({ ...fr, depth });
            });
            r.frames = out2.map(({ depth, ...x }) => x);
          }
        }
        writeFileSync(file, JSON.stringify(r)); return r;
      } finally { try { rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 60 }); } catch { /* 윈도우가 아직 잡고 있으면 다음에 지운다 */ } }
    });
  };
}
