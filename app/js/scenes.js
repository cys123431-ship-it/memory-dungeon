// 메모리 칸 자리에 그리는 그림: 골렘 방, 스위치, 도형 표, 순서도, 변수 칸, 수 목록
import { drawSprite } from './sprites.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
const PATHS = {
  round: 'M12 2 H88 A10 18 0 0 1 88 38 H12 A10 18 0 0 1 12 2 Z', box: 'M2 2 H98 V38 H2 Z',
  diamond: 'M50 1 L99 20 L50 39 L1 20 Z', slant: 'M10 2 H98 L90 38 H2 Z',
};
function shape(kind, text) {
  const n = el('div', `flow-node flow-${kind}`);
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 40'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', PATHS[kind]); svg.append(p);
  n.append(svg, el('span', '', text)); return n;
}
const sprite = (name, cls, label) => { const cv = document.createElement('canvas'); cv.className = cls; drawSprite(cv, name, 0, {}); cv.setAttribute('aria-label', label); return cv; };
const varCells = (vars) => {
  const box = el('div', 'scene-vars');
  for (const [name, value] of Object.entries(vars)) { const c = el('div', 'memory-cell'); c.append(el('span', 'cell-value', value === null ? '?' : String(value)), el('span', 'cell-name', name)); box.append(c); }
  return box;
};

// 구조체 안의 문자 배열은 한 글자씩 펼치면 너무 길어서 문자열 한 덩어리로 보인다
const asText = (v) => (v.a?.length && v.a.every((x) => x === '?') ? '?' : v.a?.length && v.a.every((x) => typeof x === 'string' && /^'(\\.|[^\\])'$/.test(x)) && v.a.includes("'\\0'") ? `"${v.a.slice(0, v.a.indexOf("'\\0'")).map((x) => x.slice(1, -1)).join('')}"` : v);
function valueNode(v) {
  if (typeof v === 'string') return el('span', v.startsWith('→') ? 'var-value to' : v === '옮겨 감' ? 'var-value gone' : 'var-value', v);
  const box = el('span', v.a ? 'var-cells' : 'var-fields');
  if (v.a) v.a.forEach((x, i) => { const c = el('span', 'var-cell'); c.append(el('small', '', String(i)), valueNode(x)); box.append(c); });
  else for (const [n, x] of v.s) { const c = el('span', 'var-field'); c.append(el('small', '', n), valueNode(asText(x))); box.append(c); }
  return box;
}

