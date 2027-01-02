// 11장 1층 "화살의 방" — 문제 자료.
// make(r)는 난수 함수 r(최소, 최대)를 받아 숫자를 바꾼 문제를 만든다. 복습 때도 같은 함수를 쓴다.
// 정답 값은 적어 두지 않고 cvm.js로 코드를 실행해 구한다(tests/가 gcc 결과와 대조한다).

import { josa } from './josa.js';

export const CHAPTER = {
  no: 11, floor: 1, title: '화살의 방', boss: '세그폴트', art: [['hero', 4], ['boss', 5]], fighter: ['hero', 3], win: '명중!', lose: '빗나갔다!',
  copy: '포인터의 활로 메모리의 몬스터를 물리치자. 틀리면 체력이 5 줄지만 게임이 끝나지는 않고, 틀린 문제는 다음 날 다시 나온다.',
};
export const TITLES = ['주소 읽는 자', '빗나가지 않는 활', 'NULL을 본 사람', '한 글자의 무게', 'tmp 수호자', '세그폴트 사냥꾼'];

export const CONCEPTS = {
  addr: {
    name: '주소', code: '&slime_hp',
    back: '&를 붙이면 변수의 주소가 나온다. 칸에 든 값과 칸의 번호는 다르다.',
  },
  aim: {
    name: '조준', code: 'p = &slime_hp;',
    back: '포인터 p에는 주소가 들어간다. 주소를 넣으면 p가 그 칸을 가리킨다.',
  },
  deref: {
    name: '발사', code: '*p = 0;',
    back: '*p는 p가 가리키는 칸이다. 그 칸을 읽을 수도, 바꿀 수도 있다.',
  },
  retarget: {
    name: '다시 조준', code: 'p = &goblin_hp;',
    back: '포인터도 변수라서 다른 주소로 바꿀 수 있다. 앞에서 가리키던 칸은 그대로 남는다.',
  },
  pstar: {
    name: 'p와 *p', code: 'p = 0;\n또는\n*p = 0;',
    back: 'p = 0은 화살표를 지우고, *p = 0은 가리키는 칸을 0으로 바꾼다.',
  },
  alias: {
    name: '같은 과녁', code: 'int *q = p;',
    back: 'q에 p의 주소를 복사한다. 두 포인터가 같은 칸을 가리키므로 *p에 넣든 *q에 넣든 그 칸이 바뀐다.',
  },
  copy: {
    name: '복사본', code: 'int n = *p;',
    back: 'p가 가리키는 칸의 값을 새 칸 n에 복사한다. n을 바꿔도 원래 칸은 그대로다.',
  },
  uninit: {
    name: '빈 활', code: 'int *r;',
    back: '선언만 한 포인터에는 쓸 수 있는 주소가 없다. *를 쓰기 전에 주소부터 넣는다.',
  },
  swap: {
    name: '맞바꾸기', code: 'tmp = *a;\n*a = *b;\n*b = tmp;',
    back: '값을 덮어쓰면 원래 값이 사라진다. 그래서 한쪽을 tmp에 먼저 옮겨 둔다.',
  },
};

const me = (hp) => ({ name: 'my_hp', type: 'int', value: hp });
const int = (name, value) => ({ name, type: 'int', value });
const ptr = (name, to) => ({ name, type: 'int*', value: to === null ? null : { to } });

