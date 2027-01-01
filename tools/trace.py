# gdb 안에서 돈다. 한 줄씩 실행하며 층(함수)마다 변수 값과 지금까지의 출력을 trace.json에 남긴다.
import gdb, json, os
FILES = set(os.environ['RT_FILES'].split(',')); LIMIT = 260
for c in ('set pagination off', 'set confirm off', 'set width 0', 'set print elements 40', 'skip file rt.c', 'break main'): gdb.execute(c, to_string=True)
T = gdb; PTR = gdb.TYPE_CODE_PTR; ARR = gdb.TYPE_CODE_ARRAY; ST = gdb.TYPE_CODE_STRUCT; UN = gdb.TYPE_CODE_UNION
inf = gdb.selected_inferior
def raw(v):
    try: return bytes(inf().read_memory(int(v.address), v.type.sizeof))
    except Exception: return b''
def ch(n):
    n &= 255
    if n == 0: return "'\\0'"
    if n == 10: return "'\\n'"
    if n == 9: return "'\\t'"
    return "'%c'" % n if 32 <= n < 127 else str(n - 256 if n > 127 else n)
def blocks():
    n = int(gdb.parse_and_eval('rt_n')); t = gdb.parse_and_eval('rt_blocks'); return [(int(t[i]['p']), int(t[i]['size']), int(t[i]['freed'])) for i in range(n)]
