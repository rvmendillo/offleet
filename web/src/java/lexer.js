// Java lexer: turns source text into tokens with offsets (for diagnostics and completion).

export class CompileError extends Error {
  constructor(msg, pos, end) {
    super(msg);
    this.pos = pos ?? 0;
    this.end = end ?? (pos ?? 0) + 1;
  }
}

export const KEYWORDS = new Set([
  "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const", "continue",
  "default", "do", "double", "else", "enum", "extends", "final", "finally", "float", "for", "goto", "if",
  "implements", "import", "instanceof", "int", "interface", "long", "native", "new", "package", "private",
  "protected", "public", "return", "short", "static", "strictfp", "super", "switch", "synchronized", "this",
  "throw", "throws", "transient", "try", "void", "volatile", "while", "true", "false", "null",
]);
// contextual keywords (var, record, yield, sealed, permits) stay identifiers

const OPS = [
  ">>>=", "<<=", ">>=", ">>>", "...", "->", "::", "++", "--", "&&", "||", "==", "!=", "<=", ">=", "+=", "-=", "*=",
  "/=", "%=", "&=", "|=", "^=", "<<", ">>", "(", ")", "{", "}", "[", "]", ";", ",", ".", "@", "=", ">", "<", "!",
  "~", "?", ":", "+", "-", "*", "/", "&", "|", "^", "%",
];

const isIdStart = (c) => (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || c === "_" || c === "$" || c > "\u007f";
const isIdPart = (c) => isIdStart(c) || (c >= "0" && c <= "9");
const isDigit = (c) => c >= "0" && c <= "9";

/** Token: {t: 'id'|'kw'|'op'|'int'|'long'|'float'|'double'|'char'|'string'|'eof', v, p (start offset), e (end offset)} */
export function lex(src) {
  const toks = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\f") { i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      if (end < 0) throw new CompileError("unclosed comment", i, n);
      i = end + 2;
      continue;
    }
    const start = i;
    if (isIdStart(c)) {
      while (i < n && isIdPart(src[i])) i++;
      const w = src.slice(start, i);
      toks.push({ t: KEYWORDS.has(w) ? "kw" : "id", v: w, p: start, e: i });
      continue;
    }
    if (isDigit(c) || (c === "." && isDigit(src[i + 1] || ""))) {
      toks.push(lexNumber(src, i));
      i = toks[toks.length - 1].e;
      continue;
    }
    if (c === '"') {
      if (src.startsWith('"""', i)) { // text block
        let j = src.indexOf("\n", i + 3);
        if (j < 0) throw new CompileError("illegal text block open delimiter sequence, missing line terminator", i, i + 3);
        const end = src.indexOf('"""', j);
        if (end < 0) throw new CompileError("unclosed text block", i, n);
        toks.push({ t: "string", v: textBlock(src.slice(j + 1, end), start), p: start, e: end + 3 });
        i = end + 3;
        continue;
      }
      i++;
      let s = "";
      while (true) {
        if (i >= n || src[i] === "\n") throw new CompileError("unclosed string literal", start, i);
        const ch = src[i];
        if (ch === '"') { i++; break; }
        if (ch === "\\") { const [v, ni] = escape(src, i); s += v; i = ni; continue; }
        s += ch;
        i++;
      }
      toks.push({ t: "string", v: s, p: start, e: i });
      continue;
    }
    if (c === "'") {
      i++;
      let v;
      if (src[i] === "\\") { const r = escape(src, i); v = r[0]; i = r[1]; }
      else if (src[i] === "'" || src[i] === "\n" || i >= n) throw new CompileError("empty character literal", start, i + 1);
      else { v = src[i]; i++; }
      if (src[i] !== "'") throw new CompileError("unclosed character literal", start, i);
      i++;
      if (v.length !== 1) throw new CompileError("unclosed character literal", start, i);
      toks.push({ t: "char", v: v.charCodeAt(0), p: start, e: i });
      continue;
    }
    let op = null;
    for (const o of OPS) if (src.startsWith(o, i)) { op = o; break; }
    if (!op) throw new CompileError(`illegal character: '${c}'`, i, i + 1);
    toks.push({ t: "op", v: op, p: i, e: i + op.length });
    i += op.length;
  }
  toks.push({ t: "eof", v: "<EOF>", p: n, e: n });
  return toks;
}

