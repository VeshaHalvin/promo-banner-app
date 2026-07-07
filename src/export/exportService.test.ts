import { describe, it, expect, vi, beforeEach } from 'vitest';

const domToPng = vi.fn((..._a: unknown[]) => Promise.resolve('data:image/png;base64,AAAA'));
vi.mock('modern-screenshot', () => ({ domToPng: (...a: unknown[]) => domToPng(...a) }));

const addImage = vi.fn();
const output = vi.fn(() => new Blob(['pdf'], { type: 'application/pdf' }));
vi.mock('jspdf', () => ({
  jsPDF: vi.fn(function () {
    return {
      addImage, output,
      internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
    };
  }),
}));

import { renderNodeToPng, pngDataUrlToPdf } from './exportService';

beforeEach(() => { domToPng.mockClear(); addImage.mockClear(); output.mockClear(); });

describe('exportService', () => {
  it('renders a node to a png data url at the given scale', async () => {
    const node = document.createElement('div');
    const url = await renderNodeToPng(node, 2);
    expect(domToPng).toHaveBeenCalledWith(node, expect.objectContaining({ scale: 2 }));
    expect(url).toBe('data:image/png;base64,AAAA');
  });

  it('builds a pdf from a png', async () => {
    const blob = await pngDataUrlToPdf('data:image/png;base64,AAAA', 'flyer-a4');
    expect(addImage).toHaveBeenCalled();
    expect(blob.type).toBe('application/pdf');
  });
});
