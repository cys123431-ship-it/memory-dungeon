// 단원 목록. 고른 단원의 자료만 읽어 온다. 진도는 단원마다 따로 저장한다.
import { fromData } from './run.js';

export const BOOK = ['프로그래밍의 개념', '프로그램 작성 과정', 'C 프로그램 구성요소', '변수와 자료형', '수식과 연산자', '조건문', '반복문', '함수', '변수 범위와 순환 호출', '배열', '포인터', '문자와 문자열', '구조체', '포인터 활용', '스트림과 파일 입출력', '전처리와 다중 소스 파일', '동적 메모리'];
// 단원마다 문제 수. 0이면 아직 들어갈 수 없다
export const COUNT = [20, 13, 13, 13, 13, 13, 13, 13, 13, 13, 15, 13, 13, 13, 13, 13, 13];
// 러스트 단원 번호는 100 + 책의 장 번호다(0장부터 있다)
const RUST = ['시작하며', '브라우저에서 러스트 실행하기', '타입과 출력', '가변, 메모리, 문자열', '참조와 소유권', '배열, 벡터, 튜플', '흐름 제어, 구조체, 열거형', '메서드와 구조 분해', '제네릭, Option, Result', '해시맵과 다른 컬렉션', '트레이트', '반복자와 클로저', '수명과 내부 가변성', '타입 별칭, todo!, Rc', '스레드와 채널', '문서 읽기와 속성', 'Box', 'Default와 빌더 패턴', '모듈과 테스트', '외부 크레이트', '표준 라이브러리 둘러보기', '매크로 만들기', '내 컴퓨터에서 러스트 쓰기'];
const RUST_COUNT = [7, 8, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 10, 13, 13, 13, 8, 13, 13, 13];
export const TRACKS = [
  { id: 'c', name: 'C', nos: BOOK.map((_, i) => i + 1) },
  { id: 'rust', name: '러스트', nos: RUST.map((_, i) => 100 + i), credit: '차례와 내용은 Dave MacLeod의 Easy Rust(MIT 라이선스)를 따랐다. 문제와 설명은 새로 썼다.' },
];
export const trackOf = (no) => TRACKS[no >= 100 ? 1 : 0];
export const countOf = (no) => (no >= 100 ? RUST_COUNT[no - 100] : COUNT[no - 1]) || 0;
export const labelOf = (no) => (no >= 100 ? `러스트 ${no - 100}장 ${RUST[no - 100]}` : `${no}장 ${BOOK[no - 1]}`);
export async function load(no) {
  if (no >= 100) return fromData((await import(`./data/r${String(no - 100).padStart(2, '0')}.js`)).default);
  if (no === 1) return import('./ch01.js');
  if (no === 11) return import('./ch11.js');
  return fromData((await import(`./data/ch${String(no).padStart(2, '0')}.js`)).default);
}
// 11장은 처음 만든 판이라 저장 이름이 다르다. 바꾸면 하던 진도가 사라진다
export const saveKey = (no) => (no === 11 ? 'memdungeon-v1' : `memdungeon-ch${no}`);
