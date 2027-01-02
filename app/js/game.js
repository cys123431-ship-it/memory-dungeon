import './webapp.js';
import { TRACKS, countOf, labelOf, load, saveKey, trackOf } from './chapters.js';
import { renderScene } from './scenes.js';
import { createVM } from './cvm.js';
import { drawSprite, spriteSize } from './sprites.js';

const CHAPTER_KEY = 'memdungeon-chapter';
// 소리는 모든 단원이 함께 쓰는 설정이다
const SOUND_KEY = 'memdungeon-sound';
// 어느 단원을 열지: 주소의 ?ch= → 마지막에 고른 단원 → 1장
function pickChapter() {
  const asked = Number(new URLSearchParams(location.search).get('ch'));
  let saved = 0;
  try {
    saved = Number(localStorage.getItem(CHAPTER_KEY));
  } catch {
    // 저장을 못 쓰는 브라우저에서는 1장부터 시작한다.
  }
  return [asked, saved].find((no) => countOf(no)) || 1;
}
const CHAPTER_NO = pickChapter();
const { CHAPTER, CONCEPTS, STAGES, TITLES } = await load(CHAPTER_NO);
const STORAGE_KEY = saveKey(CHAPTER_NO);
// 놓은 것을 고쳐서 다시 내는 문제. 틀려도 숫자를 바꾸지 않는다
const BUILD_KINDS = ['write', 'arrange', 'switch', 'fill'];
const FAST = new URLSearchParams(location.search).get('fast') === '1';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
const DAY = 86400000;
const INTERVALS = [1, 3, 7];
const PRE_EXECUTION_ERRORS = new Set([
  'syntax', 'undeclared', 'redeclare', 'type', 'sealed', 'limit',
]);
const NS = 'http://www.w3.org/2000/svg';

if (FAST) {
  document.documentElement.classList.add('fast');
}

const $ = (id) => document.getElementById(id);
const dom = {
  sections: [...document.querySelectorAll('[data-screen]')],
  titleStart: $('titleStart'),
  titleCards: $('titleCards'),
  reviewButton: $('reviewButton'),
  soundButton: $('soundButton'),
  titleNotice: $('titleNotice'),
  ownedTitles: $('ownedTitles'),
  battle: $('battle'),
  controls: $('controls'),
  progressText: $('progressText'),
  progressFill: $('progressFill'),
  hpText: $('hpText'),
  streakText: $('streakText'),
  stage: $('stage'),
  enemies: $('enemies'),
  stageEffects: $('stageEffects'),
  memory: $('memory'),
  scene: $('scene'),
  memoryCells: $('memoryCells'),
  memoryArrows: $('memoryArrows'),
  memoryStatus: $('memoryStatus'),
  sayText: $('sayText'),
  askText: $('askText'),
  battleNotice: $('battleNotice'),
  clearTime: $('clearTime'),
  clearFirst: $('clearFirst'),
  clearBest: $('clearBest'),
  clearCards: $('clearCards'),
  chestChoices: $('chestChoices'),
  chestResult: $('chestResult'),
  returnMonsters: $('returnMonsters'),
  cardsGrid: $('cardsGrid'),
};

function freshState() {
  return {
    stage: 0,
    hp: 50,
    firstTry: 0,
    judged: 0,
    streak: 0,
    best: 0,
    ms: 0,
    cards: [],
    titles: [],
    review: {},
    sound: true,
    cleared: false,
  };
}

function safeInteger(value, fallback = 0, maximum = Number.MAX_SAFE_INTEGER) {
  return Number.isInteger(value) && value >= 0
    ? Math.min(value, maximum)
    : fallback;
}

function localDay(date = new Date()) {
  const midnight = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  return Math.floor(midnight.getTime() / DAY);
}

let hasStoredRun = false;

function readState() {
  const clean = freshState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return clean;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('invalid save');
    }

    clean.stage = safeInteger(parsed.stage, 0, STAGES.length);
    clean.hp = Math.max(1, Math.min(50, safeInteger(parsed.hp, 50, 50)));
    clean.firstTry = safeInteger(parsed.firstTry, 0, STAGES.length);
    clean.judged = safeInteger(parsed.judged, 0, STAGES.length);
    clean.streak = safeInteger(parsed.streak);
    clean.best = safeInteger(parsed.best);
    clean.ms = safeInteger(parsed.ms);
    clean.cleared = parsed.cleared === true;

    if (Array.isArray(parsed.cards)) {
      clean.cards = [...new Set(parsed.cards.filter((id) => CONCEPTS[id]))];
    }
    if (Array.isArray(parsed.titles)) {
      clean.titles = [...new Set(parsed.titles.filter((title) => TITLES.includes(title)))];
    }
    if (parsed.review && typeof parsed.review === 'object' && !Array.isArray(parsed.review)) {
      for (const stage of STAGES) {
        const item = parsed.review[stage.id];
        if (!item || typeof item !== 'object') {
          continue;
        }
        if (Number.isInteger(item.step) && item.step >= 0 && item.step < INTERVALS.length
          && Number.isInteger(item.due)) {
          clean.review[stage.id] = {
            step: item.step,
            due: item.due,
          };
        }
      }
    }
    hasStoredRun = true;
    return clean;
  } catch {
    hasStoredRun = false;
    return clean;
  }
}

let state = readState();
try {
  state.sound = localStorage.getItem(SOUND_KEY) !== 'off';
} catch {
  // 저장을 못 쓰면 소리를 켠 채로 시작한다
}

const runtime = {
  screen: 'title',
  token: 0,
  busy: false,
  moving: false,
  stage: null,
  data: null,
  vm: null,
  baseVM: null,
  viewCells: [],
  attempts: 0,
  hintUsed: false,
  hintsShown: 0,
  editorValue: '',
  selected: null,
  selectedText: '',
  enemyMax: new Map(),
  enemyNodes: new Map(),
  deadEnemies: new Set(),
  cellNodes: new Map(),
  review: null,
  floorActive: false,
  clockStart: null,
  runCards: [],
  missedConcepts: new Set(),
  cardAwarded: false,
  clearPending: false,
  chestTaken: false,
  frame: 0,
  victoryCount: 0,
};

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      stage: state.stage,
      hp: state.hp,
      firstTry: state.firstTry,
      judged: state.judged,
      streak: state.streak,
      best: state.best,
      ms: state.ms,
      cards: state.cards,
      titles: state.titles,
      review: state.review,
      cleared: state.cleared,
    }));
    hasStoredRun = true;
  } catch {
    // 저장이 불가능한 환경에서도 게임은 계속된다.
  }
}

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, FAST ? Math.min(ms, 20) : ms);
  });
}

function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== '') {
    node.textContent = text;
  }
  return node;
}

function makeButton(text, action = '', className = '') {
  const node = element('button', className, text);
  node.type = 'button';
  if (action) {
    node.dataset.act = action;
  }
  return node;
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomInt(a, b) {
  return Math.floor(Math.random() * (b - a + 1)) + a;
}

function snap4(value) {
  return Math.round(value / 4) * 4;
}

function currentStreak() {
  return runtime.review ? runtime.review.streak : state.streak;
}

function currentHP() {
  return runtime.review ? runtime.review.hp : state.hp;
}

function changeHP(delta) {
  if (runtime.review) {
    runtime.review.hp = delta < 0
      ? Math.max(1, runtime.review.hp + delta)
      : Math.min(50, runtime.review.hp + delta);
  } else {
    state.hp = delta < 0
      ? Math.max(1, state.hp + delta)
      : Math.min(50, state.hp + delta);
  }
}

function resetStreak() {
  if (runtime.review) {
    runtime.review.streak = 0;
  } else {
    state.streak = 0;
  }
}

function increaseStreak() {
  if (runtime.review) {
    runtime.review.streak += 1;
    return;
  }
  state.streak += 1;
  state.best = Math.max(state.best, state.streak);
}

function dueReviews() {
  const today = localDay();
  return STAGES.filter((stage) => {
    const item = state.review[stage.id];
    return item && item.due <= today;
  });
}

function isContinueAvailable() {
  return hasStoredRun && !state.cleared && state.stage < STAGES.length;
}

function showScreen(name) {
  if (runtime.screen !== name) {
    runtime.token += 1;
  }
  runtime.screen = name;
  runtime.busy = false;
  runtime.moving = false;

  for (const section of dom.sections) {
    section.hidden = section.dataset.screen !== name;
  }
  dom.stageEffects.replaceChildren();
  syncHistory();
}

// 폰의 뒤로 단추: 제목이 아닌 화면에서는 제목으로 돌아가고, 제목에서는 앱을 나간다.
// 제목을 떠날 때 방문 기록을 한 칸 쌓고, 화면의 단추로 돌아오면 그 칸을 도로 뺀다
let leaving = false;
function syncHistory() {
  const inside = history.state?.inside === true;
  if (leaving) {
    return;
  }
  if (runtime.screen !== 'title' && !inside) {
    history.pushState({ inside: true }, '');
  } else if (runtime.screen === 'title' && inside) {
    leaving = true;
    history.back();
  }
}
window.addEventListener('popstate', () => {
  if (leaving) {
    leaving = false;
    syncHistory();
  } else if (runtime.screen !== 'title') {
    enterTitle();
  }
});

// 화면을 끄거나 다른 앱을 쓰는 동안은 걸린 시간에 넣지 않는다
document.addEventListener('visibilitychange', () => {
  if (!runtime.floorActive) {
    return;
  }
  if (document.hidden) {
    checkpointTime();
    runtime.clockStart = null;
    saveState();
  } else {
    runtime.clockStart = Date.now();
  }
});

function checkpointTime() {
  if (!runtime.floorActive || runtime.clockStart === null) {
    return;
  }
  const now = Date.now();
  state.ms += Math.max(0, now - runtime.clockStart);
  runtime.clockStart = now;
}

function setupCanvas(canvas, name, scale = 2) {
  const size = spriteSize(name);
  canvas.width = size.w;
  canvas.height = size.h;
  canvas.style.width = `${size.w * scale}px`;
  canvas.style.height = `${size.h * scale}px`;
  canvas.dataset.sprite = name;
  canvas.dataset.scale = String(scale);
  drawSprite(canvas, name, 0, { flash: false });
}

function drawActors() {
  const now = Date.now();
  const canvases = document.querySelectorAll('canvas[data-sprite]');
  for (const canvas of canvases) {
    const name = canvas.dataset.sprite;
    if (name === 'chest') {
      continue;
    }
    const flashUntil = Number(canvas.dataset.flashUntil || 0);
    const flash = flashUntil > now;
    const frame = REDUCED.matches ? 0 : runtime.frame;
    drawSprite(canvas, name, frame, { flash });
    if (flashUntil && flashUntil <= now) {
      delete canvas.dataset.flashUntil;
    }
  }
}

function flashCanvas(canvas, duration = 480) {
  if (!canvas) {
    return;
  }
  canvas.dataset.flashUntil = String(Date.now() + (FAST ? 20 : duration));
  drawActors();
}

setupCanvas($('titleHero'), ...CHAPTER.art[0]);
setupCanvas($('titleBoss'), ...CHAPTER.art[1]);
setupCanvas($('battleHero'), ...CHAPTER.fighter);

setInterval(() => {
  runtime.frame = runtime.frame === 0 ? 1 : 0;
  drawActors();
}, FAST ? 100 : 520);

let audioContext = null;

function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {});
    }
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) {
    return;
  }
  try {
    audioContext = new AudioCtor();
  } catch {
    audioContext = null;
  }
}

