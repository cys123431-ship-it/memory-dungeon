// tools/build.mjs가 만든 단원 자료를 게임이 쓰는 모양으로 바꾼다
export function fromData(data) {
  const STAGES = data.stages.map(({ list, ...stage }) => ({
    ...stage,
    make(r) {
      const d = structuredClone(list[r(0, list.length - 1)]);
      d.scene = { type: 'run', trouble: d.trouble, input: d.input, goal: ['fill', 'arrange'].includes(d.kind) ? d.goal : undefined };
      if (d.frames) d.play = () => ({ frames: d.frames });
      if (d.outcomes) {
        // 조립한 프로그램을 실제로 돌려 본 결과를 찾아 보여 준다
        d.check = (ids) => {
          const key = ids.join();
          if (key === d.solution.join() || d.also.includes(key)) return { ok: true, frames: key === d.solution.join() ? d.frames : [], msg: '' };
          const need = d.solution.length;
          if (ids.length !== need) return { ok: false, frames: [], msg: ids.length < need ? `아직 모자란다. ${need}${d.kind === 'fill' ? '칸' : '줄'}을 모두 채워야 한다.` : `너무 많이 놓았다. ${need}줄이면 된다.` };
          const [msg, out] = d.outcomes[key]; return { ok: false, frames: [], msg, out };
        };
      }
      return d;
    },
  }));
  return { CHAPTER: data.chapter, TITLES: data.titles, CONCEPTS: data.concepts, STAGES };
}
