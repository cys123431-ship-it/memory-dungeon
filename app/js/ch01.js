// 1장 "명령의 탑" — 프로그래밍의 개념. 시킨 그대로만 하는 골렘에게 명령을 놓아 준다.
// kind: 'choice' 고르기 / 'arrange' 명령을 차례로 놓기 / 'switch' 스위치 맞추기
// scene은 메모리 칸 자리에 그리는 그림, play()나 check()가 돌려주는 frames를 한 장면씩 보여 준다.
import { josa } from './josa.js';
import { MAX_LINES, checkMax, runGrid, runMax, runSteps } from './sims.js';

export const CHAPTER = {
  no: 1, floor: 1, title: '명령의 탑', boss: '적당히 대왕', art: [['golem', 8], ['slime', 6]], fighter: ['golem', 4], win: '퍽! 정답이다', lose: '틀렸다!',
  copy: '시킨 그대로만 움직이는 골렘에게 명령을 내려 탑의 몬스터를 물리치자. 틀리면 골렘의 체력이 5 줄지만 게임이 끝나지는 않고, 틀린 문제는 다음 날 다시 나온다.',
};
export const TITLES = ['골렘의 친구', '적당히는 없다', '0과 1을 읽는 자', '순서도 탐험가', '컴파일러 조수', '가장 큰 수 사냥꾼'];

export const CONCEPTS = {
  program: { name: '프로그램', code: '명령 1\n명령 2\n명령 3', back: '컴퓨터가 할 명령을 차례로 적은 것이다. 컴퓨터는 적힌 명령을 위에서부터 하나씩 한다.' },
  order: { name: '명령의 순서', code: '돌기 → 앞으로\n앞으로 → 돌기', back: '같은 명령이라도 순서가 다르면 결과가 달라진다.' },
  exact: { name: '정확한 지시', code: '적당히 ✕\n3개 ○', back: '컴퓨터는 상식으로 짐작하지 못한다. 무엇을 얼마나 할지 분명하게 적는다.' },
  stored: { name: '프로그램 내장', code: '메모리 = 프로그램 + 데이터', back: '프로그램을 데이터와 함께 메모리에 넣어 두고 하나씩 꺼내 실행한다. 폰 노이만 구조라고 한다.' },
  binary: { name: '기계어', code: '0110', back: '컴퓨터가 바로 알아듣는 단 하나의 언어다. 0은 스위치 꺼짐, 1은 켜짐이다.' },
  lang: { name: '언어의 높이', code: '기계어\n어셈블리 언어\n고급 언어', back: '위쪽은 기계에 가깝고 아래쪽은 사람에게 가깝다. C는 고급 언어다.' },
  compiler: { name: '컴파일러', code: 'C → 기계어', back: '고급 언어를 기계어로 바꾸는 프로그램이다. 어셈블리 언어를 바꾸는 것은 어셈블러다.' },
  port: { name: '이식성', code: '같은 C\n다른 CPU', back: '프로그램을 다른 CPU로 쉽게 옮길 수 있는 성질이다. C 프로그램은 그 CPU용 컴파일러로 다시 컴파일한다.' },
  history: { name: 'C의 시작', code: 'B 다음은 C', back: '1970년대 초 벨 연구소의 데니스 리치가 어셈블리 언어로 쓰던 UNIX 운영 체제를 더 쓰기 쉬운 언어로 다시 만들려고 개발했다.' },
  cfeat: { name: 'C의 특징', code: '간결함, 빠름\n장치를 직접 다룸', back: '잘못 쓰면 멈추기 쉽고 처음에 어렵다. 객체 지향 문법은 C++에 있다.' },
  algo: { name: '알고리즘', code: '문제 → 절차 → 답', back: '문제를 푸는 절차를 단계별로 적은 것이다. 어떤 언어로 쓰든 절차는 같다.' },
  shape: { name: '순서도 도형', code: '◇ 판단\n▭ 처리', back: '둥근 도형은 시작과 끝, 네모는 처리, 마름모는 판단, 기울어진 네모는 입력과 출력이다.' },
  flow: { name: '순서도', code: '시작 ↓ … ↓ 끝', back: '알고리즘을 도형과 화살표로 그린 그림이다. 판단에서는 답에 맞는 화살표로 간다.' },
  pseudo: { name: '의사 코드', code: 'total ← total + 1', back: '프로그래밍 언어와 비슷하지만 문법에 얽매이지 않고 알고리즘을 적는 글이다. ←는 오른쪽 값을 왼쪽에 넣으라는 뜻이다.' },
  split: { name: '문제 나누기', code: '큰 문제\n→ 작은 문제들', back: '한 번에 풀기 어려운 문제는 바로 할 수 있을 만큼 작아질 때까지 나눈다.' },
  max: { name: '가장 큰 수 찾기', code: 'largest ← item', back: '첫 번째 수를 largest에 넣고, 나머지를 하나씩 보며 더 큰 수가 나오면 바꾼다.' },
};