document.addEventListener('pointerdown', ensureAudio, { capture: true });

function tone(frequency, start, duration, volume = 0.035) {
  if (!audioContext) {
    return;
  }
  try {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.linearRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  } catch {
    // 오디오 연출 실패는 게임 진행에 영향을 주지 않는다.
  }
}

function playSound(kind) {
  if (!state.sound || !audioContext) {
    return;
  }
  try {
    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {});
    }
    const now = audioContext.currentTime;
    if (kind === 'ok') {
      tone(660, now, 0.08);
      tone(880, now + 0.08, 0.12);
    } else if (kind === 'no') {
      tone(180, now, 0.14);
      tone(120, now + 0.1, 0.16);
    } else if (kind === 'hit') {
      tone(440, now, 0.06, 0.025);
    } else if (kind === 'clear') {
      tone(440, now, 0.1);
      tone(660, now + 0.1, 0.1);
      tone(880, now + 0.2, 0.2);
    }
  } catch {
    // AudioContext가 없어도 오류 없이 진행한다.
  }
}

function renderTitle() {
  $('titleCopy').textContent = CHAPTER.copy;
  $('clearTitle').textContent = `${CHAPTER.title} 정복!`;
  $('chapterLabel').textContent = `메모리 던전 · ${labelOf(CHAPTER_NO)}`;
  $('titleName').textContent = CHAPTER.title;
  dom.titleStart.replaceChildren();

  if (isContinueAvailable()) {
    dom.titleStart.append(
      makeButton('이어하기', 'continue'),
      makeButton('처음부터', 'restart', 'secondary'),
    );
  } else {
    dom.titleStart.append(makeButton('시작', 'start'));
  }

  const cardCount = state.cards.length;
  dom.titleCards.textContent = `카드 도감 ${cardCount}/${Object.keys(CONCEPTS).length}`;

  const reviews = dueReviews();
  dom.reviewButton.hidden = reviews.length === 0;
  dom.reviewButton.textContent = `돌아온 몬스터 ${reviews.length}마리`;
  dom.soundButton.textContent = state.sound ? '소리 켬' : '소리 끔';
  dom.soundButton.setAttribute('aria-pressed', String(state.sound));

  dom.ownedTitles.replaceChildren();
  for (const title of state.titles) {
    dom.ownedTitles.append(element('span', 'title-chip', title));
  }
}

function enterTitle(message = '') {
  if (runtime.floorActive) {
    checkpointTime();
  }
  runtime.floorActive = false;
  runtime.clockStart = null;
  runtime.review = null;
  runtime.token += 1;
  runtime.busy = false;
  runtime.moving = false;
  saveState();
  showScreen('title');
  dom.titleNotice.textContent = message;
  renderTitle();
  drawActors();
}

function resetRun() {
  state.stage = 0;
  state.hp = 50;
  state.firstTry = 0;
  state.judged = 0;
  state.streak = 0;
  state.best = 0;
  state.ms = 0;
  state.cleared = false;
  runtime.runCards = [];
  runtime.missedConcepts = new Set();
  runtime.review = null;
}

function beginFloor(restart = false) {
  if (restart) {
    resetRun();
  }
  runtime.review = null;
  runtime.floorActive = true;
  runtime.clockStart = Date.now();
  state.cleared = false;
  if (state.stage >= STAGES.length) {
    state.stage = 0;
  }
  saveState();
  openProblem();
}

function beginReview() {
  const reviews = dueReviews();
  if (!reviews.length) {
    renderTitle();
    return;
  }
  runtime.floorActive = false;
  runtime.clockStart = null;
  runtime.review = {
    ids: reviews.map((stage) => stage.id),
    index: 0,
    hp: 50,
    streak: 0,
  };
  openProblem();
}

function currentStage() {
  if (runtime.review) {
    const id = runtime.review.ids[runtime.review.index];
    return STAGES.find((stage) => stage.id === id);
  }
  return STAGES[state.stage];
}

// 긴 줄이 꺾이지 않게, 가장 긴 줄이 들어갈 만큼 글자를 줄인다
const fitCode = (pre, code) => pre.style.setProperty('--cols', Math.max(...String(code).split('\n').map((line) => line.length)) + 2);

function buildCode(code) {
  const pre = element('pre', 'code');
  pre.setAttribute('aria-label', '실행 코드');
  const lines = String(code).split('\n');
  fitCode(pre, code);
  lines.forEach((line, index) => {
    const row = element('span', 'code-line');
    row.dataset.line = String(index + 1);
    row.append(
      element('span', 'line-number', `${index + 1}`),
      document.createTextNode(` ${line || ' '}`),
    );
    pre.append(row);
  });
  return pre;
}

function highlightLine(line) {
  document.querySelectorAll('.code-line').forEach((row) => {
    row.classList.toggle('active', Number(row.dataset.line) === Number(line));
  });
}

function cellByName(cells, name) {
  return cells.find((cell) => cell.name === name);
}

function formatValue(cell, value = cell?.value) {
  if (value === null || value === undefined) {
    return '?';
  }
  if (cell?.type === 'int*' && Number(value) === 0) {
    return 'NULL';
  }
  return String(value);
}

function renderMemory(cells, reads = [], writes = []) {
  runtime.viewCells = cells;
  runtime.cellNodes = new Map();
  dom.memoryCells.replaceChildren();
  dom.memoryArrows.replaceChildren();

  const readAddresses = new Set(reads.map(Number));
  const writeAddresses = new Set(writes.map((write) => Number(write.addr)));
  const selectable = runtime.data?.kind === 'tap' && !runtime.busy && !runtime.moving;

  cells.forEach((cell) => {
    const node = document.createElement(selectable ? 'button' : 'div');
    node.className = 'memory-cell';
    if (cell.type === 'int*') {
      node.classList.add('pointer');
    }
    if (runtime.selected === cell.name) {
      node.classList.add('selected');
    }
    if (readAddresses.has(Number(cell.addr))) {
      node.classList.add('cell-read');
    }
    if (writeAddresses.has(Number(cell.addr))) {
      node.classList.add('cell-write');
    }
    node.dataset.cell = cell.name;
    node.dataset.addr = String(cell.addr);
    if (selectable) {
      node.type = 'button';
      node.setAttribute('aria-label', `${cell.name} 칸 선택`);
    }

    const address = element('span', 'cell-address', String(cell.addr));
    const value = element('span', 'cell-value', formatValue(cell));
    const name = element('span', 'cell-name');
    name.append(document.createTextNode(cell.name));
    if (runtime.data?.sealed?.includes(cell.name)) {
      const lock = element('span', 'cell-lock', '🔒');
      lock.setAttribute('aria-label', '봉인됨');
      name.append(lock);
    }
    node.append(address, value, name);
    runtime.cellNodes.set(cell.name, node);
    dom.memoryCells.append(node);
  });

  requestAnimationFrame(drawMemoryArrows);
}

