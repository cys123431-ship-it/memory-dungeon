// C와 러스트 단원이 함께 쓰는 글 검사: 말투, 조사, 깨진 글자, 설명 길이, 답이 미리 보이는지
export function checkText(v, at) {
  const all = [v.say, v.ask, v.explain, ...(v.hints || []), ...(v.options || []).map((o) => o.text)].join('\n');
  if (/생각해 보자|살펴보자|알아보자/.test(all)) at('설명 대신 생각해 보라고만 했다');
  { const m = all.match(/.{0,10}(?<![\w.])\d*([2459](은|을|이|과)|[013678](는|를|가|와))(?![가-힣])/); if (m) at(`숫자 뒤 조사: ${m[0]}`); }
  if (/\ufffd|필라|필도|핏도|필야|핏다|핏서/.test(all)) at(`깨진 글자: ${all.match(/.{0,8}(\ufffd|필라|필도|핏도|필야|핏다|핏서)/)[0]}`);
  if (/[\u4e00-\u9fff]/.test(all)) at('한자가 있다'); if (/—|단순히/.test(all)) at('줄표나 "단순히"가 있다');
  if (/(합니다|입니다|하세요|해요|습니다)/.test(all)) at('말끝이 다르다'); if (/\*\*[가-힣]|`/.test(all)) at('꾸밈 표시가 그대로 나온다');
  if (v.say.length < 90) at(`설명이 짧다(${v.say.length}자)`); if (v.say.length > 620) at(`설명이 길다(${v.say.length}자)`);
  // 답을 미리 말하지 않는다: 여러 글자 출력이 설명에 그대로 있으면 안 된다
  const right = v.options?.find((o) => o.ok)?.text; if (v.kind === 'choice' && right.length > 5 && v.say.includes(right)) at(`설명에 정답이 그대로 있다: ${right}`);
  if (v.kind === 'choice' && v.options.length >= 3 && v.options.every((o) => o.ok || o.text.length * 2 < right.length) && right.length > 30) at('정답만 눈에 띄게 길다');
}
