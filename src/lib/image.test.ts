import { describe, it, expect } from 'vitest';
import { validateImageFile, MAX_UPLOAD_BYTES } from './image';

function fakeFile(type: string, size: number): File {
  const file = new File([new Uint8Array(0)], 'x', { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('validateImageFile', () => {
  it('accepts a small image', () => {
    expect(validateImageFile(fakeFile('image/png', 1000)).ok).toBe(true);
  });
  it('rejects non-images', () => {
    const r = validateImageFile(fakeFile('application/pdf', 1000));
    expect(r.ok).toBe(false);
  });
  it('rejects oversized files', () => {
    const r = validateImageFile(fakeFile('image/png', MAX_UPLOAD_BYTES + 1));
    expect(r.ok).toBe(false);
  });
});