function drawMemoryArrows() {
  if (runtime.screen !== 'battle' || !runtime.viewCells.length) {
    return;
  }

  const svg = dom.memoryArrows;
  svg.replaceChildren();
  const memoryRect = dom.memory.getBoundingClientRect();
  const width = Math.max(dom.memory.clientWidth, 1);
  const height = Math.max(dom.memory.clientHeight, 1);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  let pointerIndex = 0;
  for (const cell of runtime.viewCells) {
    if (cell.type !== 'int*' || cell.value === null || Number(cell.value) === 0) {
      continue;
    }
    const target = runtime.viewCells.find((candidate) => (
      Number(candidate.addr) === Number(cell.value) && candidate.name !== cell.name
    ));
    if (!target) {
      continue;
    }
    const sourceNode = runtime.cellNodes.get(cell.name);
    const targetNode = runtime.cellNodes.get(target.name);
    if (!sourceNode || !targetNode) {
      continue;
    }

    const sourceRect = sourceNode.getBoundingClientRect();
    const targetRect = targetNode.getBoundingClientRect();
    const middle = (rect) => snap4(rect.left - memoryRect.left + rect.width / 2);
    const shift = [0, 16, -16][pointerIndex % 3];
    const sx = middle(sourceRect) + shift;
    const sy = snap4(sourceRect.top - memoryRect.top);
    const tx = middle(targetRect) + shift;
    const fromBelow = targetRect.bottom <= sourceRect.top;
    const ty = snap4((fromBelow ? targetRect.bottom : targetRect.top) - memoryRect.top);
    const lane = sy - (fromBelow ? 8 : 16 + (pointerIndex % 2) * 8);
    const back = fromBelow ? 8 : -8;

    const line = document.createElementNS(NS, 'path');
    line.setAttribute('class', 'arrow-line');
    line.setAttribute('d', `M ${sx} ${sy} V ${lane} H ${tx} V ${ty + back}`);
    line.dataset.from = cell.name;
    line.dataset.to = target.name;
    const head = document.createElementNS(NS, 'path');
    head.setAttribute('class', 'arrow-head');
    head.setAttribute('d', `M ${tx - 8} ${ty + back} H ${tx + 8} L ${tx} ${ty} Z`);
    svg.append(line, head);
    pointerIndex += 1;
  }
}

window.addEventListener('resize', () => requestAnimationFrame(drawMemoryArrows));

if ('ResizeObserver' in window) {
  const memoryObserver = new ResizeObserver(() => {
    requestAnimationFrame(drawMemoryArrows);
  });
  memoryObserver.observe(dom.memoryCells);
}

function renderHeader() {
  const total = runtime.review ? runtime.review.ids.length : STAGES.length;
  const current = runtime.review ? runtime.review.index : state.stage;
  dom.progressText.textContent = `${current + 1} / ${total}`;
  dom.progressFill.style.width = `${Math.min(100, ((current + 1) / total) * 100)}%`;
  // 마지막 보스는 이야기 속 체력(my_hp 3)을 그대로 보여 준다
  const storyHP = runtime.stage?.id === 'boss3' ? cellByName(runtime.viewCells, 'my_hp')?.value : null;
  dom.hpText.textContent = `체력 ${storyHP ?? currentHP()}`;
  const streak = currentStreak();
  dom.streakText.hidden = streak < 2;
  dom.streakText.textContent = `${streak}연속`;
}

function buildEnemies() {
  dom.enemies.replaceChildren();
  dom.stageEffects.replaceChildren();
  runtime.enemyNodes = new Map();
  runtime.deadEnemies = new Set();

  for (const enemy of runtime.stage.enemies) {
    const node = element('div', 'enemy');
    node.dataset.enemy = enemy.v;
    const name = element('div', 'enemy-name', enemy.name);
    const health = element('div', 'enemy-health');
    const fill = element('div', 'enemy-health-fill');
    health.append(fill);
    const value = element('span', 'enemy-hp-value');
    const canvas = document.createElement('canvas');
    canvas.className = 'enemy-sprite';
    setupCanvas(canvas, enemy.sprite, 3);
    node.append(name, health, value, canvas);
    dom.enemies.append(node);
    runtime.enemyNodes.set(enemy.v, { node, canvas, fill, value, enemy });
  }
  updateEnemies(runtime.viewCells, [], runtime.viewCells);
}

function updateEnemies(cells, writes = [], previousCells = cells) {
  const written = new Set(writes.map((write) => write.name));
  for (const enemy of runtime.stage.enemies) {
    const entry = runtime.enemyNodes.get(enemy.v);
    const cell = cellByName(cells, enemy.v);
    const previous = cellByName(previousCells, enemy.v);
    if (!entry || !cell) {
      continue;
    }

    const hp = Math.max(0, Number(cell.value) || 0);
    const maximum = Math.max(1, runtime.enemyMax.get(enemy.v) || hp || 1);
    entry.fill.style.width = `${Math.max(0, Math.min(100, (hp / maximum) * 100))}%`;
    entry.value.textContent = `${hp}`;

    if (written.has(enemy.v) && previous && Number(previous.value) !== Number(cell.value)) {
      const difference = Number(previous.value) - Number(cell.value);
      enemyHit(enemy.v, entry, difference);
    }

    if (hp <= 0 && !runtime.deadEnemies.has(enemy.v)) {
      runtime.deadEnemies.add(enemy.v);
      entry.node.classList.add('dying');
      const token = runtime.token;
      setTimeout(() => {
        if (token === runtime.token && runtime.deadEnemies.has(enemy.v)) {
          entry.node.style.visibility = 'hidden';
        }
      }, FAST ? 20 : 480);
    }
  }
}

function enemyHit(variable, entry, difference) {
  flashCanvas(entry.canvas, 320);
  entry.node.classList.remove('flash');
  void entry.node.offsetWidth;
  entry.node.classList.add('flash');
  shootArrow(entry.node);
  playSound('hit');

  if (difference > 0) {
    const stageRect = dom.stage.getBoundingClientRect();
    const targetRect = entry.node.getBoundingClientRect();
    const damage = element('div', 'damage-float', `-${difference}`);
    damage.style.left = `${snap4(targetRect.left - stageRect.left + targetRect.width / 2)}px`;
    damage.style.top = `${snap4(targetRect.top - stageRect.top)}px`;
    dom.stageEffects.append(damage);
    setTimeout(() => damage.remove(), FAST ? 20 : 560);
  }
}

function shootArrow(target) {
  const hero = $('battleHero');
  const stageRect = dom.stage.getBoundingClientRect();
  const heroRect = hero.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const sx = snap4(heroRect.left - stageRect.left + heroRect.width * 0.75);
  const sy = snap4(heroRect.top - stageRect.top + heroRect.height / 2);
  const tx = snap4(targetRect.left - stageRect.left + targetRect.width / 2);
  const ty = snap4(targetRect.top - stageRect.top + targetRect.height / 2);
  if (CHAPTER.fighter[0] !== 'hero') {
    // 활이 없는 단원에서는 직접 달려가 친다
    hero.style.setProperty('--dx', `${snap4(targetRect.left - heroRect.right + 12)}px`);
    hero.classList.remove('charge');
    void hero.offsetWidth;
    hero.classList.add('charge');
    setTimeout(() => hero.classList.remove('charge'), FAST ? 20 : 640);
    return;
  }
  const arrow = element('div', 'arrow-projectile');
  arrow.style.left = `${sx}px`;
  arrow.style.top = `${sy}px`;
  arrow.style.setProperty('--dx', `${snap4(tx - sx)}px`);
  arrow.style.setProperty('--dy', `${snap4(ty - sy)}px`);
  dom.stageEffects.append(arrow);
  setTimeout(() => arrow.remove(), FAST ? 20 : 400);
}

function turnHero() {
  const hero = $('battleHero');
  hero.classList.remove('turn');
  void hero.offsetWidth;
  hero.classList.add('turn');
  setTimeout(() => hero.classList.remove('turn'), FAST ? 20 : 280);
}

function fatalEffect() {
  dom.battle.classList.remove('shake');
  void dom.battle.offsetWidth;
  dom.battle.classList.add('shake');
  flashCanvas($('battleHero'), 720);
  setTimeout(() => dom.battle.classList.remove('shake'), FAST ? 20 : 360);
}

function playVictory() {
  const kind = runtime.victoryCount % 4;
  runtime.victoryCount += 1;
  const victory = element('div', `victory victory-v${kind}`);
  victory.setAttribute('aria-hidden', 'true');

  if (kind === 1) {
    const offsets = [
      [-40, -32], [-24, -48], [0, -40], [32, -48],
      [48, -16], [32, 16], [-32, 24], [-48, -8],
    ];
    for (const [x, y] of offsets) {
      const spark = element('i', 'victory-spark');
      spark.style.setProperty('--tx', `${x}px`);
      spark.style.setProperty('--ty', `${y}px`);
      victory.append(spark);
    }
  } else if (kind === 3) {
    for (const letter of ['정', '답', '!', '◆']) {
      victory.append(element('span', '', letter));
    }
  } else {
    victory.textContent = kind === 0 ? '◆ 정답 ◆' : '정답!';
  }

  dom.stageEffects.append(victory);
  setTimeout(() => victory.remove(), FAST ? 20 : 760);
}

function announce(message) {
  if (runtime.screen === 'battle') {
    dom.battleNotice.textContent = message;
  } else {
    dom.titleNotice.textContent = message;
  }
}

function awardCard() {
  if (runtime.cardAwarded || !runtime.stage) {
    return;
  }
  runtime.cardAwarded = true;
  const id = runtime.stage.concept;
  const concept = CONCEPTS[id];
  if (!concept) {
    return;
  }
  if (!runtime.runCards.includes(id)) {
    runtime.runCards.push(id);
  }
  if (!state.cards.includes(id)) {
    state.cards.push(id);
    saveState();
    return concept.name;
  }
  return '';
}

function markForReview() {
  if (!runtime.stage) {
    return;
  }
  state.review[runtime.stage.id] = {
    step: 0,
    due: localDay() + INTERVALS[0],
  };
  runtime.missedConcepts.add(runtime.stage.concept);
  saveState();
}

