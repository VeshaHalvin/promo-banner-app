import { describe, it, expect } from 'vitest';
import { newId } from './id';

describe('newId', () => {
  it('produces unique non-empty strings', () => {
    const a = newId();
    const b = newId();
    expect(a).toBeTruthy();
    expect(typeof a).toBe('string');
    expect(a).not.toBe(b);
  });
});
