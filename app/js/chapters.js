// 단원 목록. 고른 단원의 자료만 읽어 온다. 진도는 단원마다 따로 저장한다.
import { fromData } from './run.js';

export const BOOK = ['프로그래밍의 개념', '프로그램 작성 과정', 'C 프로그램 구성요소', '변수와 자료형', '수식과 연산자', '조건문', '반복문', '함수', '변수 범위와 순환 호출', '배열', '포인터', '문자와 문자열', '구조체', '포인터 활용', '스트림과 파일 입출력', '전처리와 다중 소스 파일', '동적 메모리'];
// 단원마다 문제 수. 0이면 아직 들어갈 수 없다
export const COUNT = [20, 13, 13, 13, 13, 13, 13, 13, 13, 13, 15, 13, 13, 13, 13, 13, 13];
export async function load(no) {
  if (no === 1) return import('./ch01.js');
  if (no === 11) return import('./ch11.js');
  return fromData((await import(`./data/ch${String(no).padStart(2, '0')}.js`)).default);
}
// 11장은 처음 만든 판이라 저장 이름이 다르다. 바꾸면 하던 진도가 사라진다
export const saveKey = (no) => (no === 11 ? 'memdungeon-v1' : `memdungeon-ch${no}`);