function finishReviewProblem(firstAttempt) {
  if (!runtime.review || !runtime.stage) {
    return;
  }
  const id = runtime.stage.id;
  if (!firstAttempt || runtime.hintUsed) {
    state.review[id] = { step: 0, due: localDay() + 1 };
    saveState();
    return;
  }

  const old = state.review[id] || { step: 0 };
  const nextStep = old.step + 1;
  if (nextStep >= INTERVALS.length) {
    delete state.review[id];
  } else {
    state.review[id] = {
      step: nextStep,
      due: localDay() + INTERVALS[nextStep],
    };
  }
  saveState();
}

// 이미 채점한 문제에 나갔다가 돌아와도 첫 시도로 다시 세지 않는다
function markJudged() {
  if (runtime.review) {
    return true;
  }
  const fresh = state.judged <= state.stage;
  state.judged = Math.max(state.judged, state.stage + 1);
  return fresh;
}

function registerSuccess(attemptIsFirst) {
  const firstAttempt = markJudged() && attemptIsFirst;
  if (firstAttempt) {
    changeHP(2);
    if (!runtime.review) {
      state.firstTry += 1;
    }
    if (!runtime.hintUsed) {
      increaseStreak();
    }
  }
  if (runtime.review) {
    finishReviewProblem(firstAttempt);
  }
  runtime.newCard = awardCard();
  renderHeader();
  saveState();
  playSound('ok');
}

function registerWrong() {
  markJudged();
  runtime.attempts += 1;
  changeHP(-5);
  resetStreak();
  markForReview();
  renderHeader();
  saveState();
  playSound('no');
}

function buildWriteKeys() {
  const names = runtime.vm.cells.map((cell) => cell.name);
  // 포인터를 직접 만드는 문제에서는 새 이름으로 쓸 p 단추를 준다
  if (!runtime.vm.cells.some((cell) => cell.type === 'int*')) {
    names.push('p');
  }
  const tokens = [
    '*', '&', '=', ';', '(', ')', '+', '-', '/',
    ...names,
    'int',
    ...'0123456789',
  ];
  const wrap = element('div', 'write-keys');
  wrap.setAttribute('aria-label', '글자 입력');

  for (const token of tokens) {
    const key = makeButton(token, '', token.length > 3 ? 'key wide' : 'key');
    key.dataset.key = token;
    key.setAttribute('aria-label', `${token} 입력`);
    wrap.append(key);
  }

  const extras = [
    ['enter', '⏎', '줄 바꿈'],
    ['back', '⌫', '한 글자 지우기'],
    ['space', '␣', '띄어쓰기'],
  ];
  for (const [keyName, label, aria] of extras) {
    const key = makeButton(label, '', 'key');
    key.dataset.key = keyName;
    key.setAttribute('aria-label', aria);
    wrap.append(key);
  }
  return wrap;
}

function renderHints(container) {
  const hints = runtime.data.hints || [];
  container.replaceChildren();
  for (let i = 0; i < runtime.hintsShown; i += 1) {
    container.append(element('p', '', hints[i]));
  }
}

function renderWriteControls(errorMessage = '') {
  const data = runtime.data;
  const source = runtime.editorValue || data.starter || '';
  const wrap = element('div', 'write-controls');

  const keys = buildWriteKeys();
  const textarea = document.createElement('textarea');
  textarea.id = 'writeInput';
  textarea.className = 'write-editor';
  textarea.rows = data.lines || 1;
  textarea.spellcheck = false;
  textarea.setAttribute('spellcheck', 'false');
  // 폰 키보드는 '키보드' 단추를 눌렀을 때만 올라온다
  textarea.setAttribute('inputmode', 'none');
  textarea.setAttribute('autocapitalize', 'off');
  textarea.setAttribute('autocomplete', 'off');
  textarea.setAttribute('autocorrect', 'off');
  textarea.setAttribute('aria-label', 'C 코드 입력');
  textarea.value = source;

  const message = element('div', 'write-message', errorMessage);
  message.id = 'writeMessage';
  message.setAttribute('role', 'status');

  const hints = element('div', 'hint-list');
  hints.id = 'hintList';
  if (!runtime.hintsShown) {
    hints.hidden = true;
  }
  renderHints(hints);

  const actions = element('div', 'action-row');
  const run = makeButton('실행 ▶', 'run');
  const hint = makeButton('힌트', 'hint', 'secondary');
  if (runtime.hintsShown >= (data.hints || []).length) {
    hint.disabled = true;
  }
  const keyboard = makeButton('키보드', 'keyboard', 'secondary');
  keyboard.setAttribute('aria-pressed', 'false');
  actions.append(run, hint, keyboard);
  if (runtime.answerShown) {
    wrap.append(buildAnswerView());
  }
  wrap.append(textarea, message, actions, hints, keys);
  dom.controls.replaceChildren(wrap);
}

function renderChoiceControls() {
  const wrap = element('div', 'choice-controls');
  // 질문에 그대로 나온 식(&slime_hp, *p)은 코드 상자로 또 보여 주지 않는다
  if (runtime.data.code && !runtime.data.ask.includes(runtime.data.code.replace(';', ''))) {
    wrap.append(element('p', 'label code-label', runtime.data.codeLabel || '실행할 코드'));
    wrap.append(buildCode(runtime.data.code));
  }
  const options = element('div', 'options');
  const mixed = shuffle(runtime.data.options);
  mixed.forEach((option) => {
    const button = makeButton(option.text, '', option.text.includes('\n') ? 'option lines' : 'option');
    button.dataset.opt = String(runtime.data.options.indexOf(option));
    button._option = option;
    options.append(button);
  });
  wrap.append(options);
  dom.controls.replaceChildren(wrap);
}

function renderTapControls() {
  const wrap = element('div', 'tap-controls');
  wrap.append(element('p', 'label code-label', '실행할 코드'));
  wrap.append(buildCode(runtime.data.code));
  // 메모리 칸을 직접 눌러도 되지만, 선지로도 보여 준다
  const options = element('div', 'options');
  for (const cell of runtime.viewCells) {
    const button = makeButton(`${cell.name} (${cell.addr}번 칸)`, '', 'option');
    button.dataset.cell = cell.name;
    options.append(button);
  }
  wrap.append(options);
  dom.controls.replaceChildren(wrap);
}

function renderControls() {
  if (runtime.data.kind === 'arrange') {
    renderArrangeControls();
  } else if (runtime.data.kind === 'fill') {
    renderFillControls();
  } else if (runtime.data.kind === 'fix') {
    renderFixControls();
  } else if (runtime.data.kind === 'switch') {
    renderSwitchControls();
  } else if (runtime.data.kind === 'write') {
    renderWriteControls();
  } else if (runtime.data.kind === 'choice') {
    renderChoiceControls();
  } else {
    renderTapControls();
  }
}

function openProblem(options = {}) {
  dom.battle.classList.remove('running');
  runtime.skip = false;
  runtime.token += 1;
  runtime.busy = false;
  runtime.moving = false;
  runtime.stage = currentStage();
  if (!runtime.stage) {
    enterTitle();
    return;
  }

  runtime.data = runtime.stage.make(randomInt, currentHP());
  // 메모리를 쓰지 않는 문제에서는 적의 체력만 칸 하나로 둔다
  runtime.plain = !runtime.data.vars;
  runtime.program = [];
  runtime.bits = runtime.data.scene?.bits || '';
  runtime.vm = createVM(runtime.data.vars || [{ name: 'foe', type: 'int', value: runtime.data.foeHp || (runtime.stage.boss ? 90 : 30) }]);
  runtime.baseVM = runtime.vm.clone();
  runtime.viewCells = runtime.vm.cells;
  runtime.attempts = options.preserveAttempts || 0;
  runtime.hintUsed = false;
  runtime.hintsShown = 0;
  runtime.answerShown = false;
  runtime.editorValue = runtime.data.starter || '';
  runtime.selected = null;
  runtime.selectedText = '';
  runtime.cardAwarded = false;
  runtime.enemyMax = new Map();
  for (const enemy of runtime.stage.enemies) {
    const cell = cellByName(runtime.vm.cells, enemy.v);
    runtime.enemyMax.set(enemy.v, Math.max(0, Number(cell?.value) || 0));
  }

  showScreen('battle');
  dom.battle.scrollTop = 0;
  renderHeader();
  buildEnemies();
  renderMemory(runtime.viewCells);
  drawScene();
  dom.sayText.hidden = false;
  dom.sayText.replaceChildren(...runtime.data.say.split('\n').map((line) => element('span', 'say-line', glue(line))));
  dom.askText.textContent = runtime.data.ask;
  dom.battleNotice.textContent = '';
  dom.memoryStatus.textContent = runtime.stage.boss ? '보스전' : '';
  runtime.blockOrder = shuffle((runtime.data.blocks || runtime.data.tokens || []).map((_, i) => i));
  if (runtime.data.repeat) {
    runtime.blockOrder.sort((a, b) => a - b);
  }
  renderControls();
  drawActors();
  showMore();
}

// 글 속의 짧은 코드(int n = 3; p->hp ' ')가 줄 끝에서 쪼개지지 않게 묶는다
function glue(line) {
  return line.replace(/(?:int )?\*?[\w가-힣]+ = [^;]{1,16};/g, (code) => code.replaceAll(' ', '\u00a0').replaceAll('-', '-\u2060')).replace(/->/g, '\u2060-\u2060>\u2060').replace(/' '/g, "'\u00a0'");
}

