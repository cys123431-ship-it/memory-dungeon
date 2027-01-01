// 만든 자료를 눈으로 훑어보는 도구: node tools/show.mjs 단원 [문제 id]
const [no, id] = process.argv.slice(2); const d = (await import(`../app/js/data/ch${no.padStart(2, '0')}.js`)).default;
for (const s of d.stages) if (!id || s.id === id) for (const [k, v] of s.list.entries()) { console.log(`${s.id}#${k} [${v.kind}] 답: ${JSON.stringify(v.options?.find((o) => o.ok)?.text ?? v.goal)}${v.trouble ? ` | ${v.trouble.text}` : ''}${v.also?.length ? ` | 다른 답 ${v.also}` : ''} | 장면 ${v.frames?.length || 0}`); if (id) for (const f of v.frames || []) console.log('  ', JSON.stringify(f)); }
