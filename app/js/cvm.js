export function createVM(vars) {
  let next = 1000;
  const cells = vars.map(v => {
    if (v.type === "int*") next = Math.ceil(next / 8) * 8;
    const size = v.type === "int*" ? 8 : 4;
    const cell = {
      name: v.name,
      type: v.type,
      addr: next,
      size,
      value: v.value
    };
    next += size;
    return cell;
  });

  for (const c of cells) {
    if (c.type === "int") {
      c.value = c.value === null ? null : c.value | 0;
    } else if (c.value && typeof c.value === "object") {
      const target = cells.find(x => x.name === c.value.to);
      c.value = target ? target.addr : null;
    }
  }
  return makeVM(cells);
}

function makeVM(initialCells) {
  const cells = copyCells(initialCells);

  const vm = {
    cells,
    get(name) {
      const c = cells.find(x => x.name === name);
      return c && c.value;
    },
    cell(name) {
      return cells.find(x => x.name === name);
    },
    at(addr) {
      return cells.find(x => x.addr === addr);
    },
    clone() {
      return makeVM(cells);
    },
    run(src, opts = {}) {
      const steps = [];
      try {
        const statements = parseProgram(String(src));
        validateProgram(statements, cells, opts);

        const runtime = {
          vmCells: cells,
          writes: [],
          reads: [],
          sealed: new Set(opts.sealed || [])
        };

        for (const statement of statements) {
          runtime.writes = [];
          runtime.reads = [];

          if (statement.kind === "decl") {
            for (const d of statement.decls) {
              const type = d.ptr ? "int*" : "int";
              const cell = addCell(cells, d.name, type);
              if (d.init) {
                const value = evalExpr(d.init, runtime);
                writeCell(cell, value, runtime);
              }
            }
          } else if (statement.kind === "expr") {
            evalExpr(statement.expr, runtime);
          }

          steps.push({
            line: statement.line,
            text: statement.text,
            writes: runtime.writes.map(w => ({ ...w })),
            reads: runtime.reads.slice(),
            cells: copyCells(cells)
          });
        }

        return { ok: true, error: null, steps };
      } catch (e) {
        if (!(e instanceof VMError)) console.error(e);
        const error = e instanceof VMError
          ? { kind: e.kind, line: e.line, msg: e.message }
          : {
              kind: "syntax",
              line: 1,
              msg: "1번째 줄의 문법이 맞지 않는다."
            };
        return { ok: false, error, steps };
      }
    }
  };
  return vm;
}

function copyCells(cells) {
  return cells.map(c => ({
    name: c.name,
    type: c.type,
    addr: c.addr,
    size: c.size,
    value: c.value
  }));
}

function addCell(cells, name, type) {
  let addr = 1000;
  if (cells.length) {
    const last = cells[cells.length - 1];
    addr = last.addr + last.size;
  }
  if (type === "int*") addr = Math.ceil(addr / 8) * 8;
  const cell = {
    name,
    type,
    addr,
    size: type === "int*" ? 8 : 4,
    value: null
  };
  cells.push(cell);
  return cell;
}

/* l, m, n, r은 받침 있는 소리로 읽는다(엘, 엠, 엔, 알) */
function josa(name) {
  return name + (/^[lmnr]$|값$/.test(name) ? "은" : "는");
}

class VMError extends Error {
  constructor(kind, line, msg) {
    super(msg);
    this.kind = kind;
    this.line = line;
  }
}

function fail(kind, line, msg) {
  throw new VMError(kind, line, msg);
}

/* ---------- lexer and parser ---------- */

