import { describe, expect, it } from 'vitest';
import { evaluate, isExpression } from '../src/lib/expr';

describe('evaluate', () => {
  it('handles plain numbers and separators', () => {
    expect(evaluate('1250')).toBe(1250);
    expect(evaluate('1,25,000')).toBe(125000);
    expect(evaluate(' 99.5 ')).toBe(99.5);
  });
  it('does arithmetic with precedence and parentheses', () => {
    expect(evaluate('20*380+150')).toBe(7750);
    expect(evaluate('20 × 380 + 150')).toBe(7750);
    expect(evaluate('(2+3)x4')).toBe(20);
    expect(evaluate('100 ÷ 8')).toBe(12.5);
    expect(evaluate('1000-10%*1000')).toBe(900);
    expect(evaluate('-5+10')).toBe(5);
    expect(evaluate('10/3')).toBe(3.33);
  });
  it('rejects anything unsafe or invalid', () => {
    expect(evaluate('')).toBeNull();
    expect(evaluate('alert(1)')).toBeNull();
    expect(evaluate('1/0')).toBeNull();
    expect(evaluate('2**3')).toBeNull();
    expect(evaluate('1..2')).toBeNull();
    expect(evaluate('(1+2')).toBeNull();
  });
  it('detects expressions', () => {
    expect(isExpression('20*380')).toBe(true);
    expect(isExpression('1200')).toBe(false);
    expect(isExpression('-1200')).toBe(false);
  });
});