const DRAW = {
  grid(s, f) {
    const box = el('div', 'grid-scene'); box.style.setProperty('--cols', s.w); const bot = f?.bot || s.start;
    for (let y = 0; y < s.h; y += 1) for (let x = 0; x < s.w; x += 1) {
      const c = el('div', 'grid-cell');
      if (s.walls?.some(([a, b]) => a === x && b === y)) { c.classList.add('wall'); c.setAttribute('aria-label', '벽'); }
      const mark = s.marks?.find((m) => m.x === x && m.y === y); if (mark) c.append(el('span', 'grid-mark', mark.text));
      if (bot.x === x && bot.y === y) {
        c.classList.add('has-bot'); if (f?.bump) c.classList.add('bump');
        c.append(sprite('golem', f?.strike === 'hit' ? 'golem punch' : 'golem', '골렘'), el('span', `bot-dir dir-${bot.d}`));
        if (f?.strike === 'hit') c.append(el('strong', 'grid-hit', '퍽!'));
      }
      // 몬스터는 골렘이 멈춰야 하는 칸에 있다. 숨어 있던 몬스터는 맞을 때만 보인다
      const here = s.goal ? s.goal.x === x && s.goal.y === y && f?.strike !== 'done' : f?.strike === 'hit' && bot.x === x && bot.y === y;
      if (here) c.append(sprite(s.foe, `grid-foe${f?.strike === 'hit' ? ' hit' : ''}`, s.foeName));
      box.append(c);
    }
    return [box];
  },
  switch(s) {
    const box = el('div', 'switch-scene');
    [...s.bits].forEach((b, i) => { const k = el('button', b === '1' ? 'switch on' : 'switch'); k.type = 'button'; k.dataset.bit = i; k.setAttribute('aria-pressed', String(b === '1')); k.setAttribute('aria-label', `${i + 1}번째 스위치`); k.append(el('span', 'switch-knob'), el('strong', '', b), el('span', '', b === '1' ? '켜짐' : '꺼짐')); box.append(k); });
    return [box];
  },
  shapes(s) {
    const box = el('div', 'shape-table');
    for (const [kind, name, use] of s.rows) { const t = el('div', 'shape-use'); t.append(el('strong', '', name), el('span', '', use)); box.append(shape(kind, ''), t); }
    return [box];
  },
  flow(s, f) {
    const box = el('div', s.rows.some((r) => r.side) ? 'flow-scene has-side' : 'flow-scene');
    const put = (row) => { const n = shape(row.shape, row.text); n.dataset.node = row.id; if (f?.node === row.id) n.classList.add('now'); return n; };
    s.rows.forEach((row, i) => {
      if (i && !row.pair) box.append(el('span', 'flow-down', s.rows[i - 1].side ? '↓ 예' : '↓'));
      const line = el('div', 'flow-row');
      if (row.pair) for (const p of row.pair) { const c = el('div', 'flow-branch'); c.append(el('span', 'flow-down', `↓ ${p.label}`), put(p)); line.append(c); }
      else { line.append(put(row)); if (row.side) line.append(el('span', 'flow-side', `${row.side.label} →`), put(row.side)); }
      box.append(line);
    });
    const out = [box]; if (f?.note) out.push(el('p', 'scene-note', f.note)); return out;
  },
  vars(s, f) { return [varCells(f?.vars || s.vars)]; },
  // 프로그램이 도는 모습: 함수마다 한 층씩 쌓인 변수들과 화면 출력
  run(s, f) {
    const out = [];
    if (s.trouble && !f) { const t = el('div', 'trouble'); t.append(el('strong', '', s.trouble.title), el('pre', '', s.trouble.text)); out.push(t); }
    if (s.goal !== undefined && !f) { const g = el('div', 'console'); g.append(el('strong', '', '목표 출력'), el('pre', '', s.goal)); out.push(g); }
    if (s.input) { const g = el('div', 'console'); g.append(el('strong', '', '사용자가 입력하는 것'), el('pre', '', s.input)); out.push(g); }
    if (!f) return out;
    if (f.skip) { out.push(el('p', 'scene-note', `같은 일을 되풀이하는 ${f.skip}장면은 건너뛴다`)); return out; }
    const skip = el('button', 'skip secondary', '건너뛰기 ▶▶'); skip.type = 'button'; skip.dataset.skip = '1'; out.push(skip);
    const tower = el('div', 'tower');
    for (const [name, vars] of f.stack || []) {
      if (!vars.length && f.stack.length === 1) continue;
      const floor = el('div', 'floor'); floor.append(el('span', 'floor-name', name)); const room = el('div', 'floor-vars');
      for (const [n, v] of vars) { const box = el('div', 'var'); box.append(el('span', 'var-name', n), valueNode(v)); room.append(box); }
      floor.append(room); tower.prepend(floor);
    }
    if (tower.childElementCount) out.push(tower);
    const c = el('div', 'console'); c.append(el('strong', '', '화면'), el('pre', '', f.out || ' ')); out.push(c); return out;
  },
  list(s, f) {
    const box = el('div', 'list-scene');
    s.list.forEach((v, i) => box.append(el('div', f?.pos === i ? 'list-item now' : 'list-item', String(v))));
    return [box, varCells(f?.vars || s.vars)];
  },
};
export function renderScene(root, scene, frame) { root.replaceChildren(...DRAW[scene.type](scene, frame)); }
