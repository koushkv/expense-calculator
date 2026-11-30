/**
 * Safe arithmetic evaluator so amounts can be typed as `20*380 + 150`.
 * Supports + - * / × ÷ x, parentheses, decimals, thousands separators and a trailing %.
 * Returns null for anything that is not a valid expression (never uses eval).
 */
export function evaluate(input: string): number | null {
  const src = input
    .replace(/[\s,_]/g, '')
    .replace(/[×xX]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-');
  if (!src) return null;
  if (!/^[0-9.+\-*/()%]+$/.test(src)) return null;

  let i = 0;
  const peek = () => src[i];

  function parseNumber(): number {
    const start = i;
    while (i < src.length && /[0-9.]/.test(src[i])) i++;
    const text = src.slice(start, i);
    if (!text || (text.match(/\./g) || []).length > 1 || text === '.') throw new Error('bad number');
    let n = Number(text);
    if (peek() === '%') {
      i++;
      n = n / 100;
    }
    return n;
  }

  function parseFactor(): number {
    const c = peek();
    if (c === '+') {
      i++;
      return parseFactor();
    }
    if (c === '-') {
      i++;
      return -parseFactor();
    }
    if (c === '(') {
      i++;
      const v = parseExpr();
      if (peek() !== ')') throw new Error('missing )');
      i++;
      return v;
    }
    return parseNumber();
  }

  function parseTerm(): number {
    let v = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = src[i++];
      const r = parseFactor();
      if (op === '*') v *= r;
      else {
        if (r === 0) throw new Error('divide by zero');
        v /= r;
      }
    }
    return v;
  }

  function parseExpr(): number {
    let v = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = src[i++];
      const r = parseTerm();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }

  try {
    const v = parseExpr();
    if (i !== src.length || !Number.isFinite(v)) return null;
    return Math.round(v * 100) / 100;
  } catch {
    return null;
  }
}

/** True when the text contains an operator, i.e. it is a calculation rather than a plain number. */
export function isExpression(input: string): boolean {
  return /\d\s*[+\-*/×÷xX%]\s*[\d(]?/.test(input.trim().replace(/^-/, ''));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