// 설명이 길어 답 단추가 화면 아래에 있으면 아래에 더 있다고 알려 준다
function showMore() {
  const first = dom.controls.querySelector('button, textarea');
  $('moreButton').hidden = runtime.busy || dom.sayText.hidden || !first
    || first.getBoundingClientRect().top < dom.battle.clientHeight - 24;
}
dom.battle.addEventListener('scroll', showMore, { passive: true });
// 화면을 돌리거나 글이 다시 나뉘어 높이가 바뀌면 다시 잰다
const sizes = new ResizeObserver(showMore);
sizes.observe(dom.battle);
sizes.observe(dom.controls);
new MutationObserver(showMore).observe(dom.controls, { childList: true });
$('moreButton').addEventListener('click', () => {
  dom.askText.scrollIntoView({ block: 'start', behavior: REDUCED.matches ? 'auto' : 'smooth' });
});

function drawScene(frame) {
  const { scene } = runtime.data;
  const [foe] = runtime.stage.enemies;
  // 골렘 방에는 골렘과 몬스터가 모두 있으므로 위의 무대를 또 그리지 않는다
  dom.stage.hidden = scene?.type === 'grid';
  dom.memory.hidden = runtime.plain;
  dom.scene.hidden = !scene;
  // 명령을 놓는 동안 그림이 계속 보이게 위에 붙여 둔다
  dom.scene.classList.toggle('pinned', runtime.data.kind === 'arrange');
  if (scene) {
    renderScene(dom.scene, { ...scene, bits: runtime.bits, foe: foe.sprite, foeName: foe.name }, frame);
  }
}

// 장면을 차례로 보여 준다. 도중에 나가면 false
async function playFrames(frames) {
  const token = runtime.token;
  if (frames.length) {
    // 움직이는 그림과 실행 중인 줄이 함께 보이게 한다
    dom.sayText.hidden = true;
    dom.battle.scrollTop = 0;
  }
  const running = runtime.data.scene?.type === 'run' && frames.length > 0;
  dom.battle.classList.toggle('running', running);
  for (const frame of frames) {
    if (token !== runtime.token) {
      return false;
    }
    highlightLine(frame.line);
    drawScene(frame);
    if (frame.bump) {
      fatalEffect();
    }
    if (running) {
      document.querySelector('.code-line.active')?.scrollIntoView({ block: 'nearest' });
    }
    // 다 본 사람은 '건너뛰기'로 끝 장면으로 간다
    if (!runtime.skip) {
      await wait(frame.strike === 'hit' ? 1000 : running ? (frames.length > 16 ? 450 : 750) : frames.length > 12 ? 320 : 480);
    }
  }
  if (running) {
    await wait(runtime.skip ? 200 : 700);
    dom.battle.classList.remove('running');
    if (token === runtime.token) {
      dom.battle.scrollTop = 0;
    }
  }
  runtime.skip = false;
  return token === runtime.token;
}

// 맞히면 몬스터가 맞는다. 골렘 방에서는 골렘이 멈춘 그 칸에서 친다
function strikeFoe(frames = []) {
  if (runtime.data.scene?.type === 'grid') {
    const { bot } = frames.at(-1);
    return playFrames([{ bot, strike: 'hit' }, { bot, strike: 'done' }]);
  }
  const running = runtime.vm.clone();
  return playSteps({ vm: running, result: running.run(`foe = ${runtime.data.foeAfter || 0};`, {}) });
}

const fillCode = (ids) => runtime.data.code.replace(/@(\d)@/g, (_, k) => runtime.data.tokens[ids[k - 1]] ?? '____');
const programText = (ids) => [runtime.data.pre, ...ids.map((i) => runtime.data.blocks[i]), runtime.data.post].filter(Boolean).join('\n');

// 빈칸 채우기: 낱말을 누르면 첫 빈칸에 들어가고, 채운 칸을 누르면 빠진다
function renderFillControls() {
  const { code, tokens, hints } = runtime.data;
  const wrap = element('div', 'arrange-controls');
  if (runtime.answerShown) {
    wrap.append(buildAnswerView());
  }
  wrap.append(element('p', 'label code-label', '완성할 프로그램'));
  // 채운 칸이 하나도 없을 때만 단추 쓰는 법을 보여 준다
  if (!runtime.program.some((id) => id !== undefined)) {
    wrap.append(element('p', 'label', '아래에 있는 코드 조각을 누르면 번호가 가장 작은 빈칸에 들어가고, 채운 칸을 누르면 그 칸이 다시 비워진다.'));
  }
  const pre = element('pre', 'code');
  // 빈칸은 글자보다 넓으므로 그만큼 더 잡는다
  fitCode(pre, code.replace(/@(\d)@/g, (_, k) => '_'.repeat(Math.max(6, (tokens[runtime.program[k - 1]] || '').length + 3))));
  code.split('\n').forEach((line, i) => {
    const row = element('span', 'code-line');
    row.append(element('span', 'line-number', String(i + 1)), document.createTextNode(' '));
    for (const part of line.split(/(@\d@)/)) {
      const m = part.match(/^@(\d)@$/);
      if (!m) {
        row.append(document.createTextNode(part));
        continue;
      }
      const at = Number(m[1]) - 1;
      const id = runtime.program[at];
      const slot = makeButton(id === undefined ? `${at + 1}` : tokens[id], '', id === undefined ? 'slot' : 'slot full');
      slot.dataset.slot = String(at);
      slot.setAttribute('aria-label', id === undefined ? `${at + 1}번 빈칸` : `${at + 1}번 칸의 ${tokens[id]} 빼기`);
      row.append(slot);
    }
    pre.append(row);
  });
  const message = element('div', 'write-message');
  message.id = 'writeMessage';
  message.setAttribute('role', 'status');
  const palette = element('div', 'palette tokens');
  for (const id of runtime.blockOrder) {
    const block = makeButton(tokens[id], '', 'block');
    block.dataset.block = String(id);
    block.disabled = runtime.program.includes(id);
    palette.append(block);
  }
  wrap.append(pre, message, palette, buildActions(hints));
  dom.controls.replaceChildren(wrap);
}

// 잘못된 줄 찾기: 코드의 줄을 바로 누른다
function renderFixControls() {
  const wrap = element('div', 'choice-controls');
  wrap.append(element('p', 'label code-label', '고장 난 프로그램 (줄을 누르면 고른다)'));
  const pre = element('div', 'code fix-code');
  fitCode(pre, runtime.data.code);
  runtime.data.code.split('\n').forEach((line, i) => {
    const option = runtime.data.options.find((o) => o.at === i);
    const row = option ? makeButton('', '', 'code-line fix-line') : element('span', 'code-line');
    row.append(element('span', 'line-number', String(i + 1)), document.createTextNode(` ${line}`));
    if (option) {
      row.dataset.opt = String(i);
      row._option = option;
    }
    pre.append(row);
  });
  wrap.append(pre);
  dom.controls.replaceChildren(wrap);
}

const solutionText = () => {
  const { kind, solution, blocks } = runtime.data;
  if (kind === 'fill') {
    return fillCode(solution);
  }
  return kind === 'arrange' ? programText(solution) : solution;
};

function renderArrangeControls() {
  const { blocks, repeat, hints } = runtime.data;
  const wrap = element('div', 'arrange-controls');
  wrap.append(element('p', 'label code-label', repeat ? '내가 만든 프로그램' : '내가 놓은 순서'));
  const list = element('div', 'program');
  const { pre, post } = runtime.data;
  fitCode(list, [pre, post, ...blocks].filter(Boolean).join('\n'));
  const fixedRows = (text, from) => text.split('\n').forEach((line, i) => {
    const row = element('div', 'program-row fixed');
    row.append(element('span', 'line-number', String(from + i)), element('span', 'program-text', line));
    list.append(row);
  });
  const before = pre ? pre.split('\n').length : 0;
  if (pre) {
    fixedRows(pre, 1);
  }
  runtime.program.forEach((id, i) => {
    const row = makeButton('', '', 'program-row');
    row.dataset.remove = String(i);
    row.setAttribute('aria-label', `${i + 1}번째 줄 빼기: ${blocks[id].trim()}`);
    row.append(element('span', 'line-number', String(before + i + 1)), element('span', 'program-text', blocks[id]), element('span', 'program-x', '✕'));
    list.append(row);
  });
  if (!runtime.program.length) {
    const { outcomes, solution } = runtime.data;
    const spare = outcomes ? blocks.length - solution.length : 0;
    const guide = outcomes ? ` 아래에서 ${solution.length}줄을 골라 놓는다.${spare > 0 ? ` 쓰지 않는 줄이 ${spare}개 섞여 있다.` : ''} 놓은 줄을 누르면 빠진다.` : '';
    list.append(element('p', 'program-empty', `아래 단추를 누르면 여기에 한 줄씩 들어간다.${guide}`));
  }
  if (post) {
    fixedRows(post, before + runtime.program.length + 1);
  }
  const message = element('div', 'write-message');
  message.id = 'writeMessage';
  message.setAttribute('role', 'status');
  const palette = element('div', repeat ? 'palette repeat' : 'palette');
  for (const id of runtime.blockOrder) {
    const block = makeButton(blocks[id].trim(), '', 'block');
    block.dataset.block = String(id);
    block.disabled = !repeat && runtime.program.includes(id);
    palette.append(block);
  }
  wrap.append(list, message, palette, buildActions(hints));
  if (runtime.answerShown) {
    wrap.prepend(buildAnswerView());
  }
  dom.controls.replaceChildren(wrap);
}

function renderSwitchControls() {
  const wrap = element('div', 'arrange-controls');
  if (runtime.answerShown) {
    wrap.append(buildAnswerView());
  }
  wrap.append(buildActions(runtime.data.hints));
  dom.controls.replaceChildren(wrap);
}

