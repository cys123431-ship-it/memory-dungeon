// 웹앱으로 쓰는 데 필요한 것: 인터넷 없이 열기, 앱으로 설치, PC 주소에서 하던 진도 옮기기.
// 진도를 읽는 코드보다 먼저 실행되어야 하므로 game.js가 맨 처음 불러온다.
const HOME = 'https://cys123431-ship-it.github.io/memory-dungeon/';
const MINE = /^memdungeon-[a-z0-9]+$/;
const local = /^(127\.|192\.168\.|localhost$)/.test(location.hostname);

// 주소의 # 뒤는 서버로 보내지지 않는다. 그래서 진도를 여기에 실어 옮긴다
const pack = () => encodeURIComponent(JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => MINE.test(k)).map((k) => [k, localStorage.getItem(k)]))));
function receive() {
  if (!location.hash.startsWith('#save=')) return;
  try {
    const save = Object.entries(JSON.parse(decodeURIComponent(location.hash.slice(6)))).filter(([k, v]) => MINE.test(k) && typeof v === 'string' && v.length < 200000);
    const clash = save.some(([k, v]) => localStorage.getItem(k) !== null && localStorage.getItem(k) !== v);
    if (save.length && (!clash || confirm('이 앱에 이미 진도가 있다. 옮겨 온 진도로 바꿀까?'))) for (const [k, v] of save) localStorage.setItem(k, v);
  } catch {
    // 주소가 잘려서 읽을 수 없으면 옮기지 않고 그냥 시작한다
  }
  history.replaceState(null, '', location.pathname + location.search);
}
receive();

function addButton(text, act) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'secondary'; b.textContent = text; b.addEventListener('click', () => act(b));
  document.getElementById('soundButton').before(b);
}
if (local) addButton('웹앱으로 진도 옮기기', () => { location.href = `${HOME}#save=${pack()}`; });

addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  addButton('앱으로 설치', (b) => { b.remove(); event.prompt(); });
}, { once: true });

// PC에서 고치며 볼 때는 옛 파일이 남지 않게 끈다. 시험할 때만 ?sw=1로 켠다
if ('serviceWorker' in navigator && (!local || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
// 폰의 저장 공간이 모자랄 때 브라우저가 진도를 지우지 않게 부탁한다
navigator.storage?.persist?.().catch(() => {});
