# tests/audit.mjs가 잰 것을 종류별로 모아 보여 준다: python -X utf8 tests/audit-sum.py
import json,collections,re
c=collections.defaultdict(list); h=[]
for n in range(1,18):
    for r in json.load(open(f'tests/shots/audit/ch{n}.json',encoding='utf8'))['rows']:
        h.append((r['firstTap'],n,r['no'],r.get('h_q')))
        for s,v in r['issues'].items():
            for x in v:
                if 'enemy-' in x and '0.00' in x: continue  # 쓰러져 사라진 몬스터의 이름표
                c[s+' '+re.sub(r':.*?(?= [\d.]+(x|px|$)|$)','',x)].append(f'{n}-{r["no"]}')
for k,v in sorted(c.items(),key=lambda t:-len(t[1])): print(len(v),k,v[:5])
print('첫 단추까지 긴 문제',sorted(h)[-25:],'| 740 넘는 문제',sum(x[0]>700 for x in h),'/',len(h))