const F = { text: '앞으로', c: 'F' }; const R = { text: '오른쪽으로 돌기', c: 'R' }; const L = { text: '왼쪽으로 돌기', c: 'L' };
const times = (n, v) => Array(n).fill(v);
const gridTask = (grid, blocks, solution) => ({
  kind: 'arrange', scene: { type: 'grid', ...grid }, blocks: blocks.map((b) => b.text), repeat: true, solution,
  check: (ids) => runGrid(grid, ids.map((i) => blocks[i].c)),
});
const foe = (sprite, name) => [{ v: 'foe', sprite, name }];

const SHAPES = [['round', '둥근 도형', '시작과 끝'], ['box', '네모', '처리(계산하거나 일을 한다)'], ['diamond', '마름모', '판단(예, 아니요로 답한다)'], ['slant', '기울어진 네모', '입력과 출력']];

export const STAGES = [
  {
    id: 'walk', concept: 'program', enemies: foe('slime', '슬라임'),
    make(r) {
      const n = r(3, 4);
      return {
        ...gridTask({ w: 5, h: 1, start: { x: 0, y: 0, d: 0 }, goal: { x: n, y: 0 } }, [F], times(n, 0)),
        say: '왼쪽 칸에 서 있는 것이 골렘이다. 골렘은 스스로 판단하지 못하고, 네가 적어 준 명령만 위에서부터 하나씩 한다. 컴퓨터가 일하는 방식과 똑같다. 이렇게 할 일을 명령으로 차례차례 적은 것이 프로그램이다.\n아래의 "앞으로" 단추를 누르면 그 명령이 프로그램에 한 줄씩 들어간다. 잘못 넣은 줄은 그 줄을 누르면 빠진다. "앞으로" 한 줄은 골렘이 보는 쪽으로 한 칸 가라는 명령이다. 두 줄을 넣고 "실행"을 누르면 두 칸을 간다.\n명령을 다 하고 멈춘 칸에 몬스터가 있으면 골렘이 주먹으로 쳐서 쓰러뜨린다. 그 칸에 못 미치거나 지나치면 치지 못한다.',
        ask: '골렘이 슬라임 칸에서 멈추는 프로그램을 만들어라.',
        hints: ['골렘이 있는 칸은 세지 않고, 그다음 칸부터 슬라임 칸까지 몇 칸인지 센다.'],
        explain: `"앞으로"를 ${n}번 적었더니 골렘이 정확히 ${n}칸을 가서 슬라임을 쳤다. 컴퓨터는 적힌 만큼만 한다.`,
      };
    },
  },
  {
    id: 'turn', concept: 'order', enemies: foe('slime', '슬라임'),
    make(r) {
      const a = r(1, 3); const b = r(1, 2);
      return {
        ...gridTask({ w: 4, h: 3, start: { x: 0, y: 0, d: 0 }, goal: { x: a, y: b } }, [F, R], [...times(a, 0), 1, ...times(b, 0)]),
        say: '새 명령이 생겼다. "오른쪽으로 돌기"는 그 자리에서 몸만 오른쪽으로 돌린다. 칸은 옮기지 않는다.\n골렘 옆의 세모가 골렘이 보는 쪽이다. 지금처럼 화면 오른쪽을 볼 때 오른쪽으로 돌면 아래쪽을 보게 된다. 그다음의 "앞으로"는 아래로 한 칸 간다.\n프로그램에 넣은 줄을 누르면 그 줄이 빠진다.',
        ask: '골렘을 슬라임 칸까지 보내라.',
        hints: ['슬라임과 같은 세로줄까지 먼저 간 다음, 돌아서 내려간다.'],
        explain: '먼저 옆으로 가고, 돌고, 아래로 갔다. 명령은 적은 순서대로 실행된다.',
      };
    },
  },
  {
    id: 'predict', concept: 'order', enemies: foe('bat', '박쥐'),
    make(r) {
      const a = r(1, 2); const b = 3 - a; const k = r(0, 2);
      const names = ['가', '나', '다']; const spot = [[a, b], [b, a], [3, 0]];
      const marks = spot.map(([x, y], i) => ({ x, y, text: names[(i + k) % 3] }));
      const grid = { w: 4, h: 3, start: { x: 0, y: 0, d: 0 }, marks };
      const prog = [...times(a, F), R, ...times(b, F)];
      return {
        kind: 'choice', scene: { type: 'grid', ...grid }, codeLabel: '골렘이 실행할 프로그램', code: prog.map((c) => c.text).join('\n'),
        say: '이번에는 이미 적힌 프로그램을 읽는다. 명령을 위에서부터 한 줄씩 따라가며, 그때마다 골렘이 어느 칸에서 어느 쪽을 보는지 확인하면 된다.\n명령의 개수가 같아도 순서가 다르면 도착하는 칸이 달라질 수 있다. 예를 들어 돌고 나서 앞으로 가면 아래 칸이지만, 앞으로 가고 나서 돌면 옆 칸이다.',
        ask: '골렘이 멈추는 칸에 박쥐가 숨어 있다. 어느 칸일까?',
        options: marks.map((m, i) => ({ text: `${m.text} 칸`, ok: i === 0 })),
        play: () => runGrid(grid, prog.map((c) => c.c)),
        explain: `옆으로 ${a}칸 간 다음 돌아서 아래로 ${b}칸 갔다. 도는 명령은 칸을 옮기지 않는다.`,
      };
    },
  },
  {
    id: 'vague', concept: 'exact', enemies: foe('goblin', '고블린'),
    make(r) {
      const n = r(2, 6);
      return {
        kind: 'choice',
        say: '이제부터는 문제를 맞히면 골렘이 달려가 몬스터를 친다. 몬스터 이름 옆의 수는 남은 체력이고, 0이 되면 쓰러진다.\n사람에게 "소금을 적당히 넣어"라고 하면 상식으로 짐작해서 넣는다. 컴퓨터는 상식이 없어서 "적당히"가 얼마인지 알지 못한다.\n그래서 컴퓨터에는 무엇을, 얼마나, 어떤 순서로 할지 분명하게 지시해야 한다. "소금을 2숟갈 넣어"처럼 수로 정해 주면 누가 해도 똑같이 할 수 있다.',
        ask: '골렘에게 물약을 만들게 하려고 한다. 골렘이 그대로 할 수 있는 지시는?',
        options: [{ text: `약초를 ${n}개 넣어라`, ok: true }, { text: '약초를 넉넉하게 넣어라' }, { text: `약초를 ${n}개에서 ${n + 2}개 사이로 알맞게 넣어라` }],
        explain: `"${n}개"는 누가 읽어도 같은 양이다. "넉넉하게"는 몇 개인지 나와 있지 않다. "${n}개에서 ${n + 2}개 사이로 알맞게"는 수가 있어도 그 가운데 몇 개를 넣을지 읽는 쪽이 짐작해야 한다. 그래서 둘 다 컴퓨터가 할 수 없다.`,
      };
    },
  },
  {
    id: 'stored', concept: 'stored', enemies: foe('goblin', '고블린'),
    make() {
      return {
        kind: 'choice',
        say: '흔히 쓰는 계산기는 만들 때 정해진 계산만 한다. 컴퓨터는 프로그램을 바꾸면 게임기가 되고 사진기도 된다. 이것이 둘의 가장 큰 차이다.\n1940년대의 컴퓨터 에니악(ENIAC)은 할 일이 바뀔 때마다 사람이 전선을 다시 꽂고 스위치를 다시 맞춰야 했다. 그래서 프로그램을 데이터와 함께 메모리에 넣어 두고, 명령을 하나씩 꺼내 실행하는 방식이 나왔다. 데이터는 프로그램이 계산하거나 처리할 숫자나 글자다. 메모리는 컴퓨터가 일하는 동안 내용을 담아 두는 곳이다.\n이 방식을 프로그램 내장 방식이라고 하고, 이렇게 만든 컴퓨터의 구조를 폰 노이만 구조라고 한다. 지금의 컴퓨터도 이렇게 움직인다.',
        ask: '이 골렘은 폰 노이만 구조로 만들었다. 어제는 청소를 했다. 오늘은 경비를 시키려면 무엇을 해야 할까?',
        options: [{ text: '메모리에 경비 프로그램을 넣는다', ok: true }, { text: '골렘 속의 전선을 다시 연결한다' }, { text: '경비만 하는 골렘을 새로 만든다' }],
        explain: '프로그램이 메모리에 들어 있으므로 프로그램만 바꾸면 된다. 전선을 다시 연결하던 것은 에니악이고, 한 가지 일만 하는 것은 계산기 쪽이다.',
      };
    },
  },
  {
    id: 'binary', concept: 'binary', enemies: foe('mimic', '미믹'),
    make(r) {
      const bits = ['0110', '1001', '1101', '0011', '1011'][r(0, 4)];
      return {
        kind: 'switch', scene: { type: 'switch', bits: '0000' }, solution: bits,
        check: (now) => ({ ok: now === bits, frames: [], msg: `지금 스위치는 ${now}이고 명령은 ${bits}이다. 왼쪽에서 ${[...now].flatMap((b, i) => (b !== bits[i] ? [i + 1] : [])).join(', ')}번째 스위치가 명령과 다르다.` }),
        say: '컴퓨터 속에는 아주 작은 스위치가 많이 들어 있다. 스위치는 꺼짐과 켜짐 두 가지뿐이라서, 꺼짐을 0, 켜짐을 1로 적는다.\n컴퓨터에게 시킬 명령을 이렇게 0과 1로만 적은 언어를 기계어라고 한다. 컴퓨터가 바로 알아듣는 언어는 기계어뿐이다.\n이 자물쇠에서 101은 첫 번째를 켜고, 두 번째를 끄고, 세 번째를 켜라는 뜻이다. 아래 스위치를 누르면 켜지고, 다시 누르면 꺼진다.',
        ask: `미믹의 자물쇠를 여는 명령은 ${bits}이다. 왼쪽부터 차례로 맞추고 "실행"을 눌러라.`,
        hints: ['1인 자리의 스위치만 누르면 된다. 0인 자리는 꺼진 채로 둔다.'],
        explain: `${bits}에서 1인 자리만 켰다. 사람이 이런 0과 1로 긴 프로그램을 쓰기는 아주 힘들다. 그래서 다른 언어들이 나왔다.`,
      };
    },
  },
  {
    id: 'levels', concept: 'lang', enemies: foe('bat', '박쥐'),
    make() {
      return {
        kind: 'arrange', blocks: ['00000001 11001000', 'ADD AX, CX', 'total = mid + fin;'], solution: [0, 1, 2],
        check: (ids) => runSteps(3, ['', '기호로 된 명령보다 기계에 더 가까운, 0과 1로 된 것이 있다.', '사람이 읽기 가장 쉬운 식이므로 마지막에 놓는다.'], ids),
        say: '프로그래밍 언어는 크게 세 가지다.\n기계어: 0과 1로 되어 있고 컴퓨터가 바로 알아듣는다.\n어셈블리 언어: 기계어 명령마다 짧은 기호를 붙였다. 예를 들어 값을 옮기라는 명령은 MOV라는 기호를 맨 앞에 써서 MOV AX, BX처럼 적는다. AX와 BX는 값이 들어 있는 곳의 이름이다. 0과 1보다는 낫지만 여전히 기계에 가깝다.\n고급 언어: 사람이 쓰는 말과 식에 가깝다. C, Java, Python이 고급 언어다. 기계어와 어셈블리 언어는 저급 언어라고 하는데, 품질이 나쁘다는 뜻이 아니라 기계 쪽에 가깝다는 뜻이다.\n단추에 적힌 ADD는 더하라는 뜻이고, CX는 AX처럼 값이 들어 있는 곳의 이름이다. total = mid + fin;은 중간 점수 mid와 기말 점수 fin을 더해 total에 넣으라는 뜻이고, 끝의 ;는 명령이 끝났다는 표시다.\n아래 단추를 차례로 누르면 1번부터 놓인다.',
        ask: '셋 다 두 점수를 더하는 데 쓰는 명령이다. 기계에 가장 가까운 것을 맨 앞에, 사람의 말에 가장 가까운 것을 맨 뒤에 놓아라.',
        hints: ['0과 1로 된 것이 기계어, 짧은 영어 기호로 된 것이 어셈블리 언어다.'],
        explain: '0과 1은 기계어, ADD라는 기호를 쓴 것은 어셈블리 언어, 식처럼 읽히는 것은 고급 언어인 C다.',
      };
    },
  },
  {
    id: 'compiler', concept: 'compiler', enemies: foe('goblin', '고블린'),
    make(r) {
      const c = r(0, 1) === 1;
      return {
        kind: 'choice', codeLabel: c ? 'C로 쓴 프로그램의 한 줄' : '프로그램의 한 줄', code: c ? 'gold = coin + gem;' : 'MOV AX, 7',
        say: '컴퓨터는 기계어만 알아듣는다. 그래서 C나 어셈블리 언어로 쓴 프로그램은 먼저 기계어로 바꿔야 한다. 영어와 한국어 사이에 통역이 필요한 것과 같다.\n이 일을 하는 통역 프로그램 두 가지를 알아 두자. 고급 언어를 기계어로 바꾸는 것은 컴파일러, 어셈블리 언어를 기계어로 바꾸는 것은 어셈블러다.',
        ask: '아래 프로그램을 컴퓨터가 실행하게 하려면 무엇이 필요할까?',
        options: [{ text: '컴파일러', ok: c }, { text: '어셈블러', ok: !c }, { text: '없다. 그대로 실행된다' }],
        explain: c ? 'C는 고급 언어이므로 컴파일러가 기계어로 바꿔 준다.' : 'MOV처럼 기호로 된 어셈블리 언어는 어셈블러가 기계어로 바꿔 준다. 컴파일러는 C 같은 고급 언어를 바꾼다.',
      };
    },
  },
  {
    id: 'port', concept: 'port', enemies: foe('mimic', '미믹'),
    make() {
      return {
        kind: 'choice',
        say: 'CPU는 컴퓨터에서 명령을 실행하는 부품이다. 기계어는 CPU 종류마다 다르다. 그래서 인텔 CPU용 기계어는 스마트폰에 많이 쓰는 ARM CPU에서 바로 실행되지 않는다.\n컴파일러로 기계어를 만드는 일을 컴파일이라고 한다. C로 쓴 프로그램은 한 CPU에만 있는 기능을 일부러 쓰지 않는 한 특정 CPU에 묶이지 않는다. CPU마다 그에 맞는 컴파일러가 있기 때문이다.\n이렇게 프로그램을 다른 CPU로 쉽게 옮길 수 있는 성질을 이식성이라고 한다.',
        ask: '인텔 CPU용으로 컴파일한 간단한 C 프로그램이 있다. 이 프로그램을 ARM CPU가 든 골렘에서 실행되게 하는 가장 쉬운 방법은?',
        options: [{ text: 'C 프로그램을 ARM용 컴파일러로 다시 컴파일한다', ok: true }, { text: '인텔용 기계어를 골렘에 그대로 넣는다' }, { text: '프로그램을 처음부터 0과 1로 다시 쓴다' }],
        explain: 'C 프로그램은 그대로 두고 컴파일만 다시 하면 ARM용 기계어가 나온다. 인텔용 기계어는 ARM CPU가 알아듣지 못한다.',
      };
    },
  },
  {
    id: 'history', concept: 'history', enemies: foe('bat', '박쥐'),
    make() {
      return {
        kind: 'choice',
        say: '1840년대에 에이다 러브레이스는 찰스 배비지가 설계한 계산 기계가 따라 할 절차를 적었다. 그래서 최초의 프로그래머로 불린다.\nC언어는 훨씬 뒤인 1970년대 초에 벨 연구소의 데니스 리치가 만들었다. 어셈블리 언어로 쓰던 UNIX라는 운영 체제를 더 쓰기 쉬운 언어로 다시 만들기 위해서였다. 운영 체제는 윈도우나 안드로이드처럼 컴퓨터 전체를 관리하는 프로그램이다.\n먼저 쓰던 언어의 이름이 B여서 다음 글자인 C가 됐다.',
        ask: 'C언어는 누가, 무엇을 다시 만들려고 개발했을까?',
        options: [{ text: '데니스 리치, UNIX 운영 체제', ok: true }, { text: '에이다 러브레이스, 계산 기계' }, { text: '찰스 배비지, UNIX 운영 체제' }],
        explain: '데니스 리치가 어셈블리 언어로 쓰던 UNIX를 더 쓰기 쉬운 언어로 다시 만들려고 C를 개발했다. 지금 쓰는 윈도우와 리눅스의 중심 부분에도 C로 쓴 코드가 많다.',
      };
    },
  },
  {
    id: 'cfeat', concept: 'cfeat', enemies: foe('goblin', '고블린'),
    make() {
      return {
        kind: 'choice',
        say: 'C의 좋은 점은 세 가지다. 표기가 간결하고, 만든 프로그램이 작고 빠르며, 메모리와 장치를 직접 다룰 수 있다. 그래서 세탁기나 자동차 속에 든 작은 컴퓨터의 프로그램을 만들 때 많이 쓴다. 이렇게 기계 안에 들어가 정해진 일을 하는 컴퓨터를 임베디드 시스템이라고 한다.\n어려운 점은 직접 다루는 만큼 잘못 쓰면 프로그램이 멈추기 쉽다는 것이다.\n데이터와 그 데이터를 다루는 기능을 한 덩어리로 묶는 방식을 객체 지향이라고 한다. 예를 들어 은행 프로그램이라면 잔액이라는 데이터와, 입금하고 출금하는 기능을 "계좌" 하나로 묶는다. C에는 이를 위한 문법이 없고, C에 그 문법을 더한 언어가 C++다.',
        ask: '고블린이 C에 대해 거짓말을 하나 섞었다. 거짓말은?',
        options: [{ text: 'C에는 객체 지향을 위한 문법이 있다', ok: true }, { text: 'C로 작고 빠른 프로그램을 만들 수 있다' }, { text: 'C로 장치를 직접 다룰 수 있다' }],
        explain: '객체 지향을 위한 문법은 C++에 있다. 작고 빠른 것과 장치를 직접 다루는 것은 C의 좋은 점이다.',
      };
    },
  },
  {
    id: 'algo', concept: 'algo', enemies: foe('slime', '슬라임'),
    make() {
      return {
        kind: 'arrange', blocks: ['빈 냄비에 물을 붓는다', '물이 끓을 때까지 데운다', '끓는 물에 약초를 넣는다', '다 우러난 약초를 건져 낸다', '남은 물약을 병에 담는다'], solution: [0, 1, 2, 3, 4],
        check: (ids) => runSteps(5, ['', '데울 물이 아직 냄비에 없다.', '물이 아직 끓지 않았다.', '건져 낼 약초를 아직 넣지 않았다.', '아직 약초를 건져 내지 않았다.'], ids),
        say: '문제를 푸는 절차를 단계별로 적은 것을 알고리즘이라고 한다. 요리법과 비슷하다. 재료와 도구가 있어도 절차를 모르면 요리를 할 수 없고, 순서가 틀리면 음식이 망가진다.\n라면이라면 "물을 끓인다 → 면을 넣는다 → 그릇에 담는다"가 알고리즘이다. 면을 그릇에 담은 뒤에 물을 끓이면 안 된다.\n알고리즘은 프로그래밍 언어와 관계없다. C로 쓰든 Python으로 쓰든 절차는 같다. 알고리즘을 프로그래밍 언어로 옮기면 프로그램이 된다.',
        ask: '물약을 만드는 알고리즘이다. 첫 단계부터 차례로 놓아라.',
        hints: ['각 단계를 하려면 먼저 무엇이 되어 있어야 하는지 글에서 찾는다. "끓는 물에"는 물이 이미 끓었다는 뜻이다.'],
        explain: '앞 단계의 결과가 있어야 다음 단계를 할 수 있다. 그래서 알고리즘에서는 순서가 중요하다.',
      };
    },
  },
  {
    id: 'shape', concept: 'shape', enemies: foe('bat', '박쥐'),
    make(r) {
      const q = [['문이 잠겨 있는가?', 2, '예나 아니요로 답하는 물음이므로 판단이다.'], ['화살 수에서 1을 뺀다', 1, '수를 계산하는 일이므로 처리다.'], ['사용자에게서 이름을 입력받는다', 3, '바깥에서 값을 받아 오므로 입력이다.']][r(0, 2)];
      return {
        kind: 'choice', scene: { type: 'shapes', rows: SHAPES },
        say: '알고리즘을 그림으로 나타낸 것이 순서도다. 도형 안에 할 일을 적고, 화살표로 다음에 할 일을 가리킨다.\n하는 일에 따라 도형이 정해져 있다. 위의 표가 그 약속이다. 값을 컴퓨터에 넣는 것이 입력, 결과를 화면에 보여 주는 것이 출력이다.\n예를 들어 "체력에 5를 더한다"는 계산이므로 네모에, "체력이 0인가?"는 물음이므로 마름모에 적는다.',
        ask: `순서도에 "${q[0]}"를 적으려고 한다. 어느 도형에 적을까?`,
        options: [1, 2, 3, 0].map((i) => ({ text: SHAPES[i][1], ok: i === q[1] })),
        explain: `${q[2]} 그래서 ${SHAPES[q[1]][1]}에 적는다.`,
      };
    },
  },
  {
    id: 'flow', concept: 'flow', enemies: foe('goblin', '고블린'),
    make(r) {
      const avg = r(0, 1) ? r(60, 75) : r(45, 59); const d = r(3, 9); const s = [avg - d, avg + d, avg - 2, avg + 2]; const pass = avg >= 60;
      return {
        kind: 'choice',
        scene: { type: 'flow', rows: [{ id: 's', shape: 'round', text: '시작' }, { id: 'in', shape: 'slant', text: 'A, B, C, D를 입력' }, { id: 'p', shape: 'box', text: '평균 ← (A+B+C+D) / 4' }, { id: 'q', shape: 'diamond', text: '평균 >= 60 ?' }, { pair: [{ id: 'y', shape: 'slant', text: '"통과" 출력', label: '예' }, { id: 'n', shape: 'slant', text: '"탈락" 출력', label: '아니요' }] }, { id: 'e', shape: 'round', text: '끝' }] },
        say: '순서도는 "시작"에서 화살표를 따라 읽는다. 마름모를 만나면 물음에 답하고, 그 답이 적힌 쪽으로만 간다.\n위는 시험 네 과목의 평균으로 통과인지 정하는 순서도다. A, B, C, D는 네 과목의 점수를 담아 두는 자리의 이름이고, "평균"은 계산한 평균을 담아 두는 자리의 이름이다.\n←는 오른쪽을 계산한 값을 왼쪽 이름의 자리에 넣으라는 뜻이다. /는 나누기, >=는 "크거나 같다"는 뜻이다. 그래서 60 >= 60의 답은 "예"다.',
        ask: `A, B, C, D에 ${s.slice(0, 3).join(', ')}, ${josa(s[3], '을')} 입력했다. 무엇이 출력될까?`,
        options: [{ text: '통과', ok: pass }, { text: '탈락', ok: !pass }, { text: '통과와 탈락 둘 다' }],
        play: () => ({ frames: ['s', 'in', 'p', 'q', pass ? 'y' : 'n', 'e'].map((node, i) => ({ node, note: i > 1 ? `평균 = ${avg}` : '' })) }),
        explain: `네 수를 더하면 ${avg * 4}, 4로 나누면 평균은 ${avg}이다. 60보다 ${pass ? '크거나 같으므로 "예"' : '작으므로 "아니요"'} 쪽으로 간다. 마름모에서는 한쪽으로만 간다.`,
      };
    },
  },
  {
    id: 'repair', concept: 'flow', enemies: foe('mimic', '미믹'),
    make(r) {
      const k = r(0, 2); const asks = ['전원이 켜졌는가?', '기름이 있는가?', '부품이 멀쩡한가?']; const acts = ['전원을 켠다', '기름을 넣는다', '부품을 바꾼다'];
      const state = ['전원은 꺼져 있고 기름은 있다', '전원은 켜져 있고 기름은 없다', '전원은 켜져 있고 기름은 있는데 부품이 깨졌다'][k];
      return {
        kind: 'choice',
        scene: { type: 'flow', rows: [{ id: 's', shape: 'round', text: '시작' }, ...asks.map((text, i) => ({ id: `q${i}`, shape: 'diamond', text, side: { id: `a${i}`, shape: 'box', text: acts[i], label: '아니요' } })), { id: 'x', shape: 'box', text: '수리점에 맡긴다' }, { id: 'e', shape: 'round', text: '끝' }] },
        say: '골렘이 멈췄다! 위는 골렘을 고치는 순서도다. 마름모에서 "예"면 아래로 내려가고, "아니요"면 오른쪽 네모의 일을 한 뒤 "끝"으로 간다.\n예를 들어 세 물음의 답이 모두 "예"면 아래로 계속 내려가 수리점에 맡긴다.',
        ask: `살펴보니 ${state}. 순서도를 따라가면 무엇을 하게 될까?`,
        options: [...acts.map((text, i) => ({ text, ok: i === k })), { text: '수리점에 맡긴다' }],
        play: () => ({ frames: ['s', ...asks.slice(0, k + 1).map((_, i) => `q${i}`), `a${k}`, 'e'].map((node) => ({ node })) }),
        explain: `"${asks[k]}"에서 처음으로 "아니요"가 나온다. 그래서 오른쪽의 "${acts[k]}"로 가고, ${k < 2 ? '아래쪽 물음은 보지 않는다' : '수리점에는 맡기지 않는다'}.`,
      };
    },
  },
  {
    id: 'pseudo', concept: 'pseudo', enemies: foe('slime', '슬라임'),
    make(r) {
      const n = r(4, 5); const sum = (n * (n + 1)) / 2; const frames = []; let total = 0; let i = 1; const put = (line) => frames.push({ line, vars: { total: line === 1 || total || frames.length ? total : null, i: line === 1 ? null : i } });
      put(1); put(2);
      while (i <= n) { put(3); total += i; put(4); i += 1; put(5); }
      put(3); put(6);
      return {
        kind: 'choice', scene: { type: 'vars', vars: { total: null, i: null } }, codeLabel: '의사 코드', code: `total ← 0\ni ← 1\nwhile i <= ${n}\n    total ← total + i\n    i ← i + 1\nprint total`,
        say: '순서도는 길어지면 그리기 번거롭다. 그래서 프로그래밍 언어와 비슷하지만 문법에 얽매이지 않고 글로 적기도 한다. 이것이 의사 코드다.\n위의 total과 i는 값을 담아 두는 자리의 이름이고, "?"는 아직 값을 넣지 않았다는 표시다. ←는 순서도에서처럼 오른쪽 값을 왼쪽 이름의 자리에 넣는다. i ← i + 1은 i를 1만큼 키운다. <=는 "작거나 같다"는 뜻이다.\nwhile은 옆의 조건이 맞는 동안 안쪽으로 들여 쓴 줄들을 되풀이한다. 들여 쓴 줄들을 다 실행하면 while로 돌아가 조건을 다시 확인한다. 조건이 틀리면 들여 쓴 줄들을 모두 건너뛰고 그다음 줄로 넘어간다. print는 화면에 출력하라는 뜻이다.\n예를 들어 아래 의사 코드의 3번째 줄이 while i <= 2라면, i가 1일 때와 2일 때 두 번 되풀이한다. total에는 1과 2가 차례로 더해져 3이 된다.',
        ask: '이 의사 코드가 출력하는 값은?',
        options: [{ text: String(sum), ok: true }, { text: String(sum - n) }, { text: String(n) }],
        play: () => ({ frames }),
        explain: `i가 1부터 ${n}까지 커지는 동안 total에 차례로 더했다. ${Array.from({ length: n }, (_, k) => k + 1).join(' + ')} = ${sum}이다. i가 ${n}일 때도 조건이 맞으므로 ${n}까지 더한다.`,
      };
    },
  },
  {
    id: 'split', concept: 'split', enemies: foe('goblin', '고블린'),
    make() {
      return {
        kind: 'choice',
        say: '문제가 크면 알고리즘이 바로 떠오르지 않는다. 그럴 때는 문제를 더 작은 문제들로 나누고, 바로 할 수 있을 만큼 작아질 때까지 계속 나눈다.\n예를 들어 "저녁을 차린다"는 "밥을 짓는다, 국을 끓인다, 상에 놓는다"로 나눌 수 있다. "밥을 짓는다"는 다시 "쌀을 씻는다, 물을 맞춘다, 밥솥을 켠다"로 나눈다.',
        ask: '"보물 방을 정리한다"를 더 작은 문제로 알맞게 나눈 것은?',
        options: [{ text: '금화를 줍는다, 상자에 담는다, 바닥을 쓴다', ok: true }, { text: '보물 방을 아주 열심히 정리한다' }, { text: '보물 방을 정리하고 부엌을 청소한다' }],
        explain: '줍기, 담기, 쓸기는 하나씩 바로 할 수 있는 작은 일이다. "열심히 정리한다"는 나눈 것이 아니고, 부엌 청소는 보물 방과 관계없는 다른 문제다.',
      };
    },
  },
  {
    id: 'bossmaze', concept: 'order', boss: true, enemies: foe('boss', '적당히 대왕'),
    make(r) {
      const a = r(1, 2); const b = r(1, 2);
      return {
        ...gridTask({ w: 5, h: 3, start: { x: 0, y: 0, d: 0 }, goal: { x: a + b, y: 2 }, walls: [[a + 1, 0], [a + 1, 1], [a - 1, 1]] }, [F, R, L], [...times(a, 0), 1, 0, 0, 2, ...times(b, 0)]),
        foeAfter: 60,
        say: '적당히 대왕: "길은 적당히 찾아가면 되지!" 골렘에게는 통하지 않는 말이다.\n보라색으로 채운 칸은 벽이라서 지나갈 수 없다. 벽 쪽으로 "앞으로"를 하면 골렘이 부딪혀 멈춘다.\n새 명령 "왼쪽으로 돌기"도 그 자리에서 몸만 돌린다. 아래쪽을 볼 때 왼쪽으로 돌면 화면 오른쪽을 보게 된다.',
        ask: '벽을 피해 골렘을 대왕이 있는 칸까지 보내라.',
        hints: ['벽 바로 앞 칸까지 간 다음 오른쪽으로 돌아 아래로 내려간다.', '맨 아래 줄에 닿으면 왼쪽으로 돌아 대왕 쪽을 본다.'],
        explain: '벽을 피하는 길을 네가 정하고, 골렘은 그대로 따랐다. 생각은 프로그램을 만드는 사람이 한다. 한 대 맞은 대왕은 체력이 90에서 60으로 줄어 달아났다.',
      };
    },
  },
  {
    id: 'bosstrace', concept: 'max', boss: true, enemies: foe('boss', '적당히 대왕'),
    make(r) {
      const list = [r(10, 19), r(30, 39), r(20, 29), r(40, 49), r(1, 9)];
      return {
        kind: 'choice', scene: { type: 'list', list, vars: { item: null, largest: null } }, foeHp: 60, foeAfter: 30,
        say: '적당히 대왕: "가장 큰 수? 대충 훑어보면 보이지!" 수가 만 개라면 그럴 수 없다. 절차가 필요하다.\n1. 첫 번째 수를 largest에 넣는다.\n2. 나머지 수를 앞에서부터 하나씩 꺼내 item에 넣는다. item이 largest보다 크면 largest에 item을 넣고, 아니면 그대로 둔다.\n3. 수가 더 없으면 largest가 가장 큰 수다.\n예를 들어 12, 7, 40이면 largest는 12로 시작해서, 7을 보고는 그대로 12이고, 40을 보고 40이 된다.',
        ask: '위의 수 다섯 개에 이 절차를 쓴다. 세 번째 수까지 본 직후 largest의 값은?',
        options: [{ text: String(list[1]), ok: true }, { text: String(list[2]) }, { text: String(list[3]) }],
        play: () => runMax(list, [0, 1, 2, 3, 4]),
        explain: `${josa(list[0], '이')} 먼저 들어가고, 두 번째에서 ${josa(list[1], '이')} 더 커서 바뀐다. 세 번째 ${josa(list[2], '은')} 더 작아서 그대로 둔다. ${josa(list[3], '은')} 네 번째 수라서 아직 보지 않았다.`,
      };
    },
  },
  {
    id: 'bossmax', concept: 'max', boss: true, enemies: foe('boss', '적당히 대왕'),
    make(r) {
      const list = [r(20, 29), r(10, 19), r(40, 49), r(30, 39)];
      return {
        kind: 'arrange', scene: { type: 'list', list, vars: { item: null, largest: null } }, blocks: MAX_LINES, solution: [0, 1, 2, 3, 4], foeHp: 30, foeAfter: 0,
        check: (ids) => checkMax(list, ids),
        say: '적당히 대왕: "그 절차를 골렘에게 가르칠 수 있겠느냐?" 바로 앞 문제의 절차를 의사 코드로 조립하면 마지막 공격이 된다.\n"되풀이"는 그 아래에 들여 쓴 줄들을 수마다 한 번씩 실행한다. "만약 … 이면"은 조건이 맞을 때만 바로 아랫줄을 실행한다. >는 왼쪽이 더 크다, <는 왼쪽이 더 작다는 뜻이다.\n단추 가운데 두 개는 대왕이 섞어 놓은 가짜다. 필요한 다섯 줄만 차례로 놓는다. 들여쓰기는 직접 하지 않아도 된다.',
        ask: '가장 큰 수를 찾아 출력하는 의사 코드를 만들어라.',
        hints: ['첫 줄에서 largest에 첫 번째 수를 넣고, 마지막 줄에서 출력한다.', '되풀이 안에서는 item이 largest보다 클 때만 largest를 바꾼다.'],
        explain: '첫 번째 수에서 시작해 더 큰 수를 만날 때만 바꾸므로, 어떤 수가 몇 개 오든 가장 큰 수가 남는다. 대왕은 더 할 말이 없다.',
      };
    },
  },
];
