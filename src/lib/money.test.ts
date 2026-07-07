import { describe, it, expect } from 'vitest';
import { formatPrice, discountPercent } from './money';

describe('formatPrice', () => {
  it('formats to 2 decimals with $', () => {
    expect(formatPrice(2.9)).toBe('$2.90');
    expect(formatPrice(2)).toBe('$2.00');
    expect(formatPrice(1234.5)).toBe('$1234.50');
  });
});

describe('discountPercent', () => {
  it('floors the percent', () => {
    expect(discountPercent(2.99, 1.99)).toBe(33);
  });
  it('returns 0 when no real discount', () => {
    expect(discountPercent(2.99, 2.99)).toBe(0);
    expect(discountPercent(2.99, 3.5)).toBe(0);
    expect(discountPercent(0, 1)).toBe(0);
  });
});
