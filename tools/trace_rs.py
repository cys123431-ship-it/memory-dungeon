# gdb 안에서 돈다. 러스트 프로그램을 한 줄씩 실행하며 함수마다 변수 값과 지금까지의 출력을 trace.json에 남긴다.
# 소유권이 다른 곳으로 옮겨 간 변수는 "옮겨 감"으로 적는다.
import gdb, json, os, re
FILES = set(os.environ['RT_FILES'].split(',')); CRATE = os.environ['RT_CRATE']; LIMIT = 300
SRC = {f: open(f, encoding='utf8').read().split('\n') for f in FILES}
for c in ('set pagination off', 'set confirm off', 'set width 0', 'set print elements 60', 'set language rust', 'skip -gfi */library/*', 'skip -gfi */rustc/*', 'skip -gfi *\\library\\*', 'break %s::main' % CRATE): gdb.execute(c, to_string=True)
MOVED = '옮겨 감'; BOX = HASBOX = any('Box' in l for s in SRC.values() for l in s); NAMES = []
def mem(a, n):
    try: return bytes(gdb.selected_inferior().read_memory(a, n)) if n else b''
    except Exception: return None
def fields(v): return {f.name: v[f] for f in v.type.fields() if f.name}
def dig(v, *names):
    for n in names: v = v[n]
    return v
def peel(v): # Unique, NonNull 같은 껍데기를 벗겨 주소를 얻는다
    while v.type.strip_typedefs().code == gdb.TYPE_CODE_STRUCT:
        fs = [f for f in v.type.fields() if v[f].type.sizeof]
        if not fs: return 0
        v = v[next((f for f in fs if f.name in ('pointer', 'ptr', 'data_ptr')), fs[0])]
    return int(v)
def vec(v): # (주소, 길이)
    return peel(dig(v, 'buf', 'inner', 'ptr')), int(v['len'])
def num(v):
    while v.type.strip_typedefs().code == gdb.TYPE_CODE_STRUCT: v = v[[f for f in v.type.fields() if v[f].type.sizeof][0]]
    return int(v)
def quote(b): 
    try: return '"%s"' % b.decode('utf8').replace('\n', '\\n')
    except Exception: return '?'
def kind(t): return re.sub(r'^&(mut )?', '', str(t.strip_typedefs()))
# gdb에서는 Box와 참조가 똑같은 포인터로 보인다. 소스에 Box가 있고, 아는 변수를 가리키지 않는 포인터를 Box로 본다
def boxed(v):
    t = v.type.strip_typedefs()
    if str(v.type).startswith('alloc::boxed::Box<'): return True
    return HASBOX and t.code == gdb.TYPE_CODE_PTR and t.target().code != gdb.TYPE_CODE_FUNC and int(v) and place(int(v), t.target().sizeof, NAMES) is None
def heap(v, out): # 이 값이 주인인 힙 주소들
    t = v.type.strip_typedefs(); n = str(t)
    try:
        if n == 'alloc::string::String': a, k = vec(v['vec']); out += [a] if num(dig(v, 'vec', 'buf', 'inner', 'cap')) else []
        elif n.startswith('alloc::vec::Vec<'):
            a, k = vec(v); e = t.template_argument(0)
            if num(dig(v, 'buf', 'inner', 'cap')): 
                out.append(a); p = gdb.Value(a).cast(e.pointer())
                for i in range(min(k, 12)): heap((p + i).dereference(), out)
        elif boxed(v): out.append(int(v) if t.code == gdb.TYPE_CODE_PTR else peel(v))
        elif t.code == gdb.TYPE_CODE_STRUCT and not n.startswith(('alloc::rc', 'alloc::sync', 'std::', 'core::cell')):
            for f in t.fields(): heap(v[f], out)
    except Exception: pass
    return out
