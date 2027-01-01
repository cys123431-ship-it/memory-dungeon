# 원고 고치기 도우미: patch.py 단원 < 고칠 목록. "<<<\n옛\n===\n새\n>>>" 묶음. 옛 글은 원고에 꼭 한 번 있어야 한다. "@@id\n새 문제 전체\n>>>"는 그 문제를 통째로 바꾼다
import re, sys
no = int(sys.argv[1]); p = 'content/ch%02d.txt' % no; t = open(p, encoding='utf8').read().replace('\r', ''); src = sys.stdin.buffer.read().decode('utf8').replace('\r', ''); bad = 0
for m in re.finditer(r'^<<<\n(.*?)\n===\n(.*?)\n?>>>$', src, re.S | re.M):
    a, b = m.groups()
    if t.count(a) != 1: print('!!', t.count(a), a[:70]); bad = 1; continue
    t = t.replace(a, b)
for m in re.finditer(r'^@@(\w+)\n(.*?)\n>>>$', src, re.S | re.M):
    i, body = m.groups(); r = re.compile(r'^== %s \|.*?(?=^== |\Z)' % i, re.S | re.M)
    if len(r.findall(t)) != 1: print('!! id', i); bad = 1; continue
    t = r.sub(lambda _: body + '\n\n', t)
open(p, 'w', encoding='utf8', newline='\n').write(t.rstrip() + '\n'); sys.exit(bad)
