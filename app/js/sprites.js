const PALETTE = {
  k: "--bg",
  s: "--surface",
  w: "--ink",
  m: "--muted",
  l: "--line",
  o: "--accent",
  g: "--accent-2",
  G: "--x-ground",
  D: "--x-ground-dark",
  b: "--x-door",
  B: "--x-box-fill",
  f: "--x-box-frame",
  v: "--x-sky-bottom",
  V: "--x-sky-top",
  r: "--x-protected"
};

// 단원마다 보스의 색을 바꾼다. 이름 뒤의 ~숫자가 단원 번호다
const TINTS = [{}, { v: 'G', l: 'D', V: 'g' }, { v: 'b', l: 'B', V: 'o' }, { v: 'm', l: 'V', V: 'f' }, { v: 'B', l: 's', V: 'f' }, { v: 'o', l: 'b', V: 'w', o: 'f' }];
const pick = (full) => { const [name, no] = full.split('~'); return [SPRITES[name], TINTS[no ? Number(no) % TINTS.length : 0]]; };

export const SPRITES = {
  ghost: [
    [
      '...kkkkkk...',
      '..kwwwwwwk..',
      '.kwwwwwwwwk.',
      '.kwkkwwkkwk.',
      '.kwkowwkowk.',
      '.kwwwwwwwwk.',
      '.kwwwkkwwwk.',
      '.kwwkkkkwwk.',
      '.kwwwwwwwwk.',
      '.kwwwwwwwwk.',
      '.kwkwwkwwkk.',
      '..k.kk.kk...'
    ]
  ],
  spider: [
    [
      'k..k......k..k',
      '.k.k.kkkk.k.k.',
      '.k.kkmmmmkk.k.',
      '..kkmmmmmmkk..',
      'kkkmmommommkkk',
      'k..kmmmmmmk..k',
      '.kkkmkwwkmkkk.',
      'k..kkmmmmkk..k',
      'k.k..kkkk..k.k',
      '..k........k..'
    ]
  ],
  skull: [
    [
      '..kkkkkkkk..',
      '.kwwwwwwwwk.',
      'kwwwwwwwwwwk',
      'kwkkkwwkkkwk',
      'kwkokwwkokwk',
      'kwkkkwwkkkwk',
      'kwwwwkkwwwwk',
      '.kwwwwwwwwk.',
      '..kwkwwkwk..',
      '..kwkwwkwk..',
      '...kkkkkk...'
    ]
  ],
  crab: [
    [
      '..rrr......rrr..',
      '.rrkrr....rrkrr.',
      '.rk.krr..rrk.kr.',
      '.rr..rr..rr..rr.',
      '.rrrrr....rrrrr.',
      '..rrrkww.wwkrr..',
      '...rrwkw.wkwrr..',
      '....rwwwrwwwr...',
      '..rrrrrrrrrrrrr.',
      '.rrrorrrrrrrorrr',
      '.rrrrrkkkkkrrrrr',
      '..rrrrrrrrrrrrr.',
      '.rr.rr.....rr.rr',
      '.r..r.......r..r',
    ],
    [
      '................',
      '..rrr......rrr..',
      '.rrrrr....rrrrr.',
      '.rkkrr....rrkkr.',
      '.rrrrr....rrrrr.',
      '..rrrkww.wwkrr..',
      '...rrwkw.wkwrr..',
      '....rwwwrwwwr...',
      '..rrrrrrrrrrrrr.',
      '.rrrorrrrrrrorrr',
      '.rrrrrkkkkkrrrrr',
      '..rrrrrrrrrrrrr.',
      '..rrrr.....rrrr.',
      '..r..r.....r..r.',
    ],
  ],
  golem: [
    [
      '..kkkkkkkk..',
      '.kllllllllk.',
      '.klfkllfklk.',
      '.klffllfflk.',
      '.kllllllllk.',
      'kkkkmmmmkkkk',
      'klkmmoommklk',
      'klkmmoommklk',
      'kkkkmmmmkkkk',
      '..kllkkllk..',
      '..kllkkllk..',
      '..kkkkkkkk..'
    ]
  ],
  hero: [
    [
      '.....kkkk.......',
      '....koooook.....',
      '...kooooook.....',
      '...koowwwwk.....',
      '...kowwkwkk..k..',
      '...kowwkwkw..kk.',
      '...koowwwwk...fk',
      '....kowwwk....fk',
      '...kkooook....fk',
      '..koooooookkk.rk',
      '..koogggggwwwwwk',
      '..koogggkkkkk.rk',
      '..koogggk.....fk',
      '..kooobbk.....fk',
      '..kooogggk...fk.',
      '..kooggggk..kk..',
      '..kookGGkk..k...',
      '...kkGGkGk......',
      '....kbbkbbk.....',
      '....kkkkkkk.....',
    ],
    [
      '................',
      '.....kkkk.......',
      '....koooook.....',
      '...kooooook.....',
      '...koowwwwk.....',
      '...kowwkwkk..k..',
      '...kowwkwkw..kk.',
      '...koowwwwk...fk',
      '....kowwwk....fk',
      '...kkooook....fk',
      '..koooooookkk.rk',
      '..koogggggwwwwwk',
      '..koogggkkkkk.rk',
      '..koogggk.....fk',
      '..kooobbk.....fk',
      '..kooggggk..kk..',
      '..kookGGkk..k...',
      '...kkGGkGk......',
      '....kbbkbbk.....',
      '....kkkkkkk.....',
    ],
  ],
  slime: [
    [
      '.......kk.......',
      '......kggk......',
      '.....kgsggk.....',
      '....kgsggggk....',
      '...kgsggggggk...',
      '..kgsggggggggk..',
      '.kggggggggggggk.',
      '.kggwkggwkggggk.',
      '.kggkkggkkggggk.',
      '.kggggggggggmmk.',
      '.kggggggggmmmmk.',
      '..kggggggmmmmk..',
      '...kkkkkkkkkk...',
      '................',
    ],
    [
      '................',
      '.......kk.......',
      '......kggk......',
      '.....kgsggk.....',
      '....kgsggggk....',
      '...kgsggggggk...',
      '..kgsggggggggk..',
      '.kggggggggggggk.',
      '.kggwkggwkggggk.',
      '.kggkkggkkggggk.',
      '.kggggggggggmmk.',
      '.kggggggggmmmmk.',
      '..kggggggmmmmk..',
      '...kkkkkkkkkk...',
    ],
  ],
  bat: [
    [
      '..k................k..',
      '.kvk...k......k...kvk.',
      '.kvvk.kmk....kmk.kvvk.',
      'kvvvvkkmmkkkkmmkkvvvvk',
      'kvvvvvkmmmmmmmmkvvvvvk',
      'kvvvvvkmokmmkomkvvvvvk',
      'kvkvvvkmmmmmmmmkvvvkvk',
      '.k.kvvkmwkmmkwmkvvk.k.',
      '....kkvkmmmmmmkvkk....',
      '......k.kkmmkk.k......',
      '..........kk..........',
    ],
    [
      '......................',
      '.......k......k.......',
      '......kmk....kmk......',
      '.....kkmmkkkkmmkk.....',
      '...kkvkmmmmmmmmkvkk...',
      '..kvvvkmokmmkomkvvvk..',
      '.kvvvvkmmmmmmmmkvvvvk.',
      '.kvvvvkmwkmmkwmkvvvvk.',
      'kvvkvvvkmmmmmmkvvvkvvk',
      'kvk.kvk.kkmmkk.kvk.kvk',
      '.k...k....kk....k...k.',
    ],
  ],
  goblin: [
    [
      '..........kkkkkk......',
      '........kkggggggkk....',
      '....k..kggggggggggk..k',
      '....kkkggggggggggggkkk',
      '....kggkggggggggggkggk',
      'kk...kggokggggggkoggk.',
      'kbbk..kgggggGGgggggk..',
      'kbbk...kgkwkkkkwkgk...',
      'kbbbk..kggggggggggk...',
      '.kbbk...kkGGGGGGkk....',
      '.kbbk..kbbbbbbbbbbk...',
      '..kbk.kgkbbbbbbbbkgk..',
      '..kbkkgkbbbboobbbbkgk.',
      '.....kgkkbbbbbbbbkkgk.',
      '......kk.kGGkkGGk.kk..',
      '........kGGk..kGGk....',
      '........kggk..kggk....',
      '........kkkk..kkkk....',
    ],
    [
      '......................',
      '..........kkkkkk......',
      '........kkggggggkk....',
      '....k..kggggggggggk..k',
      '....kkkggggggggggggkkk',
      '....kggkggggggggggkggk',
      'kk...kggokggggggkoggk.',
      'kbbk..kgggggGGgggggk..',
      'kbbk...kgkwkkkkwkgk...',
      'kbbbk..kggggggggggk...',
      '.kbbk...kkGGGGGGkk....',
      '.kbbk..kbbbbbbbbbbk...',
      '..kbk.kgkbbbbbbbbkgk..',
      '..kbkkgkbbbboobbbbkgk.',
      '.....kgkkbbbbbbbbkkgk.',
      '........kGGk..kGGk....',
      '........kggk..kggk....',
      '........kkkk..kkkk....',
    ],
  ],
  mimic: [
    [
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '..kkkkkkkkkkkkkkkk..',
      '.kbbbbbbbbbbbbbbbbk.',
      'kbbbbbbbbbbbbbbbbbbk',
      'kboobbbbbbbbbbbboobk',
      'kbbokbbbbbbbbbbkobbk',
      'kooooooooooooooooook',
      'kwkwwkwwkwwkwwkwwkwk',
      'kooooooooooooooooook',
      'kbbbbbbbbbbbbbbbbbbk',
      'kbbbbbbbbbbbbbbbbbbk',
      'kkkkkkkkkkkkkkkkkkkk',
    ],
    [
      '..kkkkkkkkkkkkkkkk..',
      '.kbbbbbbbbbbbbbbbbk.',
      'kbbbbbbbbbbbbbbbbbbk',
      'kboobbbbbbbbbbbboobk',
      'kbbokbbbbbbbbbbkobbk',
      'kooooooooooooooooook',
      'kwkwwkwwkwwkwwkwwkwk',
      'kskwkskwksskwkskwksk',
      'kssssssssssssssssssk',
      'ksssssvvvvvvvvsssssk',
      'kwskwskvvvvvvkswkswk',
      'kwwkwwkvvvvvvkwwkwwk',
      'kooooookvvvvkooooook',
      'kbbbbbbbkkkkbbbbbbbk',
      'kbbbbbbbbbbbbbbbbbbk',
      'kkkkkkkkkkkkkkkkkkkk',
    ],
  ],
  boss: [
    [
      '..k......................k..',
      '.kwk....................kwk.',
      '.kwwk....kkkkkkkkkk....kwwk.',
      '.kmwwkkkkllllllllllkkkkwwmk.',
      '..kmwwwkllllvvvvllllkwwwmk..',
      '...kmmmkllvvvvvvvvllkmmmk...',
      '....kkkkllvvvvvvvvllkkkk....',
      '......kllvvvvvvvvvvllk......',
      '......klkkkkkkkkkkkklk......',
      '......klkoowkkkkwooklk......',
      '......klkkookkkkookklk......',
      '......kllkkkkllkkkkllk......',
      '......kllklklkklklkllk......',
      '.......kllklkllklkllk.......',
      '...kkkkkkkkkkkkkkkkkkkkkk...',
      '..kvvvvkllllllllllllkvvvvk..',
      '.kvvvlvkllvvvvvvvvllkvlvvvk.',
      '.kvvllkllkkkkkkkkkkllkllvvk.',
      'kvvllkkllkBBBffBBBkllkkllvvk',
      'kvllk.kllkBBfBBfBBkllk.kllvk',
      'kvllk.kllkBBBffBBBkllk.kllvk',
      'kllk..kllkkkkkkkkkkllk..kllk',
      'kwwk..kllllllllllllllk..kwwk',
      'kwwk..kooooookkooooook..kwwk',
      '.kk...klllkllllllklllk...kk.',
      '......klllk......klllk......',
      '.....kllllk......kllllk.....',
      '.....kkkkkk......kkkkkk.....',
    ],
    [
      '............................',
      '..k......................k..',
      '.kwk....................kwk.',
      '.kwwk....kkkkkkkkkk....kwwk.',
      '.kmwwkkkkllllllllllkkkkwwmk.',
      '..kmwwwkllllvvvvllllkwwwmk..',
      '...kmmmkllvvvvvvvvllkmmmk...',
      '....kkkkllvvvvvvvvllkkkk....',
      '......kllvvvvvvvvvvllk......',
      '......klkkkkkkkkkkkklk......',
      '......klkoowkkkkwooklk......',
      '......klkkookkkkookklk......',
      '......kllkkkkllkkkkllk......',
      '......kllklklkklklkllk......',
      '.......kllklkllklkllk.......',
      '...kkkkkkkkkkkkkkkkkkkkkk...',
      '..kvvvvkllllllllllllkvvvvk..',
      '.kvvvlvkllvvvvvvvvllkvlvvvk.',
      '.kvvllkllkkkkkkkkkkllkllvvk.',
      'kvvllkkllkBBBffBBBkllkkllvvk',
      'kvllk.kllkBBfBBfBBkllk.kllvk',
      'kvllk.kllkBBBffBBBkllk.kllvk',
      'kllk..kllkkkkkkkkkkllk..kllk',
      'kwwk..kooooookkooooook..kwwk',
      '.kk...klllkllllllklllk...kk.',
      '......klllk......klllk......',
      '.....kllllk......kllllk.....',
      '.....kkkkkk......kkkkkk.....',
    ],
  ],
  chest: [
    [
      '................',
      '................',
      '..kkkkkkkkkkkk..',
      '.kbbbbbbbbbbbbk.',
      'kbbbbbbbbbbbbbbk',
      'kbbbbbbbbbbbbbbk',
      'kooooooooooooook',
      'kkkkkkokkokkkkkk',
      'kbbbbboooobbbbbk',
      'kbbbbbokkobbbbbk',
      'kbobbbboobbbbobk',
      'kbbbbbbbbbbbbbbk',
      'kooooooooooooook',
      'kkkkkkkkkkkkkkkk',
    ],
    [
      '..kkkkkkkkkkkk..',
      '.kbbbbbbbbbbbbk.',
      'kbbbbbbbbbbbbbbk',
      'kooooooooooooook',
      'kkkkkkkkkkkkkkkk',
      'ksswossoossowssk',
      'kwoowoowwoowoowk',
      'kooooooooooooook',
      'kbbbbboooobbbbbk',
      'kbbbbbokkobbbbbk',
      'kbobbbboobbbbobk',
      'kbbbbbbbbbbbbbbk',
      'kooooooooooooook',
      'kkkkkkkkkkkkkkkk',
    ],
  ],
};

let cachedColors;

function colors() {
  if (!cachedColors) {
    const style = getComputedStyle(document.documentElement);
    cachedColors = Object.fromEntries(
      Object.entries(PALETTE).map(([key, variable]) => [
        key,
        style.getPropertyValue(variable)
      ])
    );
  }
  return cachedColors;
}

export function spriteSize(name) {
  const frame = pick(name)[0]?.[0];
  if (!frame) return undefined;
  return { w: frame[0].length, h: frame.length };
}

export function drawSprite(canvas, name, frame, { flash = false } = {}) {
  const [all, tint] = pick(name);
  const rows = all?.[frame % all.length];
  if (!rows) return;

  const w = rows[0].length;
  const h = rows.length;
  canvas.width = w;
  canvas.height = h;

  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;

  const palette = colors();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const key = rows[y][x];
      if (key === ".") continue;
      ctx.fillStyle = palette[flash ? "w" : tint[key] || key];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}
