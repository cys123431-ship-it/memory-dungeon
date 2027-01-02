import { josa } from './josa.js';

// 1장에서 쓰는 작은 실행기들. 놓은 명령을 그대로 따라 하고, 한 걸음마다 화면에 보일 장면(frame)을 남긴다.
// 돌려주는 값: { ok, frames, msg }. msg는 틀렸을 때 무엇이 잘못됐는지 알려 주는 글.
const MOVE = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // 오른쪽, 아래, 왼쪽, 위

export function runGrid(grid, program) {
  let { x, y, d } = grid.start; const frames = []; let passed = false;
  const wall = (a, b) => a < 0 || b < 0 || a >= grid.w || b >= grid.h || (grid.walls || []).some(([p, q]) => p === a && q === b);
  for (let i = 0; i < program.length; i += 1) {
    const c = program[i];
    if (c === 'R') d = (d + 1) % 4;
    else if (c === 'L') d = (d + 3) % 4;
    else {
      const [nx, ny] = [x + MOVE[d][0], y + MOVE[d][1]];
      if (wall(nx, ny)) {
        frames.push({ line: i + 1, bot: { x, y, d }, bump: true });
        return { ok: false, frames, end: { x, y, d }, msg: `${i + 1}번째 명령 "앞으로"에서 벽에 부딪혔다. ${passed ? '몬스터가 있는 칸을 지나쳤으니 "앞으로"를 줄여라.' : '골렘은 앞이 막혔는지 스스로 살피지 않는다. 그 앞에서 방향을 돌려야 한다.'}` };
      }
      [x, y] = [nx, ny];
      if (grid.goal && x === grid.goal.x && y === grid.goal.y) passed = true;
    }
    frames.push({ line: i + 1, bot: { x, y, d } });
  }
  const ok = Boolean(grid.goal) && x === grid.goal.x && y === grid.goal.y;
  const miss = passed ? '몬스터가 있는 칸을 지나쳐 멈춰서 골렘이 치지 못했다. 그 칸에서 멈추도록 "앞으로"를 줄여라.' : '골렘이 멈춘 칸에 몬스터가 없어서 치지 못했다. 그 칸에서 몬스터까지 어느 쪽으로 몇 칸인지 세어 보고 명령을 고쳐라.';
  return { ok, frames, end: { x, y, d }, msg: ok ? '' : miss };
}

// 정해진 차례가 있는 일. why[i]는 i번째 일을 너무 일찍 했을 때 나오는 말
export function runSteps(count, why, program) {
  const frames = [];
  for (let i = 0; i < program.length; i += 1) {
    if (program[i] !== i) return { ok: false, frames, msg: `${i + 1}번째에 놓은 것은 아직 나올 차례가 아니다. ${why[program[i]]}` };
    frames.push({ line: i + 1 });
  }
  return program.length === count ? { ok: true, frames, msg: '' } : { ok: false, frames, msg: `여기까지는 맞다. 아직 놓지 않은 것이 ${count - program.length}개 있다.` };
}

// 가장 큰 수 찾기를 조립한 의사 코드를 실행한다
export const MAX_LINES = [
  'largest ← 첫 번째 수',
  '나머지 수를 하나씩 꺼내 item에 넣으며 되풀이',
  '    만약 item > largest 이면',
  '        largest ← item',
  'largest를 출력',
  '    만약 item < largest 이면',
  '        item ← largest',
];
export function runMax(list, program) {
  let largest = null; let item = null; let out = null; let msg = ''; const frames = [];
  const show = (line, pos) => frames.push({ line, pos, vars: { item, largest } });
  // 한 줄을 실행하고, '만약'이 거짓이면 다음 줄을 건너뛰라고 알린다
  const step = (c, line, pos) => {
    if (c === 0) largest = list[0];
    if (c === 2 || c === 5) {
      if (item === null) { msg = `${line}번째 줄에서 item을 비교하려는데 item이 비어 있다. 수를 꺼내며 되풀이하는 줄이 먼저 와야 한다.`; return false; }
      if (largest === null) { msg = `${line}번째 줄에서 largest와 비교하려는데 largest가 비어 있다. 비교하기 전에 첫 번째 수를 넣어 둬야 한다.`; return false; }
    }
    if (c === 3) { if (item === null) { msg = `${line}번째 줄에서 item을 쓰려는데 item이 비어 있다. 수를 꺼내며 되풀이하는 줄이 먼저 와야 한다.`; return false; } largest = item; }
    if (c === 6) { if (largest === null) { msg = `${line}번째 줄에서 largest를 쓰려는데 largest가 비어 있다. 맨 먼저 첫 번째 수를 largest에 넣어야 한다.`; return false; } item = largest; }
    if (c === 4) { if (largest === null) { msg = `${line}번째 줄에서 largest를 출력하려는데 비어 있다. 맨 먼저 첫 번째 수를 largest에 넣어야 한다.`; return false; } out = largest; }
    show(line, pos);
    return (c === 2 && !(item > largest)) || (c === 5 && !(item < largest)) ? 'skip' : true;
  };
  const block = (from, to, pos) => {
    for (let i = from; i < to; i += 1) { const r = step(program[i], i + 1, pos); if (r === false) return false; if (r === 'skip') i += 1; }
    return true;
  };
  const loop = program.indexOf(1);
  const end = loop < 0 ? program.length : (() => { const p = program.findIndex((c, i) => i > loop && (c === 4 || c === 0)); return p < 0 ? program.length : p; })();
  let fine = block(0, loop < 0 ? program.length : loop, 0);
  if (fine && loop >= 0) {
    for (let k = 1; fine && k < list.length; k += 1) { item = list[k]; show(loop + 1, k); fine = block(loop + 1, end, k); }
    if (fine) fine = block(end, program.length, list.length - 1);
  }
  const max = Math.max(...list);
  if (fine && out === null) msg = '출력하는 줄이 없어서 답을 알 수 없다. 마지막에 largest를 출력하는 줄을 놓아라.';
  else if (fine && out !== max) msg = `출력한 답은 ${out}인데 가장 큰 수는 ${max}이다. 실행하는 동안 largest가 언제 바뀌었는지 보고 고쳐라.`;
  return { ok: fine && out === max, out, frames, msg };
}
export function checkMax(list, program) {
  const first = runMax(list, program); if (!first.ok) return first;
  for (const other of [[3, 9, 5], [9, 5, 3], [3, 5, 9], [5, 3, 9, 1]]) {
    const r = runMax(other, program);
    if (!r.ok) return { ok: false, frames: first.frames, msg: `이번 수에서는 우연히 맞았지만 ${other.slice(0, -1).join(', ')}, ${josa(other.at(-1), '을')} 넣으면 틀린다. 어떤 수가 와도 맞아야 한다.` };
  }
  return first;
}
