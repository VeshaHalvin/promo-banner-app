import { domToPng } from 'modern-screenshot';
import { jsPDF } from 'jspdf';
import type { PageShape } from '../db/types';

export async function renderNodeToPng(node: HTMLElement, scale = 3): Promise<string> {
  // Ensure every image has decoded so it doesn't capture blank (spec §8).
  await Promise.all(
    Array.from(node.querySelectorAll('img')).map((img) => img.decode().catch(() => undefined)),
  );
  return domToPng(node, { scale, backgroundColor: '#ffffff' });
}

// Page formats in millimetres. All shapes export portrait.
const PDF_FORMAT: Record<PageShape, 'a4' | [number, number]> = {
  'flyer-a4': 'a4',
  'square-1080': [210, 210],
  'story-1080x1920': [148, 263],
};

export async function pngDataUrlToPdf(dataUrl: string, shape: PageShape): Promise<Blob> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: PDF_FORMAT[shape] });
  const w = pdf.internal.pageSize.getWidth();
  const h = pdf.internal.pageSize.getHeight();
  pdf.addImage(dataUrl, 'PNG', 0, 0, w, h);
  return pdf.output('blob');
}

export function triggerDownload(data: Blob | string, filename: string): void {
  const url = typeof data === 'string' ? data : URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  if (typeof data !== 'string') URL.revokeObjectURL(url);
}