def enum(v, names, d):
    t = v.type.strip_typedefs(); dyn = [f for f in t.fields() if not f.artificial]
    if len(dyn) != 1: return None
    f = dyn[0]; x = v[f]; inner = [g for g in x.type.fields() if not g.artificial]
    if not inner: return f.name
    vals = [val(x[g], names, d + 1) for g in inner]
    if all(re.match(r'^(__)?\d+$', g.name or '') for g in inner):
        if all(isinstance(z, str) for z in vals): return '%s(%s)' % (f.name, ', '.join(vals))
        return {'s': [[f.name, vals[0]]]} if len(vals) == 1 else {'s': [['%s %d' % (f.name, i), z] for i, z in enumerate(vals)]}
    return {'s': [['%s.%s' % (f.name, g.name), z] for g, z in zip(inner, vals)]}
def place(a, size, names):
    for p, t, nm in reversed(names):
        if a == p and (size == t.sizeof or not size): return '→' + nm
    for p, t, nm in reversed(names):
        if p <= a < p + t.sizeof:
            s = t.strip_typedefs()
            if s.code == gdb.TYPE_CODE_ARRAY: return '→%s[%d]' % (nm, (a - p) // s.target().sizeof)
            if s.code == gdb.TYPE_CODE_STRUCT:
                for f in s.fields():
                    if f.name and hasattr(f, 'bitpos') and f.bitpos // 8 == a - p and f.type.sizeof == size: return '→%s.%s' % (nm, re.sub('^__', '', f.name))
    for p, t, nm in reversed(names): # 벡터의 칸
        if str(t).startswith('alloc::vec::Vec<'):
            try:
                b, k = vec(gdb.Value(p).cast(t.pointer()).dereference()); e = t.template_argument(0).sizeof
                if e and b <= a < b + k * e: return '→%s[%d]' % (nm, (a - b) // e)
            except Exception: pass
    return None
def val(v, names, d=0):
    t = v.type.strip_typedefs(); n = str(t); c = t.code
    if d > 10: return '⋯'
    if re.match(r'core::(iter|slice::iter|str::iter|array::iter|ops::range)|alloc::vec::into_iter', n) and not n.startswith('core::ops::range'): return '반복자'
    if 'closure' in n: return '클로저'
    m = re.match(r'(std::sync::|core::cell::|std::sync::poison::)?([a-z_]+::)*(Mutex|RwLock|Ref|RefMut|MutexGuard|RwLockReadGuard|RwLockWriteGuard)<', n)
    if m and m[3] in ('Mutex', 'RwLock'): return val(v['data']['value'], names, d + 1)
    if m: # 빌린 동안만 있는 손잡이: 안의 값을 가리킨다
        tt = t.template_argument(0); q = v['lock'].dereference()['data']['value'].address if any(f.name == 'lock' for f in t.fields()) else gdb.Value(peel(v['value' if m[3].startswith('Ref') else 'data'])).cast(tt.pointer())
        a = int(q)
        for p, pt, nm in reversed(names):
            if p <= a < p + pt.sizeof: return '→' + nm
        x = val(q.dereference(), names, d + 1); return '→' + x if isinstance(x, str) else x
    if c == gdb.TYPE_CODE_ARRAY:
        k = t.range()[1] + 1; return {'a': [val(v[i], names, d + 1) for i in range(min(k, 12))]}
    if GONE and (n == 'alloc::string::String' or n.startswith('alloc::vec::Vec<') or boxed(v)) and (heap(v, []) or [0])[0] in GONE: return MOVED
    if n in ('&str', '&mut str') or n.endswith('Box<str>'): return quote(mem(int(v['data_ptr']), int(v['length'])) or b'')
    if re.match(r'^&(mut )?\[', n):
        k = int(v['length']); p = v['data_ptr']; return {'a': [val((p + i).dereference(), names, d + 1) for i in range(min(k, 12))]}
    if n == 'alloc::string::String': a, k = vec(v['vec']); return quote(mem(a, k) if k else b'')
    if n.startswith('alloc::vec::Vec<'):
        a, k = vec(v); p = gdb.Value(a).cast(t.template_argument(0).pointer()); return {'a': [val((p + i).dereference(), names, d + 1) for i in range(min(k, 12))]} if k else '[ ]'
    if n.startswith(('alloc::rc::Rc<', 'alloc::sync::Arc<')):
        q = v['ptr']['pointer']; q = q if q.type.strip_typedefs().code == gdb.TYPE_CODE_PTR else None
        if q is None: return 'Rc'
        b = q.dereference(); s = b['strong']; 
        while s.type.strip_typedefs().code == gdb.TYPE_CODE_STRUCT: s = s[s.type.fields()[0]]
        return {'s': [['값', val(b[next(f for f in b.type.fields() if f.name in ('value', 'data'))], names, d + 1)], ['주인 수', str(int(s))]]}
    if n.startswith('core::cell::Cell<'): return val(v['value']['value'], names, d + 1)
    if n.startswith('core::cell::RefCell<'): return val(v['value']['value'], names, d + 1)
    if boxed(v):
        if 'dyn ' in str(v.type): return '힙의 값'
        p = v
        while p.type.strip_typedefs().code == gdb.TYPE_CODE_STRUCT: p = p[p.type.fields()[0]]
        return {'s': [['힙', val(p.dereference(), names, d + 1)]]}
    if c == gdb.TYPE_CODE_PTR:
        a = int(v); tt = t.target(); r = place(a, tt.sizeof, names)
        if r: return r
        if 'dyn ' in n or tt.code == gdb.TYPE_CODE_FUNC: return '→함수' if tt.code == gdb.TYPE_CODE_FUNC else '→값'
        x = val(v.dereference(), names, d + 1); return '→' + x if isinstance(x, str) else x
    if n == 'char': return "'%s'" % chr(int(v))
    if n == 'bool': return 'true' if int(v) else 'false'
    if c == gdb.TYPE_CODE_FLT: return repr(float(v)) if n == 'f64' else repr(float('%.7g' % float(v)))
    if c == gdb.TYPE_CODE_INT: return str(int(v))
    if n == '()': return '()'
    if n == 'core::time::Duration': return ('%d.%09d' % (num(v['secs']), num(v['nanos']))).rstrip('0').rstrip('.') + '초'
    if n.endswith('OsString'):
        while v.type.strip_typedefs().name and not str(v.type.strip_typedefs()).startswith('alloc::vec::Vec<'): v = v[v.type.fields()[0]]
        a, k = vec(v); return quote(mem(a, k) if k else b'')
    if 'binary_heap::BinaryHeap<' in n: return val(v['data'], names, d + 1)
    if 'vec_deque::VecDeque<' in n:
        e = t.template_argument(0); a = gdb.Value(peel(dig(v, 'buf', 'inner', 'ptr'))).cast(e.pointer()); h = num(v['head']); k = num(v['len']); cap = num(dig(v, 'buf', 'inner', 'cap'))
        return {'a': [val((a + (h + i) % cap).dereference(), names, d + 1) for i in range(min(k, 12))]} if k else '[ ]'
    if n.startswith(('std::', 'alloc::', 'core::')) and not n.startswith(('core::option', 'core::result', 'core::cmp', 'alloc::borrow::Cow')):
        vis = gdb.default_visualizer(v)
        if vis and hasattr(vis, 'children'):
            ks = [x for _, x in zip(range(24), vis.children())]; hint = vis.display_hint() if hasattr(vis, 'display_hint') else ''
            if hint == 'map' and not ks: return '{ }'
            if hint == 'map': return {'s': sorted([[str(val(ks[i][1], names, d + 1)), val(ks[i + 1][1], names, d + 1)] for i in range(0, len(ks) - 1, 2)], key=lambda z: z[0])}
            got = [val(x, names, d + 1) if isinstance(x, gdb.Value) else str(x) for _, x in ks]; return {'a': got} if got else '[ ]'
        return '⋯'
    if c in (gdb.TYPE_CODE_STRUCT, gdb.TYPE_CODE_UNION, gdb.TYPE_CODE_ENUM):
        fs = t.fields()
        if c == gdb.TYPE_CODE_ENUM or any(f.artificial for f in fs) or '::' in n and fs and all(f.name == f.type.name.split('::')[-1] for f in fs if f.name and f.type.name):
            e = enum(v, names, d); 
            if e is not None: return e
            if c == gdb.TYPE_CODE_ENUM: return str(v).split('::')[-1]
        if not fs: return n.split('::')[-1]
        return {'s': [[re.sub('^__', '', f.name), val(v[f], names, d + 1)] for f in fs if f.name]}
    return str(v)
def borrowed(n, l, lv, stack): # 소스에 참조라고 적힌 이름은 주인이 아니다
    s = SRC[stack[lv][3]]; text = s[l - 1] if 0 < l <= len(s) else ''; n = re.escape(n)
    return bool(re.search(r'\b%s\b[^=,)]*=\s*&|\b%s\s*:\s*&|&(mut )?%s\b' % (n, n, n), text))
gone = {}; GONE = set()
def snap(done):
    global GONE, NAMES, HASBOX
    HASBOX = BOX
    fr = gdb.newest_frame(); stack = []
    while fr:
        s = fr.find_sal(); nm = fr.name() or ''
        if s.symtab and os.path.basename(s.symtab.filename) in FILES: stack.append((fr, nm, s.line, os.path.basename(s.symtab.filename)))
        if nm == CRATE + '::main': break
        fr = fr.older()
    stack.reverse(); rows = []; names = NAMES = []
    for lv, (fr, nm, line, f) in enumerate(stack):
        vs = []; b = fr.block(); got = set()
        # 함수의 마지막 } 에서는 변수들의 블록이 이미 닫혀 있다. 바로 앞 줄에서 본 블록으로 값을 읽는다
        if line and SRC[f][line - 1].rstrip() == '}' and BLK.get(lv, ('',))[0] == nm: b = BLK[lv][1]
        elif lv == len(stack) - 1: BLK[lv] = (nm, b)
        while b and not b.is_static and not b.is_global:
            here = []
            for s in b:
                if (s.is_variable or s.is_argument) and s.name not in got and (s.is_argument or s.line < line or done) and re.match(r'^[a-z]\w*$', s.name) and s.name not in ('iter', 'residual', 'args'):
                    got.add(s.name)
                    try:
                        x = s.value(fr)
                        if not x.is_optimized_out: here.append((s.name, x, s.line))
                    except Exception: pass
            vs = here + vs; b = b.superblock
        short = re.sub(r'<.*?>', '', nm).split('::')[-1]; short = '클로저' if 'closure' in nm else short
        rows.append((lv, short, vs)); many = len(stack) > 1
        for n, v, _ in vs:
            if v.address is not None: names.append((int(v.address), v.type, n if not many or lv == len(stack) - 1 else '%s의 %s' % (short, n)))
    # 같은 힙 주소의 주인이 둘이면 먼저 있던 쪽은 옮겨 간 것이다
    own = []
    for lv, short, vs in rows:
        for n, v, l in vs:
            k = (lv, short, n, l); h = ('rc:' + n,) if re.match(r'(std|alloc)::(collections|ffi|path)::', str(v.type.strip_typedefs())) else ('rc%d' % peel(v),) if str(v.type).startswith(('alloc::rc::Rc<', 'alloc::sync::Arc<')) else () if borrowed(n, l, lv, stack) else tuple(x for x in heap(v, []) if x); own.append((k, h))
    def said(lv): # 그 층에서 마지막으로 실행한 문장. 여러 줄에 나눠 적은 것은 한 줄로 잇는다
        if lv not in LINES: return ''
        f, l = LINES[lv]; s = [re.sub(r'"(\\.|[^"\\])*"', '""', x).split('//')[0].rstrip() for x in SRC[f]]; a = b = l - 1
        while a and s[a - 1] and not s[a - 1].endswith((';', '{', '}')): a -= 1
        while b < len(s) - 1 and not s[b].endswith((';', '{', '}')): b += 1
        return re.sub(r'\s+\.', '.', ' '.join(s[a:b + 1]))
    top = len(rows) - 1
    for i, (k, h) in enumerate(own):
        n = re.escape(k[2]); text = said(k[0])
        if k in gone and h[:1] != gone[k][2][:1]: del gone[k]
        if k in gone and k[0] == top and re.search(r'^\s*%s\s*=[^=]' % n, text): del gone[k]
        later = [x for k2, h2 in own[i + 1:] for x in h2 if not (k2 in gone and (gone[k2][1] or x in gone[k2][0]))]
        if h and str(h[0]).startswith('rc'): # Rc는 복제해도 주소가 같으므로 글로만 본다
            if re.search(r'\bdrop\(%s\)|\bin %s\s*\{|(?<![.\w])%s\.into_\w+\(' % (n, n, n), text): gone[k] = (set(), True, h)
            elif not re.match(r'\s*(print|eprint|assert|format)', text) and re.search(r'(=\s*|[(,]\s*)%s\s*[;),]' % n, text): gone[k] = (set(), True, h)
            continue
        took = {x for x in h if x in later}
        ate = h and re.search(r'\bdrop\(%s\)|\bin %s\s*\{|(?<![.\w])%s\.into_\w+\(' % (n, n, n), text)
        if took or ate:
            whole = bool(ate) or h[0] in took and (len(h) == 1 and k[3] or set(h) <= took) and bool(re.search(r'(?<![&.\w])%s(?![\w.\[!])' % n, text)) or (k in gone and gone[k][1])
            gone[k] = (took | (gone[k][0] if k in gone else set()), whole, h)
    out = []
    for lv, short, vs in rows:
        L = []
        for n, v, l in vs:
            g = gone.get((lv, short, n, l)); GONE = g[0] if g else set()
            if g and g[1]: L.append([n, MOVED]); continue
            if v.type.strip_typedefs().code == gdb.TYPE_CODE_PTR and any(int(v) in x[0] for x in gone.values()) and borrowed(n, l, lv, stack) and not any(int(v) in h for k, h in own if k not in gone): L.append([n, '끝난 참조']); continue
            HASBOX = BOX and not borrowed(n, l, lv, stack)
            try: L.append([n, val(v, names)])
            except Exception as e: L.append([n, '⋯']); ERR.append('%s: %s %s' % (n, v.type, e))
        out.append([short, L])
    for k in [k for k in gone if k[0] >= len(rows) or rows[k[0]][1] != k[1]]: del gone[k]
    return out
LINES = {}; BLK = {}; ERR = []; FILE0 = 'main.rs' if 'main.rs' in FILES else sorted(FILES)[0]
def osize():
    try: return os.path.getsize('rt.out')
    except Exception: return 0
gdb.execute('run', to_string=True)
log = []; exited = []; gdb.events.exited.connect(lambda e: exited.append(1))
while len(log) < LIMIT and not exited:
    try: fr = gdb.newest_frame()
    except gdb.error: break
    s = fr.find_sal(); f = os.path.basename(s.symtab.filename) if s.symtab else ''
    if f not in FILES or not s.line:
        up = fr.older(); ok = False
        while up:
            if (up.name() or '').startswith(CRATE + '::'): ok = True; break
            up = up.older()
        if not ok: break
        try: gdb.execute('finish', to_string=True)
        except gdb.error: break
        continue
    depth = 0; u = fr
    while u and u.name() != CRATE + '::main':
        depth += bool(u.find_sal().symtab and os.path.basename(u.find_sal().symtab.filename) in FILES); u = u.older()
    log.append([f, s.line, snap(SRC[f][s.line - 1].strip() == '}'), osize(), depth, fr.name()]); LINES = {k: v for k, v in LINES.items() if k < depth}; LINES[depth] = (f, s.line)
    try: gdb.execute('step', to_string=True)
    except gdb.error: break
json.dump({'log': log, 'full': bool(exited) or len(log) < LIMIT, 'err': ERR[:20]}, open('trace.json', 'w', encoding='utf8'), ensure_ascii=False)
if not exited:
    try: gdb.execute('kill', to_string=True)
    except gdb.error: pass