// kind: 'choice' 보기 고르기 / 'tap' 메모리 칸 누르기 / 'write' 코드 쓰기
// choice의 options는 {text, ok} 목록이고 화면에서 섞는다.
export const STAGES = [
  {
    id: 'addr', concept: 'addr', enemies: [{ v: 'slime_hp', sprite: 'slime', name: '슬라임' }],
    make(r, hp) {
      const n = r(21, 39);
      return {
        kind: 'choice',
        say: `변수를 만들면 메모리에 칸이 하나 생기고, 값은 그 칸에 들어간다. 칸마다 번호가 있는데, 이 번호를 주소라고 한다.\n예를 들어 네 체력 my_hp는 1000번 칸에 있고 값은 ${hp}이다. 코드에 my_hp라고 쓰면 값 ${josa(hp, '이')} 나오고, 앞에 &를 붙여 &my_hp라고 쓰면 주소 1000이 나온다.`,
        vars: [me(hp), int('slime_hp', n)],
        code: '&slime_hp;',
        ask: '그럼 &slime_hp의 값은?',
        options: [{ text: '1004', ok: true }, { text: String(n) }, { text: '1000' }],
        explain: `slime_hp는 1004번 칸에 있으므로 &slime_hp는 1004다. ${josa(n, '은')} &를 붙이지 않았을 때 나오는 값이고, 1000은 my_hp의 주소다.`,
      };
    },
  },
  {
    id: 'aim', concept: 'aim', enemies: [{ v: 'slime_hp', sprite: 'slime', name: '슬라임' }],
    make(r, hp) {
      return {
        kind: 'tap',
        say: '포인터는 주소를 넣어 두는 변수다. int *p; 라고 쓰면 int 변수의 주소를 담을 포인터 p가 생긴다.\np = &my_hp; 라고 쓰면 p에 my_hp의 주소가 들어가고, p에서 my_hp 칸으로 화살표가 생긴다. 이 화살표로 적을 겨누니 p가 네 활이다. 지금은 주소를 넣지 않아서 ?로 보인다.',
        vars: [me(hp), int('slime_hp', r(21, 39)), ptr('p', null)],
        code: 'p = &slime_hp;',
        ask: '실행하면 p의 화살표는 어느 칸을 가리킬까?',
        answer: 'slime_hp',
        explain: 'p에 slime_hp의 주소가 들어갔다. 그래서 화살표가 그 칸으로 향한다.',
      };
    },
  },
  {
    id: 'read', concept: 'deref', enemies: [{ v: 'slime_hp', sprite: 'slime', name: '슬라임' }],
    make(r, hp) {
      const n = r(21, 39);
      return {
        kind: 'choice',
        say: '지금 p에는 slime_hp의 주소 1004가 들어 있다.\n코드에 p라고 쓰면 p에 든 주소가 나온다. 앞에 *를 붙여 *p라고 쓰면 화살표를 따라가서, p가 가리키는 칸에 든 값을 읽는다.',
        vars: [me(hp), int('slime_hp', n), ptr('p', 'slime_hp')],
        code: '*p;',
        ask: '*p의 값은?',
        options: [{ text: String(n), ok: true }, { text: '1004' }, { text: '1008' }],
        explain: `p에는 주소 1004가 들어 있다. *p는 1004번 칸으로 가서 ${josa(n, '을')} 읽는다. 1008은 p 자신의 주소다.`,
      };
    },
  },
  {
    id: 'hit', concept: 'deref', enemies: [{ v: 'slime_hp', sprite: 'slime', name: '슬라임' }],
    make(r, hp) {
      const n = r(21, 39);
      return {
        kind: 'write', lines: 1,
        say: '*p로 값을 바꿀 수도 있다. *p = 5; 라고 쓰면 p가 가리키는 칸의 값이 5가 된다. *p = *p + 3; 이라고 쓰면 지금 값을 읽어 3을 더한 값을 그 칸에 다시 넣는다.\n슬라임이 자기 이름을 봉인했다! 자물쇠가 붙은 변수는 slime_hp = 5; 처럼 이름으로 바꿀 수 없다. p로 쏴라.',
        vars: [me(hp), int('slime_hp', n), ptr('p', 'slime_hp')],
        sealed: ['slime_hp'],
        ask: 'p를 써서 슬라임의 체력을 10 줄여라.',
        goal: (g) => g('slime_hp') === n - 10,
        hints: ['p가 가리키는 칸의 값을 바꾸려면 *p에 대입한다.', '*p = *p - ?;'],
        solution: '*p = *p - 10;',
        explain: '=의 양쪽에 *p를 쓰면 오른쪽 *p는 칸의 값을 읽고, 왼쪽 *p는 그 칸에 새 값을 쓴다.',
      };
    },
  },
  {
    id: 'kill', concept: 'deref', enemies: [{ v: 'slime_hp', sprite: 'slime', name: '슬라임' }],
    make(r, hp) {
      return {
        kind: 'write', lines: 1,
        say: '슬라임이 비틀거린다. 마지막 한 발! p는 슬라임을 가리키고 있다.',
        vars: [me(hp), int('slime_hp', r(11, 19)), ptr('p', 'slime_hp')],
        sealed: ['slime_hp'],
        ask: '슬라임의 체력을 0으로 만들어라.',
        goal: (g) => g('slime_hp') === 0,
        hints: ['p가 아니라 p가 가리키는 칸에 0을 넣는다.', '*p = ?;'],
        solution: '*p = 0;',
        explain: '*p에 0을 넣으면 p가 가리키는 slime_hp가 0이 된다.',
      };
    },
  },
  {
    id: 'two', concept: 'retarget',
    enemies: [{ v: 'bat_hp', sprite: 'bat', name: '박쥐' }, { v: 'goblin_hp', sprite: 'goblin', name: '고블린' }],
    make(r, hp) {
      const b = r(12, 18), g = r(22, 29), d = r(3, 6);
      return {
        kind: 'choice',
        say: '적은 둘인데 활은 하나다. p는 주소를 넣어 두는 변수라서, 다른 주소를 넣으면 가리키는 칸이 바뀐다.\n코드는 위에서부터 한 줄씩 실행된다. *p가 나올 때마다 그때 p가 어느 칸을 가리키는지 따라가 보자.',
        vars: [me(hp), int('bat_hp', b), int('goblin_hp', g), ptr('p', null)],
        code: `p = &bat_hp;\n*p = *p - ${d};\np = &goblin_hp;\n*p = *p - ${d};`,
        ask: '실행이 끝나면 두 적의 체력은?',
        options: [
          { text: `박쥐 ${b - d}, 고블린 ${g - d}`, ok: true },
          { text: `박쥐 ${b}, 고블린 ${g - d}` },
          { text: `박쥐 ${b - 2 * d}, 고블린 ${g}` },
        ],
        explain: 'p를 고블린으로 돌려도 박쥐가 이미 맞은 것은 그대로다. *p는 그 순간 p가 가리키는 칸이다.',
      };
    },
  },
  {
    id: 'turn', concept: 'retarget',
    enemies: [{ v: 'bat_hp', sprite: 'bat', name: '박쥐' }, { v: 'goblin_hp', sprite: 'goblin', name: '고블린' }],
    make(r, hp) {
      return {
        kind: 'write', lines: 2,
        say: '고블린이 달려든다. 그런데 p는 아직 박쥐를 가리키고 있다. 이대로 쏘면 박쥐가 맞는다.\n자물쇠가 붙은 변수는 이름으로 값을 바꿀 수 없지만, 이름 앞에 &를 붙여 주소를 얻을 수는 있다.',
        vars: [me(hp), int('bat_hp', r(7, 12)), int('goblin_hp', r(18, 24)), ptr('p', 'bat_hp')],
        sealed: ['bat_hp', 'goblin_hp'],
        ask: 'p를 고블린으로 돌리고, 고블린의 체력을 0으로 만들어라. 박쥐는 건드리지 마라.',
        goal: (g, old) => g('goblin_hp') === 0 && g('bat_hp') === old('bat_hp'),
        hints: ['두 줄이다. 먼저 조준하고, 그다음 쏜다.', 'p = &?;\n*p = ?;'],
        solution: 'p = &goblin_hp;\n*p = 0;',
        explain: '첫 줄은 p 자체를 바꾸고, 둘째 줄은 p가 가리키는 칸을 바꾼다.',
      };
    },
  },
  {
    id: 'bug', concept: 'pstar', enemies: [{ v: 'bat_hp', sprite: 'bat', name: '박쥐' }],
    make(r, hp) {
      const n = r(7, 15);
      return {
        kind: 'choice',
        say: 'p = …; 는 p 칸에 든 주소를 바꾸고, *p = …; 는 p가 가리키는 칸의 값을 바꾼다.\n포인터에 0을 넣으면 아무 칸도 가리키지 않게 된다. 이런 포인터를 NULL 포인터라고 한다.\n동료가 박쥐의 체력을 0으로 만들려고 아래 코드를 썼다.',
        vars: [me(hp), int('bat_hp', n), ptr('p', 'bat_hp')],
        code: 'p = 0;',
        ask: '실행하면 무슨 일이 일어날까?',
        options: [
          { text: `박쥐는 그대로 ${n}이고 화살표만 사라진다`, ok: true },
          { text: '박쥐의 체력이 0이 된다' },
          { text: '아무것도 바뀌지 않는다' },
        ],
        explain: `*가 없어서 박쥐의 체력이 아니라 p 칸에 0이 들어갔다. p는 NULL 포인터가 됐고, 그래서 화살표가 사라졌다. 박쥐의 칸은 바꾸지 않았으니 체력은 그대로 ${n}이다.`,
      };
    },
  },
  {
    id: 'fix', concept: 'pstar', enemies: [{ v: 'bat_hp', sprite: 'bat', name: '박쥐' }],
    make(r, hp) {
      return {
        kind: 'write', lines: 1, starter: 'p = 0;',
        say: '동료의 코드 p = 0; 은 박쥐의 체력이 아니라 p를 바꾼다. 그 코드를 실행하기 전으로 돌아왔으니 p는 아직 박쥐를 가리킨다. 코드를 고쳐서 박쥐를 잡자.',
        vars: [me(hp), int('bat_hp', r(7, 15)), ptr('p', 'bat_hp')],
        sealed: ['bat_hp'],
        ask: '이 줄에 한 글자만 더해서 박쥐의 체력을 0으로 만들어라. 고친 한 줄을 모두 적는다.',
        goal: (g) => g('bat_hp') === 0,
        hints: ['화살표를 따라가게 하는 기호가 빠졌다.', '?p = 0;'],
        solution: '*p = 0;',
        explain: 'p는 화살표, *p는 과녁이다. 이 한 글자 차이로 바뀌는 칸이 달라진다.',
      };
    },
  },
  {
    id: 'alias', concept: 'alias', enemies: [{ v: 'goblin_hp', sprite: 'goblin', name: '고블린' }],
    make(r, hp) {
      const g = r(22, 30), a = r(3, 5), b = r(6, 9);
      return {
        kind: 'choice',
        say: 'int *q = p; 에서 int 뒤의 *는 q가 포인터라는 표시이지, 화살표를 따라가라는 뜻이 아니다. 그래서 이 줄은 새 포인터 q를 만들고, p에 든 주소를 q에 복사한다. 활이 두 개가 된다.\n지금 p에는 goblin_hp의 주소 1004가 들어 있다. 그러면 q에는 어떤 주소가 들어가고, *q는 어느 칸일까?',
        vars: [me(hp), int('goblin_hp', g), ptr('p', 'goblin_hp')],
        code: `int *q = p;\n*p = *p - ${a};\n*q = *q - ${b};`,
        ask: '실행이 끝나면 고블린의 체력은?',
        options: [
          { text: String(g - a - b), ok: true }, { text: String(g - a) }, { text: String(g - b) },
        ],
        explain: 'q = p는 주소를 복사한다. 두 화살표가 같은 칸을 가리키므로 두 발 모두 고블린에게 맞는다.',
      };
    },
  },
  {
    id: 'copy', concept: 'copy', enemies: [{ v: 'goblin_hp', sprite: 'goblin', name: '고블린' }],
    make(r, hp) {
      const g = r(12, 19);
      return {
        kind: 'choice',
        say: '이번에는 포인터가 아니라 보통 int 변수를 만든다. int n = *p; 는 새 변수 n의 칸을 만들고, p가 가리키는 칸의 값을 읽어 n 칸에 넣는다. n에 들어가는 것은 주소가 아니라 정수다.\n그러면 다음 줄의 n = 0; 은 어느 칸의 값을 바꿀까?',
        vars: [me(hp), int('goblin_hp', g), ptr('p', 'goblin_hp')],
        code: 'int n = *p;\nn = 0;',
        ask: '실행이 끝나면 고블린의 체력은?',
        options: [{ text: String(g), ok: true }, { text: '0' }, { text: '1004' }],
        explain: `n은 ${josa(g, '을')} 복사해 둔 새 칸이다. n을 0으로 바꿔도 고블린의 칸은 그대로다.`,
      };
    },
  },
  {
    id: 'uninit', concept: 'uninit', enemies: [{ v: 'mimic_hp', sprite: 'mimic', name: '미믹' }],
    make(r, hp) {
      const n = r(31, 48);
      return {
        kind: 'write', lines: 2,
        say: '상자가 입을 벌렸다! 상자인 척하던 괴물, 미믹이다.\n급히 꺼낸 활 r은 만들기만 하고 주소를 넣지 않았다. 이때 r이 어디를 가리키는지는 알 수 없어서, 바로 *r에 값을 넣으면 무슨 일이 일어날지 알 수 없다. 엉뚱한 칸이 바뀌거나 프로그램이 멈출 수 있다.',
        vars: [me(hp), int('mimic_hp', n), ptr('r', null)],
        sealed: ['mimic_hp'],
        ask: 'r로 미믹의 체력을 0으로 만들어라.',
        goal: (g) => g('mimic_hp') === 0,
        hints: ['r에 주소를 넣지 않고 *r을 쓰면 엉뚱한 칸이 바뀌거나 프로그램이 죽을 수 있다. 조준이 먼저다.', 'r = &?;\n*r = ?;'],
        solution: 'r = &mimic_hp;\n*r = 0;',
        explain: '선언만 한 포인터는 어디를 가리킬지 모른다. 주소를 넣은 뒤에야 *를 쓸 수 있다.',
      };
    },
  },
  {
    id: 'boss1', concept: 'aim', boss: true, enemies: [{ v: 'boss_hp', sprite: 'boss', name: '세그폴트' }],
    make(r, hp) {
      const n = r(41, 49) * 2;
      return {
        kind: 'write', lines: 2,
        say: '보스 세그폴트가 나타났다! 프로그램이 건드리면 안 되는 주소의 칸을 읽거나 바꾸려다 멈추는 오류에서 따온 이름이다.\n세그폴트: "활도 없이 왔느냐?" 이번에는 포인터가 없으니 직접 만들어야 한다.\n예를 들어 int *p = &my_hp; 라고 쓰면 p라는 새 포인터가 생기고, 그 안에 my_hp의 주소가 들어간다. 이름은 p처럼 아직 쓰지 않은 것으로 짓는다.\n그다음 줄에서 *p로 가리키는 칸의 값을 바꾼다. 나누기는 / 로 쓴다.',
        vars: [me(hp), int('boss_hp', n)],
        sealed: ['boss_hp'],
        ask: '보스의 체력 boss_hp를 가리키는 포인터를 만들고, 그 포인터로 체력을 절반으로 만들어라.',
        goal: (g) => g('boss_hp') === n / 2,
        hints: ['첫 줄에서 새 포인터 p를 만들며 boss_hp의 주소를 넣고, 둘째 줄에서 *p를 2로 나눈 값을 *p에 넣는다.', 'int *p = &?;\n*p = *p / ?;'],
        solution: 'int *p = &boss_hp;\n*p = *p / 2;',
        explain: '선언의 *는 "p는 포인터"라는 표시이고, 값을 바꿀 때 쓰는 *는 가리키는 칸으로 가라는 뜻이다.',
      };
    },
  },
  {
    id: 'boss2', concept: 'retarget', boss: true, enemies: [{ v: 'boss_hp', sprite: 'boss', name: '세그폴트' }],
    make(r, hp) {
      return {
        kind: 'write', lines: 4, maxPtrDecl: 1,
        say: '세그폴트가 방패를 들었다. 방패부터 부숴야 몸에 맞는다.\n만들 수 있는 포인터는 하나뿐이다. 이미 만든 포인터를 다시 조준할 때는 int *를 쓰지 않는다.',
        vars: [me(hp), int('shield', r(5, 9)), int('boss_hp', r(41, 49))],
        sealed: ['shield', 'boss_hp'],
        ask: '포인터 하나로 shield를 0으로 만든 다음, boss_hp를 1로 만들어라.',
        goal: (g) => g('shield') === 0 && g('boss_hp') === 1,
        order: ['shield', 'boss_hp'],
        hints: ['한 포인터를 조준, 발사, 다시 조준, 다시 발사에 쓴다.', 'int *p = &?;\n*p = 0;\np = &?;\n*p = 1;'],
        solution: 'int *p = &shield;\n*p = 0;\np = &boss_hp;\n*p = 1;',
        explain: '포인터 하나에 주소를 바꿔 넣으면 여러 칸을 차례로 다룰 수 있다.',
      };
    },
  },
  {
    id: 'boss3', concept: 'swap', boss: true, enemies: [{ v: 'boss_hp', sprite: 'boss', name: '세그폴트' }],
    make(r) {
      const n = r(41, 49);
      return {
        kind: 'write', lines: 3,
        say: '세그폴트가 네 체력을 빨아들였다! 남은 체력은 3. 보스의 체력과 맞바꿔 버리자.\na는 my_hp를, b는 boss_hp를 가리킨다. tmp는 포인터가 아니라 값을 잠깐 넣어 두는 int 변수이고, 아직 값을 넣지 않아서 ?로 보인다.\n포인터 앞에 *를 붙여 =의 오른쪽에 쓰면 가리키는 칸의 값을 읽고, 왼쪽에 쓰면 그 칸에 새 값을 넣는다. 예를 들어 p와 q가 포인터이고 x가 int 변수일 때, x = *p; 는 p가 가리키는 칸의 값을 x에 넣고 *p = *q; 는 q가 가리키는 칸의 값을 p가 가리키는 칸에 넣는다.\n새 값을 넣으면 그 칸에 있던 값은 사라진다. 그래서 먼저 tmp에 옮겨 둔다.',
        vars: [me(3), int('boss_hp', n), ptr('a', 'my_hp'), ptr('b', 'boss_hp'), int('tmp', null)],
        sealed: ['my_hp', 'boss_hp'],
        ask: 'a, b, tmp를 써서 my_hp와 boss_hp의 값을 맞바꿔라.',
        goal: (g) => g('my_hp') === n && g('boss_hp') === 3,
        hints: ['한쪽 값을 덮어쓰기 전에 tmp에 옮겨 둔다.', 'tmp = *a;\n*a = *?;\n*? = tmp;'],
        solution: 'tmp = *a;\n*a = *b;\n*b = tmp;',
        explain: 'tmp에 옮겨 두지 않으면 처음 덮어쓴 값이 사라진다. 먼저 덮어쓸 칸의 값을 tmp에 옮겨 두었으므로, 마지막 줄에서 그 값을 다른 쪽 칸에 넣을 수 있다.',
      };
    },
  },
];