function buildActions(hints = []) {
  const box = element('div');
  const list = element('div', 'hint-list');
  list.id = 'hintList';
  list.hidden = !runtime.hintsShown;
  renderHints(list);
  const actions = element('div', 'action-row');
  const hint = makeButton('힌트', 'hint', 'secondary');
  hint.disabled = runtime.hintsShown >= hints.length;
  actions.append(makeButton('실행 ▶', 'run'), hint);
  box.append(actions, list);
  return box;
}

function editProgram(change) {
  if (runtime.busy || !['arrange', 'fill'].includes(runtime.data?.kind)) {
    return;
  }
  if (runtime.data.kind === 'fill') {
    const slots = runtime.data.solution.length;
    if (change.add === undefined) {
      runtime.program[change.remove] = undefined;
    } else {
      const at = Array.from({ length: slots }, (_, i) => i).find((i) => runtime.program[i] === undefined);
      if (at === undefined) {
        $('writeMessage').textContent = '빈칸이 모두 찼다. 바꿀 칸을 눌러서 비운 다음 넣어라.';
        return;
      }
      runtime.program[at] = change.add;
    }
    renderFillControls();
    return;
  }
  if (change.add !== undefined) {
    if (runtime.program.length >= 12) {
      $('writeMessage').textContent = '열두 줄까지만 넣을 수 있다. 필요 없는 줄을 눌러서 뺀 다음 넣어라.';
      return;
    }
    runtime.program.push(change.add);
  } else {
    runtime.program.splice(change.remove, 1);
  }
  renderArrangeControls();
}

async function runBuild() {
  if (runtime.busy || runtime.moving) {
    return;
  }
  const { kind, blocks, check, explain } = runtime.data;
  if (kind === 'arrange' && !runtime.program.length) {
    $('writeMessage').textContent = '아직 아무것도 놓지 않았다. 아래 단추를 눌러 한 줄씩 넣어라.';
    return;
  }
  if (kind === 'fill' && runtime.data.solution.some((_, i) => runtime.program[i] === undefined)) {
    $('writeMessage').textContent = '아직 빈칸이 있다. 낱말 단추를 눌러 모두 채운 다음 실행해라.';
    return;
  }
  if (kind === 'arrange' && runtime.data.outcomes && runtime.program.length !== runtime.data.solution.length) {
    $('writeMessage').textContent = check(runtime.program).msg;
    return;
  }
  runtime.busy = true;
  const outcome = check(['arrange', 'fill'].includes(kind) ? [...runtime.program] : runtime.bits);
  const firstAttempt = runtime.attempts === 0;
  if (outcome.ok) {
    registerSuccess(firstAttempt);
  } else {
    registerWrong();
  }
  dom.controls.replaceChildren(...(kind === 'arrange' ? [buildCode(programText(runtime.program))] : kind === 'fill' ? [buildCode(fillCode(runtime.program))] : []));
  if (!await playFrames(outcome.frames)) {
    return;
  }
  if (outcome.ok) {
    if (!await strikeFoe(outcome.frames)) {
      return;
    }
    playVictory();
  }
  showResult({ ok: outcome.ok, title: outcome.ok ? CHAPTER.win : '아직 목표와 다르다', message: outcome.ok ? '' : outcome.msg, hint: !outcome.ok && runtime.data.outcomes ? runtime.data.hints[Math.min(runtime.attempts, runtime.data.hints.length) - 1] : '', mine: outcome.out, made: kind === 'fill' ? fillCode(runtime.program) : runtime.data.outcomes ? programText(runtime.program) : '', explain: outcome.ok ? explain : '' });
}

function disableChoices(chosenButton) {
  document.querySelectorAll('.option').forEach((button) => {
    button.disabled = true;
    button.classList.toggle('chosen', button === chosenButton);
  });
}

async function playSteps(execution) {
  const token = runtime.token;
  const steps = execution.result.steps || [];
  for (const step of steps) {
    if (token !== runtime.token) {
      return false;
    }
    const previous = runtime.viewCells;
    highlightLine(step.line);
    const cells = step.cells || previous;
    renderMemory(cells, step.reads || [], step.writes || []);
    updateEnemies(cells, step.writes || [], previous);
    renderHeader();

    const pointerChanged = (step.writes || []).some((write) => {
      const cell = cellByName(cells, write.name);
      return cell?.type === 'int*' || write.type === 'int*';
    });
    if (pointerChanged) {
      turnHero();
      requestAnimationFrame(drawMemoryArrows);
    }
    await wait(700);
  }
  return token === runtime.token;
}

function setResultButtons(panel, ok) {
  const actions = element('div', 'result-actions');
  if (ok) {
    actions.append(makeButton('다음', 'next'));
  } else if (BUILD_KINDS.includes(runtime.data.kind)) {
    actions.append(makeButton('다시', 'retry'));
    if (runtime.attempts >= 3) {
      actions.append(makeButton('정답 보기', 'show', 'secondary'));
    }
  } else {
    actions.append(makeButton('다시 풀기', 'retry'));
    if (runtime.attempts >= 2) {
      actions.append(makeButton('다음', 'next', 'secondary'));
    }
  }
  panel.append(actions);
}

function showResult(config) {
  const panel = element('section', 'result');
  panel.dataset.result = config.ok ? 'ok' : 'no';
  panel.setAttribute('aria-live', 'polite');

  const title = element('div', 'result-title', config.title || (config.ok ? CHAPTER.win : CHAPTER.lose));
  panel.append(title);

  if (runtime.selectedText) {
    panel.append(element('p', 'result-detail', `고른 답: ${runtime.selectedText}`));
  }
  if (config.message) {
    panel.append(element('p', '', glue(config.message)));
  }
  if (config.hint) {
    panel.append(element('p', 'result-hint', glue(config.hint)));
  }
  if (config.mine) {
    panel.append(element('p', 'result-code-label', '내 프로그램의 출력'), element('pre', 'console-text', config.mine));
  }
  if (config.made && !config.ok) {
    panel.append(element('p', 'result-code-label', '내가 만든 프로그램'), buildCode(config.made));
  }
  if (config.changes) {
    panel.append(element('p', 'result-detail', glue(config.changes)));
  }
  if (config.explain) {
    panel.append(element('p', 'result-detail', glue(config.explain)));
  }
  if (config.alternative) {
    panel.append(element('p', 'result-code-label', '다른 방법:'));
    panel.append(buildCode(config.alternative));
  }

  if (config.ok) {
    const card = runtime.newCard;
    runtime.newCard = '';
    if (card) {
      panel.append(element('p', 'result-card', `카드 획득: ${card}`));
    }
  }
  setResultButtons(panel, config.ok);
  // 결과와 단추가 한 화면에 보이게, 읽은 설명은 접는다. 다시 풀 때는 도로 나온다
  dom.sayText.hidden = true;
  dom.controls.replaceChildren(panel);
  // 설명이 길거나 그림이 커서 단추가 화면 밖이면 보일 만큼만 내린다
  panel.lastElementChild.scrollIntoView({ block: 'nearest' });
  runtime.busy = false;
  runtime.moving = false;
}

async function evaluateImmediate(ok, chosenText) {
  if (runtime.busy) {
    return;
  }
  runtime.busy = true;
  runtime.selectedText = chosenText;

  const firstAttempt = runtime.attempts === 0;

  if (ok) {
    registerSuccess(firstAttempt);
  } else {
    registerWrong();
  }

  if (runtime.plain) {
    const frames = runtime.data.play?.().frames || [];
    if (runtime.data.kind === 'fix') {
      if (!ok) {
        showResult({ ok, title: CHAPTER.lose, message: `그 줄은 고치지 않아도 된다. ${runtime.data.clue || ''}` });
        return;
      }
      dom.controls.replaceChildren(element('p', 'label code-label', '고친 프로그램'), buildCode(runtime.data.fixedCode));
    }
    if (!await playFrames(frames) || (ok && !await strikeFoe(frames))) {
      return;
    }
  } else {
    const running = runtime.vm.clone();
    if (!await playSteps({ vm: running, result: running.run(runtime.data.code, {}) })) {
      return;
    }
  }

  if (ok) {
    playVictory();
  }
  showResult({
    ok,
    title: ok ? CHAPTER.win : CHAPTER.lose,
    explain: runtime.data.explain,
  });
}

function chooseOption(button) {
  if (runtime.busy || runtime.moving || !['choice', 'fix'].includes(runtime.data.kind)) {
    return;
  }
  disableChoices(button);
  const option = button._option;
  evaluateImmediate(Boolean(option?.ok), (option?.text || button.textContent).trim());
}

function chooseCell(name) {
  if (runtime.busy || runtime.moving || runtime.data?.kind !== 'tap') {
    return;
  }
  runtime.selected = name;
  disableChoices([...dom.controls.querySelectorAll('.option')].find((b) => b.dataset.cell === name));
  renderMemory(runtime.viewCells);
  evaluateImmediate(name === runtime.data.answer, name);
}

function describeChanges(finalCells) {
  const changes = [];
  for (const cell of finalCells) {
    const before = cellByName(runtime.baseVM.cells, cell.name);
    const oldValue = before ? before.value : undefined;
    if (oldValue !== cell.value) {
      changes.push(`${cell.name} ${formatValue(before, oldValue)} → ${formatValue(cell)}`);
    }
  }
  if (!changes.length) {
    return '바뀐 칸이 없다.';
  }
  return `바뀐 칸: ${changes.join(', ')}`;
}