def place(addr, size, names, blk):
    best = None
    for (a, t, nm) in names:
        if a <= addr < a + max(t.sizeof, 1) and (best is None or t.sizeof <= best[1].sizeof): best = (a, t, nm)
    if best:
        a, t, nm = best; off = addr - a; tt = t.strip_typedefs()
        if tt.code == ARR:
            e = tt.target().strip_typedefs()
            if off == 0 and size == t.sizeof: return '→' + nm
            i = off // e.sizeof; off %= e.sizeof; nm += '[%d]' % i
            if e.code == ARR and size < e.sizeof: nm += '[%d]' % (off // e.target().sizeof)
        elif off and tt.code == ST:
            for f in tt.fields():
                if f.bitpos // 8 == off: nm += '.' + f.name
        return '→' + nm
    for i, (p, s, fr) in enumerate(blk):
        if p <= addr < p + max(s, 1): return '→#%d%s' % (i + 1, '' if addr == p else '[%d]' % ((addr - p) // max(size, 1)))
    return None
def val(v, names, blk, depth=0):
    t = v.type.strip_typedefs(); c = t.code
    if c == ARR:
        n = t.range()[1] + 1; return {'a': [val(v[i], names, blk, depth + 1) for i in range(min(n, 16))]}
    if c == ST or c == UN: return {'s': [[f.name, val(v[f.name], names, blk, depth + 1)] for f in t.fields() if f.name]}
    bf = v.is_lazy or True
    b = raw(v) if v.address is not None else b'x'
    if b and all(x == 0xFE for x in b): return '?'
    if c == PTR:
        a = int(v); tt = t.target().strip_typedefs()
        if a == 0: return 'NULL'
        if tt.code == gdb.TYPE_CODE_FUNC:
            f = gdb.block_for_pc(a); return '→' + (f.function.name if f and f.function else '함수')
        sz = tt.sizeof if tt.code != gdb.TYPE_CODE_VOID else 1
        p = place(a, sz, names, blk)
        if p: return p
        if tt.code == gdb.TYPE_CODE_INT and tt.sizeof == 1:
            try: return '"%s"' % v.string(length=-1)[:24].replace('\n', '\\n')
            except Exception: return '→?'
        if 'iobuf' in str(t) or 'FILE' in str(v.type): return '열린 파일'
        return '→?'
    if c == gdb.TYPE_CODE_INT and t.sizeof == 1 and 'unsigned' not in str(t): return ch(int(v))
    if c == gdb.TYPE_CODE_FLT:
        return ('%.6g' % float(v))
    if c == gdb.TYPE_CODE_BOOL: return str(int(v))
    if c == gdb.TYPE_CODE_ENUM: return str(v)
    try: return str(int(v))
    except Exception: return str(v)
def snap():
    fr = gdb.newest_frame(); stack = []; names = []
    while fr:
        s = fr.find_sal(); nm = fr.name()
        if s.symtab and os.path.basename(s.symtab.filename) in FILES: stack.append((fr, nm, s.line))
        if nm == 'main': break
        fr = fr.older()
    stack.reverse(); rows = []; seen_g = []
    for fr, nm, line in stack:
        vs = []; b = fr.block(); got = set()
        while b and not b.is_static and not b.is_global:
            here = []
            for s in b:
                if (s.is_variable or s.is_argument) and s.name not in got and (s.is_argument or s.line < line or (s.line == line and False)) and not s.name.startswith('__'):
                    got.add(s.name); here.append((s, s.value(fr)))
            vs = here + vs; b = b.superblock
        rows.append([nm, vs])
    b = stack[-1][0].block()
    for bb in (b.global_block, b.static_block):
        for s in bb:
            if s.is_variable and s.symtab and os.path.basename(s.symtab.filename) in FILES and s.name not in [x[0].name for x in seen_g]: seen_g.append((s, s.value()))
    if seen_g: rows.insert(0, ['전역', sorted(seen_g, key=lambda x: x[0].line)])
    many = len([1 for r in rows if r[0] != '전역']) > 1
    for nm, vs in rows:
        for s, v in vs:
            if v.address is not None: names.append((int(v.address), v.type, s.name if not many or nm in ('전역', rows[-1][0]) else nm + '의 ' + s.name))
    blk = blocks(); out = []
    for nm, vs in rows:
        L = []
        for s, v in vs:
            try: L.append([s.name, val(v, names, blk)])
            except Exception as e: L.append([s.name, '?'])
        out.append([nm, L])
    # 빌린 칸: 가리키는 포인터의 자료형으로 나눠 보인다
    types = {}
    def learn(v):
        t = v.type.strip_typedefs()
        if t.code == PTR:
            a = int(v)
            for i, (p, s, f) in enumerate(blk):
                if p == a and t.target().strip_typedefs().code not in (gdb.TYPE_CODE_VOID, gdb.TYPE_CODE_FUNC) and i not in types:
                    types[i] = t.target().strip_typedefs()
                    if types[i].code == ST and not f: learn(v.dereference())
        elif t.code == ST:
            for f in t.fields(): learn(v[f.name])
        elif t.code == ARR:
            for i in range(min(t.range()[1] + 1, 8)): learn(v[i])
    for nm, vs in rows:
        for s, v in vs:
            try: learn(v)
            except Exception: pass
    heap = []
    for i, (p, s, f) in enumerate(blk):
        if f: heap.append(['#%d' % (i + 1), '반납함']); continue
        t = types.get(i) or LAST.get(i)
        if t is None: heap.append(['#%d' % (i + 1), '%d바이트' % s]); continue
        LAST[i] = t; n = max(1, s // t.sizeof); base = gdb.Value(p).cast(t.pointer())
        cells = [val((base + k).dereference(), names, blk) for k in range(min(n, 12))]
        heap.append(['#%d' % (i + 1), cells[0] if n == 1 else {'a': cells}])
    if heap: out.append(['빌린 메모리', heap])
    return out
LAST = {}
def osize():
    try: return os.path.getsize('rt.out')
    except Exception: return 0
gdb.execute('run', to_string=True)
log = []; exited = []
gdb.events.exited.connect(lambda e: exited.append(1))
while len(log) < LIMIT and not exited:
    try: fr = gdb.newest_frame()
    except gdb.error: break
    s = fr.find_sal(); f = os.path.basename(s.symtab.filename) if s.symtab else ''
    if f not in FILES:
        up = fr.older(); ok = False
        while up:
            if up.name() == 'main': ok = True; break
            up = up.older()
        if not ok: break
        gdb.execute('finish', to_string=True); continue
    log.append([f, s.line, snap(), osize()])
    try: gdb.execute('step', to_string=True)
    except gdb.error: break
json.dump({'log': log, 'full': bool(exited) or len(log) < LIMIT}, open('trace.json', 'w', encoding='utf8'), ensure_ascii=False)
if not exited: gdb.execute('kill', to_string=True)
