import { describe, expect, it } from 'vitest';
import { convertUnit, roundDisplay } from '../src/calculations/units/unitConverter';

describe('unitConverter', () => {
  it('converts metric mass units accurately', () => {
    const res = convertUnit(1.5, 'kg', 'g');
    expect(res.ok).toBe(true);
    expect(res.value).toBeCloseTo(1500, 4);
  });

  it('converts metric and imperial mass units accurately', () => {
    const res = convertUnit(100, 'g', 'oz');
    expect(res.ok).toBe(true);
    expect(res.value).toBeCloseTo(3.5274, 3);
  });

  it('blocks mass-to-volume conversion when no density is supplied', () => {
    const res = convertUnit(100, 'g', 'ml');
    expect(res.ok).toBe(false);
    expect(res.reason).toContain('density');
  });

  it('allows mass-to-volume conversion when explicit density is supplied', () => {
    // 100 ml of cooking oil at 0.92 g/ml = 92 g
    const res = convertUnit(100, 'ml', 'g', 0.92);
    expect(res.ok).toBe(true);
    expect(res.value).toBeCloseTo(92, 4);
  });

  it('formats missing numeric values as em-dash rather than zero', () => {
    expect(roundDisplay(null)).toBe('—');
    expect(roundDisplay(undefined)).toBe('—');
    expect(roundDisplay(0)).toBe('0');
  });
});