function orderIsCorrect(steps) {
  if (!runtime.data.order) {
    return true;
  }
  const firstWrite = new Map();
  for (const step of steps) {
    for (const write of step.writes || []) {
      if (!firstWrite.has(write.name)) {
        firstWrite.set(write.name, firstWrite.size);
      }
    }
  }
  const order = runtime.data.order;
  for (let i = 1; i < order.length; i += 1) {
    const previous = firstWrite.get(order[i - 1]);
    const current = firstWrite.get(order[i]);
    if (previous === undefined || current === undefined || previous >= current) {
      return false;
    }
  }
  return true;
}

function setPhoneKeyboard(open) {
  const textarea = $('writeInput');
  const button = dom.controls.querySelector('[data-act="keyboard"]');
  if (!textarea || !button) {
    return;
  }
  const { selectionStart, selectionEnd } = textarea;
  // 초점을 뗐다가 다시 줘야 폰이 바뀐 inputmode를 따른다
  textarea.blur();
  textarea.setAttribute('inputmode', open ? 'text' : 'none');
  textarea.focus({ preventScroll: !open });
  textarea.setSelectionRange(selectionStart, selectionEnd);
  button.textContent = open ? '키보드 닫기' : '키보드';
  button.setAttribute('aria-pressed', String(open));
}

function editorToken(key) {
  const textarea = $('writeInput');
  if (!textarea) {
    return;
  }
  if (textarea.getAttribute('inputmode') !== 'none') {
    setPhoneKeyboard(false);
  }
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  let insertion = key;

  if (key === 'enter') {
    insertion = '\n';
  } else if (key === 'space') {
    insertion = ' ';
  }

  if (key === 'back') {
    if (start !== end) {
      textarea.setRangeText('', start, end, 'end');
    } else if (start > 0) {
      textarea.setRangeText('', start - 1, start, 'end');
    }
  } else {
    textarea.setRangeText(insertion, start, end, 'end');
  }
  runtime.editorValue = textarea.value;
  textarea.focus({ preventScroll: true });
}

function revealHint() {
  if (runtime.busy || !BUILD_KINDS.includes(runtime.data?.kind)) {
    return;
  }
  const hints = runtime.data.hints || [];
  if (runtime.hintsShown >= hints.length) {
    return;
  }
  runtime.hintsShown += 1;
  runtime.hintUsed = true;
  markForReview();
  const list = $('hintList');
  if (list) {
    list.hidden = false;
    renderHints(list);
  }
  const hintButton = dom.controls.querySelector('[data-act="hint"]');
  if (hintButton && runtime.hintsShown >= hints.length) {
    hintButton.disabled = true;
  }
}

async function runWrite() {
  if (runtime.busy || runtime.moving || runtime.data?.kind !== 'write') {
    return;
  }
  const textarea = $('writeInput');
  const source = textarea ? textarea.value : runtime.editorValue;
  runtime.editorValue = source;
  const message = $('writeMessage');

  if (!source.trim()) {
    if (message) {
      message.textContent = '코드를 한 줄 써 보자.';
    }
    return;
  }

  runtime.busy = true;
  const running = runtime.vm.clone();
  const result = running.run(source, {
    sealed: runtime.data.sealed,
    maxPtrDecl: runtime.data.maxPtrDecl,
  });
  const error = result.error;

  if (error && PRE_EXECUTION_ERRORS.has(error.kind)) {
    runtime.busy = false;
    if (message) {
      message.textContent = `${error.line || 1}번째 줄: ${error.msg}`;
    }
    return;
  }

  const steps = result.steps || [];
  const firstAttempt = runtime.attempts === 0;
  const runtimeFailure = Boolean(error) || result.ok === false;
  const fatal = error && ['uninit', 'null', 'segfault'].includes(error.kind);
  let goalMet = false;
  let shieldBlocked = false;

  if (!runtimeFailure) {
    try {
      goalMet = Boolean(runtime.data.goal(
        (name) => running.get(name),
        (name) => runtime.baseVM.get(name),
      ));
      if (goalMet && !orderIsCorrect(steps)) {
        goalMet = false;
        shieldBlocked = true;
      }
    } catch {
      goalMet = false;
    }
  }

  const ok = !runtimeFailure && goalMet;
  if (ok) {
    registerSuccess(firstAttempt);
  } else {
    registerWrong();
  }

  dom.controls.replaceChildren(buildCode(source));
  const played = await playSteps({ vm: running, result });
  if (!played) {
    return;
  }

  if (fatal) {
    fatalEffect();
  }

  if (ok) {
    if (runtime.stage.id === 'boss3') {
      const bossEntry = runtime.enemyNodes.get('boss_hp');
      if (bossEntry) {
        bossEntry.node.style.visibility = 'visible';
        bossEntry.node.classList.remove('dying');
        bossEntry.node.classList.add('boss-collapse');
      }
    }
    playVictory();
    const normalize = (text) => String(text).replace(/\s+/g, '');
    const different = runtime.data.solution
      && normalize(source) !== normalize(runtime.data.solution);
    showResult({
      ok: true,
      title: '명중!',
      explain: runtime.data.explain,
      alternative: different ? runtime.data.solution : '',
    });
    return;
  }

  let title = '아직 목표와 다르다';
  let detail = '';
  if (fatal) {
    title = '프로그램이 멈췄다';
    detail = error.msg;
  } else if (runtimeFailure) {
    title = '프로그램이 멈췄다';
    detail = error?.msg || '실행을 끝내지 못했다.';
  } else if (shieldBlocked) {
    detail = '방패가 남아 있어서 공격이 튕겼다.';
  }

  showResult({
    ok: false,
    title,
    message: detail,
    changes: describeChanges(running.cells),
  });
}

function retryProblem() {
  if (runtime.moving) {
    return;
  }
  runtime.moving = true;
  runtime.busy = false;

  if (BUILD_KINDS.includes(runtime.data.kind)) {
    runtime.token += 1;
    runtime.vm = runtime.baseVM.clone();
    runtime.viewCells = runtime.vm.cells;
    runtime.selected = null;
    runtime.selectedText = '';
    runtime.cardAwarded = false;
    buildEnemies();
    renderMemory(runtime.viewCells);
    renderHeader();
    drawScene();
    dom.sayText.hidden = false;
    renderControls();
    runtime.moving = false;
    runtime.busy = false;
    drawActors();
    return;
  }

  openProblem({ preserveAttempts: runtime.attempts });
}

function nextProblem() {
  if (runtime.moving) {
    return;
  }
  runtime.moving = true;
  awardCard();

  if (runtime.review) {
    runtime.review.index += 1;
    if (runtime.review.index >= runtime.review.ids.length) {
      const message = '몬스터를 모두 물리쳤다';
      enterTitle(message);
      return;
    }
    openProblem();
    return;
  }

  state.stage += 1;
  saveState();
  if (state.stage >= STAGES.length) {
    enterClear();
  } else {
    openProblem();
  }
}

function buildAnswerView() {
  const view = element('div', 'answer-view');
  view.append(
    element('p', 'result-code-label', runtime.data.kind === 'write' ? '정답을 보고 직접 입력해 보자.' : '정답을 보고 직접 맞춰 보자.'),
    buildCode(solutionText()),
  );
  return view;
}

function showAnswer(button) {
  if (!runtime.data.solution || button.disabled) {
    return;
  }
  button.disabled = true;
  runtime.answerShown = true;
  const view = buildAnswerView();
  const panel = dom.controls.querySelector('.result');
  if (panel) {
    panel.insertBefore(view, panel.querySelector('.result-actions'));
  }
}

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function prepareChests() {
  runtime.chestTaken = false;
  dom.chestChoices.replaceChildren();
  dom.chestResult.textContent = '';
  const missing = shuffle(TITLES.filter((title) => !state.titles.includes(title)));

  for (let i = 0; i < 3; i += 1) {
    const button = makeButton('보물 상자', 'chest', 'chest-button');
    const canvas = document.createElement('canvas');
    setupCanvas(canvas, 'chest', 2);
    const label = element('span', '', `${i + 1}번`);
    button.prepend(canvas);
    button.append(label);
    if (missing.length) {
      button._title = missing[i % missing.length];
    } else {
      button._title = '';
    }
    dom.chestChoices.append(button);
  }
}

function chooseChest(button) {
  if (runtime.chestTaken) {
    return;
  }
  runtime.chestTaken = true;
  const all = [...dom.chestChoices.querySelectorAll('[data-act="chest"]')];
  for (const chest of all) {
    chest.disabled = true;
  }
  button.classList.add('open');
  const canvas = button.querySelector('canvas');
  if (canvas) {
    drawSprite(canvas, 'chest', 1, { flash: false });
  }

  if (button._title && !state.titles.includes(button._title)) {
    state.titles.push(button._title);
    dom.chestResult.textContent = `칭호 획득: ${button._title}`;
    saveState();
  } else {
    dom.chestResult.textContent = '모든 칭호를 이미 모았다.';
  }
  playSound('ok');
}

function enterClear() {
  checkpointTime();
  runtime.floorActive = false;
  runtime.clockStart = null;
  runtime.token += 1;
  state.stage = STAGES.length;
  state.cleared = true;
  saveState();
  showScreen('clear');

  dom.clearTime.textContent = formatTime(state.ms);
  dom.clearFirst.textContent = `${state.firstTry}/${STAGES.length}`;
  dom.clearBest.textContent = `${state.best}연속`;
  dom.clearCards.replaceChildren();

  if (!runtime.runCards.length) {
    dom.clearCards.append(element('span', '', '이번 층에서 새로 표시할 카드가 없다.'));
  } else {
    for (const id of runtime.runCards) {
      dom.clearCards.append(element('span', 'clear-card', CONCEPTS[id].name));
    }
  }

  const names = [...runtime.missedConcepts]
    .map((id) => CONCEPTS[id]?.name)
    .filter(Boolean);
  dom.returnMonsters.hidden = names.length === 0;
  dom.returnMonsters.textContent = names.length
    ? `내일 다시 나타날 몬스터: ${names.join(', ')}`
    : '';

  prepareChests();
  playSound('clear');
}