function escape(src, i) {
  // src[i] === '\\'
  const c = src[i + 1];
  const simple = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", s: " ", "0": "\0", "'": "'", '"': '"', "\\": "\\" };
  if (c === "u") {
    let j = i + 1;
    while (src[j] === "u") j++;
    const hex = src.slice(j, j + 4);
    if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new CompileError("illegal unicode escape", i, j + 4);
    return [String.fromCharCode(parseInt(hex, 16)), j + 4];
  }
  if (c >= "0" && c <= "7") { // octal escape
    let j = i + 1, s = "";
    const max = c <= "3" ? 3 : 2;
    while (s.length < max && src[j] >= "0" && src[j] <= "7") s += src[j++];
    return [String.fromCharCode(parseInt(s, 8)), j];
  }
  if (c in simple) return [simple[c], i + 2];
  throw new CompileError("illegal escape character in literal", i, i + 2);
}

function textBlock(raw, pos) {
  const lines = raw.split("\n");
  const indent = Math.min(...lines.filter((l, k) => l.trim() || k === lines.length - 1).map((l) => l.match(/^[ \t]*/)[0].length));
  let out = lines.map((l) => l.slice(indent).replace(/[ \t]+$/, "")).join("\n");
  out = out.replace(/\\(.)/g, (m, ch) => (ch === "n" ? "\n" : ch === "t" ? "\t" : ch === '"' ? '"' : ch === "\\" ? "\\" : ch === "\n" ? "" : m));
  return out;
}

function lexNumber(src, i) {
  const start = i;
  const n = src.length;
  const err = (m) => { throw new CompileError(m, start, i); };
  let text = "";
  let radix = 10;
  let isFloat = false;
  if (src[i] === "0" && (src[i + 1] === "x" || src[i + 1] === "X")) {
    radix = 16; i += 2;
    while (i < n && /[0-9a-fA-F_]/.test(src[i])) text += src[i++];
  } else if (src[i] === "0" && (src[i + 1] === "b" || src[i + 1] === "B")) {
    radix = 2; i += 2;
    while (i < n && /[01_]/.test(src[i])) text += src[i++];
  } else {
    while (i < n && /[0-9_]/.test(src[i])) text += src[i++];
    if (src[i] === "." && /[0-9]/.test(src[i + 1] || "")) { isFloat = true; text += src[i++]; while (i < n && /[0-9_]/.test(src[i])) text += src[i++]; }
    else if (src[i] === "." && !isIdStart(src[i + 1] || "") && src[i + 1] !== ".") { isFloat = true; text += src[i++]; }
    if (src[i] === "e" || src[i] === "E") {
      isFloat = true; text += src[i++];
      if (src[i] === "+" || src[i] === "-") text += src[i++];
      if (!/[0-9]/.test(src[i] || "")) err("malformed floating-point literal");
      while (i < n && /[0-9_]/.test(src[i])) text += src[i++];
    }
  }
  if (text.endsWith("_") || text.startsWith("_")) err("illegal underscore");
  const clean = text.replace(/_/g, "");
  const suf = src[i];
  if (suf === "f" || suf === "F" || suf === "d" || suf === "D") {
    i++;
    if (radix !== 10) err("malformed floating-point literal");
    const v = parseFloat(clean);
    return { t: suf === "f" || suf === "F" ? "float" : "double", v: suf === "f" || suf === "F" ? Math.fround(v) : v, p: start, e: i };
  }
  if (isFloat) return { t: "double", v: parseFloat(clean), p: start, e: i };
  if (isIdPart(src[i] || "") && !(suf === "l" || suf === "L")) err("';' expected");
  let big;
  if (radix === 10 && clean.length > 1 && clean[0] === "0") {
    if (!/^[0-7]+$/.test(clean)) err("integer number too large");
    big = BigInt("0o" + clean);
    radix = 8;
  } else {
    if (!clean.length) err("hexadecimal numbers must contain at least one hexadecimal digit");
    big = BigInt((radix === 16 ? "0x" : radix === 2 ? "0b" : "") + clean);
  }
  if (suf === "l" || suf === "L") {
    i++;
    if (radix === 10 ? big > 9223372036854775808n : big > 0xffffffffffffffffn) err("integer number too large");
    // 9223372036854775808L is only legal as the operand of unary minus; checked by the parser
    return { t: "long", v: BigInt.asIntN(64, big), raw: big, p: start, e: i };
  }
  if (radix === 10 ? big > 2147483648n : big > 0xffffffffn) err("integer number too large");
  return { t: "int", v: Number(BigInt.asIntN(32, big)), raw: big, p: start, e: i };
}
