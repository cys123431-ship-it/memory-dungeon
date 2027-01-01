// 숫자를 읽은 소리에 맞춰 조사를 붙인다: 25는, 30은
const PAIR = { 은: '는', 을: '를', 이: '가', 과: '와' };
export const josa = (num, j) => `${num}${'013678'.includes(String(num).at(-1)) ? j : PAIR[j]}`;