function renderCards() {
  dom.cardsGrid.replaceChildren();
  for (const [id, concept] of Object.entries(CONCEPTS)) {
    const unlocked = state.cards.includes(id);
    const card = makeButton('', '', 'concept-card');
    card.dataset.card = id;
    card.setAttribute('aria-pressed', 'false');
    if (!unlocked) {
      card.classList.add('locked');
      card.append(element('span', 'card-name', '???'));
    } else {
      const front = element('span', 'card-front');
      front.append(
        element('span', 'card-name', concept.name),
        element('span', 'card-code', concept.code),
      );
      const back = element('span', 'card-back', concept.back);
      back.hidden = true;
      card.append(front, back);
    }
    dom.cardsGrid.append(card);
  }
  $('cardsHint').textContent = `얻은 카드 ${state.cards.length}/${Object.keys(CONCEPTS).length} · 카드를 누르면 뒤집힌다.`;
}

function openCards() {
  runtime.token += 1;
  showScreen('cards');
  renderCards();
}

dom.titleStart.addEventListener('click', (event) => {
  const button = event.target.closest('[data-act]');
  if (!button) {
    return;
  }
  if (button.dataset.act === 'restart' && !confirm(`처음부터 다시 하면 ${state.stage + 1}번 문제까지 온 진도가 사라진다. 얻은 카드는 남는다. 처음부터 할까?`)) {
    return;
  }
  if (button.dataset.act === 'start' || button.dataset.act === 'restart') {
    beginFloor(true);
  } else if (button.dataset.act === 'continue') {
    beginFloor(false);
  }
});

dom.titleCards.addEventListener('click', openCards);

dom.reviewButton.addEventListener('click', beginReview);

dom.soundButton.addEventListener('click', () => {
  state.sound = !state.sound;
  try {
    localStorage.setItem(SOUND_KEY, state.sound ? 'on' : 'off');
  } catch {
    // 저장을 못 쓰면 이번에만 바뀐다
  }
  renderTitle();
  if (state.sound) {
    ensureAudio();
    playSound('ok');
  }
});

$('quitButton').addEventListener('click', () => {
  enterTitle();
});

document.querySelectorAll('[data-act="home"]').forEach((button) => {
  button.addEventListener('click', () => enterTitle());
});

dom.memoryCells.addEventListener('click', (event) => {
  const cell = event.target.closest('[data-cell]');
  if (cell) {
    chooseCell(cell.dataset.cell);
  }
});

// 코드를 고치기 시작하면 지난 오류 안내를 지운다
function clearWriteMessage() {
  const message = $('writeMessage');
  if (message) {
    message.textContent = '';
  }
}

dom.controls.addEventListener('input', clearWriteMessage);

dom.controls.addEventListener('pointerdown', (event) => {
  const key = event.target.closest('[data-key]');
  if (key) {
    event.preventDefault();
  }
});

dom.controls.addEventListener('click', (event) => {
  const option = event.target.closest('[data-opt]');
  if (option) {
    chooseOption(option);
    return;
  }

  const cell = event.target.closest('[data-cell]');
  if (cell) {
    chooseCell(cell.dataset.cell);
    return;
  }

  const slot = event.target.closest('[data-slot]');
  if (slot) {
    editProgram({ remove: Number(slot.dataset.slot) });
    return;
  }

  const block = event.target.closest('[data-block]');
  const row = event.target.closest('[data-remove]');
  if (block || row) {
    editProgram(block ? { add: Number(block.dataset.block) } : { remove: Number(row.dataset.remove) });
    return;
  }

  const key = event.target.closest('[data-key]');
  if (key) {
    if (!runtime.busy) {
      editorToken(key.dataset.key);
      clearWriteMessage();
    }
    return;
  }

  const button = event.target.closest('[data-act]');
  if (!button) {
    return;
  }
  const action = button.dataset.act;
  if (action === 'run') {
    if (runtime.data?.kind === 'write') {
      runWrite();
    } else {
      runBuild();
    }
  } else if (action === 'keyboard') {
    setPhoneKeyboard(button.getAttribute('aria-pressed') !== 'true');
  } else if (action === 'hint') {
    revealHint();
  } else if (action === 'next') {
    nextProblem();
  } else if (action === 'retry') {
    retryProblem();
  } else if (action === 'show') {
    showAnswer(button);
  }
});

dom.scene.addEventListener('click', (event) => {
  if (event.target.closest('[data-skip]')) {
    runtime.skip = true;
    return;
  }
  const knob = event.target.closest('[data-bit]');
  // 결과가 나온 뒤에는 '다시'를 눌러야 바꿀 수 있다
  if (!knob || runtime.busy || runtime.data?.kind !== 'switch' || dom.controls.querySelector('.result')) {
    return;
  }
  const at = Number(knob.dataset.bit);
  runtime.bits = [...runtime.bits].map((b, i) => (i === at ? String(1 - Number(b)) : b)).join('');
  drawScene();
  dom.scene.querySelector(`[data-bit="${at}"]`).focus({ preventScroll: true });
});

// 단원 고르기. 단원마다 저장한 진도를 읽어 보여 준다
function chapterNote(no) {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey(no)) || 'null');
    if (!saved) {
      return '아직 하지 않음';
    }
    const due = Object.values(saved.review || {}).filter((item) => item?.due <= localDay()).length;
    const back = due ? ` · 돌아온 몬스터 ${due}마리` : '';
    return `${saved.cleared ? '정복함' : `${Math.min(saved.stage || 0, countOf(no))}/${countOf(no)}`}${back}`;
  } catch {
    return '아직 하지 않음';
  }
}

// 단원을 고르면 하던 문제로 바로 간다. 다 깬 단원은 기록이 지워지지 않게 제목 화면에서 고르게 한다
function enterChapter() {
  if (state.cleared) {
    enterTitle();
  } else {
    beginFloor(!isContinueAvailable());
  }
}

// C와 러스트 가운데 고른 쪽의 단원만 보여 준다
function renderMap(track) {
  $('mapTracks').replaceChildren(...TRACKS.map((t) => {
    const tab = makeButton(t.name, '', t === track ? 'map-track here' : 'map-track');
    tab.dataset.track = t.id;
    tab.setAttribute('aria-pressed', String(t === track));
    return tab;
  }));
  $('mapCredit').textContent = track.credit || '';
  $('mapCredit').hidden = !track.credit;
  $('mapList').replaceChildren(...track.nos.map((no) => {
    const row = makeButton('', '', no === CHAPTER_NO ? 'map-row here' : 'map-row');
    row.dataset.chapter = String(no);
    row.disabled = !countOf(no);
    row.append(element('strong', '', labelOf(no).replace(/^러스트 /, '')), element('span', '', countOf(no) ? chapterNote(no) : '준비 중'));
    return row;
  }));
}

function openMap() {
  runtime.token += 1;
  showScreen('map');
  renderMap(trackOf(CHAPTER_NO));
}

$('mapButton').addEventListener('click', openMap);
$('mapTracks').addEventListener('click', (event) => {
  const tab = event.target.closest('[data-track]');
  if (tab) {
    renderMap(TRACKS.find((t) => t.id === tab.dataset.track));
    $('mapTracks').querySelector('.here').focus({ preventScroll: true });
  }
});
$('mapList').addEventListener('click', (event) => {
  const row = event.target.closest('[data-chapter]');
  if (!row || row.disabled) {
    return;
  }
  const no = Number(row.dataset.chapter);
  if (no === CHAPTER_NO) {
    enterChapter();
    return;
  }
  saveState();
  const query = new URLSearchParams(location.search);
  query.delete('ch');
  query.set('go', '1');
  try {
    localStorage.setItem(CHAPTER_KEY, String(no));
  } catch {
    query.set('ch', String(no));
  }
  // 뒤로 단추가 앞 단원으로 가지 않게 지금 기록을 바꾼다
  location.replace(`?${query}`);
});

dom.chestChoices.addEventListener('click', (event) => {
  const button = event.target.closest('[data-act="chest"]');
  if (button) {
    chooseChest(button);
  }
});

dom.cardsGrid.addEventListener('click', (event) => {
  const card = event.target.closest('[data-card]');
  if (!card || card.classList.contains('locked')) {
    return;
  }
  const flipped = card.classList.toggle('flipped');
  card.setAttribute('aria-pressed', String(flipped));
  const front = card.querySelector('.card-front');
  const back = card.querySelector('.card-back');
  if (front && back) {
    front.hidden = flipped;
    back.hidden = !flipped;
  }
});

window.__game = {
  state,
  goto(stageIndex) {
    const index = Math.max(0, Math.min(STAGES.length - 1, Number(stageIndex) || 0));
    runtime.review = null;
    runtime.floorActive = true;
    runtime.clockStart = Date.now();
    state.stage = Math.floor(index);
    state.cleared = false;
    saveState();
    openProblem();
  },
  data() {
    return runtime.data;
  },
};

renderTitle();
drawActors();

const arrived = new URLSearchParams(location.search);
if (arrived.has('go')) {
  // 새로 고칠 때마다 문제로 들어가지 않게 주소에서 지운다
  arrived.delete('go');
  history.replaceState(null, '', arrived.size ? `?${arrived}` : location.pathname);
  enterChapter();
}