function parseProgram(src) {
  const tokens = lex(src);
  let pos = 0;

  const peek = (n = 0) => tokens[Math.min(pos + n, tokens.length - 1)];
  const take = () => tokens[pos++];
  const match = value => {
    if (peek().v === value) {
      pos++;
      return true;
    }
    return false;
  };

  function syntax(token = peek()) {
    fail("syntax", token.line, `${token.line}번째 줄의 문법이 맞지 않는다.`);
  }

  function semicolon(statement) {
    const token = peek();
    if (!match(";")) {
      if (token.eof || (!["(", ")"].includes(token.v))) {
        fail("syntax", tokens[pos - 1].line, "문장 끝에 ;이 빠졌다.");
      }
      syntax(token);
    }
    const end = tokens[pos - 1].end;
    statement.text = src.slice(statement.start, end).trim().replace(/\s+/g, " ");
    return statement;
  }

  function primary() {
    const token = peek();
    if (token.kind === "num") {
      take();
      // 0으로 시작하는 수는 C에서 8진수다
      if (/^0\d/.test(token.v) && !/^0[0-7]+$/.test(token.v)) syntax(token);
      return { kind: "num", value: (token.v[0] === "0" ? parseInt(token.v, 8) : Number(token.v)) | 0, line: token.line };
    }
    if (token.v === "NULL") {
      take();
      return { kind: "null", line: token.line };
    }
    if (token.kind === "id" && token.v !== "int") {
      take();
      return { kind: "ident", name: token.v, line: token.line };
    }
    if (match("(")) {
      const expr = assignment();
      if (!match(")")) syntax();
      return expr;
    }
    syntax(token);
  }

  function postfix() {
    let expr = primary();
    while (peek().v === "++" || peek().v === "--") {
      const token = take();
      expr = { kind: "post", op: token.v, expr, line: token.line };
    }
    return expr;
  }

  function unary() {
    const token = peek();
    if (["++", "--"].includes(token.v)) {
      take();
      return {
        kind: "pre",
        op: token.v,
        expr: unary(),
        line: token.line
      };
    }
    if (["&", "*", "+", "-"].includes(token.v)) {
      take();
      return {
        kind: "unary",
        op: token.v,
        expr: unary(),
        line: token.line
      };
    }
    return postfix();
  }

  function multiplicative() {
    let expr = unary();
    while (["*", "/", "%"].includes(peek().v)) {
      const token = take();
      expr = {
        kind: "binary",
        op: token.v,
        left: expr,
        right: unary(),
        line: token.line
      };
    }
    return expr;
  }

  function additive() {
    let expr = multiplicative();
    while (["+", "-"].includes(peek().v)) {
      const token = take();
      expr = {
        kind: "binary",
        op: token.v,
        left: expr,
        right: multiplicative(),
        line: token.line
      };
    }
    return expr;
  }

  function assignment() {
    const left = additive();
    if (["=", "+=", "-=", "*=", "/=", "%="].includes(peek().v)) {
      const token = take();
      return {
        kind: "assign",
        op: token.v,
        left,
        right: assignment(),
        line: token.line
      };
    }
    return left;
  }

  function declaration() {
    const first = take();
    const decls = [];
    do {
      const ptr = match("*");
      if (peek().v === "*") syntax();
      const name = peek();
      if (name.kind !== "id" || ["int", "NULL"].includes(name.v)) syntax(name);
      take();
      let init = null;
      if (match("=")) init = assignment();
      decls.push({ name: name.v, ptr, init, line: name.line });
    } while (match(","));
    return semicolon({
      kind: "decl",
      decls,
      line: first.line,
      start: first.start,
      text: ""
    });
  }

  const result = [];
  while (!peek().eof) {
    const token = peek();
    if (match(";")) {
      result.push({
        kind: "empty",
        line: token.line,
        start: token.start,
        text: ";"
      });
    } else if (token.v === "int") {
      result.push(declaration());
    } else {
      const expr = assignment();
      result.push(semicolon({
        kind: "expr",
        expr,
        line: expr.line,
        start: token.start,
        text: ""
      }));
    }
  }
  return result;
}

function lex(src) {
  const tokens = [];
  let i = 0;
  let line = 1;

  function syntax(at = line) {
    fail("syntax", at, `${at}번째 줄의 문법이 맞지 않는다.`);
  }

  while (i < src.length) {
    const c = src[i];

    if (/\s/.test(c)) {
      if (c === "\n") line++;
      i++;
      continue;
    }
    if (src.startsWith("//", i)) {
      i += 2;
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (src.startsWith("/*", i)) {
      const startLine = line;
      i += 2;
      while (i < src.length && !src.startsWith("*/", i)) {
        if (src[i] === "\n") line++;
        i++;
      }
      if (i >= src.length) syntax(startLine);
      i += 2;
      continue;
    }

    const start = i;
    const tokenLine = line;

    if (/[0-9]/.test(c)) {
      i++;
      while (i < src.length && /[0-9]/.test(src[i])) i++;
      tokens.push({
        kind: "num",
        v: src.slice(start, i),
        start,
        end: i,
        line: tokenLine
      });
      continue;
    }

    if (/[A-Za-z_]/.test(c)) {
      i++;
      while (i < src.length && /[A-Za-z0-9_]/.test(src[i])) i++;
      tokens.push({
        kind: "id",
        v: src.slice(start, i),
        start,
        end: i,
        line: tokenLine
      });
      continue;
    }

    const two = src.slice(i, i + 2);
    if (["++", "--", "+=", "-=", "*=", "/=", "%="].includes(two)) {
      i += 2;
      tokens.push({
        kind: "op",
        v: two,
        start,
        end: i,
        line: tokenLine
      });
      continue;
    }

    if ("=&*+-/%,();".includes(c)) {
      i++;
      tokens.push({
        kind: "op",
        v: c,
        start,
        end: i,
        line: tokenLine
      });
      continue;
    }

    syntax(tokenLine);
  }

  tokens.push({
    kind: "eof",
    v: "",
    start: src.length,
    end: src.length,
    line,
    eof: true
  });
  return tokens;
}

/* ---------- compile-time checks ---------- */

function validateProgram(statements, cells, opts) {
  const env = new Map(cells.map(c => [c.name, c.type]));
  const sealed = new Set(opts.sealed || []);
  let pointerDeclarations = 0;

  for (const statement of statements) {
    if (statement.kind === "decl") {
      for (const d of statement.decls) {
        if (env.has(d.name)) {
          fail("redeclare", d.line, `${josa(d.name)} 이미 있는 이름이다. 변수를 만들 때는 p처럼 새 이름을 쓴다.`);
        }
        const type = d.ptr ? "int*" : "int";
        env.set(d.name, type);

        if (d.ptr) {
          pointerDeclarations++;
          if (
            opts.maxPtrDecl !== undefined &&
            pointerDeclarations > opts.maxPtrDecl
          ) {
            fail(
              "limit",
              d.line,
              `포인터는 ${opts.maxPtrDecl}개만 만들 수 있다.`
            );
          }
        }
        if (d.init) {
          const info = checkExpr(d.init, env, sealed);
          checkAssignment(type, d.init, info, d.line, d.name);
        }
      }
    } else if (statement.kind === "expr") {
      checkExpr(statement.expr, env, sealed);
    }
  }
}

function pointer(type) {
  return type.endsWith("*");
}

function pointee(type) {
  return type.slice(0, -1);
}

function pointed(type) {
  return type + "*";
}

function directName(node) {
  return node.kind === "ident" ? node.name : null;
}

function assignmentMessage(left) {
  return directName(left) || "이 값";
}

function checkAssignment(leftType, leftNode, right, line, explicitName) {
  const name = explicitName || assignmentMessage(leftNode);

  if (leftType === "int") {
    if (pointer(right.type)) {
      fail(
        "type",
        line,
        `${josa(name)} 정수 칸이다. 주소는 넣을 수 없다.`
      );
    }
    return;
  }

  if (right.type === "int") {
    if (right.c === 0) return;
    fail(
      "type",
      line,
      `${name}에는 주소를 넣어야 한다. 정수는 넣을 수 없다.`
    );
  }

  if (!right.null && right.type !== leftType) {
    fail("type", line, `${name}에는 ${leftType} 주소를 넣어야 한다.`);
  }
}

function checkLValue(node, info, line) {
  if (!info.lvalue) {
    fail("type", line, "= 왼쪽에는 변수나 *p가 와야 한다.");
  }
}

function checkSealed(info, sealed, line) {
  const name = info.lvalue && info.lvalue.direct;
  if (name && sealed.has(name)) {
    fail("sealed", line, `${josa(name)} 봉인됐다. 이름으로는 바꿀 수 없다.`);
  }
}

function checkExpr(node, env, sealed) {
  switch (node.kind) {
    case "num":
      return { type: "int", c: node.value, lvalue: null, null: false };

    case "null":
      return { type: "int*", lvalue: null, null: true };

    case "ident": {
      if (!env.has(node.name)) {
        fail(
          "undeclared",
          node.line,
          `${node.name}${/^[lmnr]$/.test(node.name) ? "이라는" : "라는"} 변수는 없다.`
        );
      }
      return {
        type: env.get(node.name),
        lvalue: { direct: node.name },
        null: false
      };
    }

    case "unary": {
      const value = checkExpr(node.expr, env, sealed);

      if (node.op === "&") {
        if (!value.lvalue) {
          fail("type", node.line, "&는 변수에만 붙일 수 있다.");
        }
        return {
          type: pointed(value.type),
          lvalue: null,
          addressOf: value.lvalue,
          null: false
        };
      }

      if (node.op === "*") {
        if (!pointer(value.type)) {
          const name = directName(node.expr) || "이 값";
          fail(
            "type",
            node.line,
            `${josa(name)} 포인터가 아니라서 *를 붙일 수 없다.`
          );
        }

        let lvalue = { direct: null };
        if (node.expr.kind === "unary" && node.expr.op === "&") {
          lvalue = value.addressOf;
        }
        return {
          type: pointee(value.type),
          lvalue,
          null: false
        };
      }

      if (pointer(value.type)) {
        fail("type", node.line, "포인터로는 이 계산을 할 수 없다.");
      }
      return {
        type: "int",
        c: value.c === undefined
          ? undefined
          : node.op === "-"
            ? (-value.c) | 0
            : value.c,
        lvalue: null,
        null: false
      };
    }

    case "pre":
    case "post": {
      const target = checkExpr(node.expr, env, sealed);
      checkLValue(node.expr, target, node.line);
      checkSealed(target, sealed, node.line);
      return { type: target.type, lvalue: null, null: false };
    }

    case "binary": {
      const a = checkExpr(node.left, env, sealed);
      const b = checkExpr(node.right, env, sealed);
      const ap = pointer(a.type);
      const bp = pointer(b.type);
      let result;

      if (node.op === "+") {
        if (ap && bp) {
          fail("type", node.line, "포인터로는 이 계산을 할 수 없다.");
        }
        if (ap && !bp) result = a.type;
        else if (!ap && bp) result = b.type;
        else result = "int";
      } else if (node.op === "-") {
        if (ap && bp) {
          if (a.type !== b.type) {
            fail("type", node.line, "포인터로는 이 계산을 할 수 없다.");
          }
          result = "int";
        } else if (ap) {
          result = a.type;
        } else if (bp) {
          fail("type", node.line, "포인터로는 이 계산을 할 수 없다.");
        } else {
          result = "int";
        }
      } else {
        if (ap || bp) {
          fail("type", node.line, "포인터로는 이 계산을 할 수 없다.");
        }
        result = "int";
      }

      let c;
      if (
        result === "int" &&
        a.type === "int" &&
        b.type === "int" &&
        a.c !== undefined &&
        b.c !== undefined
      ) {
        if (node.op === "+") c = (a.c + b.c) | 0;
        if (node.op === "-") c = (a.c - b.c) | 0;
        if (node.op === "*") c = Math.imul(a.c, b.c);
        if (node.op === "/" && b.c !== 0) c = Math.trunc(a.c / b.c) | 0;
        if (node.op === "%" && b.c !== 0) c = (a.c % b.c) | 0;
      }

      return { type: result, c, lvalue: null, null: false };
    }

    case "assign": {
      const left = checkExpr(node.left, env, sealed);
      const right = checkExpr(node.right, env, sealed);
      checkLValue(node.left, left, node.line);
      checkSealed(left, sealed, node.line);

      if (node.op === "=") {
        checkAssignment(left.type, node.left, right, node.line);
      } else {
        const op = node.op[0];
        if (pointer(left.type)) {
          if (
            !["+=", "-="].includes(node.op) ||
            right.type !== "int"
          ) {
            fail("type", node.line, "포인터로는 이 계산을 할 수 없다.");
          }
        } else {
          if (pointer(right.type)) {
            if (op === "+" || op === "-") {
              fail(
                "type",
                node.line,
                `${josa(assignmentMessage(node.left))} 정수 칸이다. 주소는 넣을 수 없다.`
              );
            }
            fail("type", node.line, "포인터로는 이 계산을 할 수 없다.");
          }
        }
      }
      return { type: left.type, lvalue: null, null: false };
    }
  }
}

/* ---------- execution ---------- */

function runtimeCell(cells, name) {
  return cells.find(c => c.name === name);
}

function uninitMessage(cell) {
  return cell.type === "int*"
    ? `${cell.name}에는 아직 주소가 없다. 어디로 날아갈지 모른다.`
    : `${cell.name}에는 아직 값이 없다.`;
}

function readCell(cell, runtime, line) {
  runtime.reads.push(cell.addr);
  if (cell.value === null) fail("uninit", line, uninitMessage(cell));
  return { type: cell.type, value: cell.value };
}

function writeCell(cell, value, runtime) {
  const old = cell.value;
  cell.value = cell.type === "int" ? value.value | 0 : value.value;
  runtime.writes.push({
    addr: cell.addr,
    name: cell.name,
    type: cell.type,
    old,
    value: cell.value
  });
}

function pointerName(node) {
  if (node.kind === "ident") return node.name;
  if (node.kind === "pre" || node.kind === "post") {
    return pointerName(node.expr);
  }
  return "이 값";
}

function incrementValue(value, direction) {
  if (value.type === "int") {
    return {
      type: "int",
      value: direction === "++" ? (value.value + 1) | 0 : (value.value - 1) | 0
    };
  }
  const size = pointee(value.type) === "int" ? 4 : 8;
  return {
    type: value.type,
    value: value.value + (direction === "++" ? size : -size)
  };
}

function evalLValue(node, runtime) {
  if (node.kind === "ident") {
    return { cell: runtimeCell(runtimeCells(runtime), node.name) };
  }

  if (node.kind === "unary" && node.op === "*") {
    if (node.expr.kind === "unary" && node.expr.op === "&") {
      return evalLValue(node.expr.expr, runtime);
    }

    const ptr = evalExpr(node.expr, runtime);
    if (ptr.value === 0) {
      const name = pointerName(node.expr);
      fail(
        "null",
        node.line,
        `${josa(name)} NULL이다. 가리키는 칸이 없다.`
      );
    }

    const cell = runtimeCells(runtime).find(c => c.addr === ptr.value);
    const wanted = pointee(ptr.type);
    if (!cell || cell.type !== wanted) {
      fail(
        "segfault",
        node.line,
        `${ptr.value}번지는 이 프로그램의 int 변수가 아니다.`
      );
    }
    return { cell };
  }

  fail("type", node.line, "= 왼쪽에는 변수나 *p가 와야 한다.");
}

function runtimeCells(runtime) {
  return runtime.vmCells;
}

function evalExpr(node, runtime) {
  switch (node.kind) {
    case "num":
      return { type: "int", value: node.value };

    case "null":
      return { type: "int*", value: 0 };

    case "ident":
      return readCell(runtimeCell(runtimeCells(runtime), node.name), runtime, node.line);

    case "unary": {
      if (node.op === "&") {
        if (node.expr.kind === "unary" && node.expr.op === "*") {
          return evalExpr(node.expr.expr, runtime);
        }
        const target = evalLValue(node.expr, runtime);
        return {
          type: pointed(target.cell.type),
          value: target.cell.addr
        };
      }

      if (node.op === "*") {
        const target = evalLValue(node, runtime);
        return readCell(target.cell, runtime, node.line);
      }

      const value = evalExpr(node.expr, runtime);
      return {
        type: "int",
        value: node.op === "-"
          ? (-value.value) | 0
          : node.op === "+"
            ? value.value | 0
            : value.value
      };
    }

    case "pre":
    case "post": {
      const target = evalLValue(node.expr, runtime);
      const old = readCell(target.cell, runtime, node.line);
      const value = incrementValue(old, node.op);
      writeCell(target.cell, value, runtime);
      return node.kind === "pre" ? value : old;
    }

    case "binary": {
      const left = evalExpr(node.left, runtime);
      const right = evalExpr(node.right, runtime);
      return applyBinary(node.op, left, right, node.line);
    }

    case "assign": {
      if (node.op === "=") {
        const right = evalExpr(node.right, runtime);
        const target = evalLValue(node.left, runtime);
        const value = {
          type: target.cell.type,
          value: target.cell.type === "int" ? right.value | 0 : right.value
        };
        writeCell(target.cell, value, runtime);
        return value;
      }

      const target = evalLValue(node.left, runtime);
      const old = readCell(target.cell, runtime, node.line);
      const right = evalExpr(node.right, runtime);
      const value = applyBinary(node.op[0], old, right, node.line);
      writeCell(target.cell, value, runtime);
      return value;
    }
  }
}

function applyBinary(op, a, b, line) {
  if (a.type === "int" && b.type === "int") {
    if ((op === "/" || op === "%") && b.value === 0) {
      fail("divzero", line, "0으로 나눌 수 없다.");
    }
    switch (op) {
      case "+": return { type: "int", value: (a.value + b.value) | 0 };
      case "-": return { type: "int", value: (a.value - b.value) | 0 };
      case "*": return { type: "int", value: Math.imul(a.value, b.value) };
      case "/": return { type: "int", value: Math.trunc(a.value / b.value) | 0 };
      case "%": return { type: "int", value: (a.value % b.value) | 0 };
    }
  }

  if (op === "+" && pointer(a.type) && b.type === "int") {
    const size = pointee(a.type) === "int" ? 4 : 8;
    return { type: a.type, value: a.value + b.value * size };
  }
  if (op === "+" && a.type === "int" && pointer(b.type)) {
    const size = pointee(b.type) === "int" ? 4 : 8;
    return { type: b.type, value: b.value + a.value * size };
  }
  if (op === "-" && pointer(a.type) && b.type === "int") {
    const size = pointee(a.type) === "int" ? 4 : 8;
    return { type: a.type, value: a.value - b.value * size };
  }
  if (
    op === "-" &&
    pointer(a.type) &&
    a.type === b.type
  ) {
    const size = pointee(a.type) === "int" ? 4 : 8;
    return { type: "int", value: ((a.value - b.value) / size) | 0 };
  }

  fail("type", line, "포인터로는 이 계산을 할 수 없다.");
}
